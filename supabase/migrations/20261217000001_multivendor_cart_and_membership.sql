-- Forward-only migration: Multi-Vendor Marketplace Listings, Pasal Memberships, and Double-Verified Cart Orders
create table if not exists public.pasal_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  member_code text not null unique,
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  phone text not null check (char_length(trim(phone)) between 7 and 24),
  delivery_address text not null check (char_length(trim(delivery_address)) between 3 and 200),
  tier text not null default 'Pasal Member' check (tier in ('Pasal Member', 'Wholesale Member')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.vendor_profiles (
  id text primary key,
  owner_user_id uuid references auth.users(id) on delete set null,
  shop_name text not null check (char_length(trim(shop_name)) between 2 and 80),
  owner_name text not null check (char_length(trim(owner_name)) between 2 and 80),
  phone text not null check (char_length(trim(phone)) between 7 and 24),
  category text not null,
  location text not null default 'Bharatpur, Chitwan',
  tagline text not null default '',
  image text not null default 'product/basket-bright.jpg',
  verified boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.vendor_products (
  id text primary key,
  vendor_id text not null references public.vendor_profiles(id) on delete cascade,
  owner_user_id uuid references auth.users(id) on delete set null,
  shop_name text not null,
  name text not null check (char_length(trim(name)) between 2 and 100),
  category text not null,
  price_npr integer not null check (price_npr > 0 and price_npr <= 5000000),
  unit text not null,
  moq text not null default '1 unit',
  channel text not null default 'Retail & B2B',
  stock_status text not null default 'in_stock' check (stock_status in ('in_stock', 'made_to_order', 'out_of_stock')),
  description text not null default '',
  image text not null default 'product/closeup-bright.jpg',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.multivendor_orders (
  id uuid primary key default gen_random_uuid(),
  order_code text not null unique,
  user_id uuid references auth.users(id) on delete set null,
  member_code text,
  is_member boolean not null default false,
  customer_name text not null,
  customer_phone text not null,
  delivery_address text not null,
  note text not null default '',
  items jsonb not null,
  total_npr integer not null check (total_npr > 0),
  double_verified boolean not null check (double_verified = true),
  verification_pin text not null,
  verified_at timestamptz not null,
  payment_method text not null check (
    (is_member = true and payment_method in ('cod', 'upfront_qr')) or
    (is_member = false and payment_method = 'upfront_qr')
  ),
  payment_reference text,
  payment_status text not null check (payment_status in ('cod_member_approved', 'upfront_paid_pending_verify')),
  created_at timestamptz not null default now(),
  constraint non_member_requires_payment_ref check (
    is_member = true or (payment_reference is not null and char_length(trim(payment_reference)) >= 4)
  )
);

alter table public.pasal_memberships enable row level security;
alter table public.vendor_profiles enable row level security;
alter table public.vendor_products enable row level security;
alter table public.multivendor_orders enable row level security;

create policy "Anyone can view active vendor profiles"
  on public.vendor_profiles for select using (true);

create policy "Authenticated users can create own vendor profile"
  on public.vendor_profiles for insert to authenticated
  with check (auth.uid() = owner_user_id);

create policy "Anyone can view active vendor products"
  on public.vendor_products for select using (active = true);

create policy "Vendors can insert own products"
  on public.vendor_products for insert to authenticated
  with check (auth.uid() = owner_user_id);

create policy "Vendors can update own products"
  on public.vendor_products for update to authenticated
  using (auth.uid() = owner_user_id);

create policy "Users can view own membership"
  on public.pasal_memberships for select to authenticated
  using (auth.uid() = user_id);

create policy "Users can create own membership"
  on public.pasal_memberships for insert to authenticated
  with check (auth.uid() = user_id);

create policy "Anyone can place verified multivendor orders"
  on public.multivendor_orders for insert
  with check (double_verified = true);
