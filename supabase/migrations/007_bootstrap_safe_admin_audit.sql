-- Bootstrap-safe audit: privileged SQL-editor actions have no auth.uid().
-- Keep the audit row, but make the actor nullable and explicitly label it as
-- a privileged database operation (never impersonate the learner).
alter table public.tkz_admin_reviews
alter column actor_id drop not null;

create or replace function tkz_private.record_approval_change()
returns trigger language plpgsql security definer set search_path=''
as $$
declare
  v_actor uuid := (select auth.uid());
begin
 if new.approval_status is distinct from old.approval_status then
  insert into public.tkz_admin_reviews(actor_id,learner_id,action,evidence_ref)
  values (
    v_actor,
    new.id,
    case when new.approval_status='approved' then 'approve'
         when new.approval_status='suspended' then 'suspend'
         else 'reopen' end,
    case when v_actor is null then 'Privileged database action - see project audit logs'
         else 'TKZ administrator dashboard review' end
  );
 end if;
 return new;
end;
$$;
revoke all on function tkz_private.record_approval_change()
from public,anon,authenticated;