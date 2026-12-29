"""Generate D01-D15 drive, servo and transmission teaching animations."""
from __future__ import annotations

import math
import os

from svgkit import (
    ANIM_DIR, ATLAS_MIN_FONT, ATLAS_WIDTH, C, arrow, header, line, rect, save, txt,
)

W = ATLAS_WIDTH
H = 520


def base(code: str, title: str, desc: str) -> list[str]:
    parts = header(W, H, f"{code}　{title}", desc)
    parts += [
        txt(32, 39, f"{code}　{title}", 27, 700, C["ink"]),
        txt(32, 68, desc, 17, 450, C["muted"]),
        line(32, 86, 888, 86, C["border"], 1.4),
    ]
    return parts


def label(parts: list[str], x: float, y: float, value: str, color: str = "ink",
          size: float = 18, weight: int = 500, anchor: str = "middle") -> None:
    parts.append(txt(x, y, value, size, weight, C[color], anchor))


def path(parts: list[str], data: str, color: str = "line", sw: float = 2,
         fill: str = "none", extra: str = "") -> None:
    parts.append(
        f'<path d="{data}" fill="{fill}" stroke="{C[color]}" stroke-width="{sw}" '
        f'stroke-linecap="round" stroke-linejoin="round" {extra}/>'
    )


def circle(parts: list[str], x: float, y: float, r: float, fill: str = "panel",
           edge: str = "line", sw: float = 2, children: str = "") -> None:
    parts.append(
        f'<circle cx="{x}" cy="{y}" r="{r}" fill="{C[fill]}" '
        f'stroke="{C[edge]}" stroke-width="{sw}">{children}</circle>'
    )


def box(parts: list[str], x: float, y: float, width: float, height: float,
        title: str, sub: str = "", color: str = "blue", radius: int = 9) -> None:
    parts.append(rect(x, y, width, height, C[f"{color}_bg"], C[color], 2, radius))
    label(parts, x + width / 2, y + height / 2 + (2 if sub else 8), title,
          color, 20, 700)
    if sub:
        label(parts, x + width / 2, y + height / 2 + 31, sub, "muted", 17)


def sine(points: int, x: float, y: float, width: float, amplitude: float,
         cycles: float = 1, phase: float = 0) -> str:
    coords = []
    for i in range(points + 1):
        t = i / points
        px = x + width * t
        py = y - amplitude * math.sin(2 * math.pi * cycles * t + phase)
        coords.append(f"{px:.1f},{py:.1f}")
    return "M" + " L".join(coords)


def motor(parts: list[str], x: float, y: float, radius: float = 47,
          tag: str = "M1", duration: float = 4, reverse: bool = False,
          step_degrees: float | None = None) -> None:
    circle(parts, x, y, radius, "panel", "line", 3)
    for angle in range(0, 360, 60):
        parts.append(
            f'<g transform="rotate({angle} {x} {y})">'
            + rect(x - 10, y - radius + 6, 20, 14, C["amber_bg"], C["amber"], 1.5, 3)
            + "</g>"
        )
    parts.append(f'<g transform="rotate(0 {x} {y})">')
    circle(parts, x, y, radius * 0.42, "blue_bg", "blue", 2.5)
    path(parts, f"M{x} {y} L{x + radius * 0.32} {y}", "blue", 4)
    circle(parts, x, y, 5, "blue", "blue", 1)
    if step_degrees is None:
        end = -360 if reverse else 360
        animation = (
            f'<animateTransform attributeName="transform" type="rotate" '
            f'values="0 {x} {y};{end} {x} {y}" dur="{duration}s" '
            'repeatCount="indefinite"/>'
        )
    else:
        angles = ";".join(f"{i * step_degrees:.1f} {x} {y}" for i in range(5))
        animation = (
            f'<animateTransform attributeName="transform" type="rotate" '
            f'values="{angles}" keyTimes="0;0.25;0.5;0.75;1" '
            f'calcMode="discrete" dur="{duration}s" repeatCount="indefinite"/>'
        )
    parts.append(animation)
    parts.append("</g>")
    path(parts, f"M{x + radius} {y} H{x + radius + 31}", "line", 7)
    label(parts, x, y + radius + 29, tag, "ink", 18, 700)


def wire(parts: list[str], x1: float, y1: float, x2: float, y2: float,
         color: str = "line", sw: float = 2.5) -> None:
    parts.append(line(x1, y1, x2, y2, C[color], sw))


def add_arrow(parts: list[str], x1: float, y1: float, x2: float, y2: float,
              color: str = "line", sw: float = 2.5) -> None:
    parts.extend(arrow(x1, y1, x2, y2, C[color], sw, 9))


def triangle(parts: list[str], x: float, y: float, color: str = "blue",
             size: float = 12, direction: str = "right") -> None:
    if direction == "right":
        points = f"{x-size/2},{y-size} {x-size/2},{y+size} {x+size/2},{y}"
    elif direction == "left":
        points = f"{x+size/2},{y-size} {x+size/2},{y+size} {x-size/2},{y}"
    else:
        points = f"{x-size},{y+size/2} {x+size},{y+size/2} {x},{y-size/2}"
    parts.append(f'<polygon points="{points}" fill="{C[color]}"/>')


def finish(parts: list[str], filename: str) -> None:
    save(filename, parts, ANIM_DIR, min_font=ATLAS_MIN_FONT)


