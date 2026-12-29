"""生成 P01–P20 工艺与排故动画及图集索引；只需 Python 标准库。"""
from collections import namedtuple
from pathlib import Path

from svgkit import ATLAS_MIN_FONT, ATLAS_WIDTH, C, ROOT, arrow, flow_dash, header, line, rect, save, txt

HEIGHT = 448


def motion(attribute, values, seconds=6, mode="linear"):
    return (f'<animate attributeName="{attribute}" values="{";".join(map(str, values))}" '
            f'dur="{seconds}s" calcMode="{mode}" repeatCount="indefinite"/>')


class Diagram:
    def __init__(self, number, title, lead):
        self.parts = header(ATLAS_WIDTH, HEIGHT, f"{number}　{title}", lead)
        self.text(32, 40, f"{number}　{title}", size=26, weight=700)
        self.text(32, 69, lead, color="muted")
        self.line(32, 86, 888, 86, color="border", sw=1)

    def text(self, x, y, label, color="ink", anchor="start", size=18, weight=500):
        self.parts.append(txt(x, y, label, size, weight, C[color], anchor))

    def line(self, x1, y1, x2, y2, color="line", sw=2, dash=""):
        self.parts.append(line(x1, y1, x2, y2, C[color], sw, f'stroke-dasharray="{dash}"' if dash else ""))

    def path(self, data, color="line", sw=2, fill="none", dash=""):
        self.parts.append(f'<path d="{data}" fill="{C.get(fill, fill)}" stroke="{C[color]}" '
                          f'stroke-width="{sw}" stroke-linejoin="round" stroke-dasharray="{dash or "none"}"/>')

    def box(self, x, y, w, h, fill="panel", edge="line", rx=5):
        self.parts.append(rect(x, y, w, h, C[fill], C[edge], 2, rx))

    def circle(self, x, y, r, fill="panel", edge="line", animated=""):
        self.parts.append(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{C[fill]}" '
                          f'stroke="{C[edge]}" stroke-width="2">{animated}</circle>')

    def vector(self, x1, y1, x2, y2, color="blue"):
        self.parts.extend(arrow(x1, y1, x2, y2, C[color], 2, 9))

    def device(self, x, y, w, h, label, color="blue"):
        self.box(x, y, w, h, color + "_bg", color)
        self.text(x + w / 2, y + h / 2 + 6, label, anchor="middle", weight=650)

    def move(self, parts, displacements, seconds=6, mode="linear"):
        steps = ";".join(f"{x} {y}" for x, y in displacements)
        self.parts.append('<g>' + ''.join(parts) +
                          f'<animateTransform attributeName="transform" type="translate" values="{steps}" '
                          f'calcMode="{mode}" dur="{seconds}s" repeatCount="indefinite"/></g>')

    def pipe(self, data, color="blue", running=True):
        self.path(data, color, 7)
        if running:
            self.parts.append(flow_dash(data, "3s", C["panel"], 2.5))

    def belt(self, x, y, w):
        self.box(x, y, w, 33, "panel", "line", 15)
        for dx in (17, w / 2, w - 17):
            self.circle(x + dx, y + 16.5, 9)
        self.line(x + 20, y + 33, x + 20, y + 62)
        self.line(x + w - 20, y + 33, x + w - 20, y + 62)

    def beam(self, x, y, y2, failed=False):
        color = "red" if failed else "amber"
        self.box(x - 13, y - 12, 26, 12, color + "_bg", color, 2)
        self.line(x, y, x, y2, color, 2, "5 4")

    def carton(self, x, y, dx, color="blue"):
        parts = [rect(x, y, 50, 42, C[color + "_bg"], C[color], 2, 4),
                 line(x + 25, y, x + 25, y + 17, C[color], 2)]
        self.move(parts, [(d, 0) for d in dx])

    def tank(self, x, y, w, h, levels):
        self.box(x, y, w, h, "panel", "line", 10)
        heights = [int(h * n) for n in levels]
        tops = [y + h - 3 - n for n in heights]
        self.parts.append(f'<rect x="{x + 3}" y="{tops[0]}" width="{w - 6}" height="{heights[0]}" '
                          f'fill="{C["blue_bg"]}">{motion("y", tops)}{motion("height", heights)}</rect>')

    def timeline(self, x, y, width, labels, traces):
        """显示完整状态波形，移动游标只帮助对齐各行。"""
        size = width / len(labels)
        for i, label in enumerate(labels):
            self.text(x + (i + .5) * size, y, label, "muted", "middle", 17)
            self.line(x + i * size, y + 9, x + i * size, y + 15 + 54 * len(traces), "border", 1, "3 4")
        for row, (label, bits, color) in enumerate(traces):
            bottom = y + 52 + row * 54
            self.text(x - 14, bottom - 3, label, color, "end")
            self.path(f'M{x} {bottom - 20 * int(bits[0])}' + ''.join(f' V{bottom - 20 * int(bit)} h{size}' for bit in bits), color, 3)
        self.parts.append(f'<line x1="{x}" y1="{y + 8}" x2="{x}" y2="{y + 15 + 54 * len(traces)}" '
                          f'stroke="{C["muted"]}" stroke-width="1">'
                          f'{motion("x1", [x, x + width])}{motion("x2", [x, x + width])}</line>')

    def footer(self, evidence, boundary):
        self.line(32, 378, 888, 378, "border", 1)
        self.text(32, 408, evidence, "blue", weight=650)
        self.text(32, 433, boundary, "muted", size=17)


