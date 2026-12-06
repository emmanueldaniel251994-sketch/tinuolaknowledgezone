-- DRAFT ONLY: do not apply to production until reviewed and tested in a staging DB.
-- Reservation accounting for free-first TKZ AI (Groq or self-hosted).
-- School pilot: fixed server-side cap of 5 daily questions per learner (UTC).
-- Existing tutor function remains unchanged; it still has its own legacy limit.
-- Requires gen_random_uuid() (available on supported Supabase PostgreSQL).
create schema if not exists tkz_private;
create table if not exists tkz_private.tambo_inference_reservations (
    id uuid primary key default gen_random_uuid(),
    learner_id uuid not null references auth.users(id) on delete cascade,
    course_id text not null,
    usage_date date not null,
    status text not null default 'reserved'
      check (status in ('reserved','completed','refunded')),
    created_at timestamptz not null default now(),
    finished_at timestamptz
);
create index if not exists tambo_inference_reservations_learner_status_idx
    on tkz_private.tambo_inference_reservations (learner_id, status, created_at);

-- Functions run with creator privileges. Auth checks and execute grants are essential.
create or replace function public.tkz_tutor_reserve_quota(p_course_id text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_user uuid := auth.uid();
  v_date date := (now() at time zone 'UTC')::date;
  v_id uuid;
  v_count integer;
  v_stale record;
begin
  if v_user is null or not exists (
    select 1 from public.tkz_profiles p
    join public.tkz_enrollments e on e.user_id = p.id
    where p.id = v_user and p.role = 'learner'
      and p.approval_status = 'approved'
      and p.guardian_approval_recorded = true
      and e.course_id = p_course_id
  ) then
    raise exception 'Tutor access denied for this learner or course';
  end if;

  -- Serialize reservations/cancellations for each learner. Do not use
  -- untrusted course IDs or a global lock (which would block all students).
  perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_user::text, 0));

  -- Release abandoned in-flight reservations for THIS learner, older than 5 min.
  -- A late model completion after the expiration cannot resurrect a refund.
  for v_stale in
    update tkz_private.tambo_inference_reservations r
       set status = 'refunded', finished_at = now()
     where r.learner_id = v_user and r.status = 'reserved'
       and r.created_at < now() - interval '5 minutes'
    returning r.usage_date
  loop
    update public.tkz_tutor_daily_usage
       set request_count = greatest(request_count - 1, 0)
     where learner_id = v_user and usage_date = v_stale.usage_date;
  end loop;

  insert into public.tkz_tutor_daily_usage (learner_id, usage_date, request_count)
    values (v_user, v_date, 1)
  on conflict (learner_id, usage_date) do update
     set request_count = public.tkz_tutor_daily_usage.request_count + 1
   where public.tkz_tutor_daily_usage.request_count < 5
  returning request_count into v_count;
  if v_count is null then
    raise exception 'Daily Tambo Study Partner limit reached (5 questions per day)';
  end if;
  insert into tkz_private.tambo_inference_reservations
      (learner_id, course_id, usage_date)
  values (v_user, p_course_id, v_date)
  returning id into v_id;
  return v_id;
end;
$fn$;

-- Call ONLY from the Edge Function using service_role after server-side JWT
-- and enrollment authorization. Students cannot arbitrarily finalize or refund.
create or replace function public.tkz_tutor_finish_quota(
    p_reservation_id uuid, p_success boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_usage tkz_private.tambo_inference_reservations%rowtype;
begin
  if current_setting('request.jwt.claim.role', true) is distinct from 'service_role' then
    raise exception 'Server authorization required';
  end if;
  if p_success is null then
    raise exception 'Completion status required';
  end if;
  -- Lock the learner before inspecting the reservation so cancel and reserve
  -- operations cannot race each other.
  select r.* into v_usage from tkz_private.tambo_inference_reservations r
   where r.id = p_reservation_id;
  if not found then return false; end if;
  perform pg_catalog.pg_advisory_xact_lock(
      pg_catalog.hashtextextended(v_usage.learner_id::text, 0));
  select r.* into v_usage from tkz_private.tambo_inference_reservations r
   where r.id = p_reservation_id for update;
  if v_usage.status <> 'reserved' then return false; end if;
  update tkz_private.tambo_inference_reservations
     set status = case when p_success then 'completed' else 'refunded' end,
         finished_at = now()
   where id = p_reservation_id;
  if not p_success then
    update public.tkz_tutor_daily_usage
       set request_count = greatest(request_count - 1, 0)
     where learner_id = v_usage.learner_id and usage_date = v_usage.usage_date;
  end if;
  return true;
end;
$fn$;

revoke all on function public.tkz_tutor_reserve_quota(text) from public, anon;
grant execute on function public.tkz_tutor_reserve_quota(text) to authenticated;
revoke all on function public.tkz_tutor_finish_quota(uuid, boolean) from public, anon, authenticated;
grant execute on function public.tkz_tutor_finish_quota(uuid, boolean) to service_role;
revoke all on schema tkz_private from public, anon, authenticated;
revoke all on table tkz_private.tambo_inference_reservations from public, anon, authenticated;

-- Staging validation after applying:
-- select has_function_privilege('anon','public.tkz_tutor_reserve_quota(text)','EXECUTE') = false;
-- select has_function_privilege('authenticated','public.tkz_tutor_reserve_quota(text)','EXECUTE') = true;
-- select has_function_privilege('authenticated','public.tkz_tutor_finish_quota(uuid,boolean)','EXECUTE') = false;
-- select has_function_privilege('service_role','public.tkz_tutor_finish_quota(uuid,boolean)','EXECUTE') = true;
-- Verify rollback/refund and concurrency behavior with nonproduction test users.
