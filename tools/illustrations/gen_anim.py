# -*- coding: utf-8 -*-
"""生成第 9–23 章概念动画插图（原创 SVG + SMIL）。"""
from svgkit import *


def dot(d, dur="3s", begin="0s", color=None, r=5):
    color = color or C["blue"]
    return (f'<circle r="{r}" fill="{color}">'
            f'<animateMotion path="{d}" dur="{dur}" begin="{begin}" repeatCount="indefinite"/>'
            f'<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.9;1" '
            f'dur="{dur}" begin="{begin}" repeatCount="indefinite"/></circle>')


def build_pou_memory():
    p = header(920, 450, "POU 内存模型动画：FUNCTION 无状态 vs FUNCTION_BLOCK 多实例",
               "左侧两次函数调用各自重新初始化局部 VAR，不保留跨周期状态；右侧两个 FB 实例拥有独立数据区，TON 与锁存位互不干扰。")
    p.append(rect(24, 52, 420, 370, "#f8fafc", C["border"], 1.2, 6))
    p.append(rect(476, 52, 420, 370, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(44, 78, "FUNCTION F_ScaleAI（无状态）", 13, 700, C["blue"]))
    p.append(txt(488, 78, "FUNCTION_BLOCK FB_Conveyor（有状态多实例）", 13, 700, C["green"]))
    # 左侧
    p.append(rect(44, 106, 130, 56, C["blue_bg"], "#93c5fd"))
    p.append(txt(109, 128, "调用 1", 11, 700, C["ink"], "middle"))
    p.append(txt(109, 152, "wRaw = 0", 10, 400, C["muted"], "middle"))
    p.append(rect(44, 200, 130, 56, C["blue_bg"], "#93c5fd"))
    p.append(txt(109, 222, "调用 2", 11, 700, C["ink"], "middle"))
    p.append(txt(109, 246, "wRaw = 27648", 10, 400, C["muted"], "middle"))
    p.append(rect(250, 140, 160, 96, "#ffffff", C["blue"], 2))
    p.append(txt(330, 168, "F_ScaleAI", 12, 700, C["ink"], "middle"))
    p.append(txt(330, 190, "VAR rSpan", 10.5, 400, C["muted"], "middle"))
    p.append(txt(330, 212, "每次调用重新建立", 10.5, 400, C["muted"], "middle"))
    p.append(txt(44, 300, "返回 0.0  →  返回 100.0", 11.5, 700, C["blue"]))
    p.append(txt(44, 330, "函数内 VAR 不跨调用保持；", 10.5, 400, C["muted"]))
    p.append(txt(44, 356, "禁止读写全局变量与物理输出。", 10.5, 400, C["muted"]))
    p.append(txt(44, 386, "需要记忆请用 VAR_STAT 或改为 FB", 10.5, 600, C["amber"]))
    p.append(dot("M174 134 H250", "2.6s", "0s", C["blue"]))
    p.append(dot("M410 170 H440 V228 H174", "2.6s", "0s", C["blue"]))
    p.append(dot("M174 228 H250", "2.6s", "1.3s", C["blue"]))
    # 右侧
    p.append(rect(496, 106, 188, 128, "#ffffff", C["green"], 2))
    p.append(txt(590, 128, "fbConvA（实例 A）", 11.5, 700, C["ink"], "middle"))
    p.append(rect(510, 144, 160, 36, C["green_bg"], "#86efac"))
    p.append(txt(590, 167, "tonJam  ET=1.2s", 10.5, 600, C["green"], "middle"))
    p.append(rect(510, 188, 160, 36, C["green_bg"], "#86efac"))
    p.append(txt(590, 211, "xRunLatch = TRUE", 10.5, 600, C["green"], "middle"))
    p.append(rect(692, 106, 188, 128, "#ffffff", C["amber"], 2))
    p.append(txt(786, 128, "fbConvB（实例 B）", 11.5, 700, C["ink"], "middle"))
    p.append(rect(706, 144, 160, 36, C["amber_bg"], "#fcd34d"))
    p.append(txt(786, 167, "tonJam  ET=0.0s", 10.5, 600, C["amber"], "middle"))
    p.append(rect(706, 188, 160, 36, C["amber_bg"], "#fcd34d"))
    p.append(txt(786, 211, "xRunLatch = FALSE", 10.5, 600, C["amber"], "middle"))
    p.append(txt(496, 278, "每周期无条件调用两个实例：", 11, 700, C["ink"]))
    p.append(txt(496, 302, "fbConvA(...);  fbConvB(...);", 11, 600, C["green"]))
    p.append(txt(496, 332, "实例数据区相互独立；不要把 FB 实例", 10.5, 400, C["muted"]))
    p.append(txt(496, 358, "声明在 VAR_TEMP，否则状态每周期清零。", 10.5, 400, C["muted"]))
    p.append(txt(496, 386, "各实例状态独立，便于多工位调度（第 9 章）", 10.5, 600, C["blue"]))
    p.append(pulse_circle(504, 162, "2.4s", "0s", C["green"], 3))
    p.append(pulse_circle(709, 206, "2.4s", "1.2s", C["amber"], 3))
    save("pou-memory.svg", p, min_font=17.0)


def build_wash_state_machine():
    p = header(920, 520, "清洗工位 CASE 状态机动画（12 状态 + 6 类异常）",
               "高亮框按正常工艺流程依次移动，任一异常跳转 ST_Fault 并维持安全输出；复位后才允许回到 ST_Init。")
    states = [
        ("ST_Init", 110, 100), ("ST_Idle", 270, 100), ("ST_DoorCheck", 430, 100),
        ("ST_Fill", 590, 100), ("ST_Heat", 750, 100),
        ("ST_Spray", 750, 230), ("ST_Drain", 590, 230), ("ST_Dry", 430, 230),
        ("ST_Done", 270, 230), ("ST_Paused", 110, 230),
        ("ST_Resetting", 330, 360), ("ST_Fault", 620, 360),
    ]
    order = ["ST_Init", "ST_Idle", "ST_DoorCheck", "ST_Fill", "ST_Heat",
             "ST_Spray", "ST_Drain", "ST_Dry", "ST_Done"]
    pos = {name: (x, y) for name, x, y in states}
    # 主流程箭头（蛇形，避免交叉）
    for a, b in [("ST_Init", "ST_Idle"), ("ST_Idle", "ST_DoorCheck"),
                 ("ST_DoorCheck", "ST_Fill"), ("ST_Fill", "ST_Heat")]:
        p += arrow(pos[a][0] + 68, 122, pos[b][0] - 68, 122, "#94a3b8", 1.8, 6)
    p += arrow(750, 144, 750, 230, "#94a3b8", 1.8, 6)
    for a, b in [("ST_Spray", "ST_Drain"), ("ST_Drain", "ST_Dry"), ("ST_Dry", "ST_Done")]:
        p += arrow(pos[a][0] - 68, 252, pos[b][0] + 68, 252, "#94a3b8", 1.8, 6)
    p += arrow(270, 230, 270, 144, "#94a3b8", 1.8, 6)
    p.append(txt(288, 190, "下一循环", 9.5, 400, C["muted"]))
    # 异常跳转与复位回路
    p += arrow(750, 274, 688, 360, C["red"], 1.8, 6)
    p.append(txt(750, 330, "任意状态异常", 9.5, 600, C["red"], "middle"))
    p += arrow(552, 382, 398, 382, "#b45309", 1.8, 6)
    p.append(txt(475, 400, "人工复位", 9.5, 600, C["amber"], "middle"))
    p.append(f'<polyline points="262,382 30,382 30,122 42,122" fill="none" stroke="#b45309" stroke-width="1.8" stroke-dasharray="6 4"/>')
    p += arrow(24, 122, 42, 122, "#b45309", 1.8, 6)
    for name, x, y in states:
        is_fault = name == "ST_Fault"
        is_aux = name in ("ST_Paused", "ST_Resetting")
        bg = C["red_bg"] if is_fault else (C["amber_bg"] if is_aux else "#f8fafc")
        st = C["red"] if is_fault else (C["amber"] if is_aux else "#93c5fd")
        p.append(rect(x - 68, y, 136, 44, bg, st, 1.6, 6))
        p.append(txt(x, y + 27, name, 11.5, 700, C["ink"], "middle"))
        if name in order:
            idx = order.index(name)
            p.append(f'<rect x="{x-68}" y="{y}" width="136" height="44" rx="6" '
                     f'fill="none" stroke="{C["green"]}" stroke-width="3.5" opacity="0">'
                     f'<animate attributeName="opacity" values="0;1;1;0;0" '
                     f'keyTimes="0;0.02;0.10;0.12;1" dur="10.8s" begin="{idx*1.2:.1f}s" '
                     f'repeatCount="indefinite"/></rect>')
    p.append(txt(430, 448, "任意状态 → 急停 / 安全门开 / 超温 / 进水超时 / 加热超时 / 喷淋泵故障 / 排水超时 → ST_Fault（安全输出全断）", 10.5, 600, C["red"], "middle"))
    p.append(txt(430, 476, "ST_Fault 每周期维持安全态；只有急停解除、门关且温度安全时按复位才进入 ST_Resetting → ST_Init（不自动启动）。", 10.5, 400, C["muted"], "middle"))
    p.append(txt(430, 502, "对应第 10 章 10.8 实验；代码用 CASE + 枚举实现，必须有 ELSE 兜底。", 10.5, 400, C["muted"], "middle"))
    save("wash-state-machine.svg", p)


def build_timer_jitter():
    p = header(920, 440, "任务周期对 TON 定时精度的影响动画（PT = 100 ms）",
               "上行为 1 ms 任务（约 100 次调用），下行为 10 ms 任务（约 10 次调用）；扫描线推进显示实际 Q 置位点落在 [PT, PT + T_task + 抖动] 区间。")
    p.append(rect(40, 60, 840, 145, "#f8fafc", C["border"], 1, 5))
    p.append(rect(40, 225, 840, 145, "#f8fafc", C["border"], 1, 5))
    p.append(txt(56, 84, "1 ms 任务：每 1 ms 调用一次 TON（t = 0 … 110 ms）", 12, 700, C["blue"]))
    p.append(txt(56, 249, "10 ms 任务：每 10 ms 调用一次 TON（t = 0 … 110 ms）", 12, 700, C["amber"]))
    x0, scale = 90, 6.8
    for row, step, color, ybase in [(0, 1, C["blue"], 130), (1, 10, C["amber"], 315)]:
        p.append(line(x0, ybase, x0 + 110 * scale, ybase, "#cbd5e1", 2))
        for t in range(0, 111, step):
            x = x0 + t * scale
            p.append(line(x, ybase - 8, x, ybase + 8, color, 1.4 if step > 1 else 0.6))
        # PT = 100ms 标线
        xpt = x0 + 100 * scale
        p.append(line(xpt, ybase - 46, xpt, ybase + 24, C["red"], 1.8, 'stroke-dasharray="5 4"'))
        p.append(txt(xpt, ybase - 52, "PT = 100 ms", 10, 700, C["red"], "middle"))
        # 误差带
        xend = x0 + (100 + step) * scale
        p.append(rect(xpt, ybase - 12, xend - xpt, 24, C["green_bg"], C["green"], 1.2, 2))
        p.append(txt(xpt + (xend - xpt) / 2, ybase + 42, f"误差 ≤ {step} ms + 抖动", 10, 600, C["green"], "middle"))
        p.append('<g><line x1="90" y1="' + str(ybase - 36) + '" x2="90" y2="' + str(ybase + 22) +
                 '" stroke="#2563eb" stroke-width="2.4"/>'
                 '<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.06;0.94;1" '
                 'dur="6s" repeatCount="indefinite"/>'
                 '<animateTransform attributeName="transform" type="translate" from="0 0" to="748 0" '
                 'dur="6s" repeatCount="indefinite"/></g>')
    p.append(txt(56, 405, "结论：定时器精度 ≈ 一个任务周期 + 抖动；亚毫秒或高速脉冲需求须使用定时中断、HSC 或硬件 PWM（第 11 章 11.2、11.4）。", 10.5, 600, C["ink"]))
    p.append(txt(56, 427, "同一 TON 实例不可被多个任务共享；否则状态被交替更新，定时结果不可预测。", 10.5, 400, C["muted"]))
    save("timer-jitter.svg", p)


def build_pid_loop():
    p = header(920, 430, "PID 闭环控制回路动画（含扰动与抗积分饱和）",
               "设定值 SP 与反馈 PV 求差得到 e，位置式 PID 输出 u 驱动一阶对象，测量反馈回到求和点；输出限幅同时回算积分项防止饱和。")
    # 求和点
    p.append(f'<circle cx="150" cy="180" r="24" fill="#ffffff" stroke="{C["line"]}" stroke-width="2"/>')
    p.append(txt(150, 185, "+ −", 14, 700, C["ink"], "middle"))
    p.append(txt(60, 168, "SP 设定值", 11.5, 700, C["blue"]))
    p.append(txt(150, 140, "e = SP − PV", 10.5, 600, C["muted"], "middle"))
    p += arrow(60, 180, 124, 180, C["blue"], 2.4)
    p += arrow(174, 180, 260, 180, C["blue"], 2.4)
    # PID
    p.append(rect(260, 126, 200, 108, "#eef2ff", C["blue"], 2, 6))
    p.append(txt(360, 150, "PID（位置式）", 13, 700, C["ink"], "middle"))
    p.append(txt(360, 174, "P: Kp·e    I: Kp∫e/Ti", 11, 400, C["ink"], "middle"))
    p.append(txt(360, 198, "D: Kp·Td·de/dt", 11, 400, C["ink"], "middle"))
    p.append(txt(360, 222, "限幅 + 积分回算（抗饱和）", 10.5, 600, C["amber"], "middle"))
    p += arrow(460, 180, 540, 180, C["blue"], 2.4)
    # 对象
    p.append(rect(540, 130, 220, 100, C["green_bg"], C["green"], 2, 6))
    p.append(txt(650, 160, "执行器 + 被控对象", 12.5, 700, C["ink"], "middle"))
    p.append(txt(650, 186, "一阶惯性：τ · dPV/dt + PV = K·u", 10.5, 400, C["ink"], "middle"))
    p.append(txt(650, 210, "温度 / 压力 / 流量 / 液位", 10.5, 400, C["muted"], "middle"))
    p += arrow(760, 180, 850, 180, C["green"], 2.4)
    p.append(txt(858, 184, "PV", 12, 700, C["green"]))
    # 反馈
    p += arrow(820, 180, 820, 320, C["green"], 2.2)
    p += arrow(820, 320, 150, 320, C["green"], 2.2)
    p += arrow(150, 320, 150, 206, C["green"], 2.2)
    p.append(txt(485, 340, "测量反馈 PV（含传感器噪声与滤波，采样周期 Ts）", 10.5, 600, C["green"], "middle"))
    # 扰动
    p += arrow(650, 90, 650, 128, C["red"], 2.2)
    p.append(txt(650, 82, "扰动（负载变化 / 环境温度）", 10.5, 600, C["red"], "middle"))
    # 动画信号点
    p.append(dot("M60 180 H126 M174 180 H260 M460 180 H540 M760 180 H840", "3.6s", "0s", C["blue"], 5))
    p.append(dot("M820 180 V320 H150 V206", "3.6s", "0.5s", C["green"], 5))
    p.append(dot("M650 90 V128", "3.6s", "1.8s", C["red"], 4))
    p.append(txt(56, 392, "先 PI 后 PID：Kp 决定响应速度，Ti 消除静差，Td 抑制超调但对噪声敏感；手自动切换前预置积分项实现无扰切换（第 12 章）。", 10.5, 600, C["ink"]))
    save("pid-loop.svg", p)


def build_axis_homing():
    p = header(920, 420, "单轴回零、软限位与硬限位示意动画",
               "滑台先慢速靠近原点开关建立零点；软限位比硬限位内缩至少一个减速距离 v²/(2a)，硬限位与安全回路独立于普通程序。")
    p.append(rect(60, 136, 800, 34, "#e2e8f0", "#94a3b8", 1.5, 4))
    # 限位标记
    marks = [
        (120, "左硬限位", C["red"]), (190, "左软限位", C["amber"]),
        (460, "原点开关 / Z 相", C["green"]), (730, "右软限位", C["amber"]),
        (800, "右硬限位", C["red"]),
    ]
    for x, label, color in marks:
        p.append(line(x, 120, x, 190, color, 2.5))
        p.append(txt(x, 110, label, 10.5, 700, color, "middle"))
    p.append(txt(155, 218, "减速距离 ≥ v²/(2a) + 余量", 10, 600, C["amber"], "middle"))
    p.append(line(190, 196, 460, 196, C["amber"], 1.4, 'stroke-dasharray="4 4"'))
    p.append(line(190, 190, 190, 202, C["amber"], 1.4))
    p.append(line(460, 190, 460, 202, C["amber"], 1.4))
    # 滑台：从右侧向原点慢速移动
    p.append('<g><rect x="640" y="112" width="86" height="82" rx="6" fill="#dbeafe" stroke="#2563eb" stroke-width="2.4"/>'
             '<text x="683" y="158" font-size="11" font-weight="700" fill="#1f2937" text-anchor="middle">滑台</text>'
             '<animateTransform attributeName="transform" type="translate" calcMode="spline" '
             'values="0 0; -180 0; -180 0" keyTimes="0;0.6;1" '
             'keySplines="0.4 0 0.2 1;0 0 1 1" dur="6s" repeatCount="indefinite"/></g>')
    p.append(pulse_circle(460, 136, "3s", "3s", C["green"], 5))
    p.append(txt(460, 274, "回零完成：eState → Standstill，xHomed = TRUE，位置 = 0.0 mm", 11, 700, C["green"], "middle"))
    p.append(rect(60, 300, 800, 96, "#f8fafc", C["border"], 1, 5))
    p.append(txt(76, 322, "回零与限位规则（第 13 章 13.5）", 11.5, 700, C["blue"]))
    p.append(txt(76, 344, "① 未回零的轴禁止自动运行；先慢速靠近原点，再低速精定位（原点开关 + 编码器 Z 相）。", 10.5, 400, C["ink"]))
    p.append(txt(76, 366, "② 软限位内缩至少一个减速距离；硬限位开关与急停/STO 属于独立安全层，不可被程序屏蔽。", 10.5, 400, C["ink"]))
    p.append(txt(76, 388, "③ 单位换算链：counts/mm = 编码器分辨率 × 减速比 / 丝杠导程；点动 10 mm 实测校验。", 10.5, 400, C["ink"]))
    save("axis-homing.svg", p)


def build_modbus_poll():
    p = header(920, 430, "Modbus RTU 主从轮询动画（RS-485 总线）",
               "主站依次向站号 1、2、3 发请求帧，只有地址匹配的从站回响应帧；帧间需 3.5 字符静默，超时则记录通信故障并保持上次有效值。")
    p.append(rect(40, 110, 170, 120, "#dbeafe", C["blue"], 2, 6))
    p.append(txt(125, 145, "PLC 主站", 13, 700, C["ink"], "middle"))
    p.append(txt(125, 172, "轮询 / CRC 校验", 10.5, 400, C["muted"], "middle"))
    p.append(txt(125, 196, "超时 300 ms / 重试 1–2", 10.5, 400, C["muted"], "middle"))
    p.append(line(210, 170, 710, 170, C["bus"], 3))
    p.append(txt(460, 128, "RS-485 A/B 差分总线（两端 120 Ω 终端电阻）", 10.5, 600, C["muted"], "middle"))
    for i, (x, name) in enumerate([(300, "温控表 站号 1"), (460, "变频器 站号 2"), (620, "仪表 站号 3")]):
        p.append(line(x, 170, x, 220, C["line"], 2))
        p.append(rect(x - 70, 220, 140, 74, "#f8fafc", "#94a3b8", 1.6, 5))
        p.append(txt(x, 248, name, 11, 700, C["ink"], "middle"))
        p.append(txt(x, 272, f"0x03 读 2 寄存器", 10, 400, C["muted"], "middle"))
    # 请求帧 / 响应帧动画
    p.append('<g><rect x="-24" y="-13" width="48" height="26" rx="4" fill="#2563eb"/>'
             '<text x="0" y="4" font-size="9" fill="#ffffff" text-anchor="middle">REQ</text>'
             '<animateMotion path="M238 152 H620" dur="4.5s" repeatCount="indefinite"/></g>')
    p.append('<g transform="translate(620 188)"><rect x="-24" y="-13" width="48" height="26" rx="4" fill="#15803d"/>'
             '<text x="0" y="4" font-size="9" fill="#ffffff" text-anchor="middle">ACK</text>'
             '<animateMotion path="M0 0 H-382" dur="4.5s" begin="1.5s" repeatCount="indefinite"/></g>')
    p.append(rect(40, 324, 840, 86, "#f8fafc", C["border"], 1, 5))
    p.append(txt(56, 346, "帧结构：[站地址 1B][功能码 1B][数据 N B][CRC16 2B 低字节在前]", 11, 600, C["blue"]))
    p.append(txt(56, 368, "地址偏移：文档 40001 ↔ 协议帧 0x0000；32 位 REAL 占两寄存器，需核对 ABCD/BADC/CDAB/DCBA 字节序。", 10.5, 400, C["ink"]))
    p.append(txt(56, 392, "故障处理：CRC 错/超时先查终端电阻、A/B 极性与屏蔽接地；异常时保持上次有效值并置 xComFault，不得清 0。", 10.5, 600, C["red"]))
    save("modbus-poll.svg", p)


def build_cam_flyknife():
    p = header(920, 480, "两轴电子凸轮飞剪同步动画（主轴送料 + 从轴切刀）",
               "主轴连续匀速送料，从轴按 CAM 表完成“等待 → 同步追料 → 切削 → 回程 → 等待”；同步段内切刀与材料速度一致，形成平整切口。")
    p.append(rect(60, 70, 800, 62, "#fef3c7", "#fcd34d", 1.5, 4))
    p.append(txt(72, 92, "连续送料带（主轴驱动）", 10.5, 600, C["amber"]))
    # 移动的材料刻度
    p.append('<g>')
    for i in range(0, 16):
        x = 60 + i * 55
        p.append(line(x, 100, x, 132, "#b45309", 1.4))
    p.append('<animateTransform attributeName="transform" type="translate" from="0 0" to="-55 0" dur="2s" repeatCount="indefinite"/>')
    p.append('</g>')
    # 切刀上下运动
    p.append('<g><rect x="420" y="60" width="46" height="52" rx="4" fill="#b91c1c"/>'
             '<polygon points="443,126 430,112 456,112" fill="#b91c1c"/>'
             '<text x="443" y="90" font-size="10" font-weight="700" fill="#ffffff" text-anchor="middle">切刀</text>'
             '<animateTransform attributeName="transform" type="translate" calcMode="spline" '
             'values="0 -26;0 -26;0 22;0 -26;0 -26" keyTimes="0;0.35;0.55;0.75;1" '
             'keySplines="0 0 1 1;0.4 0 0.2 1;0.4 0 0.2 1;0 0 1 1" '
             'dur="4s" repeatCount="indefinite"/></g>')
    # CAM 曲线
    p.append(rect(60, 164, 800, 220, "#f8fafc", C["border"], 1, 5))
    p.append(txt(72, 186, "CAM 表：主轴角 0～360° → 从轴位移（同步段 120°～300°）", 11.5, 700, C["blue"]))
    p.append(line(110, 350, 820, 350, C["line"], 1.6))
    p.append(line(110, 210, 110, 350, C["line"], 1.6))
    p.append(txt(465, 372, "主轴角 [°]", 10.5, 600, C["muted"], "middle"))
    p.append(txt(92, 282, "从轴位移", 10.5, 600, C["muted"], "middle", 'transform="rotate(-90 92 282)"'))
    # 曲线（0..360 映射到 x=110..810；位移 0 在 y=336，-70 在 y=225）
    pts = "110,336 338,336 400,300 470,250 560,225 680,225 730,280 780,336 810,336"
    p.append(f'<polyline points="{pts}" fill="none" stroke="{C["blue"]}" stroke-width="3"/>')
    p.append(rect(338, 210, 342, 140, "#dcfce7", "#86efac", 1, 3, 'opacity="0.45"'))
    p.append(txt(509, 228, "同步追料 / 切削窗口（速度匹配）", 10.5, 600, C["green"], "middle"))
    p.append(dot("M110 336 L338 336 L400 300 L470 250 L560 225 L680 225 L730 280 L780 336 L810 336", "4s", "0s", C["red"], 6))
    p.append(txt(110, 392, "0°", 10, 400, C["muted"], "middle"))
    p.append(txt(338, 392, "120°", 10, 400, C["muted"], "middle"))
    p.append(txt(680, 392, "300°", 10, 400, C["muted"], "middle"))
    p.append(txt(810, 392, "360°", 10, 400, C["muted"], "middle"))
    p.append(txt(72, 444, "同步条件：DC 已启用、CAM 表首尾位置与速度连续、触发相位准确、加速度在机械允许范围内。", 10.5, 600, C["ink"]))
    p.append(txt(72, 466, "急停/STO 由安全回路直接触发；普通 MC_Stop 不能作为安全功能（第 16 章 16.8、16.9）。", 10.5, 600, C["red"]))
    save("cam-flyknife.svg", p)


def build_safety_loop():
    p = header(920, 460, "双通道急停安全回路动画：安全继电器 + EDM 反馈 + 伺服 STO",
               "正常时双通道闭合、安全接触器吸合、STO 未激活；急停按下后两路常闭同时断开，安全继电器切断动力并监控 EDM 反馈，复位不自动重启。")
    # 上半：正常态（文字不参与淡出，避免动画把标签压到不可读）
    p.append(rect(30, 60, 860, 160, "#f0fdf4", "#86efac", 1.5, 6))
    p.append(txt(48, 84, "正常运行（6 s 周期中的前 3 s）", 11.5, 700, C["green"]))
    p.append('<g opacity="1"><animate attributeName="opacity" values="1;1;0.12;0.12;1" '
             'keyTimes="0;0.45;0.5;0.95;1" dur="6s" repeatCount="indefinite"/>')
    p.append(rect(60, 114, 130, 64, "#ffffff", C["green"], 2, 5))
    p += arrow(190, 146, 260, 146, C["green"], 2.4)
    p.append(rect(260, 108, 160, 76, "#ffffff", C["green"], 2, 5))
    p += arrow(420, 146, 490, 146, C["green"], 2.4)
    p.append(rect(490, 108, 160, 76, "#ffffff", C["green"], 2, 5))
    p += arrow(650, 146, 720, 146, C["green"], 2.4)
    p.append(rect(720, 108, 140, 76, "#ffffff", C["green"], 2, 5))
    p.append(dot("M190 146 H260 M420 146 H490 M650 146 H720", "1.5s", "0s", C["green"], 4.5))
    p.append('</g>')
    for x, y, a, b in [(125, 140, "急停 S20", "2 路常闭"), (340, 138, "安全继电器", "双通道交叉监控"),
                       (570, 138, "KM1/KM2", "强制导向接触器"), (790, 138, "电机 / 伺服", "动力接通（STO=0）")]:
        p.append(txt(x, y + 1, a, 11.5, 700, C["ink"], "middle"))
        p.append(txt(x, y + 23, b, 10, 400, C["muted"], "middle"))
    # 下半：急停触发态
    p.append(rect(30, 240, 860, 160, "#fef2f2", "#fca5a5", 1.5, 6))
    p.append(txt(48, 264, "急停触发（6 s 周期中的后 3 s）：双通道断开 → 动力/STO 切断", 11.5, 700, C["red"]))
    p.append('<g opacity="0.12"><animate attributeName="opacity" values="0.12;0.12;1;1;0.12" '
             'keyTimes="0;0.45;0.5;0.95;1" dur="6s" repeatCount="indefinite"/>')
    p.append(rect(60, 294, 130, 64, "#ffffff", C["red"], 2, 5))
    p += arrow(190, 326, 260, 326, C["red"], 2.4)
    p.append(rect(260, 288, 160, 76, "#ffffff", C["red"], 2, 5))
    p += arrow(420, 326, 490, 326, C["red"], 2.4)
    p.append(rect(490, 288, 160, 76, "#ffffff", C["red"], 2, 5))
    p += arrow(650, 326, 720, 326, C["red"], 2.4)
    p.append(rect(720, 288, 140, 76, "#ffffff", C["red"], 2, 5))
    p.append('</g>')
    for x, y, a, b in [(125, 320, "急停 S20", "CH1 / CH2 断开"), (340, 318, "安全继电器", "检测不一致并锁定"),
                       (570, 318, "KM1/KM2 断开", "+ STO 激活"), (790, 318, "安全停机", "无危险转矩")]:
        p.append(txt(x, y + 1, a, 11.5, 700, C["ink"], "middle"))
        p.append(txt(x, y + 23, b, 10, 600, C["red"], "middle"))
    p.append(txt(48, 424, "EDM 反馈：接触器常闭辅助触点回检确认触点确实断开后才允许复位；", 10.5, 600, C["ink"]))
    p.append(txt(48, 448, "解除急停后须人工按复位 + 启动，不得自动重启（ISO 13850 / ISO 13849-1，第 20 章）。", 10.5, 600, C["ink"]))
    save("safety-loop.svg", p)


def build_data_pipeline():
    p = header(920, 430, "产线数据管道动画：PLC → OPC UA → SCADA/MES → 数据库 → OEE",
               "每条记录带时间戳、设备 ID、批次号与版本；PLC 实时控制独立运行，上层网络中断不得影响设备安全。")
    stages = [
        (40, "PLC / 设备层", "状态 · 产量 · 报警", C["blue_bg"], C["blue"]),
        (220, "OPC UA Server", "地址空间 · 订阅/死区", "#eef2ff", C["blue"]),
        (400, "SCADA / MES", "工单 · 配方 · 追溯", C["green_bg"], C["green"]),
        (580, "SQL / 时序库", "批次 · 曲线 · 审计", C["amber_bg"], C["amber"]),
        (760, "OEE 报表", "A × P × Q", C["red_bg"], C["red"]),
    ]
    for x, title, sub, bg, st in stages:
        p.append(rect(x, 130, 140, 96, bg, st, 2, 6))
        p.append(txt(x + 70, 162, title, 12, 700, C["ink"], "middle"))
        p.append(txt(x + 70, 190, sub, 10, 400, C["muted"], "middle"))
    for i in range(4):
        x = stages[i][0] + 140
        p += arrow(x, 178, x + 18, 178, C["line"], 2.4, 6)
    p.append(dot("M180 178 H220 M360 178 H400 M540 178 H580 M720 178 H760", "4s", "0s", C["blue"], 5))
    p.append(dot("M180 178 H220 M360 178 H400 M540 178 H580 M720 178 H760", "4s", "2s", C["green"], 5))
    p.append(rect(40, 264, 860, 142, "#f8fafc", C["border"], 1, 5))
    p.append(txt(56, 288, "数据完整性要求（第 22 章）", 11.5, 700, C["blue"]))
    p.append(txt(56, 312, "① 记录字段：timestamp（统一 NTP/PTP）、device_id、batch_id、recipe_rev、plc_version、tag、value、unit。", 10.5, 400, C["ink"]))
    p.append(txt(56, 336, "② 关系库存工单/批次/追溯与报警历史；时序库存高频过程值；消息队列承担断网缓存与补传。", 10.5, 400, C["ink"]))
    p.append(txt(56, 360, "③ OPC UA 启用 Sign & Encrypt 与证书认证，关闭匿名访问；控制网与办公网按 IEC 62443 分段。", 10.5, 400, C["ink"]))
    p.append(txt(56, 386, "④ OEE = 可用率 A × 性能率 P × 质量率 Q；统计口径须在验收前与生产方约定。", 10.5, 600, C["amber"]))
    save("data-pipeline.svg", p)


def build_double_buffer():
    p = header(920, 440, "多任务并发动画：无保护共享（撕裂）vs 双缓冲快照",
               "左栏两个任务同时读写同一结构体，可能读到“半新半旧”的撕裂数据；右栏写任务写非活动槽后切换索引，读任务始终获得一致快照。")
    p.append(rect(24, 52, 420, 360, "#fef2f2", "#fca5a5", 1.4, 6))
    p.append(rect(476, 52, 420, 360, "#f0fdf4", "#86efac", 1.4, 6))
    p.append(txt(44, 80, "无保护共享：竞态 / 撕裂", 13, 700, C["red"]))
    p.append(txt(496, 80, "双缓冲快照：一致读取", 13, 700, C["green"]))
    # 左
    p.append(rect(44, 112, 150, 56, "#ffffff", C["blue"], 2, 5))
    p.append(txt(119, 134, "1 ms 写任务", 11, 700, C["ink"], "middle"))
    p.append(txt(119, 158, "udiSeq++ ; rValue =", 9.5, 400, C["muted"], "middle"))
    p.append(rect(270, 112, 150, 56, "#ffffff", C["amber"], 2, 5))
    p.append(txt(345, 134, "20 ms 读任务", 11, 700, C["ink"], "middle"))
    p.append(txt(345, 158, "读取同一 stData", 9.5, 400, C["muted"], "middle"))
    p.append(rect(140, 214, 180, 62, "#ffffff", C["red"], 2, 5))
    p.append(txt(230, 240, "stShared（单份）", 11, 700, C["ink"], "middle"))
    p.append(txt(230, 262, "udiSeq=42  rValue=41.0", 10, 600, C["red"], "middle"))
    p += arrow(119, 168, 200, 214, C["blue"], 2)
    p += arrow(345, 168, 260, 214, C["amber"], 2)
    p.append(txt(44, 320, "读到不同周期的高低字 → 不一致", 10.5, 600, C["red"]))
    p.append(txt(44, 346, "同时 ++ 会丢失更新；避免在锁内做长操作", 10.5, 400, C["muted"]))
    p.append(txt(44, 380, "风险：竞态、撕裂、优先级反转、死锁", 10.5, 600, C["red"]))
    # 右
    p.append(rect(496, 112, 150, 56, "#ffffff", C["blue"], 2, 5))
    p.append(txt(571, 134, "1 ms 写任务", 11, 700, C["ink"], "middle"))
    p.append(txt(571, 158, "写 1 − iActive 槽", 9.5, 400, C["muted"], "middle"))
    p.append(rect(722, 112, 150, 56, "#ffffff", C["green"], 2, 5))
    p.append(txt(797, 134, "20 ms 读任务", 11, 700, C["ink"], "middle"))
    p.append(txt(797, 158, "只读 iActive 快照", 9.5, 400, C["muted"], "middle"))
    p.append(rect(520, 214, 130, 62, "#dcfce7", C["green"], 2, 5))
    p.append(txt(585, 240, "Buf[0]", 11, 700, C["ink"], "middle"))
    p.append(txt(585, 262, "Seq=41  V=41.0", 9.5, 400, C["muted"], "middle"))
    p.append(rect(690, 214, 130, 62, "#dbeafe", C["blue"], 2, 5))
    p.append(txt(755, 240, "Buf[1]", 11, 700, C["ink"], "middle"))
    p.append(txt(755, 262, "Seq=42  V=42.0", 9.5, 400, C["muted"], "middle"))
    # 活动索引切换动画
    p.append('<rect x="520" y="214" width="130" height="62" rx="5" fill="none" stroke="#15803d" stroke-width="3.5">'
             '<animate attributeName="opacity" values="1;1;0.1;0.1;1" keyTimes="0;0.45;0.5;0.95;1" '
             'dur="4s" repeatCount="indefinite"/></rect>')
    p.append('<rect x="690" y="214" width="130" height="62" rx="5" fill="none" stroke="#2563eb" stroke-width="3.5">'
             '<animate attributeName="opacity" values="0.1;0.1;1;1;0.1" keyTimes="0;0.45;0.5;0.95;1" '
             'dur="4s" repeatCount="indefinite"/></rect>')
    p.append(txt(496, 320, "写完整槽后切换单个索引 → 读侧始终拿到一致快照", 10.5, 600, C["green"]))
    p.append(txt(496, 346, "若必须共享临界区：MUTEX 等待设超时、固定加锁顺序", 10.5, 400, C["muted"]))
    p.append(txt(496, 380, "优先无锁设计；Ed4 MUTEX/SEMA 需按平台验证（第 23 章）", 10.5, 600, C["blue"]))
    save("double-buffer.svg", p)


if __name__ == "__main__":
    build_pou_memory()
    build_wash_state_machine()
    build_timer_jitter()
    build_pid_loop()
    build_axis_homing()
    build_modbus_poll()
    build_cam_flyknife()
    build_safety_loop()
    build_data_pipeline()
    build_double_buffer()
