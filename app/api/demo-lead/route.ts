import { createHash } from "node:crypto";
import { connection, type NextRequest } from "next/server";
import { configStatus } from "@/lib/env";
import { logger } from "@/lib/logger";
import { notifyOperator } from "@/lib/notify";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

export const maxDuration = 15;

const MAX_NAME = 80;
const MAX_QUESTION = 500;
/** Leads allowed per IP per hour, so the public form can't be spammed. */
const IP_LIMIT_PER_HOUR = 6;

function ipHash(request: NextRequest): string {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
  return createHash("sha256").update(`replybooker-demo-lead:${ip}`).digest("hex");
}

/** Keeps only digits; a usable WhatsApp number is 7–15 of them. */
function cleanPhone(raw: unknown): string | null {
  const digits = String(raw ?? "").replace(/[^0-9]/g, "");
  return digits.length >= 7 && digits.length <= 15 ? digits : null;
}

/**
 * POST /api/demo-lead — a visitor who tried the landing-page demo leaves their
 * name and WhatsApp so the operator can follow up and set the bot up for them.
 * Body: { name?: string, whatsapp: string, question?: string, lang?: string }.
 * No auth; a per-IP hourly cap keeps the public form from being spammed.
 */
export async function POST(request: NextRequest) {
  await connection();

  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return Response.json({ error: "forbidden" }, { status: 403 });
  if (!request.headers.get("content-type")?.includes("application/json")) return Response.json({ error: "bad_content_type" }, { status: 415 });
  if (!configStatus().serviceRole) return Response.json({ error: "unavailable" }, { status: 503 });

  let body: { name?: unknown; whatsapp?: unknown; question?: unknown; lang?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const whatsapp = cleanPhone(body.whatsapp);
  if (!whatsapp) return Response.json({ error: "bad_whatsapp" }, { status: 400 });
  const name = String(body.name ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NAME);
  const question = String(body.question ?? "").trim().slice(0, MAX_QUESTION);
  const lang = body.lang === "so" ? "so" : "en";

  try {
    const db = createAdminClient();
    const hash = ipHash(request);
    const since = new Date(Date.now() - 3600_000).toISOString();
    const { count } = await db.from("demo_leads").select("id", { count: "exact", head: true }).eq("ip_hash", hash).gte("created_at", since);
    if ((count ?? 0) >= IP_LIMIT_PER_HOUR) return Response.json({ error: "limited" }, { status: 429 });
    await db.from("demo_leads").insert({ name: name || null, whatsapp, question: question || null, lang, ip_hash: hash });
  } catch (error) {
    logger.error("demo_lead_failed", { error: error instanceof Error ? error.name : "unknown" });
    return Response.json({ error: "save_failed" }, { status: 500 });
  }

  // Let the operator know, with a one-tap WhatsApp link to reply to the lead.
  const who = name || "A visitor";
  await notifyOperator(
    `🔥 ReplyBooker demo lead: ${who}`,
    [
      `${who} tried the demo on ${siteUrl()} and wants their own bot.`,
      `Message them on WhatsApp: https://wa.me/${whatsapp}`,
      question ? `They asked: "${question}"` : null,
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return Response.json({ ok: true });
}
