"use client";

import { useState } from "react";
import { Bot, Check, MessageCircle, Send } from "lucide-react";
import { useI18n } from "@/components/i18n/provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { sendBroadcast } from "@/lib/dashboard/broadcast-actions";
import { fmt } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

type Contact = { key: string; name: string; phone: string };

/** One message to everyone: through the bot (customers who wrote in the last 24h), or one wa.me link per contact. */
export function BroadcastClient({ contacts, recentCount, botReady }: { contacts: Contact[]; recentCount: number; botReady: boolean }) {
  const t = useI18n().m.broadcast;
  const [message, setMessage] = useState(t.defaultMessage);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [sent, setSent] = useState<Set<string>>(new Set());

  const textFor = (c: Contact) => message.replaceAll("{name}", c.name);
  const link = (c: Contact) => `https://wa.me/${c.phone}?text=${encodeURIComponent(textFor(c))}`;
  const done = contacts.filter((c) => sent.has(c.key)).length;
  const next = contacts.find((c) => !sent.has(c.key));
  const mark = (c: Contact) => setSent((s) => new Set(s).add(c.key));

  async function viaBot() {
    if (!message.trim() || sending) return;
    if (!window.confirm(fmt(t.confirm, { n: recentCount }))) return;
    setSending(true);
    setResult(null);
    const res = await sendBroadcast(message).catch(() => null);
    setSending(false);
    if (!res) setResult(t.error);
    else if (res.ok) setResult(fmt(t.botDone, { sent: res.sent, failed: res.failed }));
    else setResult(t.errors[res.error]);
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">✍️ {t.messageTitle}</CardTitle>
          <CardDescription>{t.messageHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <Textarea rows={4} maxLength={1000} value={message} onChange={(e) => setMessage(e.target.value)} aria-label={t.messageTitle} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Bot className="size-5 text-brand" aria-hidden="true" />
            {t.botTitle}
          </CardTitle>
          <CardDescription>{t.botHint}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="brand" onClick={viaBot} disabled={!botReady || !recentCount || sending || !message.trim()}>
            <Send aria-hidden="true" />
            {sending ? t.sending : fmt(t.botButton, { n: recentCount })}
          </Button>
          {!botReady ? <p className="text-sm text-muted-foreground">{t.errors.no_whatsapp}</p> : null}
          {result ? (
            <p role="status" className="text-sm font-medium text-brand">
              {result}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <MessageCircle className="size-5 text-brand" aria-hidden="true" />
            {t.phoneTitle}
          </CardTitle>
          <CardDescription>{t.phoneHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {contacts.length ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm font-medium">{fmt(t.progress, { done, total: contacts.length })}</p>
                {next ? (
                  <Button variant="brand" size="sm" asChild>
                    <a href={link(next)} target="_blank" rel="noopener noreferrer" onClick={() => mark(next)}>
                      {t.next} {next.name || `+${next.phone}`}
                    </a>
                  </Button>
                ) : null}
              </div>
              <ul className="max-h-96 divide-y overflow-y-auto rounded-lg border">
                {contacts.map((c) => {
                  const isSent = sent.has(c.key);
                  return (
                    <li key={c.key} className={cn("flex items-center justify-between gap-3 px-3 py-2 text-sm", isSent && "opacity-60")}>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{c.name || `+${c.phone}`}</span>
                        <span className="block truncate text-xs text-muted-foreground" dir="ltr">
                          +{c.phone}
                        </span>
                      </span>
                      {isSent ? (
                        <span className="flex shrink-0 items-center gap-1 text-xs font-medium text-brand">
                          <Check className="size-4" aria-hidden="true" />
                          {t.sent}
                        </span>
                      ) : (
                        <Button variant="outline" size="sm" asChild>
                          <a href={link(c)} target="_blank" rel="noopener noreferrer" onClick={() => mark(c)}>
                            <MessageCircle aria-hidden="true" />
                            {t.send}
                          </a>
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">{t.noContacts}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
