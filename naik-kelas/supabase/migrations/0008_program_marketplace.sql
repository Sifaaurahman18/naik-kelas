-- Programs are published by organizer profiles, independently from tutor services.

create table public.program_providers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique
    references public.profiles(id) on delete cascade,
  display_name text not null,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint program_provider_name_check
    check (length(btrim(display_name)) between 2 and 120)
);

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  provider_id uuid not null
    references public.program_providers(id) on delete restrict,
  title text not null,
  category text not null
    check (category in ('workshop', 'training', 'career_development')),
  format text not null
    check (format in ('single_event', 'multi_session')),
  summary text not null,
  description text not null,
  delivery_mode text not null
    check (delivery_mode in ('online', 'offline', 'hybrid')),
  location_name text,
  price numeric(12, 2) not null default 0
    check (price >= 0),
  capacity integer not null
    check (capacity > 0),
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint program_title_check
    check (length(btrim(title)) between 3 and 160),
  constraint program_summary_check
    check (length(btrim(summary)) between 3 and 500),
  constraint program_description_check
    check (length(btrim(description)) between 3 and 12000),
  constraint program_location_check
    check (
      delivery_mode = 'online'
      or nullif(btrim(location_name), '') is not null
    )
);

create table public.program_sessions (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null
    references public.programs(id) on delete cascade,
  session_number integer not null
    check (session_number > 0),
  title text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint program_session_time_check
    check (ends_at > starts_at),
  unique (program_id, session_number)
);

create table public.program_enrollments (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null
    references public.programs(id) on delete restrict,
  learner_id uuid not null
    references public.profiles(id) on delete cascade,
  status text not null
    check (status in ('pending_payment', 'enrolled', 'cancelled', 'completed')),
  payment_status text not null
    check (payment_status in ('not_required', 'pending', 'paid', 'cancelled')),
  amount numeric(12, 2) not null
    check (amount >= 0),
  payment_due_at timestamptz,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (program_id, learner_id)
);

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_full_name text;
  v_avatar_url text;
begin
  v_full_name :=
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    );

  v_avatar_url := new.raw_user_meta_data ->> 'avatar_url';

  insert into public.profiles (
    id,
    full_name,
    avatar_url
  )
  values (
    new.id,
    v_full_name,
    v_avatar_url
  );

  if new.raw_user_meta_data ->> 'role' = 'learning_provider' then
    insert into public.program_providers (user_id, display_name)
    values (
      new.id,
      left(coalesce(nullif(btrim(v_full_name), ''), 'Penyedia Baru'), 120)
    );
  end if;

  return new;
end;
$$;

revoke all on function private.handle_new_user()
  from public, anon, authenticated;

create index programs_provider_id_idx
  on public.programs(provider_id);

create index programs_published_category_idx
  on public.programs(is_published, category);

create index program_sessions_program_start_idx
  on public.program_sessions(program_id, starts_at);

create index program_enrollments_learner_idx
  on public.program_enrollments(learner_id, created_at desc);

create index program_enrollments_program_status_idx
  on public.program_enrollments(program_id, status);

create trigger set_program_providers_updated_at
  before update on public.program_providers
  for each row execute function public.set_updated_at();

create trigger set_programs_updated_at
  before update on public.programs
  for each row execute function public.set_updated_at();

create trigger set_program_enrollments_updated_at
  before update on public.program_enrollments
  for each row execute function public.set_updated_at();

create or replace function private.is_program_enrollment_owner(
  p_program_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.program_enrollments enrollment
    where enrollment.program_id = p_program_id
      and enrollment.learner_id = (select auth.uid())
  );
$$;

revoke all on function private.is_program_enrollment_owner(uuid)
  from public, anon;
grant usage on schema private to anon;
grant execute on function private.is_program_enrollment_owner(uuid)
  to anon, authenticated;

alter table public.program_providers enable row level security;
alter table public.programs enable row level security;
alter table public.program_sessions enable row level security;
alter table public.program_enrollments enable row level security;

revoke all on table public.program_providers
  from anon, authenticated;
revoke all on table public.programs
  from anon, authenticated;
revoke all on table public.program_sessions
  from anon, authenticated;
revoke all on table public.program_enrollments
  from anon, authenticated;

grant select on table public.program_providers
  to anon, authenticated;
grant insert, update on table public.program_providers
  to authenticated;
grant select on table public.programs, public.program_sessions
  to anon, authenticated;
grant select on table public.program_enrollments
  to authenticated;

