-- 1. inventory_deduct now returns the items that just crossed their low-stock
--    level (were above low_at, are now at or below it), so the owner can be told once.
drop function if exists public.inventory_deduct(uuid, jsonb);
create function public.inventory_deduct(p_business uuid, p_items jsonb)
returns table (item text, quantity integer, low_at integer)
language sql
security invoker
set search_path = ''
as $$
  with s as (
    select lower(trim(e->>'name')) as name, sum(greatest(0, coalesce((e->>'quantity')::int, 0))) as qty
      from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) e
     group by 1
  ), old as (
    select i.id, i.quantity as before from public.inventory i join s on lower(i.item) = s.name
     where i.business_id = p_business
  ), upd as (
    update public.inventory i
       set quantity = greatest(0, i.quantity - s.qty), updated_at = now()
      from s
     where i.business_id = p_business and lower(i.item) = s.name
    returning i.id, i.item, i.quantity, i.low_at
  )
  select upd.item, upd.quantity, upd.low_at
    from upd join old on old.id = upd.id
   where old.before > upd.low_at and upd.quantity <= upd.low_at;
$$;
revoke all on function public.inventory_deduct(uuid, jsonb) from public, anon;
grant execute on function public.inventory_deduct(uuid, jsonb) to authenticated, service_role;

-- 2. Expenses ("Kharashaadka"): rent, salaries, stock purchases... so the owner
--    sees real profit (sales minus expenses). RLS by business.
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_knowledge (id) on delete cascade,
  amount numeric(14,2) not null check (amount > 0 and amount < 1000000000000),
  category text not null default 'other' check (category in ('stock', 'rent', 'salary', 'utilities', 'transport', 'other')),
  note text not null default '' check (char_length(note) <= 200),
  spent_on date not null default current_date,
  created_at timestamptz not null default now()
);
create index if not exists expenses_business_day on public.expenses (business_id, spent_on desc);

alter table public.expenses enable row level security;

drop policy if exists "Own expenses: read" on public.expenses;
create policy "Own expenses: read" on public.expenses for select to authenticated
  using (business_id = (select public.my_business_id()));
drop policy if exists "Own expenses: add" on public.expenses;
create policy "Own expenses: add" on public.expenses for insert to authenticated
  with check (business_id = (select public.my_business_id()));
drop policy if exists "Own expenses: delete" on public.expenses;
create policy "Own expenses: delete" on public.expenses for delete to authenticated
  using (business_id = (select public.my_business_id()));

revoke all on public.expenses from anon, authenticated;
grant select, delete on public.expenses to authenticated;
grant insert (business_id, amount, category, note, spent_on) on public.expenses to authenticated;
