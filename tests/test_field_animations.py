"""Check that the teaching sequences agree with their stated physical contracts."""
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools/illustrations'))
from gen_field import SCENES


class FieldSequenceTests(unittest.TestCase):
    def steps(self, name):
        return next(scene[4] for scene in SCENES if scene[0] == name)

    def test_encoder_counts_only_a_rising_edges_using_sampled_b(self):
        previous_a, total = 0, 0
        increments = []
        for _, (_, a, b, count, delta), _ in self.steps('field-encoder'):
            expected_delta = (1 if b == 0 else -1) if a and not previous_a else 0
            total += expected_delta
            self.assertEqual(delta, expected_delta)
            self.assertEqual(count, total)
            previous_a = a
            increments.append(delta)
        self.assertIn(1, increments)
        self.assertIn(-1, increments)

    def test_relative_and_absolute_paths_use_nonzero_start_and_distinct_goals(self):
        steps = self.steps('field-position')
        first, final = steps[0][1], steps[-1][1]
        self.assertEqual(first[:2], (250, 250))
        self.assertEqual(final[0] - first[0], 100)
        self.assertEqual(final[1], 100)
        self.assertNotEqual(final[0], final[1])
        for _, (relative, absolute, done), _ in steps:
            self.assertTrue(250 <= relative <= 350)
            self.assertTrue(100 <= absolute <= 250)
            if done:
                self.assertEqual((relative, absolute), (350, 100))

    def test_cylinder_end_switches_follow_ideal_endpoint_positions(self):
        for _, (position, command, home, end, fault), _ in self.steps('field-cylinder'):
            self.assertEqual(home, int(position == 0))
            self.assertEqual(end, int(position == 1))
            if fault:
                self.assertEqual(command, 1)
                self.assertEqual(end, 0)

    def test_fault_recovery_never_runs_while_fault_is_latched(self):
        steps = self.steps('field-recovery')
        states = {label: data for label, data, _ in steps}
        for _, (command, blocked, fault, acknowledged, state), _ in steps:
            if fault:
                self.assertEqual(command, 0)
            self.assertEqual(command, int(state == '运行'))
            if acknowledged:
                self.assertEqual(fault, 1)
        self.assertEqual(states['确认'][2:4], (1, 1))
        self.assertEqual(states['清原因'][2], 1)
        self.assertEqual(states['新复位'][0], 0)
        self.assertEqual(states['新启动'][0], 1)


if __name__ == '__main__':
    unittest.main()
