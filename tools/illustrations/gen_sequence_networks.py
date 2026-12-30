"""Draw the actual MOVE/coil sequence and sync the lesson's source and tables."""
import csv
from pathlib import Path

from gen_ladder_basics import canvas, phase, note, wire, terminal, output, card
from gen_ladder_cases import metadata
from sequence_networks import network_trace, scenarios
from svgkit import C, LAD_DIR, rect, save, txt

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'manuscript/assets/examples/ladder/FB_SequenceLesson.st'
PAGE = ROOT / 'manuscript/ladder-sequence.md'


def move(p, x, y, source, target):
    p += ['<g data-move-box="true">', rect(x, y - 48, 180, 96),
          txt(x + 90, y - 18, 'MOVE', 23, 700, anchor='middle'),
          txt(x + 90, y + 10, f'IN: {source}', 18, 600, anchor='middle'),
          txt(x + 90, y + 36, f'OUT: {target}', 18, 600, anchor='middle'), '</g>']


def draw_network(p, f):
    if f['op'] == 'snapshot':
        wire(p, 48, 320, 180, 320, True)
        move(p, 180, 320, 'state', 'oldState')
        wire(p, 360, 320, 540, 320, True)
        move(p, 540, 320, 'oldState', 'nextState')
        wire(p, 720, 320, 885, 320, True)
    elif f['op'] == 'fault-or':
        # Two real parallel branches: NOT permit OR (home AND end).
        wire(p, 48, 270, 48, 370, True)
        for y, terms in ((270, f['terms'][:1]), (370, f['terms'][1:])):
            previous, passing = 48, True
            for index, (name, value, negated) in enumerate(terms):
                x = 170 + index * 230
                wire(p, previous, y, x - 13, y, passing)
                passing = bool(terminal(p, x, y, name, value, negated, incoming=passing)) and passing
                previous = x + 13
            wire(p, previous, y, 620, y, passing)
        wire(p, 620, 270, 620, 335, not f['inputs']['permit'])
        wire(p, 620, 370, 620, 335, f['inputs']['home'] and f['inputs']['end'])
        wire(p, 620, 335, 690, 335, f['active'])
        move(p, 690, 335, 90, 'nextState')
    else:
        previous, passing = 48, True
        for index, (name, value, negated) in enumerate(f['terms']):
            x = 135 + 142 * index
            wire(p, previous, 320, x - 13, 320, passing)
            passing = bool(terminal(p, x, 320, name, value, negated, incoming=passing)) and passing
            previous = x + 13
        if f['op'] == 'coil':
            wire(p, previous, 320, 792, 320, passing)
            output(p, 812, 320, f['target'], f['after'][f['target']])
            wire(p, 832, 320, 885, 320, f['active'])
        else:
            wire(p, previous, 320, 690, 320, passing)
            move(p, 690, 320, f['source'], f['target'])


def explanation(f):
    if f['op'] == 'snapshot':
        return '按顺序复制两次：先冻结旧状态，再初始化候选。后面比较 oldState；不能让上次调用的候选残留。'
    if f['op'] == 'coil':
        return f'普通线圈无论条件真假都写入。此网络把 {f["target"]} 写为 {int(f["active"])}；物理输出刷新不在本图内。'
    if f['network'] == 'N70':
        return f'只有这里提交 state：{f["before"]["state"]} → {f["after"]["state"]}。oldState 仍保持本轮起点，输出接下来分别解码。'
    if f['active']:
        return f'条件成立，本网络把 {f["target"]} 写为 {f["after"][f["target"]]}。这还是候选值；state 与输出暂未在此网络更新。'
    if f['network'] == 'N63':
        return f'活动故障条件未成立，nextState 保留 {f["after"]["nextState"]}。本网络检查许可和位置；没有活动故障才允许先前候选通过。'
    return f'条件不成立，MOVE 不写入；nextState 保留 {f["after"]["nextState"]}。比较 oldState，而不是刚改变的候选值。'


def build(scenario):
    frames = network_trace(scenario['old'], **scenario['inputs'])
    p = canvas(scenario['title'], '每格只执行一个网络；同一次调用内输入固定。比较触点代表整数比较的布尔结果。', frames, 800)
    metadata(p, frames)
    for index, f in enumerate(frames):
        phase(p, index, frames)
        inp = f['inputs']
        p += [txt(48, 185, '输入：' + '  '.join(f'{k}={int(inp[k])}' for k in ('start', 'reset', 'home', 'end', 'stop', 'permit')), 19, 600),
              txt(48, 220, '绿色表示当前条件路径；框内是动作，是否执行由左侧条件决定。', 18, fill=C['muted'])]
        draw_network(p, f)
        for n, key in enumerate(('oldState', 'nextState', 'state', 'xExtend', 'xRetract')):
            before = '?' if f['before'][key] is None else str(int(f['before'][key]))
            card(p, 28 + n * 176, 465, key, f'{before} → {int(f["after"][key])}', 160)
        p.append(txt(48, 580, '卡片：本网络执行前 → 执行后；未写入的变量保持原值。', 19, 600))
        note(p, explanation(f), 640)
        p.append('</g>')
    p += [txt(28, 748, '0 等待 / 10 伸出 / 20 缩回 / 30 完成 / 90 故障；输出仅作仿真变量。', 18, fill=C['muted']),
          txt(28, 780, '网络间的值不等于现场动作；不含设备停止时间、任务抢占或安全回路响应模型。', 18, fill=C['muted'])]
    save(f'lad-sequence-{scenario["key"]}.svg', p, LAD_DIR, min_font=17)


def replace_region(text, name, body):
    begin, end = f'<!-- {name}:start -->', f'<!-- {name}:end -->'
    before, rest = text.split(begin)
    _, after = rest.split(end)
    return before + begin + '\n\n' + body + '\n\n' + end + after


def sync():
    text = PAGE.read_text(encoding='utf-8')
    text = replace_region(text, 'sequence-source', '```iecst\n' + SOURCE.read_text(encoding='utf-8').rstrip() + '\n```')
    with (ROOT / 'manuscript/assets/examples/ladder/sequence-worksheet.csv').open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['情景', '旧状态', 'start', 'reset', 'home', 'end', 'stop', 'permit', '网络',
                         '条件结果', '执行后nextState', '执行后state', '执行后xExtend', '执行后xRetract', '解释'])
        for scenario in scenarios():
            frames = network_trace(scenario['old'], **scenario['inputs'])
            table = ['| 网络后 | oldState | nextState | state | xExtend | xRetract |',
                     '| --- | --- | --- | --- | --- | --- |']
            for f in frames:
                table.append('| ' + ' | '.join([f['network']] + [str(int(f['after'][key])) for key in
                            ('oldState', 'nextState', 'state', 'xExtend', 'xRetract')]) + ' |')
                writer.writerow([scenario['key'], scenario['old']] + [int(f['inputs'][k]) for k in
                                 ('start', 'reset', 'home', 'end', 'stop', 'permit')] + [f['network']] + [''] * 6)
            text = replace_region(text, 'trace-' + scenario['key'], '\n'.join(table))
    PAGE.write_text(text, encoding='utf-8')


if __name__ == '__main__':
    for scenario in scenarios():
        build(scenario)
    sync()
