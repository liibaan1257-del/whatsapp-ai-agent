import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowDown, ArrowLeft, ArrowUp, Check, Gift, MessageCircle, Shuffle, Trash2 } from "lucide-react";
import { CopyLink } from "@/components/dashboard/copy-link";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { requireOwner } from "@/lib/auth/session";
import { ayuutoMoney, currentRound, roundDate, type AyuutoGroup, type AyuutoMember } from "@/lib/ayuuto";
import { getKnowledge } from "@/lib/dashboard/data";
import {
  addAyuutoMember,
  deleteAyuutoGroup,
  moveAyuutoMember,
  removeAyuutoMember,
  shuffleAyuutoMembers,
  toggleAyuutoPaid,
} from "@/lib/dashboard/ayuuto-actions";
import { fmt, type Locale } from "@/lib/i18n/config";
import { getMessages, type Messages } from "@/lib/i18n/dictionaries";
import { localeFrom } from "@/lib/i18n/server";
import { siteUrl } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { partsInZone } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[lang]/dashboard/ayuuto/[id]">): Promise<Metadata> {
  return { title: getMessages(localeFrom((await params).lang)).ayuuto.title };
}

export default async function AyuutoGroupPage({ params, searchParams }: PageProps<"/[lang]/dashboard/ayuuto/[id]">) {
  const { lang, id } = await params;
  const r = Number((await searchParams).r);
  const locale = localeFrom(lang);
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Group id={id} pickedRound={Number.isInteger(r) ? r : null} locale={locale} m={getMessages(locale)} />
    </Suspense>
  );
}

