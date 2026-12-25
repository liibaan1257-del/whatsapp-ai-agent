"use server";

import { getOwner } from "@/lib/auth/session";
import { requestMessages } from "@/lib/i18n/server";
import { logger } from "@/lib/logger";
import { notifyOperator } from "@/lib/notify";
import { siteUrl } from "@/lib/site";

export type ActivationState = { ok?: boolean; error?: string };

/**
 * Customer taps "I've paid": alerts the operator at once so they can verify the
 * money arrived (EVC/mobile money/bank) and activate the plan fast. It never
 * activates on its own — activation stays a manual, verified step on the Admin
 * page, so an unpaid claim can't unlock a plan.
 */
export async function requestActivation(_prev: ActivationState, _formData: FormData): Promise<ActivationState> {
  const m = await requestMessages();
  const owner = await getOwner();
  if (!owner) return { error: m.billing.expired };

  const who =
    [(owner.fullName ?? "").replace(/\s+/g, " "), owner.businessName && `(${owner.businessName})`].filter(Boolean).join(" ") ||
    owner.email ||
    "A customer";

  logger.info("activation_requested", { businessId: owner.businessId, plan: owner.plan });

  await notifyOperator(
    `💳 Payment claim: ${who}`,
    [
      `${who} (${owner.email ?? "no email"}) says they PAID and want their plan activated.`,
      `Current plan: ${owner.plan}`,
      owner.businessName ? `Business: ${owner.businessName}` : "",
      "",
      "⚠️ Verify the money actually arrived (EVC/mobile money/bank) BEFORE activating.",
      `Then open Admin and extend their access: ${siteUrl()}/dashboard/admin`,
      "",
      `Time: ${new Date().toISOString()}`,
    ]
      .filter(Boolean)
      .join("\n"),
  );

  return { ok: true };
}
