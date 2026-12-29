"""实物到动作：六幅可逐步跳转的机构与信号动画。"""
import math
from svgkit import C, arrow, header, line, rect, save, txt
from gen_basics import visible


def circle(x, y, r, fill, stroke=None, width=2):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{fill}" stroke="{stroke or C["ink"]}" stroke-width="{width}"/>'


def status(p, rows):
    for i, (label, value, color) in enumerate(rows):
        y = 166 + i * 78
        p += [rect(652, y, 238, 66), txt(666, y + 23, label, 17, fill=C['muted']),
              txt(666, y + 51, value, 24, 700, C[color])]


def contactor(p, data):
    command, closed, feedback, fault = data
    p += [rect(58, 240, 118, 70, C['blue_bg'], C['blue']), txt(117, 270, 'PLC 输出', 19, 600, anchor='middle'),
          txt(117, 296, str(command), 23, 700, C['blue'], 'middle'),
          rect(240, 227, 154, 98, C['amber_bg'], C['amber']), txt(317, 252, '电磁线圈', 20, 600, anchor='middle')]
    for x in range(260, 380, 20):
        p.append(f'<path d="M{x} 310q-10 -40 10 -40q20 0 10 40" fill="none" stroke="{C["amber"]}" stroke-width="3"/>')
    p += arrow(178, 275, 232, 275, C['blue'] if command else C['muted'], 3)
    p += [line(255, 197, 300, 197), line(350, 197, 395, 197),
          line(300, 197, 350, 197 if closed else 172, C['green'] if closed else C['muted'], 5),
          line(320, 225, 320, 210, C['muted'], extra='stroke-dasharray="5 5"'),
          txt(318, 160, '主触点：' + ('闭合' if closed else '断开'), 19, 600, anchor='middle'),
          circle(535, 199, 30, C['green_bg'] if closed else C['panel']), txt(535, 207, 'M', 25, 700, anchor='middle'),
          line(395, 197, 503, 197, C['green'] if closed else C['muted'], 3),
          rect(458, 264, 154, 65), txt(535, 291, '辅助触点反馈', 18, 600, anchor='middle'),
          txt(535, 317, str(feedback), 23, 700, C['green'] if feedback else C['muted'], 'middle'),
          txt(58, 384, '示意：主回路、线圈与辅助触点是不同对象。', 19, fill=C['muted'])]
    if fault:
        p += [rect(58, 337, 354, 38, C['red_bg'], C['red']), txt(72, 363, '反馈未到：等待超时，记录故障', 19, 700, C['red'])]
    status(p, [('线圈运行命令', str(command), 'blue'), ('触点示意状态', '闭合' if closed else '断开', 'green' if closed else 'muted'),
               ('辅助触点 / 故障', f'{feedback} / ' + ('超时' if fault else '无'), 'red' if fault else 'ink')])


def cylinder(p, data):
    position, command, home, end, fault = data
    piston = 142 + position * 190
    tip = 440 + position * 150
    p += [rect(86, 225, 304, 100, C['panel'], C['ink'], 3),
          line(110, 338, 110, 365, C['blue'], 4), line(365, 338, 365, 365, C['amber'], 4),
          txt(110, 391, '气口 A', 18, anchor='middle'), txt(365, 391, '气口 B', 18, anchor='middle'),
          rect(piston + 10, 265, tip - piston - 10, 20, C['muted'], C['ink'], 2, 0),
          rect(piston, 234, 14, 82, C['blue'], C['blue'], 1, 0), rect(tip, 241, 18, 68, C['amber_bg'], C['amber'], 2, 2),
          rect(104, 202, 40, 16, C['green'] if home else C['panel']), rect(338, 202, 40, 16, C['green'] if end else C['panel']),
          txt(124, 184, '原位开关', 18, anchor='middle'), txt(358, 184, '伸出到位开关', 18, anchor='middle'),
          txt(86, 427, '杆移动 ≠ 已到位；以对应传感器和超时判断。', 19, fill=C['muted'])]
    if command:
        p += arrow(446, 343, 582, 343, C['blue'], 4)
    status(p, [('伸出命令', str(command), 'blue'), ('原位 / 伸出到位', f'{home} / {end}', 'green'),
               ('顺序状态', '等待超时' if fault else '到位' if end else '原位' if home else '移动中', 'red' if fault else 'ink')])


