import "server-only";
import { contactWhatsappLink } from "@/lib/billing";
import { contactEmail } from "@/lib/contact";
import { logger } from "@/lib/logger";
import { notifyOperator, sendEmail } from "@/lib/notify";
import { siteUrl } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

const DAY = 86_400_000;

/**
 * Owners who signed up 24–48 hours ago and still have no services get one
 * friendly "can we help you set up?" email, and the operator gets one digest
 * with their WhatsApp numbers to follow up by hand. Run once a day (the
 * reminders cron): each signup falls in the window exactly once.
 */
export async function sendSetupNudges(now: Date = new Date()): Promise<{ setupNudges: number }> {
  const db = createAdminClient();
  const { data: rows, error } = await db
    .from("business_knowledge")
    .select("owner_id, business_name, services, owner_whatsapp, created_at")
    .gte("created_at", new Date(now.getTime() - 2 * DAY).toISOString())
    .lt("created_at", new Date(now.getTime() - DAY).toISOString());
  if (error) {
    logger.error("setup_nudge_query_failed", { code: error.code });
    return { setupNudges: 0 };
  }
  const stuck = (rows ?? []).filter((r) => !Array.isArray(r.services) || r.services.length === 0);
  if (!stuck.length) return { setupNudges: 0 };

  const { data: profiles } = await db.from("profiles").select("id, email, full_name").in("id", stuck.map((r) => r.owner_id));
  const site = siteUrl();
  const help = contactWhatsappLink("Asc, waxaan rabaa caawimaad dejinta ReplyBooker 👋") ?? site;
  const digest: string[] = [];
  let sent = 0;
  for (const r of stuck) {
    const p = profiles?.find((x) => x.id === r.owner_id);
    const name = String(p?.full_name ?? "").trim().split(/\s+/)[0] ?? "";
    if (p?.email && !/\+test/i.test(p.email)) {
      await sendEmail({
        to: p.email,
        replyTo: contactEmail(),
        subject: "Your ReplyBooker is one tap away / ReplyBooker-kaagu hal riix ayuu u jiraa 🎁",
        text: [
          `Salaan${name ? ` ${name}` : ""} 👋`,
          "",
          "Mahadsanid inaad isdiiwaangelisay! Akoonkaagu weli lama dejin.",
          "Hal riix ku dej: gal dashboard-ka, dooro nooca ganacsigaaga (makhaayad, dukaan, salon…), bot-kaaguna isla markiiba wuu shaqeynayaa.",
          `👉 ${site}/dashboard`,
          "",
          `Caawimaad ma rabtaa? BILAASH ayaan kuu dejinaynaa, WhatsApp nagu soo qor: ${help}`,
          "",
          "---",
          "",
          `Hi${name ? ` ${name}` : ""} 👋`,
          "",
          "Thanks for signing up! Your account isn't set up yet.",
          "It takes one tap: open the dashboard, pick your business type (restaurant, shop, salon…) and your bot works right away.",
          `👉 ${site}/dashboard`,
          "",
          `Want help? We'll set it up with you for free on WhatsApp: ${help}`,
          "",
          "Liibaan — ReplyBooker",
        ].join("\n"),
      });
      sent++;
    }
    const wa = r.owner_whatsapp
      ? `https://wa.me/${r.owner_whatsapp}?text=${encodeURIComponent("Asc 👋 Waa Liban, ReplyBooker. Ma ku caawinaa dejinta? BILAASH ayaan kuu dejinayaa 🎁")}`
      : "(no WhatsApp number)";
    digest.push(`• ${p?.full_name || p?.email || r.owner_id} — ${wa}`);
  }
  await notifyOperator(
    `${stuck.length} new owner(s) haven't set up / ${stuck.length} qof weli ma dejin`,
    ["Signed up 1–2 days ago, no services yet. Message them on WhatsApp:", "Waxay isdiiwaangeliyeen 1–2 maalmood ka hor, weli ma dejin:", "", ...digest, "", `${site}/dashboard/admin`].join("\n"),
  );
  logger.info("setup_nudges_sent", { stuck: stuck.length, emailed: sent });
  return { setupNudges: sent };
}
