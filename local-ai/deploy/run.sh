#!/usr/bin/env bash
set -euo pipefail
TOKEN="${TAMBO_INFERENCE_TOKEN:-}"
if [[ ${#TOKEN} -lt 32 ]]; then
  echo "TAMBO_INFERENCE_TOKEN must contain at least 32 random characters" >&2
  exit 1
fi
MODEL=/opt/models/Qwen3-0.6B-Q4_K_M.gguf
if [[ ! -s "$MODEL" ]]; then
  echo "GGUF model missing" >&2
  exit 1
fi
/opt/llama/bin/llama-server \
  --model "$MODEL" \
  --host 127.0.0.1 --port 8080 \
  --threads "${TAMBO_THREADS:-2}" \
  --ctx-size "${TAMBO_CONTEXT:-4096}" \
  --parallel 1 --n-gpu-layers 0 &
MODEL_PID=$!
WORKER_PID=""
cleanup() {
  kill "$MODEL_PID" 2>/dev/null || true
  if [[ -n "$WORKER_PID" ]]; then kill "$WORKER_PID" 2>/dev/null || true; fi
}
trap cleanup EXIT TERM INT
for _ in $(seq 1 120); do
  if ! kill -0 "$MODEL_PID" 2>/dev/null; then
    echo "llama-server exited before readiness" >&2
    exit 1
  fi
  if curl --silent --fail --max-time 2 http://127.0.0.1:8080/health | grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"'; then
    break
  fi
  sleep 1
done
if ! curl --silent --fail --max-time 2 http://127.0.0.1:8080/health | grep -Eq '"status"[[:space:]]*:[[:space:]]*"ok"'; then
  echo "llama-server did not become ready" >&2
  exit 1
fi
python3 /app/local-ai/school_worker.py &
WORKER_PID=$!
wait -n "$WORKER_PID" "$MODEL_PID"
echo "Tambo worker or inference process exited" >&2
exit 1
