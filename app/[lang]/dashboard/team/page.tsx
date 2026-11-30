import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { requireOwner } from "@/lib/auth/session";
import { hasReports, isPaid } from "@/lib/billing";
import { addStaff, deleteStaff, saveBranches, saveLoyalty } from "@/lib/dashboard/team-actions";
import { getMessages, type Messages } from "@/lib/i18n/dictionaries";
import { localeFrom } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/[lang]/dashboard/team">): Promise<Metadata> {
  return { title: getMessages(localeFrom((await params).lang)).team.title };
}

export default async function TeamPage({ params }: PageProps<"/[lang]/dashboard/team">) {
  const m = getMessages(localeFrom((await params).lang));
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Team m={m} />
    </Suspense>
  );
}

async function Team({ m }: { m: Messages }) {
  const t = m.team;
  const owner = await requireOwner("/dashboard/team");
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
              <Link href="/dashboard/settings#plan">{m.reports.lockedCta}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const supabase = await createClient();
  const [{ data: staffData }, { data: biz }] = await Promise.all([
    supabase.from("staff").select("id, name, branch").order("name"),
    supabase.from("business_knowledge").select("branches, loyalty_every, loyalty_reward").eq("id", owner.businessId).maybeSingle(),
  ]);
  const staff = (staffData ?? []) as { id: string; name: string; branch: string | null }[];
  const branches = (biz?.branches as string[] | null) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.subtitle} />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">👥 {t.staffTitle}</CardTitle>
          <CardDescription>{t.staffHint}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {staff.length ? (
            <ul className="divide-y rounded-lg border">
              {staff.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-4 py-2 text-sm">
                  <span>
                    <span className="font-medium">{s.name}</span>
                    {s.branch ? <span className="text-muted-foreground"> · {s.branch}</span> : null}
                  </span>
                  <form action={deleteStaff}>
                    <input type="hidden" name="id" value={s.id} />
                    <Button type="submit" size="sm" variant="ghost" aria-label={t.remove} title={t.remove}>
                      <Trash2 className="size-4" aria-hidden="true" />
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">{t.noStaff}</p>
          )}
          <form action={addStaff} className="flex flex-wrap items-end gap-2">
            <label className="grid flex-1 gap-1 text-xs text-muted-foreground">
              {t.name}
              <Input name="name" required maxLength={60} className="h-9 min-w-36" />
            </label>
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.pin}
              <Input name="pin" required inputMode="numeric" pattern="[0-9]{4,6}" minLength={4} maxLength={6} className="h-9 w-28" />
            </label>
            {branches.length ? (
              <label className="grid gap-1 text-xs text-muted-foreground">
                {t.branch}
                <select name="branch" defaultValue="" className="h-9 rounded-md border border-input bg-transparent px-2 text-sm text-foreground dark:bg-input/30">
                  <option value="">—</option>
                  {branches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            <Button type="submit" size="sm" variant="brand">
              {t.addStaff}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">🏪 {t.branchesTitle}</CardTitle>
          <CardDescription>{t.branchesHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveBranches} className="space-y-3">
            <Textarea name="branches" rows={4} defaultValue={branches.join("\n")} placeholder={t.branchesPlaceholder} aria-label={t.branchesTitle} />
            <Button type="submit" size="sm" variant="brand">
              {t.save}
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">⭐ {t.loyaltyTitle}</CardTitle>
          <CardDescription>{t.loyaltyHint}</CardDescription>
        </CardHeader>
        <CardContent>
          <form action={saveLoyalty} className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs text-muted-foreground">
              {t.every}
              <Input name="every" type="number" inputMode="numeric" min={2} max={100} defaultValue={biz?.loyalty_every ?? ""} placeholder="10" className="h-9 w-28" />
            </label>
            <label className="grid flex-1 gap-1 text-xs text-muted-foreground">
              {t.reward}
              <Input name="reward" maxLength={120} defaultValue={biz?.loyalty_reward ?? ""} placeholder={t.rewardPlaceholder} className="h-9 min-w-40" />
            </label>
            <Button type="submit" size="sm" variant="brand">
              {t.save}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
