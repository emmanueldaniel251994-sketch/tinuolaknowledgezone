-- TKZ security hardening: revoke default broad Postgres privileges.
-- Applied to Supabase project nvaczxclpoyjzjjqsldw.
-- RLS policies still independently enforce ownership and school approval.
revoke all privileges on table public.tkz_profiles, public.tkz_enrollments, public.tkz_progress
from public, anon, authenticated;
grant select on table public.tkz_profiles to authenticated;
grant select, insert on table public.tkz_enrollments to authenticated;
grant select, insert, update on table public.tkz_progress to authenticated;
