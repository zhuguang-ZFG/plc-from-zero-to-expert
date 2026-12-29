# -*- coding: utf-8 -*-
"""生成详细 IEC 梯形图（LAD）图形示意，含能流动画。"""
from svgkit import *


def build_start_stop():
    p = header(920, 600, "梯形图基本结构：启保停 + 单一输出驱动（含能流动画）",
               "两条 IEC 梯形图网络：左/右母线、常开常闭触点、并联自保持支路、普通线圈；绿色虚线表示能流沿路径移动，从上到下逐网络执行。")
    p += buses(70, 850, 86, 420)
    p += network_header(70, 56, 1, "运行状态自保持（单一写入 xRun）", 780)
    y = 130
    p.append(line(70, y, 124, y, C["bus"], 2.4))
    p += contact(140, y, "xStart")
    p.append(line(156, y, 264, y, C["bus"], 2.4))
    p += contact(280, y, "xStop", nc=True)
    p.append(line(296, y, 404, y, C["bus"], 2.4))
    p += contact(420, y, "xEStopNC")
    p.append(line(436, y, 746, y, C["bus"], 2.4))
    p += coil(760, y, "xRun")
    p.append(line(784, y, 850, y, C["bus"], 2.4))
    yb = 200
    p.append(line(110, y, 110, yb, C["bus"], 2.4))
    p.append(line(110, yb, 124, yb, C["bus"], 2.4))
    p += contact(140, yb, "xRun", "自保持触点（常开）")
    p.append(line(156, yb, 230, yb, C["bus"], 2.4))
    p.append(line(230, yb, 230, y, C["bus"], 2.4))
    p.append(f'<circle cx="110" cy="{y}" r="3.5" fill="{C["bus"]}"/>')
    p.append(f'<circle cx="230" cy="{y}" r="3.5" fill="{C["bus"]}"/>')
    p.append(flow_dash("M70 130 H124 M156 130 H264 M296 130 H404 M436 130 H746", "3.2s", C["green"]))
    p.append(flow_dash("M110 130 V200 H124 M156 200 H230 V130", "3.2s", C["green"], 2.4, "0.4s"))
    p.append(txt(70, 252, "触点串联 = AND；并联 = OR；常闭触点在变量为 FALSE 时导通。", 10.5, 400, C["muted"]))
    p.append(txt(70, 276, "急停/故障必须复位 xRun，不能只在输出前串一个常闭触点。", 10.5, 400, C["muted"]))

    p += network_header(70, 286, 2, "输出驱动（单一写入物理线圈）", 780)
    y2 = 356
    p.append(line(70, y2, 124, y2, C["bus"], 2.4))
    p += contact(140, y2, "xRun", "运行状态")
    p.append(line(156, y2, 264, y2, C["bus"], 2.4))
    p += contact(280, y2, "xFault", "故障锁存（常闭）", nc=True)
    p.append(line(296, y2, 404, y2, C["bus"], 2.4))
    p += contact(420, y2, "xEStopNC", "急停未按下")
    p.append(line(436, y2, 746, y2, C["bus"], 2.4))
    p += coil(760, y2, "xContactor", "物理输出 %QX0.3")
    p.append(line(784, y2, 850, y2, C["bus"], 2.4))
    p.append(flow_dash(f"M70 {y2} H124 M156 {y2} H264 M296 {y2} H404 M436 {y2} H746", "3.2s", C["green"]))

    p += note_box(70, 442, 380, 136, "执行规则（IEC 61131-3 / CODESYS LAD）", [
        "① 能流是布尔逻辑状态，沿左母线→右母线求值；",
        "② 网络按编号从上到下依次执行，后写覆盖先写；",
        "③ 普通线圈每周期重写（含 FALSE），置位/复位保持；",
        "④ 同一变量只在一个网络赋值，避免双线圈。",
    ], "#f1f5f9")
    p += note_box(470, 442, 380, 136, "等价 ST（第 8 章 8.2.1）", [
        "IF NOT xEStopNC OR xFault THEN xRun := FALSE;",
        "ELSIF xStop THEN xRun := FALSE;",
        "ELSIF xStart THEN xRun := TRUE; END_IF;",
        "xContactor := xRun AND NOT xFault AND xEStopNC;",
    ], "#eef2ff")
    save("lad-start-stop.svg", p, LAD_DIR)


