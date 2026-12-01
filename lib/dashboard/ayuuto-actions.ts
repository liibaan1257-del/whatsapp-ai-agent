"use server";

import { randomInt } from "node:crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getOwner } from "@/lib/auth/session";
import { AYUUTO_CURRENCIES } from "@/lib/ayuuto";
import { logger } from "@/lib/logger";
import { normalizeWhatsapp } from "@/lib/phone";
import { createClient } from "@/lib/supabase/server";

const UUID = /^[0-9a-f-]{36}$/i;
const id = (v: FormDataEntryValue | null) => (UUID.test(String(v ?? "")) ? String(v) : null);

/** Create a group (free for every account). */
export async function createAyuutoGroup(formData: FormData): Promise<void> {
  const owner = await getOwner();
  if (!owner) return;
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 80);
  const amount = Number(String(formData.get("amount") ?? "").replace(/[,\s]/g, ""));
  const currency = String(formData.get("currency") ?? "USD").trim().toUpperCase();
  const frequency = formData.get("frequency") === "weekly" ? "weekly" : "monthly";
  const start = String(formData.get("start_date") ?? "");
  if (!name || !(amount > 0 && amount < 1e9) || !AYUUTO_CURRENCIES.includes(currency)) return;
  const { data, error } = await (await createClient())
    .from("ayuuto_groups")
    .insert({ business_id: owner.businessId, name, amount, currency, frequency, ...(/^\d{4}-\d{2}-\d{2}$/.test(start) ? { start_date: start } : {}) })
    .select("id")
    .single();
  if (error || !data) {
    logger.error("ayuuto_group_insert_failed", { code: error?.code });
    return;
  }
  redirect(`/dashboard/ayuuto/${data.id}`);
}

export async function deleteAyuutoGroup(formData: FormData): Promise<void> {
  const owner = await getOwner();
  const groupId = id(formData.get("group"));
  if (!owner || !groupId) return;
  await (await createClient()).from("ayuuto_groups").delete().eq("id", groupId);
  redirect("/dashboard/ayuuto");
}

/** Add a member at the end of the order. */
export async function addAyuutoMember(formData: FormData): Promise<void> {
  const owner = await getOwner();
  const groupId = id(formData.get("group"));
  if (!owner || !groupId) return;
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim().slice(0, 60);
  if (!name) return;
  const country = ((await headers()).get("x-vercel-ip-country") ?? "").toUpperCase();
  const phone = normalizeWhatsapp(String(formData.get("phone") ?? ""), country) || null;
  const supabase = await createClient();
  const { data: last } = await supabase.from("ayuuto_members").select("position").eq("group_id", groupId).order("position", { ascending: false }).limit(1);
  const position = (last?.[0]?.position ?? 0) + 1;
  if (position > 200) return;
  const { error } = await supabase.from("ayuuto_members").insert({ group_id: groupId, business_id: owner.businessId, name, phone, position });
  if (error) logger.error("ayuuto_member_insert_failed", { code: error.code });
  refresh();
}

/** Remove a member and close the gap in the order. */
export async function removeAyuutoMember(formData: FormData): Promise<void> {
  const owner = await getOwner();
  const memberId = id(formData.get("member"));
  const groupId = id(formData.get("group"));
  if (!owner || !memberId || !groupId) return;
  const supabase = await createClient();
  await supabase.from("ayuuto_members").delete().eq("id", memberId);
  await renumber(groupId);
  refresh();
}

/** Move a member one place up or down in the payout order. */
export async function moveAyuutoMember(formData: FormData): Promise<void> {
  const owner = await getOwner();
  const memberId = id(formData.get("member"));
  const groupId = id(formData.get("group"));
  if (!owner || !memberId || !groupId) return;
  const dir = formData.get("dir") === "up" ? -1 : 1;
  const supabase = await createClient();
  const { data } = await supabase.from("ayuuto_members").select("id, position").eq("group_id", groupId).order("position");
  const list = data ?? [];
  const i = list.findIndex((m) => m.id === memberId);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  await supabase.from("ayuuto_members").update({ position: list[j].position }).eq("id", list[i].id);
  await supabase.from("ayuuto_members").update({ position: list[i].position }).eq("id", list[j].id);
  refresh();
}

/** Fair random order (a lottery), drawn on the server. */
export async function shuffleAyuutoMembers(formData: FormData): Promise<void> {
  const owner = await getOwner();
  const groupId = id(formData.get("group"));
  if (!owner || !groupId) return;
  const supabase = await createClient();
  const { data } = await supabase.from("ayuuto_members").select("id").eq("group_id", groupId);
  const ids = (data ?? []).map((m) => m.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const k = randomInt(i + 1);
    [ids[i], ids[k]] = [ids[k], ids[i]];
  }
  for (let i = 0; i < ids.length; i++) await supabase.from("ayuuto_members").update({ position: i + 1 }).eq("id", ids[i]);
  refresh();
}

/** Mark a member as paid (or not) for a round. */
export async function toggleAyuutoPaid(formData: FormData): Promise<void> {
  const owner = await getOwner();
  const memberId = id(formData.get("member"));
  const groupId = id(formData.get("group"));
  const round = Math.trunc(Number(formData.get("round")));
  if (!owner || !memberId || !groupId || !(round >= 1 && round <= 200)) return;
  const supabase = await createClient();
  if (formData.get("paid") === "1") {
    await supabase.from("ayuuto_payments").delete().eq("member_id", memberId).eq("round", round);
  } else {
    const { error } = await supabase.from("ayuuto_payments").insert({ group_id: groupId, member_id: memberId, business_id: owner.businessId, round });
    if (error && error.code !== "23505") logger.error("ayuuto_payment_insert_failed", { code: error.code });
  }
  refresh();
}

async function renumber(groupId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("ayuuto_members").select("id, position").eq("group_id", groupId).order("position");
  for (const [i, m] of (data ?? []).entries()) if (m.position !== i + 1) await supabase.from("ayuuto_members").update({ position: i + 1 }).eq("id", m.id);
}
