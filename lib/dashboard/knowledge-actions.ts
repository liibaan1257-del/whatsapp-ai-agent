"use server";

import { refresh } from "next/cache";
import { getOwner } from "@/lib/auth/session";
import type { Messages } from "@/lib/i18n/dictionaries";
import { requestMessages } from "@/lib/i18n/server";
import { isValidTimeZone, knowledgeSchema } from "@/lib/knowledge";
import { logger } from "@/lib/logger";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type KnowledgeState = { ok?: boolean; error?: string; fieldErrors?: Record<string, string> };

/** A validation problem in the dashboard language, chosen by the field it's about. */
function fieldMessage(path: PropertyKey[], e: Messages["knowledge"]["errors"], r: Messages["reminders"]): string {
  const [top] = path;
  const last = path.at(-1);
  if (top === "working_hours") return last === "open" || last === "close" ? e.hhmm : e.hoursOrder;
  if (last === "duration_minutes") return e.duration;
  if (last === "name" || last === "question" || last === "answer" || last === "title") return e.required;
  if (top === "topic_videos" && last === "url") return e.invalid;
  if (top === "whatsapp_phone_number_id") return e.phoneDigits;
  if (top === "twilio_whatsapp_number") return e.twilioFormat;
  if (top === "reminder_template") return r.errTemplate;
  if (top === "reminder_template_lang") return r.errLang;
  if (top === "currency") return e.currency;
  if (top === "timezone") return e.timezone;
  return e.invalid;
}

/**
 * Saves the knowledge base. Validated with the same schema the AI uses, then
 * written as the signed-in owner (RLS + column grants limit it to their own
 * business and to these fields).
 */
export async function saveKnowledge(payload: unknown): Promise<KnowledgeState> {
  const m = await requestMessages();
  const e = m.knowledge.errors;
  const owner = await getOwner();
  if (!owner) return { error: m.common.signInAgain };

  const parsed = knowledgeSchema.safeParse(payload);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path.join(".");
      fieldErrors[key] ??= fieldMessage(issue.path, e, m.reminders);
    }
    return { error: e.fix, fieldErrors };
  }
  const k = parsed.data;
  if (!Intl.supportedValuesOf("currency").includes(k.currency)) {
    return { error: e.currency, fieldErrors: { currency: e.currency } };
  }
  if (!isValidTimeZone(k.timezone)) return { error: e.timezone, fieldErrors: { timezone: e.timezone } };

  // Closed days are stored as null so the AI sees every day explicitly.
  const supabase = await createClient();
  const { error } = await supabase
    .from("business_knowledge")
    .update({
      business_name: k.business_name,
      description: k.description,
      services: k.services,
      working_hours: k.working_hours,
      faqs: k.faqs,
      booking_policy: k.booking_policy,
      timezone: k.timezone,
      currency: k.currency,
      time_format: k.time_format,
      reminders_enabled: k.reminders_enabled,
      reminder_template: k.reminder_template,
      reminder_template_lang: k.reminder_template_lang,
      ai_enabled: k.ai_enabled,
      welcome_video_url: k.welcome_video_url || null,
      welcome_video_caption: k.welcome_video_caption,
      topic_videos: k.topic_videos,
    })
    .eq("owner_id", owner.id);

  if (error) {
    if (error.message.includes("invalid_timezone")) return { error: e.timezone, fieldErrors: { timezone: e.timezone } };
    logger.error("knowledge_save_failed", { ownerId: owner.id, code: error.code });
    return { error: e.saveFailed };
  }

  // WhatsApp routing decides which business receives a number's messages, so
  // only the operator sets it (owners can't write these columns at all).
  if (owner.isAdmin) {
    const { error: routeError } = await createAdminClient()
      .from("business_knowledge")
      .update({
        whatsapp_phone_number_id: k.whatsapp_phone_number_id || null,
        twilio_whatsapp_number: k.twilio_whatsapp_number || null,
      })
      .eq("id", owner.businessId);
    if (routeError) return routingError(routeError, e, owner.id);
  }
  refresh();
  return { ok: true };
}

function routingError(error: { code?: string; message: string }, e: Messages["knowledge"]["errors"], ownerId: string): KnowledgeState {
  if (error.code === "23505" && error.message.includes("twilio")) {
    return { error: e.twilioInUse, fieldErrors: { twilio_whatsapp_number: e.inUse } };
  }
  if (error.code === "23505") return { error: e.phoneInUse, fieldErrors: { whatsapp_phone_number_id: e.inUse } };
  logger.error("knowledge_routing_failed", { ownerId, code: error.code });
  return { error: e.saveFailed };
}
