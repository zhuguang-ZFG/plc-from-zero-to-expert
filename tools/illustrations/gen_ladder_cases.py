"""Model-driven ladder lessons and corrected legacy diagrams."""
import json
from html import escape

from gen_ladder_basics import canvas, phase, note, wire, terminal, output, card
from svgkit import C, LAD_DIR, line, rect, save, txt
from ladder_cases import timer_trace, count_trace, interlock, sequence_trace, edge_trace, gated_trace


def metadata(p, frames):
    p.append('<metadata id="case-frames">' + escape(json.dumps(frames, ensure_ascii=False)) + '</metadata>')


def rung(p, y, terms, target, value=None):
    """Evenly spaced contacts; each term is (name, value, negated)."""
    wire(p, 48, y - 23, 48, y + 23)
    wire(p, 872, y - 23, 872, y + 23)
    previous, passing = 48, True
    for i, (name, level, nc) in enumerate(terms):
        x = 150 + i * 195
        wire(p, previous, y, x - 13, y, passing and level is not None)
        condition = terminal(p, x, y, name, level, nc, incoming=passing)
        passing = passing and bool(condition)
        previous = x + 13
    wire(p, previous, y, 792, y, passing)
    output(p, 812, y, target, value)
    wire(p, 832, y, 872, y, bool(value))


def block(p, y, name, input_name, input_value, q, detail):
    # Wires terminate at the actual IN and Q pin coordinates.
    p += [rect(330, y - 38, 280, 100), txt(470, y - 10, name, 23, 700, anchor='middle'),
          txt(343, y + 28, 'IN', 18, 600), txt(594, y + 28, 'Q', 18, 600, anchor='end'),
          txt(470, y + 89, detail, 19, fill=C['blue'], anchor='middle')]
    terminal(p, 180, y + 22, input_name, input_value)
    wire(p, 48, y + 22, 167, y + 22, True)
    wire(p, 193, y + 22, 330, y + 22, input_value)
    wire(p, 610, y + 22, 792, y + 22, q)
    output(p, 812, y + 22, name.split()[1] + '.Q', q)
    wire(p, 832, y + 22, 872, y + 22, q)


def build_timer_counter():
    levels = (0, 1, 0, 1, 1, 1, 1, 0, 0, 0, 0)
    frames = timer_trace([(i * 500, x) for i, x in enumerate(levels)])
    p = canvas('同一输入，TON / TOF / TP 为什么不同？',
               '每格代表一次调用，间隔 500 ms；三只独立实例，每轮都调用，PT = 1500 ms。', frames, 920)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        block(p, 215, 'TON tonDelay', 'xIn', f['level'], f['ton'], f'ET = {f["ton_et"]} ms / 连续为 1 才计时')
        block(p, 398, 'TOF tofHold', 'xIn', f['level'], f['tof'], f'ET = {f["tof_et"]} ms / 变 0 后延时关')
        block(p, 581, 'TP tpPulse', 'xIn', f['level'], f['tp'], '上升沿开始定宽；脉冲期间不重触发')
        note(p, f't={f["now"]} ms：TON.Q={int(f["ton"])}，TOF.Q={int(f["tof"])}，TP.Q={int(f["tp"])}。先看输入变化，再看各自计时起点；播放速度不代表真实时间。', 788)
        p.append('</g>')
    p.append(txt(28, 895, 'PT 是 TIME 输入；ET 是 TIME 输出；三种 Q 都不是简单的 IN 透传。计数器见配套图。', 18, fill=C['muted']))
    save('lad-timer-counter.svg', p, LAD_DIR)


def build_count():
    frames = count_trace([(0, 0), (1, 0), (1, 0), (0, 0), (1, 0), (1, 1), (1, 0), (0, 0), (1, 0)])
    p = canvas('CTU 计件：连续遮挡不连加，复位优先',
               'CU 直接读取 xPhotoBlocked；CTU 内部检测上升沿。PV = 2，初始 CU=0、CV=0。', frames, 740)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        p += [rect(355, 196, 230, 242), txt(470, 228, 'CTU ctuBoxes', 24, 700, anchor='middle')]
        for y, label, source, value in ((270, 'CU', 'xPhotoBlocked', f['level']), (390, 'R', 'xReset', f['reset'])):
            wire(p, 48, y, 167, y, True)
            terminal(p, 180, y, source, value)
            wire(p, 193, y, 355, y, value)
            p.append(txt(368, y + 6, label, 21, 700))
        p += [txt(368, 416, 'PV := 2', 20, 600), txt(570, 276, 'Q', 20, 600, anchor='end'),
              txt(570, 371, 'CV', 20, 600, anchor='end')]
        wire(p, 585, 270, 792, 270, f['q'])
        output(p, 812, 270, 'xBatchFull', f['q'])
        p.append(txt(690, 371, f'CV = {f["cv"]}', 25, 700, C['blue']))
        for x, label, val in ((48, '本轮 CU 上升沿', int(f['edge'])), (345, '累计 CV', f['cv']), (642, '达到 PV：Q', int(f['q']))):
            card(p, x, 482, label, val, 230)
        note(p, 'R=1 时清零优先；即使 CU 同时上升也不计入。复位后 CU 一直保持 1 不会再加，必须先观察到 0，再观察到 1。', 627)
        p.append('</g>')
    save('lad-count.svg', p, LAD_DIR)


