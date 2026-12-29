"""Boundary contracts for the illustrated ladder lessons."""
import json
from itertools import product
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from ladder_cases import timer_trace, count_trace, edge_trace, interlock, sequence_step, gated_trace


class LadderCasesTests(unittest.TestCase):
    def test_timer_reference_times(self):
        levels = (0, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0)
        frames = timer_trace([(i * 500, v) for i, v in enumerate(levels)])
        self.assertEqual([f['ton'] for f in frames], [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0])
        self.assertEqual([f['tof'] for f in frames], [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0])
        self.assertEqual([f['tp'] for f in frames], [0, 1, 1, 1, 0, 0, 0, 0, 0, 0, 0])

    def test_timer_exact_boundary_and_interruption(self):
        frames = timer_trace([(0, 0), (5, 1), (1504, 1), (1505, 1), (1506, 0), (3005, 0), (3006, 0)])
        self.assertFalse(frames[2]['ton'])
        self.assertTrue(frames[3]['ton'])
        self.assertEqual(frames[4]['ton_et'], 0)
        self.assertTrue(frames[5]['tof'])
        self.assertFalse(frames[6]['tof'])
        self.assertTrue(frames[2]['tp'])
        self.assertFalse(frames[3]['tp'])
        alternate = timer_trace([(0, 0), (500, 1), (1000, 0), (2000, 0), (2500, 0)])
        self.assertFalse(any(f['ton'] for f in alternate))
        self.assertFalse(alternate[3]['tp'])
        self.assertFalse(alternate[4]['tof'])

    def test_time_contract(self):
        for samples, pt in (([(1, 1), (0, 1)], 1), ([(0, 0)], 0), ([(0, 0), (0, 1)], 1)):
            with self.assertRaises(ValueError):
                timer_trace(samples, pt)

    def test_counter_reset_dominates_and_held_level_not_recounted(self):
        frames = count_trace([(0, 0), (1, 0), (1, 0), (0, 0), (1, 0), (0, 0), (1, 1), (1, 0), (0, 0), (1, 0)])
        self.assertEqual([f['cv'] for f in frames], [0, 1, 1, 1, 2, 2, 0, 0, 0, 1])
        self.assertTrue(frames[4]['q'])
        self.assertTrue(frames[6]['edge'])
        self.assertFalse(frames[6]['q'])
        self.assertEqual(count_trace([(0, 0), (1, 0)] * 5)[-1]['cv'], 2)

    def test_no_first_event_then_correct_edges(self):
        frames = edge_trace()
        self.assertEqual([f['rise'] for f in frames], [0, 0, 1, 0, 0, 0, 1])
        self.assertEqual([f['fall'] for f in frames], [0, 0, 0, 0, 1, 0, 0])
        self.assertFalse(edge_trace((True, True))[0]['rise'])
        self.assertTrue(edge_trace((True, False))[1]['fall'])

    def test_interlock_all_input_combinations(self):
        for forward, reverse, permit, stop in product((False, True), repeat=4):
            actual = interlock(forward, reverse, permit, stop)
            self.assertFalse(all(actual))
            if stop or not permit or forward == reverse:
                self.assertEqual(actual, (False, False))
            else:
                self.assertEqual(actual, (forward, reverse))

    def test_sequence_priority_and_no_cascade(self):
        for old in (0, 10, 20, 30, 90):
            for values in product((False, True), repeat=6):
                keys = ('start', 'stop', 'reset', 'permit', 'home', 'end')
                inputs = dict(zip(keys, values))
                new = sequence_step(old, **inputs)
                if not inputs['permit'] or (inputs['home'] and inputs['end']):
                    self.assertEqual(new, 90)
                elif old == 90:
                    self.assertEqual(new, 0 if inputs['reset'] and inputs['home'] else 90)
                elif inputs['stop']:
                    self.assertEqual(new, 0)
        self.assertEqual(sequence_step(10, end=True), 20)
        self.assertEqual(sequence_step(90, home=True, reset=True, start=True), 0)
        self.assertEqual(sequence_step(0, home=True, start=True, reset=True), 0)
        self.assertEqual(sequence_step(0, start=True), 0)

    def test_gated_timer_wrong_vs_correct(self):
        frames = gated_trace()
        self.assertEqual((frames[2]['bad_et'], frames[2]['ton_et']), (500, 0))
        self.assertEqual((frames[-1]['bad_q'], frames[-1]['ton']), (True, False))

    def test_actual_svg_traces_and_accessible_steps(self):
        ns = {'s': 'http://www.w3.org/2000/svg'}
        for name in ('timer-counter', 'count', 'edge', 'interlock', 'sequence', 'double-coil', 'gated-timer'):
            root = ET.parse(ROOT / f'manuscript/assets/lad/lad-{name}.svg').getroot()
            frames = json.loads(root.find('s:metadata', ns).text)
            self.assertEqual(len(frames), int(root.attrib['data-step-count']))
            self.assertEqual(len(root.findall('.//s:g[@data-step-note]', ns)), len(frames))
            if name == 'timer-counter':
                self.assertEqual([int(f['ton']) for f in frames], [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0])
            if name == 'count':
                self.assertEqual([f['cv'] for f in frames], [0, 1, 1, 1, 2, 0, 0, 0, 1])
            if name == 'sequence':
                self.assertEqual([f['state'] for f in frames], [0, 10, 10, 20, 20, 30, 0, 10, 90, 0, 0])
            if name == 'edge':
                self.assertEqual([int(f['fall']) for f in frames], [0, 0, 0, 0, 1, 0, 0])


if __name__ == '__main__':
    unittest.main()
