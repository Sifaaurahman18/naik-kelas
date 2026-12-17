alter table public.program_enrollments
  add column participant_name text,
  add column contact_phone text,
  add column registration_note text,
  add column progress_percent smallint not null default 0
    check (progress_percent between 0 and 100),
  add column progress_note text,
  add column progress_updated_at timestamptz not null default now();

create or replace function public.enroll_in_program_with_details(
  p_program_id uuid,
  p_participant_name text,
  p_contact_phone text,
  p_registration_note text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enrollment_id uuid;
begin
  if length(btrim(coalesce(p_participant_name, ''))) not between 2 and 120 then
    raise exception 'Nama peserta harus berisi 2 sampai 120 karakter.';
  end if;

  if length(coalesce(p_contact_phone, '')) > 40 then
    raise exception 'Nomor kontak tidak boleh lebih dari 40 karakter.';
  end if;

  if length(coalesce(p_registration_note, '')) > 1000 then
    raise exception 'Catatan pendaftaran tidak boleh lebih dari 1000 karakter.';
  end if;

  v_enrollment_id := public.enroll_in_program(p_program_id);

  update public.program_enrollments
  set
    participant_name = btrim(p_participant_name),
    contact_phone = nullif(btrim(coalesce(p_contact_phone, '')), ''),
    registration_note = nullif(btrim(coalesce(p_registration_note, '')), '')
  where id = v_enrollment_id
    and learner_id = (select auth.uid());

  if not found then
    raise exception 'Pendaftaran program tidak ditemukan.';
  end if;

  return v_enrollment_id;
end;
$$;

create or replace function public.update_program_enrollment_progress(
  p_enrollment_id uuid,
  p_progress_percent integer,
  p_progress_note text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_progress_percent is null
    or p_progress_percent not between 0 and 100 then
    raise exception 'Progres harus berada di antara 0 sampai 100 persen.';
  end if;

  if length(coalesce(p_progress_note, '')) > 1000 then
    raise exception 'Catatan progres tidak boleh lebih dari 1000 karakter.';
  end if;

  update public.program_enrollments enrollment
  set
    progress_percent = p_progress_percent,
    progress_note = nullif(btrim(coalesce(p_progress_note, '')), ''),
    progress_updated_at = now(),
    status = case
      when p_progress_percent = 100 then 'completed'
      else enrollment.status
    end
  from public.programs program
  inner join public.program_providers provider
    on provider.id = program.provider_id
  where enrollment.id = p_enrollment_id
    and enrollment.program_id = program.id
    and provider.user_id = (select auth.uid())
    and enrollment.status = 'enrolled';

  if not found then
    raise exception 'Pendaftaran aktif tidak ditemukan atau bukan milik penyelenggara ini.';
  end if;
end;
$$;

revoke all on function public.enroll_in_program_with_details(
  uuid, text, text, text
) from public, anon;
revoke all on function public.update_program_enrollment_progress(
  uuid, integer, text
) from public, anon;

grant execute on function public.enroll_in_program_with_details(
  uuid, text, text, text
) to authenticated;
grant execute on function public.update_program_enrollment_progress(
  uuid, integer, text
) to authenticated;
