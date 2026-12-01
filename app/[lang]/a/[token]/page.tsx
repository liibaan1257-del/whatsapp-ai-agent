import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Check, Gift, HandCoins } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { ayuutoMoney, currentRound, roundDate } from "@/lib/ayuuto";
import { fmt } from "@/lib/i18n/config";
import { getMessages } from "@/lib/i18n/dictionaries";
import { localeFrom } from "@/lib/i18n/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Read-only view of an ayuuto group for its members (names, order and who has paid; no phone numbers). */
export default function AyuutoPublicPage({ params }: PageProps<"/[lang]/a/[token]">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto mt-10 h-96 max-w-xl rounded-xl" />}>
      <View params={params} />
    </Suspense>
  );
}

async function View({ params }: { params: PageProps<"/[lang]/a/[token]">["params"] }) {
  const { lang, token } = await params;
  const locale = localeFrom(lang);
  const t = getMessages(locale).ayuuto;
  if (!/^[0-9a-f]{32}$/.test(token)) notFound();
  const db = createAdminClient();
  const { data: g } = await db.from("ayuuto_groups").select("id, name, amount, currency, frequency, start_date").eq("share_token", token).maybeSingle();
  if (!g) notFound();
  const [{ data: memberRows }, { data: payRows }] = await Promise.all([
    db.from("ayuuto_members").select("id, name, position").eq("group_id", g.id).order("position"),
    db.from("ayuuto_payments").select("member_id, round").eq("group_id", g.id),
  ]);
  const members = memberRows ?? [];
  const rounds = Math.max(members.length, 1);
  const round = currentRound(g, rounds, new Date().toISOString().slice(0, 10));
  const paid = new Set((payRows ?? []).filter((p) => p.round === round).map((p) => p.member_id));
  const receiver = members[round - 1];
  const money = (n: number) => ayuutoMoney(n, g.currency, locale);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const dateOf = (n: number) => day.format(new Date(`${roundDate(g, n)}T12:00:00Z`));

  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-10">
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-2xl bg-brand/10 text-brand">
          <HandCoins className="size-6" aria-hidden="true" />
        </span>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">{g.name}</h1>
          <p className="text-sm text-muted-foreground">
            {money(Number(g.amount))} · {g.frequency === "weekly" ? t.weekly : t.monthly} · {fmt(t.membersCount, { n: members.length })}
          </p>
        </div>
      </div>

      <div className="rounded-2xl border bg-brand/5 p-5">
        <p className="text-sm text-muted-foreground">{fmt(t.roundOf, { n: round, total: rounds })} · {dateOf(round)}</p>
        <p className="mt-1 flex items-center gap-2 text-xl font-bold">
          <Gift className="size-5 text-brand" aria-hidden="true" />
          {receiver?.name ?? "—"}
        </p>
        <p className="mt-1 text-sm">
          {t.paidThisRound}: <strong className="tabular-nums">{paid.size}/{members.length}</strong>
        </p>
      </div>

      <ol className="divide-y rounded-2xl border">
        {members.map((mem, i) => (
          <li key={mem.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
            <span className="flex items-center gap-3">
              <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${i + 1 === round ? "bg-brand text-brand-foreground" : "bg-muted"}`}>{i + 1}</span>
              <span>
                <span className="block font-medium">{mem.name}</span>
                <span className="text-xs text-muted-foreground">
                  {t.receives} {dateOf(i + 1)}
                </span>
              </span>
            </span>
            {paid.has(mem.id) ? (
              <span className="flex items-center gap-1 text-xs font-medium text-brand">
                <Check className="size-4" aria-hidden="true" />
                {t.paid}
              </span>
            ) : (
              <span className="text-xs text-muted-foreground">{t.notPaid}</span>
            )}
          </li>
        ))}
      </ol>

      <p className="text-center text-xs text-muted-foreground">
        {t.poweredBy}{" "}
        <Link href="/" className="font-medium text-brand hover:underline">
          ReplyBooker
        </Link>
      </p>
    </main>
  );
}
