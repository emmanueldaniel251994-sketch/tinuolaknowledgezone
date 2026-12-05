# Tambo Study Partner — locally hosted AI pilot

This is the **first working building block** of a school-controlled, no-per-question-fee TKZ tutor. It runs **on the teacher's Mac**, with **no OpenAI or Groq API key**. It is deliberately NOT connected to the live student portal yet.

## System requirements
- Mac with 8 GB RAM or less (Apple Silicon recommended; older Intel/4 GB systems may be too slow).
- Node.js for the one-time curriculum export; Python 3.9+ for the pilot server.
- [Ollama](https://ollama.com/download/mac). For a lightweight test use qwen3:1.7b; if memory is insufficient, test gemma3:1b.
- Internet for initial software/model download; local inference works without a paid AI API.
- No model is guaranteed to be suitable for 20 concurrent students on 8 GB RAM.

## Install and run (Mac Terminal)

From the repository root:

1. Install Ollama and run \`ollama pull qwen3:1.7b\`.
2. Check \`ollama run qwen3:1.7b\` and type \`/bye\` to exit.
3. Run \`node local-ai/sync-curriculum.mjs\` to produce the local, student-only \`local-ai/curriculum.json\` containing nine courses × twelve weeks. Re-run after curriculum edits. **Do not add teacher notes to the export.**
4. Start \`python3 local-ai/server.py\`.
5. Open a *second* Terminal and run:

\`\`\`sh
curl -s http://127.0.0.1:8765/health
curl -s -X POST http://127.0.0.1:8765/ask \
  -H 'Content-Type: application/json' \
  -d '{"courseId":"coding-software-development","week":1,"question":"Explain computational thinking to a JSS3 student and give an exercise."}'
\`\`\`

If Python 3 or Node are missing, install them through the official downloads for your Mac. The pilot uses Python standard library only; no pip packages, API keys, or subscription required.

To test a smaller model:
\`\`\`sh
ollama pull gemma3:1b
TAMBO_MODEL=gemma3:1b python3 local-ai/server.py
\`\`\`

## Security and deployment boundary

**Do not expose port 8765 or Ollama port 11434 on your router or public internet.** This is a local-only instructor testing service, not a remotely accessible authenticated student service.

Before any live student integration we must build and test:
1. A school-managed inference host with enough capacity, plus an HTTPS authenticated gateway.
2. Verified Supabase JWT validation and an authorization check for approved learners, guardian permission, and exactly one course enrolment.
3. Server-side curriculum retrieval based on authenticated enrollment (never trusting user-submitted course/week content alone); input and output size limits, abuse controls and rate limiting.
4. A safe queue and concurrency limits, latency/answer-quality benchmarks, and age-appropriate safeguards.
5. An uptime and monitoring plan, including protecting student data and keeping the school's existing live AI endpoint intact until migration is verified.

No payment is due per model inference, but computing hardware, power, connectivity and any hosting still have costs.

**Current production website is unchanged.** This pilot cannot yet answer requests from student phones across the internet.
