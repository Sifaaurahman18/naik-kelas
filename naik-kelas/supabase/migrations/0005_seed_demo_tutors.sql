-- ============================================================
-- BE-OL
-- 0005_seed_demo_tutors.sql
--
-- Public demo tutor catalog for learning and career tracks.
-- Safe to run again: existing data is preserved.
-- ============================================================

create extension if not exists "pgcrypto";

insert into public.subjects (parent_id, name, slug, description)
select
  parent.id,
  child.name,
  child.slug,
  child.description
from (
  values
    ('Karier dan CV', 'karier-cv', 'Perencanaan karier, penyusunan CV, dan personal branding.'),
    ('Wawancara Kerja', 'wawancara-kerja', 'Simulasi wawancara, cerita pengalaman, dan persiapan rekrutmen.'),
    ('LinkedIn dan Portofolio', 'linkedin-portofolio', 'Optimalisasi LinkedIn, portofolio profesional, dan jaringan.'),
    ('Workshop Pengembangan Karier', 'workshop-karier', 'Workshop pengembangan karier dan keterampilan profesional.')
) as child(name, slug, description)
join public.subjects parent on parent.slug = 'pengembangan-karier'
on conflict (slug) do nothing;

insert into public.subjects (parent_id, name, slug, description)
select
  parent.id,
  child.name,
  child.slug,
  child.description
from (
  values
    ('Bootcamp Data', 'bootcamp-data', 'Pelatihan intensif analisis data dan data visualization.'),
    ('Bootcamp Digital Marketing', 'bootcamp-digital-marketing', 'Pelatihan intensif pemasaran digital dan campaign.'),
    ('Pelatihan Public Speaking', 'pelatihan-public-speaking', 'Pelatihan presentasi, berbicara di depan umum, dan komunikasi.')
) as child(name, slug, description)
join public.subjects parent on parent.slug = 'workshop-pelatihan'
on conflict (slug) do nothing;

create table if not exists public.tutor_meeting_points (
  id uuid primary key default gen_random_uuid(),
  tutor_id uuid not null references public.tutor_profiles(id) on delete cascade,
  name text not null,
  description text,
  latitude double precision not null,
  longitude double precision not null,
  is_primary boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists tutor_meeting_points_tutor_idx
  on public.tutor_meeting_points(tutor_id);
create index if not exists tutor_meeting_points_active_idx
  on public.tutor_meeting_points(is_active);

alter table public.tutor_meeting_points enable row level security;

drop policy if exists "Users can view active tutor meeting points"
  on public.tutor_meeting_points;
create policy "Users can view active tutor meeting points"
on public.tutor_meeting_points
for select
to authenticated
using (
  is_active = true
  and exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_meeting_points.tutor_id
      and tp.verification_status = 'approved'
  )
);

drop policy if exists "Tutors can manage their meeting points"
  on public.tutor_meeting_points;
create policy "Tutors can manage their meeting points"
on public.tutor_meeting_points
for all
to authenticated
using (
  exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_meeting_points.tutor_id
      and tp.user_id = auth.uid()
  )
)
with check (
  exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_meeting_points.tutor_id
      and tp.user_id = auth.uid()
  )
);

grant select on table public.tutor_meeting_points to authenticated;
grant insert, update, delete on table public.tutor_meeting_points to authenticated;

-- Public marketplace reads
grant select on table public.profiles to anon;
grant select on table public.subjects to anon;
grant select on table public.tutor_profiles to anon;
grant select on table public.tutor_subjects to anon;
grant select on table public.tutor_services to anon;
grant select on table public.tutor_service_subjects to anon;
grant select on table public.tutor_meeting_points to anon;

drop policy if exists "Public can view approved tutor profiles"
  on public.tutor_profiles;
create policy "Public can view approved tutor profiles"
on public.tutor_profiles
for select
to anon
using (verification_status = 'approved');

drop policy if exists "Public can view profiles for approved tutors"
  on public.profiles;
create policy "Public can view profiles for approved tutors"
on public.profiles
for select
to anon
using (
  exists (
    select 1
    from public.tutor_profiles tp
    where tp.user_id = profiles.id
      and tp.verification_status = 'approved'
  )
);

drop policy if exists "Public can view active subjects"
  on public.subjects;
create policy "Public can view active subjects"
on public.subjects
for select
to anon
using (is_active = true);

drop policy if exists "Public can view tutor subjects"
  on public.tutor_subjects;
