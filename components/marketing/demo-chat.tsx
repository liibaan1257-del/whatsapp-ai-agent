"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import type { Locale } from "@/lib/i18n/config";
import { cn } from "@/lib/utils";

/**
 * The landing-page "try the bot" demo: a visitor chats with a sample shop's
 * assistant (real AI, via /api/demo) before signing up. Its labels live here,
 * in Somali and English, so the widget needs no new keys in every locale file;
 * the assistant itself answers in the visitor's own language.
 */

type Turn = { role: "user" | "assistant"; content: string; time: string };

const COPY = {
  en: {
    business: "Dukaanka Barwaaqo",
    online: "ReplyBooker · online 24/7",
    greeting: "Hi! 👋 I'm the WhatsApp assistant for Dukaanka Barwaaqo. How can I help you?",
    chips: ["How much is 25kg rice?", "What are your hours?", "Do you deliver?"],
    placeholder: "Type your question…",
    send: "Send",
    error: "Sorry, something went wrong. Please try again.",
    limit: "That's the demo limit 🙂 Create your own to keep going.",
    ctaTitle: "See how it works? 🎉",
    ctaBody: "Leave your name and WhatsApp — Liban will set up your own bot for free.",
    ctaBtn: "Have Liban set it up",
    namePh: "Your name",
    waPh: "WhatsApp (e.g. 2526…)",
    leadThanks: "Thank you! 🎉 Liban will message you on WhatsApp soon.",
    leadErr: "Couldn't send. Please check your number and try again.",
    orSignup: "or create it yourself →",
    note: "This is a live demo — the real bot runs on Claude AI.",
  },
  so: {
    business: "Dukaanka Barwaaqo",
    online: "ReplyBooker · online 24/7",
    greeting: "Salaan! 👋 Waxaan ahay caawiyaha WhatsApp ee Dukaanka Barwaaqo. Sidee kaa caawin karaa?",
    chips: ["Imisa ayaa bariis 25kg?", "Goorma furan tihiin?", "Ma gaadhsiisaan?"],
    placeholder: "Qor su'aashaada…",
    send: "Dir",
    error: "Waan ka xumahay, wax baa khaldamay. Isku day mar kale.",
    limit: "Taasi waa xadka demo-ga 🙂 Samee kaaga si aad u sii wadato.",
    ctaTitle: "Waad aragtay sida ay u shaqeyso? 🎉",
    ctaBody: "Ku reeb magacaaga iyo WhatsApp — Liban wuu kuu dejin doonaa kaaga BILAASH.",
    ctaBtn: "Liban ha i soo dejiyo",
    namePh: "Magacaaga",
    waPh: "WhatsApp (tusaale 2526…)",
    leadThanks: "Mahadsanid! 🎉 Liban wuu kugu soo diri doonaa WhatsApp dhawaan.",
    leadErr: "Lama dirin. Hubi lambarkaaga, isku day mar kale.",
    orSignup: "ama adiga samee →",
    note: "Kani waa demo dhab ah — botka wuxuu ku shaqeeyaa Claude AI.",
  },
} as const;

const MAX_USER_TURNS = 5;