def build_conveyor():
    p = header(920, 840, "完整梯形图示例：传送带联锁（启停 + 2 s 堵料 + 故障锁存 + 复位）",
               "对应第 8 章 8.7 实验的四个网络：故障锁存、TON 堵料定时、运行状态锁存与单一输出驱动；绿色虚线表示能流，橙色标注定时确认段。")
    p += buses(66, 854, 82, 710)
    p += network_header(66, 54, 10, "故障锁存：急停或连续堵料置位，复位须急停解除", 788)
    p.append(line(66, 120, 124, 120, C["bus"], 2.4))
    p += contact(140, 120, "xEStopNC", "急停断开(常闭)", nc=True)
    p.append(line(156, 120, 264, 120, C["bus"], 2.4))
    p += contact(280, 120, "xPhotoBlocked", "光电遮挡")
    p.append(line(296, 120, 404, 120, C["bus"], 2.4))
    p += contact(420, 120, "tonJam.Q", "2 s 到时")
    p.append(line(436, 120, 746, 120, C["bus"], 2.4))
    p += coil(760, 120, "xFault", "置位锁存", "S")
    p.append(line(784, 120, 854, 120, C["bus"], 2.4))
    p.append(line(66, 200, 124, 200, C["bus"], 2.4))
    p += contact(140, 200, "xReset", "清料后复位")
    p.append(line(156, 200, 264, 200, C["bus"], 2.4))
    p += contact(280, 200, "xEStopNC", "急停未解除不可复位")
    p.append(line(296, 200, 746, 200, C["bus"], 2.4))
    p += coil(760, 200, "xFault", "复位", "R")
    p.append(line(784, 200, 854, 200, C["bus"], 2.4))
    p.append(flow_dash("M66 200 H124 M156 200 H264 M296 200 H746", "3.4s", C["green"]))

    p += network_header(66, 254, 20, "堵料确认定时器（TON：每周期无条件调用，IN 必须稳定）", 788)
    p.append(line(66, 320, 124, 320, C["bus"], 2.4))
    p += contact(140, 320, "xConveyorRun", "仅运行时计时")
    p.append(line(156, 320, 264, 320, C["bus"], 2.4))
    p += contact(280, 320, "xPhotoBlocked", "光电被遮挡")
    p.append(line(296, 320, 416, 320, C["bus"], 2.4))
    p += fb(430, 278, 170, 96, "TON  tonJam", ["IN", "PT"], ["Q", "ET"], "PT := T#2S")
    p.append(line(614, 320, 746, 320, C["bus"], 2.4))
    p += coil(760, 320, "xJam", "堵料确认")
    p.append(line(784, 320, 854, 320, C["bus"], 2.4))
    p.append(flow_dash("M66 320 H124 M156 320 H264 M296 320 H416 M614 320 H746", "3.4s", C["amber"], 2.6))

    p += network_header(66, 400, 30, "运行状态锁存（单一写入 xRunLatch）", 788)
    p.append(line(66, 466, 124, 466, C["bus"], 2.4))
    p += contact(140, 466, "xStart", "启动")
    p.append(line(156, 466, 264, 466, C["bus"], 2.4))
    p += contact(280, 466, "xStop", "停止(常闭)", nc=True)
    p.append(line(296, 466, 404, 466, C["bus"], 2.4))
    p += contact(420, 466, "xEStopNC", "急停未按下")
    p.append(line(436, 466, 544, 466, C["bus"], 2.4))
    p += contact(560, 466, "xFault", "无故障(常闭)", nc=True)
    p.append(line(576, 466, 746, 466, C["bus"], 2.4))
    p += coil(760, 466, "xRunLatch", "置位", "S")
    p.append(line(784, 466, 854, 466, C["bus"], 2.4))
    p.append(line(66, 546, 124, 546, C["bus"], 2.4))
    p += contact(140, 546, "xStop", "停止")
    p.append(line(156, 546, 264, 546, C["bus"], 2.4))
    p += contact(280, 546, "xEStopNC", "急停断开(常闭)", nc=True)
    p.append(line(296, 546, 404, 546, C["bus"], 2.4))
    p += contact(420, 546, "xFault", "故障触发")
    p.append(line(436, 546, 746, 546, C["bus"], 2.4))
    p += coil(760, 546, "xRunLatch", "复位", "R")
    p.append(line(784, 546, 854, 546, C["bus"], 2.4))

    p += network_header(66, 600, 40, "物理输出驱动（单一写入 xContactorOut）", 788)
    p.append(line(66, 666, 124, 666, C["bus"], 2.4))
    p += contact(140, 666, "xRunLatch", "运行锁存")
    p.append(line(156, 666, 264, 666, C["bus"], 2.4))
    p += contact(280, 666, "xEStopNC", "急停未按下")
    p.append(line(296, 666, 404, 666, C["bus"], 2.4))
    p += contact(420, 666, "xFault", "无故障(常闭)", nc=True)
    p.append(line(436, 666, 746, 666, C["bus"], 2.4))
    p += coil(760, 666, "xContactorOut", "接触器输出")
    p.append(line(784, 666, 854, 666, C["bus"], 2.4))
    p.append(flow_dash("M66 666 H124 M156 666 H264 M296 666 H404 M436 666 H746", "3.4s", C["green"]))

    p.append(txt(70, 752, "图例：绿色虚线 = 能流导通方向；橙色 = 定时/滤波确认段；S/R = 置位/复位线圈", 10.5, 400, C["muted"]))
    p.append(txt(70, 776, "（部分编辑器要求拆为独立网络，并按“先复位后置位”排列）。", 10.5, 400, C["muted"]))
    p.append(txt(70, 806, "安全边界：普通 PLC 程序不能替代安全回路；实机急停须经安全继电器切断动力/STO（第 20 章）。", 10.5, 600, C["red"]))
    save("lad-conveyor.svg", p, LAD_DIR)


