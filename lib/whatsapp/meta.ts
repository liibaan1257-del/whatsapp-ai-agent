import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Meta WhatsApp Cloud API: webhook verification, signature check, payload
 * parsing and sending text replies.
 */

/** Constant-time string comparison. */
export function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Checks Meta's `X-Hub-Signature-256: sha256=<hex HMAC of the raw body>`. */
export function verifySignature(rawBody: string, header: string | null, appSecret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", appSecret).update(rawBody, "utf8").digest("hex");
  return safeEqual(header.slice("sha256=".length), expected);
}

export type InboundMessage = {
  phoneNumberId: string;
  from: string;
  name: string | null;
  messageId: string;
  /** Text content (or an image's caption); null for media with no caption and other non-text messages. */
  text: string | null;
  type: string;
  /** A photo the customer sent (WhatsApp `image`), to be downloaded; null otherwise. */
  image: { id: string; caption: string | null } | null;
  /** A voice note / audio the customer sent (WhatsApp `audio`), to be transcribed; null otherwise. */
  audio: { id: string } | null;
};

type Payload = {
  object?: string;
  entry?: {
    changes?: {
      field?: string;
      value?: {
        metadata?: { phone_number_id?: string };
        contacts?: { wa_id?: string; profile?: { name?: string } }[];
        messages?: {
          id?: string;
          from?: string;
          type?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } };
          image?: { id?: string; caption?: string; mime_type?: string };
          audio?: { id?: string; mime_type?: string; voice?: boolean };
        }[];
      };
    }[];
  }[];
};

/** Customer messages in a webhook payload (status updates and other events are skipped). */
export function parseInbound(body: unknown): InboundMessage[] {
  const payload = body as Payload;
  if (payload?.object !== "whatsapp_business_account") return [];
  const out: InboundMessage[] = [];
  for (const entry of payload.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const value = change.value;
      const phoneNumberId = value?.metadata?.phone_number_id;
      if (change.field !== "messages" || !phoneNumberId) continue;
      for (const m of value?.messages ?? []) {
        if (!m.id || !m.from) continue;
        const contact = value?.contacts?.find((c) => c.wa_id === m.from) ?? value?.contacts?.[0];
        const image = m.type === "image" && m.image?.id ? { id: m.image.id, caption: m.image.caption?.trim() || null } : null;
        const audio = m.type === "audio" && m.audio?.id ? { id: m.audio.id } : null;
        const text =
          m.type === "text"
            ? (m.text?.body ?? null)
            : m.type === "button"
              ? (m.button?.text ?? null)
              : m.type === "interactive"
                ? (m.interactive?.button_reply?.title ?? m.interactive?.list_reply?.title ?? null)
                : m.type === "image"
                  ? (image?.caption ?? null)
                  : null;
        out.push({
          phoneNumberId,
          from: m.from,
          name: contact?.profile?.name ?? null,
          messageId: m.id,
          text,
          type: m.type ?? "unknown",
          image,
          audio,
        });
      }
    }
  }
  return out;
}

/** WhatsApp's limit for one text message body. */
const MAX_BODY = 4096;

/** Sends a text message from the business's number. Returns false (and logs) on failure. */
export type SendError = { status?: number; code?: number; reason?: string };

export async function sendText(
  phoneNumberId: string,
  to: string,
  body: string,
  onError?: (error: SendError) => void | Promise<void>,
): Promise<boolean> {
  const token = serverEnv.whatsappAccessToken();
  if (!token) {
    logger.warn("whatsapp_send_skipped", { reason: "WHATSAPP_ACCESS_TOKEN not set" });
    await onError?.({ reason: "WHATSAPP_ACCESS_TOKEN not set" });
    return false;
  }
  const base = (process.env.WHATSAPP_API_BASE ?? "https://graph.facebook.com").replace(/\/+$/, "");
  const url = `${base}/${serverEnv.whatsappGraphVersion()}/${encodeURIComponent(phoneNumberId)}/messages`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "text",
        text: { preview_url: false, body: body.slice(0, MAX_BODY) },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => null);
      logger.error("whatsapp_send_failed", { status: res.status, code: detail?.error?.code, type: detail?.error?.type });
      await onError?.({ status: res.status, code: detail?.error?.code, reason: detail?.error?.type });
      return false;
    }
    return true;
  } catch (error) {
    logger.error("whatsapp_send_failed", { error: error instanceof Error ? error.message : String(error) });
    await onError?.({ reason: error instanceof Error ? error.name : "network_error" });
    return false;
  }
}

/** WhatsApp's limit for a media caption. */
const MAX_CAPTION = 1024;

