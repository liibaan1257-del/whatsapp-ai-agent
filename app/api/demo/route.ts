import { createHash } from "node:crypto";
import { connection, type NextRequest } from "next/server";
import { isAiConfigured } from "@/lib/ai/agent";
import { demoReply, type DemoTurn } from "@/lib/ai/demo";
import { configStatus } from "@/lib/env";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";

/** The demo runs a small model, so a short budget is plenty. */
export const maxDuration = 30;

const MAX_MESSAGES = 10;
const MAX_CHARS = 500;
/** Requests allowed per IP per hour (cost + abuse protection for a public AI endpoint). */
const IP_LIMIT_PER_HOUR = 30;

/** A salted hash of the caller's IP, so the rate-limit table never stores a raw address. */
function ipHash(request: NextRequest): string {
  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
  return createHash("sha256").update(`replybooker-demo:${ip}`).digest("hex");
}

/**
 * POST /api/demo — the public "try the bot" demo on the landing page.
 * Body: { messages: {role:"user"|"assistant", content:string}[] } ending with a user turn.
 * No auth, no database writes for the business; a small model and a per-IP
 * hourly cap keep the cost of a public endpoint low.
 */
export async function POST(request: NextRequest) {
  await connection();

  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return Response.json({ error: "forbidden" }, { status: 403 });
  if (!request.headers.get("content-type")?.includes("application/json")) return Response.json({ error: "bad_content_type" }, { status: 415 });
  if (!isAiConfigured()) return Response.json({ error: "unavailable" }, { status: 503 });

  let body: { messages?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }

  const raw = Array.isArray(body.messages) ? body.messages : [];
  const history: DemoTurn[] = raw
    .filter((t): t is DemoTurn => Boolean(t) && typeof t === "object" && (t as DemoTurn).role != null && ((t as DemoTurn).role === "user" || (t as DemoTurn).role === "assistant") && typeof (t as DemoTurn).content === "string")
    .slice(-MAX_MESSAGES)
    .map((t) => ({ role: t.role, content: String(t.content).slice(0, MAX_CHARS) }));
  if (!history.length || history[history.length - 1].role !== "user") return Response.json({ error: "no_message" }, { status: 400 });

  // Per-IP hourly limit (best-effort; needs the service role). Never blocks on a DB hiccup.
  if (configStatus().serviceRole) {
    try {
      const db = createAdminClient();
      const hash = ipHash(request);
      const since = new Date(Date.now() - 3600_000).toISOString();
      const { count } = await db.from("demo_hits").select("id", { count: "exact", head: true }).eq("ip_hash", hash).gte("created_at", since);
      if ((count ?? 0) >= IP_LIMIT_PER_HOUR) return Response.json({ error: "limited", limited: true }, { status: 429 });
      await db.from("demo_hits").insert({ ip_hash: hash });
    } catch (error) {
      logger.warn("demo_ratelimit_failed", { error: error instanceof Error ? error.name : "unknown" });
    }
  }

  try {
    const reply = await demoReply(history);
    if (!reply) return Response.json({ error: "no_reply" }, { status: 502 });
    return Response.json({ reply });
  } catch (error) {
    logger.error("demo_failed", { error: error instanceof Error ? error.message : String(error) });
    return Response.json({ error: "ai_error" }, { status: 502 });
  }
}
