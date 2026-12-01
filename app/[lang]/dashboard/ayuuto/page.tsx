import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight, HandCoins } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { requireOwner } from "@/lib/auth/session";
import { AYUUTO_CURRENCIES, ayuutoMoney, type AyuutoGroup } from "@/lib/ayuuto";
import { getKnowledge } from "@/lib/dashboard/data";
import { createAyuutoGroup } from "@/lib/dashboard/ayuuto-actions";
import { fmt, type Locale } from "@/lib/i18n/config";
import { getMessages, type Messages } from "@/lib/i18n/dictionaries";
import { localeFrom } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/[lang]/dashboard/ayuuto">): Promise<Metadata> {
  return { title: getMessages(localeFrom((await params).lang)).ayuuto.title };
}

export default async function AyuutoPage({ params }: PageProps<"/[lang]/dashboard/ayuuto">) {
  const locale = localeFrom((await params).lang);
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Groups locale={locale} m={getMessages(locale)} />
    </Suspense>
  );
}

async function Groups({ locale, m }: { locale: Locale; m: Messages }) {
  const t = m.ayuuto;
  await requireOwner("/dashboard/ayuuto");
  const supabase = await createClient();
  const [knowledge, { data: groups }, { data: members }] = await Promise.all([
    getKnowledge(),
    supabase.from("ayuuto_groups").select("id, name, amount, currency, frequency, start_date, share_token").order("created_at", { ascending: false }),
    supabase.from("ayuuto_members").select("group_id"),
  ]);
  const count = new Map<string, number>();
  for (const r of members ?? []) count.set(r.group_id, (count.get(r.group_id) ?? 0) + 1);
  const list = (groups ?? []) as AyuutoGroup[];

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.subtitle} />

      {list.length ? (
        <Card>
          <CardContent className="divide-y p-0">
            {list.map((g) => (
              <Link key={g.id} href={`/dashboard/ayuuto/${g.id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-muted/50">
                <span className="flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-brand/10 text-brand">
                    <HandCoins className="size-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-medium">{g.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {ayuutoMoney(Number(g.amount), g.currency, locale)} · {g.frequency === "weekly" ? t.weekly : t.monthly} · {fmt(t.membersCount, { n: count.get(g.id) ?? 0 })}
                    </span>
                  </span>
                </span>
                <ChevronRight className="size-4 text-muted-foreground" aria-hidden="true" />
              </Link>
            ))}
          </CardContent>
        </Card>
      ) : (
        <Card className="border-dashed">
          <CardContent className="p-6 text-sm text-muted-foreground">{t.empty}</CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">➕ {t.newGroup}</CardTitle>
          <CardDescription>{t.newGroupHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={createAyuutoGroup} className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-xs text-muted-foreground sm:col-span-2">
              {t.name}
              <Input name="name" required maxLength={80} placeholder={t.namePlaceholder} />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.amount}
              <Input name="amount" type="number" inputMode="decimal" min={0} step="any" required placeholder="100" />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.currency}
              <select name="currency" defaultValue={AYUUTO_CURRENCIES.includes(knowledge?.currency ?? "") ? knowledge?.currency : "USD"} className="h-9 rounded-md border border-input bg-transparent px-2 text-sm text-foreground dark:bg-input/30">
                {AYUUTO_CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.frequency}
              <select name="frequency" defaultValue="monthly" className="h-9 rounded-md border border-input bg-transparent px-2 text-sm text-foreground dark:bg-input/30">
                <option value="monthly">{t.monthly}</option>
                <option value="weekly">{t.weekly}</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.startDate}
              <Input name="start_date" type="date" required />
            </label>
            <Button type="submit" variant="brand" className="sm:col-span-2">
              {t.create}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
