#!/usr/bin/env node
// Static defensive checks for the deployed, deliberately disabled Supabase gateway.
// These do NOT replace security audit or end-to-end authentication tests.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../supabase/functions/tambo-school-gateway/index.ts', import.meta.url),'utf8');
for(const keyword of [
 'db.auth.getUser(token)',
 '.from("tkz_profiles")',
 'p.guardian_approval_recorded!==true',
 '.from("tkz_enrollments")',
 '.eq("course_id",selected)',
 '.maybeSingle()',
 'input.courseId',
 'tkz_tutor_reserve_quota',
 'tkz_tutor_finish_quota',
 'SUPABASE_SERVICE_ROLE_KEY',
 'p_reservation_id:reservation',
 'TAMBO_INFERENCE_TOKEN',
 'TAMBO_INFERENCE_URL',
 'TAMBO_INFERENCE_HOST',
 'TAMBO_STUDENT_AI_ENABLED',
 '!studentAIEnabled(Deno.env.get("TAMBO_STUDENT_AI_ENABLED"))',
 'trustedInferenceEndpoint(target,trustedHost)',
 'quotaErrorResponse(reserveErr?.message)'
]) {
  assert.ok(source.includes(keyword), 'Missing required gateway boundary: '+keyword);
}
assert.ok(!source.includes('tkz_tutor_claim_quota'),'Do not charge attempts without a refund path');
assert.ok(!source.includes('rows.length!==1'),'Do not require students to have only one enrollment');
assert.ok(!source.includes('localhost:8766'),'Never forward directly to an on-device worker');
console.log('PASS: Gateway uses tested policy helpers, enrolled-user quota and server-only release gate.');
console.log('WARNING: Static checks alone do not establish that Supabase auth or inference hosting is secure.');

const migration=fs.readFileSync(new URL('../supabase/migrations/20261205_tambo_inference_reservations.sql',import.meta.url),'utf8');
for(const term of [
 'tkz_private.tambo_inference_reservations',
 'public.tkz_tutor_reserve_quota',
 'public.tkz_tutor_finish_quota',
 "grant execute on function public.tkz_tutor_reserve_quota(text) to authenticated",
 "grant execute on function public.tkz_tutor_finish_quota(uuid, boolean) to service_role",
 "from public, anon, authenticated",
 "request.jwt.claim.role",
 "greatest(request_count - 1, 0)"
]){
  assert.ok(migration.includes(term), 'Missing quota migration boundary: '+term);
}
console.log('PASS: Quota reservation, restricted finalization, and refund path appear in draft migration.');

const policy=fs.readFileSync(new URL('../supabase/functions/tambo-school-gateway/policy.ts',import.meta.url),'utf8');
for(const marker of ['studentAIEnabled(', 'trustedInferenceEndpoint(', 'quotaErrorResponse(', 'url.protocol !== "https:"','url.hostname !== host']){
  assert.ok(policy.includes(marker),'Missing pure policy check: '+marker);
}
