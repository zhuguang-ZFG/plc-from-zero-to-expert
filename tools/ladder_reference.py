"""Explicit scan snapshots for ch08 figures; not an IEC runtime."""
from dataclasses import asdict, dataclass, replace


@dataclass(frozen=True)
class Scan:
    phase: int = 0
    cycles: int = 0
    start: bool = False
    stop: bool = False
    imageStart: bool = False
    imageStop: bool = False
    run: bool = False
    output: bool = False


def advance(state):
    if state.phase == 0:
        return replace(state, phase=1, imageStart=state.start, imageStop=state.stop)
    if state.phase == 1:
        return replace(state, phase=2, run=(state.imageStart or state.run) and not state.imageStop)
    return replace(state, phase=0, cycles=state.cycles + 1, output=state.run)


def start_stop_frames():
    state = Scan()
    frames = []
    operations = [
        ('初始', {}, False, '启动与停止请求都是 0；运行状态和物理输出也是 0。'),
        ('按启动', {'start': True}, False, '端子 Start=1；输入映像还没采样，程序仍读到 0。'),
        ('采样', {}, True, '输入映像 Start=1；xRun 和输出端子暂时不变。'),
        ('执行', {}, True, '启动支路通过，普通线圈写 xRun=1；输出端子仍为 0。'),
        ('刷新', {}, True, '把 xRun 对应的输出映像送到端子，输出才变成 1。'),
        ('松启动', {'start': False}, False, '端子 Start=0；本轮输入映像仍是上一轮的 1。'),
        ('采样', {}, True, '本轮读到 Start=0；xRun 保留上一轮写入的 1。'),
        ('执行', {}, True, '自保持支路读到旧 xRun=1，普通线圈再次写入 1。'),
        ('刷新', {}, True, '物理输出继续为 1；保持运行不需要持续按启动。'),
        ('同时按', {'start': True, 'stop': True}, False, '启动与停止端子都为 1；下一次采样才进入程序。'),
        ('采样', {}, True, 'Start=1、Stop=1 已采样；Stop 常闭逻辑触点不通过。'),
        ('执行', {}, True, 'Stop 位于两条支路汇合之后，切断两条路径；写 xRun=0。'),
        ('刷新', {}, True, '输出端子变成 0；这一轮验证停止优先。'),
    ]
    for label, changes, execute, note in operations:
        before = replace(state, **changes)
        state = advance(before) if execute else before
        frames.append(dict(label=label, before=asdict(before), state=asdict(state),
                           action='step' if execute else 'input', changes=changes, note=note))
    return frames


def conveyor_step(before, inputs, now_ms, delay_ms=2000):
    """Ideal elapsed-time timer and the same network order as FB_Conveyor.st."""
    if now_ms < before.get('now_ms', 0) or delay_ms <= 0:
        raise ValueError('monotonic time and a positive delay are required')
    start, stop, reset, permit, blocked = (bool(inputs.get(key, default)) for key, default in
        (('start', False), ('stop', False), ('reset', False), ('permit', False), ('blocked', False)))
    start_pulse = before.get('synced', False) and start and not before.get('start', False)
    reset_pulse = before.get('synced', False) and reset and not before.get('reset', False)
    timing = before.get('run', False) and blocked and permit
    since = before.get('since') if timing else None
    if timing and since is None:
        since = now_ms
    elapsed = min(delay_ms, now_ms - since) if since is not None else 0
    jam = timing and elapsed >= delay_ms
    accepted = reset_pulse and permit and not blocked and not jam
    fault = jam or not permit or (before.get('fault', False) and not accepted)
    run = not fault and permit and not stop and not reset_pulse and (before.get('run', False) or start_pulse)
    return dict(now_ms=now_ms, synced=True, start=start, reset=reset, since=since,
                elapsed=elapsed, jam=jam, reset_accepted=accepted, fault=fault, run=run,
                output=run and permit and not fault)
