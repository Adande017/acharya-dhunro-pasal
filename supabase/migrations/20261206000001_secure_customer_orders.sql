-- Forward-only migration: Secure customer orders
-- 1) Anonymous/online orders enter as status='pending' without immediately deducting stock
-- 2) Staff confirms orders atomically (deducting stock with race-condition & negative-stock protection)
-- 3) Configurable phone-based server-side rate limiting + idempotency + abuse event logging

create extension if not exists pgcrypto;

-- Configurable security limits (owner-managed)
create table if not exists public.security_config (
  key text primary key,
  int_value integer not null check (int_value > 0),
  description text not null default '',
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users (id) on delete set null
);

insert into public.security_config (key, int_value, description)
values
  ('max_orders_per_phone_hour', 3, 'Maximum order submissions allowed per normalized phone number per hour'),
  ('order_rate_window_minutes', 60, 'Sliding rate-limit window in minutes for customer order submissions'),
  ('max_arcade_runs_per_hour', 25, 'Maximum verified arcade runs accepted per authenticated user per hour'),
  ('max_posts_per_hour', 10, 'Maximum community posts per user per hour'),
  ('max_comments_per_hour', 30, 'Maximum community comments per user per hour'),
  ('max_messages_per_10min', 60, 'Maximum direct messages per user per 10 minutes'),
  ('max_friend_requests_per_hour', 15, 'Maximum friend requests per user per hour'),
  ('declined_friend_cooldown_hours', 24, 'Cooldown in hours before re-sending a declined friend request'),
  ('max_avatar_uploads_per_hour', 10, 'Maximum avatar uploads per user per hour')
on conflict (key) do nothing;

alter table public.security_config enable row level security;
revoke all on public.security_config from public, anon, authenticated;
grant select, update on public.security_config to authenticated;

drop policy if exists "Owner can manage security config" on public.security_config;
create policy "Owner can manage security config"
  on public.security_config for all to authenticated
  using ((select public.is_inventory_owner()))
  with check ((select public.is_inventory_owner()));

-- Privacy-preserving security event log (hashes phone numbers; no plaintext PII)
create table if not exists public.security_events (
  id bigint generated always as identity primary key,
  event_type text not null,
  subject_hash text not null,
  actor_id uuid references auth.users (id) on delete set null,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists security_events_created_at_idx
  on public.security_events (created_at desc);
create index if not exists security_events_type_subject_idx
  on public.security_events (event_type, subject_hash, created_at desc);

alter table public.security_events enable row level security;
revoke all on public.security_events from public, anon, authenticated;
grant select on public.security_events to authenticated;

drop policy if exists "Owner can read security events" on public.security_events;
create policy "Owner can read security events"
  on public.security_events for select to authenticated
  using ((select public.is_inventory_owner()));

create or replace function public.get_security_limit(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select sc.int_value from public.security_config sc where sc.key = p_key),
    p_default
  );
$$;

revoke all on function public.get_security_limit(text, integer) from public, anon, authenticated;

-- Extend customer_orders forward-only while keeping existing historical rows as 'confirmed'
alter table public.customer_orders
  add column if not exists status text not null default 'confirmed'
    check (status in ('pending', 'confirmed', 'cancelled')),
  add column if not exists normalized_phone text,
  add column if not exists idempotency_key text,
  add column if not exists captcha_verified boolean not null default false,
  add column if not exists confirmed_by uuid references auth.users (id) on delete set null,
  add column if not exists confirmed_at timestamptz,
  add column if not exists cancelled_by uuid references auth.users (id) on delete set null,
  add column if not exists cancelled_at timestamptz;

update public.customer_orders
set normalized_phone = regexp_replace(customer_phone, '[^0-9]', '', 'g')
where normalized_phone is null;

alter table public.customer_orders
  alter column status set default 'pending';

create index if not exists customer_orders_phone_created_idx
  on public.customer_orders (normalized_phone, created_at desc);

create index if not exists customer_orders_status_created_idx
  on public.customer_orders (status, created_at desc);

create unique index if not exists customer_orders_idempotency_key_uidx
  on public.customer_orders (idempotency_key)
  where idempotency_key is not null;

-- Drop old 4-arg signature cleanly if replaced by backward-compatible default-arg signature
drop function if exists public.place_customer_order(text, text, text, jsonb);

