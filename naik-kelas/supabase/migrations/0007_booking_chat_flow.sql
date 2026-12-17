-- Booking availability and creation.

create or replace function public.get_demo_tutor_id(
  p_demo_index integer
)
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select tp.id
  from public.tutor_profiles tp
  where p_demo_index between 1 and 65
    and tp.id = pg_catalog.md5(
      pg_catalog.format(
        'beol-demo-tutor-profile-%s',
        p_demo_index
      )
    )::uuid
    and tp.verification_status = 'approved'
  limit 1;
$$;

revoke all on function public.get_demo_tutor_id(integer)
  from public;
grant execute on function public.get_demo_tutor_id(integer)
  to anon, authenticated;

insert into public.tutor_availability (
  tutor_id,
  day_of_week,
  start_time,
  end_time
)
select
  tp.id,
  days.day_of_week,
  '09:00'::time,
  '17:00'::time
from generate_series(1, 65) as demo(demo_index)
inner join public.tutor_profiles tp
  on tp.id = pg_catalog.md5(
    pg_catalog.format(
      'beol-demo-tutor-profile-%s',
      demo.demo_index
    )
  )::uuid
cross join generate_series(0, 6) as days(day_of_week)
where tp.verification_status = 'approved'
  and not exists (
    select 1
    from public.tutor_availability existing
    where existing.tutor_id = tp.id
      and existing.day_of_week = days.day_of_week
      and existing.start_time = '09:00'::time
      and existing.end_time = '17:00'::time
  );

