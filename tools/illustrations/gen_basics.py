"""入门慢放：同一份步骤数据驱动画面、数值与因果说明。"""
from svgkit import C, arrow, header, rect, save, txt


SCAN = [
    ('准备', (0, 0, 0, 0), '按钮松开，灯灭。四个位置的值都是 0。'),
    ('按按钮', (1, 0, 0, 0), '端子先变成 1；还没采样，程序暂时不知道。'),
    ('采样', (1, 1, 0, 0), '把端子的 1 复制进输入映像，像拍一张快照。'),
    ('运算', (1, 1, 1, 0), '执行 Q := I，输出映像变成 1；灯还没亮。'),
    ('刷新', (1, 1, 1, 1), '把输出映像送到输出端子，灯才亮。'),
    ('松按钮', (0, 1, 1, 1), '按钮已松开，输入映像仍保留上次采样的 1。'),
    ('再采样', (0, 0, 1, 1), '下一次采样才读到 0，灯暂时仍亮着。'),
    ('再运算', (0, 0, 0, 1), '执行同一条 Q := I，输出映像改成 0。'),
    ('再刷新', (0, 0, 0, 0), '刷新输出后灯灭，完成一次按下、松开的过程。'),
]

TON = [
    ('初始', (0, 0, 0), '输入为 0：已等时间清零，输出为 0。'),
    ('短按', (1, 0, 0), '第一次变成 1：开始等待，预设要连续等满 3 s。'),
    ('等 1 s', (1, 1, 0), '只等了 1 s，还不到 3 s，输出仍为 0。'),
    ('中断', (0, 0, 0), '提前松开：这次等待作废，已等时间立即清零。'),
    ('重按', (1, 0, 0), '再次按下：从 0 开始重新计时，不接着上次算。'),
    ('等 1 s', (1, 1, 0), '连续保持 1 s，已等时间增加，输出仍为 0。'),
    ('等 2 s', (1, 2, 0), '连续保持 2 s，再等 1 s 才满足条件。'),
    ('满 3 s', (1, 3, 1), '连续保持满 3 s：这次调用确认到时，输出变成 1。'),
    ('松开', (0, 0, 0), '到时后再松开：输出回到 0，已等时间也清零。'),
]


def edge_steps():
    previous = count = 0
    result = []
    explanations = [
        '初始记忆为 0。这幅图从传感器未遮挡开始。',
        '工件到来：本次是 1、上次是 0，检测到一次上升沿。',
        '工件还挡着：本次和上次都是 1，不再增加件数。',
        '仍然遮挡：高电平持续多拍，也只算刚才那一件。',
        '工件离开：本次变成 0，这是下降沿，不计件。',
        '下一件到来：再次从 0 变成 1，件数才加到 2。',
        '第二件仍在检测点：保持为 1，不重复计件。',
        '第二件离开：记忆更新为 0，为下一次上升沿做准备。',
    ]
    for i, (current, why) in enumerate(zip((0, 1, 1, 1, 0, 1, 1, 0), explanations)):
        pulse = int(current == 1 and previous == 0)
        count += pulse
        result.append((f'调用 {i + 1}', (current, previous, pulse, count), why))
        previous = current
    return result


def visible(index, count):
    values = ';'.join(str(int(i == index)) for i in range(count))
    return (f'<g opacity="{int(index == 0)}" data-step="{index}">'
            f'<animate attributeName="opacity" values="{values}" calcMode="discrete" '
            f'dur="{count * 2}s" repeatCount="indefinite"/>')


