# -*- coding: utf-8 -*-
"""共用 SVG 绘制工具：生成与本书既有动画风格一致的原创插图。"""
import html
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ASSETS = os.path.join(ROOT, "manuscript", "assets")
LAD_DIR = os.path.join(ASSETS, "lad")
ANIM_DIR = os.path.join(ASSETS, "animations")
os.makedirs(LAD_DIR, exist_ok=True)
os.makedirs(ANIM_DIR, exist_ok=True)

C = {
    "ink": "var(--k-ink)",
    "muted": "var(--k-muted)",
    "line": "var(--k-line)",
    "bus": "var(--k-bus)",
    "blue": "var(--k-blue)",
    "blue_bg": "var(--k-blue-bg)",
    "green": "var(--k-green)",
    "green_bg": "var(--k-green-bg)",
    "amber": "var(--k-amber)",
    "amber_bg": "var(--k-amber-bg)",
    "red": "var(--k-red)",
    "red_bg": "var(--k-red-bg)",
    "panel": "var(--k-panel)",
    "border": "var(--k-border)",
}

import re as _re

# 生成器与旧图迁移共用的唯一一张色表：把散落的硬编码色值映射到主题变量。
# 淡版强调边框从主题强调色派生（见 _THEME 的 *-soft），不钉死浅色值。
_MAP = {
        "#ffffff": "var(--k-bg)", "#f8fafc": C["panel"], "#f1f5f9": C["panel"], "#eef2f7": C["panel"],
        "#f9fafb": C["panel"], "#f3f4f6": C["panel"], "#eef2ff": C["blue_bg"], "#e0e7ff": C["blue_bg"],
        "#dbeafe": C["blue_bg"], "#dcfce7": C["green_bg"], "#bbf7d0": C["green_bg"],
        "#fef3c7": C["amber_bg"], "#fee2e2": C["red_bg"],
        "#fef2f2": C["red_bg"], "#f0fdf4": C["green_bg"],
        "#1f2937": C["ink"], "#5b6472": C["muted"], "#475569": C["line"], "#1e293b": C["bus"],
        "#2563eb": C["blue"], "#15803d": C["green"], "#b45309": C["amber"], "#b91c1c": C["red"],
        "#16a34a": C["green"], "#6366f1": C["blue"],
        "#cbd5e1": C["border"], "#e2e8f0": C["border"],
        # 淡版强调边框：从主题强调色派生，不再钉死浅色值。
        "#94a3b8": "var(--k-blue-soft)", "#93c5fd": "var(--k-blue-soft)",
        "#64748b": C["muted"], "#a5b4fc": C["blue"], "#bfdbfe": C["blue"], "#d97706": C["amber"],
        "#86efac": "var(--k-green-soft)", "#fcd34d": "var(--k-amber-soft)", "#fca5a5": "var(--k-red-soft)",
}
_ATTR = _re.compile(r'\b(fill|stroke)="(#[0-9a-fA-F]{6})"')
MIN_FONT = 14.0
ATLAS_WIDTH = 920
ATLAS_MIN_FONT = 17.0
_SIZE = _re.compile(r'font-size="([0-9.]+)"')


def fix_colors(seg):
    """fill/stroke 字面色 → 主题变量；字号下限 MIN_FONT。对 <style> 块外的片段调用。"""
    seg = _ATTR.sub(lambda m: f'{m.group(1)}="{_MAP.get(m.group(2).lower(), m.group(2))}"', seg)
    return _SIZE.sub(lambda m: f'font-size="{max(float(m.group(1)), MIN_FONT)}"', seg)

