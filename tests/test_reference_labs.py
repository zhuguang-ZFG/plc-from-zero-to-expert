"""Numerical contracts and downloadable data used by the textbook labs."""
import csv
from dataclasses import replace
import math
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from pid_reference import PID, Parameters, GROUPS, metrics, simulate
from filter_reference import run, statistics


class PIDTests(unittest.TestCase):
    def test_invalid_parameters_report_error_without_division(self):
        for change in ({'kp': 0}, {'ts': 0}, {'ti': -1}, {'td': -1},
                       {'td': 1, 'tf': 0}, {'high': 0}):
            with self.subTest(change=change):
                controller = PID(replace(Parameters(), **change))
                self.assertEqual(controller.step(60, 20), 0)
                self.assertTrue(controller.parameter_error)

    def test_nonfinite_inputs_rejected_by_offline_model(self):
        for value in (math.nan, math.inf, -math.inf):
            with self.assertRaises(ValueError):
                PID().step(value, 20)

    def test_manual_tracking_and_first_automatic_sample(self):
        controller = PID()
        controller.step(20, 20, manual=37, auto=False)
        for sp in (60, 10, 90):
            self.assertEqual(controller.step(sp, 20, manual=37, auto=False), 37)
        self.assertAlmostEqual(controller.step(90, 20), 37)
        self.assertGreater(controller.step(90, 20), 37)

    def test_saturation_does_not_accumulate_integral(self):
        controller = PID()
        controller.step(1000, 0)
        for _ in range(10):
            controller.step(1000, 0)
        integral = controller.i
        for _ in range(1000):
            self.assertEqual(controller.step(1000, 0), 100)
            self.assertAlmostEqual(controller.i, integral)
        self.assertEqual(controller.step(0, 1000), 0)

    def test_reset_replays_initial_state(self):
        controller = PID(Parameters(td=.2))
        controller.step(60, 20, manual=37, reset=True)
        before = (controller.out, controller.i, controller.d)
        for _ in range(100):
            controller.step(90, 30)
        controller.step(60, 20, manual=37, reset=True)
        self.assertEqual((controller.out, controller.i, controller.d), before)
        self.assertEqual(controller.step(60, 20), 37)

    def test_derivative_uses_pv_and_is_filtered(self):
        controller = PID(Parameters(td=.2))
        controller.step(20, 20)
        controller.step(60, 20)
        self.assertEqual(controller.d, 0)
        controller.step(60, 21)
        self.assertAlmostEqual(controller.d, -10)
        controller.step(60, 21)
        self.assertAlmostEqual(controller.d, -10 * 5 / 6)

    def test_p_only_and_unreached_rise_time(self):
        controller = PID(Parameters(kp=2, ti=0))
        controller.step(60, 20)
        self.assertEqual(controller.step(60, 20), 100)
        self.assertEqual(controller.i, 0)
        result = metrics(simulate(2, 0))
        self.assertIsNone(result['rise_s'])
        self.assertAlmostEqual(result['final_error'], 40 / 3, places=6)

    def test_published_csv_matches_recomputed_samples(self):
        path = ROOT / 'manuscript/assets/examples/pid/pid-reference.csv'
        with path.open(encoding='utf-8', newline='') as source:
            data = list(csv.DictReader(source))
        self.assertEqual(len(data), 6003)
        for group, kp, ti in GROUPS:
            saved = [row for row in data if row['group'] == group]
            expected = simulate(kp, ti)
            self.assertEqual(len(saved), len(expected))
            for actual, target in zip(saved, expected):
                for key, value in target.items():
                    self.assertAlmostEqual(float(actual[key]), value, places=8)
        result = metrics(simulate(3, 2))
        self.assertLess(result['overshoot_pct'], 10)
        self.assertLess(abs(result['final_error']), .5)
        self.assertLess(result['tail_range'], .1)

    def test_downloadable_st_matches_displayed_source(self):
        text = (ROOT / 'manuscript/ch12.md').read_text(encoding='utf-8')
        for path in (ROOT / 'manuscript/assets/examples/pid').glob('*.st'):
            self.assertIn('```iecst\n' + path.read_text(encoding='utf-8').rstrip() + '\n```', text)


class FilterTests(unittest.TestCase):
    def test_periodic_noise_statistics_and_cancellation(self):
        result = statistics(run())
        for actual, expected in zip(result, (.628459177274, .083852549156, .040765708306, .138565517506)):
            self.assertAlmostEqual(actual, expected, places=10)
        self.assertAlmostEqual(statistics(run(16))[1], 0)

    def test_filter_lab_sample_contract(self):
        rows = run()
        self.assertEqual(len(rows), 600)
        self.assertEqual(rows[0], (1, 19, 19, 19, 19))
        self.assertLess(rows[198][1], 22)
        self.assertGreater(rows[199][1], 78)
        self.assertEqual(len([r for r in rows if 97 <= r[0] <= 192]), 96)


if __name__ == '__main__':
    unittest.main()
