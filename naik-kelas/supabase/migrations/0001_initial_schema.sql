-- ============================================================
-- BE-OL
-- 0001_initial_schema.sql
-- Initial database structure
-- ============================================================

create extension if not exists "pgcrypto";


-- ============================================================
-- ENUMS
-- ============================================================

create type public.account_status as enum (
  'active',
  'suspended',
  'banned',
  'deactivated'
);

create type public.tutor_verification_status as enum (
  'not_applied',
  'pending_document',
  'under_review',
  'interview',
  'approved',
  'rejected',
  'suspended',
  'deactivated'
);

create type public.service_type as enum (
  'one_time',
  'learning_bundle',
  'custom_learning',
  'group_learning',
  'intensive_learning',
  'skill_learning'
);

create type public.learning_method as enum (
  'online',
  'offline',
  'hybrid'
);

create type public.learning_request_status as enum (
  'open',
  'matched',
  'booked',
  'cancelled',
  'completed',
  'expired'
);

create type public.booking_status as enum (
  'requested',
  'pending',
  'confirmed',
  'paid',
  'scheduled',
  'ongoing',
  'completed',
  'cancelled',
  'rejected',
  'rescheduled',
  'no_show',
  'disputed',
  'refunded'
);

create type public.payment_status as enum (
  'pending',
  'paid',
  'failed',
  'cancelled',
  'refunded',
  'partially_refunded'
);

create type public.session_status as enum (
  'scheduled',
  'ongoing',
  'completed',
  'cancelled',
  'user_no_show',
  'tutor_no_show',
  'both_no_show'
);

create type public.review_status as enum (
  'published',
  'hidden',
  'removed'
);

create type public.message_type as enum (
  'text',
  'system'
);

create type public.notification_type as enum (
  'booking',
  'payment',
  'verification',
  'message',
  'review',
  'reminder',
  'system'
);

create type public.report_status as enum (
  'open',
  'investigating',
  'resolved',
  'rejected'
);

create type public.report_target_type as enum (
  'user',
  'tutor',
  'booking',
  'message',
  'payment',
  'review',
  'service',
  'other'
);

create type public.cancellation_actor as enum (
  'user',
  'tutor',
  'admin',
  'system'
);

create type public.ledger_entry_type as enum (
  'earning',
  'commission',
  'refund',
  'adjustment'
);


-- ============================================================
-- PROFILES
-- One auth.users account = one profile.
-- A profile may later become a tutor through tutor_profiles.
-- ============================================================

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,

  full_name text not null default '',
  avatar_url text,

  phone text,
  university text,
  study_program text,
  semester smallint,

  bio text,

  location_name text,
  latitude double precision,
  longitude double precision,

  account_status public.account_status
    not null default 'active',

  is_admin boolean
    not null default false,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  constraint profiles_semester_check
    check (
      semester is null
      or semester between 1 and 20
    ),

  constraint profiles_latitude_check
    check (
      latitude is null
      or latitude between -90 and 90
    ),

  constraint profiles_longitude_check
    check (
      longitude is null
      or longitude between -180 and 180
    )
);


-- ============================================================
-- SUBJECT CATALOG
-- ============================================================

create table public.subjects (
  id uuid primary key default gen_random_uuid(),

  parent_id uuid
    references public.subjects(id)
    on delete set null,

  name text not null,
  slug text not null unique,

  description text,

  is_active boolean
    not null default true,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now()
);


-- ============================================================
-- TUTOR PROFILE
-- Tutor capability is NOT an account role.
-- A normal profile becomes a tutor through this table.
-- ============================================================

create table public.tutor_profiles (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null unique
    references public.profiles(id)
    on delete cascade,

  headline text,
  teaching_bio text,

  verification_status public.tutor_verification_status
    not null default 'not_applied',

  years_experience numeric(4,1),

  total_completed_sessions integer
    not null default 0,

  average_rating numeric(3,2)
    not null default 0,

  total_reviews integer
    not null default 0,

  response_rate numeric(5,2)
    not null default 0,

  is_accepting_students boolean
    not null default true,

  approved_at timestamptz,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  constraint tutor_rating_check
    check (
      average_rating between 0 and 5
    ),

  constraint tutor_response_rate_check
    check (
      response_rate between 0 and 100
    ),

  constraint tutor_experience_check
    check (
      years_experience is null
      or years_experience >= 0
    )
);


-- ============================================================
-- TUTOR VERIFICATION
-- Stores verification history.
-- Actual documents should later live in a private Storage bucket.
-- ============================================================

