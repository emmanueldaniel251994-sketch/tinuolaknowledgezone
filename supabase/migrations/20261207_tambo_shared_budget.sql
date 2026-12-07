-- DRAFT: stage and test before production activation.
-- Conservative accounting units, not exact provider token measurements.
-- Never refund a dispatched attempt: failed upstream calls can consume tokens.
create schema if not exists tkz_private;
create table if not exists tkz_private.tambo_groq_daily_budget (
  usage_date date primary key,
  attempts integer not null check (attempts between 0 and 150),
  reserved_units integer not null check (reserved_units between 0 and 180000)
);
revoke all on schema tkz_private from public, anon, authenticated;
revoke all on table tkz_private.tambo_groq_daily_budget from public, anon, authenticated;

create or replace function public.tkz_groq_reserve_shared_budget()
returns boolean
language plpgsql
security definer
set search_path = ''
as $fn$
declare
  v_date date := (now() at time zone 'UTC')::date;
  v_attempts integer;
begin
  -- Only the trusted gateway may invoke this function.
  insert into tkz_private.tambo_groq_daily_budget (usage_date, attempts, reserved_units)
  values (v_date, 1, 1200)
  on conflict (usage_date) do update
    set attempts = tkz_private.tambo_groq_daily_budget.attempts + 1,
        reserved_units = tkz_private.tambo_groq_daily_budget.reserved_units + 1200
    where tkz_private.tambo_groq_daily_budget.attempts < 150
      and tkz_private.tambo_groq_daily_budget.reserved_units <= 178800
  returning attempts into v_attempts;
  return v_attempts is not null;
end;
$fn$;
revoke all on function public.tkz_groq_reserve_shared_budget() from public, anon, authenticated;
grant execute on function public.tkz_groq_reserve_shared_budget() to service_role;

-- Integration contract: invoke via service-role client after learner reservation
-- and immediately before every Groq dispatch; deny on false or RPC error.
-- Refund learner reservation on denial, never refund shared dispatch budget.
-- No retries without a new shared reservation.
-- Validate actual provider token usage and reset windows before enabling.
-- This does not implement a per-minute provider limiter or guarantee provider quota.
-- Staging tests: privilege checks, 150 successful reservations, 151st denied,
-- concurrent calls cannot exceed caps, and independent UTC day rollover.