def build(name, title, subtitle, labels, steps, takeaway, legend, timer=False):
    p = header(920, 560, title, subtitle + '。' + '；'.join(s[2] for s in steps))
    p[0] = p[0].replace('role="img"', f'role="img" data-step-seconds="2" data-step-count="{len(steps)}"')
    p += [txt(28, 36, title, 25, 700), txt(28, 68, subtitle, 18, fill=C['muted'])]
    n = len(steps)
    width = 864 / n
    for j, (stage, _, _) in enumerate(steps):
        x = 28 + j * width
        p += [rect(x + 2, 91, width - 4, 54),
              txt(x + width / 2, 113, str(j + 1), 16, 600, anchor='middle'),
              txt(x + width / 2, 136, stage, 17, 600, anchor='middle')]
    card_width = 198 if len(labels) == 4 else 270
    spacing = 222 if len(labels) == 4 else 297
    for j, label in enumerate(labels):
        x = 28 + j * spacing
        p += [rect(x, 178, card_width, 126), txt(x + card_width / 2, 208, label, 19, 600, anchor='middle')]
        if j < len(labels) - 1:
            p += arrow(x + card_width + 3, 245, x + spacing - 5, 245, C['muted'], head=5)
    for i, (_, values, why) in enumerate(steps):
        p += [visible(i, n), rect(30 + i * width, 91, width - 4, 54, 'none', C['blue'], 3)]
        for j, value in enumerate(values):
            x = 28 + j * spacing
            text = f'{value} s' if timer and j == 1 else str(value)
            invalid = name == 'analog-scale' and i == len(steps) - 1
            color = C['red'] if invalid else C['green'] if value else C['muted']
            p += [txt(x + card_width / 2, 264, text, 38, 700, color, 'middle')]
            if (timer and j == 2) or (name == 'scan-lamp' and j == 3):
                p.append(f'<circle cx="{x + card_width - 23}" cy="282" r="9" fill="{color}"/>')
        p += [txt(28, 345, f'第 {i + 1} 步：{why}', 21, 600, extra='data-step-note="true"')]
        if timer:
            p += [rect(28, 369, 864, 18), rect(28, 369, max(1, values[1] * 288), 18, C['amber'], 'none')]
        p.append('</g>')
    p += [txt(28, 418, legend, 18, fill=C['muted']),
          rect(28, 441, 864, 62, C['blue_bg'], 'none'),
          txt(44, 480, takeaway, 21, 700, C['blue']),
          txt(28, 537, '教学慢放：每步停留 2 秒；可暂停、回到开头、前进半秒。循环末尾重新演示。', 17, fill=C['muted'])]
    save(name + '.svg', p, min_font=17)


def main():
    build('scan-lamp', '按钮按下了，灯为什么还没亮？',
          '只做一件事：把输入 I 复制给输出 Q（Q := I），不加自保持。',
          ['按钮端子', '输入映像 I', '输出映像 Q', '输出端子 / 灯'], SCAN,
          '记住：先采样，再运算，最后刷新；中间的值可以暂时不一样。',
          '0 = 松开 / 灭，1 = 按下 / 亮。适用典型循环扫描；直接 I/O 与总线刷新见正文。')
    build('ton-restart', 'TON：要连续等满，中断就重来',
          '预设时间 PT = 3 s；图中逐次对照输入、已等时间和输出。',
          ['输入 IN', '已等时间 ET', '输出 Q'], TON,
          '记住：等 1 秒后中断，再按下时要重新等满 3 秒。',
          '进度条 = 已等时间 / 3 s。数值为示例调用时刻；画面停留时间不代表实际计时。', timer=True)
    build('edge-count', '一个工件挡了三拍，为什么只计一件？',
          '每格是一次调用：先比较本次与上次，再更新记忆；初始记忆设为 0。',
          ['本次输入', '上次输入', '上升沿 Q', '累计件数'], edge_steps(),
          '记住：数的是 0 → 1 的那一次变化，不是高电平持续了几拍。',
          '上升沿 Q = 本次输入 AND NOT 上次输入；计件后，把本次输入存为下次的记忆。')
    build('analog-scale', '12 mA 为什么换算成 50 ℃？',
          '约定：4–20 mA → 原始码 0–27648 → 温度 0–100 ℃，先核对两个端点。',
          ['电流 / mA', '原始码', '量程比例', '温度 / ℃'], [
              ('下限', (4, 0, '0%', 0), '4 mA 是量程下限，对应原始码 0 和温度 0 ℃。'),
              ('四分之一', (8, 6912, '25%', 25), '先减去 4 mA：已走 4 mA，占 16 mA 跨度的 25%。'),
              ('中点', (12, 13824, '50%', 50), '12 − 4 = 8；8 ÷ 16 = 50%，所以温度是 50 ℃。'),
              ('上限', (20, 27648, '100%', 100), '到达 20 mA，比例为 100%，对应温度 100 ℃。'),
              ('异常', (0, '诊断', '不换算', '无效'), '0 mA 不在正常量程内；先检查回路和模块诊断。'),
          ],
          '记住：比例 =（当前值 − 下限）÷ 跨度；量程下限不一定是零。',
          '码值映射为教学假设。异常时原始码依模块而异，不能把无效读数当作正常温度。')


if __name__ == '__main__':
    main()
