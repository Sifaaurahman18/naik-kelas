-- ============================================================
-- BE-OL
-- 0003_rls_policies.sql
--
-- Row Level Security + Data API grants
-- ============================================================


-- ============================================================
-- HELPER: CHECK WHETHER A BOOKING CAN BE CREATED
-- ============================================================

create or replace function private.can_create_booking(
  p_tutor_id uuid,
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
      and ts.tutor_id = p_tutor_id
      and ts.is_active = true
      and tp.verification_status = 'approved'
      and tp.is_accepting_students = true
      and tp.user_id <> (select auth.uid())
  );
$$;

revoke all on function private.can_create_booking(uuid, uuid)
from public;

revoke all on function private.can_create_booking(uuid, uuid)
from anon;

grant execute on function private.can_create_booking(uuid, uuid)
to authenticated;


-- ============================================================
-- HELPER: CHECK BOOKING/TUTOR MATCH FOR REVIEW
-- ============================================================

create or replace function private.booking_tutor_matches(
  p_booking_id uuid,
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
    from public.bookings
    where id = p_booking_id
      and tutor_id = p_tutor_id
  );
$$;

revoke all on function private.booking_tutor_matches(uuid, uuid)
from public;

revoke all on function private.booking_tutor_matches(uuid, uuid)
from anon;

grant execute on function private.booking_tutor_matches(uuid, uuid)
to authenticated;


-- ============================================================
-- ENABLE RLS
-- ============================================================

alter table public.profiles enable row level security;
alter table public.subjects enable row level security;

alter table public.tutor_profiles enable row level security;
alter table public.tutor_verifications enable row level security;
alter table public.tutor_subjects enable row level security;
alter table public.tutor_services enable row level security;
alter table public.tutor_service_subjects enable row level security;
alter table public.tutor_availability enable row level security;
alter table public.tutor_unavailability enable row level security;

alter table public.learning_requests enable row level security;

alter table public.bookings enable row level security;
alter table public.booking_participants enable row level security;
alter table public.sessions enable row level security;
alter table public.payments enable row level security;
alter table public.cancellation_records enable row level security;

alter table public.reviews enable row level security;

alter table public.conversations enable row level security;
alter table public.conversation_participants enable row level security;
alter table public.messages enable row level security;

alter table public.notifications enable row level security;

alter table public.reports enable row level security;

alter table public.earnings_ledger enable row level security;

alter table public.audit_logs enable row level security;


-- ============================================================
-- REMOVE DEFAULT CLIENT PRIVILEGES
-- ============================================================

revoke all on table public.profiles
from anon, authenticated;

revoke all on table public.subjects
from anon, authenticated;

revoke all on table public.tutor_profiles
from anon, authenticated;

revoke all on table public.tutor_verifications
from anon, authenticated;

revoke all on table public.tutor_subjects
from anon, authenticated;

revoke all on table public.tutor_services
from anon, authenticated;

revoke all on table public.tutor_service_subjects
from anon, authenticated;

revoke all on table public.tutor_availability
from anon, authenticated;

revoke all on table public.tutor_unavailability
from anon, authenticated;

revoke all on table public.learning_requests
from anon, authenticated;

revoke all on table public.bookings
from anon, authenticated;

revoke all on table public.booking_participants
from anon, authenticated;

revoke all on table public.sessions
from anon, authenticated;

revoke all on table public.payments
from anon, authenticated;

revoke all on table public.cancellation_records
from anon, authenticated;

revoke all on table public.reviews
from anon, authenticated;

revoke all on table public.conversations
from anon, authenticated;

revoke all on table public.conversation_participants
from anon, authenticated;

revoke all on table public.messages
from anon, authenticated;

revoke all on table public.notifications
from anon, authenticated;

revoke all on table public.reports
from anon, authenticated;

revoke all on table public.earnings_ledger
from anon, authenticated;

revoke all on table public.audit_logs
from anon, authenticated;


-- ============================================================
-- GRANTS
-- ============================================================

grant select, update
on table public.profiles
to authenticated;

grant select, insert, update, delete
on table public.subjects
to authenticated;

grant select, insert, update
on table public.tutor_profiles
to authenticated;

grant select, insert, update, delete
on table public.tutor_verifications
to authenticated;

grant select, insert, update, delete
on table public.tutor_subjects
to authenticated;

