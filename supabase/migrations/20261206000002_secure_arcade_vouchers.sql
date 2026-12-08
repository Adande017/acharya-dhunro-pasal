-- Forward-only migration: Server-authoritative Arcade Points & Cryptographic Voucher System
-- 1) Browser localStorage is never trusted for points or rewards
-- 2) Runs validated server-side with replay protection (unique run_nonce) & rate limits
-- 3) Vouchers generated with CSPRNG (gen_random_bytes), stored as SHA-256 hashes, single-use, expiring
-- 4) Staff-only verify & redeem RPC (redeem_arcade_voucher) with atomic row locking

create extension if not exists pgcrypto;

create table if not exists public.arcade_reward_catalog (
  reward_id text primary key,
  pack_id text not null,
  qty integer not null check (qty between 1 and 10),
  reward_name text not null,
  points_cost numeric(10, 1) not null check (points_cost > 0),
  expiry_days integer not null default 30 check (expiry_days between 1 and 365),
  active boolean not null default true
);

alter table public.arcade_reward_catalog
  alter column points_cost type numeric(10, 1) using points_cost::numeric(10, 1);

insert into public.arcade_reward_catalog (reward_id, pack_id, qty, reward_name, points_cost, expiry_days)
values
  ('snack-bag', 'snack', 1, 'Dhungro Snack Bag', 250.0, 30),
  ('double-crunch', 'snack', 2, 'Double Crunch Duo', 450.0, 30),
  ('party-pack', 'party', 1, 'Dhungro Party Pack', 900.0, 30),
  ('bulk-sack', 'bulk', 1, 'Wholesale Bulk Sack', 2200.0, 45)
on conflict (reward_id) do update
set points_cost = excluded.points_cost,
    reward_name = excluded.reward_name;

alter table public.arcade_reward_catalog enable row level security;
revoke all on public.arcade_reward_catalog from public, anon, authenticated;
grant select on public.arcade_reward_catalog to anon, authenticated;

drop policy if exists "Public can read active arcade rewards" on public.arcade_reward_catalog;
create policy "Public can read active arcade rewards"
  on public.arcade_reward_catalog for select to anon, authenticated
  using (active);

create table if not exists public.arcade_wallets (
  user_id uuid primary key references auth.users (id) on delete cascade,
  points_balance numeric(10, 1) not null default 0 check (points_balance >= 0),
  lifetime_points numeric(10, 1) not null default 0 check (lifetime_points >= 0),
  best_score numeric(10, 1) not null default 0 check (best_score >= 0),
  best_combo integer not null default 0 check (best_combo >= 0),
  best_time_sec integer not null default 0 check (best_time_sec >= 0),
  total_runs integer not null default 0 check (total_runs >= 0),
  updated_at timestamptz not null default now()
);

alter table public.arcade_wallets
  alter column points_balance type numeric(10, 1) using points_balance::numeric(10, 1),
  alter column lifetime_points type numeric(10, 1) using lifetime_points::numeric(10, 1),
  alter column best_score type numeric(10, 1) using best_score::numeric(10, 1);

alter table public.arcade_wallets enable row level security;
revoke all on public.arcade_wallets from public, anon, authenticated;
grant select on public.arcade_wallets to authenticated;

drop policy if exists "Users read own arcade wallet" on public.arcade_wallets;
create policy "Users read own arcade wallet"
  on public.arcade_wallets for select to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.arcade_runs (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  run_nonce text not null unique,
  score numeric(10, 1) not null check (score between 0 and 150),
  duration_sec integer not null check (duration_sec between 0 and 3600),
  max_combo integer not null check (max_combo between 1 and 500),
  tier_reached integer not null check (tier_reached between 1 and 30),
  puffs_caught integer not null check (puffs_caught between 0 and 2000),
  grazes integer not null check (grazes between 0 and 2000),
  rank text not null check (rank in ('S+', 'S', 'A', 'B', 'C')),
  created_at timestamptz not null default now()
);

alter table public.arcade_runs
  alter column score type numeric(10, 1) using score::numeric(10, 1);

create index if not exists arcade_runs_user_created_idx
  on public.arcade_runs (user_id, created_at desc);

alter table public.arcade_runs enable row level security;
revoke all on public.arcade_runs from public, anon, authenticated;
grant select on public.arcade_runs to authenticated;

