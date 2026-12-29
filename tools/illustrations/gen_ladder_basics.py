"""Readable ch08 ladders: explicit conditions, scan frames and diagram contracts."""
import json
from pathlib import Path
import sys
import unicodedata

from svgkit import C, LAD_DIR, arrow, header, line, rect, save, txt
from gen_basics import visible

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from ladder_reference import start_stop_frames


def words(text, units=76):
    rows, row, width = [], '', 0
    for char in text:
        size = 2 if unicodedata.east_asian_width(char) in 'WF' else 1
        if width + size > units:
            rows.append(row)
            row, width = '', 0
        row += char
        width += size
    return rows + [row]


def canvas(title, subtitle, frames=None, height=700):
    p = header(920, height, title, subtitle)
    if frames:
        p[0] = p[0].replace('role="img"', f'role="img" data-step-seconds="2" data-step-count="{len(frames)}"')
    p += [txt(28, 40, title, 26, 700), txt(28, 76, subtitle, 18, fill=C['muted'])]
    return p


def phase(p, index, frames):
    frame = frames[index]
    p += [visible(index, len(frames)), rect(28, 98, 864, 47, C['blue_bg'], 'none'),
          txt(44, 129, f'{index + 1}/{len(frames)}  {frame["label"]}', 22, 700, C['blue'])]


def note(p, text, y=580):
    p.append(rect(28, y - 27, 864, 85, C['blue_bg'], 'none'))
    rows = words(text)
    p.append(f'<g data-step-note="true" aria-label="{text}">')
    for i, row in enumerate(rows):
        p.append(txt(44, y + i * 28, row, 20, 600))
    p.append('</g>')


def wire(p, x1, y1, x2, y2, active=False):
    p.append(line(x1, y1, x2, y2, C['green'] if active else C['line'], 3))


def terminal(p, x, y, name, value=None, nc=False, incoming=True, label_dy=30):
    passing = None if value is None else not value if nc else bool(value)
    color = C['green'] if passing and incoming else C['line']
    p += [line(x - 13, y - 17, x - 13, y + 17, color, 3),
          line(x + 13, y - 17, x + 13, y + 17, color, 3),
          txt(x, y - label_dy, name, 18, 600, anchor='middle')]
    if nc:
        p.append(line(x - 18, y + 20, x + 18, y - 20, color, 2.5))
    if passing and incoming:
        wire(p, x - 13, y, x + 13, y, True)
    if passing is not None:
        p.append(txt(x, y + 42, f'值 {int(value)} / ' + ('通过' if passing else '不通过'), 17,
                     fill=C['green'] if passing else C['muted'], anchor='middle'))
    return passing


def output(p, x, y, name, value=None):
    color = C['green'] if value else C['line']
    for sign in (-1, 1):
        p.append(f'<path d="M{x + sign * 12} {y - 17} Q{x + sign * 26} {y} {x + sign * 12} {y + 17}" fill="none" stroke="{color}" stroke-width="3"/>')
    p.append(txt(x, y - 30, name, 18, 600, anchor='middle'))
    if value is not None:
        p.append(txt(x, y + 42, '写入 ' + str(int(value)), 18, 700, color, 'middle'))


def card(p, x, y, label, value, width=198):
    p += [rect(x, y, width, 82), txt(x + width / 2, y + 27, label, 18, 600, anchor='middle'),
          txt(x + width / 2, y + 63, str(value), 26, 700, C['blue'], 'middle')]


