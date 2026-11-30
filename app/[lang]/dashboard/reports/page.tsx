import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { requireOwner } from "@/lib/auth/session";
import { hasReports, isPaid } from "@/lib/billing";
import { getKnowledge } from "@/lib/dashboard/data";
import { addExpense, deleteExpense } from "@/lib/dashboard/expense-actions";
import { EXPENSE_CATEGORIES, type ExpenseCategory } from "@/lib/expenses";
import { type Locale } from "@/lib/i18n/config";
import { getMessages, type Messages } from "@/lib/i18n/dictionaries";
import { localeFrom } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { partsInZone, zonedToUtc } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[lang]/dashboard/reports">): Promise<Metadata> {
  return { title: getMessages(localeFrom((await params).lang)).reports.title };
}

const PERIODS = { today: 1, "7": 7, "30": 30 } as const;
type Period = keyof typeof PERIODS;
/** Display order (JS puts numeric-like object keys first, so Object.keys would give 7, 30, today). */
const PERIOD_ORDER: Period[] = ["today", "7", "30"];

type OrderRow = { total: number | null; source: string | null; staff_name: string | null; branch: string | null; created_at: string; items: { name?: string; quantity?: number; lineTotal?: number | null }[] | null };
type ExpenseRow = { id: string; amount: number; category: ExpenseCategory; note: string; spent_on: string };

export default async function ReportsPage({ params, searchParams }: PageProps<"/[lang]/dashboard/reports">) {
  const locale = localeFrom((await params).lang);
  const raw = (await searchParams).p;
  const period: Period = raw === "today" || raw === "30" ? raw : "7";
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Reports locale={locale} m={getMessages(locale)} period={period} />
    </Suspense>
  );
}

