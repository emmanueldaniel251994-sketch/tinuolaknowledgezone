#!/usr/bin/env python3
"""Isolated real-model concurrency probe (no student data).

Runs 3 bounded synthetic requests against an ephemeral CI container.
Not a 50-student load test and not a hosting capacity estimate.
"""
import concurrent.futures
import json
import os
import statistics
import time
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:10000/infer"
TOKEN = os.environ.get("TAMBO_INFERENCE_TOKEN", "")
if len(TOKEN) < 32:
    raise SystemExit("A disposable CI token is required")
QUESTIONS = [
    "Explain decomposition for a JSS3 student with a fictional example.",
    "Define an algorithm in simple terms and show a short example.",
    "What is a computer program? Include one short practice task.",
]

def ask(index, text):
    req = urllib.request.Request(
        BASE,
        data=json.dumps({"courseId": "coding-software-development",
                         "week": 1, "question": text}).encode(),
        headers={"Content-Type": "application/json",
                 "Authorization": "Bearer " + TOKEN},
        method="POST")
    start=time.monotonic()
    try:
        with urllib.request.urlopen(req, timeout=95) as response:
            result=json.load(response)
            return index, response.status, time.monotonic()-start, len(result.get("answer",""))
    except urllib.error.HTTPError as error:
        return index, error.code, time.monotonic()-start, 0
    except (urllib.error.URLError,TimeoutError):
        return index, 0, time.monotonic()-start, 0

def main():
    start=time.monotonic()
    with concurrent.futures.ThreadPoolExecutor(max_workers=len(QUESTIONS)) as ex:
        results=list(ex.map(lambda pair: ask(*pair), enumerate(QUESTIONS,1)))
    elapsed=time.monotonic()-start
    print("CI synthetic concurrency probe: 3 submitted requests")
    for index,status,seconds,length in results:
        print("Request %d: HTTP %d, %.1fs, %d answer characters" %
              (index,status,seconds,length))
    print("All requests completed in %.1fs" % elapsed)
    if any(status!=200 or length<15 for _,status,_,length in results):
        raise SystemExit("FAIL: Not all three concurrent requests completed successfully")
    print("PASS: Worker handled three queued requests without losing an answer")
    print("WARNING: This is a three-request serial worker test, not 50-user scalability proof.")

if __name__=="__main__":
    main()
