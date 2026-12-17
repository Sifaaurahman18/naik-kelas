-- Chat state used by the application.
alter table public.conversations
  add column if not exists updated_at timestamptz not null default now();

alter table public.conversation_participants
  add column if not exists last_read_at timestamptz;

alter table public.notifications
  add column if not exists related_conversation_id uuid
    references public.conversations(id) on delete set null;

create index if not exists notifications_conversation_id_idx
  on public.notifications(related_conversation_id);

create or replace function public.mark_chat_conversation_read(
  p_conversation_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversation_participants
  set last_read_at = now()
  where conversation_id = p_conversation_id
    and user_id = (select auth.uid());

  if not found then
    raise exception 'Conversation tidak ditemukan atau akses ditolak.';
  end if;
end;
$$;

revoke all on function public.mark_chat_conversation_read(uuid)
  from public, anon;
grant execute on function public.mark_chat_conversation_read(uuid)
  to authenticated;

create or replace function public.mark_notification_read(
  p_notification_id uuid
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.notifications
  set is_read = true
  where id = p_notification_id
    and user_id = (select auth.uid());

  if not found then
    raise exception 'Notifikasi tidak ditemukan atau akses ditolak.';
  end if;
end;
$$;

revoke all on function public.mark_notification_read(uuid)
  from public, anon;
grant execute on function public.mark_notification_read(uuid)
  to authenticated;

create or replace function public.get_conversation_peer_profile(
  p_conversation_id uuid
)
returns table (
  id uuid,
  full_name text,
  avatar_url text,
  university text,
  study_program text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    p.id,
    p.full_name,
    p.avatar_url,
    p.university,
    p.study_program
  from public.profiles p
  where p.id <> (select auth.uid())
    and exists (
      select 1
      from public.conversation_participants cp
      where cp.conversation_id = p_conversation_id
        and cp.user_id = p.id
    )
    and exists (
      select 1
      from public.conversation_participants own
      where own.conversation_id = p_conversation_id
        and own.user_id = (select auth.uid())
    )
  order by p.full_name
  limit 1;
$$;

revoke all on function public.get_conversation_peer_profile(uuid)
  from public, anon;
grant execute on function public.get_conversation_peer_profile(uuid)
  to authenticated;

create or replace function private.touch_conversation_updated_at()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.conversations
  set updated_at = new.created_at
  where id = new.conversation_id;

  return new;
end;
$$;

revoke all on function private.touch_conversation_updated_at()
  from public, anon, authenticated;

drop trigger if exists touch_conversation_updated_at
  on public.messages;

create trigger touch_conversation_updated_at
  after insert on public.messages
  for each row
  execute function private.touch_conversation_updated_at();

create or replace function private.notify_conversation_message()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.notifications (
    user_id,
    type,
    title,
    message,
    related_booking_id,
    related_conversation_id
  )
  select
    cp.user_id,
    'message',
    'Pesan baru',
    left(new.content, 160),
    c.booking_id,
    c.id
  from public.conversation_participants cp
  inner join public.conversations c
    on c.id = cp.conversation_id
  where cp.conversation_id = new.conversation_id
    and cp.user_id <> new.sender_id;

  return new;
end;
$$;

revoke all on function private.notify_conversation_message()
  from public, anon, authenticated;

drop trigger if exists notify_conversation_message
  on public.messages;

create trigger notify_conversation_message
  after insert on public.messages
  for each row
  execute function private.notify_conversation_message();

create or replace function public.respond_to_booking(
  p_booking_id uuid,
  p_action text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_learner_id uuid;
  v_tutor_user_id uuid;
  v_status public.booking_status;
  v_conversation_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'Kamu harus login terlebih dahulu.';
  end if;

  if p_action is null or p_action not in ('accept', 'reject') then
    raise exception 'Tindakan booking tidak valid.';
  end if;

  select b.user_id, tp.user_id, b.status
  into v_learner_id, v_tutor_user_id, v_status
  from public.bookings b
  inner join public.tutor_profiles tp on tp.id = b.tutor_id
  where b.id = p_booking_id
  for update of b;

  if not found then
    raise exception 'Booking tidak ditemukan.';
  end if;

  if v_tutor_user_id <> (select auth.uid()) then
    raise exception 'Kamu tidak berwenang mengubah booking ini.';
  end if;

  if v_status not in ('requested', 'pending') then
    raise exception 'Booking ini sudah tidak menunggu respons.';
  end if;

  update public.bookings
  set
    status = case
      when p_action = 'accept' then 'confirmed'::public.booking_status
      else 'rejected'::public.booking_status
    end,
    confirmed_at = case
      when p_action = 'accept' then now()
      else confirmed_at
    end
  where id = p_booking_id;

  if p_action = 'accept' then
    select c.id
    into v_conversation_id
    from public.conversations c
    where c.booking_id = p_booking_id
    order by c.created_at
    limit 1;

    if v_conversation_id is null then
      insert into public.conversations (booking_id)
      values (p_booking_id)
      returning id into v_conversation_id;
    end if;

    insert into public.conversation_participants (
      conversation_id,
      user_id
    )
    values
      (v_conversation_id, v_learner_id),
      (v_conversation_id, v_tutor_user_id)
    on conflict (conversation_id, user_id) do nothing;

    insert into public.conversation_participants (
      conversation_id,
      user_id
    )
    select v_conversation_id, bp.user_id
    from public.booking_participants bp
    where bp.booking_id = p_booking_id
    on conflict (conversation_id, user_id) do nothing;
  end if;
end;
$$;

revoke all on function public.respond_to_booking(uuid, text)
  from public, anon;
grant execute on function public.respond_to_booking(uuid, text)
  to authenticated;

-- Existing accepted bookings should also have a conversation.
insert into public.conversations (booking_id)
select b.id
from public.bookings b
where b.status in (
  'confirmed',
  'paid',
  'scheduled',
  'ongoing',
  'completed',
  'rescheduled',
  'disputed'
)
  and not exists (
    select 1
    from public.conversations c
    where c.booking_id = b.id
  );

insert into public.conversation_participants (conversation_id, user_id)
select c.id, members.user_id
from public.conversations c
inner join public.bookings b on b.id = c.booking_id
inner join public.tutor_profiles tp on tp.id = b.tutor_id
cross join lateral (
  select b.user_id
  union
  select tp.user_id
  union
  select bp.user_id
  from public.booking_participants bp
  where bp.booking_id = b.id
) as members
where b.status in (
  'confirmed',
  'paid',
  'scheduled',
  'ongoing',
  'completed',
  'rescheduled',
  'disputed'
)
on conflict (conversation_id, user_id) do nothing;

do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'messages'
  ) then
    execute 'alter publication supabase_realtime add table public.messages';
  end if;
end;
$$;
