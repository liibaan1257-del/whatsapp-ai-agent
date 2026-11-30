-- Staff (with a 4-digit PIN to pick who is selling on a shared till), branches,
-- loyalty ("every N purchases, one reward") and barcodes on stock items.

-- Branch names and loyalty settings live on the business row.
alter table public.business_knowledge
  add column if not exists branches text[] not null default '{}'
    check (cardinality(branches) <= 20),
  add column if not exists loyalty_every integer
    check (loyalty_every is null or loyalty_every between 2 and 100),
  add column if not exists loyalty_reward text not null default ''
    check (char_length(loyalty_reward) <= 120);
grant update (branches, loyalty_every, loyalty_reward) on public.business_knowledge to authenticated;

-- Each cashier sale can say who sold it and at which branch.
alter table public.orders
  add column if not exists staff_name text check (staff_name is null or char_length(staff_name) <= 60),
  add column if not exists branch text check (branch is null or char_length(branch) <= 60);
grant insert (staff_name, branch) on public.orders to authenticated;

-- Staff members. pin_hash = sha256(business_id || ':' || pin), checked on the server.
create table if not exists public.staff (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.business_knowledge (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  pin_hash text not null check (char_length(pin_hash) = 64),
  branch text check (branch is null or char_length(branch) <= 60),
  created_at timestamptz not null default now()
);
create unique index if not exists staff_business_name_key on public.staff (business_id, lower(name));
alter table public.staff enable row level security;
drop policy if exists "Own staff: read" on public.staff;
create policy "Own staff: read" on public.staff for select to authenticated
  using (business_id = (select public.my_business_id()));
drop policy if exists "Own staff: add" on public.staff;
create policy "Own staff: add" on public.staff for insert to authenticated
  with check (business_id = (select public.my_business_id()));
drop policy if exists "Own staff: delete" on public.staff;
create policy "Own staff: delete" on public.staff for delete to authenticated
  using (business_id = (select public.my_business_id()));
revoke all on public.staff from anon, authenticated;
grant select, delete on public.staff to authenticated;
grant insert (business_id, name, pin_hash, branch) on public.staff to authenticated;

-- Barcodes on stock items (one item per barcode per business).
alter table public.inventory
  add column if not exists barcode text check (barcode is null or barcode ~ '^[0-9A-Za-z-]{4,64}$');
create unique index if not exists inventory_business_barcode_key on public.inventory (business_id, barcode) where barcode is not null;
grant update (barcode) on public.inventory to authenticated;
grant insert (barcode) on public.inventory to authenticated;
