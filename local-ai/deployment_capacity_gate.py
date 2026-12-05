#!/usr/bin/env python3
"""Conservative deployment capacity gate based on an observed inference batch.

This is a planning signal, NOT a statistically valid performance benchmark.
The observed CI runner may differ greatly from a purchased production machine.
"""
import argparse
import math

def estimate(students, questions_each, window_minutes, measured_requests,
             measured_seconds, queue_slots, timeout_seconds):
    if min(students, questions_each, window_minutes, measured_requests,
           measured_seconds, queue_slots, timeout_seconds) <= 0:
        raise ValueError("All inputs must be positive")
    total = students * questions_each
    rate_per_minute = measured_requests * 60.0 / measured_seconds
    required_rate = total / window_minutes
    minimum_workers = max(1, math.ceil(required_rate / rate_per_minute))
    # Floor capacity: default one active+8 waiting, independent of total enrollment.
    burst_rejections = max(0, students - queue_slots)
    serial_estimate = total / rate_per_minute
    return {
        "daily_or_session_requests": total,
        "observed_requests_per_minute": rate_per_minute,
        "required_requests_per_minute": required_rate,
        "illustrative_minimum_workers": minimum_workers,
        "unadmitted_if_all_arrive_at_once": burst_rejections,
        "one_worker_processing_minutes": serial_estimate,
        "single_response_timeout_seconds": timeout_seconds,
        "meets_average_rate_on_one_worker": required_rate <= rate_per_minute,
        "all_students_fit_immediate_queue": students <= queue_slots,
    }

def main():
    p = argparse.ArgumentParser(description="School AI enrollment capacity gate (illustrative)")
    p.add_argument("--students",type=int,default=50)
    p.add_argument("--questions",type=int,default=3)
    p.add_argument("--window-minutes",type=float,default=30.0)
    p.add_argument("--requests-measured",type=int,default=3)
    p.add_argument("--seconds-measured",type=float,default=47.4)
    p.add_argument("--queue-slots",type=int,default=9)
    p.add_argument("--timeout-seconds",type=float,default=55.0)
    args=p.parse_args()
    try:
        result=estimate(args.students,args.questions,args.window_minutes,
                        args.requests_measured,args.seconds_measured,
                        args.queue_slots,args.timeout_seconds)
    except ValueError as exc:
        p.error(str(exc))
    print("Tambo classroom planning gate — NOT a production certification")
    print("Observed on an ephemeral CI runner: %d requests in %.1fs." %
          (args.requests_measured,args.seconds_measured))
    print("Students: %d; questions each: %d; arrival window: %.0f minutes." %
          (args.students,args.questions,args.window_minutes))
    print("Observed %.2f requests/minute; required %.2f requests/minute." %
          (result["observed_requests_per_minute"],result["required_requests_per_minute"]))
    print("One-worker processing estimate: %.1f minutes (not including network or bursts)." %
          result["one_worker_processing_minutes"])
    print("Simple rate-only minimum workers: %d (NOT a deployment recommendation)." %
          result["illustrative_minimum_workers"])
    print("If all %d students submit at once, at least %d cannot enter a %d-slot queue." %
          (args.students,result["unadmitted_if_all_arrive_at_once"],args.queue_slots))
    good=(result["meets_average_rate_on_one_worker"] and result["all_students_fit_immediate_queue"])
    print("PROVISIONAL GATE:", "RATE/QUEUE FIT" if good else "NOT READY FOR ASSUMED CLASSROOM PATTERN")
    print("Production release still requires paid-host approval, real-host load test, p95 latency,")
    print("teacher review, authentication/guardian approval, and safe HTTPS ingress.")

if __name__ == "__main__":
    main()