def d01() -> None:
    p = base("D01", "变频器功率路径：整流、母线与 PWM", "三相输入经整流和直流母线，再由逆变桥合成可变频三相输出。")
    label(p, 83, 118, "L1 / L2 / L3", "blue", 18, 700)
    for i, color in enumerate(("blue", "green", "amber")):
        y = 164 + 48 * i
        path(p, sine(24, 34, y, 92, 12, phase=i * 2.1), color, 2.4)
        label(p, 36, y + 25, ("L1", "L2", "L3")[i], color, 17, 650, "start")
    box(p, 153, 137, 155, 164, "六脉波整流", "AC → DC", "blue")
    for i, y in enumerate((174, 219, 264)):
        wire(p, 126, y, 176, y, ("blue", "green", "amber")[i])
        triangle(p, 203, y, "blue", 10)
        wire(p, 216, y, 278, y, "line", 1.8)
    label(p, 230, 323, "二极管桥", "muted", 17)
    wire(p, 308, 190, 535, 190, "red", 3)
    wire(p, 308, 250, 535, 250, "blue", 3)
    label(p, 352, 175, "+Vdc", "red", 17, 700)
    label(p, 352, 273, "−Vdc", "blue", 17, 700)
    wire(p, 410, 190, 410, 216, "amber", 2.2)
    wire(p, 397, 216, 423, 216, "amber", 3)
    wire(p, 397, 227, 423, 227, "amber", 3)
    wire(p, 410, 227, 410, 250, "amber", 2.2)
    label(p, 439, 229, "Cdc", "amber", 17, 700, "start")
    label(p, 412, 345, "直流母线：平滑整流电压，储能也会抬高故障能量", "muted", 17)
    box(p, 535, 145, 176, 176, "IGBT 逆变桥", "六开关 PWM", "green")
    motor(p, 810, 250, 48, "三相异步电机", 3.2)
    for y, phase in zip((220, 250, 280), ("U", "V", "W"), strict=True):
        wire(p, 711, y, 762, y, "green", 2.2)
        label(p, 736, y - 6, phase, "green", 15, 700)
    p.append('<path d="M310 190 H533" fill="none" stroke="var(--k-red)" stroke-width="3" stroke-dasharray="8 9">'
             '<animate attributeName="stroke-dashoffset" from="34" to="0" dur="1.3s" repeatCount="indefinite"/></path>')
    label(p, 606, 425, "功率流：电网 → DC link → U/V/W", "ink", 18, 650)
    finish(p, "drive-d01.svg")


def d02() -> None:
    p = base("D02", "减速制动：再生能量去向", "电机回馈能量先进入直流母线；制动斩波器将过剩能量送入电阻耗散。")
    motor(p, 137, 252, 53, "惯性负载", 5.4, reverse=True)
    box(p, 242, 183, 132, 133, "PWM 逆变器", "电机侧", "green")
    add_arrow(p, 194, 250, 237, 250, "red")
    box(p, 426, 160, 150, 184, "直流母线", "Vdc 上升", "red")
    wire(p, 374, 220, 426, 220, "red", 3)
    wire(p, 374, 284, 426, 284, "blue", 3)
    wire(p, 454, 204, 548, 204, "red", 3)
    wire(p, 454, 301, 548, 301, "blue", 3)
    wire(p, 482, 218, 482, 286, "amber", 4)
    p.append(rect(468, 240, 28, 27, C["amber_bg"], C["amber"], 2, 4))
    label(p, 482, 236, "Qbr", "amber", 17, 700)
    box(p, 641, 188, 166, 128, "制动电阻", "Rbr：热耗散", "amber")
    path(p, "M667 239 l12 -18 12 36 12 -36 12 36 12 -36 12 18", "amber", 3)
    wire(p, 548, 204, 641, 204, "red", 2.5)
    wire(p, 548, 301, 641, 301, "blue", 2.5)
    label(p, 722, 355, "斩波器只在母线过压阈值附近导通", "muted", 17)
    p.append('<path d="M195 250 H240 M376 220 H424 M577 204 H639" fill="none" stroke="var(--k-red)" stroke-width="4" stroke-dasharray="10 13">'
             '<animate attributeName="stroke-dashoffset" from="48" to="0" dur="1.5s" repeatCount="indefinite"/></path>')
    label(p, 472, 397, "示例：Vdc 到 420 V 时斩波；阈值须按驱动器手册设定", "red", 17, 600)
    label(p, 460, 440, "非回馈型制动电阻不把能量送回电网", "ink", 18, 650)
    finish(p, "drive-d02.svg")


