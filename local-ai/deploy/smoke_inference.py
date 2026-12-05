#!/usr/bin/env python3
"""Real CPU model smoke check against ephemeral, loopback-only Docker container.

No production auth credentials, student records, or hosted endpoints.
"""
import json
import os
import time
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:10000"
TOKEN = os.environ.get("TAMBO_INFERENCE_TOKEN", "")
if len(TOKEN) < 32:
    raise SystemExit("Missing disposable test token")
payload = {
    "courseId": "coding-software-development",
    "week": 1,
    "question": "What is computational thinking? Answer clearly with one short school example.",
}
req = urllib.request.Request(BASE + "/infer",
    data=json.dumps(payload).encode(),
    headers={"Authorization": "Bearer " + TOKEN, "Content-Type": "application/json"},
    method="POST")
start = time.monotonic()
try:
    with urllib.request.urlopen(req, timeout=180) as response:
        status = response.status
        data = json.load(response)
except urllib.error.HTTPError as exc:
    print("FAIL: Model worker returned HTTP", exc.code)
    raise SystemExit(1)
except (urllib.error.URLError, TimeoutError) as exc:
    print("FAIL: Model worker unavailable or exceeded 180 seconds:", type(exc).__name__)
    raise SystemExit(1)
elapsed = time.monotonic() - start
answer = data.get("answer")
if status != 200 or not isinstance(answer, str) or len(answer.strip()) < 15:
    print("FAIL: Authorized worker returned no usable AI answer")
    raise SystemExit(1)
print("PASS: Authorized TKZ curriculum request produced an AI answer")
print("Course: coding-software-development; week: 1")
print("Answer characters:", len(answer.strip()))
print("Duration: %.1f seconds" % elapsed)
print("Truncated:", bool(data.get("truncated")))
print("WARNING: A successful answer does not establish factual correctness or student capacity.")
