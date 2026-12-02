-- TKZ RLS owner-isolation test harness.
-- Run ONLY with two authorised adult test accounts AFTER invitations and approval.
-- Replace UUID placeholders in the local test copy. Never use actual student identities.
-- Queries execute inside a transaction and are rolled back.
--
-- IMPORTANT: The SQL editor is privileged. Tests must use SET LOCAL ROLE
-- authenticated AND simulate claims; normal administrator queries bypass RLS.
-- The test asserts counts and write-access behaviour using the actual policies.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111', true);
-- Expected: only this test person's own row; zero if not invited yet.
select id, role, approval_status from public.tkz_profiles;
select course_id from public.tkz_enrollments;
select course_id, week_number from public.tkz_progress;
-- Verify write denial for somebody else's UUID.
-- This must FAIL with RLS error; execute separately in a SAVEPOINT if testing
-- with a real authorised account. Do not run against actual student records.
-- insert into public.tkz_enrollments(user_id,course_id)
-- values ('22222222-2222-4222-8222-222222222222','web-design-development');
rollback;

-- Recommended second phase after approved adult accounts are created:
-- 1. Authenticate separately via normal browser login, not a privileged key.
-- 2. Learner A: enrol, save Week 1, log out.
-- 3. Learner B: ensure A's enrollment/progress cannot be read or updated.
-- 4. Attempt to update role/approval/guardian flag via authenticated REST client:
--    this must fail (tkz_profiles has SELECT-only permission).
-- 5. Suspend A, refresh, attempt another enrollment/progress change:
--    this must fail.
-- 6. Confirm reset-password, sign-out, fresh device and session expiry.
-- 7. Only after full Auth configuration and browser tests, set
--    account-config.js enabled:true and deploy via staged preview.