create table public.tutor_verifications (
  id uuid primary key default gen_random_uuid(),

  tutor_id uuid not null
    references public.tutor_profiles(id)
    on delete cascade,

  status public.tutor_verification_status
    not null,

  student_identity_verified boolean
    not null default false,

  student_status_verified boolean
    not null default false,

  competency_verified boolean
    not null default false,

  portfolio_verified boolean
    not null default false,

  knowledge_test_score numeric(5,2),

  teaching_simulation_score numeric(5,2),

  communication_score numeric(5,2),

  admin_notes text,

  reviewed_by uuid
    references public.profiles(id)
    on delete set null,

  reviewed_at timestamptz,

  created_at timestamptz
    not null default now()
);


-- ============================================================
-- TUTOR ↔ SUBJECT
-- ============================================================

create table public.tutor_subjects (
  id uuid primary key default gen_random_uuid(),

  tutor_id uuid not null
    references public.tutor_profiles(id)
    on delete cascade,

  subject_id uuid not null
    references public.subjects(id)
    on delete cascade,

  competency_level smallint,

  years_experience numeric(4,1),

  created_at timestamptz
    not null default now(),

  unique(tutor_id, subject_id),

  constraint competency_level_check
    check (
      competency_level is null
      or competency_level between 1 and 5
    )
);


-- ============================================================
-- TUTOR SERVICES
-- ============================================================

create table public.tutor_services (
  id uuid primary key default gen_random_uuid(),

  tutor_id uuid not null
    references public.tutor_profiles(id)
    on delete cascade,

  title text not null,
  description text,

  service_type public.service_type
    not null,

  method public.learning_method
    not null,

  duration_minutes integer
    not null,

  price numeric(12,2)
    not null,

  max_participants integer
    not null default 1,

  is_active boolean
    not null default true,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  constraint service_duration_check
    check (duration_minutes > 0),

  constraint service_price_check
    check (price >= 0),

  constraint service_participant_check
    check (max_participants > 0)
);


-- ============================================================
-- SERVICE ↔ SUBJECT
-- A tutor may teach many subjects and a service can target
-- specific subjects.
-- ============================================================

create table public.tutor_service_subjects (
  id uuid primary key default gen_random_uuid(),

  service_id uuid not null
    references public.tutor_services(id)
    on delete cascade,

  subject_id uuid not null
    references public.subjects(id)
    on delete cascade,

  unique(service_id, subject_id)
);


-- ============================================================
-- TUTOR WEEKLY AVAILABILITY
-- day_of_week:
-- 0 = Sunday
-- 1 = Monday
-- ...
-- 6 = Saturday
-- ============================================================

create table public.tutor_availability (
  id uuid primary key default gen_random_uuid(),

  tutor_id uuid not null
    references public.tutor_profiles(id)
    on delete cascade,

  day_of_week smallint not null,

  start_time time not null,
  end_time time not null,

  is_active boolean
    not null default true,

  created_at timestamptz
    not null default now(),

  constraint availability_day_check
    check (day_of_week between 0 and 6),

  constraint availability_time_check
    check (end_time > start_time)
);


-- ============================================================
-- TUTOR UNAVAILABILITY / BLOCKED TIME
-- ============================================================

create table public.tutor_unavailability (
  id uuid primary key default gen_random_uuid(),

  tutor_id uuid not null
    references public.tutor_profiles(id)
    on delete cascade,

  start_at timestamptz not null,
  end_at timestamptz not null,

  reason text,

  created_at timestamptz
    not null default now(),

  constraint unavailability_time_check
    check (end_at > start_at)
);


-- ============================================================
-- LEARNING REQUEST
-- User can describe what they need to learn.
-- This becomes the basis of tutor matching.
-- ============================================================

create table public.learning_requests (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references public.profiles(id)
    on delete cascade,

  subject_id uuid
    references public.subjects(id)
    on delete set null,

  topic text not null,

  description text,

  preferred_start_at timestamptz,
  preferred_end_at timestamptz,

  method public.learning_method,

  location_name text,
  latitude double precision,
  longitude double precision,

  radius_km numeric(8,2),

  max_price numeric(12,2),

  status public.learning_request_status
    not null default 'open',

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  constraint learning_request_time_check
    check (
      preferred_end_at is null
      or preferred_start_at is null
      or preferred_end_at > preferred_start_at
    ),

  constraint learning_request_radius_check
    check (
      radius_km is null
      or radius_km >= 0
    ),

  constraint learning_request_price_check
    check (
      max_price is null
      or max_price >= 0
    ),

  constraint learning_request_latitude_check
    check (
      latitude is null
      or latitude between -90 and 90
    ),

  constraint learning_request_longitude_check
    check (
      longitude is null
      or longitude between -180 and 180
    )
);


-- ============================================================
-- BOOKINGS
-- ============================================================

