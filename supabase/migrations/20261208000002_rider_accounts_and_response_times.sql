-- Forward-only migration: Rider Accounts, Applications & Server-Measured Response Time Metrics
-- 1) Rider self-service account applications (rider_applications) + staff approval RPC
-- 2) Server-computed delivery response times (accept, pickup, delivery, total fulfillment)
-- 3) Server-computed emergency safety alert response times (acknowledge & resolve latency)
-- 4) Rider API / QR / sensor latency telemetry table (rider_response_logs) + summary view

-- 1. Extend rider_profiles with license reference & aggregated response-time stats
alter table public.rider_profiles
  add column if not exists license_ref text not null default '' check (char_length(license_ref) <= 40),
  add column if not exists total_deliveries integer not null default 0 check (total_deliveries >= 0),
  add column if not exists avg_accept_sec integer,
  add column if not exists avg_delivery_sec integer;

-- 2. Rider Account Applications (riders can apply after creating a confirmed auth account)
create table if not exists public.rider_applications (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null check (char_length(trim(email)) between 5 and 160),
  full_name text not null check (char_length(trim(full_name)) between 2 and 80),
  phone text not null check (char_length(trim(phone)) between 7 and 24),
  vehicle_type text not null default 'motorbike' check (vehicle_type in ('motorbike', 'scooter', 'bicycle', 'van', 'on_foot')),
  vehicle_plate text not null default '' check (char_length(vehicle_plate) <= 32),
  license_ref text not null default '' check (char_length(license_ref) <= 40),
  emergency_contact_name text not null check (char_length(trim(emergency_contact_name)) between 2 and 80),
  emergency_contact_phone text not null check (char_length(trim(emergency_contact_phone)) between 7 and 24),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text not null default '' check (char_length(review_note) <= 240),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists rider_applications_status_created_idx
  on public.rider_applications (status, created_at desc);

alter table public.rider_applications enable row level security;
revoke all on public.rider_applications from public, anon, authenticated;
grant select on public.rider_applications to authenticated;

drop policy if exists "Applicant or staff can read rider applications" on public.rider_applications;
create policy "Applicant or staff can read rider applications"
  on public.rider_applications for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- 3. Add server-measured response-time columns to delivery_assignments
alter table public.delivery_assignments
  add column if not exists accepted_at timestamptz,
  add column if not exists accept_response_sec integer check (accept_response_sec is null or accept_response_sec >= 0),
  add column if not exists pickup_response_sec integer check (pickup_response_sec is null or pickup_response_sec >= 0),
  add column if not exists delivery_duration_sec integer check (delivery_duration_sec is null or delivery_duration_sec >= 0),
  add column if not exists total_fulfillment_sec integer check (total_fulfillment_sec is null or total_fulfillment_sec >= 0);

-- 4. Add emergency response-time columns to rider_safety_alerts
alter table public.rider_safety_alerts
  add column if not exists acknowledged_by uuid references auth.users (id) on delete set null,
  add column if not exists acknowledged_at timestamptz,
  add column if not exists ack_response_sec integer check (ack_response_sec is null or ack_response_sec >= 0),
  add column if not exists resolve_response_sec integer check (resolve_response_sec is null or resolve_response_sec >= 0);

-- 5. Client/API Operational Response-Time Log (QR scan verify, GPS lock, proof upload, sync latency)
create table if not exists public.rider_response_logs (
  id bigint generated always as identity primary key,
  rider_id uuid not null references public.rider_profiles (user_id) on delete cascade,
  assignment_id uuid references public.delivery_assignments (id) on delete set null,
  operation_name text not null check (operation_name in ('gps_lock', 'qr_verify', 'proof_upload', 'delivery_seal', 'telemetry_sync', 'sos_dispatch')),
  latency_ms integer not null check (latency_ms between 0 and 300000),
  success boolean not null default true,
  recorded_at timestamptz not null default now()
);

create index if not exists rider_response_logs_rider_time_idx
  on public.rider_response_logs (rider_id, recorded_at desc);

alter table public.rider_response_logs enable row level security;
revoke all on public.rider_response_logs from public, anon, authenticated;
grant select on public.rider_response_logs to authenticated;

drop policy if exists "Rider or staff can read response logs" on public.rider_response_logs;
create policy "Rider or staff can read response logs"
  on public.rider_response_logs for select to authenticated
  using (rider_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- 6. Rider RPC: Submit or update a Rider Account Application
create or replace function public.submit_rider_application(
  p_full_name text,
  p_phone text,
  p_vehicle_type text default 'motorbike',
  p_vehicle_plate text default '',
  p_license_ref text default '',
  p_emergency_contact_name text default '',
  p_emergency_contact_phone text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text;
  v_confirmed timestamptz;
  v_app public.rider_applications%rowtype;
begin
  if v_uid is null then
    raise exception 'Sign in is required to submit a rider account application.';
  end if;

  select u.email, u.email_confirmed_at into v_email, v_confirmed
  from auth.users u
  where u.id = v_uid;

  if v_confirmed is null then
    raise exception 'Please confirm your email address before applying as a rider.';
  end if;

  if pg_catalog.length(pg_catalog.btrim(coalesce(p_full_name, ''))) not between 2 and 80 then
    raise exception 'Enter your full name (2 to 80 characters).';
  end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_phone, ''))) not between 7 and 24 then
    raise exception 'Enter a valid phone number.';
  end if;
  if pg_catalog.length(pg_catalog.btrim(coalesce(p_emergency_contact_name, ''))) not between 2 and 80
    or pg_catalog.length(pg_catalog.btrim(coalesce(p_emergency_contact_phone, ''))) not between 7 and 24 then
    raise exception 'An emergency contact name and phone number are compulsory for rider safety.';
  end if;

  insert into public.rider_applications (
    user_id, email, full_name, phone, vehicle_type, vehicle_plate, license_ref,
    emergency_contact_name, emergency_contact_phone, status, updated_at
  )
  values (
    v_uid,
    coalesce(v_email, ''),
    pg_catalog.btrim(p_full_name),
    pg_catalog.btrim(p_phone),
    coalesce(nullif(pg_catalog.btrim(p_vehicle_type), ''), 'motorbike'),
    pg_catalog.left(pg_catalog.btrim(coalesce(p_vehicle_plate, '')), 32),
    pg_catalog.left(pg_catalog.btrim(coalesce(p_license_ref, '')), 40),
    pg_catalog.btrim(p_emergency_contact_name),
    pg_catalog.btrim(p_emergency_contact_phone),
    'pending',
    now()
  )
  on conflict (user_id) do update
  set full_name = excluded.full_name,
      phone = excluded.phone,
      vehicle_type = excluded.vehicle_type,
      vehicle_plate = excluded.vehicle_plate,
      license_ref = excluded.license_ref,
      emergency_contact_name = excluded.emergency_contact_name,
      emergency_contact_phone = excluded.emergency_contact_phone,
      status = case when public.rider_applications.status = 'approved' then 'approved' else 'pending' end,
      updated_at = now()
  returning * into v_app;

  return pg_catalog.jsonb_build_object(
    'application_id', v_app.id,
    'status', v_app.status,
    'created_at', v_app.created_at
  );