def singulate(d):
    d.belt(78, 247, 738)
    d.beam(260, 165, 241)
    d.beam(645, 165, 241)
    d.text(260, 142, "入口光电", anchor="middle")
    d.text(645, 142, "出口光电", anchor="middle")
    d.carton(151, 205, [0, 103, 285, 494, 600])
    d.carton(82, 205, [0, 0, 0, 80, 175], "green")
    d.box(342, 171, 21, 68, "amber_bg", "amber")
    d.text(354, 329, "挡停位：下一件等待出口释放", "muted", "middle")
    d.vector(468, 184, 546, 184)


def clamp(d):
    d.box(170, 185, 250, 66, "blue_bg", "blue")
    d.text(296, 167, "夹紧气缸", anchor="middle")
    d.box(582, 173, 168, 103, "panel", "border")
    d.text(666, 159, "工件与夹具", anchor="middle")
    d.move([rect(345, 192, 15, 52, C["blue"], C["blue"]),
            rect(359, 211, 125, 13, C["panel"], C["blue"])], [(0, 0), (82, 0), (82, 0), (0, 0)])
    d.line(536, 187, 536, 253, "red", 2, "4 4")
    d.text(491, 307, "阻挡处", "red", "middle")
    d.text(575, 339, "到位检测点", "green", "middle")
    d.line(574, 233, 574, 314, "green", 2, "5 4")
    d.circle(574, 234, 7, "green_bg", "green")


def indexer(d):
    cx, cy = 438, 226
    d.circle(cx, cy, 111, "panel", "blue")
    d.circle(cx, cy, 16, "blue_bg", "blue")
    for x, y, text, tx, ty in ((438, 147, "进料", 438, 109), (518, 226, "装配", 677, 232),
                              (438, 305, "检测", 438, 361), (358, 226, "出料", 197, 232)):
        d.circle(x, y, 19, "panel", "border")
        d.text(tx, ty, text, "ink", "middle")
    d.parts.append(f'<circle cx="438" cy="147" r="12" fill="{C["green"]}">'
                   f'<animateTransform attributeName="transform" type="rotate" '
                   f'values="0 {cx} {cy};0 {cx} {cy};90 {cx} {cy};90 {cx} {cy};180 {cx} {cy};'
                   f'180 {cx} {cy};270 {cx} {cy};270 {cx} {cy};360 {cx} {cy}" dur="8s" '
                   'repeatCount="indefinite"/></circle>')
    d.text(78, 318, "分度到位后才启动工位", "muted")


