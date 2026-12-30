"""Within-call snapshots of the sequence lesson's eleven ordered networks.

Inputs are held for one call; start/reset are already accepted events. Initial
outputs are decoded from the previous state. Physical I/O is deliberately absent.
"""

STATES = (0, 10, 20, 30, 90)
NETWORKS = ('N10', 'N20', 'N30', 'N40', 'N50', 'N61', 'N62', 'N63', 'N70', 'N80', 'N90')


def network_trace(old, *, start=False, stop=False, reset=False, permit=True, home=False, end=False):
    if old not in STATES:
        raise ValueError('lesson state must be one of 0, 10, 20, 30, 90')
    inputs = dict(start=bool(start), stop=bool(stop), reset=bool(reset),
                  permit=bool(permit), home=bool(home), end=bool(end))
    # Scratch values before N10 are deliberately unknown; never rely on them.
    values = dict(oldState=None, nextState=None, state=old, xExtend=old == 10, xRetract=old == 20)
    frames = []

    def emit(number, title, terms, target, source, active=None, op='move'):
        before = dict(values)
        if active is None:
            active = all(not value if negated else bool(value) for _, value, negated in terms)
        if op == 'snapshot':
            values['oldState'] = values['state']
            values['nextState'] = values['oldState']
        elif op == 'coil':
            values[target] = bool(active)
        elif active:
            values[target] = values[source] if isinstance(source, str) else source
        frames.append(dict(label=f'{number}：{title}', network=number, title=title,
                           terms=terms, target=target, source=source, active=bool(active),
                           op=op, before=before, after=dict(values), inputs=inputs))

    emit('N10', '冻结旧状态，初始化候选值', [], 'oldState / nextState', 'state', op='snapshot')
    emit('N20', '等待态收到新启动', [('oldState=0', old == 0, False),
         ('xStartEvent', start, False), ('xResetEvent', reset, True), ('xHome', home, False)], 'nextState', 10)
    emit('N30', '伸出态检测前端到位', [('oldState=10', old == 10, False), ('xEnd', end, False)], 'nextState', 20)
    emit('N40', '缩回态检测原位到位', [('oldState=20', old == 20, False), ('xHome', home, False)], 'nextState', 30)
    emit('N50', '完成态返回等待', [('oldState=30', old == 30, False)], 'nextState', 0)
    emit('N61', '停止覆盖普通候选', [('oldState<>90', old != 90, False), ('xStop', stop, False)], 'nextState', 0)
    emit('N62', '旧故障态接受原位复位', [('oldState=90', old == 90, False),
         ('xResetEvent', reset, False), ('xHome', home, False)], 'nextState', 0)
    emit('N63', '活动故障最后覆盖', [('xPermit', permit, True), ('xHome', home, False),
         ('xEnd', end, False)], 'nextState', 90, active=not permit or (home and end), op='fault-or')
    emit('N70', '提交最终候选到持久状态', [], 'state', 'nextState')
    emit('N80', '按已提交状态写伸出线圈', [('state=10', values['state'] == 10, False)],
         'xExtend', None, op='coil')
    emit('N90', '按已提交状态写缩回线圈', [('state=20', values['state'] == 20, False)],
         'xRetract', None, op='coil')
    return frames


def scenarios():
    return [dict(key='arrival', title='到位迁移：候选变了，旧状态不变', old=10, inputs=dict(end=True)),
            dict(key='priority', title='同拍竞争：到位、停止、失许可', old=10,
                 inputs=dict(end=True, stop=True, permit=False))]