def photoeye(p, data):
    object_x, blocked = data
    p += [rect(70, 213, 85, 108, C['blue_bg'], C['blue'], 2), circle(148, 244, 9, C['red']), circle(148, 285, 9, C['green']),
          rect(547, 200, 28, 130, C['amber_bg'], C['amber'], 3), txt(111, 188, '发射 / 接收', 18, anchor='middle'),
          txt(561, 175, '反光板', 19, 600, anchor='middle'), line(156, 244, 547 if not blocked else object_x, 244, C['red'], 3),
          line(547, 285, object_x + 75 if blocked else 158, 285, C['green'] if not blocked else C['muted'], 3, 'stroke-dasharray="8 7"')]
    if not blocked:
        p += arrow(520, 285, 173, 285, C['green'], 2)
    if object_x is not None:
        p += [rect(object_x, 219 if blocked else 335, 75, 96 if blocked else 52, C['amber_bg'], C['amber'], 2, 2),
              txt(object_x + 37, 273 if blocked else 367, '工件', 18, 600, anchor='middle')]
    p += [line(65, 399, 590, 399, C['ink'], 3), txt(65, 427, '红线去程，绿虚线回程；这里只画理想光路。', 19, fill=C['muted'])]
    status(p, [('接收光路', '中断' if blocked else '收到反射光', 'amber' if blocked else 'green'),
               ('归一化遮挡量', str(blocked), 'blue'), ('计件关注点', '只数 0 → 1', 'ink')])


def encoder(p, data):
    angle, a, b, count, delta = data
    p += [circle(273, 270, 105, C['panel'], C['ink'], 3), circle(273, 270, 28, C['muted'])]
    for i in range(8):
        theta = math.radians(angle + i * 45)
        x, y = 273 + 80 * math.cos(theta), 270 + 80 * math.sin(theta)
        p.append(circle(round(x, 2), round(y, 2), 12, C['amber'] if i == 0 else C['blue_bg'], C['blue']))
    p += [rect(372, 218, 45, 26, C['green'] if a else C['panel']), txt(437, 238, 'A 相：' + str(a), 20, 600),
          rect(372, 275, 45, 26, C['green'] if b else C['panel']), txt(437, 295, 'B 相：' + str(b), 20, 600),
          txt(88, 402, '教学解码：只在 A 上升沿看 B；B=0 加，B=1 减。', 18, fill=C['muted']),
          txt(88, 428, '孔盘仅示意转动；实际相位波形由本图步骤表给出。', 18, fill=C['muted'])]
    status(p, [('A / B 采样', f'{a} / {b}', 'blue'), ('本步增量', f'{delta:+d}', 'green' if delta else 'muted'), ('累计计数', str(count), 'ink')])


def positioning(p, data):
    relative, absolute, done = data
    for y, label, position, goal, color in [(224, '相对 +100 mm', relative, 350, 'blue'), (354, '绝对到 100 mm', absolute, 100, 'amber')]:
        p += [txt(63, y - 39, label, 20, 700, C[color]), line(80, y, 578, y, C['muted'], 6)]
        for value in [0, 100, 250, 350, 400]:
            x = 80 + value * 1.2
            p += [line(x, y + 6, x, y + 14), txt(x, y + 39, str(value), 17, anchor='middle')]
        p += [line(380, y - 16, 380, y + 8, C['muted'], 2, 'stroke-dasharray="4 3"'),
              rect(80 + position * 1.2 - 20, y - 17, 40, 34, C[color + '_bg'], C[color], 3, 3),
              circle(80 + goal * 1.2, y, 5, C[color]) ]
    status(p, [('两轴共同起点', '250 mm', 'muted'), ('相对移动目标', '250 + 100 = 350', 'blue'), ('绝对移动目标', '100 mm', 'amber')])
    p.append(txt(63, 433, '虚线标记起点，圆点标记目标；位置刻度单位为 mm。', 18, fill=C['muted']))
    if done:
        p.append(txt(448, 161, '到位反馈成立', 19, 700, C['green']))


