import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Lock } from "lucide-react";
import { BroadcastClient } from "@/components/dashboard/broadcast-client";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { requireOwner } from "@/lib/auth/session";
import { hasReports, isPaid } from "@/lib/billing";
import { getKnowledge } from "@/lib/dashboard/data";
import { getMessages, type Messages } from "@/lib/i18n/dictionaries";
import { localeFrom } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export async function generateMetadata({ params }: PageProps<"/[lang]/dashboard/broadcast">): Promise<Metadata> {
  return { title: getMessages(localeFrom((await params).lang)).broadcast.title };
}

export default async function BroadcastPage({ params }: PageProps<"/[lang]/dashboard/broadcast">) {
  const m = getMessages(localeFrom((await params).lang));
  return (
    <Suspense fallback={<Skeleton className="h-96 rounded-xl" />}>
      <Broadcast m={m} />
    </Suspense>
  );
}

/** Messages from the last 24 hours, read once per request (kept out of render for purity). */
function since24h(): string {
  return new Date(Date.now() - 24 * 3600_000).toISOString();
}

async function Broadcast({ m }: { m: Messages }) {
  const t = m.broadcast;
  const owner = await requireOwner("/dashboard/broadcast");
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
  const [knowledge, { data: customers }, { data: convs }, { data: recent }] = await Promise.all([
    getKnowledge(),
    supabase.from("customers").select("name, phone_number").limit(2000),
    supabase.from("conversations").select("customer_phone, customer_name, channel").eq("channel", "whatsapp").limit(2000),
    supabase.from("messages").select("conversation_id").eq("role", "customer").gte("created_at", since24h()).limit(5000),
  ]);

  // Everyone we have a number for: the saved customer list plus WhatsApp chats, one entry per number.
  const byPhone = new Map<string, { key: string; name: string; phone: string }>();
  for (const c of customers ?? []) byPhone.set(c.phone_number, { key: c.phone_number, name: c.name, phone: c.phone_number });
  for (const c of convs ?? []) {
    const phone = String(c.customer_phone ?? "").replace(/\D/g, "");
    if (/^[1-9]\d{6,14}$/.test(phone) && !byPhone.has(phone)) byPhone.set(phone, { key: phone, name: String(c.customer_name ?? ""), phone });
  }
  const contacts = [...byPhone.values()].sort((a, b) => (a.name || "~").localeCompare(b.name || "~"));
  const recentCount = new Set((recent ?? []).map((r) => r.conversation_id)).size;

  return (
    <div className="space-y-6">
      <PageHeader title={t.title} description={t.subtitle} />
      <BroadcastClient contacts={contacts} recentCount={recentCount} botReady={Boolean(knowledge?.whatsapp_phone_number_id)} />
    </div>
  );
}
