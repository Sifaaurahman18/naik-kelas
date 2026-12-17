-- ============================================================
-- BE-OL
-- 0002_auth_and_security.sql
--
-- Authentication helpers, profile trigger,
-- updated_at triggers, and protected fields.
-- ============================================================


-- ============================================================
-- PRIVATE SCHEMA
-- Helper functions for RLS/security.
-- This schema is not intended for direct API access.
-- ============================================================

create schema if not exists private;

revoke all on schema private from public;
revoke all on schema private from anon;
revoke all on schema private from authenticated;

grant usage on schema private to authenticated;


-- ============================================================
-- ADMIN CHECK
-- SECURITY DEFINER prevents RLS recursion when checking
-- profiles.is_admin from another RLS policy.
-- ============================================================

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where public.profiles.id = (select auth.uid())
      and public.profiles.is_admin = true
      and public.profiles.account_status = 'active'
  );
$$;

revoke all on function private.is_admin() from public;
revoke all on function private.is_admin() from anon;
grant execute on function private.is_admin() to authenticated;


-- ============================================================
-- TUTOR OWNER CHECK
-- ============================================================

create or replace function private.is_tutor_owner(
  p_tutor_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tutor_profiles
    where public.tutor_profiles.id = p_tutor_id
      and public.tutor_profiles.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_tutor_owner(uuid) from public;
revoke all on function private.is_tutor_owner(uuid) from anon;
grant execute on function private.is_tutor_owner(uuid) to authenticated;


-- ============================================================
-- SERVICE OWNER CHECK
-- ============================================================

create or replace function private.is_service_owner(
  p_service_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tutor_services ts
    inner join public.tutor_profiles tp
      on tp.id = ts.tutor_id
    where ts.id = p_service_id
      and tp.user_id = (select auth.uid())
  );
$$;

revoke all on function private.is_service_owner(uuid) from public;
revoke all on function private.is_service_owner(uuid) from anon;
grant execute on function private.is_service_owner(uuid) to authenticated;


-- ============================================================
-- BOOKING ACCESS CHECK
-- A booking can be accessed by:
-- 1. the learning user
-- 2. the tutor who owns the tutor profile
-- 3. a group participant
-- 4. an admin
-- ============================================================

create or replace function private.is_booking_member(
  p_booking_id uuid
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
      from public.bookings b
      where b.id = p_booking_id
        and b.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.bookings b
      inner join public.tutor_profiles tp
        on tp.id = b.tutor_id
      where b.id = p_booking_id
        and tp.user_id = (select auth.uid())
    )
    or exists (
      select 1
      from public.booking_participants bp
      where bp.booking_id = p_booking_id
        and bp.user_id = (select auth.uid())
    );
$$;

revoke all on function private.is_booking_member(uuid) from public;
revoke all on function private.is_booking_member(uuid) from anon;
grant execute on function private.is_booking_member(uuid) to authenticated;


-- ============================================================
-- CONVERSATION ACCESS CHECK
-- ============================================================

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
      from public.conversation_participants cp
      where cp.conversation_id = p_conversation_id
        and cp.user_id = (select auth.uid())
    );
$$;

revoke all on function private.is_conversation_member(uuid) from public;
revoke all on function private.is_conversation_member(uuid) from anon;
grant execute on function private.is_conversation_member(uuid) to authenticated;


-- ============================================================
-- REVIEW ELIGIBILITY
-- Review is allowed only when:
-- - booking is completed
-- - reviewer is the booking user or booking participant
-- - reviewer is not the tutor
-- ============================================================

create or replace function private.can_review_booking(
  p_booking_id uuid
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.bookings b
    where b.id = p_booking_id
      and b.status = 'completed'
      and (
        b.user_id = (select auth.uid())
        or exists (
          select 1
          from public.booking_participants bp
          where bp.booking_id = b.id
            and bp.user_id = (select auth.uid())
        )
      )
      and not exists (
        select 1
        from public.tutor_profiles tp
        where tp.id = b.tutor_id
          and tp.user_id = (select auth.uid())
      )
  );
$$;

revoke all on function private.can_review_booking(uuid) from public;
revoke all on function private.can_review_booking(uuid) from anon;
grant execute on function private.can_review_booking(uuid) to authenticated;


-- ============================================================
-- HANDLE NEW USER
--
-- Supabase Auth creates auth.users.
-- This trigger automatically creates the corresponding
-- public.profiles row.
-- ============================================================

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

  v_avatar_url :=
    new.raw_user_meta_data ->> 'avatar_url';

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

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;
revoke all on function private.handle_new_user from anon;
revoke all on function private.handle_new_user from authenticated;


-- ============================================================
-- AUTH USER CREATED TRIGGER
-- ============================================================

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row
  execute function private.handle_new_user();


-- ============================================================
-- UPDATED_AT FUNCTION
-- ============================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;


-- ============================================================
-- UPDATED_AT TRIGGERS
-- ============================================================

drop trigger if exists set_profiles_updated_at
  on public.profiles;

create trigger set_profiles_updated_at
  before update on public.profiles
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_subjects_updated_at
  on public.subjects;

