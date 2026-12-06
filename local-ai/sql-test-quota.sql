\set ON_ERROR_STOP on
-- Execute against an ephemeral CI PostgreSQL database only.
do $$
begin
 if has_function_privilege('anon','public.tkz_tutor_reserve_quota(text)','EXECUTE') then
  raise exception 'anon must not be permitted to reserve';
 end if;
 if has_function_privilege('authenticated','public.tkz_tutor_finish_quota(uuid,boolean)','EXECUTE') then
  raise exception 'student must not be permitted to finalize';
 end if;
 if not has_function_privilege('authenticated','public.tkz_tutor_reserve_quota(text)','EXECUTE') then
  raise exception 'signed-in learner cannot reserve';
 end if;
end $$;

select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
set role authenticated;
select public.tkz_tutor_reserve_quota('coding-software-development') as rid \gset
reset role;

do $$
begin
 if (select request_count from public.tkz_tutor_daily_usage where learner_id='11111111-1111-4111-8111-111111111111') <> 1
 then raise exception 'reservation did not debit usage'; end if;
end $$;

set role service_role;
select set_config('request.jwt.claim.role','service_role',false);
select public.tkz_tutor_finish_quota(:'rid'::uuid,false) as refunded \gset
reset role;
\if :refunded
\else
\echo Expected refund to return true
\quit 1
\endif

do $$
begin
 if (select request_count from public.tkz_tutor_daily_usage where learner_id='11111111-1111-4111-8111-111111111111') <> 0
 then raise exception 'failed inference did not refund usage'; end if;
end $$;

set role service_role;
select public.tkz_tutor_finish_quota(:'rid'::uuid,false) as duplicated \gset
reset role;
\if :duplicated
\echo Duplicate refund improperly accepted
\quit 1
\endif

set role authenticated;
select public.tkz_tutor_reserve_quota('coding-software-development') as success_id \gset
reset role;
set role service_role;
select public.tkz_tutor_finish_quota(:'success_id'::uuid,true) as completed \gset
reset role;
\if :completed
\else
\echo Successful inference was not finalized
\quit 1
\endif

do $$
begin
 if (select request_count from public.tkz_tutor_daily_usage where learner_id='11111111-1111-4111-8111-111111111111') <> 1
 then raise exception 'completed inference should retain its debit'; end if;
end $$;

-- Pending learners must be rejected even if enrolled.
select set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',false);
set role authenticated;
do $$
begin
 perform public.tkz_tutor_reserve_quota('coding-software-development');
 raise exception 'pending learner unexpectedly succeeded';
exception when others then
 if sqlerrm not like 'Tutor access denied%' then raise; end if;
end $$;
reset role;

-- Approved learner cannot reserve an unselected course.
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
set role authenticated;
do $$
begin
 perform public.tkz_tutor_reserve_quota('not-enrolled');
 raise exception 'unauthorized course unexpectedly succeeded';
exception when others then
 if sqlerrm not like 'Tutor access denied%' then raise; end if;
end $$;

-- Four additional reserved requests + one completed request = five charged.
do $$
declare i integer;
begin
 for i in 1..4 loop
  perform public.tkz_tutor_reserve_quota('coding-software-development');
 end loop;
 begin
  perform public.tkz_tutor_reserve_quota('coding-software-development');
  raise exception 'Daily limit unexpectedly exceeded';
 exception when others then
  if sqlerrm not like 'Daily Tambo Study Partner limit%' then raise; end if;
 end;
end $$;
reset role;
do $$
begin
 if (select request_count from public.tkz_tutor_daily_usage where learner_id='11111111-1111-4111-8111-111111111111') <> 5
 then raise exception 'daily cap was not enforced at five'; end if;
end $$;

-- A failed request must regain a seat even at the five-question cap.
-- Finalize a pending reservation as failed and verify the learner can reserve again.
select set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',false);
set role service_role;
select set_config('request.jwt.claim.role','service_role',false);
select public.tkz_tutor_finish_quota(
  (select id from tkz_private.tambo_inference_reservations
   where learner_id='11111111-1111-4111-8111-111111111111'
     and status='reserved' order by created_at desc limit 1),false
) as cap_refund \gset
reset role;
\if :cap_refund
\else
\echo Expected a pending quota refund to succeed
\quit 1
\endif
do $$
begin
 if (select request_count from public.tkz_tutor_daily_usage where learner_id='11111111-1111-4111-8111-111111111111') <> 4
 then raise exception 'refund at daily cap did not restore available attempt'; end if;
end $$;
set role authenticated;
select public.tkz_tutor_reserve_quota('coding-software-development') as restored_id \gset
reset role;
do $$
begin
 if (select request_count from public.tkz_tutor_daily_usage where learner_id='11111111-1111-4111-8111-111111111111') <> 5
 then raise exception 'learner could not reuse a refunded attempt'; end if;
end $$;

\echo PASS: isolated PostgreSQL quota migration, approval, course access, reserve/refund, idempotency and 5/day cap
