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

**Terminal 3 — test a real TKZ lesson**:

```bash
curl -s http://127.0.0.1:8765/health
curl -s -X POST http://127.0.0.1:8765/ask \
  -H 'Content-Type: application/json' \
  -d '{"courseId":"coding-software-development","week":1,"question":"Explain computational thinking to a JSS3 student, with one example and exercise."}'
```

The export script takes only student-facing text from nine published courses × 12 weeks. It intentionally excludes `teacher` and `teacherTips` fields. Re-export after curriculum changes.

## Security boundary

Both services bind to **127.0.0.1** only. Do not forward ports 8080/8765, publish them via a tunnel, set host to 0.0.0.0, or embed these URLs in Vercel JavaScript. The pilot endpoint has **no student login** and is **not safe to expose publicly**.

Before connecting students on phones we need authenticated HTTPS backend access, validated Supabase JWTs and school approval/guardian approval/enrolment checks on every request, server-side selection of the authorized course, rate limiting and concurrency queueing, teacher review and safety tests. 8 GB Intel Mac is not a reliable host for 20 concurrent students.

Current production tutor remains unchanged. CPU, power, connectivity and hosting still have costs although inference does not require per-question provider fees.
