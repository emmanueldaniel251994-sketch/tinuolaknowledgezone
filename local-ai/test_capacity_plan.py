#!/usr/bin/env python3
"""Unit tests for capacity math only, not actual inference performance."""
import importlib.util
import pathlib
import unittest
P=pathlib.Path(__file__).with_name("capacity_plan.py")
spec=importlib.util.spec_from_file_location("capacity_plan",P)
module=importlib.util.module_from_spec(spec);spec.loader.exec_module(module)
class CapacityTests(unittest.TestCase):
    def test_50_students_three_questions(self):
        result=module.calculate()
        self.assertEqual(result["daily_questions"],150)
        self.assertEqual(result["average_questions_per_minute"],5)
        self.assertGreater(result["estimated_workers_at_average_arrival_rate"],0)
    def test_100_students_more_demand(self):
        a=module.calculate(students=50)
        b=module.calculate(students=100)
        self.assertEqual(b["daily_questions"],2*a["daily_questions"])
        self.assertGreaterEqual(b["estimated_workers_at_average_arrival_rate"],
                                a["estimated_workers_at_average_arrival_rate"])
    def test_invalid_values(self):
        for kwargs in [{"students":0},{"gen_tokens_per_second":0},
                       {"utilization":1.1},{"prefill_seconds":-1}]:
            with self.assertRaises(ValueError):module.calculate(**kwargs)
if __name__=="__main__":unittest.main(verbosity=2)