def build_edge():
    frames = edge_trace()
    p = canvas('边沿检测：把电平直接交给 CLK',
               '两实例每轮调用；本例首拍同步到当前输入，并屏蔽首拍事件。', frames, 780)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        for y, fb_name, q, target in ((240, 'R_TRIG rt', f['rise'], 'xRise'), (420, 'F_TRIG ft', f['fall'], 'xFall')):
            p += [txt(110, y + 7, f'xIn = {int(f["level"])}', 22, 700), rect(335, y - 54, 250, 110),
                  txt(460, y - 17, fb_name, 24, 700, anchor='middle'), txt(348, y + 7, 'CLK', 19, 600),
                  txt(572, y + 7, 'Q', 19, 600, anchor='end')]
            wire(p, 250, y, 335, y, f['level'])
            wire(p, 585, y, 792, y, q)
            output(p, 812, y, target, q)
        card(p, 48, 510, '比较前的输入记忆', int(f['previous']), 260)
        card(p, 330, 510, '当前输入', int(f['level']), 260)
        card(p, 612, 510, '比较后更新记忆', int(f['level']), 260)
        note(p, '上升沿只在 0→1 时为 1；下降沿只在 1→0 时为 1。不要先用 P/N 接点提取一次边沿，再把脉冲送进另一只边沿块。', 660)
        p.append('</g>')
    save('lad-edge.svg', p, LAD_DIR)


def build_interlock():
    frames = []
    for fwd, rev, permit, stop in ((0, 0, 1, 0), (1, 0, 1, 0), (1, 1, 1, 0), (0, 1, 1, 0), (0, 1, 1, 1), (1, 0, 0, 0)):
        f, r = interlock(fwd, rev, permit, stop)
        frames.append(dict(label=f'正请求={fwd}，反请求={rev}，许可={permit}，停止={stop}',
                           fwd=fwd, rev=rev, permit=permit, stop=stop, forward=f, reverse=r))
    p = canvas('方向请求互斥：同时请求，两个输出都为 0',
               '只解释组合逻辑；不含接触器反馈、减速等待、切换死区与硬件互锁。', frames, 740)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        p.append(txt(48, 192, 'N10：允许 = 许可 AND NOT 停止', 22, 700))
        rung(p, 260, [('xPermit', f['permit'], False), ('xStop', f['stop'], True)], 'xAllowed', bool(f['permit'] and not f['stop']))
        for y, own, other, key in ((415, 'fwd', 'rev', 'forward'), (555, 'rev', 'fwd', 'reverse')):
            rung(p, y, [('xAllowed', bool(f['permit'] and not f['stop']), False),
                         ('xFwdReq' if own == 'fwd' else 'xRevReq', f[own], False),
                         ('xRevReq' if other == 'rev' else 'xFwdReq', f[other], True)],
                 'xForward' if own == 'fwd' else 'xReverse', f[key])
        note(p, '两边都检查对方请求为 0，冲突时两个普通线圈都写 0；不依赖先执行哪一条方向网络。每个输出只在一处写入。', 658)
        p.append('</g>')
    save('lad-interlock.svg', p, LAD_DIR)


def build_sequence():
    frames = sequence_trace()
    names = {0: '等待', 10: '伸出', 20: '缩回', 30: '完成', 90: '故障'}
    p = canvas('顺序控制：读旧状态，算下一步，只写一次',
               '气缸仿真：等待 → 伸出 → 缩回 → 完成；停止回等待，失许可进故障。', frames, 820)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        for n, (state, name) in enumerate(names.items()):
            x = 38 + n * 176
            p += [rect(x, 190, 158, 86, C['blue_bg'] if state == f['state'] else C['panel']),
                  txt(x + 79, 223, f'{state}  {name}', 22, 700, anchor='middle'),
                  txt(x + 79, 256, '本轮有效' if state == f['state'] else '未激活', 18, anchor='middle')]
        values = ' / '.join(f'{key}={int(value)}' for key, value in f['inputs'].items()) or '输入均为 0，许可为 1'
        p.append(txt(48, 324, values, 20, 600))
        p.append(txt(48, 364, '未列出输入为 0；许可默认 1。start/reset 是已处理的单次事件。', 18, fill=C['muted']))
        rung(p, 440, [('state=10', f['extend'], False)], 'xExtend', f['extend'])
        rung(p, 565, [('state=20', f['retract'], False)], 'xRetract', f['retract'])
        note(p, f'本次只由旧状态 {f["old"]} 选择一条迁移，再统一提交状态 {f["state"]}（{names[f["state"]]}）。故障复位与启动同拍时，只回等待，不直接伸出。', 690)
        p.append('</g>')
    save('lad-sequence.svg', p, LAD_DIR)


