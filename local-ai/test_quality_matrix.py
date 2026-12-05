#!/usr/bin/env python3
"""Deterministic course-matrix tests with synthetic curriculum."""
import importlib.util
from pathlib import Path
import unittest
name=Path(__file__).with_name("quality_matrix.py")
spec=importlib.util.spec_from_file_location("tkz_quality_matrix", name)
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class MatrixTests(unittest.TestCase):
    def setUp(self):
        self.db={
            "course-%02d"%i: {
                "name": "Test Course %d"%i,
                "weeks": [{"title": "Topic %d"%w} for w in range(1,13)]
            } for i in range(9)
        }
    def test_default_matrix_has_27_cases(self):
        cases=module.make_cases(self.db)
        self.assertEqual(len(cases),27)
        self.assertEqual({c["week"] for c in cases},{1,6,12})
        self.assertEqual(len({c["courseId"] for c in cases}),9)
    def test_all_weeks_108(self):
        cases=module.make_cases(self.db,tuple(range(1,13)))
        self.assertEqual(len(cases),108)
    def test_week_restrictions(self):
        for week in (0,13):
            with self.assertRaises(ValueError):module.make_cases(self.db,(week,))
if __name__=="__main__":unittest.main()