create policy "Public can view tutor subjects"
on public.tutor_subjects
for select
to anon
using (
  exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_subjects.tutor_id
      and tp.verification_status = 'approved'
  )
);

drop policy if exists "Public can view active tutor services"
  on public.tutor_services;
create policy "Public can view active tutor services"
on public.tutor_services
for select
to anon
using (
  is_active = true
  and exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_services.tutor_id
      and tp.verification_status = 'approved'
  )
);

drop policy if exists "Public can view tutor service subjects"
  on public.tutor_service_subjects;
create policy "Public can view tutor service subjects"
on public.tutor_service_subjects
for select
to anon
using (
  exists (
    select 1
    from public.tutor_services ts
    join public.tutor_profiles tp on tp.id = ts.tutor_id
    where ts.id = tutor_service_subjects.service_id
      and ts.is_active = true
      and tp.verification_status = 'approved'
  )
);

drop policy if exists "Public can view active tutor meeting points"
  on public.tutor_meeting_points;
create policy "Public can view active tutor meeting points"
on public.tutor_meeting_points
for select
to anon
using (
  is_active = true
  and exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_meeting_points.tutor_id
      and tp.verification_status = 'approved'
  )
);

alter table public.tutor_profiles disable trigger user;

do $$
declare
  i integer;
  uid uuid;
  v_tutor_profile_id uuid;
  subject_slug text;
  second_slug text;
  subject_id uuid;
  v_service_id uuid;
  first_names text[] := array[
    'Alya','Bima','Citra','Dimas','Eka','Farhan','Gita','Hanif','Intan','Jovan',
    'Kirana','Luthfi','Maya','Naufal','Putri','Raka','Salma','Taufik','Wulan','Yoga'
  ];
  last_names text[] := array[
    'Pratama','Putri','Saputra','Wibowo','Mahendra','Nugraha','Santoso','Rahmad','Kusuma','Lestari'
  ];
  slugs text[] := array[
    'matematika-kalkulus','statistika-dasar','pemrograman-python','data-science',
    'ai-machine-learning','desain','desain-grafis','bahasa-inggris',
    'bahasa-indonesia','microsoft-office','akuntansi','digital-marketing',
    'public-speaking','karier-cv','wawancara-kerja','linkedin-portofolio',
    'bootcamp-data','bootcamp-digital-marketing','pelatihan-public-speaking',
    'workshop-karier','kewirausahaan','manajemen-proyek','fisika','kimia'
  ];
  cities text[] := array['Jakarta','Bandung','Yogyakarta','Surabaya','Malang','Semarang','Medan','Makassar','Denpasar','Palembang'];
  universities text[] := array[
    'Universitas Indonesia','Institut Teknologi Bandung','Universitas Gadjah Mada',
    'Institut Teknologi Sepuluh Nopember','Universitas Brawijaya','Universitas Diponegoro',
    'Universitas Sumatera Utara','Universitas Hasanuddin','Universitas Udayana','Universitas Sriwijaya'
  ];
  lats double precision[] := array[-6.1751,-6.9175,-7.7956,-7.2575,-7.9666,-6.9667,3.5952,-5.1477,-8.65,-2.9761];
  longs double precision[] := array[106.865,107.6191,110.3695,112.7521,112.6326,110.4167,98.6722,119.4327,115.2167,104.7754];
  city_index integer;
  name text;
  email text;