create policy "Program provider profiles are public"
  on public.program_providers
  for select
  to anon, authenticated
  using (true);

create policy "Users create their own program provider profile"
  on public.program_providers
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create policy "Users update their own program provider profile"
  on public.program_providers
  for update
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Published programs are public"
  on public.programs
  for select
  to anon, authenticated
  using (
    is_published
    or exists (
      select 1
      from public.program_providers provider
      where provider.id = provider_id
        and provider.user_id = (select auth.uid())
    )
    or (select private.is_program_enrollment_owner(id))
  );

create policy "Program sessions follow program visibility"
  on public.program_sessions
  for select
  to anon, authenticated
  using (
    exists (
      select 1
      from public.programs program
      where program.id = program_id
        and (
          program.is_published
          or exists (
            select 1
            from public.program_providers provider
            where provider.id = program.provider_id
              and provider.user_id = (select auth.uid())
          )
          or (select private.is_program_enrollment_owner(program.id))
        )
    )
  );

create policy "Learners and program providers view enrollments"
  on public.program_enrollments
  for select
  to authenticated
  using (
    learner_id = (select auth.uid())
    or exists (
      select 1
      from public.programs program
      inner join public.program_providers provider
        on provider.id = program.provider_id
      where program.id = program_id
        and provider.user_id = (select auth.uid())
    )
  );

