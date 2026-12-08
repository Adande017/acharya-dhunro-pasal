-- Forward-only migration: Strengthen Staff & Owner Authorization
-- 1) Bind owner & staff roles to immutable auth.users(id) UUIDs (not mutable JWT email claims alone)
-- 2) Require verified email confirmation (auth.users.email_confirmed_at IS NOT NULL)
-- 3) Preserve existing owner/staff accounts cleanly via controlled migration

create table if not exists public.staff_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'staff')),
  granted_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists staff_roles_role_idx on public.staff_roles (role);

alter table public.staff_roles enable row level security;
revoke all on public.staff_roles from public, anon, authenticated;
grant select on public.staff_roles to authenticated;

-- Migrate existing verified owner account from auth.users by immutable UUID
-- (Note: After migration, the owner can also change their admin email or promote a private UUID
-- without exposing their admin email in frontend source code.)
insert into public.staff_roles (user_id, role)
select u.id, 'owner'
from auth.users u
where lower(u.email) = 'roms7291@gmail.com'
  and u.email_confirmed_at is not null
on conflict (user_id) do update set role = 'owner';

-- Bind inventory_staff_emails rows to immutable user_id so revocation still succeeds if a staff member changes email
alter table public.inventory_staff_emails
  add column if not exists user_id uuid references auth.users (id) on delete set null;

update public.inventory_staff_emails ise
set user_id = u.id
from auth.users u
where lower(u.email) = lower(ise.email)
  and u.email_confirmed_at is not null
  and ise.user_id is null;

-- Migrate any existing verified staff accounts from inventory_staff_emails into UUID-bound staff_roles
insert into public.staff_roles (user_id, role, granted_by)
select u.id, 'staff', ise.added_by
from public.inventory_staff_emails ise
join auth.users u on lower(u.email) = lower(ise.email)
where u.email_confirmed_at is not null
on conflict (user_id) do nothing;

-- Secure UUID-first + verified-email owner check (cannot be spoofed via unverified signup or client storage)
create or replace function public.is_inventory_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles sr
    join auth.users u on u.id = sr.user_id
    where sr.user_id = (select auth.uid())
      and sr.role = 'owner'
      and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.is_inventory_owner() from public, anon;
grant execute on function public.is_inventory_owner() to authenticated;

-- Secure UUID-bound + verified-email staff check (falls back to inventory_staff_emails ONLY for confirmed auth.users matching auth.uid())
create or replace function public.is_inventory_staff()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.staff_roles sr
    join auth.users u on u.id = sr.user_id
    where sr.user_id = (select auth.uid())
      and sr.role in ('owner', 'staff')
      and u.email_confirmed_at is not null
  )
  or exists (
    select 1
    from public.inventory_staff_emails ise
    join auth.users u on lower(u.email) = lower(ise.email)
    where u.id = (select auth.uid())
      and u.email_confirmed_at is not null
  );
$$;

revoke all on function public.is_inventory_staff() from public, anon;
grant execute on function public.is_inventory_staff() to authenticated;

-- RLS policies for staff_roles (ordinary staff cannot view/modify other staff roles; owner manages all)
drop policy if exists "Owner or self can read staff roles" on public.staff_roles;
create policy "Owner or self can read staff roles"
  on public.staff_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_inventory_owner()));

-- Keep staff_roles automatically synced when owner adds/removes approved emails (for confirmed accounts)
create or replace function public.sync_staff_email_to_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if tg_op = 'INSERT' then
    select u.id into v_user_id
    from auth.users u
    where lower(u.email) = lower(new.email)
      and u.email_confirmed_at is not null
    limit 1;

    if v_user_id is not null then
      update public.inventory_staff_emails
      set user_id = v_user_id
      where email = new.email
        and user_id is distinct from v_user_id;

      insert into public.staff_roles (user_id, role, granted_by)
      values (v_user_id, 'staff', new.added_by)
      on conflict (user_id) do nothing;
    end if;
    return new;
  elsif tg_op = 'DELETE' then
    delete from public.staff_roles sr
    where sr.role = 'staff'
      and (
        (old.user_id is not null and sr.user_id = old.user_id)
        or exists (
          select 1 from auth.users u
          where u.id = sr.user_id
            and lower(u.email) = lower(old.email)
        )
      );
    return old;
  end if;
  return null;
end;
$$;

revoke all on function public.sync_staff_email_to_role() from public, anon, authenticated;

drop trigger if exists inventory_staff_emails_sync_roles on public.inventory_staff_emails;
create trigger inventory_staff_emails_sync_roles
  after insert or delete on public.inventory_staff_emails
  for each row execute function public.sync_staff_email_to_role();
