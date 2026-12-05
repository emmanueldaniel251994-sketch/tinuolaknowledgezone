# Tambo Study Partner — Intel Mac local AI pilot

**The first inference test succeeded** on a 2017 Intel Core i5 MacBook Air with 8 GB RAM: Qwen3 0.6B Q4_K_M generated at approximately 24 tokens/sec in a short CLI test. Real lesson-context responses may be slower.

This project provides a **local-only teacher testing API**, backed by `llama.cpp`, using real TKZ course materials. It is NOT yet deployed to students or connected to the public TKZ portal.

## Requirements

- Node.js, Python 3.9+, Git, compiled llama.cpp (`llama-server`) and the GGUF model.
- No OpenAI, Groq, or other paid per-question API.
- Internet required to download dependencies/model, not for subsequent local model inference.

## On the 2017 Intel Mac

The user already compiled llama.cpp and downloaded `Qwen3-0.6B-Q4_K_M.gguf` into `~/TKZ-AI/llama.cpp/models`.

**Terminal 1 — run the model server**:

```bash
cd ~/TKZ-AI/llama.cpp
./build/bin/llama-server -m models/Qwen3-0.6B-Q4_K_M.gguf \
  --host 127.0.0.1 --port 8080 -t 2 -c 2048 -ngl 0 --parallel 1
```

Leave Terminal 1 open while testing.

**Terminal 2 — prepare the curriculum and start the TKZ tutor**:

```bash
cd ~/TKZ-AI
git clone https://github.com/emmanueldaniel251994-sketch/tinuolaknowledgezone.git
cd tinuolaknowledgezone
node local-ai/sync-curriculum.mjs
python3 local-ai/server.py
```

If the repository is already cloned, use `cd ~/TKZ-AI/tinuolaknowledgezone && git pull` instead of cloning again.

**Open your local Tambo chat in Chrome or Safari:**

**http://127.0.0.1:8765/**

You can now choose any of the nine TKZ learning paths, select the week and ask a question in a mobile-responsive browser interface. It only works on the Mac running the service, and is not a production student login.

**Terminal 3 — optionally test the API:**

```bash
curl -s http://127.0.0.1:8765/health
curl -s -X POST http://127.0.0.1:8765/ask \
  -H 'Content-Type: application/json' \
  -d '{"courseId":"coding-software-development","week":1,"question":"Explain computational thinking to a JSS3 student, with one example and exercise."}'
```

When updating the repository, stop the local Python server with Control+C, run `git pull`, re-run `node local-ai/sync-curriculum.mjs`, and restart `python3 local-ai/server.py`. The small model is limited to one request at a time in the pilot. A concurrent question receives HTTP 429 ("busy") instead of overwhelming your Mac. The response also reports whether generation ended because of the output token limit.

The export script takes only student-facing text from nine published courses × 12 weeks. It intentionally excludes `teacher` and `teacherTips` fields. Re-export after curriculum changes.

## Security boundary

Both services bind to **127.0.0.1** only. Do not forward ports 8080/8765, publish them via a tunnel, set host to 0.0.0.0, or embed these URLs in Vercel JavaScript. The pilot endpoint has **no student login** and is **not safe to expose publicly**.

Before connecting students on phones we need authenticated HTTPS backend access, validated Supabase JWTs and school approval/guardian approval/enrolment checks on every request, server-side verification of the requested enrolled course, rate limiting and concurrency queueing, teacher review and safety tests. 8 GB Intel Mac is not a reliable host for 20 concurrent students.

Current production tutor remains unchanged. CPU, power, connectivity and hosting still have costs although inference does not require per-question provider fees.

## Enrollment and capacity plan: pilot 50 learners, growth beyond 100

**50 enrolled students is not the same as 50 concurrent AI generations.** Planning must measure peak usage, average response generation time, prompt and output tokens, and acceptable queue wait time. A short 24-token/s CLI test does not prove throughput with large curriculum prompts.