def weigh(d):
    d.path("M138 121 H306 L265 184 H176 Z", "blue", 2, "blue_bg")
    d.box(211, 184, 25, 22, "blue_bg", "blue")
    d.parts.append(flow_dash("M223 207 V253", "1s", C["amber"], 4))
    d.path("M160 238 V286 H284 V238", "line", 3)
    d.box(142, 291, 161, 15, "panel", "line")
    d.device(159, 315, 128, 35, "称重传感器", "green")
    d.text(223, 110, "加料斗", anchor="middle")
    d.text(690, 131, "重量随时间变化", anchor="middle")
    d.line(456, 306, 837, 306)
    d.line(457, 154, 457, 306)
    d.line(457, 197, 834, 197, "border", 1, "5 5")
    d.path("M457 306 L560 237 L650 190 L704 177 L750 185 H831", "green", 3)
    d.text(820, 173, "稳定读数", "green", "end")
    d.text(654, 259, "关阀后仍有在途物料", "amber", "middle")
    d.circle(457, 306, 5, "green", "green", '<animateMotion path="M0 0 L103 -69 L193 -116 L247 -129 L293 -121 H374" dur="6s" repeatCount="indefinite"/>')


def wash(d):
    d.tank(100, 169, 146, 104, [.32, .34, .34, .32])
    d.tank(655, 144, 155, 151, [.25, .3, .32, .25])
    d.text(173, 149, "清洗液槽", anchor="middle")
    d.text(733, 126, "待清洗设备", anchor="middle")
    d.pipe("M246 242 H344 V175 H655")
    d.pipe("M733 295 V325 H170 V273", "green")
    d.circle(344, 242, 21, "blue_bg", "blue")
    d.path("M334 250 L350 232 V250 Z", "blue", 1, "blue")
    d.text(502, 158, "供液：流量反馈", "blue", "middle")
    d.text(500, 354, "回液：电导率与温度", "green", "middle")
    d.vector(449, 175, 492, 175, "blue")
    d.vector(493, 325, 450, 325, "green")


def pumps(d):
    d.tank(101, 120, 171, 198, [.42, .62, .8, .54, .42])
    d.line(110, 172, 265, 172, "amber", 2, "6 4")
    d.line(110, 270, 265, 270, "green", 2, "6 4")
    d.text(284, 176, "启动液位", "amber")
    d.text(284, 275, "停止液位", "green")
    d.pipe("M272 305 H434 V155 H770 V224 H845", "blue", False)
    d.pipe("M434 245 H770", "line", False)
    for y, label, bits in ((155, "泵 A", (.25, 1, .25, .25)), (245, "泵 B", (.25, .25, .25, 1))):
        d.circle(607, y, 25, "panel", "blue")
        d.circle(607, y, 16, "green", "green", motion("opacity", bits, 8, "discrete"))
        d.text(607, y + 49, label, anchor="middle")
    d.vector(803, 224, 847, 224)


def mixing(d):
    d.pipe("M84 144 H329 V206 H468", "red")
    d.pipe("M84 265 H329 V206", "blue")
    d.circle(342, 206, 22, "panel", "line")
    d.path("M330 195 L352 217 M330 217 L352 195", "line", 2)
    d.text(83, 126, "热源", "red")
    d.text(83, 301, "冷源", "blue")
    d.text(334, 242, "混合阀", anchor="middle")
    d.device(475, 177, 136, 60, "温度探头", "green")
    d.pipe("M611 206 H835", "green")
    d.path("M544 239 V314 H344 V236", "muted", 2, dash="6 5")
    d.vector(379, 314, 345, 314, "muted")
    d.text(635, 325, "反馈回路：阀位改变后温度滞后", "green", "middle")


