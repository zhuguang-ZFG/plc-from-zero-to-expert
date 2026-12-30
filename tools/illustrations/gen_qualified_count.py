"""Generate chapter 11 event-chain diagrams, tables and blank worksheet."""
import csv
from pathlib import Path

from gen_ladder_basics import canvas, phase, note, card, wire, terminal, output
from gen_ladder_cases import metadata
from qualified_count import gate_trace, qualified_trace, lesson_samples
from svgkit import C, LAD_DIR, rect, save, txt

ROOT = Path(__file__).resolve().parents[2]


def edge_row(p, y, name, clk, previous, q, enable=None):
    p += [txt(48, y - 70, name, 22, 700), rect(305, y - 48, 250, 96),
          txt(430, y - 15, 'R_TRIG', 23, 700, anchor='middle'),
          txt(320, y + 19, 'CLK', 18, 600), txt(540, y + 19, 'Q', 18, 600, anchor='end'),
          txt(175, y + 7, f'CLK={int(clk)}', 22, 700, anchor='middle'),
          txt(430, y + 83, f'调用前记忆={int(previous)} / 本次 Q={int(q)}', 18, 600, anchor='middle')]
    wire(p, 235, y + 12, 305, y + 12, clk)
    wire(p, 555, y + 12, 652, y + 12, q)
    accepted = q
    if enable is not None:
        terminal(p, 665, y + 12, 'xEnable', enable, incoming=q)
        accepted = q and enable
        wire(p, 678, y + 12, 792, y + 12, accepted)
    else:
        wire(p, 652, y + 12, 792, y + 12, q)
    output(p, 812, y + 12, '计件脉冲', accepted)


def build_gate():
    frames = gate_trace()
    p = canvas('使能放在边沿前面，会不会凭空多计一件？',
               '确认位一直为 1 时，只切换使能；两只边沿实例都每轮调用，初始记忆为 0。', frames, 820)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        edge_row(p, 275, '错误对照：CLK := xConfirmed AND xEnable', f['bad_clk'], f['previous_bad'], f['bad_event'])
        edge_row(p, 505, '正确：CLK := xConfirmed；事件后再检查使能', f['confirmed'], f['previous_good'], f['raw_event'], f['enable'])
        note(p, f'确认位={int(f["confirmed"])}，使能={int(f["enable"])}；错误计件={int(f["bad_event"])}，正确计件={int(f["good_event"])}。重新使能不代表物料重新到达。', 690)
        p.append('</g>')
    p.append(txt(28, 790, '本图只比较事件门控位置；稳定确认与重新允许计件，见下一幅完整链路。', 18, fill=C['muted']))
    save('lad-count-enable.svg', p, LAD_DIR, min_font=17)


def build_chain():
    frames = qualified_trace(lesson_samples())
    p = canvas('计一件之前：稳定遮挡，还要先有稳定离开',
               '每 10 ms 调用；遮挡与透光都确认 20 ms。初始未允许计件，先观察稳定透光。', frames, 940)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        card(p, 28, 170, '原始遮挡', int(f['blocked']), 250)
        card(p, 335, 170, '本轮使能 / 复位', f'{int(f["enabled"])} / {int(f["reset"])}', 250)
        card(p, 642, 170, '批次数量 / 满批', f'{f["count"]} / {int(f["full"])}', 250)
        for x, title, et, q in ((48, 'tonBlocked', f['blocked_et'], f['confirmed']),
                                 (500, 'tonClear', f['clear_et'], f['clear'])):
            p += [rect(x, 297, 370, 115), txt(x + 185, 326, 'TON ' + title, 23, 700, anchor='middle'),
                  txt(x + 185, 361, f'PT=20 ms / ET={et} ms', 21, 600, anchor='middle'),
                  txt(x + 185, 394, f'Q={int(q)}', 21, 700, C['blue'], 'middle')]
        p.append(txt(48, 451, '确认遮挡的上升沿 → 允许计件 → 使能且无复位 → 接受事件', 22, 700))
        for n, (label, value) in enumerate((('上升沿 rtBlocked.Q', int(f['rise'])),
                                           ('N40 前允许计件', int(f['eligible'])),
                                           ('接受 xCountEvent', int(f['event'])))):
            card(p, 28 + n * 294, 480, label, value, 276)
        p += [txt(48, 608, f'允许计件 xArmed：调用前 {int(f["old_armed"])} → 事件判定前 {int(f["eligible"])} → 调用后 {int(f["armed"])}', 21, 700),
              txt(48, 653, '确认到位沿出现就消耗允许状态；只有稳定透光才能重新允许计下一件。', 20, 600)]
        note(p, f'遮挡 ET={f["blocked_et"]} ms；透光 ET={f["clear_et"]} ms。短遮挡不确认，短透光不重新允许。本批数量 {f["count"]}/2。', 740)
        p.append('</g>')
    p += [txt(28, 860, '绿光或短暂跳变不是计件证据；需对照采样、两个 ET、确认沿与允许状态。', 18, fill=C['muted']),
          txt(28, 903, '20 ms 是教学阈值；短于采样间隔的变化仍可能不可见，不能用此模型替代高速计数。', 18, fill=C['muted'])]
    save('lad-count-qualified.svg', p, LAD_DIR, min_font=17)


def sync():
    page = ROOT / 'manuscript/ch11.md'
    text = page.read_text(encoding='utf-8')
    source = (ROOT / 'manuscript/assets/examples/ladder/FB_QualifiedBatch.st').read_text(encoding='utf-8').rstrip()
    rows = ['| t / ms | 遮挡 | 遮挡 ET | 透光 ET | 确认沿 | 判定前允许 | 接受事件 | 数量 |',
            '| --- | --- | --- | --- | --- | --- | --- | --- |']
    frames = qualified_trace(lesson_samples())
    for f in frames:
        rows.append('| ' + ' | '.join(str(int(f[k])) for k in
                    ('now', 'blocked', 'blocked_et', 'clear_et', 'rise', 'eligible', 'event', 'count')) + ' |')
    for name, body in [('qualified-source', '```iecst\n' + source + '\n```'), ('qualified-trace', '\n'.join(rows))]:
        begin, end = f'<!-- {name}:start -->', f'<!-- {name}:end -->'
        before, rest = text.split(begin)
        _, after = rest.split(end)
        text = before + begin + '\n\n' + body + '\n\n' + end + after
    page.write_text(text, encoding='utf-8')
    with (ROOT / 'manuscript/assets/examples/ladder/qualified-count-worksheet.csv').open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['t_ms', '遮挡', '使能', '复位事件', '遮挡ET', '透光ET', '确认沿', '判定前允许', '接受事件', '数量', '解释'])
        for f in frames:
            writer.writerow([f['now'], int(f['blocked']), int(f['enabled']), int(f['reset'])] + [''] * 7)


if __name__ == '__main__':
    build_gate()
    build_chain()
    sync()