create or replace function public.place_customer_order(
  p_customer_name text,
  p_customer_phone text,
  p_note text,
  p_items jsonb,
  p_idempotency_key text default null,
  p_captcha_verified boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  order_line jsonb;
  order_id uuid := pg_catalog.gen_random_uuid();
  v_product_id text;
  v_quantity integer;
  v_norm_phone text;
  v_phone_hash text;
  v_idem text;
  v_existing public.customer_orders%rowtype;
  v_recent_count integer;
  v_max_orders integer;
  v_window_min integer;
  v_captcha_ok boolean := false;
begin
  -- Only trust p_captcha_verified when invoked by service_role (Edge Function after server-side Turnstile verification)
  if coalesce(auth.role(), '') = 'service_role' then
    v_captcha_ok := coalesce(p_captcha_verified, false);
  end if;

  if p_customer_name is null
    or pg_catalog.length(pg_catalog.btrim(p_customer_name)) not between 1 and 80
    or p_customer_name ~ '[[:cntrl:]]' then
    raise exception 'Enter a name between 1 and 80 characters';
  end if;

  if p_customer_phone is null
    or pg_catalog.length(pg_catalog.btrim(p_customer_phone)) not between 5 and 24
    or p_customer_phone ~ '[[:cntrl:]]' then
    raise exception 'Enter a phone number between 5 and 24 characters';
  end if;

  v_norm_phone := pg_catalog.regexp_replace(p_customer_phone, '[^0-9]', '', 'g');
  if pg_catalog.length(v_norm_phone) < 7 or pg_catalog.length(v_norm_phone) > 15 then
    raise exception 'Enter a valid phone number with 7 to 15 digits';
  end if;
  v_phone_hash := encode(extensions.digest(v_norm_phone, 'sha256'), 'hex');

  if p_note is null
    or pg_catalog.length(p_note) > 200
    or p_note ~ '[[:cntrl:]]' then
    raise exception 'Order note must be 200 characters or fewer';
  end if;

  -- Serialize concurrent submissions per normalized phone to prevent TOCTOU rate-limit & idempotency races
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('order:' || v_norm_phone, 0));

  -- Idempotency check (prevents duplicate submissions & replay attacks)
  v_idem := nullif(pg_catalog.btrim(coalesce(p_idempotency_key, '')), '');
  if v_idem is not null then
    if pg_catalog.length(v_idem) > 128 or v_idem ~ '[[:cntrl:]]' then
      raise exception 'Invalid request identifier';
    end if;
    select * into v_existing
    from public.customer_orders co
    where co.idempotency_key = v_idem;

    if found then
      return pg_catalog.jsonb_build_object(
        'order_id', v_existing.id,
        'product_id', v_existing.product_id,
        'quantity', v_existing.quantity,
        'status', v_existing.status,
        'created_at', v_existing.created_at,
        'deduplicated', true
      );
    end if;
  end if;

  -- Configurable server-side rate limiting per normalized phone number
  v_max_orders := public.get_security_limit('max_orders_per_phone_hour', 3);
  v_window_min := public.get_security_limit('order_rate_window_minutes', 60);

  select count(*) into v_recent_count
  from public.customer_orders co
  where co.normalized_phone = v_norm_phone
    and co.created_at >= now() - make_interval(mins => v_window_min);

  if v_recent_count >= v_max_orders then
    insert into public.security_events (event_type, subject_hash, actor_id, details)
    values (
      'order_rate_limit_exceeded',
      v_phone_hash,
      auth.uid(),
      pg_catalog.jsonb_build_object('recent_count', v_recent_count, 'limit', v_max_orders)
    );
    raise exception 'Too many order requests from this phone number. Please wait before submitting another order or call the shop directly.';
  end if;

  if jsonb_typeof(p_items) is distinct from 'array'
    or pg_catalog.jsonb_array_length(p_items) <> 1 then
    raise exception 'Add exactly one product to the order';
  end if;

  select value into order_line
  from pg_catalog.jsonb_array_elements(p_items) as lines(value);

  if jsonb_typeof(order_line -> 'product_id') is distinct from 'string' then
    raise exception 'Choose a valid product';
  end if;
  v_product_id := order_line ->> 'product_id';

  if not exists (
    select 1 from public.inventory_products
    where product_id = v_product_id and active
  ) then
    raise exception 'Choose a valid product';
  end if;

  if jsonb_typeof(order_line -> 'quantity') is distinct from 'number'
    or (order_line ->> 'quantity') !~ '^[0-9]+$' then
    raise exception 'Quantity must be a whole number between 1 and 99';
  end if;
  v_quantity := (order_line ->> 'quantity')::integer;
  if v_quantity not between 1 and 99 then
    raise exception 'Quantity must be a whole number between 1 and 99';
  end if;

  -- Verify item currently exists (do NOT deduct stock yet — staff confirms first!)
  if not exists (
    select 1 from public.inventory_items
    where product_id = v_product_id and quantity_on_hand > 0
  ) then
    raise exception 'The selected product is currently out of stock';
  end if;

  begin
    insert into public.customer_orders (
      id,
      customer_name,
      customer_phone,
      normalized_phone,
      note,
      product_id,
      quantity,
      status,
      idempotency_key,
      captcha_verified,
      created_by
    )
    values (
      order_id,
      pg_catalog.btrim(p_customer_name),
      pg_catalog.btrim(p_customer_phone),
      v_norm_phone,
      pg_catalog.btrim(p_note),
      v_product_id,
      v_quantity,
      'pending',
      v_idem,
      v_captcha_ok,
      auth.uid()
    );
  exception when unique_violation then
    if v_idem is not null then
      select * into v_existing
      from public.customer_orders co
      where co.idempotency_key = v_idem;
      if found then
        return pg_catalog.jsonb_build_object(
          'order_id', v_existing.id,
          'product_id', v_existing.product_id,
          'quantity', v_existing.quantity,
          'status', v_existing.status,
          'created_at', v_existing.created_at,
          'deduplicated', true
        );
      end if;
    end if;
    raise;
  end;

  return pg_catalog.jsonb_build_object(
    'order_id', order_id,
    'product_id', v_product_id,
    'quantity', v_quantity,
    'status', 'pending',
    'created_at', now()
  );
