# Tambo AI — Hosting decision record
Updated: 2026-12-06

## Confirmed test on a constrained temporary CI container

GitHub Actions run [#64](https://github.com/emmanueldaniel251994-sketch/tinuolaknowledgezone/actions/runs/47713473014) built and started the real Qwen3 0.6B inference image with a hard **1 vCPU / 2 GiB RAM** Docker limit (`--cpus 1 --memory 2g`).

The results were:
- A synthetic, authorized Week 1 question generated a **965-character answer in 24.9 seconds** (HTTP 200).
- Three concurrent questions: **one HTTP 200 in 26.0 seconds** and **two HTTP 429 busy responses after 8.0 seconds**.
- A *post-test snapshot*, **not peak RAM**, showed **831.8 MiB / 2 GiB**. CPU was 0.01% at that snapshot (idle), and does **not** indicate the CPU usage during generation.
- All three CI jobs passed: curriculum/backend and security tests, isolated PostgreSQL quota tests, and Docker inference/overload tests.
- A synthetic benchmark JSON is attached to the successful workflow run and retained for 14 days.

**Interpretation:** The 1 CPU/2 GiB container was capable of serving a real request. Its worker intentionally sheds overlapping requests to keep responses within a bounded gateway timeout. This hardware configuration is suitable only as a **candidate for a very small, staggered, teacher-supervised pilot**, pending an actual-host benchmark. It is NOT demonstrated to support 50 simultaneous students. The response text's educational correctness and safety have not been teacher-reviewed.

## Hosting choices and billing blocker

- **Render:** The prepared `1c-2g` Blueprint points at `local-ai/deploy/render.yaml` and is configured with manual approval and automatic sync disabled. As of the current published Render pricing, `1c-2g` is **approximately $25/month** for 1 CPU / 2 GB. Confirm costs and tax directly in the Render dashboard before proceeding.
- Render Blueprint ID: `exs-dca3u78m7kps739up860`, name `Tambo School AI Pilot (review only)`. Its planning previously failed with **need_payment_info**. The Blueprint remains unapproved with zero provisioned service resources on December 6, 2026.
- **Railway:** A usage-billed alternative. Official published rates for standard service use are roughly $20/vCPU-month and $10/GB-month for allocated usage, plus applicable plan/bandwidth charges; actual cost will depend on utilization and billing rules. No Railway inference service was created.
- Both providers require a billing review, institution authorization and a real-host test. No payment credentials should be shared through source files or chats.

## Production release blockers

1. Obtain institutional permission for the pilot's hosting expenditure. Do not approve the Render Blueprint or create an alternative paid service before authorization.
2. After approval: provision the reviewed server, configure a cryptographically strong private worker token, TLS ingress, and verify `/ready` reports `model-ready`.
3. Configure private Supabase `TAMBO_INFERENCE_URL`, `TAMBO_INFERENCE_HOST`, and `TAMBO_INFERENCE_TOKEN` only after verifying the actual deployed hostname and network security. **Leave `TAMBO_STUDENT_AI_ENABLED` disabled.**
4. Stage and audit the quota reservation/refund SQL migration. Verify actual student JWT, guardian approval, enrollment authorization, quota refunds, and fail-closed policy using synthetic or authorized test accounts.
5. Verify teacher-reviewed answer quality, max latency, p95 latency, busy-response fraction, memory *peak*, and actual host costs. A one-time snapshot is insufficient for memory provisioning.
6. Approve a small staggered pilot explicitly. Do not claim readiness for 50 concurrent learners until it passes a load test meeting school-defined performance targets.

## Security and deployment constraints

The live TKZ portal and existing `tambo-study-partner` function are not switched over. The new `tambo-school-gateway` v4 is deployed with JWT validation and a fail-closed feature flag. No Supabase live quota migration has been installed for the new worker. The container is not published as a hosted model service.

Sources: [official Render pricing](https://render.com/pricing); [official Railway service pricing](https://docs.railway.com/pricing); [run #64](https://github.com/emmanueldaniel251994-sketch/tinuolaknowledgezone/actions/runs/47713473014).