def d03() -> None:
    p = base("D03", "变频器速度：频率、极数与滑差", "四极感应电机的同步转速随频率线性变化；带载转速还要扣除滑差。")
    label(p, 233, 119, "三相基波（示例）", "blue", 19, 700)
    wire(p, 78, 284, 433, 284, "line", 1.7)
    wire(p, 78, 145, 78, 284, "line", 1.7)
    for y in (180, 232, 284):
        wire(p, 78, y, 433, y, "border", 1,)
    for index, color in enumerate(("blue", "green", "amber")):
        path(p, sine(60, 82, 214, 345, 54, phase=index * 2.094), color, 2.7)
    p.append('<circle cx="82" cy="214" r="7" fill="var(--k-blue)">'
             '<animate attributeName="cx" values="82;427" dur="3s" repeatCount="indefinite"/></circle>')
    label(p, 80, 310, "0", "muted", 17)
    label(p, 424, 310, "1 周期", "muted", 17, 500, "end")
    motor(p, 694, 218, 58, "4 极电机", 3.6)
    for angle in (45, 135, 225, 315):
        radians = math.radians(angle)
        x1 = 694 + 34 * math.cos(radians)
        y1 = 218 + 34 * math.sin(radians)
        x2 = 694 + 52 * math.cos(radians)
        y2 = 218 + 52 * math.sin(radians)
        wire(p, x1, y1, x2, y2, "amber", 3)
    label(p, 694, 318, "定子旋转磁场", "muted", 17)
    box(p, 52, 355, 370, 96, "ns = 120 f / P", "f：Hz；P：极数", "blue")
    box(p, 451, 355, 414, 96, "50 Hz → 1500 rpm", "滑差 4% → 1440 rpm", "green")
    label(p, 457, 478, "同一 4% 滑差示例：40 Hz → 1200 rpm 同步，约 1152 rpm 带载", "ink", 17)
    finish(p, "drive-d03.svg")


def d04() -> None:
    p = base("D04", "伺服闭环：命令、驱动与编码器反馈", "位置、速度、电流环逐级调节；编码器实测位置回送控制器，而非用命令代替反馈。")
    box(p, 34, 160, 134, 86, "运动控制器", "x* / profile", "blue")
    box(p, 211, 124, 154, 78, "位置环", "e = x* − x", "green")
    box(p, 211, 226, 154, 78, "速度环", "v* − v", "amber")
    box(p, 211, 328, 154, 78, "电流环", "iq* − iq", "red")
    add_arrow(p, 168, 201, 207, 164, "blue")
    add_arrow(p, 288, 203, 288, 222, "green")
    add_arrow(p, 288, 305, 288, 324, "amber")
    box(p, 412, 234, 136, 108, "PWM 逆变器", "U/V/W", "red")
    add_arrow(p, 365, 367, 409, 310, "red")
    motor(p, 653, 276, 57, "PMSM", 3.3)
    wire(p, 548, 270, 595, 270, "green", 3)
    circle(p, 759, 276, 27, "panel", "blue", 2.4)
    for deg in range(0, 360, 45):
        a = math.radians(deg)
        wire(p, 759 + 16 * math.cos(a), 276 + 16 * math.sin(a),
             759 + 23 * math.cos(a), 276 + 23 * math.sin(a), "blue", 2)
    label(p, 759, 322, "编码器", "blue", 17, 650)
    wire(p, 759, 249, 759, 142, "blue", 2.5)
    wire(p, 759, 142, 378, 142, "blue", 2.5)
    add_arrow(p, 378, 142, 365, 142, "blue")
    label(p, 565, 126, "x / v / 位置状态反馈", "blue", 17)
    p.append('<circle cx="748" cy="142" r="6" fill="var(--k-blue)">'
             '<animate attributeName="cx" values="748;385;748" dur="3s" repeatCount="indefinite"/></circle>')
    label(p, 494, 400, "故障诊断分开看：跟随误差、速度偏差、电流限幅", "ink", 18, 600)
    finish(p, "drive-d04.svg")


def d05() -> None:
    p = base("D05", "伺服定位：目标、实际轨迹与到位窗", "示例位置从 0 mm 到 100 mm；超调后进入 ±0.1 mm 到位窗，静止保持才算完成。")
    left, right, top, bottom = 119, 862, 130, 390
    wire(p, left, bottom, right, bottom, "line", 2)
    wire(p, left, top, left, bottom, "line", 2)
    for i in range(6):
        y = bottom - i * 48
        wire(p, left, y, right, y, "border", 1)
        label(p, left - 14, y + 6, str(i * 20), "muted", 17, 500, "end")
    for i in range(6):
        x = left + i * (right - left) / 5
        wire(p, x, bottom, x, bottom + 8, "line", 1.4)
        label(p, x, bottom + 31, f"{i * 0.2:.1f}", "muted", 17)
    label(p, right, 447, "t（s）", "muted", 17, 500, "end")
    label(p, 91, 120, "位置 mm", "muted", 17, 500, "end")
    goal_y = bottom - 100 / 100 * 240
    wire(p, left, goal_y, right, goal_y, "green", 2.5)
    label(p, right - 4, goal_y - 9, "目标 100 mm", "green", 17, 650, "end")
    tol_px = 2.4
    parts = [f'<rect x="{left}" y="{goal_y-tol_px}" width="{right-left}" height="{2*tol_px}" '
             f'fill="{C["green_bg"]}" opacity="0.7" stroke="none"/>']
    p.extend(parts)
    values = [0, 9, 34, 68, 91, 100, 101.2, 100.4, 100.05, 100]
    xs = [left + i * (right - left) / (len(values) - 1) for i in range(len(values))]
    ys = [bottom - v / 100 * 240 for v in values]
    points = " ".join(f"{x:.1f},{y:.1f}" for x, y in zip(xs, ys, strict=True))
    p.append(f'<polyline points="{points}" fill="none" stroke="{C["blue"]}" stroke-width="4" '
             'stroke-linecap="round" stroke-linejoin="round"/>')
    for x, y in zip(xs, ys, strict=True):
        circle(p, x, y, 4.2, "blue", "blue", 1)
    p.append(f'<circle cx="{xs[0]}" cy="{ys[0]}" r="8" fill="{C["red"]}">'
             f'<animate attributeName="cx" values="{";".join(f"{x:.1f}" for x in xs)}" '
             f'dur="5s" repeatCount="indefinite"/><animate attributeName="cy" '
             f'values="{";".join(f"{y:.1f}" for y in ys)}" dur="5s" repeatCount="indefinite"/></circle>')
    label(p, 208, 116, "实际位置（示例）", "blue", 17, 650)
    box(p, 633, 146, 225, 82, "到位窗 ±0.1 mm", "连续稳定后置 Done", "green")
    label(p, 637, 265, "短暂穿过目标 ≠ 到位", "red", 18, 650, "start")
    label(p, 637, 299, "上方带载曲线含 1.2 mm 超调", "muted", 17, 500, "start")
    label(p, 479, 486, "脉冲/总线命令是目标；Done 必须由真实位置误差与稳定条件判定", "ink", 17)
    finish(p, "drive-d05.svg")