/** YYYY-MM-DD of a moment in the business's time zone. */
function localDay(d: Date, tz: string): string {
  const p = partsInZone(d, tz);
  return `${p.year}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
}

/** The period's local days (oldest first), today, and the UTC moment the first day starts. */
function periodDays(days: number, tz: string): { today: string; dayList: string[]; start: Date } {
  const now = Date.now();
  const dayList: string[] = [];
  for (let i = days - 1; i >= 0; i--) dayList.push(localDay(new Date(now - i * 86_400_000), tz));
  return { today: dayList[dayList.length - 1], dayList, start: zonedToUtc(dayList[0], "00:00", tz) ?? new Date(now - days * 86_400_000) };
}

async function Reports({ locale, m, period }: { locale: Locale; m: Messages; period: Period }) {
  const t = m.reports;
  const owner = await requireOwner("/dashboard/reports");

  if (!(isPaid(owner.plan, owner.accessUntil) && hasReports(owner.plan))) {
    return (
      <div className="space-y-6">
        <PageHeader title={t.title} description={t.subtitle} />
        <Card className="border-dashed">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="size-5 text-brand" aria-hidden="true" />
              {t.lockedTitle}
            </CardTitle>
            <CardDescription>{t.lockedBody}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="brand" asChild>
              <Link href="/dashboard/settings#plan">{t.lockedCta}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const knowledge = await getKnowledge();
  const currency = knowledge?.currency ?? "USD";
  const tz = knowledge?.timezone ?? "UTC";
  const days = PERIODS[period];

  // Local calendar days in the period, oldest first, and the UTC moment the first one starts.
  const { today, dayList, start } = periodDays(days, tz);

  const supabase = await createClient();
  const [{ data: orderData }, { data: expenseData }] = await Promise.all([
    supabase.from("orders").select("total, source, staff_name, branch, created_at, items").gte("created_at", start.toISOString()).order("created_at").limit(5000),
    supabase.from("expenses").select("id, amount, category, note, spent_on").gte("spent_on", dayList[0]).order("spent_on", { ascending: false }).limit(500),
  ]);
  const orders = (orderData ?? []) as OrderRow[];
  const expenses = (expenseData ?? []) as ExpenseRow[];

  const money = (n: number) => {
    try {
      return new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0 }).format(n);
    } catch {
      return `${currency} ${Math.round(n)}`;
    }
  };

  const sales = orders.reduce((s, o) => s + Number(o.total ?? 0), 0);
  const spent = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const profit = sales - spent;

  const perDay = new Map(dayList.map((d) => [d, 0]));
  for (const o of orders) {
    const d = localDay(new Date(o.created_at), tz);
    if (perDay.has(d)) perDay.set(d, (perDay.get(d) ?? 0) + Number(o.total ?? 0));
  }
  const maxDay = Math.max(1, ...perDay.values());

  const bySource = { cashier: 0, ai: 0 };
  for (const o of orders) bySource[o.source === "cashier" ? "cashier" : "ai"] += Number(o.total ?? 0);

  const itemMap = new Map<string, { name: string; qty: number; revenue: number }>();
  for (const o of orders) {
    for (const it of o.items ?? []) {
      const name = String(it.name ?? "").trim();
      if (!name) continue;
      const key = name.toLowerCase();
      const cur = itemMap.get(key) ?? { name, qty: 0, revenue: 0 };
      cur.qty += Number(it.quantity ?? 0);
      cur.revenue += Number(it.lineTotal ?? 0);
      itemMap.set(key, cur);
    }
  }
  const topItems = [...itemMap.values()].sort((a, b) => b.revenue - a.revenue || b.qty - a.qty).slice(0, 8);

  const sumBy = (key: "staff_name" | "branch") => {
    const map = new Map<string, number>();
    for (const o of orders) if (o[key]) map.set(o[key] as string, (map.get(o[key] as string) ?? 0) + Number(o.total ?? 0));
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  };
  const byStaff = sumBy("staff_name");
  const byBranch = sumBy("branch");

  const byCategory = new Map<ExpenseCategory, number>();
  for (const e of expenses) byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + Number(e.amount));

  const dayLabel = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const labelOf = (d: string) => dayLabel.format(new Date(`${d}T12:00:00Z`));
  const periodLabel = { today: t.today, "7": t.days7, "30": t.days30 } as const;

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.subtitle} />

      <nav className="inline-flex rounded-lg border bg-card p-1" aria-label={t.period}>
        {PERIOD_ORDER.map((p) => (
          <Link
            key={p}
            href={`/dashboard/reports?p=${p}`}
            aria-current={p === period ? "page" : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium ${p === period ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:text-foreground"}`}
          >
            {periodLabel[p]}
          </Link>
        ))}
      </nav>

      <div className="grid gap-3 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t.sales}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-brand">{money(sales)}</p>
            <p className="text-xs text-muted-foreground">
              {orders.length} {t.salesCount}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t.expenses}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-amber-600">{money(spent)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-xs text-muted-foreground">{t.profit}</p>
            <p className={`mt-1 text-2xl font-bold tabular-nums ${profit >= 0 ? "text-brand" : "text-destructive"}`}>{money(profit)}</p>
            <p className="text-xs text-muted-foreground">{t.profitHint}</p>
          </CardContent>
        </Card>
      </div>

      {days > 1 ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t.perDay}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex h-44 items-end gap-1" role="img" aria-label={t.perDay}>
              {dayList.map((d) => {
                const v = perDay.get(d) ?? 0;
                return (
                  <div key={d} className="group flex h-full flex-1 flex-col justify-end" title={`${labelOf(d)}: ${money(v)}`}>
                    <div className={`w-full rounded-t ${d === today ? "bg-brand" : "bg-brand/50"}`} style={{ height: `${Math.max(v > 0 ? 3 : 1, (v / maxDay) * 100)}%` }} />
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between text-xs text-muted-foreground">
              <span>{labelOf(dayList[0])}</span>
              <span>{labelOf(today)}</span>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t.topItems}</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {topItems.length ? (
              <ol className="divide-y">
                {topItems.map((it, i) => (
                  <li key={it.name} className="flex items-center justify-between gap-3 px-6 py-2.5 text-sm">
                    <span className="flex items-center gap-2">
                      <span className="w-5 text-muted-foreground tabular-nums">{i + 1}.</span>
                      <span className="font-medium">{it.name}</span>
                      <span className="text-muted-foreground">× {it.qty}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{money(it.revenue)}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="px-6 pb-6 text-sm text-muted-foreground">{t.noSales}</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t.bySource}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {(["cashier", "ai"] as const).map((k) => {
              const v = bySource[k];
              const pct = sales > 0 ? Math.round((v / sales) * 100) : 0;
              return (
                <div key={k} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{k === "cashier" ? t.sourceCashier : t.sourceWhatsapp}</span>
                    <span className="font-semibold tabular-nums">
                      {money(v)} · {pct}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-brand" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      {byStaff.length || byBranch.length ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {[
            { title: t.byStaff, rows: byStaff },
            { title: t.byBranch, rows: byBranch },
          ]
            .filter((g) => g.rows.length)
            .map((g) => (
              <Card key={g.title}>
                <CardHeader>
                  <CardTitle className="text-base">{g.title}</CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <ul className="divide-y">
                    {g.rows.map(([name, v]) => (
                      <li key={name} className="flex justify-between gap-3 px-6 py-2.5 text-sm">
                        <span className="font-medium">{name}</span>
                        <span className="font-semibold tabular-nums">{money(v)}</span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            ))}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.expensesTitle}</CardTitle>
          <CardDescription>{t.expensesHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form action={addExpense} className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.amount}
              <Input name="amount" type="number" inputMode="decimal" min={0} step="any" required className="h-9 w-32" />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.category}
              <select name="category" defaultValue="stock" className="h-9 rounded-md border border-input bg-transparent px-2 text-sm text-foreground dark:bg-input/30">
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {t.categories[c]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid flex-1 gap-1 text-xs text-muted-foreground">
              {t.note}
              <Input name="note" maxLength={200} className="h-9 min-w-36" />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.date}
              <Input name="spent_on" type="date" defaultValue={today} max={today} className="h-9 w-40" />
            </label>
            <Button type="submit" size="sm" variant="brand">
              {t.addExpense}
            </Button>
          </form>

          {byCategory.size ? (
            <div className="flex flex-wrap gap-2">
              {[...byCategory.entries()].map(([c, v]) => (
                <span key={c} className="rounded-full border px-3 py-1 text-xs">
                  {t.categories[c]}: <strong className="tabular-nums">{money(v)}</strong>
                </span>
              ))}
            </div>
          ) : null}

          {expenses.length ? (
            <ul className="divide-y rounded-lg border">
              {expenses.map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span className="min-w-0">
                    <span className="font-medium">{t.categories[e.category]}</span>
                    {e.note ? <span className="text-muted-foreground"> · {e.note}</span> : null}
                    <span className="block text-xs text-muted-foreground">{labelOf(e.spent_on)}</span>
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums">{money(Number(e.amount))}</span>
                    <form action={deleteExpense}>
                      <input type="hidden" name="id" value={e.id} />
                      <Button type="submit" size="sm" variant="ghost" aria-label={t.remove} title={t.remove}>
                        <Trash2 className="size-4" aria-hidden="true" />
                      </Button>
                    </form>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t.noExpenses}</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
