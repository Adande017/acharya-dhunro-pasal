-- Forward-only migration: Acharya Dhunro Pasal Rider App
-- 1) Approved rider directory, sensor consent log, live safety telemetry, and crash/SOS alerts
-- 2) Delivery assignments with cryptographically random Customer Handoff QR tokens (stored as SHA-256 hashes)
-- 3) Compulsory Double Verification: QR scan + explicit customer agreement & signature + GPS-tagged proof photo
-- 4) Immutable append-only delivery_verification_proofs table with tamper-evident SHA-256 proof digest

create extension if not exists pgcrypto;

-- 1. Extend customer_orders with per-order customer delivery QR hash (generated once at order creation)
alter table public.customer_orders
  add column if not exists delivery_qr_hash text,
  add column if not exists delivery_qr_hint text,
  add column if not exists delivery_status text not null default 'unassigned'
    check (delivery_status in ('unassigned', 'assigned', 'picked_up', 'en_route', 'delivered', 'cancelled'));

create index if not exists customer_orders_delivery_status_idx
  on public.customer_orders (delivery_status, created_at desc);

-- 2. Approved Rider Profiles (owner/staff managed, bound to confirmed auth.users UUID)
create table if not exists public.rider_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  phone text not null check (char_length(trim(phone)) between 7 and 24),
  vehicle_type text not null default 'motorbike' check (vehicle_type in ('motorbike', 'scooter', 'bicycle', 'van', 'on_foot')),
  vehicle_plate text not null default '' check (char_length(vehicle_plate) <= 32),
  emergency_contact_name text not null default '' check (char_length(emergency_contact_name) <= 80),
  emergency_contact_phone text not null default '' check (char_length(emergency_contact_phone) <= 24),
  active boolean not null default true,
  on_duty boolean not null default false,
  last_lat double precision,
  last_lng double precision,
  last_speed_kmh double precision,
  last_battery_pct integer check (last_battery_pct is null or last_battery_pct between 0 and 100),
  last_telemetry_at timestamptz,
  approved_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.rider_profiles enable row level security;
revoke all on public.rider_profiles from public, anon, authenticated;
grant select on public.rider_profiles to authenticated;

create or replace function public.is_approved_rider()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.rider_profiles rp
    join auth.users u on u.id = rp.user_id
    where rp.user_id = (select auth.uid())
      and rp.active = true
      and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.is_approved_rider() from public, anon;
grant execute on function public.is_approved_rider() to authenticated;

drop policy if exists "Rider or staff can read rider profiles" on public.rider_profiles;
create policy "Rider or staff can read rider profiles"
  on public.rider_profiles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- 3. Explicit Rider Safety Sensor Consent Log (append-only audit trail)
create table if not exists public.rider_sensor_consents (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  rider_id uuid not null references public.rider_profiles (user_id) on delete cascade,
  consent_version text not null check (char_length(trim(consent_version)) between 2 and 32),
  gps_granted boolean not null default false,
  motion_granted boolean not null default false,
  camera_granted boolean not null default false,
  battery_granted boolean not null default false,
  device_info text not null default '' check (char_length(device_info) <= 240),
  agreed_at timestamptz not null default now()
);

create index if not exists rider_sensor_consents_rider_idx
  on public.rider_sensor_consents (rider_id, agreed_at desc);

alter table public.rider_sensor_consents enable row level security;
revoke all on public.rider_sensor_consents from public, anon, authenticated;
grant select on public.rider_sensor_consents to authenticated;