def d06() -> None:
    p = base("D06", "回零找原点：快速搜索再低速捕获", "滑台先快速找开关边沿，再反向低速接近并锁存基准；回零偏置定义机器坐标。")
    rail_y = 249
    wire(p, 71, rail_y + 39, 850, rail_y + 39, "line", 7)
    wire(p, 71, rail_y + 49, 850, rail_y + 49, "border", 2)
    for x, name, color in ((130, "硬限位", "red"), (408, "原点开关", "green"), (808, "硬限位", "red")):
        wire(p, x, 174, x, 293, color, 3)
        label(p, x, 159, name, color, 17, 650)
    label(p, 408, 326, "Z 相精定位", "blue", 17)
    p.append('<g transform="translate(620 0)">')
    p.append(rect(0, 196, 92, 73, C["blue_bg"], C["blue"], 2.5, 8))
    label(p, 46, 240, "滑台", "blue", 20, 700)
    p.append('<animateTransform attributeName="transform" type="translate" '
             'values="620 0; 355 0; 362 0; 362 0; 362 0" '
             'keyTimes="0;0.55;0.75;0.9;1" calcMode="spline" '
             'keySplines="0.4 0 0.2 1;0.2 0 0.8 1;0.2 0 0.8 1;0 0 1 1" '
             'dur="8s" repeatCount="indefinite"/></g>')
    add_arrow(p, 731, 357, 460, 357, "blue", 3)
    label(p, 600, 349, "① 快速搜索", "blue", 17, 650)
    add_arrow(p, 460, 383, 408, 383, "green", 2.5)
    label(p, 432, 413, "② 低速回找并锁存", "green", 17, 650)
    p.append(f'<circle cx="408" cy="249" r="7" fill="{C["green"]}">'
             '<animate attributeName="r" values="7;12;7;7" keyTimes="0;0.15;0.3;1" '
             'dur="2s" begin="4.4s" repeatCount="indefinite"/></circle>')
    box(p, 549, 420, 296, 57, "例：搜索 100 mm/s，捕获 5 mm/s", "速度按机械余量与开关重复精度选定", "amber")
    finish(p, "drive-d06.svg")


def d07() -> None:
    p = base("D07", "点到点定位：加速、匀速、减速", "120 mm 示例行程：限速 200 mm/s、加减速度 1000 mm/s²，梯形速度剖面用时约 0.8 s。")
    wire(p, 82, 216, 842, 216, "border", 16)
    wire(p, 82, 234, 842, 234, "line", 2)
    for x, caption in ((100, "0 mm"), (824, "120 mm")):
        wire(p, x, 188, x, 253, "red" if x == 824 else "green", 3)
        label(p, x, 278, caption, "red" if x == 824 else "green", 17, 650)
    p.append('<g transform="translate(101 0)">')
    p.append(rect(0, 173, 73, 56, C["blue_bg"], C["blue"], 2.4, 6))
    label(p, 36, 208, "台", "blue", 18, 700)
    p.append('<animateTransform attributeName="transform" type="translate" values="101 0; 824 0" '
             'dur="4s" repeatCount="indefinite"/></g>')
    gx0, gy0, gx1, gy1 = 126, 430, 837, 321
    wire(p, gx0, gy0, gx1, gy0, "line", 2)
    wire(p, gx0, gy1, gx0, gy0, "line", 2)
    wire(p, gx0, gy1, gx1, gy1, "border", 1.2)
    label(p, 92, 325, "v", "muted", 18, 700)
    label(p, gx1, gy0 + 30, "t", "muted", 18)
    path(p, f"M{gx0} {gy0} L{gx0+178} {gy1} H{gx0+533} L{gx1} {gy0}", "blue", 4)
    for x, word in ((gx0 + 74, "a"), (gx0 + 352, "vmax"), (gx0 + 633, "−a")):
        label(p, x, gy0 - 11, word, "blue", 17, 650)
    for x in (gx0 + 178, gx0 + 533):
        wire(p, x, gy1, x, gy0, "border", 1.4)
    label(p, 479, 484, "梯形剖面示例：0.2 s 加速 + 0.4 s 匀速 + 0.2 s 减速", "ink", 17)
    finish(p, "drive-d07.svg")


