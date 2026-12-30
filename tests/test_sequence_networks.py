"""Compare each published network with actual ST and the priority reference."""
import csv
from itertools import product
import json
from pathlib import Path
import re
import sys
import unittest
import xml.etree.ElementTree as ET

from st_runtime import Library, Parser

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from ladder_cases import sequence_step
from sequence_networks import NETWORKS, STATES, network_trace, scenarios

SOURCE = ROOT / 'manuscript/assets/examples/ladder/FB_SequenceLesson.st'
KEYS = ('start', 'stop', 'reset', 'permit', 'home', 'end')
ST_KEYS = ('xStartEvent', 'xStop', 'xResetEvent', 'xPermit', 'xHome', 'xEnd')


class SequenceNetworkTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.library = Library([SOURCE])
        source = SOURCE.read_text(encoding='utf-8')
        matches = list(re.finditer(r'^// (N\d+):', source, re.M))
        cls.chunks = []
        for index, match in enumerate(matches):
            end = matches[index + 1].start() if index + 1 < len(matches) else source.index('END_FUNCTION_BLOCK')
            cls.chunks.append((match[1], Parser(source[match.start():end]).statements()))

    def test_all_320_combinations_match_actual_st_at_each_network(self):
        self.assertEqual(tuple(number for number, _ in self.chunks), NETWORKS)
        for old in STATES:
            for combination in product((False, True), repeat=6):
                inputs = dict(zip(KEYS, combination))
                block = self.library.instance('FB_SequenceLesson')
                block.data.update(dict(zip(ST_KEYS, combination)))
                block.data.update(state=old, oldState=777, nextState=888, xExtend=old == 10, xRetract=old == 20)
                frames = network_trace(old, **inputs)
                for frame, (number, code) in zip(frames, self.chunks):
                    block.execute(code, 0)
                    for key, value in frame['after'].items():
                        self.assertEqual(block.data[key], value, (old, inputs, number, key))
                    self.assertEqual(frame['after']['oldState'], old)
                    if number not in ('N70', 'N80', 'N90'):
                        self.assertEqual(frame['after']['state'], old)
                final = frames[-1]['after']
                self.assertEqual(final['state'], sequence_step(old, **inputs))
                self.assertFalse(final['xExtend'] and final['xRetract'])

    def test_candidate_overrides_never_generate_retract_pulse(self):
        frames = network_trace(10, end=True, stop=True, permit=False)
        by_number = {f['network']: f['after'] for f in frames}
        self.assertEqual([by_number[n]['nextState'] for n in ('N30', 'N61', 'N63')], [20, 0, 90])
        self.assertFalse(any(f['after']['xRetract'] for f in frames))
        self.assertTrue(by_number['N70']['xExtend'])
        self.assertFalse(by_number['N80']['xExtend'])

    def test_full_source_keeps_memory_across_normal_and_fault_calls(self):
        block = self.library.instance('FB_SequenceLesson')
        samples = [dict(home=True), dict(home=True, start=True), {}, dict(end=True), {},
                   dict(home=True), dict(home=True), dict(home=True, start=True),
                   dict(permit=False), dict(home=True, reset=True, start=True), dict(home=True)]
        old = 0
        for index, inputs in enumerate(samples):
            normalized = dict(start=False, stop=False, reset=False, permit=True, home=False, end=False)
            normalized.update(inputs)
            expected = sequence_step(old, **normalized)
            block.call(index * 10, dict(zip(ST_KEYS, (normalized[k] for k in KEYS))))
            self.assertEqual(block.data['state'], expected)
            self.assertEqual(block.data['xExtend'], expected == 10)
            self.assertEqual(block.data['xRetract'], expected == 20)
            old = expected

    def test_seven_exercises(self):
        cases = [(10, {}, 10), (20, dict(home=True), 30), (20, dict(home=True, stop=True), 0),
                 (90, dict(home=True, reset=True, permit=False), 90),
                 (90, dict(home=True, reset=True, start=True), 0),
                 (10, dict(home=True, end=True), 90), (90, dict(stop=True), 90)]
        for old, inputs, expected in cases:
            self.assertEqual(network_trace(old, **inputs)[-1]['after']['state'], expected)

    def test_source_and_published_records_are_synchronized(self):
        page = (ROOT / 'manuscript/ladder-sequence.md').read_text(encoding='utf-8')
        source = SOURCE.read_text(encoding='utf-8').strip()
        self.assertEqual(page.split('```iecst\n')[1].split('\n```')[0].strip(), source)
        for key in ('state', 'xExtend', 'xRetract'):
            self.assertEqual(len(re.findall(r'^' + key + r'\s*:=', source, re.M)), 1)
        ns = {'s': 'http://www.w3.org/2000/svg'}
        for scenario in scenarios():
            frames = network_trace(scenario['old'], **scenario['inputs'])
            svg = ET.parse(ROOT / f'manuscript/assets/lad/lad-sequence-{scenario["key"]}.svg').getroot()
            self.assertEqual(json.loads(svg.find('s:metadata', ns).text), json.loads(json.dumps(frames)))
            self.assertEqual(int(svg.attrib['data-step-count']), 11)
            self.assertEqual(len(svg.findall('.//s:g[@data-step-note]', ns)), 11)
            region = page.split('<!-- trace-' + scenario['key'] + ':start -->')[1].split('<!-- trace-')[0]
            rows = [row for row in region.splitlines() if row.startswith('| ')][2:]
            self.assertEqual(len(rows), 11)
            for row, frame in zip(rows, frames):
                expected = [frame['network']] + [str(int(frame['after'][key])) for key in
                            ('oldState', 'nextState', 'state', 'xExtend', 'xRetract')]
                self.assertEqual([cell.strip() for cell in row.strip('|').split('|')], expected)
        with (ROOT / 'manuscript/assets/examples/ladder/sequence-worksheet.csv').open(encoding='utf-8-sig', newline='') as stream:
            rows = list(csv.reader(stream))
        self.assertEqual(len(rows), 23)
        for index, scenario in enumerate(scenarios()):
            for row, frame in zip(rows[1 + index * 11:12 + index * 11], network_trace(scenario['old'], **scenario['inputs'])):
                expected = [scenario['key'], str(scenario['old'])] + [str(int(frame['inputs'][k])) for k in
                            ('start', 'reset', 'home', 'end', 'stop', 'permit')] + [frame['network']] + [''] * 6
                self.assertEqual(row, expected)


if __name__ == '__main__':
    unittest.main()
