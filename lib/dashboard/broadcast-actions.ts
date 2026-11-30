"use server";

import { getOwner } from "@/lib/auth/session";
import { hasReports, isPaid } from "@/lib/billing";
import { getKnowledge } from "@/lib/dashboard/data";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { sendText } from "@/lib/whatsapp/meta";

export type BroadcastResult = { ok: true; sent: number; failed: number } | { ok: false; error: "plan" | "empty" | "no_whatsapp" | "none" };

const MAX = 200;

/**
 * Sends one message from the business's WhatsApp bot number to every customer
 * who wrote in the last 24 hours. WhatsApp only allows free-form messages
 * inside that window; everyone else is reached from the owner's own phone
 * (wa.me links on the Broadcast page). "{name}" is replaced by each name.
 */
export async function sendBroadcast(message: string): Promise<BroadcastResult> {
  const owner = await getOwner();
  if (!owner || !(isPaid(owner.plan, owner.accessUntil) && hasReports(owner.plan))) return { ok: false, error: "plan" };
  const text = String(message ?? "").trim().slice(0, 1000);
  if (!text) return { ok: false, error: "empty" };
  const knowledge = await getKnowledge();
  const phoneNumberId = knowledge?.whatsapp_phone_number_id;
  if (!phoneNumberId) return { ok: false, error: "no_whatsapp" };

  const supabase = await createClient();
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data: recent } = await supabase.from("messages").select("conversation_id").eq("role", "customer").gte("created_at", since).limit(5000);
  const ids = [...new Set((recent ?? []).map((r) => r.conversation_id as string))];
  if (!ids.length) return { ok: false, error: "none" };
  const { data: convs } = await supabase
    .from("conversations")
    .select("id, customer_phone, customer_name")
    .in("id", ids.slice(0, MAX))
    .eq("channel", "whatsapp");
  if (!convs?.length) return { ok: false, error: "none" };

  const db = createAdminClient();
  let sent = 0;
  let failed = 0;
  for (const c of convs) {
    const body = text.replaceAll("{name}", String(c.customer_name ?? "").trim() || "");
    const ok = await sendText(String(phoneNumberId), String(c.customer_phone), body);
    if (ok) {
      sent++;
      await db.from("messages").insert({ conversation_id: c.id, business_id: owner.businessId, role: "assistant", content: body });
    } else failed++;
  }
  logger.info("broadcast_sent", { businessId: owner.businessId, sent, failed });
  return { ok: true, sent, failed };
}
