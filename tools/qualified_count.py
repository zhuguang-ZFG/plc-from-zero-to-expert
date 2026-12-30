"""Sampled-time model for chapter 11; not a physical sensor simulator."""


def gate_trace():
    previous_good = previous_bad = False
    frames = []
    for index, (confirmed, enable) in enumerate(((False, True), (True, True), (True, False), (True, True))):
        bad_clk = confirmed and enable
        raw_event = confirmed and not previous_good
        bad_event = bad_clk and not previous_bad
        frames.append(dict(label=f't={index * 10} ms / 确认位={int(confirmed)}，使能={int(enable)}',
                           now=index * 10, confirmed=confirmed, enable=enable,
                           bad_clk=bad_clk, bad_event=bad_event, raw_event=raw_event,
                           good_event=raw_event and enable, previous_bad=previous_bad, previous_good=previous_good))
        previous_good, previous_bad = confirmed, bad_clk
    return frames


def qualified_trace(samples):
    """samples: (milliseconds, blocked, enabled, reset_event), strictly increasing."""
    blocked_since = clear_since = None
    previous = armed = False
    count = 0
    frames = []
    last_time = None
    for now, blocked, enabled, reset in samples:
        if now < 0 or (last_time is not None and now <= last_time):
            raise ValueError('nonnegative, strictly increasing sample times required')
        blocked, enabled, reset = bool(blocked), bool(enabled), bool(reset)
        if blocked:
            clear_since = None
            if blocked_since is None:
                blocked_since = now
        else:
            blocked_since = None
            if clear_since is None:
                clear_since = now
        blocked_et = 0 if blocked_since is None else min(20, now - blocked_since)
        clear_et = 0 if clear_since is None else min(20, now - clear_since)
        confirmed, clear = blocked and blocked_et >= 20, not blocked and clear_et >= 20
        rise = confirmed and not previous
        old_armed = armed
        if reset:
            armed = False
        elif clear:
            armed = True
        eligible = armed
        event = rise and armed and enabled and not reset
        if rise:
            armed = False
        count = 0 if reset else min(2, count + int(event))
        frames.append(dict(label=f't={now} ms / 遮挡={int(blocked)}，计件事件={int(event)}',
                           now=now, blocked=blocked, enabled=enabled, reset=reset,
                           blocked_et=blocked_et, clear_et=clear_et, confirmed=confirmed, clear=clear,
                           rise=rise, previous=previous, old_armed=old_armed, eligible=eligible,
                           armed=armed, event=bool(event), count=count, full=count >= 2))
        previous, last_time = confirmed, now
    return frames


def lesson_samples():
    # High and low excursions each need 20 elapsed ms, not merely two samples.
    levels = (0, 0, 0, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 0, 0, 1, 1, 1)
    return [(index * 10, level, True, False) for index, level in enumerate(levels)]