/**
 * Sends a video message from the business's number by public https link
 * (e.g. an .mp4). Used for the automatic welcome video on a customer's first
 * message. Returns false (and logs) on failure, like sendText.
 */
export async function sendVideo(
  phoneNumberId: string,
  to: string,
  link: string,
  caption?: string | null,
  onError?: (error: SendError) => void | Promise<void>,
): Promise<boolean> {
  const token = serverEnv.whatsappAccessToken();
  if (!token) {
    logger.warn("whatsapp_send_skipped", { reason: "WHATSAPP_ACCESS_TOKEN not set" });
    await onError?.({ reason: "WHATSAPP_ACCESS_TOKEN not set" });
    return false;
  }
  const base = (process.env.WHATSAPP_API_BASE ?? "https://graph.facebook.com").replace(/\/+$/, "");
  const url = `${base}/${serverEnv.whatsappGraphVersion()}/${encodeURIComponent(phoneNumberId)}/messages`;
  const trimmed = caption?.trim();
  const video: { link: string; caption?: string } = { link };
  if (trimmed) video.caption = trimmed.slice(0, MAX_CAPTION);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "video", video }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => null);
      logger.error("whatsapp_video_failed", { status: res.status, code: detail?.error?.code, type: detail?.error?.type });
      await onError?.({ status: res.status, code: detail?.error?.code, reason: detail?.error?.type });
      return false;
    }
    return true;
  } catch (error) {
    logger.error("whatsapp_video_failed", { error: error instanceof Error ? error.message : String(error) });
    await onError?.({ reason: error instanceof Error ? error.name : "network_error" });
    return false;
  }
}

/**
 * Sends an approved message template (needed outside WhatsApp's 24-hour
 * window). Body parameters fill {{1}}, {{2}}, … in order.
 */
export async function sendTemplate(phoneNumberId: string, to: string, name: string, language: string, params: string[]): Promise<boolean> {
  const token = serverEnv.whatsappAccessToken();
  if (!token) {
    logger.warn("whatsapp_send_skipped", { reason: "WHATSAPP_ACCESS_TOKEN not set" });
    return false;
  }
  const base = (process.env.WHATSAPP_API_BASE ?? "https://graph.facebook.com").replace(/\/+$/, "");
  const url = `${base}/${serverEnv.whatsappGraphVersion()}/${encodeURIComponent(phoneNumberId)}/messages`;
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to,
        type: "template",
        template: {
          name,
          language: { code: language },
          components: [{ type: "body", parameters: params.map((text) => ({ type: "text", text: text.slice(0, 1000) })) }],
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) {
      const detail = await res.json().catch(() => null);
      logger.error("whatsapp_template_failed", { status: res.status, code: detail?.error?.code, template: name });
      return false;
    }
    return true;
  } catch (error) {
    logger.error("whatsapp_template_failed", { error: error instanceof Error ? error.message : String(error) });
    return false;
  }
}

/** Image media types Claude can read, used for photos a customer sends. */
const VISION_MEDIA_TYPES = new Set(["image/jpeg", "image/png", "image/gif", "image/webp"]);
/** Per-image byte limit (Claude's own limit). Larger photos are skipped. */
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;

export type DownloadedImage = { base64: string; mediaType: string };

/**
 * Downloads a WhatsApp media object (a photo a customer sent) via Meta's media
 * API: GET /{id} returns a short-lived URL, then the bytes are fetched with the
 * same bearer token. Returns null (and logs) on any problem — an unreadable
 * type, an oversized file or a network error — so the caller falls back to the
 * text-only path. Only image types Claude can read are returned.
 */
