# -*- coding: utf-8 -*-
"""第二批原创概念动画插图：覆盖第 1、4、5、6、7、8、14、17、18、19、21、24 章。"""
from svgkit import *
from gen_anim import dot


def build_learning_path():
    p = header(920, 468, "L1–L4 能力分级与三阶段学习路线动画",
               "能力以可观察行为分级，不是职称；光点沿 L1→L4 阶梯上升，对应第 1 章的岗位、章节与实验环境。")
    levels = [
        (60, 250, "L1 入门", "读懂电气图 / 加点位\n编译下载 / 描述扫描周期", "第 1–9 章 · 助理电气、调试员", C["blue_bg"], C["blue"]),
        (270, 190, "L2 进阶", "独立单机：选型 / ST+LAD\nHMI / 通信 / 调试交付", "第 10–18 章 · PLC、电气工程师", C["green_bg"], C["green"]),
        (480, 130, "L3 精通", "多轴产线架构 / 疑难故障\n安全合规 / 评审他人程序", "第 19–22 章 · 高级工程师、集成", C["amber_bg"], C["amber"]),
        (690, 70, "L4 专家", "制定规范 / 平台化库\n跨品牌迁移 / 技术路线", "第 23–24 章 · 技术专家、架构师", C["red_bg"], C["red"]),
    ]
    for x, y, title, ability, who, bg, st in levels:
        p.append(rect(x, y, 190, 128, bg, st, 2, 6))
        p.append(txt(x + 12, y + 22, title, 14, 700, C["ink"]))
        for j, text in enumerate(ability.splitlines()):
            p.append(txt(x + 12, y + 46 + j * 24, text, 14, 400, C["ink"]))
        for j, text in enumerate(who.split(" · ")):
            p.append(txt(x + 12, y + 94 + j * 24, text, 14, 600, C["muted"]))
    p.append(dot("M155 250 L365 190 L575 130 L785 70", "6s", "0s", C["blue"], 6))
    p.append(rect(30, 394, 860, 62, "#f8fafc", C["border"], 1, 5))
    p.append(txt(44, 418, "三阶段学习路线：① 软件环境 + 启保停仿真 → ② 完整单机（I/O、状态机、HMI、通信、调试） → ③ 安全、诊断、产线集成与平台化", 10.5, 600, C["blue"]))
    p.append(txt(44, 444, "实验环境三档：A 纯软件（仿真/软 PLC） · B 24 V 实验台（I/O、模拟量、HMI） · C 运动与安全实验台（伺服、急停、STO）", 10.5, 400, C["ink"]))
    save("learning-path.svg", p)