def build_double_coil():
    frames = [dict(label='错误写法：执行 N10', first=True, value=True),
              dict(label='错误写法：执行 N20', first=False, value=False),
              dict(label='交换网络：最后执行 A 网络', first=True, value=True),
              dict(label='修正：先合并条件，只写一次', fixed=True, value=True)]
    p = canvas('双线圈排错：不是“任意一个为 1 就运行”',
               '同一任务、按图顺序执行、无跳转；A=1，B=0。Y 为普通非立即输出变量。', frames, 740)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        if f.get('fixed'):
            p += [txt(48, 200, 'N10：两条支路先做 OR，再写普通线圈', 22, 700),
                  txt(48, 500, '等价 ST：Y := A OR B;', 24, 700, C['blue'])]
            wire(p, 48, 280, 150, 280, True)
            wire(p, 150, 280, 150, 410, True)
            for y, name, val in ((280, 'A', True), (410, 'B', False)):
                wire(p, 150, y, 327, y, True)
                terminal(p, 340, y, name, val)
                wire(p, 353, y, 650, y, val)
            wire(p, 650, 280, 650, 410, False)
            wire(p, 650, 280, 792, 280, True)
            output(p, 812, 280, 'Y', True)
        else:
            order = [('A', True), ('B', False)] if i != 2 else [('B', False), ('A', True)]
            for n, (name, val) in enumerate(order):
                p.append(txt(48, 192 + n * 170, f'N{(n+1)*10}：{name} → Y', 22, 700))
                rung(p, 260 + n * 170, [(name, val, False)], 'Y', val)
            p.append(txt(48, 545, f'当前 Y = {int(f["value"])}；中间网络可能已读到前一次写入值。', 22, 700, C['blue']))
        note(p, '普通线圈在网络执行时会写 1，也会写 0。这里最后执行的写入决定 Y 的最终值；物理输出通常在刷新阶段更新，立即输出另论。', 625)
        p.append('</g>')
    save('lad-double-coil.svg', p, LAD_DIR)


def build_gated_timer():
    frames = gated_trace()
    p = canvas('跳过调用，不等于用 IN=0 调用',
               'PT=1000 ms；错误侧模拟按墙钟计时、跳过调用保留内部状态的 TON。', frames, 760)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        p += [txt(48, 197, '错误：xIn=0 时整块不执行', 23, 700, C['red']),
              txt(48, 241, 'IF xIn THEN ton(IN := TRUE, PT := T#1S);', 21, 600),
              txt(48, 275, 'END_IF;', 21, 600),
              txt(48, 420, '修正：每轮调用，把条件传给 IN', 23, 700, C['green']),
              txt(48, 464, 'ton(IN := xIn, PT := T#1S);', 23, 600)]
        card(p, 48, 298, '错误侧 ET / Q', f'{f["bad_et"]} / {int(f["bad_q"])}', 380)
        card(p, 48, 495, '正确侧 ET / Q', f'{f["ton_et"]} / {int(f["ton"])}', 380)
        card(p, 492, 298, '本次 xIn', int(f['level']), 380)
        card(p, 492, 495, '本次 t / ms', f['now'], 380)
        note(p, '错误侧没有收到 IN=0，可能保留上次起点；再次执行就可能直接到时。实际 EN/ENO 行为看目标实现；本图不是暂停计时器的实现方案。', 650)
        p.append('</g>')
    save('lad-gated-timer.svg', p, LAD_DIR)


def build_alarm_mode():
    p = canvas('顶层模式与报警：当前状态用普通线圈',
               '选择开关跟随当前输入；报警位跟随已由设备块处理的 xFault，不在汇总层再锁存。', height=1150)
    rows = [(220, [('xAutoSel', None, False), ('xManualSel', None, True)], 'xAutoMode'),
            (360, [('xManualSel', None, False), ('xAutoSel', None, True)], 'xManualMode'),
            (500, [('xEStopNC', None, False), ('xRelayOk', None, False), ('xModeValid', None, False)], 'xSafeToRun'),
            (640, [('stationA.Fault', None, False)], 'AlarmWord.0'),
            (780, [('stationB.Fault', None, False)], 'AlarmWord.1'),
            (920, [('xSafeToRun', None, False), ('xNoAlarm', None, False)], 'xMainOut')]
    for y, terms, target in rows:
        rung(p, y, terms, target)
    p += [txt(48, 106, 'AutoSel / ManualSel：00→00，10→10，01→01，11→00。', 21, 700, C['blue']),
          txt(48, 1025, '图中短名对应第 15 章 g_xAutoMode / g_xManualMode / g_wAlarmWord。', 19),
          txt(48, 1062, '每个模式位和报警位每轮写入；报警历史另设记录，不能靠漏掉复位的 S 线圈保存。', 19),
          txt(48, 1102, '安全功能由合格安全回路实现；普通 PLC 在这里读取反馈、显示状态并协调停机。', 19, 600, C['red'])]
    save('lad-alarm-mode.svg', p, LAD_DIR)


if __name__ == '__main__':
    for build in (build_timer_counter, build_count, build_edge, build_interlock, build_sequence,
                  build_double_coil, build_gated_timer, build_alarm_mode):
        build()