begin
  for i in 1..65 loop
    uid := md5(format('beol-demo-tutor-%s', i))::uuid;
    v_tutor_profile_id := md5(format('beol-demo-tutor-profile-%s', i))::uuid;
    city_index := ((i - 1) % 10) + 1;
    name := first_names[((i - 1) % 20) + 1] || ' ' || last_names[((i - 1) / 20) + 1];
    email := 'demo.tutor.' || lpad(i::text, 3, '0') || '@naikkelas.demo';

    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
      created_at, updated_at
    )
    values (
      '00000000-0000-0000-0000-000000000000',
      uid,
      'authenticated',
      'authenticated',
      email,
      crypt('NaikKelasDemo123!', gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('full_name', name, 'avatar_url',
        case when i % 2 = 0
          then format('/tutor-avatars/woman-%s.jpg', lpad(((i - 1) % 7 + 1)::text, 2, '0'))
          else format('/tutor-avatars/man-%s.jpg', lpad(((i - 1) % 7 + 1)::text, 2, '0'))
        end),
      now(),
      now()
    )
    on conflict (id) do nothing;

    update public.profiles
    set
      full_name = name,
      avatar_url = case
        when i % 2 = 0 then format('/tutor-avatars/woman-%s.jpg', lpad(((i - 1) % 7 + 1)::text, 2, '0'))
        else format('/tutor-avatars/man-%s.jpg', lpad(((i - 1) % 7 + 1)::text, 2, '0'))
      end,
      university = universities[city_index],
      study_program = 'Pembelajaran dan Pengembangan Kompetensi',
      location_name = cities[city_index],
      bio = 'Tutor terverifikasi yang membantu pembelajaran akademik dan pengembangan karier.'
    where id = uid;

    insert into public.tutor_profiles (
      id, user_id, headline, teaching_bio, verification_status,
      years_experience, total_completed_sessions, average_rating,
      total_reviews, response_rate, is_accepting_students, approved_at
    )
    values (
      v_tutor_profile_id,
      uid,
      'Tutor profesional: pembelajaran praktis dan relevan',
      'Mengajar dengan materi terstruktur, latihan bertahap, dan pendekatan yang disesuaikan dengan tujuan peserta.',
      'approved',
      (1 + (i % 12))::numeric,
      (5 + (i * 3) % 80),
      (4.1 + (i % 10) * 0.09),
      (8 + (i * 7) % 90),
      (75 + (i % 25))::numeric,
      true,
      now()
    )
    on conflict (user_id) do update
    set
      headline = excluded.headline,
      teaching_bio = excluded.teaching_bio,
      verification_status = 'approved',
      is_accepting_students = true,
      approved_at = coalesce(public.tutor_profiles.approved_at, now());

    select tp.id into v_tutor_profile_id
    from public.tutor_profiles tp
    where tp.user_id = uid;

    delete from public.tutor_subjects tutor_subject
    where tutor_subject.tutor_id = v_tutor_profile_id;
    delete from public.tutor_service_subjects service_subject
    where service_subject.service_id in (
      select service.id
      from public.tutor_services service
      where service.tutor_id = v_tutor_profile_id
    );
    delete from public.tutor_services service
    where service.tutor_id = v_tutor_profile_id;
    delete from public.tutor_meeting_points meeting_point
    where meeting_point.tutor_id = v_tutor_profile_id;

    subject_slug := slugs[((i - 1) % array_length(slugs, 1)) + 1];
    select id into subject_id
    from public.subjects
    where slug = subject_slug
    limit 1;

    if subject_id is not null then
      insert into public.tutor_subjects (tutor_id, subject_id)
      values (v_tutor_profile_id, subject_id)
      on conflict do nothing;
    end if;

    if i % 3 = 0 then
      second_slug := slugs[((i + 4 - 1) % array_length(slugs, 1)) + 1];
      select id into subject_id
      from public.subjects
      where slug = second_slug
      limit 1;
      if subject_id is not null then
        insert into public.tutor_subjects (tutor_id, subject_id)
        values (v_tutor_profile_id, subject_id)
        on conflict do nothing;
      end if;
    end if;

    insert into public.tutor_services (
      tutor_id, title, description, service_type, method,
      duration_minutes, price, max_participants, is_active
    )
    values (
      v_tutor_profile_id,
      'Sesi ' || (
        select subject.name
        from public.subjects subject
        where subject.slug = subject_slug
        limit 1
      ),
      'Sesi belajar privat dengan materi terstruktur, latihan praktik, dan pembahasan sesuai kebutuhan peserta.',
      case when i % 5 = 0 then 'intensive_learning' else 'one_time' end::public.service_type,
      case
        when i % 3 = 0 then 'hybrid'
        when i % 2 = 0 then 'offline'
        else 'online'
      end::public.learning_method,
      90,
      (50000 + (i % 12) * 25000),
      1,
      true
    )
    returning id into v_service_id;

    select id into subject_id
    from public.subjects
    where slug = subject_slug
    limit 1;
    if subject_id is not null then
      insert into public.tutor_service_subjects (service_id, subject_id)
      values (v_service_id, subject_id)
      on conflict do nothing;
    end if;

    insert into public.tutor_meeting_points (
      tutor_id, name, description, latitude, longitude, is_primary, is_active
    )
    values (
      v_tutor_profile_id,
      'Ruang Belajar Umum ' || cities[city_index],
      'Titik temu publik untuk sesi luring. Alamat rinci dapat disepakati lewat chat.',
      lats[city_index] + ((i % 5) - 2) * 0.003,
      longs[city_index] + (((i / 5) % 5) - 2) * 0.003,
      true,
      true
    )
    on conflict do nothing;
  end loop;
end;
$$;

alter table public.tutor_profiles enable trigger user;
