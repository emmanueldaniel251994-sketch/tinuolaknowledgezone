-- TKZ learner portal — Supabase PostgreSQL schema (migration 001).
-- Run in the Supabase SQL Editor. Do not place secret/service_role keys on the website.
-- Enrollment and progress belong to the authenticated learner; no teacher/admin
-- role is self-assignable from a browser or Auth user metadata.
create table if not exists public.tkz_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Learner' check (char_length(display_name) between 1 and 80),
  role text not null default 'learner' check (role in ('learner','instructor','admin')),
  approval_status text not null default 'pending' check (approval_status in ('pending','approved','suspended')),
  guardian_approval_recorded boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.tkz_profiles enable row level security;
create policy "Read only my profile" on public.tkz_profiles for select to authenticated
using ((select auth.uid()) = id);
-- Deliberately no browser INSERT, UPDATE or DELETE policy for profiles.
-- Account approval and guardian-consent verification are administrator operations.

create schema if not exists tkz_private;
revoke all on schema tkz_private from public, anon, authenticated;

create or replace function tkz_private.tkz_create_profile()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.tkz_profiles (id, display_name)
  values (new.id, 'Learner')
  on conflict (id) do nothing;
  return new;
end;
$$;
revoke all on function tkz_private.tkz_create_profile() from public, anon, authenticated;
drop trigger if exists tkz_on_auth_created on auth.users;
create trigger tkz_on_auth_created
after insert on auth.users
for each row execute function tkz_private.tkz_create_profile();

-- Backfill accounts created before this migration, but keep them pending.
insert into public.tkz_profiles (id)
select id from auth.users
on conflict (id) do nothing;

create table if not exists public.tkz_enrollments (
  user_id uuid not null references public.tkz_profiles(id) on delete cascade,
  course_id text not null check (course_id in (
    'coding-software-development','web-design-development','artificial-intelligence',
    'cybersecurity','mobile-app-development','digital-marketing',
    'data-analysis-fundamentals','data-science','digital-entrepreneurship'
  )),
  enrolled_at timestamptz not null default now(),
  primary key (user_id, course_id)
);
alter table public.tkz_enrollments enable row level security;
create policy "Read my enrollments" on public.tkz_enrollments for select to authenticated
using ((select auth.uid()) = user_id);
create policy "Approved learner can enroll self" on public.tkz_enrollments for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.tkz_profiles p
    where p.id = (select auth.uid())
      and p.approval_status = 'approved'
      and p.guardian_approval_recorded = true
      and p.role = 'learner'
  )
);
-- A student cannot delete another student's enrollment or bypass approval.
create table if not exists public.tkz_progress (
  user_id uuid not null,
  course_id text not null,
  week_number smallint not null check (week_number between 1 and 12),
  completed boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (user_id, course_id, week_number),
  constraint tkz_progress_enrollment foreign key (user_id,course_id)
    references public.tkz_enrollments(user_id,course_id) on delete cascade
);
alter table public.tkz_progress enable row level security;
create policy "Read my progress" on public.tkz_progress for select to authenticated
using ((select auth.uid()) = user_id);
create policy "Approved learner can add own progress" on public.tkz_progress for insert to authenticated
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.tkz_profiles p where p.id=(select auth.uid())
      and p.role='learner' and p.approval_status='approved'
      and p.guardian_approval_recorded
  )
);
create policy "Approved learner can update own progress" on public.tkz_progress for update to authenticated
using ((select auth.uid()) = user_id)
with check (
  (select auth.uid()) = user_id
  and exists (
    select 1 from public.tkz_profiles p where p.id=(select auth.uid())
      and p.role='learner' and p.approval_status='approved'
      and p.guardian_approval_recorded
  )
);
-- No DELETE policy: learners can toggle completed to false using UPDATE.
create index if not exists tkz_progress_user_course_idx on public.tkz_progress(user_id,course_id);

-- Revoke unnecessary API privileges, then grant only operations used by portal.
revoke all on public.tkz_profiles, public.tkz_enrollments, public.tkz_progress from anon;
grant select on public.tkz_profiles to authenticated;
grant select,insert on public.tkz_enrollments to authenticated;
grant select,insert,update on public.tkz_progress to authenticated;

-- Example school-authorised approval: replace UUID with actual account ID only
-- AFTER validating guardian permission and school enrolment outside the website.
-- update public.tkz_profiles set display_name='Approved learner',
--   guardian_approval_recorded=true, approval_status='approved'
-- where id='00000000-0000-0000-0000-000000000000';