grant select, insert, update, delete
on table public.tutor_services
to authenticated;

grant select, insert, update, delete
on table public.tutor_service_subjects
to authenticated;

grant select, insert, update, delete
on table public.tutor_availability
to authenticated;

grant select, insert, update, delete
on table public.tutor_unavailability
to authenticated;

grant select, insert, update, delete
on table public.learning_requests
to authenticated;

grant select, insert, update, delete
on table public.bookings
to authenticated;

grant select, insert, update, delete
on table public.booking_participants
to authenticated;

grant select, insert, update, delete
on table public.sessions
to authenticated;

grant select, insert, update, delete
on table public.payments
to authenticated;

grant select, insert, update, delete
on table public.cancellation_records
to authenticated;

grant select, insert, update, delete
on table public.reviews
to authenticated;

grant select, insert, update, delete
on table public.conversations
to authenticated;

grant select, insert, update, delete
on table public.conversation_participants
to authenticated;

grant select, insert, update, delete
on table public.messages
to authenticated;

grant select, update
on table public.notifications
to authenticated;

grant select, insert, update
on table public.reports
to authenticated;

grant select
on table public.earnings_ledger
to authenticated;

grant select
on table public.audit_logs
to authenticated;


-- ============================================================
-- PROFILES
-- ============================================================

create policy "Users can view their own profile"
on public.profiles
for select
to authenticated
using (
  (select auth.uid()) = id
  or (select private.is_admin())
);

create policy "Users can update their own profile"
on public.profiles
for update
to authenticated
using (
  (select auth.uid()) = id
  or (select private.is_admin())
)
with check (
  (select auth.uid()) = id
  or (select private.is_admin())
);


-- ============================================================
-- SUBJECTS
-- ============================================================

create policy "Authenticated users can view active subjects"
on public.subjects
for select
to authenticated
using (
  is_active = true
  or (select private.is_admin())
);

create policy "Admins can create subjects"
on public.subjects
for insert
to authenticated
with check (
  (select private.is_admin())
);

create policy "Admins can update subjects"
on public.subjects
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete subjects"
on public.subjects
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- TUTOR PROFILES
-- ============================================================

create policy "Users can view approved tutors"
on public.tutor_profiles
for select
to authenticated
using (
  verification_status = 'approved'
  or user_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Users can create their tutor profile"
on public.tutor_profiles
for insert
to authenticated
with check (
  user_id = (select auth.uid())
);

create policy "Tutor owners can update their tutor profile"
on public.tutor_profiles
for update
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
)
with check (
  user_id = (select auth.uid())
  or (select private.is_admin())
);


-- ============================================================
-- TUTOR VERIFICATIONS
-- ============================================================

create policy "Tutor owners can view their verification"
on public.tutor_verifications
for select
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Admins can create verification records"
on public.tutor_verifications
for insert
to authenticated
with check (
  (select private.is_admin())
);

create policy "Admins can update verification records"
on public.tutor_verifications
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete verification records"
on public.tutor_verifications
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- TUTOR SUBJECTS
-- ============================================================

create policy "Users can view tutor subjects"
on public.tutor_subjects
for select
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_id
      and tp.verification_status = 'approved'
  )
  or (select private.is_admin())
);

create policy "Tutors can add their subjects"
on public.tutor_subjects
for insert
to authenticated
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can update their subjects"
on public.tutor_subjects
for update
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
)
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can remove their subjects"
on public.tutor_subjects
for delete
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);


-- ============================================================
-- TUTOR SERVICES
-- ============================================================

create policy "Users can view active tutor services"
on public.tutor_services
for select
to authenticated
using (
  (
    is_active = true
    and exists (
      select 1
      from public.tutor_profiles tp
      where tp.id = tutor_id
        and tp.verification_status = 'approved'
    )
  )
  or (select private.is_service_owner(id))
  or (select private.is_admin())
);

create policy "Tutors can create services"
on public.tutor_services
for insert
to authenticated
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can update services"
on public.tutor_services
for update
to authenticated
using (
  (select private.is_service_owner(id))
  or (select private.is_admin())
)
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can delete services"
on public.tutor_services
for delete
to authenticated
using (
  (select private.is_service_owner(id))
  or (select private.is_admin())
);


-- ============================================================
-- SERVICE SUBJECTS
-- ============================================================

