"""Offline numerical companion for ch12. This is not a PLC compiler or runtime."""
from dataclasses import dataclass
import math


@dataclass(frozen=True)
class Parameters:
    ts: float = 0.01
    kp: float = 3.0
    ti: float = 2.0
    td: float = 0.0
    tf: float = 0.05
    bias: float = 20.0
    low: float = 0.0
    high: float = 100.0


class PID:
    def __init__(self, parameters=Parameters()):
        self.config = parameters
        self.out = self.p = self.i = self.d = self.previous_pv = 0.0
        self.initialized = self.previous_auto = self.parameter_error = False

    def step(self, sp, pv, *, manual=20.0, auto=True, reset=False):
        c = self.config
        if not all(math.isfinite(v) for v in (sp, pv, manual, c.ts, c.kp, c.ti, c.td, c.tf, c.bias, c.low, c.high)):
            raise ValueError('The published example requires finite inputs')
        self.parameter_error = (c.ts <= 0 or c.kp <= 0 or c.ti < 0 or c.td < 0
                                or (c.td > 0 and c.tf <= 0) or c.high <= c.low)
        if self.parameter_error:
            self.out = self.p = self.i = self.d = 0.0
            self.initialized = self.previous_auto = False
            return self.out
        clamp = lambda value: min(c.high, max(c.low, value))
        error = sp - pv
        self.p = c.kp * error
        if reset or not self.initialized:
            self.previous_pv, self.d = pv, 0.0
            self.out = clamp(manual)
            self.i = self.out - c.bias - self.p if c.ti > 0 else 0.0
            self.initialized, self.previous_auto = True, False
            return self.out
        if c.td > 0:
            raw_d = -c.kp * c.td * (pv - self.previous_pv) / c.ts
            self.d += c.ts / (c.tf + c.ts) * (raw_d - self.d)
        else:
            self.d = 0.0
        if not auto:
            self.out = clamp(manual)
            self.i = self.out - c.bias - self.p - self.d if c.ti > 0 else 0.0
        else:
            if c.ti > 0:
                if not self.previous_auto:
                    self.i = self.out - c.bias - self.p - self.d
                else:
                    self.i += c.kp * error * c.ts / c.ti
            else:
                self.i = 0.0
            raw_out = c.bias + self.p + self.i + self.d
            self.out = clamp(raw_out)
            if c.ti > 0:
                self.i += self.out - raw_out
        self.previous_pv, self.previous_auto = pv, auto
        return self.out


def simulate(kp, ti):
    controller = PID(Parameters(kp=kp, ti=ti))
    pv = 20.0
    controller.step(20.0, pv, manual=20.0, auto=False, reset=True)
    rows = [dict(time_s=0.0, sp=20.0, pv=pv, output=20.0)]
    for tick in range(2000):
        sp = 20.0 if tick < 200 else 60.0
        output = controller.step(sp, pv)
        pv += 0.01 / 2.01 * (output - pv)
        rows.append(dict(time_s=(tick + 1) / 100, sp=sp, pv=pv, output=output))
    return rows


def metrics(rows):
    after = [row for row in rows if row['sp'] == 60.0]
    t10 = next((row['time_s'] for row in after if row['pv'] >= 24), None)
    t90 = next((row['time_s'] for row in after if row['pv'] >= 56), None)
    tail = [row['pv'] for row in rows[-200:]]
    return dict(overshoot_pct=max(0.0, (max(row['pv'] for row in after) - 60) / 40 * 100),
                rise_s=None if t10 is None or t90 is None else t90 - t10,
                final_error=60 - rows[-1]['pv'], tail_range=max(tail) - min(tail))


GROUPS = (('A', 2.0, 0.0), ('B', 6.0, 0.5), ('C', 3.0, 2.0))


if __name__ == '__main__':
    for name, kp, ti in GROUPS:
        print(name, metrics(simulate(kp, ti)))