def d08() -> None:
    p = base("D08", "皮带减速：节圆直径决定速比", "开口皮带无滑动示例：主动轮 50 mm、从动轮 100 mm，输出转速为输入的一半。")
    c1, c2, y1, y2, r1, r2 = 239, 666, 250, 250, 35, 70
    theta = math.asin((r2 - r1) / (c2 - c1))
    nx, ny = math.sin(theta), -math.cos(theta)
    top1 = (c1 + r1 * nx, y1 + r1 * ny)
    top2 = (c2 + r2 * nx, y2 + r2 * ny)
    bot1 = (c1 - r1 * nx, y1 - r1 * ny)
    bot2 = (c2 - r2 * nx, y2 - r2 * ny)
    belt = (f"M{top1[0]:.1f} {top1[1]:.1f} L{top2[0]:.1f} {top2[1]:.1f} "
            f"A{r2} {r2} 0 1 1 {bot2[0]:.1f} {bot2[1]:.1f} "
            f"L{bot1[0]:.1f} {bot1[1]:.1f} A{r1} {r1} 0 1 1 {top1[0]:.1f} {top1[1]:.1f}")
    path(p, belt, "border", 9, "none")
    path(p, belt, "blue", 3, "none", 'stroke-dasharray="10 15"')
    p.append(f'<path d="{belt}" fill="none" stroke="{C["green"]}" stroke-width="3" '
             'stroke-dasharray="10 15"><animate attributeName="stroke-dashoffset" '
             'from="50" to="0" dur="2s" repeatCount="indefinite"/></path>')
    circle(p, c1, y1, r1, "amber_bg", "amber", 3)
    circle(p, c2, y2, r2, "green_bg", "green", 3)
    circle(p, c1, y1, 7, "line", "line", 1)
    circle(p, c2, y2, 7, "line", "line", 1)
    for x, y, r, dur in ((c1, y1, r1 - 8, 2), (c2, y2, r2 - 8, 4)):
        p.append(f'<g transform="rotate(0 {x} {y})">')
        path(p, f"M{x} {y} L{x+r} {y}", "red", 3)
        p.append(f'<animateTransform attributeName="transform" type="rotate" values="0 {x} {y};360 {x} {y}" '
                 f'dur="{dur}s" repeatCount="indefinite"/></g>')
    label(p, c1, 350, "主动 D = 50 mm", "amber", 18, 650)
    label(p, c2, 350, "从动 D = 100 mm", "green", 18, 650)
    add_arrow(p, c1 + 10, 128, c2 - 20, 128, "blue")
    label(p, 453, 117, "同向开口带", "blue", 17)
    box(p, 180, 397, 560, 67, "n出 / n入 = D入 / D出 = 0.5", "1500 rpm → 750 rpm（理想无滑动）", "blue")
    finish(p, "drive-d08.svg")


def gear_polygon(cx: float, cy: float, root: float, tip: float, teeth: int) -> str:
    coords = []
    steps = teeth * 4
    for i in range(steps):
        angle = 2 * math.pi * i / steps - math.pi / 2
        radius = tip if i % 4 in (1, 2) else root
        coords.append(f"{cx + radius*math.cos(angle):.1f},{cy + radius*math.sin(angle):.1f}")
    return " ".join(coords)


def d09() -> None:
    p = base("D09", "齿轮减速器：齿数比与转矩", "外啮合 18/54 齿示例：输出转速降为三分之一、理想转矩增为三倍，效率另计。")
    x1, x2, y, r1, r2 = 322, 530, 270, 52, 156
    # The pitch radii are scaled 1:3; equal pitch at the mesh makes the ratio visible.
    path(p, f"M{x1} {y-r1} A{r1} {r1} 0 1 1 {x1-1} {y-r1} M{x2} {y-r2} A{r2} {r2} 0 1 1 {x2-1} {y-r2}", "border", 1.4)
    for cx, root, tip, teeth, color, duration, direction in (
        (x1, 43, 52, 18, "blue", 3, 360),
        (x2, 145, 156, 54, "green", 9, -360),
    ):
        p.append(f'<g transform="rotate(0 {cx} {y})">')
        p.append(f'<polygon points="{gear_polygon(cx, y, root, tip, teeth)}" '
                 f'fill="{C[color+"_bg"]}" stroke="{C[color]}" stroke-width="2.5"/>')
        circle(p, cx, y, root * 0.55, "panel", color, 2.5)
        circle(p, cx, y, 6, color, color, 1)
        path(p, f"M{cx} {y} L{cx+root*0.45} {y}", color, 3)
        p.append(f'<animateTransform attributeName="transform" type="rotate" '
                 f'values="0 {cx} {y};{direction} {cx} {y}" dur="{duration}s" '
                 'repeatCount="indefinite"/></g>')
    wire(p, x1 - 6, y, x1 - 81, y, "blue", 7)
    wire(p, x2 + 6, y, x2 + 81, y, "green", 7)
    label(p, x1, 458, "输入齿轮 18 齿", "blue", 18, 650)
    label(p, x2, 458, "输出齿轮 54 齿", "green", 18, 650)
    label(p, 469, 139, "外啮合：转向相反", "red", 18, 650)
    label(p, 470, 486, "i = z出 / z入 = 3；轴承、齿面与油温决定实际损耗", "ink", 17)
    finish(p, "drive-d09.svg")