- **Stage A: Instructor-only local validation.** Check sample questions from every path and week; review answer quality, factual correctness and safeguarding. Use the 2017 8 GB Intel Mac only for this stage.
- **Stage B: Controlled 5–10 learner pilot.** Prepare a separate, sufficiently provisioned school inference host and secured HTTPS gateway. Enforce server-verified Supabase student identity, profile approvals, parental/guardian permissions and a course the learner is enrolled in, and do not rely on client-supplied course IDs.
- **Stage C: Enroll 50 students.** Benchmark expected peak concurrent traffic (not just registrations), provision multiple inference workers if needed, a bounded FIFO job queue with cancellation/timeouts, admission controls, metrics (without sensitive prompts), and overload fallbacks. Classrooms can stagger activities, but should not depend on this as their only capacity strategy.
- **Stage D: Scale beyond 100 students.** Repeat actual load tests, expand compute or add additional workers, prioritize the most frequently-used curriculum retrieval, and ensure availability, backups, admin monitoring, age-appropriate moderation and teacher review.

For illustration, 50 learners × 3 questions/day = **150 daily questions**. If requests concentrate into a 30-minute study session, that is 5 questions/minute on average; bursts may be much higher. A single dual-core Intel Mac cannot be assumed to sustain this workload. There are **no provider per-question fees** for locally hosted open-weight inference, but electricity, connectivity and server hardware/hosting still have costs.

### Release gates before mobile or internet access

1. Secure a separate capable machine or hosting arrangement for school production and confirm concurrency via load tests.
2. Implement trusted HTTPS ingress and authenticated token verification, student approval, guardian safeguards and enrolled-course validation entirely on the server.
3. Lock down inference endpoints and ensure private student information is not logged or transmitted to unapproved parties.
4. Implement a workload queue, daily usage policies, teaching-quality review and monitoring.
5. Only then connect the public Vercel student portal and Android/iPhone browsers.

**Never use a port-forwarding workaround to publish this laptop pilot.**
## Automated quality checks (run on the Mac)

After `git pull` and `node local-ai/sync-curriculum.mjs`, run:

```bash
node local-ai/test_curriculum.mjs
python3 -m py_compile local-ai/server.py local-ai/test_server.py
python3 -m unittest discover -s local-ai -p 'test_*.py' -v
node --check local-ai/app.js
```

The unit tests do not call the real model and do not need paid API keys. They check HTTP routes, course validation, local origin restrictions, simulated model output and busy handling. They **do not prove** the model's teaching quality, real response time or capacity. Run the actual model and browser manually to verify those.

The pilot page is available at **http://127.0.0.1:8765/** after both local services are running. Access is limited to the teacher's Mac.

## School rollout assumptions

Planning target: **50 enrolled students initially**, expandable beyond **100**. The project must measure **concurrent active questions** separately from total enrolled students. No capacity commitment can be made until the new production inference host and workload queue are tested with representative TKZ context.

For sample planning: 50 × 3 questions daily = 150 requests/day; 100 × 3 = 300 requests/day. Burst traffic, model speed, prompt length and latency matter more than these totals. The measured 24.1 tokens/second was for a brief CLI generation without the full curriculum service.

## Model readiness and instructor benchmark (local)

With both `llama-server` and `local-ai/server.py` running, open a third Terminal:

```bash
cd ~/TKZ-AI/tinuolaknowledgezone
curl -s http://127.0.0.1:8765/health
curl -s http://127.0.0.1:8765/ready
python3 local-ai/evaluate_local.py
```

`/health` confirms only the local Python app is up; `/ready` checks the llama.cpp model server status. The sequential evaluator asks **three fictional, school-safe sample questions**, prints the answers and response times for teacher review, and reports median latency. It does not collect student accounts or send data to any paid AI API.

**This is NOT a 50-user load test.** Realistic production load testing must be performed only on a properly provisioned, secured inference deployment with permission and a measured stop condition. Review factual correctness and age appropriateness manually: a tiny 0.6B model can still give incorrect or incomplete explanations.

### Next milestones

