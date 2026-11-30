"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { Sparkles } from "lucide-react";
import { useI18n } from "@/components/i18n/provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { TEMPLATE_EMOJI, TEMPLATE_KINDS, type TemplateKind } from "@/lib/business-templates";
import { applyTemplate, quickSetup, type QuickSetupState } from "@/lib/dashboard/quick-setup-actions";
import { cn } from "@/lib/utils";

/** One business type: a single tap fills the knowledge base from its template. */
function KindButton({ kind, label, busyLabel }: { kind: TemplateKind; label: string; busyLabel: string }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name="kind"
      value={kind}
      disabled={pending}
      className="flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border bg-background px-2 py-2 text-center text-sm font-medium transition hover:border-brand hover:bg-brand/5 disabled:opacity-60"
    >
      <span className="text-2xl" aria-hidden="true">
        {TEMPLATE_EMOJI[kind]}
      </span>
      <span className="leading-tight">{pending ? busyLabel : label}</span>
    </button>
  );
}

/**
 * First thing a new owner sees on the dashboard while the bot knows nothing:
 * tap a business type and typical items, prices (in the local currency) and
 * hours are filled in at once, then the Chat tester opens. "Other" keeps the
 * describe-it-in-words flow, which the AI turns into a knowledge base.
 */
export function StartWizard() {
  const t = useI18n().m.onboarding;
  const [other, setOther] = useState(false);
  const [text, setText] = useState("");
  const [state, action, pending] = useActionState<QuickSetupState, FormData>(quickSetup, {});

  return (
    <Card className="mb-6 border-brand/50 bg-brand/5">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-xl">
          <Sparkles className="size-5 text-brand" aria-hidden="true" />
          {t.title}
        </CardTitle>
        <CardDescription>{t.oneTapHint}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm font-medium">{t.step1}</p>
        <form action={applyTemplate} className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-6">
          {TEMPLATE_KINDS.map((k) => (
            <KindButton key={k} kind={k} label={t.kinds[k]} busyLabel={t.working} />
          ))}
          <button
            type="button"
            onClick={() => {
              setOther(true);
              setText((v) => v || t.examples.other);
            }}
            aria-pressed={other}
            className={cn(
              "flex min-h-16 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2 text-center text-sm font-medium transition",
              other ? "border-brand bg-brand text-brand-foreground" : "bg-background hover:border-brand",
            )}
          >
            <span className="text-2xl" aria-hidden="true">
              ➕
            </span>
            <span className="leading-tight">{t.kinds.other}</span>
          </button>
        </form>

        {other ? (
          <form action={action} className="space-y-3">
            <input type="hidden" name="then" value="chat-test" />
            <div>
              <p className="text-sm font-medium">{t.step2}</p>
              <p className="mb-2 text-xs text-muted-foreground">{t.step2Hint}</p>
              <Textarea
                name="text"
                rows={6}
                maxLength={3000}
                minLength={20}
                required
                value={text}
                onChange={(e) => setText(e.target.value)}
                disabled={pending}
                aria-label={t.step2}
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="brand" size="lg" disabled={pending || text.trim().length < 20}>
                <Sparkles aria-hidden="true" />
                {pending ? t.working : t.button}
              </Button>
              {state.error ? (
                <p role="alert" className="text-sm text-destructive">
                  {state.error}
                </p>
              ) : state.ok ? (
                <p role="status" className="text-sm text-brand">
                  {t.done}
                </p>
              ) : null}
            </div>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
