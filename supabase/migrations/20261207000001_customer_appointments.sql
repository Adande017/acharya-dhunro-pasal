-- Forward-only migration: Customer Appointment & Callback Requests for Pasal Assistant
-- Enforces strict RLS (staff-only reads), per-phone rate limiting, idempotency deduplication,
-- and safe SECURITY DEFINER functions with SET search_path = ''.

create table if not exists public.customer_appointments (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null check (char_length(trim(customer_name)) between 2 and 80),
  customer_phone text not null check (char_length(trim(customer_phone)) between 7 and 24),
  normalized_phone text not null check (char_length(normalized_phone) between 7 and 15),
  preferred_date text not null check (char_length(trim(preferred_date)) between 4 and 30),
  preferred_time text not null check (char_length(trim(preferred_time)) between 2 and 40),
  channel text not null default 'phone_call' check (channel in ('phone_call', 'in_person', 'whatsapp')),
  topic text not null check (char_length(trim(topic)) between 3 and 300),
  status text not null default 'pending' check (status in ('pending', 'confirmed', 'completed', 'cancelled')),
  idempotency_key text,
  handled_by uuid references auth.users (id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists customer_appointments_idempotency_uidx
  on public.customer_appointments (idempotency_key)
  where idempotency_key is not null;

create index if not exists customer_appointments_phone_created_idx
  on public.customer_appointments (normalized_phone, created_at desc);

create index if not exists customer_appointments_status_created_idx
  on public.customer_appointments (status, created_at desc);

alter table public.customer_appointments enable row level security;

-- Lock down direct table access: anonymous visitors cannot read, insert, update, or delete directly
revoke all on table public.customer_appointments from public, anon, authenticated;
grant select on table public.customer_appointments to authenticated;

drop policy if exists "Staff can read customer appointments" on public.customer_appointments;
create policy "Staff can read customer appointments"
  on public.customer_appointments
  for select
  to authenticated
  using (public.is_inventory_staff());

-- Add configurable rate limit key into security_config if table exists
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'security_config'
  ) then
    insert into public.security_config (key, int_value, description)
    values ('max_appointments_per_phone_hour', 3, 'Maximum appointment requests per normalized phone number per hour')
    on conflict (key) do nothing;
  end if;
end $$;

-- Public RPC: Book a customer appointment / human callback safely with rate limiting & idempotency
create or replace function public.book_customer_appointment(
  p_customer_name text,
  p_customer_phone text,
  p_preferred_date text,
  p_preferred_time text,
  p_channel text default 'phone_call',
  p_topic text default '',
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := trim(coalesce(p_customer_name, ''));
  v_phone text := trim(coalesce(p_customer_phone, ''));
  v_norm_phone text := regexp_replace(v_phone, '[^0-9]', '', 'g');
  v_date text := trim(coalesce(p_preferred_date, ''));
  v_time text := trim(coalesce(p_preferred_time, ''));
  v_channel text := lower(trim(coalesce(p_channel, 'phone_call')));
  v_topic text := trim(coalesce(p_topic, ''));
  v_idem text := nullif(trim(coalesce(p_idempotency_key, '')), '');
  v_limit int := 3;
  v_recent_count int := 0;
  v_existing public.customer_appointments%rowtype;
  v_created public.customer_appointments%rowtype;
begin
  if char_length(v_name) < 2 or char_length(v_name) > 80 or v_name ~ '[[:cntrl:]]' then
    raise exception 'Please enter your name (2 to 80 characters).';
  end if;
  if char_length(v_phone) < 7 or char_length(v_phone) > 24 or v_phone ~ '[[:cntrl:]]' then
    raise exception 'Please enter a valid phone number (7 to 24 characters).';
  end if;
  if char_length(v_norm_phone) < 7 or char_length(v_norm_phone) > 15 then
    raise exception 'Please enter a valid phone number (7 to 15 digits).';
  end if;
  if char_length(v_date) < 4 or char_length(v_date) > 30 or v_date ~ '[[:cntrl:]]' then
    raise exception 'Please choose a preferred date.';
  end if;
  if char_length(v_time) < 2 or char_length(v_time) > 40 or v_time ~ '[[:cntrl:]]' then
    raise exception 'Please choose a preferred time.';
  end if;
  if v_channel not in ('phone_call', 'in_person', 'whatsapp') then
    raise exception 'Invalid contact preference.';
  end if;
  if char_length(v_topic) < 3 or char_length(v_topic) > 300 or v_topic ~ '[[:cntrl:]]' then
    raise exception 'Please briefly describe what you need help with (3 to 300 characters).';
  end if;
  if v_idem is not null and (char_length(v_idem) > 120 or v_idem ~ '[[:cntrl:]]') then
    raise exception 'Invalid idempotency key.';
  end if;

  -- Serialize concurrent requests per normalized phone to prevent TOCTOU rate-limit & idempotency races
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('appt:' || v_norm_phone, 0));

  -- Idempotent replay returns existing appointment cleanly
  if v_idem is not null then
    select * into v_existing
    from public.customer_appointments
    where idempotency_key = v_idem
    limit 1;
    if found then
      return jsonb_build_object(
        'appointment_id', v_existing.id,
        'status', v_existing.status,
        'preferred_date', v_existing.preferred_date,
        'preferred_time', v_existing.preferred_time,
        'channel', v_existing.channel,
        'created_at', v_existing.created_at,
        'deduplicated', true
      );
    end if;
  end if;

  -- Read configurable hourly limit if security_config exists
  begin
    select coalesce(int_value, 3) into v_limit
    from public.security_config
    where key = 'max_appointments_per_phone_hour';
  exception when undefined_table or undefined_column then
    v_limit := 3;
  end;

  select count(*) into v_recent_count
  from public.customer_appointments
  where normalized_phone = v_norm_phone
    and created_at >= now() - interval '60 minutes';

  if v_recent_count >= coalesce(v_limit, 3) then
    begin
      insert into public.security_events (event_type, subject_hash, details)
      values (
        'appointment_rate_limit',
        encode(extensions.digest(v_norm_phone, 'sha256'), 'hex'),
        jsonb_build_object('recent_count', v_recent_count, 'limit', v_limit)
      );
    exception when others then
      null;
    end;
    raise exception 'You have already submitted several appointment requests recently. Please call +977 984-5044572 directly.';
  end if;

  begin
    insert into public.customer_appointments (
      customer_name,
      customer_phone,
      normalized_phone,
      preferred_date,
      preferred_time,
      channel,
      topic,
      status,
      idempotency_key
    )
    values (
      v_name,
      v_phone,
      v_norm_phone,
      v_date,
      v_time,
      v_channel,
      v_topic,
      'pending',
      v_idem
    )
    returning * into v_created;
  exception when unique_violation then
    if v_idem is not null then
      select * into v_existing
      from public.customer_appointments
      where idempotency_key = v_idem
      limit 1;
      if found then
        return jsonb_build_object(
          'appointment_id', v_existing.id,
          'status', v_existing.status,
          'preferred_date', v_existing.preferred_date,
          'preferred_time', v_existing.preferred_time,
          'channel', v_existing.channel,
          'created_at', v_existing.created_at,
          'deduplicated', true
        );
      end if;
    end if;
    raise;
  end;

  return jsonb_build_object(
    'appointment_id', v_created.id,
    'status', v_created.status,
    'preferred_date', v_created.preferred_date,
    'preferred_time', v_created.preferred_time,
    'channel', v_created.channel,
    'created_at', v_created.created_at,
    'deduplicated', false
  );
end;
$$;

revoke all on function public.book_customer_appointment(text, text, text, text, text, text, text) from public;
grant execute on function public.book_customer_appointment(text, text, text, text, text, text, text) to anon, authenticated;

-- Staff-only RPC: Update appointment status (confirm / complete / cancel)
create or replace function public.update_customer_appointment_status(
  p_appointment_id uuid,
  p_status text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text := lower(trim(coalesce(p_status, '')));
  v_updated public.customer_appointments%rowtype;
begin
  if not public.is_inventory_staff() then
    raise exception 'Staff access required to manage appointments.';
  end if;
  if v_status not in ('confirmed', 'completed', 'cancelled') then
    raise exception 'Invalid appointment status.';
  end if;

  update public.customer_appointments
  set
    status = v_status,
    handled_by = auth.uid(),
    handled_at = now()
  where id = p_appointment_id
  returning * into v_updated;

  if not found then
    raise exception 'Appointment not found.';
  end if;

  return jsonb_build_object(
    'appointment_id', v_updated.id,
    'status', v_updated.status,
    'handled_at', v_updated.handled_at
  );
end;
$$;

revoke all on function public.update_customer_appointment_status(uuid, text) from public, anon;
grant execute on function public.update_customer_appointment_status(uuid, text) to authenticated;