def build_inoproshop_project():
    p = header(920, 450, "InoProShop 工程结构与多任务调度动画",
               "设备树与 PLC 逻辑分列；1 ms/10 ms/100 ms 三个任务按优先级周期性触发 PRG，右侧展示编译→下载→登录→运行流程。")
    # 左：设备树
    p.append(rect(30, 58, 250, 360, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(46, 82, "设备树（硬件组态）", 12, 700, C["blue"]))
    tree = [
        (46, 112, "AM600 CPU（固件匹配）"),
        (64, 140, "本地：DI16 / DO16 / AI4"),
        (64, 168, "EtherCAT Master (2 ms)"),
        (82, 196, "GL20 远程 I/O"),
        (82, 224, "IS620N 伺服 #1 / #2"),
        (46, 262, "通信：Modbus / OPC UA"),
        (46, 300, "任务配置：Fast / Main / Comm"),
        (46, 338, "库与版本锁定"),
    ]
    for x, y, s in tree:
        p.append(txt(x, y, "▸ " + s, 10.5, 500, C["ink"]))
    # 中：任务与 POU
    p.append(rect(300, 58, 340, 360, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(316, 82, "任务 / POU（PLC 逻辑）", 12, 700, C["green"]))
    tasks = [
        (316, 108, "FastTask  1 ms   高优先级", "PRG_FastIO：高速计数、边沿", C["amber_bg"], C["amber"]),
        (316, 190, "MainTask  10 ms  中优先级", "PRG_Main：四层调度、状态机", C["green_bg"], C["green"]),
        (316, 272, "CommTask  100 ms 低优先级", "PRG_Comm：Modbus、OPC UA", C["blue_bg"], C["blue"]),
    ]
    for x, y, title, body, bg, st in tasks:
        p.append(rect(x, y, 308, 66, bg, st, 1.8, 5))
        p.append(txt(x + 10, y + 24, title, 11, 700, C["ink"]))
        p.append(txt(x + 10, y + 48, body, 10, 400, C["muted"]))
    p.append(dot("M300 210 H316", "3s", "0s", C["green"], 4))
    p.append(dot("M624 141 H660", "3s", "0.3s", C["amber"], 4))
    p.append(dot("M624 223 H660", "3s", "0.6s", C["green"], 4))
    p.append(dot("M624 305 H660", "3s", "0.9s", C["blue"], 4))
    # 右：下载流程
    p.append(rect(660, 58, 230, 360, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(676, 82, "编译与下载流程", 12, 700, C["blue"]))
    flow = [(676, 112, "① 编译 0 error"), (676, 168, "② 设置 IP / 扫描设备"),
            (676, 224, "③ 登录（核对固件）"), (676, 280, "④ 下载全部 / 冷启动"),
            (676, 336, "⑤ 运行 + 在线监控")]
    for x, y, s in flow:
        p.append(rect(x, y, 196, 38, "#ffffff", "#93c5fd", 1.5, 5))
        p.append(txt(x + 10, y + 24, s, 10.5, 600, C["ink"]))
        if y < 336:
            p += arrow(x + 98, y + 38, x + 98, y + 56, C["blue"], 1.6, 5)
    p.append(dot("M774 130 V168 V224 V280 V336", "4.5s", "0s", C["blue"], 4))
    save("inoproshop-project.svg", p)


def build_language_compare():
    p = header(920, 450, "同一逻辑的三种语言实现：ST / LAD / SFC（三台泵轮换）",
               "IEC 61131-3 Ed4 五种语言中 IL 已移除；按团队能力、可维护性与审查难度选型，面板高亮依次轮播。")
    panels = [
        (30, "ST 结构化文本", "CASE iPump OF\n1: ...\n2: ...\n3: ...\nEND_CASE;", "算法/数组/状态机首选", C["blue_bg"], C["blue"]),
        (325, "LAD 梯形图", "Network 1: 启动互锁\nNetwork 2: 泵1 / 泵2 / 泵3\nNetwork 3: 故障汇总", "联锁直观，电工易审查", C["green_bg"], C["green"]),
        (620, "SFC 顺序功能图", "Step1 泵1 → T1\nStep2 泵2 → T2\nStep3 泵3 → T3", "顺序工艺、步与迁移清晰", C["amber_bg"], C["amber"]),
    ]
    for i, (x, title, body, why, bg, st) in enumerate(panels):
        p.append(rect(x, 66, 270, 270, bg, st, 2, 6))
        p.append(txt(x + 135, 94, title, 13, 700, C["ink"], "middle"))
        for j, ln in enumerate(body.split("\n")):
            p.append(txt(x + 16, 130 + j * 26, ln, 10.5, 500, C["ink"]))
        p.append(txt(x + 135, 308, why, 10.5, 600, C["muted"], "middle"))
        p.append(f'<rect x="{x}" y="66" width="270" height="270" rx="6" fill="none" stroke="{C["green"]}" stroke-width="3.5" opacity="0">'
                 f'<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.02;0.30;0.34;1" '
                 f'dur="9s" begin="{i*3}s" repeatCount="indefinite"/></rect>')
    p.append(rect(30, 358, 860, 72, "#f8fafc", C["border"], 1, 5))
    p.append(txt(46, 382, "[Ed4] 变化：IL 指令表被移除；USTRING/UCHAR、PROPERTY、ASSERT、MUTEX/SEMA 新增，平台支持进度不一须实测。", 10.5, 600, C["blue"]))
    p.append(txt(46, 410, "选型建议：联锁用 LAD、算法与状态机用 ST、顺序工艺用 SFC；同一工程可混编，但每个 POU 只选一种语言表达。", 10.5, 400, C["ink"]))
    save("language-compare.svg", p)


def build_data_types_scope():
    p = header(920, 500, "数据类型、作用域与保持性内存动画",
               "左栏展示基本/复合类型与 Ed4 字符串编码；右栏展示 VAR_TEMP 每次调用重建、RETAIN 与 PERSISTENT 掉电保持的差异。")
    p.append(rect(30, 56, 400, 420, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(46, 82, "IEC 数据类型族", 12.5, 700, C["blue"]))
    rows = [
        ("布尔 / 位串", "BOOL · BYTE · WORD · DWORD · LWORD", C["blue_bg"]),
        ("整数", "SINT/USINT · INT/UINT · DINT/UDINT · LINT", C["green_bg"]),
        ("浮点", "REAL (32 位) · LREAL (64 位)", C["amber_bg"]),
        ("时间 / 日期", "TIME (1 ms) · LTIME (1 ns) · DATE · DT", C["blue_bg"]),
        ("字符串", "STRING · WSTRING · USTRING [Ed4 UTF-8]", C["amber_bg"]),
        ("复合类型", "ARRAY · STRUCT · ENUM · UNION · UDT", C["green_bg"]),
    ]
    for i, (k, v, bg) in enumerate(rows):
        y = 102 + i * 60
        p.append(rect(46, y, 368, 54, bg, C["border"], 1, 4))
        p.append(txt(58, y + 21, k, 10.5, 700, C["ink"]))
        p.append(txt(58, y + 45, v, 10, 400, C["ink"]))
    p.append(rect(450, 56, 440, 420, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(466, 82, "变量作用域与保持性", 12.5, 700, C["green"]))
    scopes = [
        ("VAR_TEMP", "每次调用重新初始化；禁止放 FB 实例", C["red_bg"], C["red"]),
        ("VAR / VAR_INPUT / VAR_OUTPUT", "POU 局部 / 按值传入 / 调用后写回", C["blue_bg"], C["blue"]),
        ("VAR_IN_OUT", "按引用传递，无大结构体拷贝", C["green_bg"], C["green"]),
        ("RETAIN", "暖启动 / 掉电保持，需上电范围校验", C["amber_bg"], C["amber"]),
        ("PERSISTENT", "掉电保持且限制写次数，适合配方/计数", C["green_bg"], C["green"]),
    ]
    for i, (k, v, bg, st) in enumerate(scopes):
        y = 102 + i * 60
        p.append(rect(466, y, 408, 50, bg, st, 1.5, 5))
        p.append(txt(478, y + 19, k, 11, 700, C["ink"]))
        p.append(txt(478, y + 43, v, 10, 400, C["muted"]))
    p.append(dot("M466 126 H478 M466 246 H478 M466 366 H478", "4s", "0s", C["green"], 4))
    p.append(txt(466, 422, "AT %I/%Q/%M 只出现在唯一 IO 映射层；", 10, 600, C["blue"]))
    p.append(txt(466, 448, "业务代码一律符号寻址（第 6 章）。", 10, 600, C["blue"]))
    save("data-types-scope.svg", p)


def build_st_eval_order():
    p = header(920, 450, "ST 求值顺序动画：AND 不短路 vs AND_THEN 短路保护",
               "CODESYS 的 AND 总是求值两侧，索引越界会停机；AND_THEN 或嵌套 IF 在左侧为假时跳过右侧访问。")
    p.append(rect(30, 58, 420, 280, "#fef2f2", "#fca5a5", 1.5, 6))
    p.append(rect(470, 58, 420, 280, "#f0fdf4", "#86efac", 1.5, 6))
    p.append(txt(48, 84, "错误：IF (i >= 1) AND (aData[i] > 0.0)", 11.5, 700, C["red"]))
    p.append(txt(488, 84, "正确：IF (i >= 1) AND_THEN (aData[i] > 0.0)", 11.5, 700, C["green"]))
    p.append(txt(48, 126, "i = 0", 13, 700, C["ink"]))
    p.append(txt(48, 162, "① 左侧 i >= 1 → FALSE", 10.5, 600, C["ink"]))
    p.append(txt(48, 196, "② AND 仍求值右侧 aData[0]", 10.5, 600, C["red"]))
    p.append(txt(48, 230, "③ 数组越界 → 运行时停机！", 11, 700, C["red"]))
    p.append(rect(48, 260, 380, 56, "#ffffff", C["red"], 1.6, 5))
    p.append(txt(64, 282, "同理：用 AND 保护指针、除数、FIND 结果", 10, 600, C["ink"]))
    p.append(txt(64, 306, "都会在 CODESYS 中触发右侧求值。", 10, 400, C["muted"]))
    p.append(dot("M48 162 H300 V196 H300 V230", "3s", "0s", C["red"], 5))
    p.append(txt(488, 126, "i = 0", 13, 700, C["ink"]))
    p.append(txt(488, 162, "① 左侧 i >= 1 → FALSE", 10.5, 600, C["ink"]))
    p.append(txt(488, 196, "② AND_THEN 跳过右侧求值", 10.5, 600, C["green"]))
    p.append(txt(488, 230, "③ 条件安全为假，程序继续运行", 11, 700, C["green"]))
    p.append(rect(488, 260, 380, 56, "#ffffff", C["green"], 1.6, 5))
    p.append(txt(504, 282, "跨平台建议使用嵌套 IF（不依赖 CODESYS 扩展）；", 10, 600, C["ink"]))
    p.append(txt(504, 306, "或先判断边界，再单独访问 aData[i]。", 10, 400, C["muted"]))
    p.append(dot("M488 162 H760", "3s", "0s", C["green"], 5))
    p.append(rect(30, 362, 860, 68, "#f8fafc", C["border"], 1, 5))
    p.append(txt(46, 386, "另外两个易错点：① 整数除法 7 / 2 = 3（先转 REAL）；② REAL 用 = 比较几乎永不成立（用 ABS(a-b) <= EPS）。", 10.5, 600, C["blue"]))
    p.append(txt(46, 412, "函数调用参数赋值顺序是任意的：不要写带副作用的参数表达式；FB 必须每周期无条件调用（第 7 章 7.1、7.3）。", 10.5, 400, C["ink"]))
    save("st-eval-order.svg", p)


def build_fbd_signal_flow():
    p = header(920, 440, "FBD 功能块图信号流动画：AI 原始值 → 工程量 → 滤波 → 报警",
               "FBD 按数据流组织连续运算；纯函数可用 EN/ENO 串联，有状态 FB（TON、PID、低通）不得被 EN 门控。")
    blocks = [
        (40, "AI 原始码", "wAI_Channel0\n0..27648", C["blue_bg"], C["blue"]),
        (220, "F_ScaleAI", "4–20 mA → MPa\n0.0..1.6", "#eef2ff", C["blue"]),
        (400, "FB_LowPass", "一阶低通\nα = 0.0952", C["green_bg"], C["green"]),
        (580, "比较 >= 1.5", "超限判定", C["amber_bg"], C["amber"]),
        (760, "xHiAlm", "高报警输出", C["red_bg"], C["red"]),
    ]
    for x, title, sub, bg, st in blocks:
        p.append(rect(x, 130, 140, 100, bg, st, 2, 6))
        p.append(txt(x + 70, 158, title, 11.5, 700, C["ink"], "middle"))
        for j, ln in enumerate(sub.split("\n")):
            p.append(txt(x + 70, 184 + j * 24, ln, 10, 400, C["muted"], "middle"))
    for i in range(4):
        x = blocks[i][0] + 140
        p += arrow(x, 180, x + 18, 180, C["line"], 2.2, 6)
    p.append(dot("M180 180 H220 M360 180 H400 M540 180 H580 M720 180 H760", "3.6s", "0s", C["blue"], 5))
    p.append(dot("M180 180 H220 M360 180 H400 M540 180 H580 M720 180 H760", "3.6s", "1.8s", C["green"], 5))
    p.append(rect(40, 268, 860, 150, "#f8fafc", C["border"], 1, 5))
    p.append(txt(56, 292, "LAD vs FBD（第 8 章）", 11.5, 700, C["blue"]))
    p.append(txt(56, 316, "LAD：按“条件 → 动作”的横档组织，适合联锁与安全边界，电工可直接对照电气图在线看能流。", 10.5, 400, C["ink"]))
    p.append(txt(56, 340, "FBD：按“输入 → 处理 → 输出”的信号流组织，适合模拟量换算、PID 与过程链，中间值直观可见。", 10.5, 400, C["ink"]))
    p.append(txt(56, 368, "EN/ENO 链不要门控有状态 FB：EN=FALSE 时 TON/PID/低通不执行，内部状态冻结，恢复时产生跳变。", 10.5, 600, C["red"]))
    p.append(txt(56, 396, "复杂状态机、数组循环、字符串与协议解析改用 ST（第 7.4、8.4 节）。", 10.5, 400, C["muted"]))
    save("fbd-signal-flow.svg", p)


def build_ethercat_dc():
    p = header(920, 440, "EtherCAT 菊花链与分布式时钟 DC 同步动画",
               "主站发出一帧报文，各从站在转发过程中按需读写自己的 PDO；DC Sync0 让所有从站在同一时刻锁存/刷新，实现多轴同步。")
    p.append(rect(36, 110, 140, 92, "#dbeafe", C["blue"], 2, 6))
    p.append(txt(106, 146, "EtherCAT 主站", 11.5, 700, C["ink"], "middle"))
    p.append(txt(106, 174, "周期 2 ms / DC", 10, 400, C["muted"], "middle"))
    slaves = [(250, "GL20 耦合器", "远程 I/O"), (450, "IS620N #1", "X 轴伺服"), (650, "IS620N #2", "Y 轴伺服")]
    p.append(line(176, 156, 820, 156, C["bus"], 3))
    for x, name, sub in slaves:
        p.append(line(x, 156, x, 210, C["line"], 2))
        p.append(rect(x - 72, 210, 144, 82, "#f8fafc", "#94a3b8", 1.8, 5))
        p.append(txt(x, 240, name, 11, 700, C["ink"], "middle"))
        p.append(txt(x, 266, sub + " · ESC", 10, 400, C["muted"], "middle"))
    p.append(line(822, 156, 822, 210, C["line"], 2))
    p.append(rect(750, 210, 144, 82, "#f1f5f9", "#cbd5e1", 1.4, 5))
    p.append(txt(822, 240, "终端（闭环）", 10.5, 600, C["muted"], "middle"))
    p.append('<g><rect x="-34" y="-11" width="68" height="22" rx="4" fill="#2563eb"/>'
             '<text x="0" y="4" font-size="9" fill="#ffffff" text-anchor="middle">PDO 帧</text>'
             '<animateMotion path="M214 156 H822" dur="2.4s" repeatCount="indefinite"/></g>')
    for i, (x, _, _) in enumerate(slaves):
        p.append(pulse_circle(x, 156, "2.4s", f"{0.4+i*0.5:.2f}s", C["green"], 4))
        p.append(txt(x, 318, f"Sync0 #{i+1}", 9.5, 600, C["green"], "middle"))
    p.append(rect(36, 344, 858, 78, "#f8fafc", C["border"], 1, 5))
    p.append(txt(52, 368, "需要同时满足：匹配版本的 ESI 文件 · 精简 PDO 映射 · 分布式时钟 DC（微秒级同步） · 合理总线周期与 CPU 负载", 10.5, 600, C["blue"]))
    p.append(txt(52, 396, "诊断顺序：在线拓扑与 AL Status Code → 逐段换线 → ESI/固件版本 → DC 抖动与丢帧计数（第 14、16、21 章）。", 10.5, 400, C["ink"]))
    save("ethercat-dc.svg", p)


def build_platform_h5u_am():
    p = header(920, 440, "平台对照与迁移动画：H5U + AutoShop ↔ AM/AC + InoProShop",
               "工艺流程、状态机与报警码可直接复用；结构化类型与 OOP 需摊平或降级，运动与总线组态通常重做。")
    p.append(rect(30, 66, 360, 280, "#eef2ff", C["blue"], 2, 6))
    p.append(txt(210, 96, "汇川 AM/AC + InoProShop", 13, 700, C["ink"], "middle"))
    for i, s in enumerate(["CODESYS V3 内核 · IEC 61131-3 Ed4", "PRG/FB/FC + 结构体/枚举/接口",
                           "EtherCAT 轴 + PLCopen MC_* 库", "OPC UA / 复杂库 / 平台化复用",
                           "适合多工位、多产品线、产线集成"]):
        p.append(txt(50, 136 + i * 38, "• " + s, 10.5, 400, C["ink"]))
    p.append(rect(530, 66, 360, 280, C["green_bg"], C["green"], 2, 6))
    p.append(txt(710, 96, "汇川 H5U + AutoShop", 13, 700, C["ink"], "middle"))
    for i, s in enumerate(["小型单机 · 成本敏感 · 电工上手快", "软元件 X/Y/M/D + LAD 为主",
                           "本地脉冲轴 + EtherCAT 轴混用", "指令体系与 InoProShop 不同",
                           "适合包装机、贴标机、简单搬运"]):
        p.append(txt(550, 136 + i * 38, "• " + s, 10.5, 400, C["ink"]))
    p.append(txt(460, 176, "可复用", 10, 700, C["green"], "middle"))
    p.append(txt(460, 260, "需重写", 10, 700, C["red"], "middle"))
    p += arrow(390, 170, 530, 170, C["green"], 2, 7)
    p += arrow(530, 256, 390, 256, C["red"], 2, 7)
    p.append(dot("M390 170 H530", "2.4s", "0s", C["green"], 5))
    p.append(dot("M530 256 H390", "2.4s", "0.6s", C["red"], 5))
    p.append(rect(30, 366, 860, 58, "#f8fafc", C["border"], 1, 5))
    p.append(txt(46, 390, "迁移顺序：需求/I/O 对齐 → 概念映射表 → 纯算法与状态机 → 重做硬件/运动/通信组态 → 等价输入序列与 Trace 验证。", 10.5, 600, C["blue"]))
    p.append(txt(46, 414, "先迁逻辑骨架，最后迁运动与通信；平台变更须重新评估安全回路与 PL（第 17、19、20、24 章）。", 10.5, 400, C["ink"]))
    save("platform-h5u-am.svg", p)


def build_hmi_closed_loop():
    p = header(920, 440, "HMI 报警与配方处理动画（InoTouchPad / IT7000）",
               "PLC 报警字驱动 HMI 文本与历史，操作员确认后按安全条件复位；配方仅在 Idle 下载并经 PLC 范围校验。")
    p.append(rect(30, 66, 220, 240, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(46, 90, "PLC（L3/L4）", 12, 700, C["blue"]))
    for i, s in enumerate(["报警字 g_wAlarmWord", "配方 stRecipe / 版本", "状态与产量 / 计数",
                           "命令位（非物理输出）", "范围与合法性校验"]):
        p.append(txt(46, 126 + i * 34, "• " + s, 10.5, 400, C["ink"]))
    p.append(rect(340, 66, 240, 240, "#eef2ff", C["blue"], 2, 6))
    p.append(txt(460, 92, "HMI 画面与对象", 12, 700, C["ink"], "middle"))
    for i, s in enumerate(["主画面：状态 / 报警条 / 启停", "手动画面：单步 + 权限",
                           "配方报警：选择 / 下载 / 历史", "变量 Tag：名称/方向/周期/权限",
                           "审计追踪：谁、何时、改了什么"]):
        p.append(txt(356, 128 + i * 34, "• " + s, 10.5, 400, C["ink"]))
    p.append(rect(670, 66, 220, 240, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(686, 90, "操作员 / 数据", 12, 700, C["green"]))
    for i, s in enumerate(["报警确认与处理建议", "配方切换与批次记录",
                           "趋势 / 报表 / 追溯码", "权限：操作员/技术员/管理员",
                           "急停与门仍由硬件安全回路"]):
        p.append(txt(686, 126 + i * 34, "• " + s, 10.5, 400, C["ink"]))
    p += arrow(250, 160, 340, 160, C["blue"], 2.2)
    p += arrow(580, 160, 670, 160, C["green"], 2.2)
    p += arrow(670, 236, 580, 236, C["amber"], 2.2)
    p += arrow(340, 236, 250, 236, C["amber"], 2.2)
    p.append(dot("M250 160 H340 M580 160 H670", "3.2s", "0s", C["blue"], 5))
    p.append(dot("M670 236 H580 M340 236 H250", "3.2s", "1.4s", C["amber"], 5))
    p.append(rect(30, 330, 860, 94, "#f8fafc", C["border"], 1, 5))
    p.append(txt(46, 354, "报警处理：PLC 产生报警码 → HMI 显示“现象 + 怎么办” → 操作员确认 → 安全条件满足后复位（不自动重启）→ 历史留痕。", 10.5, 600, C["red"]))
    p.append(txt(46, 380, "配方时机：只在 Idle 且循环结束后下载；PLC 校验范围并回读确认；掉电恢复保留配方与报警历史。", 10.5, 400, C["ink"]))
    p.append(txt(46, 406, "变量采集周期：状态/报警 100–200 ms，数值 200–500 ms；不要把几百个 Tag 全设成 10 ms 轮询（第 18 章）。", 10.5, 400, C["muted"]))
    save("hmi-closed-loop.svg", p)


def build_tia_mapping():
    p = header(920, 450, "概念映射动画：InoProShop / CODESYS ↔ TIA Portal / SCL",
               "左侧概念与右侧概念一一对应；语法可迁移，但任务时序、DB 保持性与运动/总线组态需重新设计。")
    left = ["Task（周期/优先级）", "PRG / FC / FB", "VAR_GLOBAL (GVL)", "STRUCT / ENUM",
            "RETAIN / PERSISTENT", "轴对象 + MC_* 库", "EtherCAT (ESI/PDO/DC)", "InoTouchPad / IT7000"]
    right = ["OB1 + 循环中断 OB", "PRG / FC / FB + 背景 DB", "全局 DB + PLC 变量表", "UDT / 常量集",
             "DB 变量 Retain 属性", "工艺对象 TO + MC_*", "PROFINET (GSD/IRT)", "WinCC (Unified/Basic)"]
    p.append(rect(30, 58, 320, 330, "#dbeafe", "#93c5fd", 1.6, 6))
    p.append(rect(570, 58, 320, 330, "#fef3c7", "#fcd34d", 1.6, 6))
    p.append(txt(190, 84, "汇川 InoProShop（CODESYS V3）", 12, 700, C["ink"], "middle"))
    p.append(txt(730, 84, "西门子 TIA Portal V21", 12, 700, C["ink"], "middle"))
    for i, (a, b) in enumerate(zip(left, right)):
        y = 108 + i * 34
        p.append(rect(44, y - 16, 292, 26, "#ffffff", C["border"], 0.8, 3))
        p.append(txt(54, y + 2, a, 10, 500, C["ink"]))
        p.append(rect(584, y - 16, 292, 26, "#ffffff", C["border"], 0.8, 3))
        p.append(txt(594, y + 2, b, 10, 500, C["ink"]))
        p += arrow(336, y - 3, 570, y - 3, "#94a3b8", 1.2, 4)
    p.append(dot("M336 105 H570 M336 211 H570 M336 317 H570", "4.5s", "0s", C["blue"], 4.5))
    p.append(rect(30, 404, 860, 32, "#f8fafc", C["border"], 1, 4))
    p.append(txt(46, 425, "迁移边界：工艺流程/算法可复用；LAD 需核对时基；任务/OB、运动 TO、PROFINET 与 HMI 通常重做（第 19 章）。", 10, 600, C["blue"]))
    save("tia-mapping.svg", p)


def build_fault_tree():
    p = header(920, 450, "故障诊断五层信息与通信故障树动画",
               "按 LED → 诊断缓冲 → 程序诊断 → Trace → 上位机日志顺序取证，再按物理层/配置层/设备层/程序层逐层排除。")
    layers = [(30, "L1 硬件 LED", "供电 / 总线 / 模块在网"), (210, "L2 诊断缓冲", "时间戳 + 事件码"),
              (390, "L3 程序诊断", "报警字 / 错误计数\n状态快照"), (570, "L4 Trace", "时序 / 抖动 / 间歇现象"),
              (750, "L5 上位机日志", "HMI / SCADA 历史")]
    for x, title, sub in layers:
        p.append(rect(x, 70, 160, 86, "#f8fafc", C["border"], 1.5, 5))
        p.append(txt(x + 80, 98, title, 11, 700, C["ink"], "middle"))
        for j, text in enumerate(sub.splitlines()):
            p.append(txt(x + 80, 122 + j * 24, text, 14, 400, C["muted"], "middle"))
        p.append(f'<rect x="{x}" y="70" width="160" height="86" rx="5" fill="none" stroke="{C["green"]}" stroke-width="3" opacity="0">'
                 f'<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.02;0.16;0.20;1" '
                 f'dur="10s" begin="{layers.index((x,title,sub))*2:.1f}s" repeatCount="indefinite"/></rect>')
    for i in range(4):
        p += arrow(layers[i][0] + 160, 113, layers[i + 1][0], 113, "#94a3b8", 1.8, 6)
    p.append(rect(30, 190, 880, 240, "#f8fafc", C["border"], 1.2, 6))
    p.append(txt(46, 214, "通信故障树（由外到内、先物理后程序）", 11.5, 700, C["blue"]))
    branches = [
        (46, "物理层", "供电 · A/B 极性 · 终端电阻 · 屏蔽接地 · 线缆干扰", C["red_bg"], C["red"]),
        (46, "配置层", "站号/波特率/校验 · ESI/GSD 版本 · PDO/DC · 周期预算", C["amber_bg"], C["amber"]),
        (470, "设备层", "从站报警 · 未就绪 · 看门狗 · 地址冲突", C["blue_bg"], C["blue"]),
        (470, "程序层", "超时/重试 · 多任务争用 · 断线未联动安全态", C["green_bg"], C["green"]),
    ]
    for i, (x, name, desc, bg, st) in enumerate(branches):
        y = 236 + (i % 2) * 92
        p.append(rect(x, y, 404, 76, bg, st, 1.5, 5))
        p.append(txt(x + 12, y + 24, name, 11, 700, C["ink"]))
        p.append(txt(x + 12, y + 48, desc, 9.8, 400, C["ink"]))
    p.append(txt(46, 418, "处理原则：先读诊断缓冲再换件；通信故障必须联动工艺安全态，保持上次有效值并置 xComFault，不得清 0（第 14、21 章）。", 10.5, 600, C["red"]))
    save("fault-tree.svg", p)


def build_library_layers():
    p = header(920, 450, "平台化库分层与配置驱动动画（L0–L4）",
               "基础库最稳定、项目应用层变化最快；配置只表达数据差异，工艺与逻辑差异拆成独立模板或派生库。")
    layers = [
        (60, 330, 620, "L4 项目应用层", "PRG_Main · I/O 映射 · HMI/上位机接口（每项目生成）", C["red_bg"], C["red"]),
        (85, 280, 595, "L3 工艺/产品模板", "PRG_AssemblyTemplate · 模式与配方结构", C["amber_bg"], C["amber"]),
        (110, 230, 570, "L2 单元库", "FB_Station · FB_WashStation · FB_Transfer", C["green_bg"], C["green"]),
        (135, 180, 545, "L1 设备/驱动库", "FB_Clamp · FB_Motor · FB_AxisController（面向接口）", C["blue_bg"], C["blue"]),
        (160, 130, 520, "L0 基础库", "F_ScaleAI · F_Alpha · FB_BounceFilter · FB_LowPass", "#eef2ff", "#6366f1"),
    ]
    for x, y, w, title, sub, bg, st in layers:
        p.append(rect(x, y, w, 48, bg, st, 1.8, 5))
        p.append(txt(x + 12, y + 18, title, 11, 700, C["ink"]))
        p.append(txt(x + 12, y + 42, sub, 9.5, 400, C["muted"]))
        p.append(f'<rect x="{x}" y="{y}" width="{w}" height="48" rx="5" fill="none" stroke="{C["green"]}" stroke-width="3" opacity="0">'
                 f'<animate attributeName="opacity" values="0;1;1;0;0" keyTimes="0;0.02;0.12;0.16;1" '
                 f'dur="8s" begin="{5 - layers.index((x,y,w,title,sub,bg,st)):.0f}s" repeatCount="indefinite"/></rect>')
    p.append(rect(700, 130, 180, 248, "#f8fafc", C["border"], 1.5, 5))
    p.append(txt(790, 156, "配置驱动", 12, 700, C["green"], "middle"))
    for i, s in enumerate(["udiStationCount\n= 2 / 3 / 4", "xHasStationB", "ST_Recipe\n参数与版本", "配方下载只在 Idle", "库版本锁定"]):
        p.append(txt(790, 196 + i * 38, s.replace("\n", " "), 9.8, 500, C["ink"], "middle"))
    p.append(dot("M680 250 H700", "4s", "0s", C["green"], 5))
    p.append(txt(60, 404, "库的演进顺序：单工程 → 项目模板 → 共享库+配置 → 产线协同 → 平台与生态；配合 ADR、评审清单与 CI 静态检查（第 23、24 章）。", 10.5, 600, C["blue"]))
    p.append(txt(60, 428, "用大量 IF 区分客户 A/B 会使分支数量快速膨胀；配置只表达数据差异，安全与工艺边界不可配置绕过。", 10.5, 400, C["red"]))
    save("library-layers.svg", p)


if __name__ == "__main__":
    build_learning_path()
    build_inoproshop_project()
    build_language_compare()
    build_data_types_scope()
    build_st_eval_order()
    build_fbd_signal_flow()
    build_ethercat_dc()
    build_platform_h5u_am()
    build_hmi_closed_loop()
    build_tia_mapping()
    build_fault_tree()
    build_library_layers()