end;
$$;

revoke all on function public.place_customer_order(text, text, text, jsonb, text, boolean) from public;
grant execute on function public.place_customer_order(text, text, text, jsonb, text, boolean) to anon, authenticated, service_role;

-- Staff-only atomic order confirmation: locks order + deducts stock atomically without negative inventory
create or replace function public.confirm_customer_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.customer_orders%rowtype;
  v_item public.inventory_items%rowtype;
begin
  if not public.is_inventory_staff() then
    raise exception 'Only authorized inventory staff can confirm customer orders';
  end if;

  select * into v_order
  from public.customer_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found';
  end if;
  if v_order.status = 'confirmed' then
    raise exception 'This order is already confirmed';
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'Cannot confirm a cancelled order';
  end if;

  update public.inventory_items
  set quantity_on_hand = quantity_on_hand - v_order.quantity,
      updated_at = now(),
      updated_by = auth.uid()
  where product_id = v_order.product_id
    and quantity_on_hand >= v_order.quantity
  returning * into v_item;

  if not found then
    raise exception 'Insufficient stock to confirm % units of %', v_order.quantity, v_order.product_id;
  end if;

  update public.customer_orders
  set status = 'confirmed',
      confirmed_by = auth.uid(),
      confirmed_at = now()
  where id = v_order.id;

  insert into public.inventory_transactions (
    product_id, transaction_type, quantity, stock_after, sale_id, created_by
  )
  values (
    v_item.product_id, 'sale', v_order.quantity, v_item.quantity_on_hand, v_order.id, auth.uid()
  );

  return pg_catalog.jsonb_build_object(
    'order_id', v_order.id,
    'status', 'confirmed',
    'product_id', v_item.product_id,
    'stock_after', v_item.quantity_on_hand,
    'confirmed_at', now()
  );
end;
$$;

revoke all on function public.confirm_customer_order(uuid) from public, anon;
grant execute on function public.confirm_customer_order(uuid) to authenticated;

-- Staff-only cancel pending order (no stock deduction occurred for pending orders)
create or replace function public.cancel_customer_order(p_order_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.customer_orders%rowtype;
begin
  if not public.is_inventory_staff() then
    raise exception 'Only authorized inventory staff can cancel customer orders';
  end if;

  select * into v_order
  from public.customer_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Order not found';
  end if;
  if v_order.status <> 'pending' then
    raise exception 'Only pending orders can be cancelled';
  end if;

  update public.customer_orders
  set status = 'cancelled',
      cancelled_by = auth.uid(),
      cancelled_at = now()
  where id = v_order.id;

  return pg_catalog.jsonb_build_object(
    'order_id', v_order.id,
    'status', 'cancelled',
    'cancelled_at', now()
  );
end;
$$;

revoke all on function public.cancel_customer_order(uuid) from public, anon;
grant execute on function public.cancel_customer_order(uuid) to authenticated;