create table public.bookings (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references public.profiles(id)
    on delete restrict,

  tutor_id uuid not null
    references public.tutor_profiles(id)
    on delete restrict,

  service_id uuid not null
    references public.tutor_services(id)
    on delete restrict,

  learning_request_id uuid
    references public.learning_requests(id)
    on delete set null,

  scheduled_start_at timestamptz not null,
  scheduled_end_at timestamptz not null,

  method public.learning_method not null,

  location_name text,
  latitude double precision,
  longitude double precision,

  notes text,

  status public.booking_status
    not null default 'requested',

  subtotal numeric(12,2)
    not null default 0,

  platform_fee numeric(12,2)
    not null default 0,

  discount numeric(12,2)
    not null default 0,

  total_amount numeric(12,2)
    not null default 0,

  tutor_earning numeric(12,2)
    not null default 0,

  requested_at timestamptz
    not null default now(),

  confirmed_at timestamptz,
  completed_at timestamptz,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  constraint booking_time_check
    check (scheduled_end_at > scheduled_start_at),

  constraint booking_subtotal_check
    check (subtotal >= 0),

  constraint booking_fee_check
    check (platform_fee >= 0),

  constraint booking_discount_check
    check (discount >= 0),

  constraint booking_total_check
    check (total_amount >= 0),

  constraint booking_earning_check
    check (tutor_earning >= 0)
);


-- ============================================================
-- BOOKING PARTICIPANTS
-- Needed for group learning.
-- ============================================================

create table public.booking_participants (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid not null
    references public.bookings(id)
    on delete cascade,

  user_id uuid not null
    references public.profiles(id)
    on delete restrict,

  joined_at timestamptz
    not null default now(),

  attendance boolean,

  unique(booking_id, user_id)
);


-- ============================================================
-- SESSION
-- Actual learning session linked to booking.
-- ============================================================

create table public.sessions (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid not null unique
    references public.bookings(id)
    on delete cascade,

  status public.session_status
    not null default 'scheduled',

  meeting_url text,

  actual_start_at timestamptz,
  actual_end_at timestamptz,

  tutor_notes text,
  user_notes text,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  constraint session_time_check
    check (
      actual_end_at is null
      or actual_start_at is null
      or actual_end_at > actual_start_at
    )
);


-- ============================================================
-- PAYMENTS
-- ============================================================

create table public.payments (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid not null unique
    references public.bookings(id)
    on delete restrict,

  amount numeric(12,2)
    not null,

  platform_fee numeric(12,2)
    not null default 0,

  tutor_amount numeric(12,2)
    not null default 0,

  status public.payment_status
    not null default 'pending',

  payment_method text,

  external_reference text,

  paid_at timestamptz,
  refunded_at timestamptz,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  constraint payment_amount_check
    check (amount >= 0),

  constraint payment_fee_check
    check (platform_fee >= 0),

  constraint payment_tutor_amount_check
    check (tutor_amount >= 0)
);


-- ============================================================
-- CANCELLATION
-- ============================================================

create table public.cancellation_records (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid not null
    references public.bookings(id)
    on delete cascade,

  actor_type public.cancellation_actor
    not null,

  reason text,

  refund_amount numeric(12,2)
    not null default 0,

  penalty_amount numeric(12,2)
    not null default 0,

  created_at timestamptz
    not null default now(),

  constraint cancellation_refund_check
    check (refund_amount >= 0),

  constraint cancellation_penalty_check
    check (penalty_amount >= 0)
);


-- ============================================================
-- REVIEWS
-- Only one review per booking by each participant.
-- Actual "completed booking only" enforcement will be handled
-- by database/server logic in a later migration.
-- ============================================================

create table public.reviews (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid not null
    references public.bookings(id)
    on delete restrict,

  reviewer_id uuid not null
    references public.profiles(id)
    on delete restrict,

  tutor_id uuid not null
    references public.tutor_profiles(id)
    on delete restrict,

  knowledge_rating smallint not null,
  clarity_rating smallint not null,
  communication_rating smallint not null,
  punctuality_rating smallint not null,
  overall_rating smallint not null,

  comment text,

  status public.review_status
    not null default 'published',

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now(),

  unique(booking_id, reviewer_id),

  constraint review_knowledge_check
    check (knowledge_rating between 1 and 5),

  constraint review_clarity_check
    check (clarity_rating between 1 and 5),

  constraint review_communication_check
    check (communication_rating between 1 and 5),

  constraint review_punctuality_check
    check (punctuality_rating between 1 and 5),

  constraint review_overall_check
    check (overall_rating between 1 and 5)
);


-- ============================================================
-- CHAT
-- ============================================================

create table public.conversations (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid
    references public.bookings(id)
    on delete set null,

  created_at timestamptz
    not null default now()
);


create table public.conversation_participants (
  id uuid primary key default gen_random_uuid(),

  conversation_id uuid not null
    references public.conversations(id)
    on delete cascade,

  user_id uuid not null
    references public.profiles(id)
    on delete cascade,

  joined_at timestamptz
    not null default now(),

  unique(conversation_id, user_id)
);


