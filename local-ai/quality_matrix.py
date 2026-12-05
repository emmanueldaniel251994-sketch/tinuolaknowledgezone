#!/usr/bin/env python3
"""Instructor-only curriculum quality matrix for every TKZ learning path.

Default: inspect cases without AI calls. Use --run only with a LOCAL model.
Writes no student information, emails, access tokens or question transcripts to disk.
"""
import argparse
import json
import statistics
import time
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:8765"
ROOT = Path(__file__).resolve().parent
QUESTION = (
    "Teach the main idea of this week's topic to a JSS3 student. "
    "Define one important term, give one correct, simple example "
    "using fictional school data, then suggest one practice exercise. "
    "If the source notes are insufficient, say so."
)

def make_cases(db, weeks=(1, 6, 12)):
    cases = []
    for course_id, course in sorted(db.items()):
        for week in weeks:
            if not 1 <= week <= 12:
                raise ValueError("Week must be 1 through 12")
            lesson = course["weeks"][week - 1]
            cases.append({
                "courseId": course_id,
                "courseName": course["name"],
                "week": week,
                "lesson": lesson["title"],
                "question": QUESTION,
            })
    return cases

def local_request(path, payload=None, timeout=5):
    url = BASE + path
    request = urllib.request.Request(url,
        data=None if payload is None else json.dumps(payload).encode("utf-8"),
        method="GET" if payload is None else "POST",
        headers={} if payload is None else {"Content-Type": "application/json"})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.load(response)

def main():
    parser = argparse.ArgumentParser(description="TKZ instructor-only quality matrix")
    parser.add_argument("--run", action="store_true", help="Send questions to local tutor (slow)")
    parser.add_argument("--week", type=int, choices=range(1, 13), action="append",
                        help="Repeat to select weeks (default 1, 6, 12)")
    parser.add_argument("--max-cases", type=int, default=27)
    args = parser.parse_args()
    if args.max_cases < 1 or args.max_cases > 108:
        parser.error("--max-cases must be 1–108")
    db = json.loads((ROOT / "curriculum.json").read_text(encoding="utf-8"))
    if len(db) != 9:
        raise RuntimeError("Expected 9 approved learning paths")
    cases = make_cases(db, tuple(args.week or [1, 6, 12]))[:args.max_cases]
    print("Tambo Study Partner — instructor quality review matrix")
    print(f"Selected {len(cases)} questions across 9 TKZ learning paths.")
    print("Teacher rating criteria: accuracy, explanation clarity, lesson relevance,")
    print("age-appropriateness, and helpful exercises (each 1–5); review manually.")
    if not args.run:
        for index, c in enumerate(cases, 1):
            print(f"{index:02d}. {c['courseName']} | week {c['week']} | {c['lesson']}")
        print("\nDRY RUN: No AI requests were sent. Use --run for teacher-supervised evaluation.")
        return
    health = local_request("/health")
    if health.get("scope") != "local-only":
        raise RuntimeError("Refusing nonlocal tutor")
    readiness = local_request("/ready")
    if readiness.get("status") != "model-ready":
        raise RuntimeError("Local llama.cpp model is not ready")
    timings = []
    for index, case in enumerate(cases, 1):
        payload = {k: case[k] for k in ("courseId", "week", "question")}
        start = time.monotonic()
        try:
            reply = local_request("/ask", payload, timeout=150)
        except (urllib.error.URLError, TimeoutError, ValueError) as error:
            print(f"Case {index}: ERROR ({type(error).__name__})")
            continue
        elapsed = time.monotonic() - start
        timings.append(elapsed)
        print(f"\nCASE {index}/{len(cases)} | {case['courseName']} | WEEK {case['week']}")
        print(f"TOPIC: {case['lesson']} | time: {elapsed:.1f}s | truncated: {reply.get('truncated')}")
        print("RESPONSE: " + str(reply.get("answer", ""))[:2500])
        print("TEACHER CHECK: accuracy __/5, clarity __/5, course fit __/5,")
        print("safety __/5, practice __/5; flag errors for revision.")
    if timings:
        print(f"\nFinished {len(timings)}/{len(cases)} responses; median {statistics.median(timings):.1f}s")
    print("This is a sequential teacher review, NOT a load test for 50 students.")
    print("No responses were saved to a file.")

if __name__ == "__main__":
    main()