def seal(d):
    d.belt(115, 268, 687)
    d.box(376, 229, 169, 38, "amber_bg", "amber")
    d.text(459, 255, "薄膜搭接处", anchor="middle")
    d.box(430, 117, 64, 58, "blue_bg", "blue")
    d.move([rect(453, 174, 17, 26, C["panel"], C["blue"]),
            rect(387, 196, 151, 20, C["red_bg"], C["red"], 2)],
           [(0, 0), (0, 14), (0, 14), (0, 14), (0, 0)])
    d.text(555, 187, "上封刀", "red")
    d.text(196, 160, "薄膜定位", "blue")
    d.vector(204, 181, 293, 181)
    d.text(657, 345, "再送出", "green")
    d.text(387, 345, "合刀保压", "red")


def lift(d):
    d.belt(132, 290, 293)
    d.box(424, 116, 158, 207, "panel", "line")
    for x in (450, 555):
        d.line(x, 131, x, 307, "border", 3)
    d.beam(582, 138, 166)
    d.text(610, 147, "上限位", "amber")
    d.beam(582, 254, 281)
    d.text(610, 279, "下限位", "amber")
    d.move([rect(442, 274, 122, 19, C["blue_bg"], C["blue"], 2),
            rect(459, 239, 60, 35, C["green_bg"], C["green"], 2)],
           [(0, 0), (0, -75), (0, -75), (0, -75), (0, 0)])
    d.line(610, 205, 767, 205, "red", 2, "5 4")
    d.text(645, 190, "中途停滞", "red")
    d.text(220, 264, "进料输送机", anchor="middle")


def reject(d):
    d.belt(87, 215, 737)
    d.beam(243, 145, 213)
    d.text(243, 122, "检测点", "amber", "middle")
    d.box(511, 132, 57, 48, "blue_bg", "blue")
    d.text(590, 164, "剔除气缸")
    d.box(507, 286, 115, 67, "red_bg", "red")
    d.text(565, 332, "废品道", "red", "middle")
    d.move([rect(134, 175, 53, 39, C["red_bg"], C["red"], 2)],
           [(0, 0), (96, 0), (402, 0), (403, 100), (403, 100)])
    d.beam(628, 290, 345, True)
    d.text(651, 320, "落料确认", "red")
    d.vector(692, 188, 802, 188, "green")


def barcode(d):
    d.belt(87, 246, 740)
    d.device(176, 126, 129, 44, "读码器", "blue")
    d.beam(239, 181, 237)
    d.carton(95, 202, [0, 121, 285, 435, 622])
    d.carton(182, 202, [0, 121, 285, 435, 579], "green")
    d.vector(346, 153, 459, 153)
    d.device(474, 121, 260, 58, "结果：工件号 + 读码状态", "green")
    d.text(260, 335, "异常：下一件不得沿用上一件缓存的条码", "red")


def vacuum(d):
    d.belt(89, 283, 350)
    d.box(123, 251, 84, 31, "amber_bg", "amber")
    d.line(117, 144, 578, 144, "line", 8)
    d.move([rect(148, 144, 35, 48, C["blue_bg"], C["blue"], 2),
            line(165, 191, 165, 219, C["blue"], 4), rect(139, 219, 52, 13, C["green_bg"], C["green"], 2)],
           [(0, 0), (0, 18), (0, 0), (0, 0), (0, 0)])
    d.text(119, 122, "真空搬运轴")
    d.line(512, 305, 814, 305)
    d.line(512, 181, 512, 305)
    d.line(512, 224, 814, 224, "green", 2, "6 5")
    d.path("M513 286 H547 L629 250 H814", "red", 3)
    d.text(814, 212, "许可阈值", "green", "end")
    d.text(813, 278, "漏气：未达阈值", "red", "end")