/** Current HH:MM. Only ever called in event handlers or effects, never during render/prerender. */
function stamp(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

export function DemoChat({ lang }: { lang: Locale }) {
  const t = lang === "so" ? COPY.so : COPY.en;
  const [messages, setMessages] = useState<Turn[]>([{ role: "assistant", content: t.greeting, time: "" }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [showCta, setShowCta] = useState(false);
  const [limited, setLimited] = useState(false);
  const [leadName, setLeadName] = useState("");
  const [leadWa, setLeadWa] = useState("");
  const [leadStatus, setLeadStatus] = useState<"idle" | "sending" | "done" | "error">("idle");
  const threadRef = useRef<HTMLDivElement>(null);

  const userTurns = messages.filter((m) => m.role === "user").length;
  const atLimit = limited || userTurns >= MAX_USER_TURNS;

  // Stamp the greeting after mount, so no clock is read during prerender.
  useEffect(() => {
    setMessages((prev) => (prev.length === 1 && !prev[0].time ? [{ ...prev[0], time: stamp() }] : prev));
  }, []);

  useEffect(() => {
    const el = threadRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  async function ask(text: string) {
    const question = text.trim();
    if (!question || busy || atLimit) return;
    const next: Turn[] = [...messages, { role: "user", content: question, time: stamp() }];
    setMessages(next);
    setInput("");
    setBusy(true);
    try {
      const res = await fetch("/api/demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.map((m) => ({ role: m.role, content: m.content })) }),
      });
      if (res.status === 429) {
        setLimited(true);
        setMessages((prev) => [...prev, { role: "assistant", content: t.limit, time: stamp() }]);
        return;
      }
      const data = (await res.json().catch(() => null)) as { reply?: string } | null;
      const reply = res.ok && data?.reply ? data.reply : t.error;
      setMessages((prev) => [...prev, { role: "assistant", content: reply, time: stamp() }]);
      if (next.filter((m) => m.role === "user").length >= 2) setShowCta(true);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", content: t.error, time: stamp() }]);
    } finally {
      setBusy(false);
    }
  }

  /** The visitor leaves their name + WhatsApp so the operator can follow up. */
  async function submitLead() {
    const wa = leadWa.replace(/[^0-9]/g, "");
    if (wa.length < 7 || leadStatus === "sending") return;
    setLeadStatus("sending");
    const lastQuestion = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
    try {
      const res = await fetch("/api/demo-lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: leadName, whatsapp: wa, question: lastQuestion, lang }),
      });
      setLeadStatus(res.ok ? "done" : "error");
    } catch {
      setLeadStatus("error");
    }
  }

  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="overflow-hidden rounded-[2rem] border-8 border-foreground/10 bg-card shadow-xl">
        {/* Header */}
        <div className="flex items-center gap-3 bg-brand px-4 py-3 text-brand-foreground">
          <span className="grid size-9 place-items-center rounded-full bg-brand-foreground/20">
            <MessageCircle className="size-4" aria-hidden="true" />
          </span>
          <div className="leading-tight">
            <p className="text-sm font-semibold">{t.business}</p>
            <p className="flex items-center gap-1.5 text-xs">
              <span className="inline-block size-1.5 rounded-full bg-emerald-200" aria-hidden="true" />
              {t.online}
            </p>
          </div>
        </div>

        {/* Thread */}
        <div ref={threadRef} className="flex h-80 flex-col gap-2 overflow-y-auto bg-muted/40 p-4" role="log" aria-live="polite">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={cn(
                "max-w-[85%] rounded-xl px-3 py-2 text-sm shadow-xs",
                msg.role === "assistant" ? "self-start rounded-bl-sm bg-background" : "self-end rounded-br-sm bg-brand/20",
              )}
            >
              <p className="whitespace-pre-wrap">{msg.content}</p>
              {msg.time ? <span className="mt-1 block text-right text-[0.65rem] text-muted-foreground">{msg.time}</span> : null}
            </div>
          ))}
          {busy ? (
            <div className="flex items-center gap-1 self-start rounded-xl rounded-bl-sm bg-background px-3.5 py-3 shadow-xs" aria-label="…">
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.2s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.1s]" />
              <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
            </div>
          ) : null}
        </div>

        {/* Suggested questions (only before the first question) */}
        {userTurns === 0 ? (
          <div className="flex flex-wrap gap-2 bg-muted/40 px-4 pt-1 pb-2">
            {t.chips.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => ask(c)}
                className="rounded-full border border-brand/40 bg-card px-3 py-1.5 text-xs font-medium text-brand transition-colors hover:bg-brand/10"
              >
                {c}
              </button>
            ))}
          </div>
        ) : null}

        {/* Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(input);
          }}
          className="flex gap-2 border-t bg-muted/40 p-3"
        >
          <label htmlFor="demo_input" className="sr-only">
            {t.placeholder}
          </label>
          <input
            id="demo_input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={busy || atLimit}
            placeholder={atLimit ? t.limit : t.placeholder}
            autoComplete="off"
            maxLength={500}
            className="min-w-0 flex-1 rounded-full border bg-background px-4 py-2.5 text-sm focus:outline-2 focus:outline-brand disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={busy || atLimit || !input.trim()}
            aria-label={t.send}
            className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-white transition-colors hover:bg-brand/90 disabled:opacity-50"
          >
            <Send className="size-5" aria-hidden="true" />
          </button>
        </form>
      </div>

      {/* Conversion call-to-action, after the visitor has felt the bot answer */}
      {showCta ? (
        <div className="mt-3 rounded-2xl bg-gradient-to-br from-brand to-brand/80 p-4 text-center text-white shadow-lg">
          <h3 className="text-lg font-semibold">{t.ctaTitle}</h3>
          {leadStatus === "done" ? (
            <p className="mt-1 text-sm text-white/95">{t.leadThanks}</p>
          ) : (
            <>
              <p className="mt-0.5 text-sm text-white/90">{t.ctaBody}</p>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submitLead();
                }}
                className="mt-3 flex flex-col gap-2"
              >
                <label htmlFor="lead_name" className="sr-only">
                  {t.namePh}
                </label>
                <input
                  id="lead_name"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  placeholder={t.namePh}
                  autoComplete="name"
                  maxLength={80}
                  className="w-full rounded-full border-0 bg-white/95 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-white"
                />
                <label htmlFor="lead_wa" className="sr-only">
                  {t.waPh}
                </label>
                <input
                  id="lead_wa"
                  value={leadWa}
                  onChange={(e) => setLeadWa(e.target.value)}
                  placeholder={t.waPh}
                  inputMode="tel"
                  autoComplete="tel"
                  maxLength={20}
                  className="w-full rounded-full border-0 bg-white/95 px-4 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-2 focus:outline-white"
                />
                <button
                  type="submit"
                  disabled={leadStatus === "sending" || leadWa.replace(/[^0-9]/g, "").length < 7}
                  className="rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-brand hover:bg-emerald-50 disabled:opacity-60"
                >
                  {t.ctaBtn}
                </button>
                {leadStatus === "error" ? <p className="text-xs text-white/90">{t.leadErr}</p> : null}
              </form>
              <Link href="/signup" className="mt-2 inline-block text-xs font-medium text-white/80 underline hover:text-white">
                {t.orSignup}
              </Link>
            </>
          )}
        </div>
      ) : null}

      <p className="mt-3 text-center text-xs text-muted-foreground">{t.note}</p>
    </div>
  );
}