def build_input_contact():
    frames = [
        dict(label='停止按钮松开', closed=True, pressed=False, value=True,
             note='S0 的常闭实物触点接通，DI=1；程序 [ ] 检查 1，通过；[/] 检查 0，不通过。'),
        dict(label='停止按钮按下', closed=False, pressed=True, value=False,
             note='按下后实物触点断开，DI=0；变量 xStopOk=0，所以常闭逻辑触点条件成立。'),
        dict(label='导线断开', closed=True, pressed=False, value=False,
             note='按钮虽然松开，断线也会让本例 DI=0；仅凭这个输入不能区分按下与断线。'),
    ]
    p = canvas('实物常闭按钮，为什么程序里可以用常开触点？',
               '教学接线：24 V 经 S0 常闭触点送入 DI；输入变量命名为 xStopOk。', frames)
    for i, frame in enumerate(frames):
        phase(p, i, frames)
        y = 244
        p += [txt(40, 180, '① 电气侧：判断端子有没有电压', 21, 700), txt(45, y + 7, '+24 V', 20, 700)]
        wire(p, 120, y, 235, y, frame['closed'])
        p += [txt(285, 208, 'S0（常闭实物触点）', 18, 600, anchor='middle')]
        wire(p, 235, y, 325, y if frame['closed'] else y - 28, frame['closed'])
        if i == 2:
            wire(p, 325, y, 430, y)
            wire(p, 465, y, 570, y)
            p.append(txt(447, y + 7, '×', 32, 700, C['red'], 'middle'))
        else:
            wire(p, 325, y, 570, y, frame['value'])
        p += [rect(570, 215, 282, 62), txt(711, 254, f'DI → xStopOk = {int(frame["value"])}', 21, 700, anchor='middle'),
              txt(40, 310, '0 V 公共参考按模块手册连接；图中省略输入电路内部结构。', 18, fill=C['muted']),
              txt(40, 355, '② 程序侧：同一个变量，两个相反的问题', 21, 700)]
        for x, nc, question in ((230, False, 'xStopOk 是 1 吗？'), (670, True, 'xStopOk 是 0 吗？')):
            wire(p, x - 150, 430, x - 13, 430, True)
            passing = terminal(p, x, 430, 'xStopOk', frame['value'], nc)
            wire(p, x + 13, 430, x + 150, 430, passing)
            p.append(txt(x, 520, question, 21, 600, anchor='middle'))
        note(p, frame['note'])
        p.append('</g>')
    p.append(txt(28, 680, '本图不构成急停回路；程序触点表示布尔判断，不会改变现场按钮的机械结构。', 18, fill=C['muted']))
    save('lad-input-contact.svg', p, LAD_DIR, min_font=17)


def build_series_parallel():
    frames = [dict(label=f'A={int(a)}，B={int(b)}', a=a, b=b,
                   note=f'串联要求两个条件都成立，Yand={int(a and b)}；并联只要一条支路成立，Yor={int(a or b)}。')
              for a, b in ((False, False), (True, False), (False, True), (True, True))]
    p = canvas('串联看“都满足”，并联看“至少一个满足”', '图中值是程序变量；能流只用于解释逻辑，不代表现场电流。', frames, height=780)
    for i, frame in enumerate(frames):
        phase(p, i, frames)
        a, b = frame['a'], frame['b']
        p.append(txt(40, 192, '串联：Yand = A AND B', 22, 700))
        for left, right in ((50, 865),):
            wire(p, left, 211, left, 287)
            wire(p, right, 211, right, 287)
        wire(p, 50, 245, 217, 245, True)
        terminal(p, 230, 245, 'A', a)
        wire(p, 243, 245, 457, 245, a)
        terminal(p, 470, 245, 'B', b, incoming=a)
        wire(p, 483, 245, 782, 245, a and b)
        output(p, 800, 245, 'Yand', a and b)
        wire(p, 818, 245, 865, 245, a and b)
        p.append(txt(40, 353, '并联：Yor = A OR B', 22, 700))
        wire(p, 50, 372, 50, 575)
        wire(p, 865, 372, 865, 575)
        wire(p, 50, 410, 150, 410, True)
        wire(p, 150, 410, 150, 530, True)
        for y, name, value in ((410, 'A', a), (530, 'B', b)):
            wire(p, 150, y, 297, y, True)
            terminal(p, 310, y, name, value)
            wire(p, 323, y, 650, y, value)
        wire(p, 650, 410, 650, 530, b)
        wire(p, 650, 410, 782, 410, a or b)
        output(p, 800, 410, 'Yor', a or b)
        wire(p, 818, 410, 865, 410, a or b)
        note(p, frame['note'], 665)
        p.append('</g>')
    save('lad-series-parallel.svg', p, LAD_DIR, min_font=17)