create or replace function public.get_tutor_availability(
  p_tutor_id uuid,
  p_day_of_week smallint
)
returns table (
  start_time time,
  end_time time
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    availability.start_time,
    availability.end_time
  from public.tutor_availability availability
  inner join public.tutor_profiles tutor
    on tutor.id = availability.tutor_id
  where availability.tutor_id = p_tutor_id
    and availability.day_of_week = p_day_of_week
    and availability.is_active = true
    and tutor.verification_status = 'approved'
    and tutor.is_accepting_students = true
  order by availability.start_time;
$$;

revoke all on function public.get_tutor_availability(uuid, smallint)
  from public, anon;
grant execute on function public.get_tutor_availability(uuid, smallint)
  to authenticated;

create or replace function public.get_tutor_booked_slots(
  p_tutor_id uuid,
  p_day_start timestamptz,
  p_day_end timestamptz
)
returns table (
  scheduled_start_at timestamptz,
  scheduled_end_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select slots.scheduled_start_at, slots.scheduled_end_at
  from (
    select
      booking.scheduled_start_at,
      booking.scheduled_end_at
    from public.bookings booking
    inner join public.tutor_profiles tutor
      on tutor.id = booking.tutor_id
    where booking.tutor_id = p_tutor_id
      and booking.status not in (
        'completed',
        'cancelled',
        'rejected',
        'no_show',
        'refunded'
      )
      and booking.scheduled_start_at < p_day_end
      and booking.scheduled_end_at > p_day_start
      and tutor.verification_status = 'approved'
      and tutor.is_accepting_students = true

    union all

    select
      blocked.start_at,
      blocked.end_at
    from public.tutor_unavailability blocked
    inner join public.tutor_profiles tutor
      on tutor.id = blocked.tutor_id
    where blocked.tutor_id = p_tutor_id
      and blocked.start_at < p_day_end
      and blocked.end_at > p_day_start
      and tutor.verification_status = 'approved'
      and tutor.is_accepting_students = true
  ) as slots
  order by slots.scheduled_start_at;
$$;

revoke all on function public.get_tutor_booked_slots(
  uuid,
  timestamptz,
  timestamptz
) from public, anon;
grant execute on function public.get_tutor_booked_slots(
  uuid,
  timestamptz,
  timestamptz
) to authenticated;

create or replace function public.create_booking(
  p_tutor_id uuid,
  p_service_id uuid,
  p_scheduled_start_at timestamptz,
  p_scheduled_end_at timestamptz,
  p_method public.learning_method,
  p_location_name text default null,
  p_latitude double precision default null,
  p_longitude double precision default null,
  p_notes text default null,
  p_time_zone text default 'Asia/Jakarta'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_tutor_user_id uuid;
  v_service_price numeric(12, 2);
  v_service_duration integer;
  v_service_method public.learning_method;
  v_time_zone text := coalesce(
    nullif(pg_catalog.btrim(p_time_zone), ''),
    'Asia/Jakarta'
  );
  v_local_start timestamp;
  v_local_end timestamp;
  v_booking_id uuid;
begin
  if v_user_id is null then
    raise exception 'Kamu harus login terlebih dahulu.';
  end if;

  if p_scheduled_start_at is null
    or p_scheduled_end_at is null
    or p_scheduled_start_at <= now()
  then
    raise exception 'Pilih jadwal belajar yang masih akan datang.';
  end if;

  if p_notes is not null and pg_catalog.length(p_notes) > 2000 then
    raise exception 'Catatan booking maksimal 2000 karakter.';
  end if;

  if (p_latitude is null) <> (p_longitude is null)
    or p_latitude is not null and p_latitude not between -90 and 90
    or p_longitude is not null and p_longitude not between -180 and 180
  then
    raise exception 'Koordinat lokasi tidak valid.';
  end if;

  if not exists (
    select 1
    from pg_catalog.pg_timezone_names time_zone
    where time_zone.name = v_time_zone
  ) then
    raise exception 'Zona waktu tidak valid.';
  end if;

  select tutor.user_id
  into v_tutor_user_id
  from public.tutor_profiles tutor
  where tutor.id = p_tutor_id
    and tutor.verification_status = 'approved'
    and tutor.is_accepting_students = true
  for update;

  if not found then
    raise exception 'Tutor tidak ditemukan atau sedang tidak menerima siswa.';
  end if;

  if v_tutor_user_id = v_user_id then
    raise exception 'Kamu tidak dapat melakukan booking dengan akunmu sendiri.';
  end if;

  select
    service.price,
    service.duration_minutes,
    service.method
  into
    v_service_price,
    v_service_duration,
    v_service_method
  from public.tutor_services service
  where service.id = p_service_id
    and service.tutor_id = p_tutor_id
    and service.is_active = true
  for share;

  if not found then
    raise exception 'Paket belajar tidak ditemukan atau sudah tidak aktif.';
  end if;

  if not (select private.can_create_booking(p_tutor_id, p_service_id)) then
    raise exception 'Paket belajar ini tidak dapat dipesan.';
  end if;

  if p_scheduled_end_at <>
    p_scheduled_start_at + pg_catalog.make_interval(
      mins => v_service_duration
    )
  then
    raise exception 'Durasi jadwal tidak sesuai dengan paket belajar.';
  end if;

  if v_service_method = 'hybrid' then
    if p_method not in ('online', 'offline') then
      raise exception 'Pilih metode online atau luring untuk paket hybrid.';
    end if;
  elsif p_method <> v_service_method then
    raise exception 'Metode belajar tidak sesuai dengan paket.';
  end if;

  if p_method = 'offline'
    and nullif(pg_catalog.btrim(p_location_name), '') is null
  then
    raise exception 'Masukkan lokasi pertemuan untuk sesi luring.';
  end if;

  v_local_start := p_scheduled_start_at at time zone v_time_zone;
  v_local_end := p_scheduled_end_at at time zone v_time_zone;

  if v_local_start::date <> v_local_end::date
    or not exists (
      select 1
      from public.tutor_availability availability
      where availability.tutor_id = p_tutor_id
        and availability.is_active = true
        and availability.day_of_week =
          extract(dow from v_local_start)::smallint
        and v_local_start::time >= availability.start_time
        and v_local_end::time <= availability.end_time
    )
  then
    raise exception 'Jadwal ini berada di luar jam ketersediaan tutor.';
  end if;

  if exists (
    select 1
    from public.tutor_unavailability blocked
    where blocked.tutor_id = p_tutor_id
      and blocked.start_at < p_scheduled_end_at
      and blocked.end_at > p_scheduled_start_at
  ) or exists (
    select 1
    from public.bookings booking
    where booking.tutor_id = p_tutor_id
      and booking.status not in (
        'completed',
        'cancelled',
        'rejected',
        'no_show',
        'refunded'
      )
      and booking.scheduled_start_at < p_scheduled_end_at
      and booking.scheduled_end_at > p_scheduled_start_at
  ) then
    raise exception 'Jadwal ini baru saja dipesan atau tidak tersedia.';
  end if;

  insert into public.bookings (
    user_id,
    tutor_id,
    service_id,
    scheduled_start_at,
    scheduled_end_at,
    method,
    location_name,
    latitude,
    longitude,
    notes,
    status,
    subtotal,
    platform_fee,
    discount,
    total_amount,
    tutor_earning,
    requested_at
  )
  values (
    v_user_id,
    p_tutor_id,
    p_service_id,
    p_scheduled_start_at,
    p_scheduled_end_at,
    p_method,
    case
      when p_method = 'offline'
        then pg_catalog.btrim(p_location_name)
      else null
    end,
    p_latitude,
    p_longitude,
    nullif(pg_catalog.btrim(p_notes), ''),
    'requested',
    v_service_price,
    0,
    0,
    v_service_price,
    v_service_price,
    now()
  )
  returning id into v_booking_id;

  return v_booking_id;
end;
$$;

revoke all on function public.create_booking(
  uuid,
  uuid,
  timestamptz,
  timestamptz,
  public.learning_method,
  text,
  double precision,
  double precision,
  text,
  text
) from public, anon;
grant execute on function public.create_booking(
  uuid,
  uuid,
  timestamptz,
  timestamptz,
  public.learning_method,
  text,
  double precision,
  double precision,
  text,
  text
) to authenticated;

revoke insert on public.bookings from authenticated;

-- Only accepted/active booking members may access a conversation or its
-- messages. New conversations are created after tutor acceptance.
create or replace function private.is_conversation_member(
  p_conversation_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select private.is_admin())
    or exists (
      select 1
      from public.conversation_participants participant
      inner join public.conversations conversation
        on conversation.id = participant.conversation_id
      inner join public.bookings booking
        on booking.id = conversation.booking_id
      where participant.conversation_id = p_conversation_id
        and participant.user_id = (select auth.uid())
        and booking.status in (
          'confirmed',
          'paid',
          'scheduled',
          'ongoing',
          'rescheduled'
        )
    );
$$;

revoke all on function private.is_conversation_member(uuid)
  from public, anon;
grant execute on function private.is_conversation_member(uuid)
  to authenticated;

drop policy if exists "Booking members can create conversations"
  on public.conversations;
create policy "Booking members can create conversations"
on public.conversations
for insert
to authenticated
with check (
  booking_id is not null
  and exists (
    select 1
    from public.bookings booking
    where booking.id = conversations.booking_id
      and booking.status in (
        'confirmed',
        'paid',
        'scheduled',
        'ongoing',
        'rescheduled'
      )
      and (select private.is_booking_member(booking.id))
  )
);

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
    profile.id,
    profile.full_name,
    profile.avatar_url,
    profile.university,
    profile.study_program
  from public.profiles profile
  where profile.id <> (select auth.uid())
    and exists (
      select 1
      from public.conversation_participants participant
      where participant.conversation_id = p_conversation_id
        and participant.user_id = profile.id
    )
    and (select private.is_conversation_member(p_conversation_id))
  order by profile.full_name
  limit 1;
$$;
