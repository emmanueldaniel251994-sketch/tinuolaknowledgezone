-- TKZ administrator panel: verified adults only.
-- No account is promoted automatically. Initial administrator must be approved
-- manually by school management and verified by Supabase Auth identity.
create or replace function tkz_private.is_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.tkz_profiles p
    where p.id = (select auth.uid())
      and p.role = 'admin'
      and p.approval_status = 'approved'
  )
$$;
revoke all on function tkz_private.is_admin() from public, anon, authenticated;
grant usage on schema tkz_private to authenticated;
grant execute on function tkz_private.is_admin() to authenticated;

create policy "TKZ admin can read profiles" on public.tkz_profiles
  for select to authenticated
  using ((select tkz_private.is_admin()));
create policy "TKZ admin can read enrollments" on public.tkz_enrollments
  for select to authenticated
  using ((select tkz_private.is_admin()));
create policy "TKZ admin can read progress" on public.tkz_progress
  for select to authenticated
  using ((select tkz_private.is_admin()));

-- Review history is not writable by browser sessions.
create table if not exists public.tkz_admin_reviews(
  id bigint generated always as identity primary key,
  actor_id uuid not null references auth.users(id),
  learner_id uuid not null references auth.users(id),
  action text not null check (action in ('approve','suspend','reopen')),
  evidence_ref text not null check (char_length(evidence_ref) between 8 and 120),
  created_at timestamptz not null default now()
);
alter table public.tkz_admin_reviews enable row level security;
revoke all privileges on public.tkz_admin_reviews from public, anon, authenticated;
grant select on public.tkz_admin_reviews to authenticated;
create policy "Admin can read reviews" on public.tkz_admin_reviews
  for select to authenticated using ((select tkz_private.is_admin()));

-- Narrow, auditable RPC: rejects anonymous/non-admin sessions and role changes.
create or replace function public.tkz_admin_review_learner(
 p_learner_id uuid, p_action text, p_evidence_ref text
)
returns void
language plpgsql security definer
set search_path = ''
as $$
declare
  v_admin uuid := (select auth.uid());
  v_status text;
begin
  if v_admin is null or not tkz_private.is_admin() then
    raise exception 'Not authorised for TKZ administration' using errcode='42501';
  end if;
  if p_action not in ('approve','suspend','reopen') then
    raise exception 'Invalid action';
  end if;
  if p_evidence_ref is null or char_length(trim(p_evidence_ref)) not between 8 and 120 then
    raise exception 'An internal verification reference of 8-120 characters is required';
  end if;
  if p_learner_id = v_admin then
    raise exception 'Administrators cannot change their own account';
  end if;
  -- Never allow administrator privileges to be reassigned or revoked by this RPC.
  select p.approval_status into v_status
    from public.tkz_profiles p where p.id=p_learner_id and p.role='learner'
    for update;
  if not found then raise exception 'Learner not found'; end if;
  if p_action='approve' then
    update public.tkz_profiles set
      approval_status='approved', guardian_approval_recorded=true
    where id=p_learner_id and role='learner';
  elsif p_action='suspend' then
    update public.tkz_profiles set approval_status='suspended'
    where id=p_learner_id and role='learner';
  else
    -- Reopened learner must pass approval again.
    update public.tkz_profiles set approval_status='pending'
    where id=p_learner_id and role='learner';
  end if;
  insert into public.tkz_admin_reviews(actor_id,learner_id,action,evidence_ref)
   values (v_admin,p_learner_id,p_action,trim(p_evidence_ref));
end;
$$;
revoke all on function public.tkz_admin_review_learner(uuid,text,text)
  from public, anon, authenticated;
grant execute on function public.tkz_admin_review_learner(uuid,text,text)
  to authenticated;
