"""Behavioral checks for the ch08 teaching sequences, not ST execution."""
from copy import deepcopy
from itertools import product
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from ladder_reference import conveyor_step


class ConveyorTeachingTests(unittest.TestCase):
    def step(self, state, time, **changes):
        return conveyor_step(state, dict(permit=True, **changes), time)

    def running(self):
        return self.step(self.step({}, 0), 10, start=True)

    def faulted(self):
        return conveyor_step(self.running(), dict(permit=False), 20)

    def test_missing_permit_defaults_match_st_false_input(self):
        state = conveyor_step({}, {}, 0)
        self.assertTrue(state['fault'])
        self.assertFalse(state['output'])

    def test_held_start_at_boot_and_after_stop_requires_release(self):
        state = self.step({}, 0, start=True)
        for tick in range(1, 5):
            state = self.step(state, tick * 10, start=True)
            self.assertFalse(state['output'])
        state = self.step(state, 50)
        state = self.step(state, 60, start=True)
        self.assertTrue(state['output'])
        state = self.step(state, 70, start=True, stop=True)
        self.assertFalse(state['output'])
        state = self.step(state, 80, start=True)
        self.assertFalse(state['output'])

    def test_ton_first_call_and_201_sample_boundary(self):
        state = self.running()
        for index in range(200):
            state = self.step(state, 20 + index * 10, blocked=True)
            self.assertFalse(state['fault'])
            self.assertEqual(state['elapsed'], index * 10)
        state = self.step(state, 2020, blocked=True)
        self.assertTrue(state['jam'])
        self.assertTrue(state['fault'])
        self.assertFalse(state['output'])
        state = self.step(state, 2030, blocked=True)
        self.assertFalse(state['jam'])
        self.assertTrue(state['fault'])

    def test_short_interruption_restarts_timer(self):
        state = self.step(self.running(), 20, blocked=True)
        state = self.step(state, 1520, blocked=True)
        self.assertEqual(state['elapsed'], 1500)
        state = self.step(state, 1530)
        state = self.step(state, 1540, blocked=True)
        self.assertEqual(state['elapsed'], 0)
        self.assertFalse(state['fault'])

    def test_rejected_reset_is_not_replayed_after_cause_clears(self):
        state = self.faulted()
        state = self.step(state, 30, reset=True, blocked=True)
        self.assertTrue(state['fault'])
        state = self.step(state, 40, reset=True)
        self.assertTrue(state['fault'])
        state = self.step(state, 50)
        state = self.step(state, 60, reset=True)
        self.assertFalse(state['fault'])
        self.assertFalse(state['output'])

    def test_same_call_reset_and_start_does_not_start(self):
        state = self.step(self.faulted(), 30, reset=True, start=True)
        self.assertTrue(state['reset_accepted'])
        self.assertFalse(state['fault'])
        self.assertFalse(state['output'])
        state = self.step(state, 40, start=True)
        self.assertFalse(state['output'])
        state = self.step(state, 50)
        self.assertTrue(self.step(state, 60, start=True)['output'])

    def test_rejected_reset_also_blocks_start_or_clears_running(self):
        for before in (self.step({}, 0), self.running()):
            state = self.step(before, 30, reset=True, start=True, blocked=True)
            self.assertFalse(state['reset_accepted'])
            self.assertFalse(state['output'])

    def test_all_input_combinations_preserve_priority_and_do_not_mutate(self):
        states = [self.step({}, 0), self.running(), self.faulted()]
        keys = ('start', 'stop', 'reset', 'permit', 'blocked')
        for state in states:
            for combination in product((False, True), repeat=5):
                inputs = dict(zip(keys, combination))
                before, source_inputs = deepcopy(state), deepcopy(inputs)
                after = conveyor_step(state, inputs, 100)
                self.assertEqual(state, before)
                self.assertEqual(inputs, source_inputs)
                if not inputs['permit']:
                    self.assertTrue(after['fault'])
                reset_event = state['synced'] and inputs['reset'] and not state['reset']
                if after['fault'] or inputs['stop'] or reset_event:
                    self.assertFalse(after['output'])
                self.assertEqual(after['output'], after['run'] and inputs['permit'] and not after['fault'])

    def test_download_matches_chapter_and_single_state_writers(self):
        source = (ROOT / 'manuscript/assets/examples/ladder/FB_Conveyor.st').read_text(encoding='utf-8').rstrip()
        chapter = (ROOT / 'manuscript/ch08.md').read_text(encoding='utf-8')
        self.assertIn('```iecst\n' + source + '\n```', chapter)
        for name in ('xFault', 'xRunLatch', 'xContactorOut'):
            # Declarations with initializers are excluded: assignments begin in column zero.
            self.assertEqual(sum(line.startswith(name + ' :=') for line in source.splitlines()), 1)


if __name__ == '__main__':
    unittest.main()