def build_start_stop():
    frames = start_stop_frames()
    p = canvas('启保停：先采样，再执行，最后刷新',
               'xStop=1 表示停止请求；本图假定其他运行许可均成立，不含故障复位。', frames, 740)
    p.append('<metadata id="scan-frames">' + json.dumps(frames, ensure_ascii=True) + '</metadata>')
    for i, frame in enumerate(frames):
        phase(p, i, frames)
        s = frame['state']
        # At execution, contacts read the old run value before the coil is written.
        run_read = frame['before']['run'] if frame['action'] == 'step' and frame['before']['phase'] == 1 else s['run']
        start, stop = s['imageStart'], s['imageStop']
        combined = start or run_read
        wire(p, 52, 180, 52, 360)
        wire(p, 865, 180, 865, 360)
        wire(p, 52, 220, 130, 220, True)
        wire(p, 130, 220, 130, 330, True)
        for y, name, value in ((220, 'xStart', start), (330, 'xRun（读）', run_read)):
            wire(p, 130, y, 247, y, True)
            terminal(p, 260, y, name, value)
            wire(p, 273, y, 430, y, value)
        wire(p, 430, 220, 430, 330, run_read)
        wire(p, 430, 220, 557, 220, combined)
        terminal(p, 570, 220, 'xStop', stop, nc=True, incoming=combined)
        wire(p, 583, 220, 782, 220, combined and not stop)
        output(p, 800, 220, 'xRun', s['run'])
        wire(p, 818, 220, 865, 220, s['run'])
        p += [txt(470, 320, '停止触点在支路汇合后', 20, 700, C['blue']),
              txt(470, 354, '两条启动路径都受它约束', 18, fill=C['muted'])]
        for x, label, value in ((28, '端子 Start / Stop', f'{int(s["start"])} / {int(s["stop"])}'),
                                (250, '输入映像 Start / Stop', f'{int(start)} / {int(stop)}'),
                                (472, '内部 xRun', int(s['run'])), (694, '物理输出 Q', int(s['output']))):
            card(p, x, 410, label, value)
        p.append(txt(28, 535, '触点值、路径成立和线圈存值可能暂时不同；只有“执行”步骤会写线圈。', 19, fill=C['muted']))
        note(p, frame['note'], 590)
        p.append('</g>')
    p += [txt(28, 697, '执行关系：xRun_next = (xStart_image OR xRun_old) AND NOT xStop_image', 19, 600),
          txt(28, 725, '只演示典型循环扫描；实际 I/O 刷新机制按设备与任务配置核对。', 17, fill=C['muted'])]
    save('lad-start-stop.svg', p, LAD_DIR, min_font=17)


def build_coil_memory():
    frames, stored = [], False
    for label, set_value, reset in [('初始', False, False), ('置位一拍', True, False),
                                    ('条件松开', False, False), ('同时置复位', True, True),
                                    ('全部松开', False, False)]:
        stored = not reset and (set_value or stored)
        frames.append(dict(label=label, set=set_value, reset=reset, stored=stored,
                           note=f'条件={int(set_value)}，复位={int(reset)}：普通线圈写 {int(set_value)}；复位优先 RS 的 Q1={int(stored)}。'))
    p = canvas('普通线圈每拍重写；锁存需要明确复位', '用同一组输入对照普通线圈和标准 RS 功能块；二者都必须每周期执行。', frames)
    for i, frame in enumerate(frames):
        phase(p, i, frames)
        p.append(txt(40, 190, '普通线圈：Y = 条件', 22, 700))
        wire(p, 60, 245, 227, 245, True)
        terminal(p, 240, 245, '条件', frame['set'])
        wire(p, 253, 245, 752, 245, frame['set'])
        output(p, 770, 245, 'Y', frame['set'])
        wire(p, 788, 245, 860, 245, frame['set'])
        p += [txt(40, 344, 'RS 锁存：Q1 = NOT 复位 AND (条件 OR 旧 Q1)', 21, 700),
              rect(380, 380, 230, 132), txt(495, 412, 'RS（复位优先）', 21, 700, anchor='middle')]
        for y, label, pin, value in ((448, '条件', 'SET', frame['set']), (484, '复位', 'RESET1', frame['reset'])):
            p.append(txt(55, y + 6, f'{label} = {int(value)}', 21, 600))
            wire(p, 195, y, 380, y, value)
            p.append(txt(392, y + 6, pin, 18, 600))
        p.append(txt(590, 448, 'Q1', 18, 600, anchor='end'))
        wire(p, 610, 442, 745, 442, frame['stored'])
        p.append(txt(770, 451, str(int(frame['stored'])), 30, 700, C['blue']))
        note(p, frame['note'])
        p.append('</g>')
    p.append(txt(28, 680, 'S/R 线圈也能保持，但优先级必须另行设计；RS 的“复位优先”由其逻辑定义。', 18, fill=C['muted']))
    save('lad-coil-memory.svg', p, LAD_DIR, min_font=17)


def static_series(p, y, terms, name):
    wire(p, 42, y, 42, y - 28)
    wire(p, 875, y, 875, y - 28)
    last = 42
    for x, (label, nc) in zip((135, 310, 485, 660), terms):
        wire(p, last, y, x - 13, y)
        terminal(p, x, y, label, nc=nc)
        last = x + 13
    wire(p, last, y, 802, y)
    output(p, 820, y, name)
    wire(p, 838, y, 875, y)


