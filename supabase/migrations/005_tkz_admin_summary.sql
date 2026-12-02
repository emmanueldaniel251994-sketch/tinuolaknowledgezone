-- Read-only dashboard statistics exposed only through administrator identity.
-- Routine uses caller identity and cannot be used for updates.
create or replace function public.tkz_admin_summary()
returns jsonb language plpgsql stable security definer
set search_path = ''
as $$
declare
 result jsonb;
begin
 if (select auth.uid()) is null or not tkz_private.is_admin() then
   raise exception 'Not authorised for TKZ administration' using errcode='42501';
 end if;
 select jsonb_build_object(
   'learners',(select count(*) from public.tkz_profiles where role='learner'),
   'pending',(select count(*) from public.tkz_profiles where role='learner' and approval_status='pending'),
   'approved',(select count(*) from public.tkz_profiles where role='learner' and approval_status='approved'),
   'enrollments',(select count(*) from public.tkz_enrollments),
   'weeks_completed',(select count(*) from public.tkz_progress where completed)
 ) into result;
 return result;
end;
$$;
revoke all on function public.tkz_admin_summary() from public,anon,authenticated;
grant execute on function public.tkz_admin_summary() to authenticated;
