\set ON_ERROR_STOP on
-- CI ONLY: scratch database, synthetic users, no production data.
create extension if not exists pgcrypto;
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users (id uuid primary key);
create or replace function auth.uid() returns uuid language sql stable
as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
grant usage on schema auth to authenticated;
grant execute on function auth.uid() to authenticated;
create table public.tkz_profiles (
  id uuid primary key references auth.users(id),
  role text not null,
  approval_status text not null,
  guardian_approval_recorded boolean not null
);
create table public.tkz_enrollments (
  user_id uuid not null references auth.users(id),
  course_id text not null,
  primary key(user_id,course_id)
);
create table public.tkz_tutor_daily_usage (
  learner_id uuid not null references auth.users(id),
  usage_date date not null default ((now() at time zone 'UTC')::date),
  request_count integer not null default 0 check(request_count between 0 and 1000),
  primary key(learner_id,usage_date)
);
insert into auth.users values
 ('11111111-1111-4111-8111-111111111111'),
 ('22222222-2222-4222-8222-222222222222');
insert into public.tkz_profiles values
 ('11111111-1111-4111-8111-111111111111','learner','approved',true),
 ('22222222-2222-4222-8222-222222222222','learner','pending',false);
insert into public.tkz_enrollments values
 ('11111111-1111-4111-8111-111111111111','coding-software-development'),
 ('22222222-2222-4222-8222-222222222222','coding-software-development');