def d10() -> None:
    p = base("D10", "滚珠丝杠：导程把转速换成直线速度", "导程 5 mm/rev、丝杠 1200 rpm 示例：滑台线速度 100 mm/s（忽略弹性与间隙）。")
    motor(p, 119, 256, 48, "伺服电机", 3.1)
    wire(p, 198, 256, 260, 256, "line", 9)
    for x in (213, 245):
        wire(p, x, 238, x, 274, "amber", 3)
    label(p, 229, 222, "联轴器", "amber", 17)
    wire(p, 268, 256, 833, 256, "line", 7)
    wire(p, 268, 256, 833, 256, "blue", 1.6)
    for x in range(291, 816, 31):
        path(p, f"M{x} 244 q15 12 0 24", "green", 2.2)
    wire(p, 273, 324, 832, 324, "border", 13)
    wire(p, 273, 339, 832, 339, "line", 2)
    p.append('<g transform="translate(370 0)">')
    p.append(rect(0, 219, 115, 72, C["green_bg"], C["green"], 2.5, 8))
    label(p, 57, 251, "滚珠螺母", "green", 18, 700)
    wire(p, 21, 291, 21, 324, "green", 3)
    wire(p, 94, 291, 94, 324, "green", 3)
    p.append('<animateTransform attributeName="transform" type="translate" values="370 0; 670 0" '
             'dur="5s" repeatCount="indefinite"/></g>')
    label(p, 551, 179, "丝杠旋转", "blue", 18, 650)
    add_arrow(p, 358, 374, 777, 374, "green", 3)
    label(p, 566, 363, "螺母带滑台直线移动", "green", 17, 650)
    box(p, 231, 410, 543, 62, "v = lead × n", "5 mm/rev × 1200 rev/min = 6000 mm/min", "blue")
    finish(p, "drive-d10.svg")


def d11() -> None:
    p = base("D11", "凸轮从动件：升程、停歇与回程", "单凸轮每转一圈完成一次升程与回程；滚轮从动件在高位停歇段保持位置。")
    cx, cy = 365, 330
    points = []
    for i in range(160):
        a = 2 * math.pi * i / 160
        phase = (a + math.pi / 2) % (2 * math.pi)
        if phase < 0.9:
            lift = 0.5 - 0.5 * math.cos(math.pi * phase / 0.9)
        elif phase < 2.1:
            lift = 1.0
        elif phase < 3.0:
            lift = 0.5 + 0.5 * math.cos(math.pi * (phase - 2.1) / 0.9)
        else:
            lift = 0.0
        radius = 55 + 36 * lift
        points.append(f"{cx + radius*math.cos(a):.1f},{cy + radius*math.sin(a):.1f}")
    p.append(f'<g transform="rotate(0 {cx} {cy})">')
    p.append(f'<polygon points="{" ".join(points)}" fill="{C["amber_bg"]}" '
             f'stroke="{C["amber"]}" stroke-width="3"/>')
    circle(p, cx, cy, 18, "panel", "line", 2.5)
    circle(p, cx, cy, 5, "line", "line", 1)
    path(p, f"M{cx} {cy} L{cx+43} {cy}", "red", 3)
    p.append(f'<animateTransform attributeName="transform" type="rotate" values="0 {cx} {cy};360 {cx} {cy}" '
             'dur="6s" repeatCount="indefinite"/></g>')
    # The follower roller is initialized at the high-lift position and follows one cam cycle.
    p.append('<g>')
    wire(p, cx, 184, cx, 245, "green", 9)
    circle(p, cx, 260, 15, "panel", "green", 3)
    wire(p, cx - 60, 184, cx + 60, 184, "border", 5)
    p.append('<animateTransform attributeName="transform" type="translate" values="0 0;0 0;0 -36;0 -36;0 0" '
             'keyTimes="0;0.58;0.7;0.82;1" calcMode="spline" '
             'keySplines="0 0 1 1;0.3 0 0.7 1;0 0 1 1;0.3 0 0.7 1" dur="6s" repeatCount="indefinite"/></g>')
    label(p, cx, 455, "凸轮轴", "amber", 18, 650)
    label(p, 650, 151, "滚轮从动件", "green", 19, 700)
    wire(p, 617, 160, 600, 205, "green", 2)
    path(p, "M520 398 H826", "line", 1.6, extra='stroke-dasharray="5 6"')
    label(p, 673, 425, "基圆段：停歇；凸起段：按轮廓升降", "muted", 17)
    box(p, 510, 244, 330, 88, "从动位移由轮廓决定", "滚轮接触不能脱离凸轮", "blue")
    finish(p, "drive-d11.svg")