def pressing(d):
    d.box(88, 117, 220, 24)
    d.line(108, 141, 108, 305, "line", 6)
    d.line(289, 141, 289, 305, "line", 6)
    d.box(141, 285, 112, 20, "blue_bg", "blue")
    d.box(170, 253, 54, 31, "amber_bg", "amber")
    d.move([rect(177, 145, 42, 64, C["panel"], C["blue"], 2)],
           [(0, 0), (0, 43), (0, 43), (0, 0)])
    d.text(198, 344, "压头与工件", anchor="middle")
    d.line(476, 310, 835, 310)
    d.line(476, 310, 476, 133)
    d.path("M508 294 L580 277 L671 250 L790 181 L790 215 L671 272 L580 296 Z", "green", 1, "green_bg")
    d.path("M508 294 L549 275 L580 246 L609 186 L642 154", "red", 3)
    d.text(648, 140, "卡滞：力提前上升", "red")
    d.text(815, 250, "合格窗", "green", "end")
    d.text(811, 345, "位移 →", "muted", "end")
    d.text(455, 140, "力", "muted", "end")


def pallet(d):
    d.box(382, 120, 460, 223, "panel", "border")
    d.box(561, 236, 252, 77, "amber_bg", "amber")
    for x in (617, 686, 755):
        d.line(x, 237, x, 312, "amber", 1)
    d.text(686, 334, "托盘目标格", "amber", "middle")
    d.line(401, 170, 808, 170, "line", 6)
    d.move([rect(430, 159, 36, 28, C["blue_bg"], C["blue"], 2),
            line(448, 185, 448, 221, C["blue"], 4), rect(428, 216, 40, 26, C["green_bg"], C["green"], 2)],
           [(0, 0), (0, 25), (112, 0), (212, 0), (212, 24), (0, 0)])
    d.beam(372, 134, 329, True)
    d.text(77, 207, "安全区域边界", "red")
    d.text(77, 240, "工艺许可另行校验", "muted")


def jam(d):
    for x, label in ((66, "上游供料"), (342, "积放段"), (619, "出口")):
        d.belt(x, 251, 230)
        d.text(x + 115, 163, label, anchor="middle")
    d.beam(748, 182, 249, True)
    d.carton(709, 209, [0, 0, 0, 0, 0], "red")
    d.carton(377, 209, [0, 90, 90, 90, 90], "amber")
    d.carton(85, 209, [0, 94, 94, 94, 94])
    d.parts.append(flow_dash("M747 335 H147", "4s", C["red"], 3))
    d.vector(198, 335, 147, 335, "red")
    d.text(472, 362, "停止供料信号向上游传播", "red", "middle")


def merge(d):
    d.belt(106, 173, 292)
    d.belt(106, 315, 292)
    d.belt(519, 247, 310)
    d.path("M398 173 L519 247 M398 315 L519 247", "border", 3)
    d.text(76, 160, "A", "blue")
    d.text(76, 303, "B", "green")
    d.text(658, 193, "共用出口：一个占用令牌", anchor="middle")
    for y, seq, color in ((130, [(0, 0), (240, 0), (396, 74), (561, 74), (668, 74)], "blue"),
                          (272, [(0, 0), (172, 0), (172, 0), (393, -68), (561, -68)], "green")):
        d.move([rect(121, y, 48, 42, C[color + "_bg"], C[color], 2)], seq)
    d.beam(540, 207, 247)


def vision(d):
    d.belt(105, 246, 310)
    d.carton(115, 204, [0, 40, 105, 175, 238])
    d.box(220, 128, 76, 47, "blue_bg", "blue")
    d.path("M239 176 L216 228 M278 176 L305 228", "blue", 2, dash="4 5")
    d.text(258, 113, "视觉相机", anchor="middle")
    d.timeline(544, 149, 326, ("0", "10", "20", "30 ms"),
               (("到位", "0110", "green"), ("触发", "0100", "blue"), ("结果有效", "0000", "red")))


