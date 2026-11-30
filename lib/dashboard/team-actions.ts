"use server";

import { refresh } from "next/cache";
import { getOwner } from "@/lib/auth/session";
import { hasReports, isPaid } from "@/lib/billing";
import { logger } from "@/lib/logger";
import { PIN_RE, pinHash } from "@/lib/staff";
import { createClient } from "@/lib/supabase/server";

async function paidOwner() {
  const owner = await getOwner();
  return owner && isPaid(owner.plan, owner.accessUntil) && hasReports(owner.plan) ? owner : null;
}

/** Add a staff member with a 4–6 digit PIN (optionally tied to a branch). */
export async function addStaff(formData: FormData): Promise<void> {
  const owner = await paidOwner();
  if (!owner) return;
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  const pin = String(formData.get("pin") ?? "").trim();
  const branch = String(formData.get("branch") ?? "").trim().slice(0, 60) || null;
  if (!name || !PIN_RE.test(pin)) return;
  const { error } = await (await createClient())
    .from("staff")
    .insert({ business_id: owner.businessId, name, pin_hash: pinHash(owner.businessId, pin), branch });
  if (error) logger.error("staff_insert_failed", { code: error.code });
  refresh();
}

export async function deleteStaff(formData: FormData): Promise<void> {
  const owner = await getOwner();
  if (!owner) return;
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { error } = await (await createClient()).from("staff").delete().eq("id", id);
  if (error) logger.error("staff_delete_failed", { code: error.code });
  refresh();
}

/** Branch names, one per line (max 20). */
export async function saveBranches(formData: FormData): Promise<void> {
  const owner = await paidOwner();
  if (!owner) return;
  const branches = [
    ...new Set(
      String(formData.get("branches") ?? "")
        .split("\n")
        .map((b) => b.replace(/\s+/g, " ").trim().slice(0, 60))
        .filter(Boolean),
    ),
  ].slice(0, 20);
  const { error } = await (await createClient()).from("business_knowledge").update({ branches }).eq("id", owner.businessId);
  if (error) logger.error("branches_save_failed", { code: error.code });
  refresh();
}

/** Loyalty: every N purchases (2–100) earns the reward; empty N turns it off. */
export async function saveLoyalty(formData: FormData): Promise<void> {
  const owner = await paidOwner();
  if (!owner) return;
  const raw = Number(String(formData.get("every") ?? "").trim());
  const every = Number.isInteger(raw) && raw >= 2 && raw <= 100 ? raw : null;
  const reward = String(formData.get("reward") ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
  const { error } = await (await createClient())
    .from("business_knowledge")
    .update({ loyalty_every: every, loyalty_reward: every ? reward : "" })
    .eq("id", owner.businessId);
  if (error) logger.error("loyalty_save_failed", { code: error.code });
  refresh();
}
