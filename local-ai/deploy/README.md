# Tambo School AI — production-image candidate (NOT live)

The Docker image compiles llama.cpp and packages the Qwen3 0.6B Q4_K_M open-weight model alongside TKZ's exported student-facing curriculum. A token-protected Python worker exposes POST /infer to a **trusted HTTPS ingress**. llama.cpp listens on loopback only, and the worker defaults to loopback except when TAMBO_DEPLOYED_HTTPS_INGRESS=confirmed is set explicitly by the deployment.

### Prerequisites before deploying
- Dedicated host with **at least 2 GB RAM for a prototype** (not a capacity guarantee), dedicated CPU allowance, and enough build storage. 4 GB+ or a GPU system is preferable for realistic tests. Benchmark your actual prompts before choosing a paid plan.
- Host must terminate HTTPS before forwarding to the worker and enforce request size/timeouts and access restrictions.
- Never put TAMBO_INFERENCE_TOKEN in GitHub or browser code. Generate a high-entropy token in the host secrets manager, and use the **same value** in Supabase's private Edge Function secrets only after reviewing the authorization path.
- Install the reservation/refund migration in staging, audit PostgreSQL RLS and function privileges, test valid/invalid student accounts, and do not route the real TKZ portal until verified.

### Build locally (Docker-capable development machine)
From repository root:

```bash
node local-ai/sync-curriculum.mjs
docker build -f local-ai/deploy/Dockerfile -t tambo-school-ai:pilot .
```

The image uses a fixed llama.cpp commit from the tested Mac build and downloads the model at build time. The GGUF remains on the model host, not in GitHub.

For a **private local smoke test only**:

```bash
export TAMBO_INFERENCE_TOKEN="$(python3 -c 'import secrets;print(secrets.token_urlsafe(48))')"
docker run --rm -p 127.0.0.1:10000:10000 \
 -e TAMBO_INFERENCE_TOKEN="$TAMBO_INFERENCE_TOKEN" tambo-school-ai:pilot
```

In another terminal:

```bash
curl -fsS http://127.0.0.1:10000/health
```

The HTTPS-ready binding in this container image must not be exposed to the internet without a trusted TLS reverse proxy; Docker only binds to 127.0.0.1 in this smoke test.

### Hosting decisions
- Render free instance has 512 MB RAM and is **not sufficient** for this GGUF worker plus runtime. A paid 2GB CPU tier might run a small instructor pilot but does not demonstrate viability for 50 concurrent users.
- Railway has no GPU hosting (provider docs, November 2026). It can host the gateway, but serious GPU inference needs a separate GPU provider or dedicated school hardware.
- A school-owned GPU host can avoid provider per-question charges; it still incurs electricity, hardware, networking and maintenance expenses.

### Readiness checklist
1. Local and CI Python/JS tests green.
2. Image builds and responds to health on a non-public test environment.
3. Direct /infer without token returns 401. With a valid token + synthetic course request, returns an AI answer.
4. Model's responses reviewed by teachers on all nine courses.
5. Supabase auth + quota migration tested with real token-scoped staging users.
6. HTTPS ingress, rate limiting, billing ceiling, alerting, resource limits and rollback configured.
7. Load testing passes with **50 enrolled** and actual measured **peak concurrent** student usage.
8. Only then change the live TKZ portal.

**Do not accidentally publish a publicly accessible model endpoint or spend money on a server before approving its plan and budget.**

## Deployment checkpoint — 5 December 2026

- A **separate** Supabase Edge Function named `tambo-school-gateway` was deployed to the TKZ project with `verify_jwt=true`. The existing `tambo-study-partner` function was not replaced.
- Gateway endpoint: `https://nvaczxclpoyjzjjqsldw.supabase.co/functions/v1/tambo-school-gateway`.
- **Not student-ready.** No production `TAMBO_INFERENCE_URL`, `TAMBO_INFERENCE_TOKEN`, or server-only quota migration was applied. The gateway should reject access rather than send students to the teacher's Mac.
- Container source and startup scripts have been committed for building on dedicated inference hosting, but **the full model container has not been built or deployed on an inference server**.
- GitHub Actions now checks the startup shell syntax and still validates curricula and isolated PostgreSQL quota tests.
- The production TKZ website has **not** been pointed at this new gateway.

To go from this deployment checkpoint to live student AI: approve a dedicated hosting tier and budget, build and smoke-test the model container there, restrict TLS ingress, configure matching server secrets, migrate quota in staging first, perform real JWT/guardian/enrollment integration tests, complete instructor quality review and concurrency measurement, and only then switch the production portal.

**Do not copy a service-role key or model worker token into an issue, a commit, a web page or a browser variable.**

## Automated image-build verification

The `.github/workflows/tambo-local-ai.yml` workflow now includes **container-smoke**, which builds the actual Docker image from scratch on an isolated GitHub Actions runner, starts it bound to `127.0.0.1`, checks `/health`, and verifies an unauthenticated `/infer` request is denied. The test uses a disposable token and does **not** publish a Docker registry image, set production keys, create a paid hosting service or change the TKZ student portal. Build success must be checked in GitHub Actions; source code alone does not prove this image works.

The Docker image is currently CPU-only (the build uses `GGML_CUDA=OFF`, and startup uses `--n-gpu-layers 0`). On GPU hosting, we must build and benchmark a GPU-enabled image separately. Do not call this deployment 50-student-capable until actual concurrency, teaching quality and latency tests pass.

