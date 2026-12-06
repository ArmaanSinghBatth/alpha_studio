-- Alpha Studio by Ashish — Supabase PostgreSQL Schema & RLS Policies
-- Run this in your Supabase Dashboard -> SQL Editor.

-- 1. Orders table
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  customer_name varchar(160) not null,
  phone varchar(40) not null,
  address text not null,
  items text not null,
  total integer not null,
  status text not null default 'new' check (status in ('new', 'contacted', 'fulfilled', 'cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists orders_created_at_idx on public.orders (created_at desc);

-- 2. Products table (optional shared catalog across devices)
create table if not exists public.products (
  id text primary key,
  name text not null,
  brand text not null,
  category text not null,
  price integer not null,
  old_price integer,
  description text not null,
  sizes text[] not null default '{}',
  colors text[] not null default '{"Studio Edition"}',
  available boolean not null default true,
  sold_out boolean not null default false,
  is_new boolean not null default false,
  is_drop boolean not null default false,
  is_bestseller boolean not null default false,
  tone text not null default 'linear-gradient(145deg,#c9b9aa,#54483f)',
  image text,
  images text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.products
  add column if not exists images text[] not null default '{}';

create index if not exists products_created_at_idx on public.products (created_at desc);

-- 3. Enable Row Level Security
alter table public.orders enable row level security;
alter table public.products enable row level security;

-- Orders policies:
-- Guests can submit orders (even via anon key), while only admins or the Express
-- backend (using service_role) can view or update orders.
drop policy if exists "Allow public order insert" on public.orders;
create policy "Allow public order insert"
  on public.orders
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "Allow admin order read" on public.orders;
create policy "Allow admin order read"
  on public.orders
  for select
  to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

drop policy if exists "Allow admin order update" on public.orders;
create policy "Allow admin order update"
  on public.orders
  for update
  to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

-- Products policies:
-- Storefront visitors can browse products; only admins or the Express backend
-- (using service_role) can insert, update, or delete products.
drop policy if exists "Allow public product read" on public.products;
create policy "Allow public product read"
  on public.products
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow admin product write" on public.products;
create policy "Allow admin product write"
  on public.products
  for all
  to authenticated
  using (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin')
  with check (coalesce(auth.jwt() -> 'app_metadata' ->> 'role', '') = 'admin');

-- 4. Optional Storage bucket for product images
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

-- 5. Admin User Setup Note:
-- Create your admin user in Supabase Dashboard -> Authentication -> Users -> Add User
-- using the email set in ALPHA_ADMIN_EMAIL (e.g. ashish@alpha.std).
-- Optionally grant app_metadata.role = 'admin' in SQL:
--   update auth.users
--   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"admin"}'::jsonb
--   where email = 'ashish@alpha.std';
