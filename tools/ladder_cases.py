"""Deterministic teaching traces; ideal sampled time, not a PLC runtime."""


def timer_trace(samples, pt=1500):
    if pt <= 0 or any(b[0] <= a[0] for a, b in zip(samples, samples[1:])):
        raise ValueError('positive PT and strictly increasing call times required')
    on_since = off_since = pulse_since = None
    previous = tof = False
    frames = []
    for now, level in samples:
        level = bool(level)
        if not level:
            on_since = None
        elif on_since is None:
            on_since = now
        ton_et = 0 if on_since is None else min(pt, now - on_since)
        if level:
            tof, off_since = True, None
        elif previous:
            off_since = now
        tof_et = 0 if off_since is None else min(pt, now - off_since)
        if off_since is not None and now - off_since >= pt:
            tof = False
        if pulse_since is not None and now - pulse_since >= pt:
            pulse_since = None
        if level and not previous and pulse_since is None:
            pulse_since = now
        frames.append(dict(label=f't = {now} ms / IN = {int(level)}', now=now, level=level,
                           ton=level and ton_et >= pt, ton_et=ton_et,
                           tof=tof, tof_et=tof_et, tp=pulse_since is not None))
        previous = level
    return frames


def count_trace(samples, pv=2):
    previous, cv = False, 0
    result = []
    for level, reset in samples:
        edge = bool(level and not previous)
        cv = 0 if reset else min(pv, cv + int(edge))
        result.append(dict(label=f'第 {len(result)+1} 次调用', level=bool(level), reset=bool(reset),
                           edge=edge, cv=cv, q=cv >= pv))
        previous = bool(level)
    return result


def interlock(forward, reverse, permit=True, stop=False):
    allowed = permit and not stop
    return (bool(allowed and forward and not reverse), bool(allowed and reverse and not forward))


def sequence_step(old, *, start=False, stop=False, reset=False, permit=True, home=False, end=False):
    """start/reset are accepted one-call events, after first-call suppression."""
    if not permit or (home and end):
        return 90
    if old == 90:
        return 0 if reset and home else 90
    if stop:
        return 0
    if old == 0 and start and not reset and home:
        return 10
    if old == 10 and end:
        return 20
    if old == 20 and home:
        return 30
    if old == 30:
        return 0
    return old


def sequence_trace():
    samples = [dict(home=True), dict(home=True, start=True), dict(), dict(end=True),
               dict(), dict(home=True), dict(home=True), dict(home=True, start=True),
               dict(permit=False), dict(home=True, reset=True, start=True), dict(home=True)]
    old, result = 0, []
    for inputs in samples:
        new = sequence_step(old, **inputs)
        result.append(dict(label=f'旧状态 {old} → 本轮写入 {new}', old=old, state=new,
                           inputs=inputs, extend=new == 10, retract=new == 20))
        old = new
    return result


def edge_trace(levels=(False, False, True, True, False, False, True)):
    """Both detectors synchronized to the initial level; no first-call event."""
    result = []
    previous = levels[0]
    for level in levels:
        result.append(dict(label=f'第 {len(result)+1} 次调用', level=bool(level), previous=bool(previous),
                           rise=bool(level and not previous), fall=bool(previous and not level)))
        previous = level
    return result


def gated_trace():
    samples = [(0, True), (500, True), (1000, False), (1500, False), (2000, True)]
    correct = timer_trace(samples, pt=1000)
    since = None
    et, q = 0, False
    for frame in correct:
        if frame['level']:
            if since is None:
                since = frame['now']
            et = min(1000, frame['now'] - since)
            q = et >= 1000
        frame.update(bad_et=et, bad_q=q)
    return correct