## Measured concurrency baseline and launch gate — December 5, 2026

The isolated GitHub Actions real-model test (run #31) processed **three synthetic Week 1 questions** submitted at the same time. Every request returned HTTP 200. Completion times were **17.1, 35.7 and 47.4 seconds**, and the total wall-clock interval was **47.4 seconds**. These are CI-runner measurements, **not performance on your future production host**.

The worker has one active generation and, by default, eight waiting places (maximum nine in flight). At least **41 of 50 simultaneous incoming requests** would be rejected rather than admitted to this one worker. At 3 requests per 47.4 seconds, an illustrative **150 requests in a 30-minute study window** demands 5 requests/minute, compared with approximately 3.80/minute observed in this sample. A rate-only estimate requires at least two comparable workers **even if requests are staggered**, but does not account for tail latencies, overhead, failures, bursty traffic or model quality. This is **not** a recommendation to buy two servers; benchmark actual hardware first.

Run the transparent calculation:

```bash
python3 local-ai/deployment_capacity_gate.py --students 50 --questions 3 --window-minutes 30
```

The model-backed deployment is **not ready for a 50-person simultaneous classroom session**. Smaller teacher-supervised/staggered pilots can be considered after TLS, authentic student access, guardian consent, quota setup and teacher safety review are completed. Production capacity must be measured on the actual host before the portal is connected. The CI deployment gate is informational; it does not grant permission to deploy.

## Inference latency budget and overload handling — December 5, 2026

The deployed (but not student-activated) Supabase gateway uses a **55-second** fetch abort timeout. This Docker image now defaults to **40 seconds** maximum llama.cpp request time, **8 seconds** maximum queue wait and **2 waiting requests plus one active**. Combined queue and model deadlines nominally fit inside the outer gateway budget, leaving roughly 7 seconds for request overhead; real network and cold-start variation require staging tests.

When a queue is already full or a request cannot acquire the model lock within eight seconds, the worker responds HTTP **429**, rather than accepting an unbounded wait. The gateway should refund such unsuccessful reservations, provided its reservation/finalization migration has been correctly deployed and tested. A model response after the gateway timeout is still a scenario to evaluate in production.

The three-request CI test has been updated to accept both completed answers (200) and deliberate, bounded overload responses (429) while requiring at least one real answer. This is **fail-fast behavior**, not proof that the system can answer three, let alone fifty, simultaneous questions.

## CI performance report artifact

GitHub Actions now writes a disposable `tambo-inference-benchmark` JSON artifact for each full model run. It records only synthetic request outcomes, HTTP status codes, response lengths and timings — **not** answer text, student information, access tokens, or production credentials. Artifacts are retained for 14 days.

The first measured run with the eight-second queue deadline answered **one of three** simultaneous synthetic questions (26.9 seconds), returning HTTP 429 for the other two after ~8 seconds. This **is not 50-learner readiness**. A future deployment host must be tested with the same prompts and representative classroom workloads, and rejected requests must be explained to students and refunded by the gateway.

The Docker image still needs a dedicated inference host, private TLS ingress, JWT/guardian/enrollment end-to-end checks, an applied and verified quota migration, and teacher sign-off before activating student traffic.

## Gateway v2 — strict HTTPS inference host allowlist

On December 5, 2026, `tambo-school-gateway` version **2** was deployed to the TKZ Supabase project with `verify_jwt=true`. This is **not student activation**. A real model host has not been provisioned or connected. The gateway now requires `TAMBO_INFERENCE_HOST` to be configured as the **exact hostname** of the reviewed HTTPS inference provider, and requires `TAMBO_INFERENCE_URL=https://<the-same-host>/infer` without custom ports, URL credentials, query parameters, or fragments. These server-side variables and `TAMBO_INFERENCE_TOKEN` must be stored only as private Supabase secrets. The worker token must match the server's private secret. This host allowlist reduces configuration mistakes but does not replace provider security controls, DNS protections, access restrictions, TLS checks, or an external security review. The function continues to deny unsupported sessions and unenrolled courses.

Reservation failures now distinguish a daily 30-question quota (429), a revoked course permission (403), and an unavailable reservation backend (503), rather than reporting every database error as a rate limit. Gateway v2 was deployed as a separate function; the existing `tambo-study-partner` endpoint and production portal were left unchanged.

## Explicit student launch gate — gateway v3

A server-only feature flag `TAMBO_STUDENT_AI_ENABLED` must equal the exact string `true` before authenticated/enrolled student questions may reach the model or debit quota. Missing, empty, and all other values **fail closed**. Setting inference URL/hostname/token secrets alone is **not sufficient** to activate student use. This switch must remain disabled until the inference host, secure HTTPS ingress, quota migration, end-to-end auth and guardian permission checks, teacher safety review, incident rollback, and measured classroom performance are verified.

To disable model traffic after activation, change the secret `TAMBO_STUDENT_AI_ENABLED` to `false` in Supabase's private Edge Function configuration and verify the deployed function reflects it; do not delete or edit learner records to perform a kill switch. A disabled gateway returns HTTP 503 for otherwise authorized student requests **before quota reservation**, so no question should be charged during shutdown.

Do not enable this flag based only on passing GitHub CI. Explicit production release approval and verified server readiness are required.