# 插图在构建时由 hooks.py 内联进页面，直接消费 mkdocs-material 的主题变量，
# 随站点主题切换按钮（[data-md-color-scheme]）变化；强调色按浅/深两套分别给定。
_THEME = """
<style>
  figure.fig svg {
    --k-ink:var(--md-default-fg-color);
    --k-muted:color-mix(in srgb, var(--md-default-fg-color) 80%, var(--md-default-bg-color));
    --k-line:var(--md-default-fg-color--light); --k-bus:var(--md-default-fg-color);
    --k-panel:var(--md-default-bg-color);
    --k-border:color-mix(in srgb, var(--md-default-fg-color) 60%, var(--md-default-bg-color));
    --k-bg:var(--md-default-bg-color);
    --k-blue-soft:color-mix(in srgb, var(--k-blue) 55%, var(--md-default-fg-color--light));
    --k-green-soft:color-mix(in srgb, var(--k-green) 55%, var(--md-default-fg-color--light));
    --k-amber-soft:color-mix(in srgb, var(--k-amber) 60%, var(--md-default-fg-color--light));
    --k-red-soft:color-mix(in srgb, var(--k-red) 55%, var(--md-default-fg-color--light));
    --k-blue:#1d4ed8; --k-blue-bg:#dbeafe;
    --k-green:#166534; --k-green-bg:#dcfce7;
    --k-amber:#92400e; --k-amber-bg:#fef3c7;
    --k-red:#991b1b; --k-red-bg:#fee2e2;
  }
  [data-md-color-scheme="slate"] figure.fig svg {
    --k-muted:color-mix(in srgb, var(--md-default-fg-color) 95%, var(--md-default-bg-color));
    --k-border:color-mix(in srgb, var(--md-default-fg-color) 75%, var(--md-default-bg-color));
    --k-blue:#93c5fd; --k-blue-bg:#1e3a5f;
    --k-green:#4ade80; --k-green-bg:#14532d;
    --k-amber:#fbbf24; --k-amber-bg:#78350f;
    --k-red:#fca5a5; --k-red-bg:#7f1d1d;
  }
</style>
""".strip()


def esc(s):
    return html.escape(str(s), quote=False)



def txt(x, y, s, size: float = 12, weight=400, fill=None, anchor="start", extra=""):
    fill = fill or C["ink"]
    size = max(size, MIN_FONT)
    return (f'<text x="{x}" y="{y}" font-size="{size}" font-weight="{weight}" '
            f'fill="{fill}" text-anchor="{anchor}" {extra}>{esc(s)}</text>')


def header(w, h, title, desc):
    return [
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" '
        f'viewBox="0 0 {w} {h}" role="img" aria-labelledby="ttl dsc" '
        'font-family="\'PingFang SC\',\'Noto Sans SC\',\'Microsoft YaHei\',\'Source Han Sans SC\',\'Segoe UI\',system-ui,sans-serif">',
        _THEME,
        f'  <title id="ttl">{esc(title)}</title>',
        f'  <desc id="dsc">{esc(desc)}</desc>',
    ]


def save(name, parts, folder=None, min_font=None):
    folder = folder or ANIM_DIR
    # parts[0] 是 <svg …>，parts[1] 是 <style> 色板块，二者均不参与替换。
    parts = parts[:2] + [fix_colors(p) for p in parts[2:]]
    if min_font is not None:
        floor = float(min_font)
        parts = parts[:2] + [_SIZE.sub(
            lambda m: f'font-size="{max(float(m.group(1)), floor)}"', p)
            for p in parts[2:]]
    parts.append("</svg>")
    path = os.path.join(folder, name)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(parts) + "\n")
    print("wrote", os.path.relpath(path, ROOT))


def rect(x, y, w, h, fill=None, stroke=None, sw=1.2, rx=6, extra=""):
    fill = fill or C["panel"]
    stroke = stroke or C["border"]
    return (f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" '
            f'fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {extra}/>')


def line(x1, y1, x2, y2, color=None, sw: float = 2, extra=""):
    color = color or C["line"]
    return f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="{color}" stroke-width="{sw}" {extra}/>'


def flow_dash(d, dur="3s", color=None, sw: float = 3, begin="0s"):
    color = color or C["green"]
    return (f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{sw}" '
            f'stroke-dasharray="10 14" stroke-linecap="round" opacity="0.92">'
            f'<animate attributeName="stroke-dashoffset" from="48" to="0" '
            f'dur="{dur}" begin="{begin}" repeatCount="indefinite"/></path>')


def pulse_circle(cx, cy, dur="2s", begin="0s", color=None, r=4):
    color = color or C["blue"]
    return (f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{color}">'
            f'<animate attributeName="r" values="{r};{r+4};{r};{r}" '
            f'keyTimes="0;0.12;0.3;1" dur="{dur}" begin="{begin}" repeatCount="indefinite"/>'
            f'<animate attributeName="opacity" values="1;0.4;1;1" '
            f'keyTimes="0;0.12;0.3;1" dur="{dur}" begin="{begin}" repeatCount="indefinite"/></circle>')


