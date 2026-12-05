import importlib.util
import pathlib
import unittest
path=pathlib.Path(__file__).with_name("deployment_capacity_gate.py")
spec=importlib.util.spec_from_file_location("deployment_capacity_gate",path)
module=importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)

class GateTests(unittest.TestCase):
    def test_50_students_cannot_all_fit_nine_slots(self):
        r=module.estimate(50,3,30,3,47.4,9,55)
        self.assertEqual(r["unadmitted_if_all_arrive_at_once"],41)
        self.assertGreater(r["required_requests_per_minute"],r["observed_requests_per_minute"])
        self.assertFalse(r["meets_average_rate_on_one_worker"])
        self.assertEqual(r["illustrative_minimum_workers"],2)
    def test_zero_invalid(self):
        with self.assertRaises(ValueError):
            module.estimate(50,3,0,3,47.4,9,55)
    def test_five_student_staggered_pilot(self):
        r=module.estimate(5,1,30,3,47.4,9,55)
        self.assertTrue(r["meets_average_rate_on_one_worker"])
        self.assertTrue(r["all_students_fit_immediate_queue"])
if __name__=="__main__":unittest.main()
