#!/usr/bin/env python3
"""Estimate capacity needs; NOT a deployment sizing guarantee.

Example from 2017 Mac CLI: 24.1 generated tokens/sec (short prompt only).
Use real deployment measurements for production throughput and prefill latency.
"""
import argparse
import math

def calculate(students=50, questions=3, window_minutes=30,
              tokens_per_answer=180, gen_tokens_per_second=24.1,
              prefill_seconds=3, utilization=0.65):
    if min(students,questions,window_minutes,tokens_per_answer,gen_tokens_per_second) <= 0:
        raise ValueError("All numeric inputs must be positive")
    if prefill_seconds < 0 or not 0 < utilization <= 1:
        raise ValueError("Prefill must be nonnegative and utilization must be (0,1]")
    daily_questions=students*questions
    questions_per_minute=daily_questions/window_minutes
    estimated_compute_seconds=prefill_seconds+tokens_per_answer/gen_tokens_per_second
    requests_per_minute_per_worker=60*utilization/estimated_compute_seconds
    workers=max(1,math.ceil(questions_per_minute/requests_per_minute_per_worker))
    return {
        "daily_questions":daily_questions,
        "average_questions_per_minute":questions_per_minute,
        "estimated_seconds_per_question":estimated_compute_seconds,
        "sustained_questions_per_minute_per_worker":requests_per_minute_per_worker,
        "estimated_workers_at_average_arrival_rate":workers,
    }

def main():
    p=argparse.ArgumentParser(description="Tambo AI model capacity planning (illustrative only)")
    p.add_argument("--students",type=int,default=50)
    p.add_argument("--questions",type=int,default=3)
    p.add_argument("--window-minutes",type=int,default=30)
    p.add_argument("--output-tokens",type=int,default=180)
    p.add_argument("--tokens-per-second",type=float,default=24.1)
    p.add_argument("--prefill-seconds",type=float,default=3)
    p.add_argument("--utilization",type=float,default=0.65)
    a=p.parse_args()
    results=calculate(a.students,a.questions,a.window_minutes,
                      a.output_tokens,a.tokens_per_second,a.prefill_seconds,a.utilization)
    print("TKZ school AI capacity — illustrative planning")
    print(f"Enrolled learners: {a.students} | Questions/student/day: {a.questions}")
    for k,value in results.items():
        print(f"{k.replace('_',' ').capitalize()}: {value:.2f}" if isinstance(value,float) else
              f"{k.replace('_',' ').capitalize()}: {value}")
    print("\nWARNING: This uses a short-prompt Mac benchmark and ASSUMED prefill time.")
    print("Not a reliable student-capacity or hardware recommendation.")
    print("Replace with measured production latencies, run arrival-burst simulations,")
    print("include context length, KV cache, cold starts, cancellation and worker failures.")
    print("Even if mean arrival rate is sustainable, classroom bursts may overwhelm queues.")
if __name__=="__main__":
    main()
