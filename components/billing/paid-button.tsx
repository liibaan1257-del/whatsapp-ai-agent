"use client";

import { useActionState } from "react";
import { BadgeCheck, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { requestActivation, type ActivationState } from "@/lib/dashboard/billing-request";
import type { Messages } from "@/lib/i18n/dictionaries";

/**
 * "I've paid — activate my plan": alerts the operator so they verify the payment
 * and activate fast. Shows a confirmation once sent; it does not activate itself.
 */
export function PaidButton({ m, size = "sm" }: { m: Messages; size?: "sm" | "default" }) {
  const [state, action, pending] = useActionState<ActivationState, FormData>(requestActivation, {});

  if (state.ok) {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-brand">
        <CheckCircle2 aria-hidden="true" className="size-4 shrink-0" />
        {m.billing.paidSent}
      </p>
    );
  }

  return (
    <form action={action}>
      <Button type="submit" variant="outline" size={size} disabled={pending}>
        <BadgeCheck aria-hidden="true" />
        {m.billing.paidButton}
      </Button>
      {state.error ? <p className="mt-2 text-sm text-destructive">{state.error}</p> : null}
    </form>
  );
}