function todayIn(tz: string): string {
  const p = partsInZone(new Date(), tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

async function Group({ id, pickedRound, locale, m }: { id: string; pickedRound: number | null; locale: Locale; m: Messages }) {
  const t = m.ayuuto;
  await requireOwner(`/dashboard/ayuuto/${id}`);
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const [knowledge, { data: g }, { data: memberRows }, { data: payRows }] = await Promise.all([
    getKnowledge(),
    supabase.from("ayuuto_groups").select("id, name, amount, currency, frequency, start_date, share_token").eq("id", id).maybeSingle(),
    supabase.from("ayuuto_members").select("id, name, phone, position").eq("group_id", id).order("position"),
    supabase.from("ayuuto_payments").select("member_id, round").eq("group_id", id),
  ]);
  if (!g) notFound();
  const group = g as AyuutoGroup;
  const members = (memberRows ?? []) as AyuutoMember[];
  const rounds = Math.max(members.length, 1);
  const nowRound = currentRound(group, rounds, todayIn(knowledge?.timezone ?? "UTC"));
  const round = pickedRound && pickedRound >= 1 && pickedRound <= rounds ? pickedRound : nowRound;
  const paid = new Set((payRows ?? []).filter((p) => p.round === round).map((p) => p.member_id));
  const receiver = members[round - 1];
  const money = (n: number) => ayuutoMoney(n, group.currency, locale);
  const pot = Number(group.amount) * members.length;
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" });
  const dateOf = (n: number) => day.format(new Date(`${roundDate(group, n)}T12:00:00Z`));
  const shareUrl = `${siteUrl()}/a/${group.share_token}`;
  const reminder = (mem: AyuutoMember) =>
    `https://wa.me/${mem.phone}?text=${encodeURIComponent(
      fmt(t.reminderText, { name: mem.name, group: group.name, amount: money(Number(group.amount)), round, receiver: receiver?.name ?? "", link: shareUrl }),
    )}`;

  return (
    <div className="space-y-6">
      <Link href="/dashboard/ayuuto" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-brand">
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t.title}
      </Link>
      <PageHeader title={group.name} description={`${money(Number(group.amount))} · ${group.frequency === "weekly" ? t.weekly : t.monthly} · ${fmt(t.membersCount, { n: members.length })}`} />

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{fmt(t.roundOf, { n: round, total: rounds })}</p>
            <p className="mt-1 text-lg font-bold">{dateOf(round)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Gift className="size-3.5" aria-hidden="true" />
              {t.receiver}
            </p>
            <p className="mt-1 text-lg font-bold text-brand">{receiver?.name ?? "—"}</p>
            <p className="text-xs text-muted-foreground">{money(pot)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t.paidThisRound}</p>
            <p className="mt-1 text-lg font-bold tabular-nums">
              {paid.size}/{members.length}
            </p>
            <p className="text-xs text-muted-foreground">{money(paid.size * Number(group.amount))}</p>
          </CardContent>
        </Card>
      </div>

      {members.length > 1 ? (
        <nav className="flex flex-wrap gap-1.5" aria-label={t.rounds}>
          {members.map((_, i) => (
            <Link
              key={i}
              href={`/dashboard/ayuuto/${group.id}?r=${i + 1}`}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium ${i + 1 === round ? "border-brand bg-brand text-brand-foreground" : i + 1 === nowRound ? "border-brand text-brand" : "text-muted-foreground"}`}
            >
              {i + 1}
            </Link>
          ))}
        </nav>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.order}</CardTitle>
          <CardDescription>{t.orderHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {members.length ? (
            <ul className="divide-y rounded-lg border">
              {members.map((mem, i) => {
                const isPaid = paid.has(mem.id);
                return (
                  <li key={mem.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs font-bold ${i + 1 === round ? "bg-brand text-brand-foreground" : "bg-muted"}`}>{i + 1}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{mem.name}</span>
                        <span className="text-xs text-muted-foreground">
                          {t.receives} {dateOf(i + 1)}
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center gap-1">
                      <form action={toggleAyuutoPaid}>
                        <input type="hidden" name="group" value={group.id} />
                        <input type="hidden" name="member" value={mem.id} />
                        <input type="hidden" name="round" value={round} />
                        <input type="hidden" name="paid" value={isPaid ? "1" : "0"} />
                        <Button type="submit" size="sm" variant={isPaid ? "brand" : "outline"}>
                          {isPaid ? <Check className="size-4" aria-hidden="true" /> : null}
                          {isPaid ? t.paid : t.markPaid}
                        </Button>
                      </form>
                      {!isPaid && mem.phone ? (
                        <Button size="sm" variant="ghost" asChild>
                          <a href={reminder(mem)} target="_blank" rel="noopener noreferrer" aria-label={t.remind} title={t.remind}>
                            <MessageCircle className="size-4" aria-hidden="true" />
                          </a>
                        </Button>
                      ) : null}
                      <form action={moveAyuutoMember}>
                        <input type="hidden" name="group" value={group.id} />
                        <input type="hidden" name="member" value={mem.id} />
                        <input type="hidden" name="dir" value="up" />
                        <Button type="submit" size="sm" variant="ghost" disabled={i === 0} aria-label={t.moveUp}>
                          <ArrowUp className="size-4" aria-hidden="true" />
                        </Button>
                      </form>
                      <form action={moveAyuutoMember}>
                        <input type="hidden" name="group" value={group.id} />
                        <input type="hidden" name="member" value={mem.id} />
                        <input type="hidden" name="dir" value="down" />
                        <Button type="submit" size="sm" variant="ghost" disabled={i === members.length - 1} aria-label={t.moveDown}>
                          <ArrowDown className="size-4" aria-hidden="true" />
                        </Button>
                      </form>
                      <form action={removeAyuutoMember}>
                        <input type="hidden" name="group" value={group.id} />
                        <input type="hidden" name="member" value={mem.id} />
                        <Button type="submit" size="sm" variant="ghost" aria-label={t.remove}>
                          <Trash2 className="size-4" aria-hidden="true" />
                        </Button>
                      </form>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t.noMembers}</p>
          )}

          <form action={addAyuutoMember} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="group" value={group.id} />
            <label className="grid flex-1 gap-1 text-xs text-muted-foreground">
              {t.memberName}
              <Input name="name" required maxLength={60} className="h-9 min-w-36" />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.memberPhone}
              <Input name="phone" type="tel" inputMode="tel" maxLength={20} placeholder="+252 61 …" className="h-9 w-40" dir="ltr" />
            </label>
            <Button type="submit" size="sm" variant="brand">
              {t.addMember}
            </Button>
          </form>

          {members.length > 1 ? (
            <form action={shuffleAyuutoMembers}>
              <input type="hidden" name="group" value={group.id} />
              <Button type="submit" size="sm" variant="outline">
                <Shuffle className="size-4" aria-hidden="true" />
                {t.shuffle}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">🔗 {t.shareTitle}</CardTitle>
          <CardDescription>{t.shareHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <CopyLink value={shareUrl} copyLabel={t.copy} copiedLabel={t.copied} />
          <Button size="sm" variant="outline" asChild>
            <a href={`https://wa.me/?text=${encodeURIComponent(fmt(t.shareText, { group: group.name, link: shareUrl }))}`} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="size-4" aria-hidden="true" />
              {t.shareWhatsapp}
            </a>
          </Button>
        </CardContent>
      </Card>

      <form action={deleteAyuutoGroup}>
        <input type="hidden" name="group" value={group.id} />
        <Button type="submit" size="sm" variant="ghost" className="text-destructive">
          <Trash2 className="size-4" aria-hidden="true" />
          {t.deleteGroup}
        </Button>
      </form>
    </div>
  );
}