create trigger set_subjects_updated_at
  before update on public.subjects
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_tutor_profiles_updated_at
  on public.tutor_profiles;

create trigger set_tutor_profiles_updated_at
  before update on public.tutor_profiles
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_tutor_services_updated_at
  on public.tutor_services;

create trigger set_tutor_services_updated_at
  before update on public.tutor_services
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_learning_requests_updated_at
  on public.learning_requests;

create trigger set_learning_requests_updated_at
  before update on public.learning_requests
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_bookings_updated_at
  on public.bookings;

create trigger set_bookings_updated_at
  before update on public.bookings
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_sessions_updated_at
  on public.sessions;

create trigger set_sessions_updated_at
  before update on public.sessions
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_payments_updated_at
  on public.payments;

create trigger set_payments_updated_at
  before update on public.payments
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_reviews_updated_at
  on public.reviews;

create trigger set_reviews_updated_at
  before update on public.reviews
  for each row
  execute function public.set_updated_at();


drop trigger if exists set_reports_updated_at
  on public.reports;

create trigger set_reports_updated_at
  before update on public.reports
  for each row
  execute function public.set_updated_at();


-- ============================================================
-- PROTECT PROFILE SENSITIVE FIELDS
--
-- Normal users may edit their profile,
-- but cannot make themselves admin or change account status.
-- ============================================================

create or replace function private.protect_profile_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then

    if new.id <> old.id then
      raise exception 'Profile ID cannot be changed.';
    end if;

    if new.is_admin <> old.is_admin then
      raise exception 'Users cannot change admin privileges.';
    end if;

    if new.account_status <> old.account_status then
      raise exception 'Users cannot change account status.';
    end if;

  end if;

  return new;
end;
$$;

revoke all on function private.protect_profile_fields() from public;
revoke all on function private.protect_profile_fields from anon;
revoke all on function private.protect_profile_fields from authenticated;


drop trigger if exists protect_profile_fields
  on public.profiles;

create trigger protect_profile_fields
  before update on public.profiles
  for each row
  execute function private.protect_profile_fields();


-- ============================================================
-- PROTECT TUTOR SENSITIVE FIELDS
--
-- Tutor cannot approve themselves,
-- modify ratings,
-- modify completed session count,
-- or modify verification status.
-- ============================================================

create or replace function private.protect_tutor_fields()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then

    if new.id <> old.id then
      raise exception 'Tutor profile ID cannot be changed.';
    end if;

    if new.user_id <> old.user_id then
      raise exception 'Tutor owner cannot be changed.';
    end if;

    if new.verification_status <> old.verification_status then
      raise exception 'Tutor verification status can only be changed by the platform.';
    end if;

    if new.approved_at is distinct from old.approved_at then
      raise exception 'Tutor approval timestamp can only be changed by the platform.';
    end if;

    if new.total_completed_sessions <> old.total_completed_sessions then
      raise exception 'Completed session count is system managed.';
    end if;

    if new.average_rating <> old.average_rating then
      raise exception 'Tutor rating is system managed.';
    end if;

    if new.total_reviews <> old.total_reviews then
      raise exception 'Review count is system managed.';
    end if;

    if new.response_rate <> old.response_rate then
      raise exception 'Response rate is system managed.';
    end if;

  end if;

  return new;
end;
$$;

revoke all on function private.protect_tutor_fields() from public;
revoke all on function private.protect_tutor_fields from anon;
revoke all on function private.protect_tutor_fields from authenticated;


drop trigger if exists protect_tutor_fields
  on public.tutor_profiles;

create trigger protect_tutor_fields
  before update on public.tutor_profiles
  for each row
  execute function private.protect_tutor_fields();


-- ============================================================
-- PROTECT TUTOR INSERT
--
-- A new tutor application always starts as NOT_APPLIED.
-- The application flow will later move it to
-- PENDING_DOCUMENT through controlled backend logic.
-- ============================================================

create or replace function private.protect_tutor_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not (select private.is_admin()) then

    if new.user_id <> (select auth.uid()) then
      raise exception 'You can only create your own tutor profile.';
    end if;

    if new.verification_status <> 'not_applied' then
      raise exception 'New tutor profiles must start with NOT_APPLIED.';
    end if;

    if new.total_completed_sessions <> 0 then
      raise exception 'Completed session count must start at zero.';
    end if;

    if new.average_rating <> 0 then
      raise exception 'Tutor rating must start at zero.';
    end if;

    if new.total_reviews <> 0 then
      raise exception 'Review count must start at zero.';
    end if;

    if new.response_rate <> 0 then
      raise exception 'Response rate must start at zero.';
    end if;

  end if;

  return new;
end;
$$;

revoke all on function private.handle_new_user() from public;
revoke all on function private.handle_new_user() from anon;
revoke all on function private.handle_new_user() from authenticated;


drop trigger if exists protect_tutor_insert
  on public.tutor_profiles;

create trigger protect_tutor_insert
  before insert on public.tutor_profiles
  for each row
  execute function private.protect_tutor_insert();