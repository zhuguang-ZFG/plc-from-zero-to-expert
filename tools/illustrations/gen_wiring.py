# -*- coding: utf-8 -*-
"""生成低压电器/电源接线原理 SMIL 动画 W01-W20（原创教学示意）。"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from svgkit import C, ATLAS_WIDTH as W, ATLAS_MIN_FONT as MF, arrow, header, line, rect, save, txt

H = 520
OUT = os.path.join(os.path.dirname(__file__), "..", "..", "manuscript", "assets", "animations")
os.makedirs(OUT, exist_ok=True)


def base(title, desc, h=H):
    p = header(W, h, title, desc)
    p.append(rect(0, 0, W, h, C["panel"], "none", 0, 0))
    p.append(txt(460, 34, title, 24, 700, C["ink"], "middle"))
    p.append(txt(460, 58, desc, 17, 400, C["muted"], "middle"))
    return p


def box(x, y, w, h, label, fill=None, stroke=None, sub=None):
    out = [rect(x, y, w, h, fill or C["blue_bg"], stroke or C["blue"], 1.8, 10)]
    out.append(txt(x + w / 2, y + 30, label, 20, 700, C["ink"], "middle"))
    if sub:
        out.append(txt(x + w / 2, y + 54, sub, 17, 400, C["muted"], "middle"))
    return out


def term(x, y, name, color=None):
    color = color or C["line"]
    return [rect(x - 26, y - 16, 52, 32, C["panel"], color, 1.5, 6),
            txt(x, y + 6, name, 17, 700, C["ink"], "middle")]


def wire(x1, y1, x2, y2, color=None, sw=2.4, label=None, lx=None, ly=None, anchor="middle", dash=""):
    color = color or C["line"]
    extra = f'stroke-dasharray="{dash}"' if dash else ""
    out = [line(x1, y1, x2, y2, color, sw, extra)]
    if label:
        out.append(txt(lx if lx is not None else (x1 + x2) / 2, ly if ly is not None else (y1 + y2) / 2 - 8,
                       label, 17, 400, color, anchor))
    return out


def dot(x, y, color=None, r=4):
    color = color or C["line"]
    return [f'<circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/>']


def ground(x, y, label="PE"):
    out = [line(x, y, x, y + 20, C["green"], 2.2),
           line(x - 18, y + 20, x + 18, y + 20, C["green"], 2.2),
           line(x - 11, y + 28, x + 11, y + 28, C["green"], 2.2),
           line(x - 4, y + 36, x + 4, y + 36, C["green"], 2.2),
           txt(x + 24, y + 28, label, 17, 600, C["green"])]
    return out


def rail(x1, x2, y, label, color=None):
    color = color or C["line"]
    return [line(x1, y, x2, y, color, 3), txt(x1 - 10, y + 6, label, 17, 700, color, "end")]


def note(lines, x=40, y=430, w=840, h=74, title="读图结论"):
    out = [rect(x, y, w, h, C["amber_bg"], C["amber"], 1.2, 8),
           txt(x + 14, y + 24, title, 17, 700, C["amber"])]
    for i, s in enumerate(lines):
        out.append(txt(x + 14, y + 48 + i * 22, s, 17, 400, C["ink"]))
    return out


def flow(path_d, color, dur="2.4s", begin="0s", r=5, opacity="0.95"):
    # moving current dot along path
    return [
        f'<path d="{path_d}" fill="none" stroke="{color}" stroke-width="3" stroke-dasharray="8 10" opacity="0.35">'
        f'<animate attributeName="stroke-dashoffset" from="36" to="0" dur="{dur}" repeatCount="indefinite"/></path>',
        f'<circle r="{r}" fill="{color}" opacity="{opacity}">'
        f'<animateMotion dur="{dur}" repeatCount="indefinite" path="{path_d}"/>'
        f'<animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.08;0.85;1" dur="{dur}" repeatCount="indefinite"/></circle>'
    ]


def pulse(target_opacity="0.35", dur="2.4s"):
    return f'<animate attributeName="opacity" values="1;{target_opacity};1" dur="{dur}" repeatCount="indefinite"/>'


def state_text(x, y, on_text, off_text, color_on, color_off, on_at="0s;2.4s", dur="4.8s"):
    # two alternating labels
    return [
        f'<text x="{x}" y="{y}" font-size="17" font-weight="700" fill="{color_on}" text-anchor="middle">{on_text}'
        f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.48;0.5;0.98;1" dur="{dur}" repeatCount="indefinite"/></text>',
        f'<text x="{x}" y="{y}" font-size="17" font-weight="700" fill="{color_off}" text-anchor="middle">{off_text}'
        f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="{dur}" repeatCount="indefinite"/></text>',
    ]


def contact(x, y, closed=True, label=""):
    # simple NO contact symbol; animate open/close by showing moving blade
    out = []
    out.append(line(x - 30, y, x - 10, y, C["bus"], 2.4))
    out.append(line(x + 10, y, x + 30, y, C["bus"], 2.4))
    out.append(f'<circle cx="{x-10}" cy="{y}" r="3" fill="{C["bus"]}"/>')
    out.append(f'<circle cx="{x+10}" cy="{y}" r="3" fill="{C["bus"]}"/>')
    # closed blade
    out.append(f'<line x1="{x-10}" y1="{y}" x2="{x+10}" y2="{y}" stroke="{C["green"]}" stroke-width="2.6">'
               f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.48;0.5;0.98;1" dur="4.8s" repeatCount="indefinite"/></line>')
    # open blade
    out.append(f'<line x1="{x-10}" y1="{y}" x2="{x+8}" y2="{y-14}" stroke="{C["red"]}" stroke-width="2.6">'
               f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="4.8s" repeatCount="indefinite"/></line>')
    if label:
        out.append(txt(x, y - 18, label, 17, 600, C["ink"], "middle"))
    return out


def coil(x, y, label="KM1"):
    out = [rect(x - 26, y - 18, 52, 36, C["amber_bg"], C["amber"], 1.8, 6),
           txt(x, y + 6, label, 17, 700, C["amber"], "middle")]
    # energized glow
    out.append(f'<rect x="{x-26}" y="{y-18}" width="52" height="36" rx="6" fill="none" stroke="{C["green"]}" stroke-width="2.5" opacity="0">'
               f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.48;0.5;0.98;1" dur="4.8s" repeatCount="indefinite"/></rect>')
    return out


def lamp(x, y, label="HL"):
    out = [f'<circle cx="{x}" cy="{y}" r="18" fill="{C["panel"]}" stroke="{C["border"]}" stroke-width="1.8"/>',
           txt(x, y + 5, label, 17, 700, C["muted"], "middle")]
    out.append(f'<circle cx="{x}" cy="{y}" r="18" fill="{C["green_bg"]}" stroke="{C["green"]}" stroke-width="2.2" opacity="0">'
               f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.48;0.5;0.98;1" dur="4.8s" repeatCount="indefinite"/></circle>')
    out.append(f'<text x="{x}" y="{y+5}" font-size="17" font-weight="700" fill="{C["green"]}" text-anchor="middle" opacity="0">{label}'
               f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.48;0.5;0.98;1" dur="4.8s" repeatCount="indefinite"/></text>')
    return out


def fuse(x, y, label="FU"):
    out = [rect(x - 20, y - 14, 40, 28, C["panel"], C["line"], 1.6, 4),
           line(x - 20, y, x + 20, y, C["line"], 1.5),
           txt(x, y - 20, label, 17, 600, C["ink"], "middle")]
    return out


def breaker(x, y, label="QF"):
    out = [rect(x - 24, y - 18, 48, 36, C["panel"], C["line"], 1.8, 6),
           txt(x, y - 24, label, 17, 700, C["ink"], "middle")]
    out.append(line(x - 10, y + 10, x + 10, y - 10, C["bus"], 2.4))
    out.append(f'<circle cx="{x-10}" cy="{y+10}" r="2.5" fill="{C["bus"]}"/>')
    out.append(f'<circle cx="{x+10}" cy="{y-10}" r="2.5" fill="{C["bus"]}"/>')
    return out


def push_button(x, y, label="SB1", nc=False):
    # simplified pushbutton
    out = [line(x - 28, y, x - 10, y, C["bus"], 2.2), line(x + 10, y, x + 28, y, C["bus"], 2.2)]
    out.append(f'<circle cx="{x-10}" cy="{y}" r="2.5" fill="{C["bus"]}"/>')
    out.append(f'<circle cx="{x+10}" cy="{y}" r="2.5" fill="{C["bus"]}"/>')
    if nc:
        out.append(line(x - 10, y, x + 10, y, C["bus"], 2.2))
        out.append(line(x, y, x, y - 18, C["bus"], 1.8))
        out.append(line(x - 8, y - 18, x + 8, y - 18, C["bus"], 1.8))
    else:
        out.append(line(x - 10, y, x + 8, y - 12, C["bus"], 2.2))
        out.append(line(x, y - 6, x, y - 20, C["bus"], 1.8, 'stroke-dasharray="3 2"'))
        out.append(line(x - 8, y - 20, x + 8, y - 20, C["bus"], 1.8))
    out.append(txt(x, y + 24, label, 17, 600, C["ink"], "middle"))
    return out

def w01():
    p = base("W01 控制回路 24V 电源接通路径", "断路器合闸后，24V 控制电源经保护器件送到控制母线")
    p += rail(90, 840, 120, "+24V", C["red"])
    p += rail(90, 840, 360, "0V", C["blue"])
    p += box(70, 170, 150, 120, "DC 电源", C["red_bg"], C["red"], "24V 输出")
    p += term(220, 200, "+")
    p += term(220, 260, "-")
    p += wire(220, 200, 320, 200, C["red"], 2.6)
    p += breaker(350, 200, "QF1")
    p += wire(374, 200, 470, 200, C["red"], 2.6)
    p += fuse(500, 200, "FU1")
    p += wire(520, 200, 620, 200, C["red"], 2.6)
    p += term(620, 200, "X1")
    p += wire(620, 200, 620, 120, C["red"], 2.6)
    p += wire(220, 260, 320, 260, C["blue"], 2.6)
    p += wire(320, 260, 320, 360, C["blue"], 2.6)
    p += wire(320, 360, 620, 360, C["blue"], 2.6)
    p += wire(620, 360, 620, 300, C["blue"], 2.6)
    p += term(620, 300, "X2")
    p += box(660, 170, 170, 140, "控制负载", C["green_bg"], C["green"], "PLC/继电器线圈")
    p += wire(646, 200, 660, 200, C["red"], 2.4)
    p += wire(646, 300, 660, 300, C["blue"], 2.4)
    p += dot(620, 120, C["red"]) + dot(320, 360, C["blue"]) + dot(620, 360, C["blue"])
    # animated current path when on
    path = "M 220 200 L 320 200 L 470 200 L 620 200 L 620 120 L 760 120 L 760 200 L 660 200 L 660 300 L 620 300 L 620 360 L 320 360 L 320 260 L 220 260"
    p += flow(path, C["green"], "3s")
    p += state_text(350, 160, "QF 合闸：电源接通", "QF 分闸：电源断开", C["green"], C["red"], dur="6s")
    # show break when off
    p.append(f'<line x1="338" y1="200" x2="362" y2="186" stroke="{C["red"]}" stroke-width="3">'
             f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="6s" repeatCount="indefinite"/></line>')
    p.append(f'<line x1="338" y1="200" x2="362" y2="200" stroke="{C["green"]}" stroke-width="3">'
             f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.48;0.5;0.98;1" dur="6s" repeatCount="indefinite"/></line>')
    p += note(["合闸后电流从 +24V 经 QF/FU 到控制母线，再返回 0V。", "先看保护器件通断，再判断控制母线是否带电。"])
    return p


def w02():
    p = base("W02 熔断器熔断后的回路隔离", "短路/过流使熔体断开，故障支路失电但上游仍可供电")
    p += box(70, 160, 150, 130, "24V 电源", C["red_bg"], C["red"], "上游供电")
    p += term(220, 200, "+")
    p += term(220, 260, "-")
    p += wire(220, 200, 320, 200, C["red"], 2.6)
    p += term(320, 200, "X1")
    p += wire(346, 200, 430, 200, C["red"], 2.6)
    # fuse symbol with blow animation
    p.append(rect(430, 186, 60, 28, C["panel"], C["line"], 1.6, 4))
    p.append(txt(460, 166, "FU2", 17, 700, C["ink"], "middle"))
    p.append(f'<line x1="430" y1="200" x2="490" y2="200" stroke="{C["line"]}" stroke-width="2">'
             f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/></line>')
    p.append(f'<line x1="445" y1="192" x2="475" y2="208" stroke="{C["red"]}" stroke-width="2.5">'
             f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/></line>')
    p.append(f'<text x="460" y="206" font-size="17" font-weight="700" fill="{C["red"]}" text-anchor="middle" opacity="0">X'
             f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/></text>')
    p += wire(490, 200, 600, 200, C["red"], 2.6)
    p += box(600, 150, 170, 110, "故障支路", C["amber_bg"], C["amber"], "过流负载")
    p += wire(770, 200, 800, 200, C["blue"], 2.0)
    p += wire(220, 260, 800, 260, C["blue"], 2.6)
    p += wire(800, 200, 800, 260, C["blue"], 2.0)
    p += box(600, 300, 170, 90, "正常支路", C["green_bg"], C["green"], "其他回路")
    p += wire(346, 200, 346, 345, C["red"], 2.2)
    p += wire(346, 345, 600, 345, C["red"], 2.2)
    p += wire(770, 345, 800, 345, C["blue"], 2.0)
    p += wire(800, 260, 800, 345, C["blue"], 2.0)
    p += dot(346, 200, C["red"]) + dot(800, 260, C["blue"])
    # normal current in healthy branch
    p += flow("M 220 200 L 320 200 L 346 200 L 346 345 L 600 345 L 770 345 L 800 345 L 800 260 L 220 260", C["green"], "3s")
    # fault branch current only before blow
    p.append(f'<path d="M 346 200 L 430 200 L 490 200 L 600 200 L 770 200 L 800 200 L 800 260" fill="none" stroke="{C["red"]}" stroke-width="3" stroke-dasharray="8 10" opacity="0">'
             f'<animate attributeName="opacity" values="0.5;0.5;0;0;0.5" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/>'
             f'<animate attributeName="stroke-dashoffset" from="36" to="0" dur="1s" repeatCount="indefinite"/></path>')
    p += state_text(460, 120, "正常：熔断器导通", "故障：熔断器熔断隔离", C["green"], C["red"], dur="5s")
    p += note(["熔断器熔断后，故障支路断开；上游母线和未经过该熔断器的支路仍可保持供电。", "排查时先看哪一级保护先动作，再定位其下游回路。"])
    return p


def w03():
    p = base("W03 断路器脱扣保护原理", "过载时延时脱扣，短路时电磁快速脱扣，切断故障回路")
    p += box(70, 170, 160, 130, "24V 电源", C["red_bg"], C["red"], "受保护电源")
    p += term(230, 210, "+")
    p += term(230, 270, "-")
    p += wire(230, 210, 340, 210, C["red"], 2.6)
    # breaker body
    p.append(rect(340, 160, 180, 130, C["blue_bg"], C["blue"], 1.8, 10))
    p.append(txt(430, 188, "QF 断路器", 20, 700, C["ink"], "middle"))
    p.append(txt(430, 214, "热脱扣 / 电磁脱扣", 17, 400, C["muted"], "middle"))
    p.append(line(370, 250, 490, 250, C["bus"], 2.6))
    p.append(f'<line x1="430" y1="250" x2="460" y2="228" stroke="{C["red"]}" stroke-width="2.8">'
             f'<animate attributeName="opacity" values="0;0;0;1;1;0" keyTimes="0;0.45;0.5;0.55;0.95;1" dur="6s" repeatCount="indefinite"/></line>')
    p.append(f'<line x1="430" y1="250" x2="460" y2="250" stroke="{C["green"]}" stroke-width="2.8">'
             f'<animate attributeName="opacity" values="1;1;1;0;0;1" keyTimes="0;0.45;0.5;0.55;0.95;1" dur="6s" repeatCount="indefinite"/></line>')
    p += wire(520, 210, 620, 210, C["red"], 2.6)
    p += box(620, 170, 170, 110, "负载回路", C["green_bg"], C["green"], "正常/故障")
    p += wire(790, 225, 830, 225, C["blue"], 2.2)
    p += wire(830, 225, 830, 320, C["blue"], 2.2)
    p += wire(830, 320, 230, 320, C["blue"], 2.4)
    p += wire(230, 270, 230, 320, C["blue"], 2.4)
    # status labels
    p.append(txt(430, 120, "正常运行", 17, 700, C["green"], "middle"))
    p.append(f'<text x="430" y="120" font-size="17" font-weight="700" fill="{C["green"]}" text-anchor="middle">正常运行'
             f'<animate attributeName="opacity" values="1;1;0;0;1" keyTimes="0;0.45;0.5;0.95;1" dur="6s" repeatCount="indefinite"/></text>')
    p.append(f'<text x="430" y="120" font-size="17" font-weight="700" fill="{C["red"]}" text-anchor="middle">故障脱扣'
             f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.45;0.5;0.95;1" dur="6s" repeatCount="indefinite"/></text>')
    p += flow("M 230 210 L 340 210 L 520 210 L 620 210 L 790 225 L 830 225 L 830 320 L 230 320 L 230 270", C["green"], "2.8s")
    p += note(["热脱扣对应过载的延时保护；电磁脱扣对应短路的快速保护。", "脱扣后回路断开，需先排除故障再复位，不能用旁路替代保护。"])
    return p


def w04():
    p = base("W04 24V 电源双回路分段隔离", "分段供电后，单一支路故障不会拖垮全部控制电源")
    p += box(60, 120, 160, 120, "24V 电源", C["red_bg"], C["red"], "主电源")
    p += rail(260, 860, 130, "+24V", C["red"])
    p += rail(260, 860, 380, "0V", C["blue"])
    p += wire(220, 170, 280, 170, C["red"], 2.6); p += wire(280, 170, 280, 130, C["red"], 2.6)
    p += wire(220, 210, 280, 210, C["blue"], 2.6); p += wire(280, 210, 280, 380, C["blue"], 2.6)
    # branch A
    p += breaker(360, 160, "QF-A")
    p += wire(384, 160, 420, 160, C["red"], 2.2); p += wire(420, 160, 420, 130, C["red"], 2.2)
    p += box(430, 190, 150, 110, "控制回路A", C["green_bg"], C["green"], "CPU/IO")
    p += wire(505, 160, 505, 190, C["red"], 2.2); p += wire(505, 300, 505, 380, C["blue"], 2.2)
    # branch B
    p += breaker(640, 160, "QF-B")
    p += wire(664, 160, 700, 160, C["red"], 2.2); p += wire(700, 160, 700, 130, C["red"], 2.2)
    p += box(710, 190, 150, 110, "执行回路B", C["amber_bg"], C["amber"], "阀/接触器")
    p += wire(785, 160, 785, 190, C["red"], 2.2); p += wire(785, 300, 785, 380, C["blue"], 2.2)
    p += dot(280, 130, C["red"]) + dot(420, 130, C["red"]) + dot(700, 130, C["red"]) + dot(505, 380, C["blue"]) + dot(785, 380, C["blue"])
    p += flow("M 280 130 L 420 130 L 420 160 L 505 160 L 505 190 L 505 300 L 505 380 L 280 380 L 280 210", C["green"], "3s")
    # branch B fault/isolated animation
    p.append(f'<path d="M 700 130 L 700 160 L 785 160 L 785 190 L 785 300 L 785 380" fill="none" stroke="{C["amber"]}" stroke-width="3" stroke-dasharray="8 10" opacity="0.45">'
             f'<animate attributeName="opacity" values="0.45;0.45;0;0;0.45" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/>'
             f'<animate attributeName="stroke-dashoffset" from="36" to="0" dur="1s" repeatCount="indefinite"/></path>')
    p.append(f'<text x="760" y="120" font-size="17" font-weight="700" fill="{C["red"]}" text-anchor="middle">B 支路故障后隔离'
             f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/></text>')
    p += note(["A、B 分别受 QF-A/QF-B 保护，支路故障只影响本支路。", "分段让 CPU/通信与执行器供电解耦，便于断电排查。"])
    return p

def w05():
    p = base("W05 启动/停止自保持回路原理", "启动按钮触发线圈，辅助常开触点并联后形成自保持")
    p += rail(80, 840, 110, "L / +24V", C["red"])
    p += rail(80, 840, 360, "N / 0V", C["blue"])
    p += wire(140, 110, 140, 170, C["red"], 2.4)
    p += push_button(200, 170, "SB2 停止", nc=True)
    p += wire(228, 170, 320, 170, C["red"], 2.4)
    p += push_button(360, 170, "SB1 启动", nc=False)
    p += wire(388, 170, 560, 170, C["red"], 2.4)
    p += coil(620, 170, "KM1")
    p += wire(646, 170, 700, 170, C["red"], 2.4); p += wire(700, 170, 700, 360, C["blue"], 2.4)
    # parallel seal-in contact
    p += wire(320, 170, 320, 250, C["red"], 2.2)
    p += wire(320, 250, 360, 250, C["red"], 2.2)
    p += contact(400, 250, label="KM1 常开")
    p += wire(430, 250, 520, 250, C["red"], 2.2)
    p += wire(520, 250, 520, 170, C["red"], 2.2)
    p += dot(320, 170, C["red"]) + dot(520, 170, C["red"]) + dot(700, 360, C["blue"])
    # flow when energized
    p += flow("M 140 110 L 140 170 L 172 170 L 228 170 L 332 170 L 388 170 L 560 170 L 594 170 L 700 170 L 700 360 L 140 360 L 140 110", C["green"], "3s")
    p += state_text(620, 120, "KM1 已吸合并自保持", "KM1 失电：回路断开", C["green"], C["red"], dur="4.8s")
    p += note(["按下启动按钮使 KM1 线圈得电，KM1 常开触点闭合后与启动按钮并联自保持。", "按下停止按钮或失电会断开回路，线圈释放后需重新启动。"])
    return p


def w06():
    p = base("W06 接触器线圈与主触点联动", "控制回路使线圈动作，主回路触点同步通断负载")
    # control circuit
    p.append(txt(140, 95, "控制回路", 17, 700, C["blue"], "middle"))
    p += rail(60, 420, 120, "+24V", C["red"])
    p += rail(60, 420, 340, "0V", C["blue"])
    p += wire(120, 120, 120, 200, C["red"], 2.2)
    p += push_button(170, 200, "启动", nc=False)
    p += wire(198, 200, 290, 200, C["red"], 2.2)
    p += coil(330, 200, "KM1")
    p += wire(356, 200, 390, 200, C["red"], 2.2); p += wire(390, 200, 390, 340, C["blue"], 2.2)
    p += contact(250, 260, label="KM1 辅助")
    p += wire(220, 260, 220, 200, C["red"], 1.8); p += wire(280, 260, 290, 260, C["red"], 1.8); p += wire(290, 260, 290, 200, C["red"], 1.8)
    # main circuit
    p.append(txt(700, 95, "负载回路（低压原理）", 17, 700, C["blue"], "middle"))
    p += box(520, 140, 120, 200, "电源回路", C["red_bg"], C["red"], "受控电源")
    p += box(760, 160, 120, 160, "负载", C["green_bg"], C["green"], "示意")
    p += wire(640, 180, 700, 180, C["red"], 2.6)
    p += contact(730, 180, label="KM1 主触点")
    p += wire(760, 180, 760, 180, C["red"], 2.6)
    p += wire(640, 260, 700, 260, C["blue"], 2.6)
    p += contact(730, 260, label="KM1 主触点")
    p += wire(760, 260, 760, 260, C["blue"], 2.6)
    # coupling arrow
    p += arrow(410, 200, 500, 200, C["amber"], 2.0)
    p.append(txt(455, 188, "线圈驱动", 17, 500, C["amber"], "middle"))
    p += flow("M 120 120 L 120 200 L 142 200 L 198 200 L 304 200 L 356 200 L 390 200 L 390 340 L 120 340 L 120 120", C["green"], "3s")
    p += flow("M 640 180 L 700 180 L 760 180", C["green"], "1.8s")
    p += flow("M 640 260 L 700 260 L 760 260", C["green"], "1.8s")
    p += note(["线圈得电后，辅助触点与主触点同步动作；图中负载回路仅为通断原理示意。", "实际主回路需按设备与规范配置保护、隔离与接地，不可照此直接施工。"])
    return p


def w07():
    p = base("W07 直流线圈续流二极管原理", "线圈断电时续流二极管提供泄放路径，抑制反向尖峰")
    p += rail(80, 840, 120, "+24V", C["red"])
    p += rail(80, 840, 360, "0V", C["blue"])
    p += wire(160, 120, 160, 200, C["red"], 2.4)
    p += contact(220, 200, label="Q1 输出")
    p += wire(250, 200, 420, 200, C["red"], 2.4)
    p += coil(470, 200, "YV")
    p += wire(496, 200, 560, 200, C["red"], 2.4); p += wire(560, 200, 560, 360, C["blue"], 2.4)
    # diode around coil
    p += wire(420, 200, 420, 280, C["red"], 1.8)
    p += wire(420, 280, 360, 280, C["muted"], 1.8)
    p.append(line(360, 268, 360, 292, C["red"], 2.2))
    p.append(f'<polygon points="360,280 378,268 378,292" fill="{C["panel"]}" stroke="{C["red"]}" stroke-width="1.6"/>')
    p += wire(378, 280, 560, 280, C["muted"], 1.8)
    p += wire(560, 280, 560, 200, C["muted"], 1.8)
    p.append(txt(390, 310, "续流二极管", 17, 600, C["red"]))
    p += dot(420, 200, C["red"]) + dot(560, 200, C["blue"]) + dot(560, 360, C["blue"])
    p += flow("M 160 120 L 160 200 L 190 200 L 250 200 L 420 200 L 444 200 L 496 200 L 560 200 L 560 360 L 160 360 L 160 120", C["green"], "2.8s")
    # flyback loop appears when off
    p.append(f'<path d="M 420 200 L 420 280 L 378 280 L 360 280 L 420 280 L 560 280 L 560 200 L 496 200 L 444 200 Z" fill="none" stroke="{C["amber"]}" stroke-width="2.5" stroke-dasharray="6 6" opacity="0">'
             f'<animate attributeName="opacity" values="0;0;0.8;0.8;0" keyTimes="0;0.48;0.5;0.98;1" dur="4.8s" repeatCount="indefinite"/></path>')
    p += state_text(300, 140, "导通：电流驱动线圈", "关断：二极管续流泄放", C["green"], C["amber"], dur="4.8s")
    p += note(["线圈关断时电感试图维持电流，续流二极管给电流提供闭合路径。", "二极管方向必须正确：导通方向不应把电源短路。"])
    return p


def w08():
    p = base("W08 继电器触点抑制原理（RC 吸收示意）", "RC 吸收器跨在线圈两端，降低触点分断时的电压尖峰")
    p += box(80, 170, 180, 120, "控制电源", C["red_bg"], C["red"], "低压回路示意")
    p += term(260, 200, "L")
    p += term(260, 260, "N")
    p += wire(260, 200, 360, 200, C["red"], 2.4)
    p += contact(400, 200, label="K1 触点")
    p += wire(430, 200, 560, 200, C["red"], 2.4)
    p += coil(610, 200, "KM")
    p += wire(636, 200, 700, 200, C["red"], 2.4); p += wire(700, 200, 700, 260, C["blue"], 2.4)
    p += wire(700, 260, 260, 260, C["blue"], 2.4)
    # RC snubber
    p += wire(560, 200, 560, 300, C["muted"], 1.8)
    p.append(rect(545, 300, 30, 24, C["panel"], C["amber"], 1.4, 2))
    p.append(txt(600, 318, "R", 17, 700, C["amber"]))
    p.append(line(548, 340, 572, 340, C["amber"], 2)); p.append(line(548, 348, 572, 348, C["amber"], 2))
    p.append(txt(600, 352, "C", 17, 700, C["amber"]))
    p += wire(560, 348, 560, 390, C["muted"], 1.8)
    p += wire(560, 390, 700, 390, C["muted"], 1.8); p += wire(700, 390, 700, 260, C["muted"], 1.8)
    p.append(txt(500, 402, "RC 吸收器跨接线圈", 17, 500, C["muted"]))
    p += flow("M 260 200 L 360 200 L 430 200 L 560 200 L 584 200 L 636 200 L 700 200 L 700 260 L 260 260", C["green"], "3s")
    p += note(["交流线圈关断时，RC 吸收器为高频尖峰提供旁路，减轻触点电弧。", "RC 参数需按负载与手册选型；不得随意短接保护元件。"])
    return p

def w09():
    p = base("W09 电源反接保护二极管原理", "正确极性时导通；反接时二极管阻断，保护后级电路")
    p += box(70, 170, 170, 130, "DC 输入", C["red_bg"], C["red"], "可能误接")
    p += term(240, 200, "+")
    p += term(240, 270, "-")
    p += wire(240, 200, 360, 200, C["red"], 2.6)
    # diode
    p.append(line(360, 188, 360, 212, C["blue"], 2.4))
    p.append(f'<polygon points="360,200 385,188 385,212" fill="{C["panel"]}" stroke="{C["blue"]}" stroke-width="1.8"/>')
    p.append(txt(372, 170, "反接保护", 17, 600, C["blue"], "middle"))
    p += wire(385, 200, 520, 200, C["red"], 2.6)
    p += box(520, 170, 200, 120, "后级控制电路", C["green_bg"], C["green"], "PLC/模块")
    p += wire(720, 240, 760, 240, C["blue"], 2.4); p += wire(760, 240, 760, 320, C["blue"], 2.4)
    p += wire(760, 320, 240, 320, C["blue"], 2.4); p += wire(240, 270, 240, 320, C["blue"], 2.4)
    p += dot(760, 320, C["blue"])
    # correct polarity flow
    p += flow("M 240 200 L 360 200 L 385 200 L 520 200 L 720 240 L 760 240 L 760 320 L 240 320 L 240 270", C["green"], "2.8s")
    p += state_text(420, 120, "极性正确：允许供电", "反接：二极管阻断", C["green"], C["red"], dur="5s")
    # reverse indicator
    p.append(f'<text x="150" y="150" font-size="17" font-weight="700" fill="{C["red"]}" text-anchor="middle" opacity="0">+ / - 接反'
             f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/></text>')
    p += note(["串联保护二极管在反接时阻断电流，避免后级电路被反向电压损坏。", "该方式会带来正向压降；选型时需考虑电流与发热。"])
    return p


def w10():
    p = base("W10 直流电源并联去耦/缓冲原理", "负载突变时电容补充瞬时电流，减小母线电压跌落")
    p += box(70, 160, 170, 140, "24V 电源", C["red_bg"], C["red"], "DC 输出")
    p += term(240, 200, "+")
    p += term(240, 260, "-")
    p += rail(300, 820, 140, "+24V 母线", C["red"])
    p += rail(300, 820, 340, "0V 母线", C["blue"])
    p += wire(240, 200, 320, 200, C["red"], 2.6); p += wire(320, 200, 320, 140, C["red"], 2.6)
    p += wire(240, 260, 320, 260, C["blue"], 2.6); p += wire(320, 260, 320, 340, C["blue"], 2.6)
    # capacitor
    p += wire(470, 140, 470, 210, C["red"], 2.0)
    p.append(line(455, 210, 485, 210, C["amber"], 2.6)); p.append(line(455, 222, 485, 222, C["amber"], 2.6))
    p += wire(470, 222, 470, 340, C["blue"], 2.0)
    p.append(txt(500, 220, "C 缓冲", 17, 600, C["amber"]))
    # load
    p += box(640, 190, 160, 110, "脉冲负载", C["green_bg"], C["green"], "电磁阀/模块")
    p += wire(700, 140, 700, 190, C["red"], 2.2); p += wire(700, 300, 700, 340, C["blue"], 2.2)
    p += dot(320, 140, C["red"]) + dot(470, 140, C["red"]) + dot(700, 140, C["red"]) + dot(320, 340, C["blue"]) + dot(470, 340, C["blue"]) + dot(700, 340, C["blue"])
    # supply flow
    p += flow("M 240 200 L 320 200 L 320 140 L 700 140 L 700 190", C["green"], "2.4s")
    # capacitor discharge pulse
    p.append(f'<path d="M 470 210 L 470 140 L 700 140 L 700 190" fill="none" stroke="{C["amber"]}" stroke-width="3" stroke-dasharray="8 8" opacity="0">'
             f'<animate attributeName="opacity" values="0;0;0.9;0;0" keyTimes="0;0.45;0.55;0.7;1" dur="4s" repeatCount="indefinite"/></path>')
    p += state_text(560, 100, "负载突变：电容补电流", "稳态：电源供电", C["amber"], C["green"], dur="4s")
    p += note(["负载突然吸电时，靠近负载的电容可短时补充电流，缓解电压跌落。", "电容只能缓冲瞬态，不能替代容量足够的电源和正确分段。"])
    return p


def w11():
    p = base("W11 PNP 传感器到 PLC 输入的接线原理", "PNP 输出在导通时提供 +24V，PLC 漏型输入检测到高电平")
    p += box(60, 150, 210, 170, "PNP 传感器", C["green_bg"], C["green"], "三线")
    p += term(270, 190, "BN")
    p += term(270, 240, "BK")
    p += term(270, 290, "BU")
    p += box(560, 140, 260, 210, "PLC DI（漏型）", C["blue_bg"], C["blue"], "公共端接 0V")
    p += term(560, 190, "L+")
    p += term(560, 240, "I1")
    p += term(560, 320, "M")
    p += rail(40, 860, 100, "+24V", C["red"])
    p += rail(40, 860, 390, "0V", C["blue"])
    p += wire(270, 190, 420, 190, C["red"], 2.4); p += wire(420, 190, 420, 100, C["red"], 2.4)
    p += wire(270, 240, 534, 240, C["green"], 2.8, "信号 BK", 410, 230)
    p += wire(270, 290, 420, 290, C["blue"], 2.4); p += wire(420, 290, 420, 390, C["blue"], 2.4)
    p += wire(534, 190, 500, 190, C["red"], 2.2); p += wire(500, 190, 500, 100, C["red"], 2.2)
    p += wire(534, 320, 534, 390, C["blue"], 2.4)
    p += dot(420, 100, C["red"]) + dot(500, 100, C["red"]) + dot(420, 390, C["blue"]) + dot(534, 390, C["blue"])
    p += flow("M 420 100 L 420 190 L 270 190 L 270 240 L 534 240 L 534 320 L 534 390", C["green"], "2.8s")
    p += state_text(430, 150, "导通：I1 得到 +24V", "断开：I1 无有效信号", C["green"], C["muted"], dur="4.8s")
    p += note(["PNP 导通时输出 +24V，电流流入 PLC 输入点。", "PLC 公共端接 0V 为漏型输入，匹配 PNP。"])
    return p


def w12():
    p = base("W12 NPN 传感器到 PLC 输入的接线原理", "NPN 输出在导通时下拉到 0V，PLC 源型输入检测到低电平")
    p += box(60, 150, 210, 170, "NPN 传感器", C["amber_bg"], C["amber"], "三线")
    p += term(270, 190, "BN")
    p += term(270, 240, "BK")
    p += term(270, 290, "BU")
    p += box(560, 140, 260, 210, "PLC DI（源型）", C["blue_bg"], C["blue"], "公共端接 +24V")
    p += term(560, 190, "L+")
    p += term(560, 240, "I2")
    p += term(560, 320, "M")
    p += rail(40, 860, 100, "+24V", C["red"])
    p += rail(40, 860, 390, "0V", C["blue"])
    p += wire(270, 190, 420, 190, C["red"], 2.4); p += wire(420, 190, 420, 100, C["red"], 2.4)
    p += wire(270, 240, 534, 240, C["amber"], 2.8, "信号 BK", 410, 230)
    p += wire(270, 290, 420, 290, C["blue"], 2.4); p += wire(420, 290, 420, 390, C["blue"], 2.4)
    p += wire(534, 190, 534, 100, C["red"], 2.4)
    p += wire(534, 320, 534, 390, C["blue"], 2.2)
    p += dot(420, 100, C["red"]) + dot(534, 100, C["red"]) + dot(420, 390, C["blue"]) + dot(534, 390, C["blue"])
    p += flow("M 534 100 L 534 190 L 534 240 L 270 240 L 270 290 L 420 290 L 420 390", C["amber"], "2.8s")
    p += state_text(430, 150, "导通：I2 被下拉到 0V", "断开：I2 无下拉通路", C["green"], C["muted"], dur="4.8s")
    p += note(["NPN 导通时将输入点拉到 0V，电流从 PLC 输入流出到传感器。", "PLC 公共端接 +24V 为源型输入，匹配 NPN。"])
    return p

def w13():
    p = base("W13 继电器输出驱动直流负载原理", "继电器触点闭合时外部电源经负载回路，断开时回路隔离")
    p += box(70, 150, 240, 180, "PLC 继电器输出", C["blue_bg"], C["blue"], "COM / Q0")
    p += term(310, 200, "COM")
    p += term(310, 280, "Q0")
    p += box(560, 170, 180, 120, "直流负载", C["green_bg"], C["green"], "指示灯/阀")
    p += term(560, 200, "+")
    p += term(560, 260, "-")
    p += rail(40, 860, 100, "+24V 外部", C["red"])
    p += rail(40, 860, 380, "0V 外部", C["blue"])
    p += wire(310, 200, 430, 200, C["red"], 2.4); p += wire(430, 200, 430, 100, C["red"], 2.4)
    p += wire(310, 280, 360, 280, C["red"], 2.2)
    p += contact(400, 280, label="Q0 触点")
    p += wire(430, 280, 534, 200, C["green"], 2.6)
    p += wire(534, 260, 534, 380, C["blue"], 2.4)
    p += dot(430, 100, C["red"]) + dot(534, 380, C["blue"])
    p += flow("M 430 100 L 430 200 L 310 200 L 310 280 L 370 280 L 430 280 L 534 200 L 560 200 L 560 260 L 534 260 L 534 380", C["green"], "3s")
    p += state_text(400, 140, "Q0 闭合：负载得电", "Q0 断开：负载失电", C["green"], C["red"], dur="4.8s")
    p += note(["继电器触点作为隔离开关，负载使用外部电源。", "感性负载要加抑制器件，避免触点电弧损伤。"])
    return p


def w14():
    p = base("W14 晶体管输出驱动与负载回路", "晶体管输出按极性驱动 DC 负载，电流路径必须闭合")
    p += box(70, 140, 250, 220, "PLC 晶体管输出", C["blue_bg"], C["blue"], "源型示例")
    p += term(320, 190, "L+")
    p += term(320, 250, "Q1")
    p += term(320, 320, "M")
    p += box(590, 180, 170, 120, "DC 负载", C["amber_bg"], C["amber"], "电磁阀/灯")
    p += term(590, 210, "+")
    p += term(590, 270, "-")
    p += rail(40, 860, 100, "+24V", C["red"])
    p += rail(40, 860, 390, "0V", C["blue"])
    p += wire(320, 190, 430, 190, C["red"], 2.4); p += wire(430, 190, 430, 100, C["red"], 2.4)
    p += wire(320, 250, 564, 210, C["green"], 2.8, "Q1 导通", 440, 220)
    p += wire(564, 270, 564, 390, C["blue"], 2.4)
    p += wire(320, 320, 320, 390, C["blue"], 2.4)
    p += dot(430, 100, C["red"]) + dot(564, 390, C["blue"]) + dot(320, 390, C["blue"])
    p += flow("M 430 100 L 430 190 L 320 190 L 320 250 L 564 210 L 590 210 L 590 270 L 564 270 L 564 390", C["green"], "2.6s")
    p += state_text(470, 150, "Q1 ON：电流流向负载", "Q1 OFF：无驱动电流", C["green"], C["red"], dur="4.8s")
    p += note(["晶体管输出有极性与类型（源型/漏型）限制，必须与负载接法匹配。", "感性负载仍需续流/抑制措施，不能只看输出点能否点亮。"])
    return p


def w15():
    p = base("W15 保护接地 PE 汇流原理", "金属外壳与设备 PE 端汇入 PE 铜排，形成故障泄放通路")
    p += box(420, 110, 140, 70, "PE 铜排", C["green_bg"], C["green"], "柜内汇流")
    p += wire(490, 110, 490, 70, C["green"], 2.8)
    p += ground(490, 70, "总接地")
    p += box(90, 240, 150, 90, "PLC 外壳/PE", C["blue_bg"], C["blue"])
    p += box(300, 240, 150, 90, "电源 PE", C["blue_bg"], C["blue"])
    p += box(510, 240, 150, 90, "变频器 PE", C["blue_bg"], C["blue"])
    p += box(700, 240, 150, 90, "柜门 PE", C["blue_bg"], C["blue"])
    for x in [165, 375, 585, 775]:
        p += wire(x, 240, 490, 180, C["green"], 2.2)
    p += dot(490, 180, C["green"])
    # fault current animation
    p.append(f'<path d="M 585 240 L 490 180 L 490 110 L 490 70" fill="none" stroke="{C["amber"]}" stroke-width="3" stroke-dasharray="8 10" opacity="0">'
             f'<animate attributeName="opacity" values="0;0;0.9;0.9;0" keyTimes="0;0.48;0.5;0.95;1" dur="5s" repeatCount="indefinite"/>'
             f'<animate attributeName="stroke-dashoffset" from="36" to="0" dur="1s" repeatCount="indefinite"/></path>')
    p += state_text(700, 150, "故障时泄放到 PE", "正常时无故障电流", C["amber"], C["muted"], dur="5s")
    p += note(["PE 的作用是把故障电位导入地，不是替代正常工作回路的 N/0V。", "设备 PE 端应分别汇到 PE 铜排，避免串接导致失效。"])
    return p


def w16():
    p = base("W16 屏蔽层单端接地原理", "屏蔽层一端接地泄放干扰，避免两端接地形成地环流")
    p += box(70, 170, 180, 130, "现场变送器", C["green_bg"], C["green"], "信号源")
    p += box(640, 170, 200, 130, "控制柜/PLC", C["blue_bg"], C["blue"], "模拟量输入")
    p += wire(250, 210, 640, 210, C["amber"], 2.4, "信号 +", 450, 200)
    p += wire(250, 260, 640, 260, C["blue"], 2.4, "信号 -", 450, 278)
    p.append(rect(280, 180, 330, 110, "none", C["muted"], 1.8, 16, 'stroke-dasharray="8 5"'))
    p.append(txt(445, 175, "屏蔽层", 17, 600, C["muted"], "middle"))
    # grounded at cabinet end
    p += wire(610, 290, 700, 290, C["muted"], 1.8, "", 0, 0, "middle", "6 4")
    p += wire(700, 290, 700, 330, C["muted"], 1.8)
    p += ground(700, 330, "柜端 PE")
    # not grounded at field
    p.append(line(280, 290, 240, 290, C["muted"], 1.8, 'stroke-dasharray="6 4"'))
    p.append(txt(225, 294, "不接地", 17, 600, C["red"]))
    p.append(txt(255, 280, "×", 20, 700, C["red"], "middle"))
    # noise current to ground
    p.append(f'<path d="M 350 180 L 610 180 L 610 290 L 700 290 L 700 330" fill="none" stroke="{C["amber"]}" stroke-width="2.5" stroke-dasharray="6 6" opacity="0.2">'
             f'<animate attributeName="opacity" values="0.1;0.8;0.1" dur="2.4s" repeatCount="indefinite"/></path>')
    p += note(["屏蔽层单端接地可把干扰电荷导入地，减少信号耦合。", "两端接地可能形成地环流，反而把干扰引入模拟量回路。"])
    return p

def w17():
    p = base("W17 24V 控制回路电源分段与故障隔离", "公共电源经分段保护后分别供给 I/O 与执行器")
    p += box(60, 140, 170, 130, "24V 电源", C["red_bg"], C["red"], "主输出")
    p += rail(280, 860, 130, "+24V", C["red"])
    p += rail(280, 860, 370, "0V", C["blue"])
    p += wire(230, 180, 280, 180, C["red"], 2.6); p += wire(280, 180, 280, 130, C["red"], 2.6)
    p += wire(230, 230, 280, 230, C["blue"], 2.6); p += wire(280, 230, 280, 370, C["blue"], 2.6)
    # segment 1
    p += fuse(360, 160, "FU1")
    p += wire(340, 160, 340, 130, C["red"], 2.2)
    p += wire(380, 160, 430, 160, C["red"], 2.2); p += wire(430, 160, 430, 130, C["red"], 2.2)
    p += box(430, 200, 150, 100, "I/O/CPU 段", C["green_bg"], C["green"])
    p += wire(505, 160, 505, 200, C["red"], 2.2); p += wire(505, 300, 505, 370, C["blue"], 2.2)
    # segment 2
    p += fuse(640, 160, "FU2")
    p += wire(620, 160, 620, 130, C["red"], 2.2)
    p += wire(660, 160, 700, 160, C["red"], 2.2); p += wire(700, 160, 700, 130, C["red"], 2.2)
    p += box(700, 200, 150, 100, "阀/电机段", C["amber_bg"], C["amber"])
    p += wire(775, 160, 775, 200, C["red"], 2.2); p += wire(775, 300, 775, 370, C["blue"], 2.2)
    p += dot(280, 130, C["red"]) + dot(430, 130, C["red"]) + dot(700, 130, C["red"]) + dot(505, 370, C["blue"]) + dot(775, 370, C["blue"])
    p += flow("M 280 130 L 430 130 L 430 160 L 505 160 L 505 200 L 505 300 L 505 370 L 280 370 L 280 230", C["green"], "3s")
    p.append(f'<path d="M 700 130 L 700 160 L 775 160 L 775 200 L 775 300 L 775 370" fill="none" stroke="{C["amber"]}" stroke-width="3" stroke-dasharray="8 10" opacity="0.45">'
             f'<animate attributeName="opacity" values="0.45;0.45;0;0;0.45" keyTimes="0;0.48;0.5;0.98;1" dur="5s" repeatCount="indefinite"/></path>')
    p += note(["每段电源独立保护：执行段短路时，优先保住控制/CPU 段。", "分段标识应与端子号和电气图一致，便于断电排查。"])
    return p


def w18():
    p = base("W18 端子排跨接与回路隔离", "跨接条用于同电位分配，隔离片/断开点用于检修隔离")
    p += box(90, 130, 740, 220, "端子排 X1（原理示意）", C["panel"], C["line"], "同电位/隔离点")
    labels = ["+24V", "+24V", "+24V", "隔离", "负载A", "负载B", "0V", "0V"]
    for i, lab in enumerate(labels):
        x = 140 + i * 82
        col = C["red"] if "+24V" in lab else C["blue"] if "0V" in lab else C["amber"] if lab == "隔离" else C["green"]
        p.append(rect(x - 28, 200, 56, 90, C["blue_bg"] if "负载" in lab else C["panel"], col, 1.6, 6))
        p.append(txt(x, 188, f"X1:{i+1}", 17, 700, C["ink"], "middle"))
        p.append(txt(x, 250, lab, 17, 700, col, "middle"))
        p.append(line(x, 200, x, 160, col, 2))
        p.append(line(x, 290, x, 320, col, 2))
    # jumper +24V
    p.append(rect(112, 296, 164, 12, C["red"], C["red"], 0, 3))
    p.append(txt(194, 326, "跨接条（同电位）", 17, 600, C["red"], "middle"))
    # isolation gap
    p.append(txt(386, 326, "可断开隔离点", 17, 600, C["amber"], "middle"))
    p.append(f'<line x1="386" y1="160" x2="386" y2="320" stroke="{C["amber"]}" stroke-width="2" stroke-dasharray="5 4">'
             f'<animate attributeName="opacity" values="0.2;1;0.2" dur="2s" repeatCount="indefinite"/></line>')
    # 0V jumper
    p.append(rect(604, 296, 82, 12, C["blue"], C["blue"], 0, 3))
    p += note(["跨接条只用于明确的同电位端子，不可跨接不同电位。", "隔离点/断开端子用于检修时安全断开支路，避免误带电。"])
    return p


def w19():
    p = base("W19 继电器线圈浪涌抑制与触点保护", "线圈并联抑制器，减少触点断开时的电弧与干扰")
    p += box(80, 150, 200, 170, "控制触点", C["blue_bg"], C["blue"], "开关/PLC输出")
    p += term(280, 200, "COM")
    p += term(280, 280, "NO")
    p += wire(280, 200, 380, 200, C["red"], 2.4)
    p += wire(380, 200, 380, 140, C["red"], 2.2); p += wire(380, 140, 760, 140, C["red"], 2.2)
    p += wire(280, 280, 360, 280, C["red"], 2.2)
    p += contact(400, 280, label="控制触点")
    p += wire(430, 280, 560, 280, C["red"], 2.4)
    p += coil(610, 280, "KA")
    p += wire(636, 280, 760, 280, C["blue"], 2.4); p += wire(760, 280, 760, 140, C["blue"], 0) # visual only
    p += wire(760, 280, 760, 340, C["blue"], 2.2); p += wire(760, 340, 520, 340, C["blue"], 2.2); p += wire(520, 340, 520, 380, C["blue"], 2.2)
    p += ground(520, 380, "0V 参考")
    # suppressor across coil
    p += wire(560, 280, 560, 230, C["muted"], 1.8)
    p.append(rect(548, 206, 24, 24, C["panel"], C["amber"], 1.4, 2))
    p.append(txt(590, 224, "抑制器", 17, 600, C["amber"]))
    p += wire(572, 218, 660, 218, C["muted"], 1.8)
    p += wire(660, 218, 660, 280, C["muted"], 1.8)
    p += flow("M 380 140 L 760 140 L 760 280 L 636 280 L 584 280 L 430 280 L 370 280 L 280 280 L 280 200 L 380 200 L 380 140", C["green"], "3.2s")
    p += note(["线圈是感性负载，断开时会产生浪涌；抑制器把能量限制在局部回路。", "抑制器件类型要与直流/交流、电压等级匹配。"])
    return p


def w20():
    p = base("W20 控制电源失电后的安全释放路径", "失电使线圈回路断开，执行元件返回安全状态（原理示意）")
    p += rail(80, 840, 110, "+24V", C["red"])
    p += rail(80, 840, 370, "0V", C["blue"])
    p += wire(150, 110, 150, 180, C["red"], 2.4)
    p += breaker(190, 180, "QF")
    p += wire(214, 180, 300, 180, C["red"], 2.4)
    p += push_button(340, 180, "急停触点", nc=True)
    p += wire(368, 180, 520, 180, C["red"], 2.4)
    p += coil(570, 180, "KM1")
    p += wire(596, 180, 680, 180, C["red"], 2.4); p += wire(680, 180, 680, 370, C["blue"], 2.4)
    # load branch showing de-energized state
    p += box(700, 170, 150, 120, "执行元件", C["green_bg"], C["green"], "失电释放")
    p += wire(680, 230, 700, 230, C["blue"], 2.0)
    p += flow("M 150 110 L 150 180 L 166 180 L 214 180 L 312 180 L 368 180 L 544 180 L 596 180 L 680 180 L 680 370 L 150 370 L 150 110", C["green"], "3s")
    p += state_text(430, 130, "供电正常：允许受控得电", "断电/急停：回路断开并释放", C["green"], C["red"], dur="6s")
    # show open break in off state
    p.append(f'<line x1="328" y1="180" x2="352" y2="166" stroke="{C["red"]}" stroke-width="3">'
             f'<animate attributeName="opacity" values="0;0;1;1;0" keyTimes="0;0.48;0.5;0.98;1" dur="6s" repeatCount="indefinite"/></line>')
    p += note(["急停触点断开或电源失电后，控制线圈失电，执行元件回到释放状态。", "本图仅表达断电释放原理，不包含具体安全等级/冗余回路设计。"])
    return p


DIAGRAMS = [
    ("wire-w01.svg", w01),
    ("wire-w02.svg", w02),
    ("wire-w03.svg", w03),
    ("wire-w04.svg", w04),
    ("wire-w05.svg", w05),
    ("wire-w06.svg", w06),
    ("wire-w07.svg", w07),
    ("wire-w08.svg", w08),
    ("wire-w09.svg", w09),
    ("wire-w10.svg", w10),
    ("wire-w11.svg", w11),
    ("wire-w12.svg", w12),
    ("wire-w13.svg", w13),
    ("wire-w14.svg", w14),
    ("wire-w15.svg", w15),
    ("wire-w16.svg", w16),
    ("wire-w17.svg", w17),
    ("wire-w18.svg", w18),
    ("wire-w19.svg", w19),
    ("wire-w20.svg", w20),
]


def main():
    for name, fn in DIAGRAMS:
        p = fn()
        save(name, p, OUT, min_font=MF)
    print(f"total {len(DIAGRAMS)}")


if __name__ == "__main__":
    main()
