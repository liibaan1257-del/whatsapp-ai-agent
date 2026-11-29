"use server";

import { refresh } from "next/cache";
import { getOwner } from "@/lib/auth/session";
import { hasReports, isPaid } from "@/lib/billing";
import { EXPENSE_CATEGORIES } from "@/lib/expenses";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";

/** Record an expense (rent, salaries, stock bought...). */
export async function addExpense(formData: FormData): Promise<void> {
  const owner = await getOwner();
  if (!owner || !(isPaid(owner.plan, owner.accessUntil) && hasReports(owner.plan))) return;
  const amount = Number(String(formData.get("amount") ?? "").replace(/[,\s]/g, ""));
  if (!Number.isFinite(amount) || amount <= 0 || amount >= 1e12) return;
  const raw = String(formData.get("category") ?? "other");
  const category = (EXPENSE_CATEGORIES as readonly string[]).includes(raw) ? raw : "other";
  const note = String(formData.get("note") ?? "").trim().slice(0, 200);
  const day = String(formData.get("spent_on") ?? "");
  const spent_on = /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : undefined;
  const { error } = await (await createClient())
    .from("expenses")
    .insert({ business_id: owner.businessId, amount: Math.round(amount * 100) / 100, category, note, ...(spent_on ? { spent_on } : {}) });
  if (error) logger.error("expense_insert_failed", { code: error.code });
  refresh();
}

export async function deleteExpense(formData: FormData): Promise<void> {
  const owner = await getOwner();
  if (!owner) return;
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { error } = await (await createClient()).from("expenses").delete().eq("id", id);
  if (error) logger.error("expense_delete_failed", { code: error.code });
  refresh();
}