create table public.messages (
  id uuid primary key default gen_random_uuid(),

  conversation_id uuid not null
    references public.conversations(id)
    on delete cascade,

  sender_id uuid not null
    references public.profiles(id)
    on delete restrict,

  message_type public.message_type
    not null default 'text',

  content text not null,

  created_at timestamptz
    not null default now()
);


-- ============================================================
-- NOTIFICATIONS
-- ============================================================

create table public.notifications (
  id uuid primary key default gen_random_uuid(),

  user_id uuid not null
    references public.profiles(id)
    on delete cascade,

  type public.notification_type
    not null,

  title text not null,
  message text not null,

  related_booking_id uuid
    references public.bookings(id)
    on delete set null,

  is_read boolean
    not null default false,

  created_at timestamptz
    not null default now()
);


-- ============================================================
-- REPORTS / DISPUTES
-- ============================================================

create table public.reports (
  id uuid primary key default gen_random_uuid(),

  reporter_id uuid not null
    references public.profiles(id)
    on delete restrict,

  target_type public.report_target_type
    not null,

  target_id uuid,

  booking_id uuid
    references public.bookings(id)
    on delete set null,

  reason text not null,
  description text,

  status public.report_status
    not null default 'open',

  resolution text,

  resolved_by uuid
    references public.profiles(id)
    on delete set null,

  resolved_at timestamptz,

  created_at timestamptz
    not null default now(),

  updated_at timestamptz
    not null default now()
);


-- ============================================================
-- EARNINGS LEDGER
-- Financial history for tutor/platform.
-- ============================================================

create table public.earnings_ledger (
  id uuid primary key default gen_random_uuid(),

  booking_id uuid
    references public.bookings(id)
    on delete set null,

  tutor_id uuid
    references public.tutor_profiles(id)
    on delete set null,

  entry_type public.ledger_entry_type
    not null,

  amount numeric(12,2)
    not null,

  description text,

  created_at timestamptz
    not null default now(),

  constraint ledger_amount_check
    check (amount >= 0)
);


-- ============================================================
-- AUDIT LOG
-- ============================================================

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),

  actor_id uuid
    references public.profiles(id)
    on delete set null,

  action text not null,

  entity_type text not null,
  entity_id uuid,

  description text,

  metadata jsonb,

  created_at timestamptz
    not null default now()
);


-- ============================================================
-- INDEXES
-- ============================================================

create index profiles_account_status_idx
  on public.profiles(account_status);

create index subjects_parent_id_idx
  on public.subjects(parent_id);

create index subjects_active_idx
  on public.subjects(is_active);

create index tutor_profiles_user_id_idx
  on public.tutor_profiles(user_id);

create index tutor_profiles_status_idx
  on public.tutor_profiles(verification_status);

create index tutor_subjects_subject_id_idx
  on public.tutor_subjects(subject_id);

create index tutor_services_tutor_id_idx
  on public.tutor_services(tutor_id);

create index tutor_services_active_idx
  on public.tutor_services(is_active);

create index tutor_availability_tutor_id_idx
  on public.tutor_availability(tutor_id);

create index tutor_unavailability_tutor_id_idx
  on public.tutor_unavailability(tutor_id);

create index learning_requests_user_id_idx
  on public.learning_requests(user_id);

create index learning_requests_subject_id_idx
  on public.learning_requests(subject_id);

create index learning_requests_status_idx
  on public.learning_requests(status);

create index bookings_user_id_idx
  on public.bookings(user_id);

create index bookings_tutor_id_idx
  on public.bookings(tutor_id);

create index bookings_service_id_idx
  on public.bookings(service_id);

create index bookings_status_idx
  on public.bookings(status);

create index bookings_schedule_idx
  on public.bookings(scheduled_start_at, scheduled_end_at);

create index sessions_booking_id_idx
  on public.sessions(booking_id);

create index payments_booking_id_idx
  on public.payments(booking_id);

create index reviews_tutor_id_idx
  on public.reviews(tutor_id);

create index messages_conversation_id_idx
  on public.messages(conversation_id);

create index messages_created_at_idx
  on public.messages(created_at);

create index notifications_user_id_idx
  on public.notifications(user_id);

create index notifications_unread_idx
  on public.notifications(user_id, is_read);

create index reports_status_idx
  on public.reports(status);

create index audit_logs_actor_id_idx
  on public.audit_logs(actor_id);

create index audit_logs_entity_idx
  on public.audit_logs(entity_type, entity_id);

create index earnings_ledger_tutor_id_idx
  on public.earnings_ledger(tutor_id);

create index earnings_ledger_booking_id_idx
  on public.earnings_ledger(booking_id);