def d12() -> None:
    p = base("D12", "曲柄滑块：旋转输入变往复直线", "曲柄半径 40 mm，滑块行程约 80 mm；连杆长度改变侧向速度和端点停留。")
    cx, cy, crank, rod = 282, 269, 40, 158
    center_x = cx + crank + rod
    track_y = cy
    wire(p, 330, track_y + 57, 600, track_y + 57, "border", 13)
    wire(p, 330, track_y + 70, 600, track_y + 70, "line", 2)
    circle(p, cx, cy, 74, "panel", "border", 3)
    circle(p, cx, cy, crank, "amber_bg", "amber", 3)
    circle(p, cx, cy, 8, "line", "line", 1)
    first_pin = (cx + crank, cy)
    first_slider = center_x
    for i in range(5):
        theta = 2 * math.pi * i / 4
        px = cx + crank * math.cos(theta)
        py = cy + crank * math.sin(theta)
        slider_x = cx + crank * math.cos(theta) + math.sqrt(rod**2 - (crank * math.sin(theta))**2)
        label(p, 480 + 70 * i, 415, ("0°", "90°", "180°", "270°", "360°")[i], "muted", 17)
    p.append(f'<line x1="{first_pin[0]}" y1="{first_pin[1]}" x2="{first_slider}" y2="{track_y}" '
             f'stroke="{C["blue"]}" stroke-width="12" stroke-linecap="round">'
             f'<animate attributeName="x1" values="{cx+crank};{cx};{cx-crank};{cx};{cx+crank}" dur="5s" repeatCount="indefinite"/>'
             f'<animate attributeName="y1" values="{cy};{cy+crank};{cy};{cy-crank};{cy}" dur="5s" repeatCount="indefinite"/>'
             f'<animate attributeName="x2" values="{center_x};{cx+math.sqrt(rod**2-crank**2)};{center_x-2*crank};'
             f'{cx+math.sqrt(rod**2-crank**2)};{center_x}" dur="5s" repeatCount="indefinite"/></line>')
    p.append(f'<circle cx="{cx+crank}" cy="{cy}" r="11" fill="{C["red"]}">'
             f'<animate attributeName="cx" values="{cx+crank};{cx};{cx-crank};{cx};{cx+crank}" dur="5s" repeatCount="indefinite"/>'
             f'<animate attributeName="cy" values="{cy};{cy+crank};{cy};{cy-crank};{cy}" dur="5s" repeatCount="indefinite"/></circle>')
    p.append('<g transform="translate(0 0)">')
    p.append(rect(431, track_y - 32, 98, 64, C["green_bg"], C["green"], 2.5, 8))
    label(p, 480, track_y + 7, "滑块", "green", 19, 700)
    p.append(f'<animateTransform attributeName="transform" type="translate" values="0;'
             f'{cx+math.sqrt(rod**2-crank**2)-first_slider};{center_x-2*crank-first_slider};'
             f'{cx+math.sqrt(rod**2-crank**2)-first_slider};0" dur="5s" repeatCount="indefinite"/></g>')
    label(p, 226, 390, "曲柄", "amber", 17, 650)
    label(p, 349, 192, "连杆", "blue", 17, 650)
    add_arrow(p, 571, 462, 738, 462, "green", 2.8)
    label(p, 654, 450, "直线往复", "green", 17, 650)
    finish(p, "drive-d12.svg")


def d13() -> None:
    p = base("D13", "日内瓦机构：连续输入、间歇输出", "四槽外日内瓦轮每转一圈间歇转 90°；锁止弧在其余时间保持工位。")
    wheel_x, wheel_y, driver_x, driver_y = 652, 270, 512, 270
    p.append('<g transform="rotate(0 652 270)">')
    circle(p, wheel_x, wheel_y, 108, "blue_bg", "blue", 3)
    circle(p, wheel_x, wheel_y, 29, "panel", "line", 2)
    for angle in (0, 90, 180, 270):
        p.append(f'<g transform="rotate({angle} {wheel_x} {wheel_y})">')
        path(p, f"M{wheel_x-32} {wheel_y} H{wheel_x-104}", "line", 22)
        path(p, f"M{wheel_x-38} {wheel_y} H{wheel_x-101}", "panel", 8)
        p.append("</g>")
    circle(p, wheel_x, wheel_y, 13, "amber_bg", "amber", 2.5)
    p.append('<animateTransform attributeName="transform" type="rotate" '
             'values="0 652 270;0 652 270;90 652 270;90 652 270;180 652 270;180 652 270;270 652 270;270 652 270;360 652 270" '
             'keyTimes="0;0.18;0.25;0.43;0.5;0.68;0.75;0.93;1" calcMode="discrete" dur="8s" repeatCount="indefinite"/>')
    p.append("</g>")
    circle(p, driver_x, driver_y, 63, "amber_bg", "amber", 3)
    circle(p, driver_x, driver_y, 10, "line", "line", 1)
    p.append('<g transform="rotate(0 512 270)">')
    path(p, "M512 270 L612 270", "red", 5)
    circle(p, 612, 270, 13, "red", "red", 1)
    p.append('<animateTransform attributeName="transform" type="rotate" values="0 512 270;360 512 270" dur="8s" repeatCount="indefinite"/></g>')
    label(p, driver_x, 364, "驱动盘 + 销", "amber", 18, 650)
    label(p, wheel_x, 404, "四槽日内瓦轮", "blue", 18, 650)
    label(p, 456, 151, "每圈进入一次径向槽", "red", 17, 650)
    add_arrow(p, 550, 432, 744, 432, "blue")
    label(p, 648, 460, "间歇分度 90°", "blue", 18, 650)
    finish(p, "drive-d13.svg")