create or replace function public.create_or_update_program(
  p_program_id uuid,
  p_title text,
  p_category text,
  p_format text,
  p_summary text,
  p_description text,
  p_delivery_mode text,
  p_location_name text,
  p_price numeric,
  p_capacity integer,
  p_sessions jsonb
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider_id uuid;
  v_program_id uuid;
  v_session jsonb;
  v_session_number integer := 0;
  v_start_at timestamptz;
  v_end_at timestamptz;
  v_previous_end timestamptz;
  v_session_count integer;
begin
  if (select auth.uid()) is null then
    raise exception 'Login diperlukan untuk menerbitkan program.';
  end if;

  select provider.id
    into v_provider_id
  from public.program_providers provider
  where provider.user_id = (select auth.uid());

  if v_provider_id is null then
    raise exception 'Buat profil penyelenggara sebelum menerbitkan program.';
  end if;

  if length(btrim(coalesce(p_title, ''))) not between 3 and 160 then
    raise exception 'Judul program harus berisi 3 sampai 160 karakter.';
  end if;

  if p_category is null
    or p_category not in ('workshop', 'training', 'career_development') then
    raise exception 'Kategori program tidak valid.';
  end if;

  if p_format is null
    or p_format not in ('single_event', 'multi_session') then
    raise exception 'Format program tidak valid.';
  end if;

  if p_delivery_mode is null
    or p_delivery_mode not in ('online', 'offline', 'hybrid') then
    raise exception 'Metode penyelenggaraan tidak valid.';
  end if;

  if p_delivery_mode <> 'online'
    and nullif(btrim(coalesce(p_location_name, '')), '') is null then
    raise exception 'Lokasi wajib diisi untuk program luring atau hybrid.';
  end if;

  if p_price is null or p_price < 0 then
    raise exception 'Harga program tidak valid.';
  end if;

  if p_capacity is null or p_capacity < 1 then
    raise exception 'Kapasitas program minimal satu peserta.';
  end if;

  if p_sessions is null or jsonb_typeof(p_sessions) <> 'array' then
    raise exception 'Jadwal program tidak valid.';
  end if;

  v_session_count := jsonb_array_length(p_sessions);

  if p_format = 'single_event' and v_session_count <> 1 then
    raise exception 'Acara satu kali harus memiliki tepat satu jadwal.';
  end if;

  if p_format = 'multi_session' and v_session_count < 2 then
    raise exception 'Program beberapa sesi harus memiliki minimal dua jadwal.';
  end if;

  if v_session_count > 100 then
    raise exception 'Program tidak boleh memiliki lebih dari 100 sesi.';
  end if;

  if length(btrim(coalesce(p_summary, ''))) not between 3 and 500 then
    raise exception 'Ringkasan harus berisi 3 sampai 500 karakter.';
  end if;

  if length(btrim(coalesce(p_description, ''))) not between 3 and 12000 then
    raise exception 'Deskripsi harus berisi 3 sampai 12000 karakter.';
  end if;

  for v_session in
    select item.value
    from jsonb_array_elements(p_sessions) with ordinality as item(value, ordinal)
    order by item.ordinal
  loop
    v_session_number := v_session_number + 1;
    v_start_at := (v_session ->> 'starts_at')::timestamptz;
    v_end_at := (v_session ->> 'ends_at')::timestamptz;

    if v_start_at <= now() then
      raise exception 'Semua jadwal program harus berada di masa depan.';
    end if;

    if v_end_at <= v_start_at then
      raise exception 'Waktu selesai harus setelah waktu mulai.';
    end if;

    if v_previous_end is not null and v_start_at < v_previous_end then
      raise exception 'Jadwal sesi harus berurutan dan tidak tumpang tindih.';
    end if;

    v_previous_end := v_end_at;
  end loop;

  if p_program_id is null then
    insert into public.programs (
      provider_id,
      title,
      category,
      format,
      summary,
      description,
      delivery_mode,
      location_name,
      price,
      capacity,
      is_published
    )
    values (
      v_provider_id,
      btrim(p_title),
      p_category,
      p_format,
      btrim(p_summary),
      btrim(p_description),
      p_delivery_mode,
      nullif(btrim(coalesce(p_location_name, '')), ''),
      p_price,
      p_capacity,
      true
    )
    returning id into v_program_id;
  else
    if not exists (
      select 1
      from public.programs program
      where program.id = p_program_id
        and program.provider_id = v_provider_id
    ) then
      raise exception 'Program tidak ditemukan atau bukan milik akun ini.';
    end if;

    perform 1
    from public.programs program
    where program.id = p_program_id
    for update;

    if exists (
      select 1
      from public.program_enrollments enrollment
      where enrollment.program_id = p_program_id
        and (
          enrollment.status = 'enrolled'
          or (
            enrollment.status = 'pending_payment'
            and enrollment.payment_due_at > now()
          )
        )
    ) then
      raise exception 'Program dengan pendaftar aktif tidak dapat diubah.';
    end if;

    update public.programs
    set
      title = btrim(p_title),
      category = p_category,
      format = p_format,
      summary = btrim(p_summary),
      description = btrim(p_description),
      delivery_mode = p_delivery_mode,
      location_name = nullif(btrim(coalesce(p_location_name, '')), ''),
      price = p_price,
      capacity = p_capacity,
      is_published = true
    where id = p_program_id
    returning id into v_program_id;

    delete from public.program_sessions
    where program_id = v_program_id;
  end if;

  v_session_number := 0;

  for v_session in
    select item.value
    from jsonb_array_elements(p_sessions) with ordinality as item(value, ordinal)
    order by item.ordinal
  loop
    v_session_number := v_session_number + 1;

    insert into public.program_sessions (
      program_id,
      session_number,
      title,
      starts_at,
      ends_at
    )
    values (
      v_program_id,
      v_session_number,
      nullif(btrim(coalesce(v_session ->> 'title', '')), ''),
      (v_session ->> 'starts_at')::timestamptz,
      (v_session ->> 'ends_at')::timestamptz
    );
  end loop;

  return v_program_id;
end;
$$;

create or replace function public.set_program_publication(
  p_program_id uuid,
  p_is_published boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_provider_id uuid;
begin
  select provider.id
    into v_provider_id
  from public.program_providers provider
  where provider.user_id = (select auth.uid());

  if v_provider_id is null then
    raise exception 'Profil penyelenggara tidak ditemukan.';
  end if;

  if p_is_published and not exists (
    select 1
    from public.programs program
    inner join public.program_sessions session
      on session.program_id = program.id
    where program.id = p_program_id
      and program.provider_id = v_provider_id
      and session.starts_at > now()
  ) then
    raise exception 'Program harus memiliki jadwal mendatang sebelum diterbitkan.';
  end if;

  update public.programs
  set is_published = p_is_published
  where id = p_program_id
    and provider_id = v_provider_id;

  if not found then
    raise exception 'Program tidak ditemukan atau bukan milik akun ini.';
  end if;
end;
$$;

create or replace function public.enroll_in_program(
  p_program_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_program public.programs%rowtype;
  v_enrollment public.program_enrollments%rowtype;
  v_enrollment_id uuid;
  v_next_session timestamptz;
  v_seats_taken integer;
  v_status text;
  v_payment_status text;
begin
  if (select auth.uid()) is null then
    raise exception 'Login diperlukan untuk mendaftar program.';
  end if;

  select program.*
    into v_program
  from public.programs program
  where program.id = p_program_id
    and program.is_published
  for update;

  if not found then
    raise exception 'Program tidak ditemukan atau pendaftarannya ditutup.';
  end if;

  if exists (
    select 1
    from public.program_providers provider
    where provider.id = v_program.provider_id
      and provider.user_id = (select auth.uid())
  ) then
    raise exception 'Penyelenggara tidak dapat mendaftar ke programnya sendiri.';
  end if;

  select min(session.starts_at)
    into v_next_session
  from public.program_sessions session
  where session.program_id = v_program.id
    and session.starts_at > now();

  if v_next_session is null then
    raise exception 'Jadwal program sudah lewat.';
  end if;

  select count(*)
    into v_seats_taken
  from public.program_enrollments enrollment
  where enrollment.program_id = v_program.id
    and (
      enrollment.status = 'enrolled'
      or (
        enrollment.status = 'pending_payment'
        and enrollment.payment_due_at > now()
      )
    );

  select enrollment.*
    into v_enrollment
  from public.program_enrollments enrollment
  where enrollment.program_id = v_program.id
    and enrollment.learner_id = (select auth.uid())
  for update;

  if found and v_enrollment.status = 'enrolled' then
    return v_enrollment.id;
  end if;

  if found and v_enrollment.status = 'completed' then
    raise exception 'Program ini sudah pernah diselesaikan.';
  end if;

  if found
    and v_enrollment.status = 'pending_payment'
    and v_enrollment.payment_due_at > now() then
    return v_enrollment.id;
  end if;

  if v_seats_taken >= v_program.capacity then
    raise exception 'Kuota program sudah penuh.';
  end if;

  if v_program.price = 0 then
    v_status := 'enrolled';
    v_payment_status := 'not_required';
  else
    v_status := 'pending_payment';
    v_payment_status := 'pending';
  end if;

  if found then
    update public.program_enrollments
    set
      status = v_status,
      payment_status = v_payment_status,
      amount = v_program.price,
      payment_due_at = case
        when v_status = 'pending_payment' then now() + interval '30 minutes'
        else null
      end,
      paid_at = null
    where id = v_enrollment.id
    returning id into v_enrollment_id;
  else
    insert into public.program_enrollments (
      program_id,
      learner_id,
      status,
      payment_status,
      amount,
      payment_due_at
    )
    values (
      v_program.id,
      (select auth.uid()),
      v_status,
      v_payment_status,
      v_program.price,
      case
        when v_status = 'pending_payment' then now() + interval '30 minutes'
        else null
      end
    )
    returning id into v_enrollment_id;
  end if;

  return v_enrollment_id;
end;
$$;

create or replace function public.simulate_program_payment(
  p_enrollment_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment public.program_enrollments%rowtype;
begin
  if (select auth.uid()) is null then
    raise exception 'Login diperlukan untuk melakukan pembayaran.';
  end if;

  select enrollment.*
    into v_enrollment
  from public.program_enrollments enrollment
  where enrollment.id = p_enrollment_id
    and enrollment.learner_id = (select auth.uid())
  for update;

  if not found then
    raise exception 'Pendaftaran program tidak ditemukan.';
  end if;

  if v_enrollment.status <> 'pending_payment'
    or v_enrollment.payment_status <> 'pending' then
    raise exception 'Pendaftaran ini tidak menunggu pembayaran.';
  end if;

  if v_enrollment.payment_due_at is null
    or v_enrollment.payment_due_at <= now() then
    update public.program_enrollments
    set
      status = 'cancelled',
      payment_status = 'cancelled',
      payment_due_at = null
    where id = v_enrollment.id;

    return false;
  end if;

  update public.program_enrollments
  set
    status = 'enrolled',
    payment_status = 'paid',
    paid_at = now(),
    payment_due_at = null
  where id = v_enrollment.id;

  return true;
end;
$$;

revoke all on function public.create_or_update_program(
  uuid, text, text, text, text, text, text, text, numeric, integer, jsonb
) from public, anon;
revoke all on function public.set_program_publication(uuid, boolean)
  from public, anon;
revoke all on function public.enroll_in_program(uuid)
  from public, anon;
revoke all on function public.simulate_program_payment(uuid)
  from public, anon;

grant execute on function public.create_or_update_program(
  uuid, text, text, text, text, text, text, text, numeric, integer, jsonb
) to authenticated;
grant execute on function public.set_program_publication(uuid, boolean)
  to authenticated;
grant execute on function public.enroll_in_program(uuid)
  to authenticated;
grant execute on function public.simulate_program_payment(uuid)
  to authenticated;
