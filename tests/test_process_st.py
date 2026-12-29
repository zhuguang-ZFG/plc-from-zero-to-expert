"""Regression scenarios executing the actual downloadable ST subset."""
from itertools import product
from pathlib import Path
import sys
import unittest

from st_runtime import Library, Parser, Timer

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'tools'))
from ladder_reference import conveyor_step


class ProcessSTTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        base = ROOT / 'manuscript/assets/examples'
        cls.library = Library(list((base/'wash').glob('*.st')) + list((base/'assembly').glob('*.st'))
                              + [base/'ladder/FB_Conveyor.st'])

    def call(self, block, **inputs):
        return block.call((block.last_time or 0) + 10, inputs)

    def wash(self):
        return self.library.instance('FB_WashStation').call(0, dict(
            xEStopNC=True, xDoorClosed=True, xPartPresent=True, xAllStopped=True,
            rTemp_C=20.0, rLevel_pct=0.0))

    def station(self):
        return self.library.instance('FB_Station').call(0, dict(
            xEnable=True, xPartInPlace=True, xFbOpen=True, xFbClosed=False,
            stCfg=dict(tClampDwell=20, tAssemble=30)))

    def assert_wash_off(self, block):
        for key in ('xValveIn', 'xHeater', 'xPump', 'xValveDrain', 'xFan'):
            self.assertFalse(block.data[key], key)

    def test_conveyor_rejected_reset_still_inhibits_start_in_actual_source(self):
        block = self.library.instance('FB_Conveyor').call(0, dict(xEStopNC=True))
        self.call(block, xStart=True, xReset=True, xPhotoBlocked=True)
        self.assertFalse(block.data['xResetAccepted'])
        self.assertTrue(block.data['xResetPulse'])
        self.assertFalse(block.data['xContactorOut'])
        self.call(block, xReset=False)
        self.assertFalse(block.data['xContactorOut'])
        self.call(block, xStart=False)
        self.call(block, xStart=True)
        self.assertTrue(block.data['xContactorOut'])

    def test_conveyor_source_and_reference_agree_across_input_sequences(self):
        keys = ('start', 'stop', 'reset', 'permit', 'blocked')
        st_keys = ('xStart', 'xStop', 'xReset', 'xEStopNC', 'xPhotoBlocked')
        for combination in product((False, True), repeat=5):
            block = self.library.instance('FB_Conveyor')
            state = {}
            # Includes healthy, running, permit-loss and rejected-reset situations.
            sequence = [(0, 0, 0, 1, 0), (1, 0, 0, 1, 0), combination,
                        combination, (0, 0, 0, 1, 0), (1, 0, 1, 1, 0)]
            for index, values in enumerate(sequence):
                now = index * 1000
                state = conveyor_step(state, dict(zip(keys, values)), now)
                block.call(now, dict(zip(st_keys, values)))
                for py_name, st_name in [('run','xRunning'), ('fault','xFault'), ('jam','xJam'),
                                          ('output','xContactorOut'), ('reset_accepted','xResetAccepted')]:
                    self.assertEqual(bool(state[py_name]), bool(block.data[st_name]), (values, st_name))

    def test_wash_stop_beats_completion_and_pause_in_every_active_state(self):
        for name in ('ST_DoorCheck','ST_Fill','ST_Heat','ST_Spray','ST_Drain','ST_Dry','ST_Paused','ST_Done'):
            block = self.wash()
            block.data['eState'] = self.library.enums[name]
            self.call(block, xStop=True, xPause=True, xStart=True, xResume=True,
                      rLevel_pct=80.0, rTemp_C=60.0, xPumpFb=True)
            self.assertEqual(block.get('eState'), self.library.enums['ST_Resetting'], name)
            self.assert_wash_off(block)

    def test_wash_common_fault_dominates_and_first_cause_is_retained(self):
        block = self.wash()
        self.call(block, xEStopNC=False, xStop=True, xReset=True)
        self.assertEqual(block.get('wFaultCode'), 1)
        self.assert_wash_off(block)
        self.call(block, xEStopNC=True, xDoorClosed=False)
        self.assertEqual(block.get('wFaultCode'), 1)
        self.assertEqual(block.get('eState'), self.library.enums['ST_Fault'])

    def test_wash_reset_requires_fresh_event_cause_clear_empty_and_stopped(self):
        block = self.wash()
        self.call(block, xEStopNC=False)
        self.call(block, xEStopNC=True, xReset=True, xPumpFb=True)
        self.call(block, xPumpFb=False)
        self.assertEqual(block.get('eState'), self.library.enums['ST_Fault'])
        self.call(block, xReset=False)
        self.call(block, xReset=True, xStart=True)
        self.assertEqual(block.get('eState'), self.library.enums['ST_Resetting'])
        self.assert_wash_off(block)
        self.call(block, xReset=False)
        self.call(block)
        self.assertEqual(block.get('eState'), self.library.enums['ST_Idle'])
        self.call(block, xStart=False)
        self.call(block, xStart=True)
        self.assertEqual(block.get('eState'), self.library.enums['ST_DoorCheck'])

    def test_wash_normal_cycle_has_independent_timers(self):
        b = self.wash()
        self.call(b, xStart=True)
        self.call(b, xStart=False)
        self.assertTrue(b.get('xValveIn'))
        self.call(b, rLevel_pct=80.0)
        self.assertTrue(b.get('xHeater'))
        self.call(b, rTemp_C=60.0)
        self.assertTrue(b.get('xPump'))
        b.call(50, dict(xPumpFb=True))
        b.call(60049)
        self.assertTrue(b.get('xPump'))
        b.call(60050)
        self.assertTrue(b.get('xValveDrain'))
        b.call(60060, dict(rLevel_pct=0.0, xPumpFb=False))
        self.assertTrue(b.get('xFan'))
        b.call(60070)
        b.call(150069)
        self.assertFalse(b.get('xCycleDone'))
        b.call(150070)
        self.assertTrue(b.get('xCycleDone'))
        self.assert_wash_off(b)

    def test_wash_pause_restarts_elapsed_and_held_resume_does_not_replay(self):
        b = self.wash()
        b.data['eState'] = self.library.enums['ST_Fill']
        b.call(10)
        b.call(29000, dict(xPause=True, xResume=True))
        self.assertEqual(b.get('eState'), self.library.enums['ST_Paused'])
        self.assertEqual(b.get('tonFill.ET'), 0)
        self.assert_wash_off(b)
        b.call(29010, dict(xPause=False))
        self.assertEqual(b.get('eState'), self.library.enums['ST_Paused'])
        b.call(29020, dict(xResume=False))
        b.call(29030, dict(xResume=True))
        b.call(29040)
        b.call(59039)
        self.assertNotEqual(b.get('eState'), self.library.enums['ST_Fault'])
        b.call(59040)
        self.assertEqual(b.get('wFaultCode'), 0x20)
        self.assert_wash_off(b)

    def test_wash_pump_feedback_grace_then_fault_same_call_outputs_off(self):
        b = self.wash()
        b.data['eState'] = self.library.enums['ST_Spray']
        b.call(10)
        b.call(1009)
        self.assertTrue(b.get('xPump'))
        b.call(1010)
        self.assertEqual(b.get('wFaultCode'), 0x40)
        self.assert_wash_off(b)

    def test_wash_invalid_state_faults_and_resetting_waits_for_real_feedback(self):
        b = self.wash()
        b.data['eState'] = 999
        self.call(b)
        self.assertEqual(b.get('wFaultCode'), 0xFFFF)
        self.assert_wash_off(b)
        b = self.wash()
        self.call(b, xStop=True, rLevel_pct=50.0)
        self.call(b, xStop=False, xAllStopped=False)
        self.assertEqual(b.get('eState'), self.library.enums['ST_Resetting'])
        self.call(b, rLevel_pct=0.0)
        self.assertEqual(b.get('eState'), self.library.enums['ST_Resetting'])
        self.call(b, xAllStopped=True)
        self.assertEqual(b.get('eState'), self.library.enums['ST_Idle'])

    def test_wash_heat_and_drain_timeouts_and_every_child_called_once(self):
        for state, timeout, code in [('ST_Heat',120000,0x30), ('ST_Drain',40000,0x50)]:
            b = self.wash()
            b.data['eState'] = self.library.enums[state]
            b.call(10, dict(rLevel_pct=80.0))
            b.call(timeout+9)
            self.assertNotEqual(b.get('eState'), self.library.enums['ST_Fault'])
            b.call(timeout+10)
            self.assertEqual(b.get('wFaultCode'), code)
            self.assert_wash_off(b)
            for key, value in b.data.items():
                if isinstance(value, Timer):
                    self.assertEqual(value.calls, b.calls, key)

    def test_station_normal_release_uses_open_feedback_and_done_pulses_once(self):
        b = self.station()
        self.call(b, xStartCmd=True)
        self.call(b, xStartCmd=False, xFbOpen=False)
        self.assertTrue(b.get('xClampCmd'))
        self.call(b, xFbClosed=True)
        self.assertEqual(b.get('eState'), self.library.enums['E_StationState.Dwell'])
        self.call(b)
        self.call(b)
        self.call(b)
        self.assertEqual(b.get('eState'), self.library.enums['E_StationState.Assemble'])
        for _ in range(4):
            self.call(b)
        self.assertEqual(b.get('eState'), self.library.enums['E_StationState.Release'])
        self.assertFalse(b.get('xClampCmd'))
        self.call(b, xFbClosed=False)
        self.assertFalse(b.get('fbClamp.xOut'))
        self.assertFalse(b.get('xDone'))
        self.call(b, xFbOpen=True)
        self.assertTrue(b.get('xDone'))
        self.call(b)
        self.assertFalse(b.get('xDone'))
        self.assertEqual(b.get('eState'), self.library.enums['E_StationState.WaitPart'])
        for key in ('fbClamp', 'tonDwell', 'tonWork', 'rtStart', 'rtReset'):
            self.assertEqual(b.data[key].calls, b.calls, key)

    def test_station_fault_output_latches_until_new_valid_reset(self):
        b = self.station()
        self.call(b, xStartCmd=True)
        self.call(b, xStartCmd=False, xFbOpen=False)
        b.call(30)
        b.call(1030)
        self.assertTrue(b.get('xFault'))
        self.assertFalse(b.get('xClampCmd'))
        self.call(b, xReset=True)
        self.call(b, xFbOpen=True)
        self.assertTrue(b.get('xFault'))
        self.call(b, xReset=False)
        self.call(b, xReset=True, xStartCmd=True)
        self.assertFalse(b.get('xFault'))
        self.assertFalse(b.get('xClampCmd'))
        self.call(b, xReset=False)
        self.assertEqual(b.get('eState'), self.library.enums['E_StationState.WaitPart'])

    def test_station_stop_and_feedback_loss_do_not_report_completion(self):
        for state in ('Clamp','Dwell','Assemble','Release'):
            b = self.station()
            b.data['eState'] = self.library.enums['E_StationState.'+state]
            self.call(b, xStop=True, xStartCmd=True, xFbOpen=False, xFbClosed=True)
            self.assertFalse(b.get('xClampCmd'))
            self.call(b, xStop=False, xFbOpen=True, xFbClosed=False)
            self.assertFalse(b.get('xDone'))
        b = self.station()
        b.data['eState'] = self.library.enums['E_StationState.Dwell']
        self.call(b, xFbOpen=False, xFbClosed=False)
        self.assertTrue(b.get('xFault'))
        self.assertFalse(b.get('xClampCmd'))

    def test_alarm_summary_and_top_program_propagate_fault_without_reset_deadlock(self):
        b = self.library.instance('PRG_AssemblyDemo')
        b.call(0, dict(xAutoSel=True, xDI_EStopNC=True, xDI_SafetyRelayOk=True,
                      xDI_DoorA=True, xDI_DoorB=True, xDI_OpenA=True, xDI_OpenB=True))
        self.call(b, xDI_DoorA=False)
        self.assertTrue(b.get('fbStationA.xFault'))
        self.assertEqual(b.get('g_wAlarmWord'), 1)
        self.assertFalse(b.get('xDO_MainContactor'))
        self.assertFalse(b.get('xDO_ClampB'))
        self.call(b, xDI_DoorA=True, xDI_Reset=True, g_xCycleStartA=True)
        self.assertFalse(b.get('fbStationA.xFault'))
        self.assertEqual(b.get('g_wAlarmWord'), 0)
        self.assertFalse(b.get('xDO_ClampA'))
        self.call(b, xDI_Reset=False)
        self.assertFalse(b.get('xDO_ClampA'))

    def test_station_illegal_state_and_conflicting_feedback_fault(self):
        for values in (dict(), dict(xFbClosed=True, xFbOpen=True)):
            b = self.station()
            if not values:
                b.data['eState'] = 999
            self.call(b, **values)
            self.assertTrue(b.get('xFault'))
            self.assertFalse(b.get('xClampCmd'))

    def test_station_two_cycles_restart_both_phase_timers(self):
        b = self.station()
        for cycle in range(2):
            self.call(b, xStartCmd=True)
            self.call(b, xStartCmd=False, xFbOpen=False)
            self.call(b, xFbClosed=True)
            self.call(b)
            self.assertEqual(b.get('tonDwell.ET'), 0, cycle)
            self.call(b)
            self.assertFalse(b.get('tonDwell.Q'))
            self.call(b)
            self.call(b)
            self.assertEqual(b.get('tonWork.ET'), 0, cycle)
            for _ in range(3):
                self.call(b)
            self.call(b, xFbClosed=False)
            self.call(b, xFbOpen=True)
            self.assertTrue(b.get('xDone'))
            self.call(b)
            self.assertEqual(b.get('eState'), self.library.enums['E_StationState.WaitPart'])

    def test_peer_fault_stops_other_cycle_and_cannot_restart_it_by_clearing_alarm(self):
        b = self.library.instance('PRG_AssemblyDemo').call(0, dict(
            xAutoSel=True, xDI_EStopNC=True, xDI_SafetyRelayOk=True,
            xDI_DoorA=True, xDI_DoorB=True, xDI_OpenA=True,
            xDI_ClosedB=True, xDI_PartB=True))
        b.data['fbStationB'].data['eState'] = self.library.enums['E_StationState.Assemble']
        self.call(b, xDI_DoorA=False, g_xCycleStartB=True)
        self.assertFalse(b.get('xDO_ClampB'))
        self.call(b, xDI_DoorA=True, xDI_Reset=True, xDI_ClosedB=False, xDI_OpenB=True)
        self.call(b, xDI_Reset=False)
        self.call(b)
        self.assertFalse(b.get('xDO_ClampB'))
        self.assertEqual(b.get('fbStationB.eState'), self.library.enums['E_StationState.WaitPart'])

    def test_every_process_download_is_embedded_verbatim_in_its_chapter(self):
        for folder, chapter in [('wash', 'ch10.md'), ('assembly', 'ch15.md')]:
            text = (ROOT/'manuscript'/chapter).read_text(encoding='utf-8')
            for path in (ROOT/'manuscript/assets/examples'/folder).glob('*.st'):
                self.assertIn('```iecst\n'+path.read_text(encoding='utf-8').rstrip()+'\n```', text, path.name)

    def test_interpreter_rejects_unsupported_syntax_and_keeps_instance_memory(self):
        with self.assertRaises(ValueError):
            Parser('Y := A * B;')
        with self.assertRaises(ValueError):
            Parser('RETURN;').statements()
        timer = Timer()
        timer.call(0, dict(IN=True, PT=20))
        timer.call(19, dict(IN=True, PT=20))
        self.assertFalse(timer.data['Q'])
        timer.call(20, dict(IN=True, PT=20))
        self.assertTrue(timer.data['Q'])
        timer.call(21, dict(IN=False, PT=20))
        self.assertEqual(timer.data['ET'], 0)
        a, b = self.station(), self.station()
        self.call(a, xEnable=False)
        self.assertFalse(b.get('xFault'))


if __name__ == '__main__':
    unittest.main()
