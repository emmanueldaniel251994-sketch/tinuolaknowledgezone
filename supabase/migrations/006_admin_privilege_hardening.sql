-- Replace publicly executable privileged admin RPCs with narrowly granted column updates.
revoke all on function public.tkz_admin_review_learner(uuid,text,text) from public,anon,authenticated;
revoke all on function public.tkz_admin_summary() from public,anon,authenticated;
drop function if exists public.tkz_admin_review_learner(uuid,text,text);
drop function if exists public.tkz_admin_summary();
grant update(approval_status) on public.tkz_profiles to authenticated;
create policy "TKZ admin can change learner approval status"
on public.tkz_profiles for update to authenticated
using ((select tkz_private.is_admin()) and role='learner' and id <> (select auth.uid()))
with check ((select tkz_private.is_admin()) and role='learner'
and id <> (select auth.uid())
and (approval_status <> 'approved' or guardian_approval_recorded = true));
create or replace function tkz_private.record_approval_change()
returns trigger language plpgsql security definer set search_path=''
as $$
begin
 if new.approval_status is distinct from old.approval_status then
  insert into public.tkz_admin_reviews(actor_id,learner_id,action,evidence_ref)
  values ((select auth.uid()),new.id,
    case when new.approval_status='approved' then 'approve'
         when new.approval_status='suspended' then 'suspend'
         else 'reopen' end,
    'Verified in TKZ admin dashboard');
 end if;
 return new;
end;
$$;
revoke all on function tkz_private.record_approval_change() from public,anon,authenticated;
drop trigger if exists tkz_approval_audit on public.tkz_profiles;
create trigger tkz_approval_audit after update of approval_status on public.tkz_profiles
for each row execute function tkz_private.record_approval_change();