1. Run local smoke tests and teacher review of the nine-course question set.
2. Design authenticated inference gateway with server-side student access checks, a bounded queue, timeout and abuse prevention.
3. Provision dedicated hosting and benchmark 50 learners before inviting them to use AI; monitor upgrade demand for 100+.
4. Deploy the student-facing integration only after privacy/safeguarding and infrastructure checks are complete.

## Future school gateway (implemented as non-deployed scaffold)

Files:
- `supabase/functions/tambo-school-gateway/index.ts` — student-token verification, approved profile/guardian checks, server-side enrollment lookup, daily quota, HTTPS forwarding.
- `local-ai/school_worker.py` — token-protected model worker, restricted to 127.0.0.1 with one active generation and at most eight waiting requests by default.
- `local-ai/test_school_worker.py` — isolated tests using a mocked model; does not make paid AI calls.

**NOT LIVE:** The gateway is not deployed and the worker is not configured on a school production host. The current Tambo Study Partner public endpoint is unchanged. Do not expose the localhost API or try to use a public browser-to-Mac connection.

### Run local worker tests safely

```sh
cd ~/TKZ-AI/tinuolaknowledgezone
git pull
python3 -m unittest discover -s local-ai -p 'test_*.py' -v
node local-ai/test_curriculum.mjs
```

Only when testing the private worker locally, generate a **new secret on that computer** (do not share or commit it):

```sh
export TAMBO_INFERENCE_TOKEN="$(python3 -c 'import secrets; print(secrets.token_urlsafe(48))')"
python3 local-ai/school_worker.py
```

The worker will listen only on `127.0.0.1:8766`. It is separate from the instructor chat at `127.0.0.1:8765`. Both depend on the local llama.cpp server. This is **not** permission to expose either local port.

### Requirements before production activation

1. Provision a dedicated school AI inference host and arrange approved encrypted ingress to the worker, including firewall allowlisting, HTTPS termination, certificate renewal, secret distribution, resource limits and audit.
2. Store a strong matching `TAMBO_INFERENCE_TOKEN` in the private worker environment and Supabase Edge Function Secrets, plus the HTTPS `TAMBO_INFERENCE_URL` ending in `/infer`. Never use a personal Mac as a public router-forwarded endpoint.
3. Review threat model, per-student quota accounting and recharge behavior, output safeguarding and teacher quality evaluations. The current quota function counts attempts even if inference fails; adjust this before full release.
4. Perform real load benchmarks against school-hosted workers. Eight waiting requests does not mean support for eight simultaneous model generations.
5. Only after these checks, deploy the separate Edge Function and update the portal client to call it, with rollback to the currently working portal code.

**Initial goal:** 50 enrolled learners; **future goal:** over 100. Enrollment capacity and concurrent inference throughput are different metrics. No claim of 50 simultaneous sessions is made for this scaffold.

## New: model capacity estimator (development planning only)

Run locally:

```bash
cd ~/TKZ-AI/tinuolaknowledgezone
git pull
python3 -m unittest discover -s local-ai -p 'test_*.py' -v
python3 local-ai/capacity_plan.py --students 50 --questions 3 --window-minutes 30
python3 local-ai/capacity_plan.py --students 100 --questions 3 --window-minutes 30
```

The script provides demand calculations and an **illustrative** number of equivalent serial model workers needed for the average arrival rate. The default 24.1 tokens/second comes from the old Mac's very short standalone CLI benchmark; the default three-second prompt processing cost is an **assumption**, not a measurement. Do not purchase server hardware or commit to service levels using these values. Gather accurate metrics with the real TKZ lesson context first, then rerun with those inputs.

**Gateway safety update:** the prepared, still-undeployed `tambo-school-gateway` now verifies incoming JSON size and shape, requires a numeric week, and ensures the worker secret is sufficiently long. The school worker and gateway continue to be development-only.

**Before 50 students:** assess teaching quality on all nine subjects, obtain an appropriate production inference host, install a private HTTPS gateway with strict authentication and course enforcement, implement fair queuing and non-wasteful usage accounting, then load-test and monitor it. The live learner site is unchanged.

## Quality gate for all nine learning paths

