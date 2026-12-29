"""Check stop priority, observation separation and published exercise data."""
import csv
import json
from itertools import product
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from ladder_diagnostics import command, contact_frames, observation_cases


class LadderDiagnosisTests(unittest.TestCase):
    def test_every_input_combination_matches_requirement(self):
        for stop, ready, jog in product((False, True), repeat=3):
            expected = (stop, ready, jog) == (True, True, True)
            self.assertEqual(command(stop, ready, jog), expected)
        self.assertTrue(command(False, True, True, inverted_stop=True))
        self.assertFalse(command(True, True, True, inverted_stop=True))

    def test_request_release_stop_and_recovery_are_not_latched(self):
        self.assertEqual([command(True, True, jog) for jog in (0, 1, 1, 0)], [0, 1, 1, 0])
        self.assertEqual([command(stop, True, True) for stop in (1, 0, 1)], [1, 0, 1])
        self.assertEqual([command(True, ready, True) for ready in (1, 0, 1)], [1, 0, 1])

    def test_same_input_cannot_distinguish_pressed_from_broken_wire(self):
        frames = contact_frames()
        self.assertNotEqual(frames[2]['physical'], frames[3]['physical'])
        for key in ('stop_ok', 'ready', 'jog', 'correct', 'wrong'):
            self.assertEqual(frames[2][key], frames[3][key])
        self.assertEqual([f['correct'] for f in frames], [0, 1, 0, 0, 0])
        self.assertEqual([f['wrong'] for f in frames], [0, 0, 1, 1, 0])

    def test_observations_do_not_collapse_command_into_feedback(self):
        cases = observation_cases()
        self.assertEqual([f['cmd'] for f in cases], [1, 0, 1, 1, 1, 0])
        self.assertEqual([(f['cmd'], f['image'], f['voltage'], f['feedback']) for f in cases],
                         [(1, 1, 1, 1), (0, 0, 0, 0), (1, 0, 0, 0),
                          (1, 1, 0, 0), (1, 1, 1, 0), (0, 0, 0, 0)])

    def test_svg_exercise_and_csv_share_observations(self):
        ns = {'s': 'http://www.w3.org/2000/svg'}
        for name, expected in [('contacts', contact_frames()), ('chain', observation_cases())]:
            svg = ET.parse(ROOT / f'manuscript/assets/lad/lad-diagnostic-{name}.svg').getroot()
            self.assertEqual(json.loads(svg.find('s:metadata', ns).text), expected)
            self.assertEqual(int(svg.attrib['data-step-count']), len(expected))
            self.assertEqual(len(svg.findall('.//s:g[@data-step-note]', ns)), len(expected))
        source = ROOT / 'manuscript/ladder-diagnostics.md'
        text = source.read_text(encoding='utf-8')
        published = text.split('<!-- observations:start -->')[1].split('<!-- observations:end -->')[0]
        rows = [line for line in published.splitlines() if line.startswith('| ')][2:]
        with (ROOT / 'manuscript/assets/examples/ladder/diagnosis-worksheet.csv').open(encoding='utf-8-sig', newline='') as stream:
            csv_rows = list(csv.reader(stream))
        self.assertEqual(len(csv_rows), 7)
        self.assertEqual(len(rows), 6)
        for index, f in enumerate(observation_cases()):
            expected = [f['id']] + [str(int(f[k])) for k in
                        ('stop_ok', 'ready', 'jog', 'image', 'voltage', 'feedback')]
            self.assertEqual([cell.strip() for cell in rows[index].strip('|').split('|')], expected)
            self.assertEqual(csv_rows[index + 1], expected + [''] * 5)


if __name__ == '__main__':
    unittest.main()