end;
$$;

revoke all on function public.submit_rider_application(text, text, text, text, text, text, text) from public, anon;
grant execute on function public.submit_rider_application(text, text, text, text, text, text, text) to authenticated;

-- 7. Staff RPC: Review (Approve or Reject) a Rider Account Application
create or replace function public.review_rider_application(
  p_application_id uuid,
  p_approve boolean,
  p_review_note text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_app public.rider_applications%rowtype;
begin
  if not public.is_inventory_staff() then
    raise exception 'Only authorized shop staff can review rider applications.';
  end if;

  select * into v_app
  from public.rider_applications
  where id = p_application_id
  for update;

  if not found then
    raise exception 'Rider application not found.';
  end if;

  update public.rider_applications
  set status = case when p_approve then 'approved' else 'rejected' end,
      review_note = pg_catalog.left(pg_catalog.btrim(coalesce(p_review_note, '')), 240),
      reviewed_by = auth.uid(),
      reviewed_at = now(),
      updated_at = now()
  where id = v_app.id
  returning * into v_app;

  if p_approve then
    insert into public.rider_profiles (
      user_id, full_name, phone, vehicle_type, vehicle_plate, license_ref,
      emergency_contact_name, emergency_contact_phone, active, approved_by, updated_at
    )
    values (
      v_app.user_id, v_app.full_name, v_app.phone, v_app.vehicle_type, v_app.vehicle_plate,
      v_app.license_ref, v_app.emergency_contact_name, v_app.emergency_contact_phone,
      true, auth.uid(), now()
    )
    on conflict (user_id) do update
    set full_name = excluded.full_name,
        phone = excluded.phone,
        vehicle_type = excluded.vehicle_type,
        vehicle_plate = excluded.vehicle_plate,
        license_ref = excluded.license_ref,
        emergency_contact_name = excluded.emergency_contact_name,
        emergency_contact_phone = excluded.emergency_contact_phone,
        active = true,
        approved_by = auth.uid(),
        updated_at = now();
  end if;

  return pg_catalog.jsonb_build_object(
    'application_id', v_app.id,
    'user_id', v_app.user_id,
    'status', v_app.status
  );
end;
$$;

revoke all on function public.review_rider_application(uuid, boolean, text) from public, anon;
grant execute on function public.review_rider_application(uuid, boolean, text) to authenticated;

-- 8. Rider RPC: Accept Assigned Delivery (measures exact Dispatch -> Accept response time in seconds)
create or replace function public.accept_delivery_assignment(p_assignment_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_assignment public.delivery_assignments%rowtype;
  v_accept_sec integer;
begin
  if not public.is_approved_rider() then
    raise exception 'Approved rider session required.';
  end if;

  select * into v_assignment
  from public.delivery_assignments
  where id = p_assignment_id and rider_id = v_uid
  for update;

  if not found then
    raise exception 'Delivery assignment not found.';
  end if;
  if v_assignment.status <> 'assigned' then
    raise exception 'This delivery is already %.', v_assignment.status;
  end if;

  if v_assignment.accepted_at is null then
    v_accept_sec := greatest(0, floor(extract(epoch from (now() - v_assignment.created_at)))::integer);
    update public.delivery_assignments
    set accepted_at = now(),
        accept_response_sec = v_accept_sec,
        updated_at = now()
    where id = v_assignment.id
    returning * into v_assignment;
  end if;

  return pg_catalog.jsonb_build_object(
    'assignment_id', v_assignment.id,
    'accepted_at', v_assignment.accepted_at,
    'accept_response_sec', v_assignment.accept_response_sec
  );
end;
$$;

revoke all on function public.accept_delivery_assignment(uuid) from public, anon;
grant execute on function public.accept_delivery_assignment(uuid) to authenticated;

-- 9. Upgrade mark_delivery_picked_up to compute accept_response_sec (if not yet accepted) & pickup_response_sec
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
  v_accepted_at timestamptz;
  v_accept_sec integer;
  v_pickup_sec integer;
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

  v_accepted_at := coalesce(v_assignment.accepted_at, now());
  v_accept_sec := coalesce(
    v_assignment.accept_response_sec,
    greatest(0, floor(extract(epoch from (v_accepted_at - v_assignment.created_at)))::integer)
  );
  v_pickup_sec := greatest(0, floor(extract(epoch from (now() - v_accepted_at)))::integer);

  update public.delivery_assignments
  set status = 'en_route',
      accepted_at = v_accepted_at,
      accept_response_sec = v_accept_sec,
      pickup_photo_path = pg_catalog.btrim(p_pickup_photo_path),
      pickup_lat = p_lat,
      pickup_lng = p_lng,
      picked_up_at = now(),
      pickup_response_sec = v_pickup_sec,
      updated_at = now()
  where id = v_assignment.id
  returning * into v_assignment;

  update public.customer_orders
  set delivery_status = 'en_route'
  where id = v_assignment.order_id;

  return pg_catalog.jsonb_build_object(
    'assignment_id', v_assignment.id,
    'status', v_assignment.status,
    'picked_up_at', v_assignment.picked_up_at,
    'pickup_response_sec', v_assignment.pickup_response_sec
  );
end;
$$;

revoke all on function public.mark_delivery_picked_up(uuid, text, double precision, double precision) from public, anon;
grant execute on function public.mark_delivery_picked_up(uuid, text, double precision, double precision) to authenticated;

-- 10. Upgrade resolve_rider_safety_alert to record exact emergency ack_response_sec & resolve_response_sec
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
  v_ack_sec integer;
  v_res_sec integer;
begin
  if not (public.is_inventory_staff() or public.is_approved_rider()) then
    raise exception 'Unauthorized.';
  end if;
  if p_status not in ('acknowledged', 'resolved', 'false_alarm') then
    raise exception 'Invalid alert status.';
  end if;

  select * into v_alert
  from public.rider_safety_alerts
  where id = p_alert_id
    and (public.is_inventory_staff() or rider_id = v_uid)
  for update;

  if not found then
    raise exception 'Safety alert not found.';
  end if;

  v_ack_sec := coalesce(
    v_alert.ack_response_sec,
    greatest(0, floor(extract(epoch from (now() - v_alert.created_at)))::integer)
  );
  v_res_sec := case
    when p_status in ('resolved', 'false_alarm')
      then greatest(0, floor(extract(epoch from (now() - v_alert.created_at)))::integer)
    else v_alert.resolve_response_sec
  end;

  update public.rider_safety_alerts
  set status = p_status,
      acknowledged_by = coalesce(acknowledged_by, v_uid),
      acknowledged_at = coalesce(acknowledged_at, now()),
      ack_response_sec = v_ack_sec,
      resolved_by = case when p_status in ('resolved', 'false_alarm') then v_uid else resolved_by end,
      resolved_at = case when p_status in ('resolved', 'false_alarm') then now() else resolved_at end,
      resolve_response_sec = v_res_sec
  where id = v_alert.id
  returning * into v_alert;

  return pg_catalog.jsonb_build_object(
    'alert_id', v_alert.id,
    'status', v_alert.status,
    'ack_response_sec', v_alert.ack_response_sec,
    'resolve_response_sec', v_alert.resolve_response_sec
  );
end;
$$;

revoke all on function public.resolve_rider_safety_alert(uuid, text) from public, anon;
grant execute on function public.resolve_rider_safety_alert(uuid, text) to authenticated;

-- 11. Trigger on delivery_verification_proofs to automatically compute delivery_duration_sec,
-- total_fulfillment_sec, and refresh rider_profiles response-time averages
create or replace function public.update_delivery_response_times()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment public.delivery_assignments%rowtype;
  v_delivery_sec integer;
  v_total_sec integer;
begin
  select * into v_assignment
  from public.delivery_assignments
  where id = new.assignment_id;

  if found then
    v_delivery_sec := case
      when v_assignment.picked_up_at is not null
        then greatest(0, floor(extract(epoch from (new.created_at - v_assignment.picked_up_at)))::integer)
      else null
    end;
    v_total_sec := greatest(0, floor(extract(epoch from (new.created_at - v_assignment.created_at)))::integer);

    update public.delivery_assignments
    set delivery_duration_sec = v_delivery_sec,
        total_fulfillment_sec = v_total_sec
    where id = new.assignment_id;

    update public.rider_profiles rp
    set total_deliveries = (
          select count(*)::integer
          from public.delivery_assignments da
          where da.rider_id = new.rider_id and da.status = 'delivered'
        ),
        avg_accept_sec = (
          select round(avg(da.accept_response_sec))::integer
          from public.delivery_assignments da
          where da.rider_id = new.rider_id and da.accept_response_sec is not null
        ),
        avg_delivery_sec = (
          select round(avg(da.delivery_duration_sec))::integer
          from public.delivery_assignments da
          where da.rider_id = new.rider_id and da.delivery_duration_sec is not null
        ),
        updated_at = now()
    where rp.user_id = new.rider_id;
  end if;

  return new;
end;
$$;

revoke all on function public.update_delivery_response_times() from public, anon, authenticated;
drop trigger if exists delivery_proofs_compute_response_times on public.delivery_verification_proofs;
create trigger delivery_proofs_compute_response_times
  after insert on public.delivery_verification_proofs
  for each row execute function public.update_delivery_response_times();

-- 12. Rider RPC: Log operational client/API response-time telemetry
create or replace function public.record_rider_response_metric(
  p_operation_name text,
  p_latency_ms integer,
  p_success boolean default true,
  p_assignment_id uuid default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_approved_rider() then
    raise exception 'Approved rider session required.';
  end if;

  insert into public.rider_response_logs (
    rider_id, assignment_id, operation_name, latency_ms, success
  )
  values (
    auth.uid(),
    p_assignment_id,
    p_operation_name,
    least(300000, greatest(0, coalesce(p_latency_ms, 0))),
    coalesce(p_success, true)
  );
end;
$$;

revoke all on function public.record_rider_response_metric(text, integer, boolean, uuid) from public, anon;
grant execute on function public.record_rider_response_metric(text, integer, boolean, uuid) to authenticated;
