-- Forward-only migration: Community Anti-Spam, User Blocking, Friend-Only DMs & Storage Hardening
-- 1) User blocking system (blocks DMs, friend requests, and new conversations in either direction)
-- 2) Only accepted friends can start private conversations
-- 3) 24-hour cooldown after declined friend requests + server-side rate limits on all actions
-- 4) Stricter avatar bucket (2 MB cap, upload rate limit) + separate private staff_documents bucket

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id, blocker_id);

alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from public, anon, authenticated;
grant select on public.user_blocks to authenticated;

drop policy if exists "Users read own blocks" on public.user_blocks;
create policy "Users read own blocks"
  on public.user_blocks for select to authenticated
  using (blocker_id = (select auth.uid()));

create or replace function public.is_blocked_between(_a uuid, _b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.user_blocks ub
    where (ub.blocker_id = _a and ub.blocked_id = _b)
       or (ub.blocker_id = _b and ub.blocked_id = _a)
  );
$$;

revoke all on function public.is_blocked_between(uuid, uuid) from public, anon, authenticated;

create or replace function public.block_user(target_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  low_id uuid;
  high_id uuid;
begin
  if v_uid is null then
    raise exception 'Sign in is required';
  end if;
  if target_user is null or target_user = v_uid then
    raise exception 'Choose another member to block';
  end if;

  insert into public.user_blocks (blocker_id, blocked_id)
  values (v_uid, target_user)
  on conflict (blocker_id, blocked_id) do nothing;

  low_id := least(v_uid, target_user);
  high_id := greatest(v_uid, target_user);
  delete from public.friendships
  where user_low = low_id and user_high = high_id;
end;
$$;

create or replace function public.unblock_user(target_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'Sign in is required';
  end if;
  delete from public.user_blocks
  where blocker_id = v_uid and blocked_id = target_user;
end;
$$;

revoke all on function public.block_user(uuid) from public, anon;
grant execute on function public.block_user(uuid) to authenticated;
revoke all on function public.unblock_user(uuid) from public, anon;
grant execute on function public.unblock_user(uuid) to authenticated;

-- Indexes for fast server-side rate-limit enforcement
create index if not exists posts_author_created_idx on public.posts (author_id, created_at desc);
create index if not exists comments_author_created_idx on public.comments (author_id, created_at desc);
create index if not exists messages_sender_created_idx on public.messages (sender_id, created_at desc);
create index if not exists friendships_requester_updated_idx on public.friendships (requester_id, updated_at desc);

-- Enforce friend-only private conversations & block checks
create or replace function public.start_conversation(target_user uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  conversation_id uuid;
  low_id uuid;
  high_id uuid;
begin
  if current_user_id is null then
    raise exception 'Sign in is required';
  end if;
  if target_user is null or target_user = current_user_id then
    raise exception 'Choose another member to message';
  end if;
  if not exists (select 1 from public.profiles p where p.id = target_user) then
    raise exception 'Member not found';
  end if;
  if public.is_blocked_between(current_user_id, target_user) then
    raise exception 'Messaging is unavailable with this member';
  end if;

  -- Require accepted friendship before initiating private DMs
  low_id := least(current_user_id, target_user);
  high_id := greatest(current_user_id, target_user);
  if not exists (
    select 1
    from public.friendships f
    where f.user_low = low_id
      and f.user_high = high_id
      and f.status = 'accepted'
  ) then
    raise exception 'You must be accepted friends before starting a private conversation';
  end if;

  select cm.conversation_id
  into conversation_id
  from public.conversation_members cm
  where cm.user_id in (current_user_id, target_user)
  group by cm.conversation_id
  having count(*) = 2
    and count(*) filter (where cm.user_id = current_user_id) = 1
    and count(*) filter (where cm.user_id = target_user) = 1
  limit 1;

  if conversation_id is null then
    insert into public.conversations default values
    returning id into conversation_id;

    insert into public.conversation_members (conversation_id, user_id)
    values (conversation_id, current_user_id), (conversation_id, target_user);
  end if;

  return conversation_id;
end;
$$;

revoke all on function public.start_conversation(uuid) from public, anon;
grant execute on function public.start_conversation(uuid) to authenticated;

-- Harden request_friend with block check, 24h declined cooldown, and hourly rate limit
create or replace function public.request_friend(target_user uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_user_id uuid := auth.uid();
  low_id uuid;
  high_id uuid;
  relationship public.friendships%rowtype;
  v_recent_requests integer;
  v_max_requests integer;
  v_cooldown_hours integer;
begin
  if current_user_id is null then
    raise exception 'Sign in is required';
  end if;
  if target_user is null or target_user = current_user_id then
    raise exception 'Choose another member';
  end if;
  if not exists (select 1 from public.profiles p where p.id = target_user) then
    raise exception 'Member not found';
  end if;
  if public.is_blocked_between(current_user_id, target_user) then
    raise exception 'Cannot send a friend request to this member';
  end if;

  v_max_requests := public.get_security_limit('max_friend_requests_per_hour', 15);
  select count(*) into v_recent_requests
  from public.friendships f
  where f.requester_id = current_user_id
    and f.updated_at >= now() - interval '1 hour';

  if v_recent_requests >= v_max_requests then
    raise exception 'Too many friend requests sent recently. Please wait and try again.';
  end if;

  low_id := least(current_user_id, target_user);
  high_id := greatest(current_user_id, target_user);

  -- Serialize concurrent friend requests between the same pair to prevent duplicate-key races
  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended('friend:' || low_id::text || ':' || high_id::text, 0)
  );

  select * into relationship
  from public.friendships f
  where f.user_low = low_id and f.user_high = high_id
  for update;

  if not found then
    insert into public.friendships (user_low, user_high, requester_id, status)
    values (low_id, high_id, current_user_id, 'pending');
    return 'pending';
  end if;

  if relationship.status = 'declined' then
    v_cooldown_hours := public.get_security_limit('declined_friend_cooldown_hours', 24);
    if relationship.updated_at > now() - make_interval(hours => v_cooldown_hours) then
      raise exception 'Please wait % hours before sending another friend request to this member', v_cooldown_hours;
    end if;
    update public.friendships
    set requester_id = current_user_id, status = 'pending', updated_at = now()
    where user_low = low_id and user_high = high_id;
    return 'pending';
  end if;

  if relationship.status = 'accepted' then
    return 'accepted';
  end if;
  if relationship.requester_id = current_user_id then
    return 'pending';
  end if;
  return 'incoming';
end;
$$;

revoke all on function public.request_friend(uuid) from public, anon;
grant execute on function public.request_friend(uuid) to authenticated;

-- Server-side rate-limit trigger for posts
create or replace function public.enforce_post_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := public.get_security_limit('max_posts_per_hour', 10);
  v_count integer;
begin
  select count(*) into v_count
  from public.posts p
  where p.author_id = new.author_id
    and p.created_at >= now() - interval '1 hour';
  if v_count >= v_limit then
    raise exception 'Posting limit reached (% per hour). Please wait a little while.', v_limit;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_post_rate_limit() from public, anon, authenticated;
drop trigger if exists posts_rate_limit_trigger on public.posts;
create trigger posts_rate_limit_trigger
  before insert on public.posts
  for each row execute function public.enforce_post_rate_limit();

-- Server-side rate-limit trigger for comments
create or replace function public.enforce_comment_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := public.get_security_limit('max_comments_per_hour', 30);
  v_count integer;
begin
  select count(*) into v_count
  from public.comments c
  where c.author_id = new.author_id
    and c.created_at >= now() - interval '1 hour';
  if v_count >= v_limit then
    raise exception 'Comment limit reached (% per hour). Please wait a little while.', v_limit;
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_comment_rate_limit() from public, anon, authenticated;
drop trigger if exists comments_rate_limit_trigger on public.comments;
create trigger comments_rate_limit_trigger
  before insert on public.comments
  for each row execute function public.enforce_comment_rate_limit();

-- Server-side rate-limit + block check trigger for direct messages
create or replace function public.enforce_message_security()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_limit integer := public.get_security_limit('max_messages_per_10min', 60);
  v_count integer;
  v_other uuid;
begin
  select cm.user_id into v_other
  from public.conversation_members cm
  where cm.conversation_id = new.conversation_id
    and cm.user_id <> new.sender_id
  limit 1;

  if v_other is not null and public.is_blocked_between(new.sender_id, v_other) then
    raise exception 'You cannot send messages in this conversation';
  end if;

  select count(*) into v_count
  from public.messages m
  where m.sender_id = new.sender_id
    and m.created_at >= now() - interval '10 minutes';

  if v_count >= v_limit then
    raise exception 'Messaging rate limit reached. Please slow down.';
  end if;
  return new;
end;
$$;

revoke all on function public.enforce_message_security() from public, anon, authenticated;
drop trigger if exists messages_security_trigger on public.messages;
create trigger messages_security_trigger
  before insert on public.messages
  for each row execute function public.enforce_message_security();

-- Harden avatars storage bucket: 2 MB max size, strict image MIME types, private staff_documents bucket
update storage.buckets
set file_size_limit = 2097152,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp']
where id = 'avatars';

-- SECURITY DEFINER helper so authenticated users can pass the storage.objects RLS upload rate-limit
-- check without needing direct EXECUTE on public.get_security_limit
create or replace function public.can_upload_avatar()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    select count(*)
    from storage.objects existing
    where existing.bucket_id = 'avatars'
      and (storage.foldername(existing.name))[1] = (select auth.uid())::text
      and existing.created_at >= now() - interval '1 hour'
  ) < public.get_security_limit('max_avatar_uploads_per_hour', 10);
$$;

revoke all on function public.can_upload_avatar() from public, anon;
grant execute on function public.can_upload_avatar() to authenticated;

-- Enforce strict filename/extension & upload rate-limit policy on avatars bucket
drop policy if exists "Members can upload own profile photos" on storage.objects;
create policy "Members can upload own profile photos"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and name ~ ('^' || (select auth.uid())::text || '/[a-f0-9-]{36}\.(jpeg|jpg|png|webp)$')
    and (select public.can_upload_avatar())
  );

-- Separate private storage bucket for sensitive staff/business documents (never mixed with avatars)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('staff_documents', 'staff_documents', false, 10485760, array['application/pdf', 'image/jpeg', 'image/png'])
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Staff can manage staff documents" on storage.objects;
create policy "Staff can manage staff documents"
  on storage.objects for all to authenticated
  using (bucket_id = 'staff_documents' and (select public.is_inventory_staff()))
  with check (bucket_id = 'staff_documents' and (select public.is_inventory_staff()));
