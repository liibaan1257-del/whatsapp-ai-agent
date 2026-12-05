import { formatPrice } from "@/lib/format";
import { DAY_LABELS, DAYS, type Knowledge } from "@/lib/knowledge";
import { displayHhmm } from "@/lib/time";

/** The business-specific part of the system prompt. */
export function describeBusiness(k: Knowledge): string {
  const lines: string[] = [];
  lines.push(`Business name: ${k.business_name || "(not set)"}`);
  if (k.description) lines.push(`About: ${k.description}`);
  lines.push(`Time zone: ${k.timezone}`);
  lines.push(`Currency: ${k.currency} (prices below are in ${k.currency} unless written otherwise)`);
  lines.push(`Write times for customers in ${k.time_format === "12h" ? "12-hour format (e.g. 2:30 PM)" : "24-hour format (e.g. 14:30)"}.`);

  lines.push("", "Services:");
  if (k.services.length === 0) lines.push("- (none listed yet: tell customers the team will share details)");
  for (const s of k.services) {
    const bits = [s.price && `price ${formatPrice(s.price, k.currency)}`, `${s.duration_minutes} min`].filter(Boolean).join(", ");
    lines.push(`- ${s.name} (${bits})${s.description ? `: ${s.description}` : ""}`);
  }
  if (k.soldOut?.length) {
    lines.push(
      "",
      `Sold out right now (do not take orders for these; say they are finished for now and suggest something else): ${k.soldOut.join(", ")}`,
    );
  }

  lines.push("", "Opening hours:");
  for (const day of DAYS) {
    const h = k.working_hours[day];
    lines.push(`- ${DAY_LABELS[day]}: ${h ? `${displayHhmm(h.open, k.time_format)}–${displayHhmm(h.close, k.time_format)}` : "closed"}`);
  }

  if (k.booking_policy) lines.push("", `Booking policy: ${k.booking_policy}`);

  if (k.faqs.length) {
    lines.push("", "FAQs:");
    for (const f of k.faqs) lines.push(`Q: ${f.question}`, `A: ${f.answer}`);
  }

  if (k.topic_videos.length) {
    lines.push(
      "",
      "Videos you can send:",
      "When the customer asks for one of these topics or for its video, set `video_title` to the exact title below and the video is sent to them automatically. Only set it when a video clearly fits what they asked for; otherwise leave it null.",
    );
    for (const v of k.topic_videos) lines.push(`- ${v.title}${v.caption ? `: ${v.caption}` : ""}`);
  }
  return lines.join("\n");
}
