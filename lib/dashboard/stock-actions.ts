"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getOwner } from "@/lib/auth/session";
import { hasInventory, isPaid } from "@/lib/billing";
import { logger } from "@/lib/logger";
import { createClient } from "@/lib/supabase/server";

function toInt(v: FormDataEntryValue | null, fallback: number): number {
  const n = Math.trunc(Number(String(v ?? "").replace(/[,\s]/g, "")));
  return Number.isFinite(n) ? Math.min(Math.max(0, n), 1_000_000) : fallback;
}

/**
 * Set an item's stock. `mode` "set" replaces the count, "add" adds to it
 * (a delivery came in). Creates the row the first time an item is stocked.
 */
export async function saveStock(formData: FormData): Promise<void> {
  const owner = await getOwner();
  if (!owner || !(isPaid(owner.plan, owner.accessUntil) && hasInventory(owner.plan))) return;
  const item = String(formData.get("item") ?? "").trim().slice(0, 120);
  if (!item) return;
  const mode = formData.get("mode") === "add" ? "add" : "set";
  const qty = toInt(formData.get("quantity"), 0);
  const lowAt = toInt(formData.get("low_at"), 5);
  const rawCode = formData.get("barcode");
  const barcode = rawCode == null ? undefined : String(rawCode).trim().replace(/\s+/g, "") || null;
  if (barcode && !/^[0-9A-Za-z-]{4,64}$/.test(barcode)) return;

  const supabase = await createClient();
  const { data: rows } = await supabase.from("inventory").select("id, item, quantity").ilike("item", item.replace(/[%_\\]/g, "\\$&"));
  const existing = (rows ?? []).find((r) => r.item.toLowerCase() === item.toLowerCase());
  if (existing) {
    const quantity = mode === "add" ? Math.min(existing.quantity + qty, 1_000_000) : qty;
    const { error } = await supabase
      .from("inventory")
      .update({ quantity, low_at: lowAt, updated_at: new Date().toISOString(), ...(barcode !== undefined ? { barcode } : {}) })
      .eq("id", existing.id);
    if (error?.code === "23505") redirect("/dashboard/stock?err=barcode");
    if (error) logger.error("stock_update_failed", { code: error.code });
  } else {
    const { error } = await supabase.from("inventory").insert({ business_id: owner.businessId, item, quantity: qty, low_at: lowAt, ...(barcode ? { barcode } : {}) });
    if (error?.code === "23505") redirect(barcode ? "/dashboard/stock?err=barcode" : "/dashboard/stock");
    if (error) logger.error("stock_insert_failed", { code: error.code });
  }
  refresh();
}

/** Stop tracking an item's stock. */
export async function deleteStock(formData: FormData): Promise<void> {
  const owner = await getOwner();
  if (!owner) return;
  const id = String(formData.get("id") ?? "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return;
  const { error } = await (await createClient()).from("inventory").delete().eq("id", id);
  if (error) logger.error("stock_delete_failed", { code: error.code });
  refresh();
}

/** Start tracking several items at once: one form with an `item` and `quantity` per row; empty quantities are skipped. */
export async function saveStockBulk(formData: FormData): Promise<void> {
  const owner = await getOwner();
  if (!owner || !(isPaid(owner.plan, owner.accessUntil) && hasInventory(owner.plan))) return;
  const items = formData.getAll("item").map((v) => String(v).trim().slice(0, 120));
  const qtys = formData.getAll("quantity").map((v) => String(v).trim());
  const rows = items
    .map((item, i) => ({ item, raw: qtys[i] ?? "" }))
    .filter((r) => r.item && r.raw !== "")
    .map((r) => ({ business_id: owner.businessId, item: r.item, quantity: toInt(r.raw, 0), low_at: 5 }))
    .slice(0, 200);
  if (!rows.length) return;
  const supabase = await createClient();
  const { data: existing } = await supabase.from("inventory").select("item");
  const have = new Set((existing ?? []).map((r) => r.item.toLowerCase()));
  const fresh = rows.filter((r) => !have.has(r.item.toLowerCase()));
  if (fresh.length) {
    const { error } = await supabase.from("inventory").insert(fresh);
    if (error) logger.error("stock_bulk_insert_failed", { code: error.code });
  }
  refresh();
}