def arrow(x1, y1, x2, y2, color=None, sw: float = 2, head=7):
    color = color or C["line"]
    import math
    ang = math.atan2(y2 - y1, x2 - x1)
    a1 = ang + math.pi * 0.82
    a2 = ang - math.pi * 0.82
    p1 = (x2 + head * math.cos(a1), y2 + head * math.sin(a1))
    p2 = (x2 + head * math.cos(a2), y2 + head * math.sin(a2))
    return [
        line(x1, y1, x2, y2, color, sw),
        f'<polygon points="{x2},{y2} {p1[0]:.1f},{p1[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}" fill="{color}"/>',
    ]


# ---------- LAD 图形元件 ----------
def contact(x, y, label, comment="", nc=False, pos="", width=54):
    """触点中心 x，横线高度 y；返回图形列表。"""
    out = []
    half = 16
    out.append(line(x - half, y, x + half, y, C["bus"], 2.4))
    out.append(line(x - half, y - 18, x - half, y + 18, C["bus"], 2.4))
    out.append(line(x + half, y - 18, x + half, y + 18, C["bus"], 2.4))
    if nc:
        out.append(line(x - half - 5, y + 21, x + half + 5, y - 21, C["bus"], 2.4))
    if pos in ("P", "N"):
        out.append(txt(x + half + 28, y - 8, pos, 11, 700, C["amber"]))
    out.append(txt(x, y - 24, label, 11.5, 700, C["ink"], "middle"))
    if comment:
        out.append(txt(x, y + 30, comment, 10, 400, C["muted"], "middle"))
    return out


def coil(x, y, label, comment="", kind=""):
    """线圈中心 x，横线高度 y；kind 可为 S/R/空。"""
    out = []
    out.append(f'<path d="M {x-13} {y-16} Q {x-24} {y} {x-13} {y+16}" fill="none" stroke="{C["bus"]}" stroke-width="2.4"/>')
    out.append(f'<path d="M {x+13} {y-16} Q {x+24} {y} {x+13} {y+16}" fill="none" stroke="{C["bus"]}" stroke-width="2.4"/>')
    if kind:
        out.append(txt(x, y + 4, kind, 11, 700, C["ink"], "middle"))
    out.append(txt(x, y - 24, label, 11.5, 700, C["ink"], "middle"))
    if comment:
        out.append(txt(x, y + 30, comment, 10, 400, C["muted"], "middle"))
    return out


def network_header(x, y, num, title, w=760):
    return [
        rect(x, y, w, 28, C["blue_bg"], "none", 0, 6),
        txt(x + 10, y + 19, f"Network {num}  {title}", 12, 700, C["blue"]),
    ]


def buses(xl, xr, y1, y2):
    return [line(xl, y1, xl, y2, C["bus"], 3.5), line(xr, y1, xr, y2, C["bus"], 3.5)]


def fb(x, y, w, h, name, pins_left, pins_right, body=""):
    """IEC 功能块框：x,y 为左上角。"""
    out = [rect(x, y, w, h, "#f8fafc", C["line"], 1.8, 4)]
    out.append(txt(x + w / 2, y + 18, name, 12.5, 700, C["ink"], "middle"))
    py = y + 42
    for p in pins_left:
        out.append(line(x - 14, py, x, py, C["line"], 2))
        out.append(txt(x + 6, py + 4, p, 11.5, 600, C["ink"]))
        py += 26
    py = y + 42
    for p in pins_right:
        out.append(txt(x + w - 6, py + 4, p, 11.5, 600, C["ink"], "end"))
        out.append(line(x + w, py, x + w + 14, py, C["line"], 2))
        py += 26
    if body:
        out.append(txt(x + w / 2, y + h - 10, body, 11.5, 400, C["muted"], "middle"))
    return out


def note_box(x, y, w, h, title, lines, bg=None):
    out = [rect(x, y, w, h, bg, C["border"], 1, 6)]
    out.append(txt(x + 12, y + 20, title, 12, 700, C["blue"]))
    for i, s in enumerate(lines):
        out.append(txt(x + 12, y + 46 + i * 24, s, 11.5, 400, C["ink"]))
    return out
