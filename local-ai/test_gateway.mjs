#!/usr/bin/env node
// Static defensive checks for the undeployed Supabase gateway.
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
 'tkz_tutor_claim_quota',
 'TAMBO_INFERENCE_TOKEN',
 'TAMBO_INFERENCE_URL',
 'endpoint.protocol!=="https:"'
]) {
  assert.ok(source.includes(keyword), 'Missing required gateway boundary: '+keyword);
}
assert.ok(!source.includes('rows.length!==1'),'Do not require students to have only one enrollment');
assert.ok(!source.includes('localhost:8766'),'Never forward directly to an on-device worker');
console.log('PASS: Undeployed gateway has verified-user, profile, enrolled-course, quota and HTTPS checks.');
console.log('WARNING: Static checks alone do not establish that Supabase auth or inference hosting is secure.');
