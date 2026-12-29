"""章节读图练习：同步波形、现场装置、数据轨迹和逐步执行记录。"""
from svgkit import C, arrow, header, line, rect, save, txt


COLORS = ('blue', 'green', 'amber', 'red')


def label(x, y, value, color='ink', size=18, anchor='middle'):
    return txt(x, y, value, size, 600, C[color], anchor)


def motion(attr, values, duration=10, discrete=False):
    mode = 'discrete' if discrete else 'linear'
    seq = ';'.join(map(str, values))
    return (f'<animate attributeName="{attr}" values="{seq}" calcMode="{mode}" '
            f'dur="{duration}s" repeatCount="indefinite"/>')


def dot(x, y, r, color, anim=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{C[color]}">{anim}</circle>'


def focus(p, x, y, width, height, positions, duration=10):
    p.append(f'<rect x="{x}" y="{y}" width="{width}" height="{height}" '
             f'rx="8" fill="none" stroke="{C["blue"]}" stroke-width="3">'
             + motion('x', positions, duration, True) + '</rect>')


def wave(p, labels, traces, ticks):
    # 每一格表示一次采样或一个等长时间片，竖线标示实际翻转处。
    n = len(ticks)
    dx = 704 / n
    for i, tick in enumerate(ticks):
        x = 180 + i * dx
        p += [line(x, 69, x, 278, C['border'], 1, 'stroke-dasharray="3 5"'),
              label(x + dx/2, 91, tick, 'muted', 16)]
    for row, (name, bits) in enumerate(zip(labels, traces, strict=True)):
        assert len(bits) == n
        bottom = 141 + row * 62
        color = COLORS[row]
        p.append(label(24, bottom-8, name, color, 18, 'start'))
        path = f'M180 {bottom-31*int(bits[0])}'
        for bit in bits:
            path += f' V{bottom-31*int(bit)} h{dx}'
        p.append(f'<path d="{path}" fill="none" stroke="{C[color]}" stroke-width="4"/>')
    focus(p, 180, 64, dx, 218, [180 + i*dx for i in range(n)])


def matrix(p, labels, columns):
    # 所有步骤同时可见，停在任意帧仍能按列对读。
    dx = 716 / len(columns)
    for i, name in enumerate(labels):
        p.append(label(25, 143+55*i, name, 'muted', 17, 'start'))
    for i, col in enumerate(columns):
        x = 180 + i * dx
        p.append(label(x+dx/2, 91, col[0], 'ink', 18))
        assert len(col) == len(labels) + 1, col
        for j, value in enumerate(col[1:]):
            c = COLORS[j]
            p += [rect(x+5, 112+j*55, dx-10, 46, C[c+'_bg'], 'none'),
                  label(x+dx/2, 142+j*55, value, c, 17)]
        if i:
            p.extend(arrow(x-11, 85, x+11, 85, C['muted']))
    focus(p, 180, 64, dx, 215, [180 + i*dx for i in range(len(columns))])


def curves(p, names, series, ticks, ceiling):
    # 共用横坐标。每条线的动点由画折线的同一组样本驱动。
    xs = [86 + i*770/(len(ticks)-1) for i in range(len(ticks))]
    for i in range(5):
        y = 260-41*i
        p += [label(67, y+6, f'{ceiling*i/4:g}', 'muted', 16, 'end'),
              line(84, y, 865, y, C['border'], 1, 'stroke-dasharray="4 5"')]
    for x, tick in zip(xs, ticks):
        if tick != '':
            p.append(label(x, 286, tick, 'muted', 16))
    for j, (name, samples) in enumerate(zip(names, series, strict=True)):
        c = COLORS[j]
        ys = [260 - value * 164/ceiling for value in samples]
        pts = ' '.join(f'{x:.2f},{y:.2f}' for x, y in zip(xs, ys, strict=True))
        style = 'stroke-dasharray="10 6"' if j else ''
        p += [line(95+274*j, 70, 134+274*j, 70, C[c], 4, style),
              label(145+274*j, 76, name, c, 17, 'start'),
              f'<polyline points="{pts}" fill="none" stroke="{C[c]}" stroke-width="3.5" {style}/>',
              dot(xs[0], ys[0], 7, c, motion('cx', xs)+motion('cy', ys))]


def rack(p):
    p.append(rect(35, 160, 850, 32, C['border'], 'none'))
    for i, (name, kind, info) in enumerate([('电源', '24 V DC', '电流预算'), ('CPU', 'RUN', '任务负载'),
                                            ('DI', '16 点', '已用 13'), ('DO', '16 点', '已用 12'),
                                            ('AI', '4 通道', '已用 3'), ('预留', '空槽', '扩展空间')]):
        x = 49 + 138*i
        color = COLORS[i%3]
        p += [rect(x, 75, 125, 194, C['panel'], C['border'], 2),
              rect(x+9, 85, 107, 36, C[color+'_bg'], 'none'), label(x+62, 111, name, color, 21),
              label(x+62, 156, kind), label(x+62, 251, info, 'muted', 17)]
        if i != 5:
            used = [4, 4, 13, 12, 3][i]
            for j in range(16 if i in (2, 3) else 4):
                p.append(dot(x+19+12*(j%8), 188+20*(j//8), 4.5, color if j < used else 'border'))
    focus(p, 43, 69, 137, 206, [43+138*i for i in range(6)])


def pumps(p):
    # 稳态轮换；动画时间压缩为原来的 1/3，每段运行后有 1 s 全断。
    for y in (80, 248):
        p.append(line(90, y, 830, y, C['border'], 9))
    for i, x in enumerate((200, 460, 720)):
        p += [line(x, 80, x, 248, C['border'], 9), dot(x, 165, 52, 'panel'), dot(x, 165, 45, 'border')]
        active = [int(j//11 == i and j%11 < 10) for j in range(33)]
        p.append(f'<g opacity="{active[0]}">'+motion('opacity', active, 11, True))
        p += [line(x, 80, x, 248, C['green'], 10), dot(x, 165, 47, 'green'), '</g>',
              dot(x, 165, 37, 'panel'), label(x, 173, f'P{i+1}', 'ink', 24)]
    p += [label(90, 65, '出水', 'muted'), label(90, 279, '进水', 'muted')]
    for i, text in enumerate(('泵 1', '泵 2', '泵 3', '全断')):
        values = [int((3 if j%11 == 10 else j//11) == i) for j in range(33)]
        p += [f'<g opacity="{values[0]}">'+motion('opacity', values, 11, True),
              label(460, 286, text, 'green' if i!=3 else 'amber', 21), '</g>']


def conveyor(p):
    p += [rect(58, 209, 804, 46, C['panel'], C['border'], 4, 23),
          rect(390, 67, 64, 30, C['blue_bg'], C['blue']), label(422, 89, '光电', 'blue', 16)]
    for x in range(82, 856, 56):
        p.append(dot(x, 232, 14, 'border'))
    p.append(line(422, 97, 422, 209, C['red'], 4, 'stroke-dasharray="6 5"'))
    p.append(f'<rect x="90" y="120" width="140" height="88" rx="4" fill="{C["amber_bg"]}" stroke="{C["amber"]}" stroke-width="3">'
             +motion('x', [90, 282, 352, 352, 352, 352, 352], 12)+'</rect>')
    for i, text in enumerate(['接近检测点', '遮挡开始', '连续遮挡 1 s', '满 2 s：锁存', '停机待处理', '故障未复位']):
        seq = [int(j==i) for j in range(6)]
        p += [f'<g opacity="{seq[0]}">'+motion('opacity', seq, 12, True),
              label(698, 156, text, 'red' if i>=3 else 'blue', 22), '</g>']
    p += [label(460, 286, '教学慢放 · 每格代表 1 s · 循环回放不是设备重启', 'muted', 17)]


def axes(p):
    for i, title in enumerate(('先 X 后 Y', 'XY 直线插补')):
        x = 85 + i*450
        p += [label(x+135, 85, title), *arrow(x, 247, x+304, 247), *arrow(x, 247, x, 98),
              label(x+315, 254, 'X'), label(x-20, 108, 'Y'), label(x, 275, '起点'), label(x+270, 102, '终点')]
        xs = [x, x+135, x+270] if i else [x, x+270, x+270]
        ys = [247, 182, 117] if i else [247, 247, 117]
        color = COLORS[i]
        for j in (0,1):
            p.append(line(xs[j], ys[j], xs[j+1], ys[j+1], C[color], 4))
        p.append(dot(x, 247, 9, color, motion('cx', xs)+motion('cy', ys)))


def rolls(p):
    for i, (x, r) in enumerate(((230, 45), (680, 90))):
        color = COLORS[i]
        p += [dot(x, 181, r, color+'_bg'), dot(x, 181, 16, color),
              *arrow(x-r-74, 181-r, x+r+74, 181-r, C[color], 4),
              label(x, 164-r, '相同线速度 v', color),
              f'<g><animateTransform attributeName="transform" type="rotate" from="0 {x} 181" to="360 {x} 181" dur="{3*(i+1)}s" repeatCount="indefinite"/>',
              line(x, 181, x+r, 181, C[color], 6), dot(x+r, 181, 7, color), '</g>',
              label(x, 293, ('半径 R · 角速度 ω','半径 2R · 角速度 ω/2')[i], color)]


def fit(p, names, series, speeds, ceiling):
    curves(p, names, series, speeds, ceiling)
    p += [dot(433, 70, 6, 'amber'), label(452, 76, '实测偏差', 'amber', 17, 'start')]
    for i, error in enumerate((1.2, 2.0, 2.7), 1):
        p.append(dot(86 + i*770/3, 260-error*164/ceiling, 5, 'amber'))


def coast(p):
    times = range(0, 311, 10)
    speeds = [min(100, 100*(310-t)/260) for t in times]
    ticks = [t if t in (0, 50, 100, 150, 200, 250, 310) else '' for t in times]
    curves(p, ['剩余速度'], [speeds], ticks, 100)
    x = 86 + 770*50/310
    p += [line(x, 96, x, 260, C['amber'], 2, 'stroke-dasharray="5 4"'),
          label(x+12, 233, '无转矩', 'amber', 17, 'start')]


def draw(slug, title, note, render, *args):
    p = header(920, 358, title, note)
    p += [rect(12, 12, 7, 28, C['blue'], 'none', rx=3),
          label(34, 35, title, 'ink', 23, 'start')]
    render(p, *args)
    p += [rect(12, 307, 896, 43, C['blue_bg'], 'none'), label(460, 335, note, 'blue', 17)]
    save(slug+'.svg', p)


if __name__ == '__main__':
    draw('start-stop-scan', '启动沿与停止优先',
         '安全条件满足、无故障；每格一次扫描，上为 1，下为 0。', wave,
         ['启动按钮', '停止请求', '运行锁存'],
         ['0110011010', '0000010000', '0111100011'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    draw('last-writer', '输出映像：最后一次写入',
         '启动与报警同时有效；两个程序写的是同一个输出位。', matrix,
         ['调用顺序', '先写', '后写及结果'],
         [['原顺序', '输送 → 报警', '运行 1', '停机 0'], ['交换顺序', '报警 → 输送', '停机 0', '运行 1'], ['单一写入', '先汇总条件', '有报警', '只写一次 0']])
    draw('sample-blind', '采样盲区：同宽脉冲的两种相位',
         '读入行的高格表示在该格内取样一次，不是持续采样。', wave,
         ['读入时隙', '输入 A', '输入 B'],
         ['100010001000', '000011000000', '000001100000'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    draw('io-rack', '扩展机架与通道余量',
         '示意机架，不是接线图。DI、DO、AI 的彩色点表示已分配通道。', rack)
    draw('library-rebuild', '换一台电脑，库还能解析吗？',
         '示例版本号。固定依赖还需要保留相应安装包与设备描述。', matrix,
         ['工程副本', '库约束', '解析结果'],
         [['原电脑', '基准', '指定 1.2', '1.2'], ['换机', '仅装 1.4', '指定 1.2', '缺少 1.2'], ['改为浮动', '允许升级', '兼容版本', '可能选 1.4'], ['恢复环境', '装回 1.2', '指定 1.2', '1.2']])
    draw('pump-deadtime', '三泵轮换：先断后合',
         '三台泵均健康：每台运行 10 s，切换全断 1 s；动画加速 3 倍。', pumps)
    draw('byte-mask', '从一个字节提取第 2 位',
         '示例字节 16#2C；位号从右往左数，地址映射另查平台手册。', matrix,
         ['十六进制', '高四位', '低四位'],
         [['输入字节', '2C', '0010', '1100'], ['掩码', '04', '0000', '0100'], ['按位 AND', '04', '0000', '0100'], ['非零判定', '04 ≠ 00', '第 2 位', 'TRUE']])
    draw('filter-step', '同一阶跃，两种滤波响应',
         '横轴为采样序号，纵轴为示例测量值；动点之间按直线连接。', curves,
         ['8 点滑动平均', '一阶低通 α = 0.25'],
         [[0, 10, 20, 30, 40, 50, 60, 70, 80, 80, 80], [0.0, 20.0, 35.0, 46.25, 54.69, 61.02, 65.76, 69.32, 71.99, 73.99, 75.49]],
         [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
         80)
    draw('jam-sensor', '输送带光电堵料检测',
         '先看光束何时被挡住，再看定时到达与故障锁存的先后。', conveyor)
    draw('flow-dispatch', '同一个接口，两种流量来源',
         '以 1 分钟内 10 个脉冲、每立方米 100 个脉冲为例。', matrix,
         ['调用方法', '脉冲实现', '模拟量实现'],
         [['选择实例', '绑定接口', '脉冲表', '电流表'], ['采集', '读取输入', '10 个脉冲', '12 mA'], ['换算', '各自计算', '0.1 m³ 每分钟', '量程 0～12'], ['返回', 'GetFlow()', '6 m³/h', '6 m³/h']])
    draw('reset-not-start', '复位不等于启动',
         '第 5 格复位，第 8 格才收到新启动请求。普通控制逻辑示意。', wave,
         ['故障锁存', '复位事件', '运行请求'],
         ['1111000000', '0000100000', '0000000111'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    draw('pwm-duty', 'PWM：周期不变，改变高电平宽度',
         '每格 1 ms，周期 4 ms，频率同为 250 Hz。', wave,
         ['周期起点', '占空比 25%', '占空比 75%'],
         ['100010001000', '100010001000', '111011101110'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    draw('limit-windup', '执行器限幅与积分累积',
         '横轴为采样序号；纵轴为百分数。曲线是说明限幅的示例记录。', curves,
         ['限幅前请求', '限幅后输出'],
         [[20, 60, 100, 130, 160, 150, 125, 100, 70], [20, 60, 100, 100, 100, 100, 100, 100, 70]],
         [0, 1, 2, 3, 4, 5, 6, 7, 8],
         160)
    draw('pid-overshoot', '阶跃响应：超调量分母选什么？',
         '横轴为采样序号；给定在第 0 拍已切到 60，反馈初值为 20。', curves,
         ['给定 SP', '反馈 PV'],
         [[60, 60, 60, 60, 60, 60, 60, 60, 60], [20, 27, 43, 57, 64, 62, 59, 60, 60]],
         [0, 1, 2, 3, 4, 5, 6, 7, 8],
         80)
    draw('axis-lag', '同一时刻读出跟随误差',
         '横轴为采样序号，纵轴为位置（mm）。不要把横向时间差当成位置差。', curves,
         ['目标位置', '实际位置'],
         [[0, 20, 40, 60, 80, 80, 80], [0, 10, 27, 45, 68, 77, 80]],
         [0, 1, 2, 3, 4, 5, 6],
         80)
    draw('gear-ratio', '电子齿轮：同起点的 2∶1 跟随',
         '横轴为采样序号，纵轴为位置（°）。这里定义传动比为从轴增量除以主轴增量。', curves,
         ['主轴', '从轴'],
         [[0, 15, 30, 45, 60, 60], [0, 30, 60, 90, 120, 120]],
         [0, 1, 2, 3, 4, 5],
         120)
    draw('stream-buffer', '一次接收不等于一条消息',
         '符号 ↵ 代表换行字节。只取出完整消息，保留尾部等待下一次接收。', matrix,
         ['收到的字节', '交给应用', '缓冲区剩余'],
         [['接收 1', 'A', '无', 'A'], ['接收 2', 'B↵C↵D', 'AB、C', 'D'], ['接收 3', 'E↵', 'DE', '空']])
    draw('trace-trigger', 'Trace：为什么要留预触发数据？',
         '示例记录，不是故障结论。只保留触发之后的数据会漏掉最早变化。', wave,
         ['运行命令', '到位反馈', '报警触发'],
         ['1111110000', '1110000000', '0000011111'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    draw('xy-path', '同一起点和终点，两种刀路',
         '轨迹示意，非速度规划。动点走完后回到起点重放。', axes)
    draw('roll-radius', '卷径变大，转速为什么要降低？',
         '无打滑、线速度相同时，v = ωR。图中对比两个不同卷径的稳态。', rolls)
    draw('pulse-dir', '脉冲与方向：数边沿，再看方向',
         '方向高代表正向。实际建立时间、保持时间与脉宽按驱动器手册核对。', wave,
         ['方向 DIR', '脉冲 PUL', '上升沿所在格'],
         ['111111000000', '011010001101', '010010001001'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12])
    draw('alarm-ack', '报警确认与复位不是一回事',
         '示例为需手动复位的锁存报警；历史记录仍然保留。', matrix,
         ['故障条件', '确认状态', '锁存状态'],
         [['产生', '存在', '未确认', '活动'], ['确认', '存在', '已确认', '活动'], ['原因消除', '消失', '已确认', '仍锁存'], ['复位', '消失', '已归档', '解除']])
    draw('pn-name', '设备上线：先核对身份，再查模块',
         '示例为同一台远程 I/O 的核对记录，实际故障码与诊断入口依设备而定。', matrix,
         ['离线期望', '在线读取', '判断'],
         [['设备名', 'io-02', 'io-20', '不一致'], ['核对实物', '工位 2', '工位 2', '确认对象'], ['名称一致后', 'io-02', 'io-02', '继续查模块'], ['槽位 1', 'DI 16', 'DI 8', '规格不符']])
    draw('safety-evidence', '从触发到危险消失：验收看哪一刻？',
         '虚构记录，只用于分辨时间点，不作为安全距离或现场参数。', matrix,
         ['时间', '证据来源', '危险运动'],
         [['检测侵入', '0 ms', '保护装置', '仍在运动'], ['输出切换', '30 ms', '安全逻辑', '仍在运动'], ['无转矩', '50 ms', '驱动状态', '仍在滑行'], ['危险消失', '310 ms', '独立测量', '确认静止']])
    draw('cycle-overrun', '平均值掩盖了哪一次超期？',
         '横轴为执行序号，纵轴为毫秒。示例中只有一次越过周期线。', curves,
         ['任务周期', '实测执行时间'],
         [[10, 10, 10, 10, 10, 10, 10, 10], [4, 5, 4, 6, 13, 5, 4, 5]],
         [1, 2, 3, 4, 5, 6, 7, 8],
         16)
    draw('brake-feedback', '运动诊断：先查抱闸反馈',
         '仅供离线读图。不能根据一条波形直接认定机械卡阻。', wave,
         ['松闸命令', '已松闸反馈', '误差超限'],
         ['0111111100', '0000000000', '0000001111'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    draw('batch-lineage', '从单件码反查配方版本',
         '示例：当前已切换至 R8，但工件 S42 的判定仍需使用 R7。', matrix,
         ['查找依据', '返回记录', '需要保留'],
         [['单件', 'S42', '批次 B9', '单件码'], ['批次', 'B9', '工单 W3', '生产时间'], ['工单快照', 'W3 与 B9', '配方 R7', '配方版本'], ['过程记录', 'S42', '温度 72 ℃', '判定结果']])
    draw('mutex-handoff', '互斥访问：读者何时能看到新值？',
         '等待表示本次未取得锁，不要求任务忙等。所有访问者都要遵守同一约定。', matrix,
         ['持锁者', '共享数据', '读任务'],
         [['写入前', '无', '(1, 1)', '可读旧值'], ['改字段 A', '写任务', '(2, 1)', '等待'], ['改字段 B', '写任务', '(2, 2)', '等待'], ['释放后', '读任务', '(2, 2)', '读到新值']])
    draw('port-replay', '跨平台回放：相同输入，不同输出',
         '每格为对齐后的同一次任务调用。第 3、8 格出现差异。', wave,
         ['启动输入', '原平台事件', '迁移版事件'],
         ['0110001100', '0100001000', '0110001100'],
         [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
    draw('offset-fit', '速度与位置偏差：第三点检验',
         '横轴为送料速度（mm/s），纵轴为偏差（mm）。动点用于对读，不代表加速过程。', fit,
         ['预测偏差（含截距）'],
         [[0.4, 1.2, 2, 2.8]],
         [0, 200, 400, 600],
         3.2)
    draw('event-ack', '补传时，最大序号不等于连续进度',
         '先前已确认 A40。B1 属于新会话，不能与 A 的序号直接比较。', matrix,
         ['收到事件', '累计新增件数', '连续确认'],
         [['首次', 'A41', '1', 'A41'], ['乱序', 'A43', '2', 'A41'], ['重复', 'A43', '2', 'A41'], ['补齐', 'A42', '3', 'A43'], ['重启', 'B1', '4', 'B1']])
    draw('queue-drain', '上行恢复后，积压还要多久消化？',
         '横轴为经过时间（min），纵轴为待传条数，恢复后的总提交速率为 50 条/s。', curves,
         ['本地积压'],
         [[0, 12000, 24000, 36000, 18000, 0]],
         [0, 10, 20, 30, 40, 50],
         36000)
    draw('oee-offset', '两本停机账，为什么 OEE 没变？',
         '同一班次，质量率均为 98%。各项用未舍入数值计算。', matrix,
         ['现场账', '错账', '对照'],
         [['运行时间', '405 min', '400 min', '少 5 min'], ['可用率 A', '90.00%', '88.89%', '偏低'], ['性能率 P', '88.89%', '90.00%', '偏高'], ['OEE', '78.40%', '78.40%', '相同']])
    draw('stop-trace', '停止过程：转矩切断后仍在运动',
         '横轴时间（ms），纵轴为初速百分比。滑行曲线为教学假设，不是实测制动性能。', coast)