def recovery(p, data):
    command, blocked, fault, acknowledged, state = data
    p += [rect(65, 283, 530, 62, C['panel'], C['ink'], 3, 28)]
    for x in range(96, 585, 48):
        p.append(circle(x, 314, 16, C['panel'], C['muted']))
        p.append(line(x - (10 if command else 0), 314 - (0 if command else 10), x + (10 if command else 0), 314 + (0 if command else 10), C['muted']))
    p += [rect(309 if blocked else 160 if command else 420, 218, 74, 62, C['amber_bg'], C['amber'], 2, 2),
          rect(329, 190, 36, 31, C['blue_bg'], C['blue']), line(347, 221, 347, 282, C['red'] if blocked else C['green'], 3, 'stroke-dasharray="5 5"'),
          txt(347, 172, '堵料检测点', 19, 600, anchor='middle'),
          txt(65, 403, '确认 = 已知晓；复位 = 回待机；新启动 = 再运行。', 19, fill=C['muted'])]
    if command:
        p += arrow(100, 364, 260, 364, C['blue'], 4)
    status(p, [('软件运行命令', str(command), 'blue'), ('锁存 / 已确认', f'{fault} / {acknowledged}', 'red' if fault else 'green'), ('当前状态', state, 'red' if fault else 'ink')])


SCENES = [
    ('field-contactor', '接触器：命令、吸合与反馈不是同一件事', '用简化机械示意区分 PLC 输出、主触点与辅助触点。', contactor, [
        ('待机', (0, 0, 0, 0), '命令为 0，线圈未吸合，主触点和辅助反馈均未动作。'),
        ('发命令', (1, 0, 0, 0), '命令先变 1；机构尚未动作，不能立即判断吸合失败。'),
        ('已吸合', (1, 1, 1, 0), '等待机构动作后，主触点闭合，辅助触点给出反馈。'),
        ('撤命令', (0, 1, 1, 0), '撤销命令后，机构释放和反馈恢复仍可能需要时间。'),
        ('已释放', (0, 0, 0, 0), '机构释放，主触点断开，辅助反馈回到 0。'),
        ('故障例', (1, 0, 0, 1), '另看反例：新命令后反馈持续未到，超过约定等待时间。'),
    ], '辅助触点只证明其检测状态；不能单凭它断言电机正在转。'),
    ('field-cylinder', '气缸：有伸出命令，还要等到位信号', '双作用气缸简化示意；阀型与动作策略须按实际气路核对。', cylinder, [
        ('原位', (0, 0, 1, 0, 0), '活塞杆缩回，原位信号为 1，伸出到位为 0。'),
        ('发命令', (0, 1, 1, 0, 0), '发出伸出命令，此时位置尚未改变。'),
        ('移动中', (.5, 1, 0, 0, 0), '气缸移动中，两个到位信号都可能是 0。'),
        ('到位', (1, 1, 0, 1, 0), '伸出到位信号变 1，顺序程序才允许进入下一步。'),
        ('回程例', (.5, 0, 0, 0, 0), '本例采用撤销命令后回程的阀路；中途仍需等待。'),
        ('回原位', (0, 0, 1, 0, 0), '原位反馈恢复为 1，完成一轮伸出、缩回。'),
        ('异常例', (.35, 1, 0, 0, 1), '另看反例：发出命令却停在中途，等待超时而非到位。'),
    ], '两个到位信号都为 0，可能只是移动中；应结合状态和超时。'),
    ('field-photoeye', '光电开关：工件遮断的是哪一段光路？', '回归反射式示意：发射与接收同侧，对面安装反光板。', photoeye, [
        ('通光', (None, 0), '没有工件遮挡，去程和回程光路连通。'),
        ('经过', (290, 1), '工件进入有效光路，接收光被遮断，遮挡量变为 1。'),
        ('仍遮挡', (345, 1), '工件仍挡着：保持 1，不应每次扫描都重复计件。'),
        ('离开', (425, 0), '工件已离开光路，接收恢复，遮挡量回到 0。'),
        ('下一件', (270, 1), '下一件带来新的 0 到 1 变化，计件才再次增加。'),
    ], '本图把“遮挡”统一定义为 1；实际电平还要核对亮通/暗通。'),
    ('field-encoder', '编码器：不只数脉冲，还要看谁先变化', '仅演示 A 上升沿解码的一种方向约定；不是四倍频计数。', encoder, [
        ('初始', (0, 0, 0, 0, 0), '初始 A=0、B=0，计数为 0，先建立采样记忆。'),
        ('A 先升', (45, 1, 0, 1, 1), 'A 出现上升沿，此时 B=0，按本图约定计数加 1。'),
        ('B 再升', (90, 1, 1, 1, 0), 'B 随后变 1；没有新的 A 上升沿，计数保持。'),
        ('A 下降', (135, 0, 1, 1, 0), 'A 下降不计数，当前两相为 0、1。'),
        ('回到零', (180, 0, 0, 1, 0), 'B 下降，一组相位状态走完；这不代表机械转完一圈。'),
        ('反向 B', (135, 0, 1, 1, 0), '现在反向：B 先升，A 仍为 0，计数保持。'),
        ('反向 A', (90, 1, 1, 0, -1), 'A 再出现上升沿时 B=1，按本图约定计数减 1。'),
    ], '正反方向由接线与配置约定；实际需用高速输入校核采样能力。'),
    ('field-position', '同样输入 100，为什么终点完全不同？', '两条滑台都从 250 mm 起步：相对 +100，对比绝对到 100。', positioning, [
        ('共同起点', (250, 250, False), '先记录共同起点 250 mm，并核对坐标零点和单位。'),
        ('解释命令', (250, 250, False), '相对命令是在起点上加位移；绝对命令指定坐标值。'),
        ('运动中', (300, 175, False), '示意移动途中，两轴方向相反，均尚未到达目标。'),
        ('到达目标', (350, 100, False), '上轴终点 350 mm，下轴终点 100 mm，等待各自完成反馈。'),
        ('核对结果', (350, 100, True), '应结合当前请求完成与位置误差判断，不能只看受理成功。'),
    ], '相对终点 = 起点 + 位移；绝对终点 = 指定坐标。'),
    ('field-recovery', '堵料之后：确认、复位和启动分别做什么？', '普通控制教学模型；三拍是调用次数，不是三秒或安全延时。', recovery, [
        ('待机', (0, 0, 0, 0, '待机'), '先处于待机：无故障，软件运行命令为 0。'),
        ('启动', (1, 0, 0, 0, '运行'), '接受一次新的启动边沿，发出运行命令。'),
        ('遮挡 1', (1, 1, 0, 0, '运行'), '检测点开始遮挡，运行中连续遮挡累计到第一拍。'),
        ('遮挡 2', (1, 1, 0, 0, '运行'), '第二拍仍遮挡，尚未达到本教学模型的三拍门槛。'),
        ('锁故障', (0, 1, 1, 0, '故障锁存'), '第三拍仍遮挡：锁存堵料故障，撤销运行命令。'),
        ('确认', (0, 1, 1, 1, '故障锁存'), '确认只记录已知晓；堵料未清，不能复位或运行。'),
        ('清原因', (0, 0, 1, 1, '故障锁存'), '清除遮挡后，故障仍锁存，不会自动重新启动。'),
        ('新复位', (0, 0, 0, 0, '待机'), '原因清除后接受新复位边沿，本次只回待机。'),
        ('新启动', (1, 0, 0, 0, '运行'), '随后接受新的启动边沿，才再次发出运行命令。'),
    ], '软件运行命令不等于机械反馈；本图不实现急停或安全功能。'),
]


