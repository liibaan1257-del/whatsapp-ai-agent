import { after, connection, type NextRequest } from "next/server";
import { handleCustomerMessage } from "@/lib/agent/engine";
import { serverEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  downloadMedia,
  parseInbound,
  safeEqual,
  sendText,
  sendVideo,
  transcribeAudio,
  verifySignature,
  type DownloadedImage,
  type InboundMessage,
  type SendError,
} from "@/lib/whatsapp/meta";

/** Time for the AI and the reply after Meta has its 200 (seconds). */
export const maxDuration = 60;

const MAX_BODY_BYTES = 256 * 1024;
const UNSUPPORTED_REPLY = "Thanks! For now I can read text, photos and voice notes. Please send one of those.";
const UNREADABLE_IMAGE_REPLY = "Thanks for the photo! I couldn't open it. Please describe it in a message, or send it again as a clear photo.";
const UNREADABLE_AUDIO_REPLY = "Thanks for the voice note! I couldn't understand it. Please type your question, or send a clearer voice note.";

/**
 * Writes one row to webhook_events (no message text, no secrets) so the
 * operator can see why a message got no answer. Never throws.
 */
async function recordEvent(outcome: string, detail?: string) {
  try {
    await createAdminClient()
      .from("webhook_events")
      .insert({ outcome, detail: detail?.slice(0, 500) ?? null });
  } catch {
    // Diagnostics only: a failed write must not affect message handling.
  }
}

function describeSendError(error: SendError) {
  return [error.status && `status ${error.status}`, error.code && `code ${error.code}`, error.reason]
    .filter(Boolean)
    .join(", ");
}

/**
 * GET /api/whatsapp/webhook — Meta's one-time verification handshake.
 * Echoes hub.challenge only when hub.verify_token matches WHATSAPP_VERIFY_TOKEN.
 */
export async function GET(request: NextRequest) {
  await connection();
  const params = request.nextUrl.searchParams;
  const expected = serverEnv.whatsappVerifyToken();
  const token = params.get("hub.verify_token") ?? "";
  if (params.get("hub.mode") === "subscribe" && expected && safeEqual(token, expected)) {
    return new Response(params.get("hub.challenge") ?? "", { status: 200, headers: { "Content-Type": "text/plain" } });
  }
  logger.warn("webhook_verify_failed");
  return new Response("Forbidden", { status: 403 });
}

/**
 * POST /api/whatsapp/webhook — incoming WhatsApp messages.
 * Checks Meta's signature, answers 200 right away (Meta retries slow or
 * failed deliveries), then runs the AI and sends the reply in the background.
 */
export async function POST(request: NextRequest) {
  const appSecret = serverEnv.whatsappAppSecret();
  if (!appSecret) {
    logger.error("missing_config", { variable: "WHATSAPP_APP_SECRET" });
    return Response.json({ error: "not_configured" }, { status: 500 });
  }

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_BODY_BYTES) return Response.json({ error: "payload_too_large" }, { status: 413 });
  const raw = await request.text();
  if (Buffer.byteLength(raw, "utf8") > MAX_BODY_BYTES) return Response.json({ error: "payload_too_large" }, { status: 413 });

  if (!verifySignature(raw, request.headers.get("x-hub-signature-256"), appSecret)) {
    logger.warn("webhook_bad_signature");
    after(() => recordEvent("bad_signature", "check WHATSAPP_APP_SECRET"));
    return Response.json({ error: "invalid_signature" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const messages = parseInbound(body);
  if (messages.length) {
    after(async () => {
      await recordEvent("received", `${messages.length} message(s)`);
      await processMessages(messages);
    });
  }
  return Response.json({ received: true, messages: messages.length });
}

async function processMessages(messages: InboundMessage[]) {
  const db = createAdminClient();
  for (const m of messages) {
    try {
      // Route by the business's WhatsApp phone number id (set on the Knowledge page).
      const { data: business } = await db
        .from("business_knowledge")
        .select("id, welcome_video_url, welcome_video_caption")
        .eq("whatsapp_phone_number_id", m.phoneNumberId)
        .maybeSingle();
      if (!business) {
        logger.warn("webhook_unknown_number", { phoneNumberId: m.phoneNumberId });
        await recordEvent("unknown_number", `phone_number_id ${m.phoneNumberId}`);
        continue;
      }

      const onSendError = (error: SendError) => recordEvent("send_failed", describeSendError(error));

      // Welcome video: on a customer's very first message to this business, send
      // the configured video once, before anything else. "First" = no existing
      // conversation yet (the engine creates it below).
      if (business.welcome_video_url) {
        const { data: existing } = await db
          .from("conversations")
          .select("id")
          .eq("business_id", business.id)
          .eq("channel", "whatsapp")
          .eq("customer_phone", m.from)
          .maybeSingle();
        if (!existing) {
          if (await sendVideo(m.phoneNumberId, m.from, business.welcome_video_url, business.welcome_video_caption, onSendError)) {
            await recordEvent("welcome_video");
          }
        }
      }

      // A photo: download it so the AI can see it. If the download fails, tell
      // the customer instead of dropping it silently.
      let image: DownloadedImage | null = null;
      if (m.image) {
        image = await downloadMedia(m.image.id);
        if (!image) {
          await sendText(m.phoneNumberId, m.from, UNREADABLE_IMAGE_REPLY, onSendError);
          await recordEvent("image_unreadable", m.type);
          continue;
        }
      }

      // A voice note: transcribe it to text so the AI can answer. If transcription
      // fails, ask the customer to type instead of dropping it silently.
      let transcript: string | null = null;
      if (m.audio) {
        transcript = await transcribeAudio(m.audio.id);
        if (!transcript) {
          await sendText(m.phoneNumberId, m.from, UNREADABLE_AUDIO_REPLY, onSendError);
          await recordEvent("audio_unreadable", m.type);
          continue;
        }
        await recordEvent("audio_transcribed");
      }

      if (m.text === null && !image && !transcript) {
        await sendText(m.phoneNumberId, m.from, UNSUPPORTED_REPLY, onSendError);
        logger.info("webhook_unsupported_type", { type: m.type });
        continue;
      }

      const result = await handleCustomerMessage({
        businessId: business.id,
        channel: "whatsapp",
        customerPhone: m.from,
        customerName: m.name,
        text: transcript ?? m.text ?? "",
        image,
        externalId: m.messageId,
        provider: "meta",
      });
      if (result.status === "replied") {
        if (await sendText(m.phoneNumberId, m.from, result.reply, onSendError)) await recordEvent("replied");
        // A topic video the AI chose to send, after the text reply.
        if (result.video) {
          if (await sendVideo(m.phoneNumberId, m.from, result.video.url, result.video.caption, onSendError)) {
            await recordEvent("topic_video");
          }
        }
      } else {
        logger.info("webhook_no_reply", { status: result.status, conversationId: result.conversationId });
        await recordEvent("no_reply", result.status);
      }
    } catch (error) {
      logger.error("webhook_processing_failed", { error: error instanceof Error ? error.message : String(error) });
      await recordEvent("processing_failed", error instanceof Error ? error.message : String(error));
    }
  }
}
