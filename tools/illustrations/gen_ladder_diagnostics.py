"""Generate diagnosis figures and exercise observations from one source."""
import csv
from pathlib import Path

from gen_ladder_basics import canvas, phase, note, card, wire
from gen_ladder_cases import metadata, rung
from ladder_diagnostics import contact_frames, observation_cases
from svgkit import C, LAD_DIR, save, txt

ROOT = Path(__file__).resolve().parents[2]


def build_contacts():
    frames = contact_frames()
    p = canvas('同一个停止输入，画反触点会发生什么？',
               '点动模型：只在停止许可、驱动就绪和点动请求都为 1 时输出；无自保持。', frames, 850)
    metadata(p, frames)
    for i, f in enumerate(frames):
        phase(p, i, frames)
        card(p, 48, 170, 'S0 现场状态', f['physical'], 490)
        card(p, 565, 170, '输入映像 xStopOK', int(f['stop_ok']), 307)
        p.append(txt(48, 300, '正确：检查停止许可为 1，才允许点动', 22, 700))
        terms = [('xStopOK', f['stop_ok'], False), ('xReady', f['ready'], False),
                 ('xJog', f['jog'], False)]
        rung(p, 365, terms, 'xRunCmd', f['correct'])
        p.append(txt(48, 485, '错误对照（仅纸上推演）：把停止许可画成取反触点', 22, 700, C['red']))
        rung(p, 550, [('xStopOK', f['stop_ok'], True)] + terms[1:], 'xBadCmd', f['wrong'])
        note(p, f'正确命令={int(f["correct"])}，错误命令={int(f["wrong"])}。输入 0 可能来自按下或断线；逻辑取反只改变判断，不会修复接线。', 718)
        p.append('</g>')
    p.append(txt(28, 825, '两条横档是互相独立的比较方案，不接真实输出；S0 是普通停止教学输入，不是急停设计。', 18, fill=C['muted']))
    save('lad-diagnostic-contacts.svg', p, LAD_DIR, min_font=17)


def build_chain():
    frames = observation_cases()
    p = canvas('线圈亮了，为什么仍不能证明电机已运行？',
               'A～F 是独立快照，不是连续扫描；xJog=1，已越过正常刷新与反馈等待。', frames, 870)
    metadata(p, frames)
    stages = [('cmd', '① 程序命令', 'xRunCmd'), ('image', '② 输出映像', 'xQImage'),
              ('voltage', '③ 端子实测', '电压存在'), ('feedback', '④ 输入反馈', 'xMotorFb')]
    for i, f in enumerate(frames):
        phase(p, i, frames)
        rung(p, 240, [('xStopOK', f['stop_ok'], False), ('xReady', f['ready'], False),
                      ('xJog', True, False)], 'xRunCmd', f['cmd'])
        p.append(txt(48, 343, '沿命令路径逐项取证：后面的值必须独立观察，不能由前面的值代填。', 20, 600))
        for n, (key, title, variable) in enumerate(stages):
            x = 28 + n * 222
            card(p, x, 383, title, int(f[key]), 198)
            p.append(txt(x + 99, 500, variable, 20, 600, anchor='middle'))
            if n < 3:
                wire(p, x + 198, 424, x + 220, 424)
                p.append(txt(x + 210, 419, '›', 20, 700, anchor='middle'))
        p.append(txt(48, 560, '当前证据：' + f['finding'], 23, 700, C['blue']))
        note(p, '下一项核对：' + f['next'] + '。', 650)
        p += [txt(48, 770, '0 / 1 表示各观察点的结果；箭头表示排查顺序，不代表直接电气连接。', 18, fill=C['muted']),
              txt(48, 807, '输出有电压 ≠ 负载有足够电流 ≠ 机构动作 ≠ 反馈可靠。', 20, 700)]
        p.append('</g>')
    save('lad-diagnostic-chain.svg', p, LAD_DIR, min_font=17)


def sync_exercises():
    cases = observation_cases()
    rows = ['| 案例 | xStopOK | xReady | xJog | xQImage | 端子电压存在 | xMotorFb |',
            '| --- | --- | --- | --- | --- | --- | --- |']
    for f in cases:
        rows.append('| ' + ' | '.join([f['id']] + [str(int(f[k])) for k in
                    ('stop_ok', 'ready', 'jog', 'image', 'voltage', 'feedback')]) + ' |')
    page = ROOT / 'manuscript/ladder-diagnostics.md'
    source = page.read_text(encoding='utf-8')
    begin, end = '<!-- observations:start -->', '<!-- observations:end -->'
    before, rest = source.split(begin)
    _, after = rest.split(end)
    page.write_text(before + begin + '\n\n' + '\n'.join(rows) + '\n\n' + end + after, encoding='utf-8')
    target = ROOT / 'manuscript/assets/examples/ladder/diagnosis-worksheet.csv'
    with target.open('w', encoding='utf-8-sig', newline='') as stream:
        writer = csv.writer(stream)
        writer.writerow(['案例', 'xStopOK', 'xReady', 'xJog', 'xQImage', '端子电压存在', 'xMotorFb',
                         '预测xRunCmd', '最早需要解释的环节', '下一项证据', '当前不能下的结论', '复测结果'])
        for f in cases:
            writer.writerow([f['id']] + [int(f[k]) for k in
                            ('stop_ok', 'ready', 'jog', 'image', 'voltage', 'feedback')] + [''] * 5)


if __name__ == '__main__':
    build_contacts()
    build_chain()
    sync_exercises()
