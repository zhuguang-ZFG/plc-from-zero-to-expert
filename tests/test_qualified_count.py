"""Execute the downloadable event chain and check the actual published records."""
import csv
from itertools import product
import json
from pathlib import Path
import sys
import unittest
import xml.etree.ElementTree as ET

from st_runtime import Library

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from qualified_count import gate_trace, qualified_trace, lesson_samples

SOURCE = ROOT / 'manuscript/assets/examples/ladder/FB_QualifiedBatch.st'


class QualifiedCountTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.library = Library([SOURCE])

    def compare_source(self, samples):
        block = self.library.instance('FB_QualifiedBatch')
        frames = qualified_trace(samples)
        for frame, (now, blocked, enable, reset) in zip(frames, samples):
            block.call(now, dict(xPhotoBlocked=bool(blocked), xEnable=bool(enable), xResetEvent=bool(reset)))
            for key, st in [('confirmed','xConfirmed'), ('clear','xClear'), ('armed','xArmed'),
                            ('event','xCountEvent'), ('count','iCount'), ('full','xBatchFull'),
                            ('blocked_et','tonBlocked.ET'), ('clear_et','tonClear.ET'), ('rise','rtBlocked.Q')]:
                self.assertEqual(frame[key], block.get(st), (frame, st))
            for timer in ('tonBlocked', 'tonClear', 'rtBlocked'):
                self.assertEqual(block.data[timer].calls, block.calls)
            if frame['event']:
                self.assertTrue(frame['rise'] and frame['eligible'] and frame['enabled'] and not frame['reset'])
        return frames

    def test_reenable_does_not_create_arrival(self):
        frames = gate_trace()
        self.assertEqual([f['bad_event'] for f in frames], [0, 1, 0, 1])
        self.assertEqual([f['good_event'] for f in frames], [0, 1, 0, 0])
        samples = [(0, 0, 1, 0), (10, 0, 1, 0), (20, 0, 1, 0),
                   (30, 1, 0, 0), (40, 1, 0, 0), (50, 1, 0, 0), (60, 1, 1, 0), (90, 1, 1, 0)]
        self.assertEqual(self.compare_source(samples)[-1]['count'], 0)

    def test_noise_and_short_clear_do_not_duplicate_count(self):
        frames = self.compare_source(lesson_samples())
        self.assertEqual([f['now'] for f in frames if f['event']], [70, 170])
        at110 = next(f for f in frames if f['now'] == 110)
        self.assertTrue(at110['rise'])
        self.assertFalse(at110['eligible'])
        self.assertFalse(at110['event'])

    def test_startup_blocked_requires_stable_clear(self):
        samples = [(i * 10, level, 1, 0) for i, level in enumerate((1, 1, 1, 0, 0, 0, 1, 1, 1))]
        frames = self.compare_source(samples)
        self.assertEqual([f['now'] for f in frames if f['event']], [80])

    def test_reset_wins_and_does_not_recount_held_item(self):
        samples = [(0, 0, 1, 0), (10, 0, 1, 0), (20, 0, 1, 0),
                   (30, 1, 1, 0), (40, 1, 1, 0), (50, 1, 1, 1),
                   (60, 1, 1, 0), (80, 1, 1, 0), (90, 0, 1, 0), (110, 0, 1, 0),
                   (120, 1, 1, 0), (140, 1, 1, 0)]
        frames = self.compare_source(samples)
        self.assertEqual([f['now'] for f in frames if f['event']], [140])
        self.assertTrue(frames[5]['rise'])
        self.assertFalse(frames[5]['armed'])

    def test_exact_twenty_ms_threshold_and_explicit_batch_cap(self):
        samples = [(0, 0, 1, 0), (19, 0, 1, 0), (20, 0, 1, 0),
                   (30, 1, 1, 0), (49, 1, 1, 0), (50, 1, 1, 0)]
        for start in (60, 120, 180):
            samples.extend([(start, 0, 1, 0), (start+20, 0, 1, 0),
                            (start+30, 1, 1, 0), (start+50, 1, 1, 0)])
        frames = self.compare_source(samples)
        self.assertFalse(frames[1]['armed'])
        self.assertTrue(frames[2]['armed'])
        self.assertFalse(frames[4]['confirmed'])
        self.assertTrue(frames[5]['event'])
        self.assertEqual(sum(f['event'] for f in frames), 4)
        self.assertEqual(frames[-1]['count'], 2)
        self.assertTrue(frames[-1]['full'])

    def test_512_input_sequences_including_enable_and_reset(self):
        prefix = [(0, 0, 1, 0), (10, 0, 1, 0), (20, 0, 1, 0)]
        for values in product((False, True), repeat=9):
            samples = prefix + [(now, *values[index*3:index*3+3]) for index, now in enumerate((30, 40, 60))]
            self.compare_source(samples)

    def test_invalid_time_is_rejected(self):
        for samples in ([(-1, 0, 1, 0)], [(0, 0, 1, 0), (0, 1, 1, 0)]):
            with self.assertRaises(ValueError):
                qualified_trace(samples)

    def test_source_svg_static_table_and_blank_csv_are_synchronized(self):
        page = (ROOT / 'manuscript/ch11.md').read_text(encoding='utf-8')
        region = page.split('<!-- qualified-source:start -->')[1].split('<!-- qualified-source:end -->')[0]
        self.assertEqual(region.split('```iecst\n')[1].split('\n```')[0].strip(), SOURCE.read_text(encoding='utf-8').strip())
        ns = {'s': 'http://www.w3.org/2000/svg'}
        frames = qualified_trace(lesson_samples())
        for name, expected in [('enable', gate_trace()), ('qualified', frames)]:
            svg = ET.parse(ROOT / f'manuscript/assets/lad/lad-count-{name}.svg').getroot()
            self.assertEqual(json.loads(svg.find('s:metadata', ns).text), expected)
            self.assertEqual(int(svg.attrib['data-step-count']), len(expected))
            self.assertEqual(len(svg.findall('.//s:g[@data-step-note]', ns)), len(expected))
        region = page.split('<!-- qualified-trace:start -->')[1].split('<!-- qualified-trace:end -->')[0]
        rows = [r for r in region.splitlines() if r.startswith('| ')][2:]
        self.assertEqual(len(rows), len(frames))
        for row, frame in zip(rows, frames):
            self.assertEqual([c.strip() for c in row.strip('|').split('|')],
                             [str(int(frame[k])) for k in ('now','blocked','blocked_et','clear_et','rise','eligible','event','count')])
        with (ROOT / 'manuscript/assets/examples/ladder/qualified-count-worksheet.csv').open(encoding='utf-8-sig', newline='') as stream:
            csv_rows = list(csv.reader(stream))
        self.assertEqual(len(csv_rows), len(frames) + 1)
        for row, frame in zip(csv_rows[1:], frames):
            self.assertEqual(row, [str(int(frame[k])) for k in ('now','blocked','enabled','reset')] + [''] * 7)


if __name__ == '__main__':
    unittest.main()
