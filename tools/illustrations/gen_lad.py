"""Compatibility entry point for the five original ladder asset paths."""
from gen_ladder_basics import build_start_stop, build_conveyor
from gen_ladder_cases import build_timer_counter, build_edge, build_alarm_mode

if __name__ == '__main__':
    for build in (build_start_stop, build_conveyor, build_timer_counter, build_edge, build_alarm_mode):
        build()
