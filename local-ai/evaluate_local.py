#!/usr/bin/env python3
"""Teacher-only sequential quality/latency probe; never a 50-student load test."""
import json
import statistics
import time
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8765"
CASES = [
    ("coding-software-development", 1,
     "What is computational thinking? Define decomposition and give a simple school example."),
    ("data-analysis-fundamentals", 1,
     "Explain a dataset and a variable with a fictional classroom example."),
    ("web-design-development", 1,
     "Explain this week's web-design concept to a JSS3 learner, with one short practical task."),
]
def get_health():
    with urllib.request.urlopen(BASE + "/health", timeout=5) as response:
        data = json.load(response)
        if data.get("scope") != "local-only":
            raise RuntimeError("Refusing to probe a non-local pilot")
        return data

def main():
    info = get_health()
    print("Tambo local-only instructor evaluation, model:", info["model"])
    results = []
    for index, (course, week, question) in enumerate(CASES, 1):
        payload = json.dumps({"courseId":course,"week":week,"question":question}).encode("utf-8")
        req = urllib.request.Request(BASE + "/ask", data=payload,
            headers={"Content-Type":"application/json"}, method="POST")
        started = time.monotonic()
        try:
            with urllib.request.urlopen(req, timeout=180) as response:
                result = json.load(response)
        except (urllib.error.URLError, TimeoutError) as exc:
            print(f"Probe {index}: FAILED ({type(exc).__name__})")
            continue
        elapsed = time.monotonic() - started
        answer = result.get("answer", "")
        results.append(elapsed)
        print("\n" + "="*60)
        print(f"Case {index}: {course} / Week {week}")
        print("Response time: %.1f sec; characters: %d; truncated: %s" %
              (elapsed, len(answer), result.get("truncated")))
        print("AI ANSWER:\n" + answer)
        print("Instructor review: Does it match the week, explain correctly, use fictional data,")
        print("avoid revealing answer keys, and provide a useful practice task?")
    if results:
        print("\nCompleted %d/%d tests. Median response time: %.1f seconds." %
              (len(results), len(CASES), statistics.median(results)))
    print("Not a concurrency benchmark; does not prove capacity for 50 or 100+ students.")

if __name__ == "__main__":
    main()