drop policy if exists "Rider or staff can read sensor consents" on public.rider_sensor_consents;
create policy "Rider or staff can read sensor consents"
  on public.rider_sensor_consents for select to authenticated
  using (rider_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- 4. Delivery Assignments (links confirmed customer_orders to an approved rider)
create table if not exists public.delivery_assignments (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  order_id uuid not null references public.customer_orders (id) on delete cascade,
  rider_id uuid not null references public.rider_profiles (user_id) on delete restrict,
  assigned_by uuid references auth.users (id) on delete set null,
  status text not null default 'assigned'
    check (status in ('assigned', 'picked_up', 'en_route', 'delivered', 'cancelled')),
  handoff_token_hash text not null,
  handoff_code_hint text not null,
  failed_qr_attempts integer not null default 0 check (failed_qr_attempts >= 0),
  pickup_photo_path text,
  pickup_lat double precision,
  pickup_lng double precision,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  notes text not null default '' check (char_length(notes) <= 300),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists delivery_assignments_active_order_uidx
  on public.delivery_assignments (order_id)
  where status in ('assigned', 'picked_up', 'en_route', 'delivered');

create index if not exists delivery_assignments_rider_status_idx
  on public.delivery_assignments (rider_id, status, created_at desc);

alter table public.delivery_assignments enable row level security;
revoke all on public.delivery_assignments from public, anon, authenticated;
grant select on public.delivery_assignments to authenticated;

drop policy if exists "Assigned rider or staff can read delivery assignments" on public.delivery_assignments;
create policy "Assigned rider or staff can read delivery assignments"
  on public.delivery_assignments for select to authenticated
  using (rider_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- Allow approved riders to read ONLY the customer_orders actively assigned to them
drop policy if exists "Assigned rider can read own assigned customer orders" on public.customer_orders;
create policy "Assigned rider can read own assigned customer orders"
  on public.customer_orders for select to authenticated
  using (
    exists (
      select 1
      from public.delivery_assignments da
      where da.order_id = public.customer_orders.id
        and da.rider_id = (select auth.uid())
    )
  );

-- 5. Immutable Append-Only Compulsory Double Verification Proofs
create table if not exists public.delivery_verification_proofs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  assignment_id uuid not null unique references public.delivery_assignments (id) on delete restrict,
  order_id uuid not null unique references public.customer_orders (id) on delete restrict,
  rider_id uuid not null references public.rider_profiles (user_id) on delete restrict,
  qr_verified boolean not null check (qr_verified = true),
  qr_verified_at timestamptz not null default now(),
  customer_agreed boolean not null check (customer_agreed = true),
  customer_agreement_version text not null check (char_length(trim(customer_agreement_version)) between 2 and 32),
  customer_agreement_text text not null check (char_length(trim(customer_agreement_text)) between 20 and 600),
  customer_name_confirmed text not null check (char_length(trim(customer_name_confirmed)) between 2 and 80),
  customer_signature_path text not null check (char_length(trim(customer_signature_path)) between 5 and 240),
  customer_signature_sha256 text not null check (customer_signature_sha256 ~ '^[a-f0-9]{64}$'),
  delivery_photo_path text not null check (char_length(trim(delivery_photo_path)) between 5 and 240),
  delivery_photo_sha256 text not null check (delivery_photo_sha256 ~ '^[a-f0-9]{64}$'),
  delivery_lat double precision not null check (delivery_lat between -90 and 90),
  delivery_lng double precision not null check (delivery_lng between -180 and 180),
  delivery_accuracy_m double precision check (delivery_accuracy_m is null or delivery_accuracy_m >= 0),
  proof_digest_sha256 text not null check (proof_digest_sha256 ~ '^[a-f0-9]{64}$'),
  created_at timestamptz not null default now()
);

create index if not exists delivery_verification_proofs_rider_idx
  on public.delivery_verification_proofs (rider_id, created_at desc);

alter table public.delivery_verification_proofs enable row level security;
revoke all on public.delivery_verification_proofs from public, anon, authenticated;
grant select on public.delivery_verification_proofs to authenticated;

drop policy if exists "Rider or staff can read immutable delivery proofs" on public.delivery_verification_proofs;
create policy "Rider or staff can read immutable delivery proofs"
  on public.delivery_verification_proofs for select to authenticated
  using (rider_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- 6. Live Rider Safety Telemetry (GPS, speed, G-force, battery, network)
create table if not exists public.rider_telemetry (
  id bigint generated always as identity primary key,
  rider_id uuid not null references public.rider_profiles (user_id) on delete cascade,
  assignment_id uuid references public.delivery_assignments (id) on delete set null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy_m double precision check (accuracy_m is null or accuracy_m >= 0),
  speed_kmh double precision check (speed_kmh is null or speed_kmh >= 0),
  heading_deg double precision,
  peak_g_force double precision check (peak_g_force is null or peak_g_force >= 0),
  gyro_peak_dps double precision check (gyro_peak_dps is null or gyro_peak_dps >= 0),
  battery_pct integer check (battery_pct is null or battery_pct between 0 and 100),
  is_charging boolean,
  network_type text not null default '' check (char_length(network_type) <= 32),
  recorded_at timestamptz not null default now()
);

create index if not exists rider_telemetry_rider_time_idx
  on public.rider_telemetry (rider_id, recorded_at desc);

alter table public.rider_telemetry enable row level security;
revoke all on public.rider_telemetry from public, anon, authenticated;
grant select on public.rider_telemetry to authenticated;

drop policy if exists "Rider or staff can read safety telemetry" on public.rider_telemetry;
create policy "Rider or staff can read safety telemetry"
  on public.rider_telemetry for select to authenticated
  using (rider_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- 7. Rider Emergency & Safety Alerts (Crash / Sudden Impact / Manual SOS / Low Battery)
create table if not exists public.rider_safety_alerts (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  rider_id uuid not null references public.rider_profiles (user_id) on delete cascade,
  assignment_id uuid references public.delivery_assignments (id) on delete set null,
  alert_type text not null check (alert_type in ('sos_manual', 'crash_detected', 'hard_brake', 'low_battery', 'sensor_offline')),
  severity text not null default 'critical' check (severity in ('warning', 'critical')),
  lat double precision,
  lng double precision,
  speed_kmh double precision,
  g_force double precision,
  battery_pct integer,
  message text not null default '' check (char_length(message) <= 300),
  status text not null default 'open' check (status in ('open', 'acknowledged', 'resolved', 'false_alarm')),
  resolved_by uuid references auth.users (id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists rider_safety_alerts_status_created_idx
  on public.rider_safety_alerts (status, created_at desc);

alter table public.rider_safety_alerts enable row level security;
revoke all on public.rider_safety_alerts from public, anon, authenticated;
grant select on public.rider_safety_alerts to authenticated;

drop policy if exists "Rider or staff can read safety alerts" on public.rider_safety_alerts;
create policy "Rider or staff can read safety alerts"
  on public.rider_safety_alerts for select to authenticated
  using (rider_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- 8. Private Storage Bucket for Delivery Proof Photos & Customer Signatures (2 MB max, images only)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('delivery_proofs', 'delivery_proofs', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Approved riders upload own delivery proofs" on storage.objects;
create policy "Approved riders upload own delivery proofs"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'delivery_proofs'
    and (select public.is_approved_rider())
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/[a-f0-9-]{36}/(pickup|delivery|signature)-[a-f0-9-]{36}\.(jpeg|jpg|png|webp)$')
  );

drop policy if exists "Riders and staff read delivery proofs" on storage.objects;
create policy "Riders and staff read delivery proofs"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'delivery_proofs'
    and (
      (select public.is_inventory_staff())
      or ((select public.is_approved_rider()) and (storage.foldername(name))[1] = (select auth.uid())::text)
    )
  );

-- 9. Upgrade place_customer_order to generate a cryptographically random Customer Delivery QR secret on creation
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
  v_qr_token text;
  v_qr_hash text;
  v_qr_hint text;
begin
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

  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('order:' || v_norm_phone, 0));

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
        'delivery_qr_hint', v_existing.delivery_qr_hint,
        'deduplicated', true
      );
    end if;
  end if;

  v_max_orders := public.get_security_limit('max_orders_per_phone_hour', 3);
  v_window_min := public.get_security_limit('order_rate_window_minutes', 60);

  select count(*) into v_recent_count
  from public.customer_orders co
  where co.normalized_phone = v_norm_phone
    and co.created_at >= now() - make_interval(mins => v_window_min);

  if v_recent_count >= v_max_orders then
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

  if not exists (
    select 1 from public.inventory_items
    where product_id = v_product_id and quantity_on_hand > 0
  ) then
    raise exception 'The selected product is currently out of stock';
  end if;

  -- 64-bit CSPRNG customer handoff QR secret (stored as SHA-256 hash; plaintext returned once on order receipt)
  v_qr_token := upper(encode(extensions.gen_random_bytes(8), 'hex'));
  v_qr_hash := encode(extensions.digest(v_qr_token, 'sha256'), 'hex');
  v_qr_hint := substr(v_qr_token, 1, 4) || '-••••-' || substr(v_qr_token, 13, 4);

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
      delivery_qr_hash,
      delivery_qr_hint,
      delivery_status,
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
      v_qr_hash,
      v_qr_hint,
      'unassigned',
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
          'delivery_qr_hint', v_existing.delivery_qr_hint,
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
    'created_at', now(),
    'delivery_qr_token', v_qr_token,
    'delivery_qr_payload', 'ADP-DELIVER:' || order_id::text || ':' || v_qr_token,
    'delivery_qr_hint', v_qr_hint
  );
end;
$$;

revoke all on function public.place_customer_order(text, text, text, jsonb, text, boolean) from public;
grant execute on function public.place_customer_order(text, text, text, jsonb, text, boolean) to anon, authenticated, service_role;

-- 10. Staff RPC: Approve or update a rider by email (looks up confirmed auth.users UUID)
create or replace function public.approve_rider_by_email(
  p_email text,
  p_full_name text,
  p_phone text,
  p_vehicle_type text default 'motorbike',
  p_vehicle_plate text default '',
  p_emergency_contact_name text default '',
  p_emergency_contact_phone text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_rider public.rider_profiles%rowtype;
begin
  if not public.is_inventory_staff() then
    raise exception 'Only authorized shop staff can approve riders.';
  end if;

  select u.id into v_user_id
  from auth.users u
  where lower(u.email) = lower(pg_catalog.btrim(coalesce(p_email, '')))
    and u.email_confirmed_at is not null
  limit 1;

  if v_user_id is null then
    raise exception 'No confirmed user account found for that email. Ask the rider to sign up and confirm their email first.';
  end if;

  insert into public.rider_profiles (
    user_id, full_name, phone, vehicle_type, vehicle_plate,
    emergency_contact_name, emergency_contact_phone, active, approved_by, updated_at
  )
  values (
    v_user_id,
    pg_catalog.btrim(p_full_name),
    pg_catalog.btrim(p_phone),
    coalesce(nullif(pg_catalog.btrim(p_vehicle_type), ''), 'motorbike'),
    pg_catalog.btrim(coalesce(p_vehicle_plate, '')),
    pg_catalog.btrim(coalesce(p_emergency_contact_name, '')),
    pg_catalog.btrim(coalesce(p_emergency_contact_phone, '')),
    true,
    auth.uid(),
    now()
  )
  on conflict (user_id) do update
  set full_name = excluded.full_name,
      phone = excluded.phone,
      vehicle_type = excluded.vehicle_type,
      vehicle_plate = excluded.vehicle_plate,
      emergency_contact_name = excluded.emergency_contact_name,
      emergency_contact_phone = excluded.emergency_contact_phone,
      active = true,
      approved_by = auth.uid(),
      updated_at = now()
  returning * into v_rider;

  return pg_catalog.jsonb_build_object(
    'user_id', v_rider.user_id,
    'full_name', v_rider.full_name,
    'phone', v_rider.phone,
    'vehicle_type', v_rider.vehicle_type,
    'active', v_rider.active
  );
end;
$$;

revoke all on function public.approve_rider_by_email(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.approve_rider_by_email(text, text, text, text, text, text, text) to authenticated;

-- 11. Staff RPC: Assign a confirmed customer order to an approved rider
-- Reuses the customer's order QR hash if present, OR generates a fresh QR payload (e.g. for phone orders)
create or replace function public.assign_order_to_rider(
  p_order_id uuid,
  p_rider_user_id uuid,
  p_notes text default '',
  p_regenerate_qr boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_order public.customer_orders%rowtype;
  v_rider public.rider_profiles%rowtype;
  v_token text := null;
  v_hash text;
  v_hint text;
  v_assignment public.delivery_assignments%rowtype;
begin
  if not public.is_inventory_staff() then
    raise exception 'Only authorized shop staff can dispatch deliveries.';
  end if;

  select * into v_order
  from public.customer_orders
  where id = p_order_id
  for update;

  if not found then
    raise exception 'Customer order not found.';
  end if;
  if v_order.status <> 'confirmed' then
    raise exception 'Confirm the customer order and reserve stock before assigning a rider.';
  end if;
  if v_order.delivery_status = 'delivered' then
    raise exception 'This order has already been delivered.';
  end if;

  select * into v_rider
  from public.rider_profiles
  where user_id = p_rider_user_id and active = true;

  if not found then
    raise exception 'Selected rider is not active or approved.';
  end if;

  if p_regenerate_qr or v_order.delivery_qr_hash is null then
    v_token := upper(encode(extensions.gen_random_bytes(8), 'hex'));
    v_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');
    v_hint := substr(v_token, 1, 4) || '-••••-' || substr(v_token, 13, 4);
  else
    v_hash := v_order.delivery_qr_hash;
    v_hint := coalesce(v_order.delivery_qr_hint, 'CUSTOMER-QR');
  end if;

  -- Cancel any previously uncompleted assignment for this order before reassigning
  update public.delivery_assignments
  set status = 'cancelled', updated_at = now()
  where order_id = p_order_id
    and status in ('assigned', 'picked_up', 'en_route');

  insert into public.delivery_assignments (
    order_id, rider_id, assigned_by, status, handoff_token_hash, handoff_code_hint, notes
  )
  values (
    p_order_id, p_rider_user_id, auth.uid(), 'assigned', v_hash, v_hint,
    pg_catalog.left(pg_catalog.btrim(coalesce(p_notes, '')), 300)
  )
  returning * into v_assignment;

  update public.customer_orders
  set delivery_qr_hash = v_hash,
      delivery_qr_hint = v_hint,
      delivery_status = 'assigned'
  where id = p_order_id;

  return pg_catalog.jsonb_build_object(
    'assignment_id', v_assignment.id,
    'order_id', v_assignment.order_id,
    'rider_id', v_assignment.rider_id,
    'status', v_assignment.status,
    'handoff_code_hint', v_hint,
    'delivery_qr_token', v_token,
    'delivery_qr_payload', case when v_token is not null then 'ADP-DELIVER:' || p_order_id::text || ':' || v_token else null end
  );
end;
$$;

revoke all on function public.assign_order_to_rider(uuid, uuid, text, boolean) from public, anon;
grant execute on function public.assign_order_to_rider(uuid, uuid, text, boolean) to authenticated;

-- 12. Rider RPC: Register compulsory safety sensor consent & toggle duty status
create or replace function public.register_rider_sensor_consent(
  p_consent_version text,
  p_gps_granted boolean,
  p_motion_granted boolean,
  p_camera_granted boolean,
  p_battery_granted boolean,
  p_device_info text default '',
  p_on_duty boolean default true
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_consent public.rider_sensor_consents%rowtype;
begin
  if not public.is_approved_rider() then
    raise exception 'Only approved Acharya Dhunro Pasal riders can go on duty.';
  end if;
  if not coalesce(p_gps_granted, false) or not coalesce(p_camera_granted, false) then
    raise exception 'GPS location and Camera permissions are compulsory for rider safety and QR verification.';
  end if;

  insert into public.rider_sensor_consents (
    rider_id, consent_version, gps_granted, motion_granted, camera_granted, battery_granted, device_info
  )
  values (
    v_uid,
    pg_catalog.left(pg_catalog.btrim(coalesce(p_consent_version, 'v1.0')), 32),
    p_gps_granted,
    coalesce(p_motion_granted, false),
    p_camera_granted,
    coalesce(p_battery_granted, false),
    pg_catalog.left(pg_catalog.btrim(coalesce(p_device_info, '')), 240)
  )
  returning * into v_consent;

  update public.rider_profiles
  set on_duty = coalesce(p_on_duty, true),
      updated_at = now()
  where user_id = v_uid;

  return pg_catalog.jsonb_build_object(
    'consent_id', v_consent.id,
    'agreed_at', v_consent.agreed_at,
    'on_duty', coalesce(p_on_duty, true)
  );
end;
$$;

revoke all on function public.register_rider_sensor_consent(text, boolean, boolean, boolean, boolean, text, boolean) from public, anon;
grant execute on function public.register_rider_sensor_consent(text, boolean, boolean, boolean, boolean, text, boolean) to authenticated;

-- 13. Rider RPC: Record live safety sensor telemetry
create or replace function public.record_rider_telemetry(
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision default null,
  p_speed_kmh double precision default null,
  p_heading_deg double precision default null,
  p_peak_g_force double precision default null,
  p_gyro_peak_dps double precision default null,
  p_battery_pct integer default null,
  p_is_charging boolean default null,
  p_network_type text default '',
  p_assignment_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if not public.is_approved_rider() then
    raise exception 'Approved rider session required.';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Valid GPS coordinates are required.';
  end if;

  insert into public.rider_telemetry (
    rider_id, assignment_id, lat, lng, accuracy_m, speed_kmh, heading_deg,
    peak_g_force, gyro_peak_dps, battery_pct, is_charging, network_type
  )
  values (
    v_uid, p_assignment_id, p_lat, p_lng, p_accuracy_m, greatest(0, coalesce(p_speed_kmh, 0)),
    p_heading_deg, p_peak_g_force, p_gyro_peak_dps, p_battery_pct, p_is_charging,
    pg_catalog.left(coalesce(p_network_type, ''), 32)
  );

  update public.rider_profiles
  set last_lat = p_lat,
      last_lng = p_lng,
      last_speed_kmh = greatest(0, coalesce(p_speed_kmh, 0)),
      last_battery_pct = p_battery_pct,
      last_telemetry_at = now(),
      on_duty = true,
      updated_at = now()
  where user_id = v_uid;

  return pg_catalog.jsonb_build_object('ok', true, 'recorded_at', now());
end;
$$;

revoke all on function public.record_rider_telemetry(double precision, double precision, double precision, double precision, double precision, double precision, double precision, integer, boolean, text, uuid) from public, anon;
grant execute on function public.record_rider_telemetry(double precision, double precision, double precision, double precision, double precision, double precision, double precision, integer, boolean, text, uuid) to authenticated;

-- 14. Rider RPC: Trigger Emergency Safety Alert (Crash / Fall / Manual SOS / Low Battery)
create or replace function public.trigger_rider_safety_alert(
  p_alert_type text,
  p_severity text default 'critical',
  p_lat double precision default null,
  p_lng double precision default null,
  p_speed_kmh double precision default null,
  p_g_force double precision default null,
  p_battery_pct integer default null,
  p_message text default '',
  p_assignment_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_alert public.rider_safety_alerts%rowtype;
begin
  if not public.is_approved_rider() then
    raise exception 'Approved rider session required.';
  end if;

  insert into public.rider_safety_alerts (
    rider_id, assignment_id, alert_type, severity, lat, lng, speed_kmh, g_force, battery_pct, message
  )
  values (
    v_uid, p_assignment_id, p_alert_type, coalesce(p_severity, 'critical'),
    p_lat, p_lng, p_speed_kmh, p_g_force, p_battery_pct,
    pg_catalog.left(pg_catalog.btrim(coalesce(p_message, '')), 300)
  )
  returning * into v_alert;

  return pg_catalog.jsonb_build_object(
    'alert_id', v_alert.id,
    'alert_type', v_alert.alert_type,
    'status', v_alert.status,
    'created_at', v_alert.created_at
  );
end;
$$;

revoke all on function public.trigger_rider_safety_alert(text, text, double precision, double precision, double precision, double precision, integer, text, uuid) from public, anon;
grant execute on function public.trigger_rider_safety_alert(text, text, double precision, double precision, double precision, double precision, integer, text, uuid) to authenticated;

-- 15. Staff/Rider RPC: Acknowledge or resolve a safety alert
create or replace function public.resolve_rider_safety_alert(
  p_alert_id uuid,
  p_status text default 'resolved'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_alert public.rider_safety_alerts%rowtype;
begin
  if not (public.is_inventory_staff() or public.is_approved_rider()) then
    raise exception 'Unauthorized.';
  end if;
  if p_status not in ('acknowledged', 'resolved', 'false_alarm') then
    raise exception 'Invalid alert status.';
  end if;

  update public.rider_safety_alerts
  set status = p_status,
      resolved_by = v_uid,
      resolved_at = now()
  where id = p_alert_id
    and (public.is_inventory_staff() or rider_id = v_uid)
  returning * into v_alert;

  if not found then
    raise exception 'Safety alert not found.';
  end if;

  return pg_catalog.jsonb_build_object('alert_id', v_alert.id, 'status', v_alert.status);
end;
$$;

revoke all on function public.resolve_rider_safety_alert(uuid, text) from public, anon;
grant execute on function public.resolve_rider_safety_alert(uuid, text) to authenticated;

-- 16. Rider RPC: Confirm shop pickup with GPS + pickup proof photo
create or replace function public.mark_delivery_picked_up(
  p_assignment_id uuid,
  p_pickup_photo_path text,
  p_lat double precision,
  p_lng double precision
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_assignment public.delivery_assignments%rowtype;
begin
  if not public.is_approved_rider() then
    raise exception 'Approved rider session required.';
  end if;
  if pg_catalog.btrim(coalesce(p_pickup_photo_path, '')) = '' then
    raise exception 'Pickup proof photo is required.';
  end if;
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Valid GPS location is required at pickup.';
  end if;

  select * into v_assignment
  from public.delivery_assignments
  where id = p_assignment_id and rider_id = v_uid
  for update;

  if not found then
    raise exception 'Delivery assignment not found.';
  end if;
  if v_assignment.status <> 'assigned' then
    raise exception 'This delivery is already marked %.', v_assignment.status;
  end if;

  update public.delivery_assignments
  set status = 'en_route',
      pickup_photo_path = pg_catalog.btrim(p_pickup_photo_path),
      pickup_lat = p_lat,
      pickup_lng = p_lng,
      picked_up_at = now(),
      updated_at = now()
  where id = v_assignment.id
  returning * into v_assignment;

  update public.customer_orders
  set delivery_status = 'en_route'
  where id = v_assignment.order_id;

  return pg_catalog.jsonb_build_object(
    'assignment_id', v_assignment.id,
    'status', v_assignment.status,
    'picked_up_at', v_assignment.picked_up_at
  );
end;
$$;

revoke all on function public.mark_delivery_picked_up(uuid, text, double precision, double precision) from public, anon;
grant execute on function public.mark_delivery_picked_up(uuid, text, double precision, double precision) to authenticated;

-- 16b. Rider RPC: Step-1 Live Customer QR Verification (persists failed attempt counter without rollback)
create or replace function public.verify_delivery_qr_code(
  p_assignment_id uuid,
  p_scanned_qr_payload text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_assignment public.delivery_assignments%rowtype;
  v_raw text := pg_catalog.btrim(coalesce(p_scanned_qr_payload, ''));
  v_parts text[];
  v_token text;
  v_scanned_order_id text;
  v_token_hash text;
  v_attempts integer;
begin
  if not public.is_approved_rider() then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Approved rider session required.');
  end if;

  select * into v_assignment
  from public.delivery_assignments
  where id = p_assignment_id and rider_id = v_uid
  for update;

  if not found then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Delivery assignment not found.');
  end if;
  if v_assignment.status in ('delivered', 'cancelled') then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'This delivery is already ' || v_assignment.status || '.');
  end if;
  if v_assignment.failed_qr_attempts >= 5 then
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'locked', true,
      'attempts_left', 0,
      'error', 'Too many failed QR attempts. Contact shop dispatch to issue a fresh QR code.'
    );
  end if;

  if v_raw = '' then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Scan the customer''s delivery QR code.');
  end if;

  if upper(v_raw) like 'ADP-DELIVER:%' then
    v_parts := pg_catalog.string_to_array(v_raw, ':');
    if pg_catalog.array_length(v_parts, 1) <> 3 then
      return pg_catalog.jsonb_build_object('ok', false, 'error', 'Invalid QR format. Scan the customer''s Acharya Dhunro Pasal delivery QR.');
    end if;
    v_scanned_order_id := lower(pg_catalog.btrim(v_parts[2]));
    if v_scanned_order_id <> lower(v_assignment.order_id::text) then
      return pg_catalog.jsonb_build_object('ok', false, 'error', 'Wrong order QR! This QR belongs to a different customer order.');
    end if;
    v_token := upper(pg_catalog.btrim(v_parts[3]));
  else
    v_token := upper(v_raw);
  end if;

  v_token_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');
  if v_token_hash <> v_assignment.handoff_token_hash then
    v_attempts := v_assignment.failed_qr_attempts + 1;
    update public.delivery_assignments
    set failed_qr_attempts = v_attempts,
        updated_at = now()
    where id = v_assignment.id;
    return pg_catalog.jsonb_build_object(
      'ok', false,
      'locked', v_attempts >= 5,
      'attempts_left', greatest(0, 5 - v_attempts),
      'error', 'Customer QR code did not match this order. Remaining tries: ' || greatest(0, 5 - v_attempts)
    );
  end if;

  return pg_catalog.jsonb_build_object(
    'ok', true,
    'order_id', v_assignment.order_id,
    'verified_at', now()
  );
end;
$$;

revoke all on function public.verify_delivery_qr_code(uuid, text) from public, anon;
grant execute on function public.verify_delivery_qr_code(uuid, text) to authenticated;

-- 17. COMPULSORY DOUBLE VERIFICATION RPC:
-- Enforces ALL FOUR proofs atomically before an order can EVER be marked delivered:
--   1) Scanned Customer QR Token matches SHA-256 handoff_token_hash (with lockout after 5 failures)
--   2) Customer explicitly agreed (p_customer_agreed = true) + confirmed name + touch signature uploaded
--   3) GPS-tagged delivery proof photo uploaded
--   4) Valid GPS coordinates -> computes tamper-evident SHA-256 proof digest in immutable proof ledger
create or replace function public.complete_delivery_double_verified(
  p_assignment_id uuid,
  p_scanned_qr_payload text,
  p_customer_agreed boolean,
  p_customer_agreement_version text,
  p_customer_agreement_text text,
  p_customer_name_confirmed text,
  p_customer_signature_path text,
  p_customer_signature_sha256 text,
  p_delivery_photo_path text,
  p_delivery_photo_sha256 text,
  p_lat double precision,
  p_lng double precision,
  p_accuracy_m double precision default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_assignment public.delivery_assignments%rowtype;
  v_raw text := pg_catalog.btrim(coalesce(p_scanned_qr_payload, ''));
  v_parts text[];
  v_token text;
  v_scanned_order_id text;
  v_token_hash text;
  v_sig_hash text := lower(pg_catalog.btrim(coalesce(p_customer_signature_sha256, '')));
  v_photo_hash text := lower(pg_catalog.btrim(coalesce(p_delivery_photo_sha256, '')));
  v_proof_digest text;
  v_proof public.delivery_verification_proofs%rowtype;
begin
  if not public.is_approved_rider() then
    raise exception 'Only approved riders can complete deliveries.';
  end if;

  -- Lock assignment row atomically
  select * into v_assignment
  from public.delivery_assignments
  where id = p_assignment_id and rider_id = v_uid
  for update;

  if not found then
    raise exception 'Delivery assignment not found for your rider account.';
  end if;
  if v_assignment.status = 'delivered' then
    raise exception 'This delivery is already verified and completed.';
  end if;
  if v_assignment.status = 'cancelled' then
    raise exception 'Cancelled deliveries cannot be completed.';
  end if;
  if v_assignment.failed_qr_attempts >= 5 then
    raise exception 'Too many invalid QR scan attempts. Contact shop dispatch to issue a fresh verification QR.';
  end if;

  -- Compulsory Check 1: Parse and verify Customer Handoff QR code (accepts full ADP-DELIVER:<order_id>:<token> or raw token)
  if v_raw = '' then
    raise exception 'Compulsory Step 1 failed: Scan the customer''s delivery QR code first.';
  end if;

  if upper(v_raw) like 'ADP-DELIVER:%' then
    v_parts := pg_catalog.string_to_array(v_raw, ':');
    if pg_catalog.array_length(v_parts, 1) <> 3 then
      raise exception 'Invalid QR code format. Scan the customer''s Acharya Dhunro Pasal delivery QR.';
    end if;
    v_scanned_order_id := lower(pg_catalog.btrim(v_parts[2]));
    if v_scanned_order_id <> lower(v_assignment.order_id::text) then
      raise exception 'QR code belongs to a different order! Check the customer order before handoff.';
    end if;
    v_token := upper(pg_catalog.btrim(v_parts[3]));
  else
    v_token := upper(v_raw);
  end if;

  v_token_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');
  if v_token_hash <> v_assignment.handoff_token_hash then
    update public.delivery_assignments
    set failed_qr_attempts = failed_qr_attempts + 1,
        updated_at = now()
    where id = v_assignment.id;
    raise exception 'Customer QR code verification failed — token does not match this order.';
  end if;

  -- Compulsory Check 2: Explicit Customer Agreement + Signature Proof
  if p_customer_agreed is not true then
    raise exception 'Compulsory Step 2 failed: Customer must explicitly agree to confirm delivery.';
  end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_customer_name_confirmed, ''))) not between 2 and 80 then
    raise exception 'Compulsory Step 2 failed: Enter the receiving customer''s name (2 to 80 characters).';
  end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_customer_signature_path, ''))) < 5
    or v_sig_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Compulsory Step 2 failed: Customer on-screen signature proof is required.';
  end if;

  -- Compulsory Check 3: Delivery Proof Photo
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_delivery_photo_path, ''))) < 5
    or v_photo_hash !~ '^[a-f0-9]{64}$' then
    raise exception 'Compulsory Step 3 failed: Live delivery proof photo is required.';
  end if;

  -- Compulsory Check 4: Live GPS coordinates
  if p_lat is null or p_lng is null or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Compulsory Step 4 failed: Valid GPS location is required to seal delivery proof.';
  end if;

  -- Compute tamper-evident SHA-256 Proof Digest binding QR + Customer Agreement + Signature + Photo + GPS + Time
  v_proof_digest := encode(
    extensions.digest(
      v_assignment.id::text || '|' ||
      v_assignment.order_id::text || '|' ||
      v_uid::text || '|' ||
      v_token_hash || '|' ||
      pg_catalog.btrim(p_customer_name_confirmed) || '|' ||
      v_sig_hash || '|' ||
      v_photo_hash || '|' ||
      round(p_lat::numeric, 6)::text || ',' || round(p_lng::numeric, 6)::text || '|' ||
      extract(epoch from now())::bigint::text,
      'sha256'
    ),
    'hex'
  );

  insert into public.delivery_verification_proofs (
    assignment_id,
    order_id,
    rider_id,
    qr_verified,
    qr_verified_at,
    customer_agreed,
    customer_agreement_version,
    customer_agreement_text,
    customer_name_confirmed,
    customer_signature_path,
    customer_signature_sha256,
    delivery_photo_path,
    delivery_photo_sha256,
    delivery_lat,
    delivery_lng,
    delivery_accuracy_m,
    proof_digest_sha256
  )
  values (
    v_assignment.id,
    v_assignment.order_id,
    v_uid,
    true,
    now(),
    true,
    pg_catalog.left(pg_catalog.btrim(coalesce(p_customer_agreement_version, 'v1.0')), 32),
    pg_catalog.left(pg_catalog.btrim(coalesce(p_customer_agreement_text, '')), 600),
    pg_catalog.btrim(p_customer_name_confirmed),
    pg_catalog.btrim(p_customer_signature_path),
    v_sig_hash,
    pg_catalog.btrim(p_delivery_photo_path),
    v_photo_hash,
    p_lat,
    p_lng,
    p_accuracy_m,
    v_proof_digest
  )
  returning * into v_proof;

  update public.delivery_assignments
  set status = 'delivered',
      delivered_at = now(),
      updated_at = now()
  where id = v_assignment.id;

  update public.customer_orders
  set delivery_status = 'delivered'
  where id = v_assignment.order_id;

  return pg_catalog.jsonb_build_object(
    'proof_id', v_proof.id,
    'assignment_id', v_proof.assignment_id,
    'order_id', v_proof.order_id,
    'proof_digest_sha256', v_proof.proof_digest_sha256,
    'verified_at', v_proof.created_at
  );
end;
$$;

revoke all on function public.complete_delivery_double_verified(uuid, text, boolean, text, text, text, text, text, text, text, double precision, double precision, double precision) from public, anon;
grant execute on function public.complete_delivery_double_verified(uuid, text, boolean, text, text, text, text, text, text, text, double precision, double precision, double precision) to authenticated;