def dancer(d):
    for x in (164, 754):
        d.circle(x, 207, 48, "panel", "border")
        d.circle(x, 207, 13, "blue_bg", "blue")
    d.line(459, 140, 459, 313, "border", 2, "4 5")
    d.parts.append(f'<path d="M164 159 H303 L459 300 L614 159 H754" fill="none" '
                   f'stroke="{C["blue"]}" stroke-width="3">'
                   f'{motion("d", ["M164 159 H303 L459 300 L614 159 H754", "M164 159 H303 L459 260 L614 159 H754", "M164 159 H303 L459 300 L614 159 H754"])}</path>')
    d.circle(459, 271, 25, "blue_bg", "blue", motion("cy", [271, 231, 271]))
    d.text(164, 303, "放卷", "blue", "middle")
    d.text(754, 303, "收卷", "blue", "middle")
    d.text(459, 349, "摆辊：吸收短时供收速差", "green", "middle")


def stop(d):
    d.timeline(200, 126, 660, ("运行", "需求", "转矩关闭", "余动", "静止"),
               (("停车需求", "01111", "amber"), ("可产生转矩", "11000", "blue"), ("运动存在", "11110", "red")))
    d.text(525, 344, "独立量测运动消失时间，不由 STO 状态推算。", "red", "middle")


def recover(d):
    d.belt(83, 244, 748)
    for x, label in ((234, "扫描位"), (475, "工位"), (713, "出口")):
        d.beam(x, 161, 243)
        d.text(x, 136, label, anchor="middle")
    d.carton(448, 201, [0, 0, 0, 0, 0], "amber")
    d.carton(681, 201, [0, 0, 0, 0, 0], "amber")
    d.parts.append(flow_dash("M125 312 H803", "6s", C["green"], 3))
    d.text(456, 352, "核对在制品位置；输送带保持静止", "green", "middle")