def build(scene):
    name, title, subtitle, draw, steps, takeaway = scene
    p = header(920, 600, title, subtitle + '；' + '；'.join(s[2] for s in steps))
    p[0] = p[0].replace('role="img"', f'role="img" data-step-seconds="2" data-step-count="{len(steps)}"')
    p += [txt(28, 37, title, 25, 700), txt(28, 70, subtitle, 18, fill=C['muted'])]
    width = 864 / len(steps)
    for i, (label, _, _) in enumerate(steps):
        x = 28 + i * width
        p += [rect(x + 2, 90, width - 4, 43), txt(x + width / 2, 118, label, 17, 600, anchor='middle')]
    for i, (_, data, note) in enumerate(steps):
        p += [visible(i, len(steps)), rect(30 + i * width, 90, width - 4, 43, 'none', C['blue'], 3)]
        draw(p, data)
        p += [txt(28, 477, f'第 {i + 1} 步：{note}', 20, 600, extra='data-step-note="true"'), '</g>']
    p += [rect(28, 499, 864, 53, C['blue_bg'], 'none'), txt(42, 532, takeaway, 19, 700, C['blue']),
          txt(28, 582, '教学慢放：每步 2 秒，不代表实际动作耗时。图外可选步骤、暂停和回看。', 17, fill=C['muted'])]
    save(name + '.svg', p, min_font=17)


if __name__ == '__main__':
    for scene in SCENES:
        build(scene)