def build_timer_counter():
    p = header(920, 700, "IEC 定时/计数功能块的梯形图表达与时序动画",
               "TON、TOF、CTU 在 LAD 中以功能块框出现，引脚标注 IN/PT/Q/ET 与 CU/R/PV/Q/CV；底部时序带展示 TON 的 ET 累积与 Q 翻转。")
    p += buses(66, 854, 82, 520)
    p += network_header(66, 54, 1, "TON 接通延时：连续遮挡 2 s 才确认堵料", 788)
    p.append(line(66, 120, 124, 120, C["bus"], 2.4))
    p += contact(140, 120, "xRun")
    p.append(line(156, 120, 264, 120, C["bus"], 2.4))
    p += contact(280, 120, "xPhotoBlocked")
    p.append(line(296, 120, 416, 120, C["bus"], 2.4))
    p += fb(430, 72, 170, 98, "TON  tonJam", ["IN", "PT"], ["Q", "ET"], "PT := T#2S")
    p.append(line(614, 120, 746, 120, C["bus"], 2.4))
    p += coil(760, 120, "xJam")
    p.append(line(784, 120, 854, 120, C["bus"], 2.4))
    p.append(flow_dash("M66 120 H124 M156 120 H264 M296 120 H416 M614 120 H746", "3s", C["amber"], 2.6))

    p += network_header(66, 200, 2, "TOF 断开延时：润滑触发后继续运行 3 s", 788)
    p.append(line(66, 266, 124, 266, C["bus"], 2.4))
    p += contact(140, 266, "xLubeCmd")
    p.append(line(156, 266, 416, 266, C["bus"], 2.4))
    p += fb(430, 218, 170, 98, "TOF  tofLube", ["IN", "PT"], ["Q", "ET"], "PT := T#3S")
    p.append(line(614, 266, 746, 266, C["bus"], 2.4))
    p += coil(760, 266, "xLubeOut")
    p.append(line(784, 266, 854, 266, C["bus"], 2.4))

    p += network_header(66, 346, 3, "CTU 加计数：满 24 箱置位批次完成", 788)
    p.append(line(66, 412, 124, 412, C["bus"], 2.4))
    p += contact(140, 412, "xBoxPulse", "上升沿计数")
    p.append(line(156, 412, 416, 412, C["bus"], 2.4))
    p += fb(430, 364, 170, 110, "CTU  ctuBoxes", ["CU", "R"], ["Q", "CV"], "PV := 24")
    p.append(line(614, 412, 746, 412, C["bus"], 2.4))
    p += coil(760, 412, "xBatchFull")
    p.append(line(784, 412, 854, 412, C["bus"], 2.4))
    p.append(line(66, 492, 124, 492, C["bus"], 2.4))
    p += contact(140, 492, "xReset", "计数清零")
    p.append(line(156, 492, 416, 492, C["bus"], 2.4))

    p.append(rect(66, 552, 788, 126, "#f8fafc", C["border"], 1, 5))
    p.append(txt(78, 572, "TON 时序带（示意）：IN 持续为 TRUE 时 ET 累积，ET ≥ PT 时 Q 置位；IN 转 FALSE 时 Q 与 ET 立即清零", 10.5, 600, C["blue"]))
    p.append(line(90, 594, 830, 594, "#e2e8f0", 1))
    p.append(line(90, 634, 830, 634, "#e2e8f0", 1))
    p.append(txt(78, 598, "IN", 10.5, 700))
    p.append(txt(78, 638, "Q", 10.5, 700))
    p.append('<polyline points="90,594 230,594 230,576 630,576 630,594 830,594" fill="none" stroke="#2563eb" stroke-width="2.5"/>')
    p.append('<polyline points="90,634 490,634 490,616 630,616 630,634 830,634" fill="none" stroke="#15803d" stroke-width="2.5"/>')
    p.append(txt(230, 616, "IN↑ 开始计时", 10, 400, C["muted"], "middle"))
    p.append(txt(490, 608, "ET = PT", 10, 600, C["amber"], "middle"))
    p.append(txt(630, 654, "IN↓ 立即复位", 10, 400, C["muted"], "middle"))
    p.append('<g><line x1="90" y1="580" x2="90" y2="644" stroke="#b45309" stroke-width="2"/>'
             '<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.06;0.94;1" dur="6s" repeatCount="indefinite"/>'
             '<animateTransform attributeName="transform" type="translate" from="0 0" to="740 0" dur="6s" repeatCount="indefinite"/></g>')
    save("lad-timer-counter.svg", p, LAD_DIR)