drop policy if exists "Users read own arcade runs" on public.arcade_runs;
create policy "Users read own arcade runs"
  on public.arcade_runs for select to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.arcade_vouchers (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  reward_id text not null references public.arcade_reward_catalog (reward_id),
  pack_id text not null,
  qty integer not null check (qty between 1 and 10),
  reward_name text not null,
  points_cost numeric(10, 1) not null check (points_cost > 0),
  code_hint text not null,
  code_hash text not null unique,
  idempotency_key text unique,
  status text not null default 'active' check (status in ('active', 'redeemed', 'expired', 'revoked')),
  expires_at timestamptz not null,
  redeemed_by uuid references auth.users (id) on delete set null,
  redeemed_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.arcade_vouchers
  alter column points_cost type numeric(10, 1) using points_cost::numeric(10, 1);

create index if not exists arcade_vouchers_user_created_idx
  on public.arcade_vouchers (user_id, created_at desc);

create index if not exists arcade_vouchers_status_expires_idx
  on public.arcade_vouchers (status, expires_at);

alter table public.arcade_vouchers enable row level security;
revoke all on public.arcade_vouchers from public, anon, authenticated;
grant select on public.arcade_vouchers to authenticated;

drop policy if exists "Users read own arcade vouchers" on public.arcade_vouchers;
create policy "Users read own arcade vouchers"
  on public.arcade_vouchers for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_inventory_staff()));

-- Server-validated arcade run recording with anti-cheat bounds, replay protection & rate limit
drop function if exists public.record_arcade_run(text, integer, integer, integer, integer, integer, integer);

