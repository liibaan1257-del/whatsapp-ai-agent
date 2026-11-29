import "server-only";
import { formatDateTime } from "@/lib/format";
import type { Knowledge } from "@/lib/knowledge";
import { logger } from "@/lib/logger";
import { sendEmail } from "@/lib/notify";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

/** The business owner's login email, or null. */
async function ownerEmail(businessId: string): Promise<string | null> {
  const db = createAdminClient();
  const { data: biz } = await db.from("business_knowledge").select("owner_id").eq("id", businessId).maybeSingle();
  if (!biz) return null;
  const { data: profile } = await db.from("profiles").select("email").eq("id", biz.owner_id).maybeSingle();
  return profile?.email ?? null;
}

/** Emails the owner that the AI booked a WhatsApp customer, so they can confirm it. Best effort. */
export async function notifyOwnerOfBooking(
  businessId: string,
  knowledge: Knowledge,
  booking: { customerName: string; phone: string; service: string; start: Date },
): Promise<void> {
  try {
    const to = await ownerEmail(businessId);
    if (!to) return;
    const when = formatDateTime(booking.start.toISOString(), knowledge.timezone, knowledge.time_format);
    await sendEmail({
      to,
      subject: `New booking / Ballan cusub: ${booking.customerName} – ${booking.service}, ${when}`,
      text: [
        "New booking from WhatsApp / Ballan cusub oo WhatsApp ka timid",
        "",
        `Customer / Macmiil: ${booking.customerName} (+${booking.phone})`,
        `Service / Adeeg: ${booking.service}`,
        `Time / Waqti: ${when}`,
        "",
        `Confirm it / Xaqiiji: ${siteUrl()}/dashboard/bookings`,
      ].join("\n"),
    });
  } catch (error) {
    logger.warn("owner_booking_notify_failed", { error: String(error) });
  }
}

type OrderLine = { name: string; quantity: number; unitPrice: number | null; lineTotal: number | null };

/** Emails the owner that the AI took a WhatsApp order, so they can prepare it. Best effort. */
export async function notifyOwnerOfOrder(
  businessId: string,
  order: { customerName: string; phone: string; lines: OrderLine[]; total: number; currency: string; note: string },
): Promise<void> {
  try {
    const to = await ownerEmail(businessId);
    if (!to) return;
    const money = (n: number) => `${order.currency} ${n.toFixed(2)}`;
    const itemLines = order.lines.map(
      (l) => `• ${l.quantity} × ${l.name}${l.lineTotal != null ? ` = ${money(l.lineTotal)}` : ""}`,
    );
    await sendEmail({
      to,
      subject: `New order / Dalab cusub: ${order.customerName}${order.total > 0 ? ` – ${money(order.total)}` : ""}`,
      text: [
        "New order from WhatsApp / Dalab cusub oo WhatsApp ka timid",
        "",
        `Customer / Macmiil: ${order.customerName} (+${order.phone})`,
        "",
        "Items / Alaabta:",
        ...itemLines,
        ...(order.total > 0 ? ["", `Total / Wadarta: ${money(order.total)}`] : []),
        ...(order.note ? ["", `Note / Qoraal: ${order.note}`] : []),
        "",
        `See orders / Eeg dalabada: ${siteUrl()}/dashboard/orders`,
      ].join("\n"),
    });
  } catch (error) {
    logger.warn("owner_order_notify_failed", { error: String(error) });
  }
}

export type LowStockItem = { item: string; quantity: number; low_at: number };

/**
 * Tells the owner that items just ran low or out: by email, and on WhatsApp
 * from the business's own number when one is connected (WhatsApp only delivers
 * that while the owner has messaged the bot in the last 24 hours). Best effort.
 */
export async function notifyOwnerOfLowStock(businessId: string, items: LowStockItem[]): Promise<void> {
  if (!items.length) return;
  try {
    const lines = items.map((i) => (i.quantity <= 0 ? `• ${i.item}: 0 (finished / dhammaaday)` : `• ${i.item}: ${i.quantity} left / ayaa haray`));
    const text = [
      "⚠️ Low stock / Stock-gu wuu yaraaday",
      "",
      ...lines,
      "",
      `Restock / Ku dar: ${siteUrl()}/dashboard/stock`,
    ].join("\n");

    const to = await ownerEmail(businessId);
    if (to) {
      await sendEmail({ to, subject: `Low stock / Stock yar: ${items.map((i) => i.item).join(", ")}`, text });
    }

    const db = createAdminClient();
    const { data: biz } = await db.from("business_knowledge").select("whatsapp_phone_number_id, owner_whatsapp").eq("id", businessId).maybeSingle();
    if (biz?.whatsapp_phone_number_id && biz?.owner_whatsapp) {
      const { sendText } = await import("@/lib/whatsapp/meta");
      await sendText(String(biz.whatsapp_phone_number_id), String(biz.owner_whatsapp), text);
    }
  } catch (error) {
    logger.warn("owner_low_stock_notify_failed", { error: String(error) });
  }
}
