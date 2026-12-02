-- Prevent admin approval from manufacturing guardian permission.
-- Guardian approval must be checked and recorded by separately authorised school officers
-- through a verified, privileged operational process.
create or replace function public.tkz_admin_review_learner(
 p_learner_id uuid, p_action text, p_evidence_ref text
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
 v_admin uuid := (select auth.uid());
 v_guardian_confirmed boolean;
begin
 if v_admin is null or not tkz_private.is_admin() then
   raise exception 'Not authorised for TKZ administration' using errcode='42501';
 end if;
 if p_action not in ('approve','suspend','reopen') then
   raise exception 'Invalid action';
 end if;
 if p_evidence_ref is null or char_length(trim(p_evidence_ref)) not between 8 and 120 then
   raise exception 'A verification reference of 8-120 characters is required';
 end if;
 if p_learner_id = v_admin then
   raise exception 'Administrators cannot change their own account';
 end if;
 select p.guardian_approval_recorded into v_guardian_confirmed
 from public.tkz_profiles p
 where p.id=p_learner_id and p.role='learner' for update;
 if not found then raise exception 'Learner not found'; end if;
 if p_action='approve' then
   if not v_guardian_confirmed then
     raise exception 'Guardian approval has not been independently recorded';
   end if;
   update public.tkz_profiles set approval_status='approved'
   where id=p_learner_id and role='learner';
 elsif p_action='suspend' then
   update public.tkz_profiles set approval_status='suspended'
   where id=p_learner_id and role='learner';
 else
   update public.tkz_profiles set approval_status='pending'
   where id=p_learner_id and role='learner';
 end if;
 insert into public.tkz_admin_reviews(actor_id,learner_id,action,evidence_ref)
 values(v_admin,p_learner_id,p_action,trim(p_evidence_ref));
end;
$$;
revoke all on function public.tkz_admin_review_learner(uuid,text,text)
 from public, anon, authenticated;
grant execute on function public.tkz_admin_review_learner(uuid,text,text) to authenticated;