def build_edge():
    p = header(920, 600, "边沿检测的梯形图表达：P/N 触点与 R_TRIG / F_TRIG",
               "上升沿/下降沿触点或标准边沿功能块产生宽度为一个调用周期的脉冲；下方时序带展示输入跳变与单周期输出脉冲。")
    p += buses(66, 854, 68, 330)
    p += network_header(66, 40, 1, "上升沿：按钮按下瞬间产生一个扫描周期的脉冲", 788)
    p.append(line(66, 120, 124, 120, C["bus"], 2.4))
    p += contact(140, 120, "xStart", "P 上升沿", pos="P")
    p.append(line(156, 120, 366, 120, C["bus"], 2.4))
    p += fb(380, 74, 160, 92, "R_TRIG  rtStart", ["CLK"], ["Q"], "每周期调用")
    p.append(line(554, 120, 706, 120, C["bus"], 2.4))
    p += coil(720, 120, "xStartPulse", "单周期脉冲")
    p.append(line(744, 120, 854, 120, C["bus"], 2.4))
    p.append(flow_dash("M66 120 H124 M156 120 H366 M554 120 H706", "2.6s", C["green"], 2.6))

    p += network_header(66, 186, 2, "下降沿：急停常闭断开瞬间置位急停事件", 788)
    p.append(line(66, 266, 124, 266, C["bus"], 2.4))
    p += contact(140, 266, "xEStopNC", "N 下降沿", pos="N")
    p.append(line(156, 266, 366, 266, C["bus"], 2.4))
    p += fb(380, 220, 160, 92, "F_TRIG  ftEStop", ["CLK"], ["Q"], "每周期调用")
    p.append(line(554, 266, 706, 266, C["bus"], 2.4))
    p += coil(720, 266, "xEStopPulse", "锁存/记录用")
    p.append(line(744, 266, 854, 266, C["bus"], 2.4))

    p.append(rect(66, 356, 788, 180, "#f8fafc", C["border"], 1, 5))
    p.append(txt(78, 376, "时序带（示意）：输出脉冲宽度 = 一个调用周期；若下游任务周期更长，可能漏采该脉冲", 10.5, 600, C["blue"]))
    p.append(txt(78, 410, "xStart", 10.5, 700))
    p.append(txt(78, 470, "rtStart.Q", 10.5, 700))
    p.append('<polyline points="160,408 240,408 240,390 520,390 520,408 820,408" fill="none" stroke="#2563eb" stroke-width="2.5"/>')
    p.append('<polyline points="160,468 240,468 240,450 280,450 280,468 520,468 520,450 560,450 560,468 820,468" fill="none" stroke="#15803d" stroke-width="2.5"/>')
    p.append(txt(260, 444, "1 个扫描周期", 10, 600, C["green"], "middle"))
    p.append(txt(540, 444, "1 个扫描周期", 10, 600, C["green"], "middle"))
    p.append('<g><line x1="160" y1="384" x2="160" y2="490" stroke="#b45309" stroke-width="2"/>'
             '<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.06;0.94;1" dur="6s" repeatCount="indefinite"/>'
             '<animateTransform attributeName="transform" type="translate" from="0 0" to="660 0" dur="6s" repeatCount="indefinite"/></g>')
    p.append(txt(78, 562, "首次扫描注意：上电时按钮已按下会产生一次假上升沿；用初始化 xPrev := clk 与工艺层前置条件双重防护（第 11 章 11.3）。", 10.5, 400, C["muted"]))
    save("lad-edge.svg", p, LAD_DIR)