def build_conveyor():
    p = canvas('传送带 LAD：按网络顺序读取、锁存与输出',
               '结构图与 FB_Conveyor.st 的 N10～N60 对应；变量名完全一致。', height=1500)
    def heading(y, title):
        p.extend([rect(28, y, 864, 38, C['blue_bg'], 'none'), txt(42, y + 26, title, 20, 700, C['blue'])])
    heading(100, 'N10  边沿采样：两个 R_TRIG 每周期调用，首拍只同步')
    for y, name, result in ((200, 'xStart', 'xStartPulse'), (290, 'xReset', 'xResetPulse')):
        p.extend([txt(42, y + 5, name, 18, 600), rect(180, y - 38, 260, 72),
                  txt(310, y - 13, 'R_TRIG', 19, 700, anchor='middle'),
                  txt(190, y + 17, 'CLK', 17), txt(425, y + 17, 'Q', 17, anchor='end')])
        wire(p, 115, y + 10, 180, y + 10)
        wire(p, 440, y + 10, 587, y + 10)
        terminal(p, 600, y + 10, 'xSynced')
        wire(p, 613, y + 10, 802, y + 10)
        output(p, 820, y + 10, result)
    p.append(txt(42, 366, '两个脉冲计算后才写 xSynced := TRUE；上电已按住按钮不产生启动/复位事件。', 18))
    heading(395, 'N20  堵料定时：读上一次 xRunLatch，调用后立即读取本次 Q')
    last = 42
    for x, label in ((135, 'xRunLatch'), (310, 'xPhotoBlocked'), (485, 'xEStopNC')):
        wire(p, last, 495, x - 13, 495)
        terminal(p, x, 495, label)
        last = x + 13
    wire(p, last, 495, 635, 495)
    p.extend([rect(635, 449, 240, 105), txt(755, 476, 'TON  tonJam', 20, 700, anchor='middle'),
              txt(647, 501, 'IN', 18), txt(860, 501, 'Q', 18, anchor='end'),
              txt(647, 536, 'PT = tJamDelay', 18), txt(860, 536, 'ET', 18, anchor='end'),
              txt(42, 591, '每周期调用（IN=0 也调用）；调用后 xJam := tonJam.Q。', 19)])
    heading(625, 'N30  接受复位：新的复位事件 + 许可恢复 + 清料 + 当前无堵料确认')
    static_series(p, 716, [('xResetPulse', False), ('xEStopNC', False), ('xPhotoBlocked', True), ('xJam', True)], 'xResetAccepted')
    heading(763, 'N40  故障普通线圈：三条并联支路，任意一条成立就写 1')
    # Parallel branches: jam OR !permit OR (old fault AND !accepted reset).
    wire(p, 42, 850, 95, 850)
    wire(p, 95, 850, 95, 982)
    for y, terms in ((850, [('xJam', False)]), (916, [('xEStopNC', True)]),
                     (982, [('xFault（旧）', False), ('xResetAccepted', True)])):
        last = 95
        for x, (label, nc) in zip((310, 590), terms):
            wire(p, last, y, x - 13, y)
            terminal(p, x, y, label, nc=nc)
            last = x + 13
        wire(p, last, y, 730, y)
    wire(p, 730, 850, 730, 982)
    wire(p, 730, 850, 802, 850)
    output(p, 820, 850, 'xFault')
    wire(p, 838, 850, 875, 850)
    heading(1030, 'N50  运行普通线圈：停机条件约束启动与自保持两条路径')
    last = 42
    for x, (label, nc) in zip((110, 250, 390, 530),
                             [('xFault', True), ('xEStopNC', False), ('xStop', True), ('xResetAccepted', True)]):
        wire(p, last, 1152, x - 13, 1152)
        terminal(p, x, 1152, label, nc=nc, label_dy=56 if x == 530 else 30)
        last = x + 13
    wire(p, last, 1152, 580, 1152)
    wire(p, 580, 1152, 580, 1230)
    for y, label in ((1152, 'xStartPulse'), (1230, 'xRunLatch旧')):
        wire(p, 580, y, 647, y)
        terminal(p, 660, y, label)
        wire(p, 673, y, 740, y)
    wire(p, 740, 1152, 740, 1230)
    wire(p, 740, 1152, 802, 1152)
    output(p, 820, 1152, 'xRunLatch')
    wire(p, 838, 1152, 875, 1152)
    p.append(txt(42, 1270, '同拍复位与启动：xResetAccepted=1，因此两条运行路径都不通过。', 18))
    heading(1300, 'N60  输出映像：只在这里写 xContactorOut')
    static_series(p, 1390, [('xRunLatch', False), ('xEStopNC', False), ('xFault', True)], 'xContactorOut')
    p.append(txt(28, 1475, '结构图未模拟现场响应时间；本图只作普通 PLC 教学，不替代安全回路。', 18, fill=C['muted']))
    save('lad-conveyor.svg', p, LAD_DIR, min_font=17)


def main():
    build_input_contact()
    build_series_parallel()
    build_start_stop()
    build_coil_memory()
    build_conveyor()


if __name__ == '__main__':
    main()