create policy "Users can view service subjects"
on public.tutor_service_subjects
for select
to authenticated
using (
  (select private.is_service_owner(service_id))
  or exists (
    select 1
    from public.tutor_services ts
    inner join public.tutor_profiles tp
      on tp.id = ts.tutor_id
    where ts.id = service_id
      and tp.verification_status = 'approved'
      and ts.is_active = true
  )
  or (select private.is_admin())
);

create policy "Tutors can add service subjects"
on public.tutor_service_subjects
for insert
to authenticated
with check (
  (select private.is_service_owner(service_id))
  or (select private.is_admin())
);

create policy "Tutors can update service subjects"
on public.tutor_service_subjects
for update
to authenticated
using (
  (select private.is_service_owner(service_id))
  or (select private.is_admin())
)
with check (
  (select private.is_service_owner(service_id))
  or (select private.is_admin())
);

create policy "Tutors can delete service subjects"
on public.tutor_service_subjects
for delete
to authenticated
using (
  (select private.is_service_owner(service_id))
  or (select private.is_admin())
);


-- ============================================================
-- TUTOR AVAILABILITY
-- ============================================================

create policy "Users can view tutor availability"
on public.tutor_availability
for select
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_id
      and tp.verification_status = 'approved'
  )
  or (select private.is_admin())
);

create policy "Tutors can create availability"
on public.tutor_availability
for insert
to authenticated
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can update availability"
on public.tutor_availability
for update
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
)
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can delete availability"
on public.tutor_availability
for delete
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);


-- ============================================================
-- TUTOR UNAVAILABILITY
-- ============================================================

create policy "Users can view tutor blocked times"
on public.tutor_unavailability
for select
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_id
      and tp.verification_status = 'approved'
  )
  or (select private.is_admin())
);

create policy "Tutors can create blocked times"
on public.tutor_unavailability
for insert
to authenticated
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can update blocked times"
on public.tutor_unavailability
for update
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
)
with check (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);

create policy "Tutors can delete blocked times"
on public.tutor_unavailability
for delete
to authenticated
using (
  (select private.is_tutor_owner(tutor_id))
  or (select private.is_admin())
);


-- ============================================================
-- LEARNING REQUESTS
-- ============================================================

create policy "Users can view their learning requests"
on public.learning_requests
for select
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Users can create learning requests"
on public.learning_requests
for insert
to authenticated
with check (
  user_id = (select auth.uid())
);

create policy "Users can update their learning requests"
on public.learning_requests
for update
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
)
with check (
  user_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Users can delete their learning requests"
on public.learning_requests
for delete
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
);


-- ============================================================
-- BOOKINGS
-- ============================================================

create policy "Booking members can view bookings"
on public.bookings
for select
to authenticated
using (
  (select private.is_booking_member(id))
  or (select private.is_admin())
);

create policy "Users can create valid bookings"
on public.bookings
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (select private.can_create_booking(tutor_id, service_id))
);

create policy "Admins can update bookings"
on public.bookings
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete bookings"
on public.bookings
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- BOOKING PARTICIPANTS
-- ============================================================

create policy "Booking members can view participants"
on public.booking_participants
for select
to authenticated
using (
  (select private.is_booking_member(booking_id))
  or (select private.is_admin())
);

create policy "Users can join accessible bookings"
on public.booking_participants
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (select private.is_booking_member(booking_id))
);

create policy "Admins can update participants"
on public.booking_participants
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can remove participants"
on public.booking_participants
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- SESSIONS
-- ============================================================

create policy "Booking members can view sessions"
on public.sessions
for select
to authenticated
using (
  (select private.is_booking_member(booking_id))
  or (select private.is_admin())
);

create policy "Admins can create sessions"
on public.sessions
for insert
to authenticated
with check (
  (select private.is_admin())
);

create policy "Admins can update sessions"
on public.sessions
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete sessions"
on public.sessions
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- PAYMENTS
-- ============================================================

create policy "Booking members can view payments"
on public.payments
for select
to authenticated
using (
  (select private.is_booking_member(booking_id))
  or (select private.is_admin())
);

create policy "Admins can create payments"
on public.payments
for insert
to authenticated
with check (
  (select private.is_admin())
);

create policy "Admins can update payments"
on public.payments
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete payments"
on public.payments
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- CANCELLATIONS
-- ============================================================

