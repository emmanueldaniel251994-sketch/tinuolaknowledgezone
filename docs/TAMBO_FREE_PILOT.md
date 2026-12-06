# Tambo free-first pilot — December 6, 2026

## Implementation state

The TKZ Supabase Edge Function `tambo-school-gateway` **version 5** now supports two explicitly selected private backends, through `TAMBO_AI_BACKEND`:

- `groq`: Free-tier pilot using a fixed Groq HTTPS Chat Completions endpoint and the `openai/gpt-oss-20b` model.
- `selfhost`: Previously tested token-protected Docker worker; requires a reviewed exact HTTPS inference hostname.

Unrecognized backend values fail closed. **Neither backend is enabled for students unless `TAMBO_STUDENT_AI_ENABLED` is precisely `true`. Leave this switch disabled.** The existing `tambo-study-partner` v4 API and current student-facing website were not modified.

The new free pilot requires `GROQ_API_KEY` set as a **private Supabase secret** and `TAMBO_AI_BACKEND=groq`. Never expose the key in JavaScript, GitHub or client code. Setting the backend/key alone does not release the tutor.

## Safeguards

Before any provider call, the gateway verifies the student's JWT, approved learner profile, recorded guardian permission, enrollment in the requested TKZ course and manual release flag. It reserves an attempt using `tkz_tutor_reserve_quota`, forwards a minimal course/week question and finalizes the attempt through a service-role-only refund path. Groq 429/busy/timeout failures should be **refunded** by the draft reservation/refund RPCs, if correctly installed and tested. The draft SQL migration **has not been applied to the production database**; it must be reviewed and tested in staging first.

Free-tier requests send students' question text to Groq; never include identifiers, passwords or guardian details. The prompt contains the selected course identifier and week but not verified actual weekly course notes. Teacher review is essential.

The adapter uses `max_completion_tokens=450`, a 28-second provider deadline, no question logging, and a concise teaching prompt. Free-tier provider limits can change and apply across the key's usage. The initial recommended pilot is **5–10 approved learners**, one course each, with conservative question caps and an instructor observing. The **draft**, not-yet-applied reservation migration now sets a strict **5-question-per-learner UTC-day cap** for the free-first pilot, including requests in flight. Failed requests can be refunded by the service-role-only completion RPC. The existing legacy `tambo-study-partner` endpoint and its historical 30/day logic are unchanged. Do not activate this pilot without staging and live-environment security verification, and monitor Groq's aggregate account limits (which can be stricter than the per-student allowance).

## Activation prerequisites (not done)

1. Obtain a Groq free-plan API key and store it only in the Supabase project's private Edge Function environment. Review the provider's student-data/privacy terms and school's consent policy.
2. Run a staging clone with the reservation/refund migration and end-to-end authenticated test learners; validate JWT, guardian approval, enrollments, 30/day database cap, retries, provider 429 and cancellation refunds.
3. Confirm the model returns accurate and age-appropriate explanations for all offered learning paths. In isolated PostgreSQL CI, verify the fixed five/day server-side quota, sixth-request denial and refund/retry logic. Monitor total free-tier usage and temporarily disable access when aggregate provider limits are approached.
4. Configure `TAMBO_AI_BACKEND=groq` and the private key only after testing. Keep `TAMBO_STUDENT_AI_ENABLED` unset/false until a final manual release decision.
5. Roll out to a small approved pilot, monitor provider limits and privacy, then revisit hosting costs and deployment for larger numbers.

Status: Groq adapter and tests deployed to gateway v5 with JWT verification. All three workflow jobs for [run #68](https://github.com/emmanueldaniel251994-sketch/tinuolaknowledgezone/actions/runs/47714473710) passed. No student launch, no paid server, no live database migration, and no production Groq call were performed.

References: [Groq models](https://console.groq.com/docs/models), [Groq rate limits](https://console.groq.com/docs/rate-limits), [Groq API reference](https://console.groq.com/docs/openai).