create or replace function public.record_arcade_run(
  p_run_nonce text,
  p_score numeric,
  p_duration_sec integer,
  p_max_combo integer,
  p_tier_reached integer,
  p_puffs_caught integer,
  p_grazes integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_nonce text := nullif(pg_catalog.btrim(coalesce(p_run_nonce, '')), '');
  v_score numeric(10, 1);
  v_recent_runs integer;
  v_max_runs integer;
  v_expected_tier integer;
  v_max_plausible_score numeric(10, 1);
  v_rank text;
  v_wallet public.arcade_wallets%rowtype;
begin
  if v_uid is null then
    raise exception 'Sign in is required to record verified arcade points';
  end if;

  if v_nonce is null or pg_catalog.length(v_nonce) not between 12 and 128 or v_nonce ~ '[[:cntrl:]]' then
    raise exception 'Invalid run nonce';
  end if;

  -- Replay check
  if exists (select 1 from public.arcade_runs r where r.run_nonce = v_nonce) then
    raise exception 'This arcade run has already been recorded';
  end if;

  -- Rate limit per user per hour
  v_max_runs := public.get_security_limit('max_arcade_runs_per_hour', 25);
  select count(*) into v_recent_runs
  from public.arcade_runs r
  where r.user_id = v_uid and r.created_at >= now() - interval '1 hour';

  if v_recent_runs >= v_max_runs then
    insert into public.security_events (event_type, subject_hash, actor_id, details)
    values (
      'arcade_run_rate_limit',
      encode(extensions.digest(v_uid::text, 'sha256'), 'hex'),
      v_uid,
      pg_catalog.jsonb_build_object('recent_runs', v_recent_runs, 'limit', v_max_runs)
    );
    raise exception 'Too many runs submitted recently. Take a short break and try again.';
  end if;

  -- Server-side plausibility validation against game physics
  if p_duration_sec is null or p_duration_sec < 1 or p_duration_sec > 1800 then
    raise exception 'Invalid run duration';
  end if;
  if p_puffs_caught is null or p_puffs_caught < 0 or p_puffs_caught > (p_duration_sec * 6 + 10) then
    raise exception 'Implausible catch count';
  end if;
  if p_grazes is null or p_grazes < 0 or p_grazes > (p_duration_sec * 8 + 10) then
    raise exception 'Implausible graze count';
  end if;

  v_expected_tier := 1 + (p_duration_sec / 12);
  if p_tier_reached is null or p_tier_reached < 1 or p_tier_reached > (v_expected_tier + 1) then
    raise exception 'Implausible difficulty tier for run duration';
  end if;
  if p_max_combo is null or p_max_combo < 1 or p_max_combo > (p_puffs_caught + p_grazes + 2) then
    raise exception 'Implausible combo value';
  end if;

  -- Upper score bound for 0.1-pt-per-Dhungro economy: max 0.3/royal puff + 0.1/3 grazes + 0.3*tier waves + 0.2/shield
  v_score := round(coalesce(p_score, -1), 1);
  v_max_plausible_score := round(
    (p_puffs_caught * 0.3) + (floor(p_grazes / 3.0) * 0.1) + (p_tier_reached * p_tier_reached * 0.3) + (p_duration_sec * 0.05) + 1.5,
    1
  );
  if p_score is null or v_score < 0 or v_score > least(150.0, v_max_plausible_score) then
    insert into public.security_events (event_type, subject_hash, actor_id, details)
    values (
      'arcade_score_rejected',
      encode(extensions.digest(v_uid::text, 'sha256'), 'hex'),
      v_uid,
      pg_catalog.jsonb_build_object('score', p_score, 'duration_sec', p_duration_sec, 'max_allowed', v_max_plausible_score)
    );
    raise exception 'Submitted score failed server validation';
  end if;

  v_rank := case
    when v_score >= 12.0 or p_tier_reached >= 5 then 'S+'
    when v_score >= 7.5 or p_tier_reached >= 4 then 'S'
    when v_score >= 4.0 or p_tier_reached >= 3 then 'A'
    when v_score >= 1.8 or p_tier_reached >= 2 then 'B'
    else 'C'
  end;

  insert into public.arcade_runs (
    user_id, run_nonce, score, duration_sec, max_combo, tier_reached, puffs_caught, grazes, rank
  )
  values (
    v_uid, v_nonce, v_score, p_duration_sec, p_max_combo, p_tier_reached, p_puffs_caught, p_grazes, v_rank
  );

  insert into public.arcade_wallets (
    user_id, points_balance, lifetime_points, best_score, best_combo, best_time_sec, total_runs, updated_at
  )
  values (
    v_uid, v_score, v_score, v_score, p_max_combo, p_duration_sec, 1, now()
  )
  on conflict (user_id) do update
  set points_balance = round(public.arcade_wallets.points_balance + excluded.points_balance, 1),
      lifetime_points = round(public.arcade_wallets.lifetime_points + excluded.lifetime_points, 1),
      best_score = greatest(public.arcade_wallets.best_score, excluded.best_score),
      best_combo = greatest(public.arcade_wallets.best_combo, excluded.best_combo),
      best_time_sec = greatest(public.arcade_wallets.best_time_sec, excluded.best_time_sec),
      total_runs = public.arcade_wallets.total_runs + 1,
      updated_at = now()
  returning * into v_wallet;

  return pg_catalog.jsonb_build_object(
    'points_balance', v_wallet.points_balance,
    'lifetime_points', v_wallet.lifetime_points,
    'best_score', v_wallet.best_score,
    'best_combo', v_wallet.best_combo,
    'best_time_sec', v_wallet.best_time_sec,
    'total_runs', v_wallet.total_runs,
    'rank', v_rank
  );
end;
$$;

revoke all on function public.record_arcade_run(text, numeric, integer, integer, integer, integer, integer) from public, anon;
grant execute on function public.record_arcade_run(text, numeric, integer, integer, integer, integer, integer) to authenticated;

-- Issue a cryptographically random, SHA-256 hashed voucher by spending server-verified points
create or replace function public.issue_arcade_voucher(
  p_reward_id text,
  p_idempotency_key text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_reward public.arcade_reward_catalog%rowtype;
  v_wallet public.arcade_wallets%rowtype;
  v_idem text := nullif(pg_catalog.btrim(coalesce(p_idempotency_key, '')), '');
  v_raw_hex text;
  v_code text;
  v_hash text;
  v_hint text;
  v_voucher public.arcade_vouchers%rowtype;
begin
  if v_uid is null then
    raise exception 'Sign in is required to redeem verified arcade vouchers';
  end if;

  select * into v_reward
  from public.arcade_reward_catalog
  where reward_id = p_reward_id and active;

  if not found then
    raise exception 'Selected Dhungro reward is unavailable';
  end if;

  -- Lock wallet row atomically BEFORE checking idempotency & balance to prevent double-spend and duplicate-key races
  select * into v_wallet
  from public.arcade_wallets
  where user_id = v_uid
  for update;

  if v_idem is not null and exists (select 1 from public.arcade_vouchers v where v.idempotency_key = v_idem) then
    raise exception 'This redemption request was already processed';
  end if;

  if not found or v_wallet.points_balance < v_reward.points_cost then
    raise exception 'Not enough verified arcade points for this reward';
  end if;

  update public.arcade_wallets
  set points_balance = points_balance - v_reward.points_cost,
      updated_at = now()
  where user_id = v_uid
  returning * into v_wallet;

  -- Cryptographically secure unpredictable voucher secret (72 bits entropy = 18 hex chars -> ADP-XXXXXX-XXXXXX-XXXXXX)
  v_raw_hex := upper(encode(extensions.gen_random_bytes(9), 'hex'));
  v_code := 'ADP-' || substr(v_raw_hex, 1, 6) || '-' || substr(v_raw_hex, 7, 6) || '-' || substr(v_raw_hex, 13, 6);
  v_hash := encode(extensions.digest(v_code, 'sha256'), 'hex');
  v_hint := 'ADP-' || substr(v_raw_hex, 1, 4) || '-••••-' || substr(v_raw_hex, 15, 4);

  insert into public.arcade_vouchers (
    user_id, reward_id, pack_id, qty, reward_name, points_cost,
    code_hint, code_hash, idempotency_key, status, expires_at
  )
  values (
    v_uid, v_reward.reward_id, v_reward.pack_id, v_reward.qty, v_reward.reward_name, v_reward.points_cost,
    v_hint, v_hash, v_idem, 'active', now() + make_interval(days => v_reward.expiry_days)
  )
  returning * into v_voucher;

  return pg_catalog.jsonb_build_object(
    'voucher_id', v_voucher.id,
    'code', v_code,
    'code_hint', v_voucher.code_hint,
    'reward_id', v_voucher.reward_id,
    'pack_id', v_voucher.pack_id,
    'qty', v_voucher.qty,
    'reward_name', v_voucher.reward_name,
    'points_cost', v_voucher.points_cost,
    'expires_at', v_voucher.expires_at,
    'points_balance', v_wallet.points_balance
  );
end;
$$;

revoke all on function public.issue_arcade_voucher(text, text) from public, anon;
grant execute on function public.issue_arcade_voucher(text, text) to authenticated;

-- Staff-only voucher verification & single-use redemption (Verify & Mark Redeemed)
create or replace function public.redeem_arcade_voucher(p_voucher_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text := upper(pg_catalog.btrim(coalesce(p_voucher_code, '')));
  v_hash text;
  v_voucher public.arcade_vouchers%rowtype;
begin
  if not public.is_inventory_staff() then
    raise exception 'Only authorized shop staff can verify and redeem vouchers';
  end if;

  if v_clean = '' or pg_catalog.length(v_clean) > 64 or v_clean ~ '[[:cntrl:]]' then
    raise exception 'Enter a valid voucher code';
  end if;

  v_hash := encode(extensions.digest(v_clean, 'sha256'), 'hex');

  select * into v_voucher
  from public.arcade_vouchers
  where code_hash = v_hash
  for update;

  if not found then
    insert into public.security_events (event_type, subject_hash, actor_id, details)
    values (
      'invalid_voucher_lookup',
      v_hash,
      auth.uid(),
      pg_catalog.jsonb_build_object('code_prefix', left(v_clean, 8))
    );
    raise exception 'Voucher not found — do not honor unverified or browser-forged codes';
  end if;

  if v_voucher.status = 'redeemed' then
    raise exception 'This voucher was already redeemed on %', to_char(v_voucher.redeemed_at, 'YYYY-MM-DD HH24:MI');
  end if;

  if v_voucher.status = 'revoked' then
    raise exception 'This voucher has been revoked';
  end if;

  if v_voucher.status = 'expired' or v_voucher.expires_at < now() then
    update public.arcade_vouchers set status = 'expired' where id = v_voucher.id;
    raise exception 'This voucher expired on %', to_char(v_voucher.expires_at, 'YYYY-MM-DD');
  end if;

  update public.arcade_vouchers
  set status = 'redeemed',
      redeemed_by = auth.uid(),
      redeemed_at = now()
  where id = v_voucher.id
  returning * into v_voucher;

  return pg_catalog.jsonb_build_object(
    'voucher_id', v_voucher.id,
    'reward_name', v_voucher.reward_name,
    'pack_id', v_voucher.pack_id,
    'qty', v_voucher.qty,
    'points_cost', v_voucher.points_cost,
    'code_hint', v_voucher.code_hint,
    'status', v_voucher.status,
    'redeemed_at', v_voucher.redeemed_at
  );
end;
$$;

revoke all on function public.redeem_arcade_voucher(text) from public, anon;
grant execute on function public.redeem_arcade_voucher(text) to authenticated;
