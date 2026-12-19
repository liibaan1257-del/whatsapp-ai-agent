-- Per-IP rate limiting for the public landing-page demo (/api/demo).
-- Only the service role (admin client) touches this table.
create table if not exists public.demo_hits (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists demo_hits_ip_time_idx on public.demo_hits (ip_hash, created_at);
alter table public.demo_hits enable row level security;