export async function downloadMedia(mediaId: string): Promise<DownloadedImage | null> {
  const token = serverEnv.whatsappAccessToken();
  if (!token) return null;
  const base = (process.env.WHATSAPP_API_BASE ?? "https://graph.facebook.com").replace(/\/+$/, "");
  try {
    const lookup = await fetch(`${base}/${serverEnv.whatsappGraphVersion()}/${encodeURIComponent(mediaId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!lookup.ok) {
      logger.warn("media_lookup_failed", { status: lookup.status });
      return null;
    }
    const info = (await lookup.json().catch(() => null)) as { url?: string; mime_type?: string; file_size?: number } | null;
    const url = info?.url;
    const mediaType = (info?.mime_type ?? "").split(";")[0].trim();
    if (!url || !VISION_MEDIA_TYPES.has(mediaType)) {
      logger.info("media_unsupported", { mediaType: mediaType || "none" });
      return null;
    }
    if (info?.file_size && info.file_size > MAX_MEDIA_BYTES) {
      logger.info("media_too_large", { size: info.file_size });
      return null;
    }
    const bin = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(20_000) });
    if (!bin.ok) {
      logger.warn("media_download_failed", { status: bin.status });
      return null;
    }
    const buf = Buffer.from(await bin.arrayBuffer());
    if (buf.byteLength > MAX_MEDIA_BYTES) {
      logger.info("media_too_large", { size: buf.byteLength });
      return null;
    }
    return { base64: buf.toString("base64"), mediaType };
  } catch (error) {
    logger.warn("media_download_error", { error: error instanceof Error ? error.name : "unknown" });
    return null;
  }
}

/** Groq's Whisper upload limit is 25 MB; keep a margin. WhatsApp voice notes are far smaller. */
const MAX_AUDIO_BYTES = 20 * 1024 * 1024;

/**
 * Downloads a WhatsApp audio media object (a voice note) and returns the raw
 * bytes plus mime type, or null (and logs) on any problem. Unlike downloadMedia
 * this keeps the bytes (not base64) for forwarding to a transcription API.
 */
async function downloadAudio(mediaId: string): Promise<{ bytes: Buffer; mediaType: string } | null> {
  const token = serverEnv.whatsappAccessToken();
  if (!token) return null;
  const base = (process.env.WHATSAPP_API_BASE ?? "https://graph.facebook.com").replace(/\/+$/, "");
  try {
    const lookup = await fetch(`${base}/${serverEnv.whatsappGraphVersion()}/${encodeURIComponent(mediaId)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(15_000),
    });
    if (!lookup.ok) {
      logger.warn("audio_lookup_failed", { status: lookup.status });
      return null;
    }
    const info = (await lookup.json().catch(() => null)) as { url?: string; mime_type?: string; file_size?: number } | null;
    const url = info?.url;
    if (!url) {
      logger.info("audio_no_url");
      return null;
    }
    if (info?.file_size && info.file_size > MAX_AUDIO_BYTES) {
      logger.info("audio_too_large", { size: info.file_size });
      return null;
    }
    const bin = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(25_000) });
    if (!bin.ok) {
      logger.warn("audio_download_failed", { status: bin.status });
      return null;
    }
    const bytes = Buffer.from(await bin.arrayBuffer());
    if (bytes.byteLength > MAX_AUDIO_BYTES) {
      logger.info("audio_too_large", { size: bytes.byteLength });
      return null;
    }
    return { bytes, mediaType: (info?.mime_type ?? "").split(";")[0].trim() || "audio/ogg" };
  } catch (error) {
    logger.warn("audio_download_error", { error: error instanceof Error ? error.name : "unknown" });
    return null;
  }
}

/** Picks a filename extension Whisper understands from the mime type. */
function audioExt(mediaType: string): string {
  if (mediaType.includes("mpeg") || mediaType.includes("mp3")) return "mp3";
  if (mediaType.includes("m4a") || mediaType.includes("mp4") || mediaType.includes("aac")) return "m4a";
  if (mediaType.includes("wav")) return "wav";
  if (mediaType.includes("webm")) return "webm";
  if (mediaType.includes("amr")) return "amr";
  return "ogg";
}

/**
 * Transcribes a WhatsApp voice note to text with Groq's Whisper API. Returns the
 * text, or null (and logs) when transcription is unavailable or fails, so the
 * caller can ask the customer to type instead. Needs GROQ_API_KEY.
 *
 * `language` is an ISO-639-1 hint (default Somali, this product's main market):
 * Whisper's auto-detect mis-reads low-resource Somali speech as Arabic, so we
 * tell it the expected language, which both fixes that and improves accuracy.
 */
export async function transcribeAudio(mediaId: string, language = "so"): Promise<string | null> {
  const key = serverEnv.groqApiKey();
  if (!key) {
    logger.info("transcribe_skipped", { reason: "GROQ_API_KEY not set" });
    return null;
  }
  const audio = await downloadAudio(mediaId);
  if (!audio) return null;
  try {
    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(audio.bytes)], { type: audio.mediaType }), `voice.${audioExt(audio.mediaType)}`);
    form.append("model", "whisper-large-v3");
    if (language) form.append("language", language);
    form.append("response_format", "text");
    const res = await fetch("https://api.groq.com/openai/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}` },
      body: form,
      signal: AbortSignal.timeout(45_000),
    });
    if (!res.ok) {
      logger.warn("transcribe_failed", { status: res.status });
      return null;
    }
    const text = (await res.text().catch(() => "")).trim();
    return text || null;
  } catch (error) {
    logger.warn("transcribe_error", { error: error instanceof Error ? error.name : "unknown" });
    return null;
  }
}