Before admitting students to a new AI model, run the **instructor-only curriculum review matrix**. It samples Weeks 1, 6, and 12 across all nine courses (27 instructor-review cases). The default run only lists the curriculum cases and **does not call AI**.

```bash
cd ~/TKZ-AI/tinuolaknowledgezone
git pull
node local-ai/sync-curriculum.mjs
python3 local-ai/quality_matrix.py
```

With both local servers running, conduct a teacher-supervised review of a small sample:

```bash
python3 local-ai/quality_matrix.py --run --max-cases 3
```

To review the full 27-case matrix after a smaller sample passes:

```bash
python3 local-ai/quality_matrix.py --run
```

Use `--week 1 --week 2` to focus on particular weeks. The review shows response text and time on the instructor's local Terminal only, without writing chat transcripts to disk. Teachers should score factual accuracy, clarity, alignment with the specified week, safety and usefulness of the practice activity (1–5 each). Investigate truncation, invented facts, safety problems and incorrect coding advice. A tiny model's responses should not be trusted without teacher review.

**Before any 50-student pilot:** the local instructional quality gate, authenticated school gateway, protected inference host and realistic concurrency/load tests must all pass. This quality matrix is not a concurrency benchmark and the public portal is unchanged.

## Database access verification (December 5, 2026)

Read-only inspection of the existing TKZ Supabase schema confirmed:
- `public.tkz_tutor_claim_quota(p_course_id text)` already exists and atomically limits approved, guardian-authorized TKZ learners to **30 attempts per UTC day**.
- `tkz_enrollments` uses `(user_id,course_id)` as its primary key, allowing one learner to enroll in more than one pathway.
- The enrollment INSERT policy permits an approved learner with recorded guardian approval to enroll themselves in a valid TKZ pathway. Such enrollment is not equivalent to a teacher manually assigning the course.
- The prepared gateway now checks the authenticated user's **specific requested enrollment** instead of assuming every user has exactly one course. It rejects unauthorized course selections.
- The existing quota function charges an **attempt**, even when the inference worker later fails or is busy. Review a reservation/refund or completed-usage mechanism before enabling this gateway for school use.
- No database policies, quotas, live student profiles or deployed Edge Functions were changed during this review.

The `local-ai/test_gateway.mjs` script performs defensive static assertions on the future gateway source. This is not a security penetration test or production end-to-end verification.

**Activation gate:** provision a supported secure inference host, audit RLS/guardian permissions, implement fair quota charging and overload/retry semantics, validate the gateway against real approved/unapproved test accounts, and run a teacher-reviewed small pilot before rolling out to 50 learners.

## Draft quota refund migration — NOT APPLIED (December 5, 2026)

The new files `supabase/migrations/20261205_tambo_inference_reservations.sql` and
`supabase/functions/tambo-school-gateway/index.ts` define the future quota accounting:

1. After verifying a signed-in learner, guardian approval, school approval and enrollment, the gateway calls `tkz_tutor_reserve_quota`, which atomically reserves one of 30 daily attempts and returns an opaque UUID.
2. The inference worker responds with a generated answer, an error or busy indication.
3. The gateway calls `tkz_tutor_finish_quota` through a server-side service-role client. Successful answers retain their charge; errors and overload responses refund that reservation once.
4. A later request by the same learner releases abandoned reservations older than five minutes. The reservation ledger is private, and finalization is restricted to the service role. A failed finalization returns a server error instead of silently claiming that accounting succeeded.

**Important constraints:** the migration is only committed to GitHub, not executed on the live Supabase database. It has not been tested in a staging database, and the service-role key must never appear in frontend code or commit history. Test concurrent claims, abandoned requests, late completions, revoked authorizations, output safety and refund idempotency with nonproduction users before applying. A lost response after successful generation can still be counted; the mechanism refunds *failed inference requests* rather than guaranteeing every user receives each delivered answer. Review session disconnect and invoicing/retries in staging.

The existing `tkz_tutor_claim_quota` stays available for the old live tutor, and the current production site is unchanged.

Run the static checks from the root:

```bash
node local-ai/test_gateway.mjs
python3 -m unittest discover -s local-ai -p 'test_*.py' -v
```
