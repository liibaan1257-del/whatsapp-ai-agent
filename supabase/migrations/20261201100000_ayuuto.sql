-- Ayuuto (rotating savings group) tracker. A record only: the money moves by
-- EVC / Mobile Money between members; the app keeps the order, who has paid
-- each round, and a read-only link for members. RLS by business (the owner).
create table if not exists public.ayuuto_groups (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_knowledge (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  amount numeric(14,2) not null check (amount > 0 and amount < 1000000000),
  currency text not null default 'USD' check (currency ~ '^[A-Z]{3}$'),
  frequency text not null default 'monthly' check (frequency in ('weekly', 'monthly')),
  start_date date not null default current_date,
  share_token text not null unique default replace(gen_random_uuid()::text, '-', ''),
  created_at timestamptz not null default now()
);
create table if not exists public.ayuuto_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.ayuuto_groups (id) on delete cascade,
  business_id uuid not null references public.business_knowledge (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  phone text check (phone is null or phone ~ '^[1-9][0-9]{6,14}$'),
  position integer not null check (position between 1 and 200),
  created_at timestamptz not null default now()
);
create index if not exists ayuuto_members_group on public.ayuuto_members (group_id, position);
create table if not exists public.ayuuto_payments (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.ayuuto_groups (id) on delete cascade,
  member_id uuid not null references public.ayuuto_members (id) on delete cascade,
  business_id uuid not null references public.business_knowledge (id) on delete cascade,
  round integer not null check (round between 1 and 200),
  paid_at timestamptz not null default now(),
  unique (member_id, round)
);
create index if not exists ayuuto_payments_group on public.ayuuto_payments (group_id, round);

do $$
declare t text;
begin
  foreach t in array array['ayuuto_groups', 'ayuuto_members', 'ayuuto_payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "Own rows: all" on public.%I', t);
    execute format('create policy "Own rows: all" on public.%I for all to authenticated using (business_id = (select public.my_business_id())) with check (business_id = (select public.my_business_id()))', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;