def build_alarm_mode():
    p = header(920, 730, "顶层联锁梯形图：模式互锁、安全前置、报警汇总与输出驱动",
               "对应第 15 章 PRG_Main：L4 调度层只做模式与安全前置、报警汇总与单一输出驱动，设备工艺封装在 L2/L3 功能块内。")
    p += buses(66, 854, 82, 670)
    p += network_header(66, 54, 1, "模式互锁：手动/自动互斥，避免同时激活", 788)
    p.append(line(66, 120, 124, 120, C["bus"], 2.4))
    p += contact(140, 120, "xAutoSel", "旋钮打到自动")
    p.append(line(156, 120, 264, 120, C["bus"], 2.4))
    p += contact(280, 120, "xManualSel", "非手动(常闭)", nc=True)
    p.append(line(296, 120, 746, 120, C["bus"], 2.4))
    p += coil(760, 120, "g_xAutoMode", "自动模式", "S")
    p.append(line(784, 120, 854, 120, C["bus"], 2.4))
    p.append(line(66, 200, 124, 200, C["bus"], 2.4))
    p += contact(140, 200, "xManualSel", "旋钮打到手动")
    p.append(line(156, 200, 264, 200, C["bus"], 2.4))
    p += contact(280, 200, "xAutoSel", "非自动(常闭)", nc=True)
    p.append(line(296, 200, 746, 200, C["bus"], 2.4))
    p += coil(760, 200, "g_xManualMode", "手动模式", "S")
    p.append(line(784, 200, 854, 200, C["bus"], 2.4))

    p += network_header(66, 250, 2, "安全前置：急停与安全继电器反馈均正常才允许使能", 788)
    p.append(line(66, 316, 124, 316, C["bus"], 2.4))
    p += contact(140, 316, "xDI_EStopNC", "急停未按下")
    p.append(line(156, 316, 264, 316, C["bus"], 2.4))
    p += contact(280, 316, "xDI_SafetyRelayOk", "安全继电器反馈")
    p.append(line(296, 316, 746, 316, C["bus"], 2.4))
    p += coil(760, 316, "xSafeToRun", "送往 L2/L3")
    p.append(line(784, 316, 854, 316, C["bus"], 2.4))
    p.append(flow_dash("M66 316 H124 M156 316 H264 M296 316 H746", "3s", C["green"], 2.6))

    p += network_header(66, 370, 3, "报警汇总：按位汇入报警字（HMI 按同一张码表显示）", 788)
    p.append(line(66, 436, 124, 436, C["bus"], 2.4))
    p += contact(140, 436, "fbStationA.xFault", "A 工位故障")
    p.append(line(156, 436, 746, 436, C["bus"], 2.4))
    p += coil(760, 436, "g_wAlarmWord.0", "置位 bit0", "S")
    p.append(line(784, 436, 854, 436, C["bus"], 2.4))
    p.append(line(66, 516, 124, 516, C["bus"], 2.4))
    p += contact(140, 516, "fbStationB.xFault", "B 工位故障")
    p.append(line(156, 516, 746, 516, C["bus"], 2.4))
    p += coil(760, 516, "g_wAlarmWord.1", "置位 bit1", "S")
    p.append(line(784, 516, 854, 516, C["bus"], 2.4))
    p.append(flow_dash("M66 436 H124 M156 436 H746", "3s", C["red"], 2.4, "0.5s"))

    p += network_header(66, 570, 4, "总使能输出（单一写入，安全与报警联动）", 788)
    p.append(line(66, 636, 124, 636, C["bus"], 2.4))
    p += contact(140, 636, "xSafeToRun", "安全前置")
    p.append(line(156, 636, 264, 636, C["bus"], 2.4))
    p += contact(280, 636, "xNoActiveAlarm", "无停机级报警")
    p.append(line(296, 636, 746, 636, C["bus"], 2.4))
    p += coil(760, 636, "xDO_MainContactor", "主接触器")
    p.append(line(784, 636, 854, 636, C["bus"], 2.4))
    p.append(txt(70, 708, "安全边界：急停与安全回路直接切断 STO/动力接触器；本梯形图仅做状态显示与协同停机，不得作为安全功能（第 20 章）。", 10.5, 600, C["red"]))
    save("lad-alarm-mode.svg", p, LAD_DIR)


if __name__ == "__main__":
    build_start_stop()
    build_conveyor()
    build_timer_counter()
    build_edge()
    build_alarm_mode()