def d14() -> None:
    p = base("D14", "飞剪：跟随材料速度后切断", "电子凸轮示例：切削窗口内刀架速度匹配材料线速度，切完返回起点等待下一件。")
    # Moving web and rollers establish the material path.
    path(p, "M82 258 H846", "line", 14)
    path(p, "M82 258 H846", "blue", 2.5, extra='stroke-dasharray="9 15"')
    p.append('<path d="M82 258 H846" fill="none" stroke="var(--k-green)" stroke-width="3" stroke-dasharray="9 15">'
             '<animate attributeName="stroke-dashoffset" from="48" to="0" dur="1.4s" repeatCount="indefinite"/></path>')
    for x in (121, 811):
        circle(p, x, 321, 35, "panel", "line", 3)
        circle(p, x, 321, 8, "line", "line", 1)
    label(p, 459, 226, "材料带 → 0.5 m/s", "blue", 18, 650)
    # The carriage makes a slow synchronized cut stroke and then a fast return.
    p.append('<g transform="translate(180 0)">')
    p.append(rect(0, 123, 148, 44, C["green_bg"], C["green"], 2.5, 7))
    label(p, 74, 152, "伺服刀架", "green", 18, 700)
    wire(p, 75, 167, 75, 207, "green", 7)
    path(p, "M50 207 H100 L75 258 Z", "red", 2.5, C["red_bg"])
    p.append('<animateTransform attributeName="transform" type="translate" values="180 0;520 0;620 0;180 0" '
             'keyTimes="0;0.55;0.72;1" calcMode="spline" '
             'keySplines="0.4 0 0.2 1;0.2 0 0.8 1;0.2 0 0.8 1" dur="6s" repeatCount="indefinite"/></g>')
    wire(p, 81, 183, 841, 183, "border", 7)
    label(p, 112, 190, "直线导轨", "muted", 17, 500, "start")
    # Same-time velocity traces show the matched cut window.
    gx, gy, gw, gh = 90, 430, 760, 125
    wire(p, gx, gy, gx + gw, gy, "line", 2)
    wire(p, gx, gy - gh, gx, gy, "line", 2)
    label(p, 62, gy - gh + 5, "v", "muted", 18, 700)
    label(p, gx + gw, gy + 28, "t", "muted", 18)
    path(p, f"M{gx} {gy-22} H{gx+gw}", "blue", 4)
    path(p, f"M{gx} {gy} L{gx+gw*.18} {gy} L{gx+gw*.38} {gy-22} H{gx+gw*.68} L{gx+gw*.86} {gy} H{gx+gw}", "green", 4)
    label(p, gx + 50, gy - 31, "材料线速度", "blue", 17, 650, "start")
    label(p, gx + 260, gy - 83, "刀架：加速—同步切削—返回", "green", 17, 650)
    wire(p, gx + gw*.38, gy - 22, gx + gw*.68, gy - 22, "amber", 1.5)
    label(p, gx + gw*.53, gy - 34, "同步窗口", "amber", 17, 650)
    finish(p, "drive-d14.svg")


def d15() -> None:
    p = base("D15", "步进驱动：脉冲、相序与转速", "1.8°/步电机每转 200 步；100 脉冲/s 对应 30 rpm，实际负载需留出失步裕量。")
    box(p, 40, 146, 156, 91, "PUL / DIR", "100 pulse/s", "blue")
    box(p, 256, 146, 170, 91, "步进驱动器", "双 H 桥电流斩波", "green")
    add_arrow(p, 197, 188, 251, 188, "blue")
    motor(p, 662, 252, 80, "两相步进电机", 4.8, step_degrees=1.8)
    # Four stator poles make the energized phase sequence concrete.
    for angle, phase, color in ((0, "A+", "red"), (90, "B+", "blue"), (180, "A−", "red"), (270, "B−", "blue")):
        p.append(f'<g transform="rotate({angle} 662 252)">')
        p.append(rect(648, 155, 28, 36, C[f"{color}_bg"], C[color], 2, 5))
        label(p, 662, 180, phase, color, 17, 700)
        p.append("</g>")
    wire(p, 426, 176, 540, 176, "red", 2.2)
    wire(p, 426, 208, 540, 208, "blue", 2.2)
    wire(p, 540, 176, 582, 205, "red", 2.2)
    wire(p, 540, 208, 582, 224, "blue", 2.2)
    add_arrow(p, 483, 286, 582, 286, "green", 2.6)
    label(p, 529, 314, "转子每个输入脉冲前进一步", "green", 17, 650)
    # Pulse train starts low, then demonstrates four consecutive rising edges.
    pulse_x = 68
    wire(p, pulse_x, 371, pulse_x + 350, 371, "border", 1.4)
    pulse = "M68 371 H95 V335 H125 V371 H155 V335 H185 V371 H215 V335 H245 V371 H275 V335 H305 V371 H418"
    path(p, pulse, "blue", 3)
    for i in range(4):
        x = 95 + i * 60
        circle(p, x, 335, 5, "red", "red", 1)
    label(p, 66, 319, "PUL 上升沿", "blue", 17, 650, "start")
    label(p, 416, 397, "4 脉冲 → 7.2°", "muted", 17, 600, "end")
    label(p, 243, 435, "动画放慢显示一组四步相序", "muted", 17, 500)
    box(p, 488, 389, 349, 73, "200 步/rev × 100 pulse/s", "= 0.5 rev/s = 30 rpm", "amber")
    finish(p, "drive-d15.svg")


FIGURES = (d01, d02, d03, d04, d05, d06, d07, d08, d09, d10, d11, d12, d13, d14, d15)


def main() -> None:
    os.makedirs(ANIM_DIR, exist_ok=True)
    for draw in FIGURES:
        draw()
    print(f"Generated {len(FIGURES)} drive animations in {ANIM_DIR}")


if __name__ == "__main__":
    main()