create policy "Booking members can view cancellations"
on public.cancellation_records
for select
to authenticated
using (
  (select private.is_booking_member(booking_id))
  or (select private.is_admin())
);

create policy "Admins can create cancellations"
on public.cancellation_records
for insert
to authenticated
with check (
  (select private.is_admin())
);

create policy "Admins can update cancellations"
on public.cancellation_records
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete cancellations"
on public.cancellation_records
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- REVIEWS
-- ============================================================

create policy "Authenticated users can view published reviews"
on public.reviews
for select
to authenticated
using (
  status = 'published'
  or reviewer_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Users can create eligible reviews"
on public.reviews
for insert
to authenticated
with check (
  reviewer_id = (select auth.uid())
  and (select private.can_review_booking(booking_id))
  and (select private.booking_tutor_matches(booking_id, tutor_id))
);

create policy "Review authors can update their reviews"
on public.reviews
for update
to authenticated
using (
  reviewer_id = (select auth.uid())
  or (select private.is_admin())
)
with check (
  reviewer_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Admins can delete reviews"
on public.reviews
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- CONVERSATIONS
-- ============================================================

create policy "Conversation members can view conversations"
on public.conversations
for select
to authenticated
using (
  (select private.is_conversation_member(id))
  or (select private.is_admin())
);

create policy "Booking members can create conversations"
on public.conversations
for insert
to authenticated
with check (
  booking_id is null
  or (select private.is_booking_member(booking_id))
);

create policy "Admins can update conversations"
on public.conversations
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete conversations"
on public.conversations
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- CONVERSATION PARTICIPANTS
-- ============================================================

create policy "Conversation members can view participants"
on public.conversation_participants
for select
to authenticated
using (
  (select private.is_conversation_member(conversation_id))
  or (select private.is_admin())
);

create policy "Users can add themselves to conversations"
on public.conversation_participants
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and (
    (select private.is_conversation_member(conversation_id))
    or (select private.is_admin())
  )
);

create policy "Admins can update conversation participants"
on public.conversation_participants
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete conversation participants"
on public.conversation_participants
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- MESSAGES
-- ============================================================

create policy "Conversation members can view messages"
on public.messages
for select
to authenticated
using (
  (select private.is_conversation_member(conversation_id))
  or (select private.is_admin())
);

create policy "Conversation members can send messages"
on public.messages
for insert
to authenticated
with check (
  sender_id = (select auth.uid())
  and (select private.is_conversation_member(conversation_id))
);

create policy "Admins can update messages"
on public.messages
for update
to authenticated
using (
  (select private.is_admin())
)
with check (
  (select private.is_admin())
);

create policy "Admins can delete messages"
on public.messages
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- NOTIFICATIONS
-- ============================================================

create policy "Users can view their notifications"
on public.notifications
for select
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Users can update their notifications"
on public.notifications
for update
to authenticated
using (
  user_id = (select auth.uid())
  or (select private.is_admin())
)
with check (
  user_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Admins can create notifications"
on public.notifications
for insert
to authenticated
with check (
  (select private.is_admin())
);

create policy "Admins can delete notifications"
on public.notifications
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- REPORTS
-- ============================================================

create policy "Users can view their reports"
on public.reports
for select
to authenticated
using (
  reporter_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Users can create reports"
on public.reports
for insert
to authenticated
with check (
  reporter_id = (select auth.uid())
);

create policy "Users can update their own open reports"
on public.reports
for update
to authenticated
using (
  (
    reporter_id = (select auth.uid())
    and status = 'open'
  )
  or (select private.is_admin())
)
with check (
  reporter_id = (select auth.uid())
  or (select private.is_admin())
);

create policy "Admins can delete reports"
on public.reports
for delete
to authenticated
using (
  (select private.is_admin())
);


-- ============================================================
-- EARNINGS LEDGER
-- ============================================================

create policy "Tutors can view their earnings"
on public.earnings_ledger
for select
to authenticated
using (
  (select private.is_admin())
  or exists (
    select 1
    from public.tutor_profiles tp
    where tp.id = tutor_id
      and tp.user_id = (select auth.uid())
  )
);


-- ============================================================
-- AUDIT LOG
-- ============================================================

create policy "Admins can view audit logs"
on public.audit_logs
for select
to authenticated
using (
  (select private.is_admin())
);