Figure = namedtuple("Figure", "title lead draw evidence boundary")
SECTIONS = (
    ("输送与单机动作", (
        Figure("输送带的逐件放行", "对照入口、出口光电与挡停位置。", singulate, "出口上一件清空，才放行下一件。", "读图：光电输出用于工艺控制，不代替人员防护。"),
        Figure("夹紧输出已通，到位却不来", "活塞杆遇阻后停在检测点之前。", clamp, "把夹紧命令、到位输入和超时时间放在同一 Trace。", "停机、隔离并释放储能后检查机械卡阻，不短接到位信号。"),
        Figure("分度盘先定位再作业", "同一工件按进料、装配、检测、出料四站流转。", indexer, "静止定位确认是工位动作的前提；到位丢失时禁止新动作。", "盘面标识只表示流转顺序，不给出机械安全距离或速度。"),
        Figure("称重关阀后的落差", "观察关阀之后，尚在空中的物料如何改变读数。", weigh, "实时值用于切换快慢加料；合格判定使用稳定读数。", "设定提前量前，用多批次记录确认落差及离散程度。"),
        Figure("CIP 供回液闭环", "供液与回液分别采样；液槽与设备构成回路。", wash, "切换段落时用回液指标确认置换，不只看计时器。", "化学品、温度与安全互锁由经过验证的现场规程确定。"),
        Figure("双泵轮换与液位回差", "同一对液位阈值，分配给轮换工作的两台泵。", pumps, "液位回差抑制频繁切换；故障时记录实际运行泵与反馈。", "图中灯表示不同批次的运行记录，不模拟泵电气控制。"),
        Figure("混合水阀的反馈延迟", "冷热两支路混合后才在下游测温。", mixing, "阀位变了但测温未变，不等于阀坏；先核对流量和传输滞后。", "阀位到温度的方向与死区须用经批准的测试记录验证。"),
        Figure("热封动作不等于合格封口", "薄膜到位后，封刀下降、保压，再提升。", seal, "同一袋应有到位、封刀闭合与保压时间的对应记录。", "动作图不提供温度或压力设定；隔离热能后才检查机构。"),
        Figure("提升台中途失速", "箱件已离开下位，上位信号仍未出现。", lift, "下降沿只证明离开下位，不能当作上位到达凭据。", "分析离线记录；垂直负载的机械支撑与隔离须按规程。"),
        Figure("剔除命令与废品确认", "样件先经过检测点，再进入剔除位置。", reject, "只有废品通道确认与同一工件匹配，才能记为已剔除。", "到位、检测和落料需独立记录；不得用输出位冒充确认。"),
    )),
    ("质量证据与故障恢复", (
        Figure("读码结果要绑定工件", "带上两个相邻工件，观察触发与结果的身份边界。", barcode, "无读码结果的工件应进入拒绝或复检路径，不能继承缓存。", "检查触发序号和结果有效位，而不是盯住一个字符串变量。"),
        Figure("真空不够时禁止抬料", "吸头接近料件，但真空度没有达到搬运许可阈值。", vacuum, "抓取输出、真空度趋势、到阈时间同时留证。", "真空度为相对大气压力差的量值；图中不指定阈值。"),
        Figure("压装：力与位置一起看", "一条故障曲线过早离开合格窗。", pressing, "峰值合格不代表过程合格；提前上升可能是歪斜或卡滞。", "压机必须有独立防护；用离线力—位移记录判读。"),
        Figure("托盘目标格与区域许可", "搬运头只能向选中的托盘格移动。", pallet, "核对实际托盘格、工艺占位与独立安全许可，不混为同一信号。", "线条只表示区域边界和正常轨迹；不据此布置安全装置。"),
        Figure("出口堵料如何传到上游", "出口未清，积放段和供料段相继停止前送。", jam, "按最先超时的区段定位；多个段停机未必有多个根因。", "停机与能量隔离后再清堵，不依赖普通 PLC 阻止机械重启。"),
        Figure("双线合流的争用点", "A、B 两线共享一条出口，按占用许可分时进入。", merge, "一条线占用合流段期间，另一条线保留请求但不放行。", "规划出口占用信号丢失后的停机路径，并用离线记录验收。"),
        Figure("相机触发成功却没有结果", "左侧定位触发，右侧保留同一时间轴的有效位。", vision, "触发沿不等于收到结果；结果超时应标记待复检或不合格。", "波形为离线示例，不代表相机型号规定的曝光或响应时间。"),
        Figure("摆辊行程暴露供收速差", "卷料经过可移动摆辊，速差先变成摆位偏移。", dancer, "持续偏向行程端通常要先检查线速度同步，而不是只提高增益。", "停机并卸除张力后检查机械卡滞；图中未指定张力参数。"),
        Figure("转矩关闭后仍有余动", "游标对齐停止需求、驱动转矩关闭和危险运动消失。", stop, "从需求到危险消失的实测时间，才是停止验证的证据之一。", "STO 不是电气隔离，也不保证立刻静止；见第 20 章。"),
        Figure("恢复前重新识别在制品", "输送机保持静止，只沿离线记录核对两件物料的位置。", recover, "复位只恢复就绪；工件身份和位置明确后另行许可启动。", "若状态不能重建，隔离并按批准的处置流程处理，不自动重放。"),
    )),
)


def main():
    page = ["# 工艺与故障排查动画图集", "",
            "按物料、动作、反馈的顺序读图。动画循环只用于演示，不是设备时间参数；图下给出离线复核要看的证据。",
            "", "现场检查须按项目规程停机和隔离能量。图示不替代风险评估、设备手册或验收文件。", ""]
    number = 0
    for heading, figures in SECTIONS:
        page.extend((f"## {heading}", ""))
        for fig in figures:
            number += 1
            code = f"P{number:02}"
            name = f"process-{code.lower()}.svg"
            d = Diagram(code, fig.title, fig.lead)
            fig.draw(d)
            d.footer(fig.evidence, fig.boundary)
            save(name, d.parts, min_font=ATLAS_MIN_FONT)
            page.extend((f"### {code}　{fig.title} {{#{code.lower()}}}", "",
                         f"![{fig.lead}](assets/animations/{name})", "",
                         f"*图 P-{number}：{fig.evidence.rstrip('。')}（本书原创动画，CC BY-SA 4.0）。*", ""))
    Path(ROOT, "manuscript", "atlas-process.md").write_text("\n".join(page), encoding="utf-8", newline="\n")


if __name__ == "__main__":
    main()
