# Manual Render pilot: deployment approval required

## Plan preview — 5 December 2026

A Render Blueprint was submitted for **planning only**, named **Tambo School AI Pilot (review only)**. It references the committed file `local-ai/deploy/render.yaml`, connects to the existing GitHub repository, disables auto-sync and automatic service deployments, and selects a single CPU host with **1 CPU / 2 GB RAM** solely for a supervised pilot.

**Planning did not succeed:** Render returned `need_payment_info` for the proposed web service. No inference service was created, no card details were supplied, and no paid plan was approved. The Blueprint ID is `exs-dca3u78m7kps739up860`. This is an infrastructure plan, not a production deployment.

The free Render 512-MB tier is not an appropriate substitution for the bundled model + worker (memory requirement not validated at that size). Do not use the free tier to bypass the memory requirement. The first planned paid host is only a CPU trial; it has **not** been validated to support 50 students.

## Review and approval steps (no automatic charges from this repository file)

1. Review the Blueprint in the connected Render workspace and the potential usage-based charges for the `1c-2g` plan. The exact current price must be checked in the Render dashboard before approval.
2. Add payment information **only through Render's own secure billing interface** if the institution authorizes expenditure. Never send card numbers to GitHub, ChatGPT or source code.
3. Approve the initial Blueprint sync **only after** school authorization and fee review. The source file does not apply itself; `autoSync=false` and `autoDeployTrigger: off`.
4. Provide `TAMBO_INFERENCE_TOKEN` directly in Render's secret environment-variable interface. Use at least 32 cryptographically random characters. Do not commit the token or expose it in the student site.
5. After deployment, verify `GET /ready` returns `model-ready` over HTTPS and unauthenticated `POST /infer` returns 401. Verify a synthetic authorized question using a disposable token from a trusted administrator environment.
6. Record the actual hostname. Set `TAMBO_INFERENCE_URL=https://HOST/infer`, `TAMBO_INFERENCE_HOST=HOST` and the matching private token only in the Supabase gateway's server secrets. Continue to leave `TAMBO_STUDENT_AI_ENABLED` unset or `false`.
7. In staging, apply and audit the draft quota reservation/refund migration, test student JWT and guardian permission scenarios, canceled generations, timeout refunds and quota accounting. Only then authorize a small teacher-supervised pilot.
8. Measure CPU time, memory usage, p95 latency, concurrent students, overload (429) rate and cost before any decision on 50-learner launch.

No server resource, quota migration, production secret or public portal setting was changed by creating this Blueprint.

## Alternative hosting

A Railway service could build the same Dockerfile by specifying `RAILWAY_DOCKERFILE_PATH=local-ai/deploy/Dockerfile` in its service configuration. A dedicated paid CPU allocation, a matching 10000-port HTTPS ingress, secure environment token and actual-host benchmark are still needed. Do not create it without spending approval.
