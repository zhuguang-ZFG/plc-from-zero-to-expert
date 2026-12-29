# -*- coding: utf-8 -*-
"""对没有生成器的 5 幅 v1.1 旧图做与 svgkit 等效的主题迁移（幂等，可重复运行）。

  python tools/illustrations/migrate_legacy.py

处理内容：
  1. 注入 <style> 主题色板（与 svgkit._THEME 相同），实现深色模式；
  2. 删除整幅白底 rect 与 16 px 内嵌标题（标题由 Markdown 图注承担）；
  3. viewBox / height 裁掉顶部标题带，画面整体上移；
  4. fill/stroke 十六进制颜色映射到主题变量，字号下限跟随 svgkit.MIN_FONT。
"""
import re
import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from svgkit import _THEME, ANIM_DIR, fix_colors

LEGACY = ["analog-4-20ma-loop", "encoder-ab-phase", "motor-contactor", "pnp-npn-input", "scan-cycle"]
TITLE_BAND = 36  # 被裁掉的顶部标题带高度（px）


def migrate(path):
    s = open(path, encoding="utf-8").read()
    if "<style>" in s and "--k-ink" in s:
        original = s
        s = re.sub(r'<style>.*?</style>', lambda _: _THEME, s, count=1, flags=re.S)
        updated = fix_colors(s)
        if updated == original:
            return "already"
        with open(path, "w", encoding="utf-8", newline="\n") as f:
            f.write(updated)
        return "updated"
    # 1) 裁掉标题带：viewBox="0 0 W H" -> "0 B W (H-B)"，height 同步
    m = re.search(r'<svg([^>]*?)>', s, re.S)
    assert m is not None, (path, "missing <svg>")
    head = m.group(1)
    mw = re.search(r'width="(\d+)"', head)
    mh = re.search(r'height="(\d+)"', head)
    mvb = re.search(r'viewBox="([^"]+)"', head)
    assert mw is not None and mh is not None and mvb is not None, (path, head)
    w, h, vb = int(mw.group(1)), int(mh.group(1)), mvb.group(1)
    assert vb == f"0 0 {w} {h}", (path, vb)
    new_head = head.replace(f'height="{h}"', f'height="{h - TITLE_BAND}"')
    new_head = new_head.replace(f'viewBox="0 0 {w} {h}"', f'viewBox="0 {TITLE_BAND} {w} {h - TITLE_BAND}"')
    new_head = re.sub(r'font-family="[^"]*"',
                      'font-family="\'PingFang SC\',\'Noto Sans SC\',\'Microsoft YaHei\',\'Source Han Sans SC\',\'Segoe UI\',system-ui,sans-serif"',
                      new_head)
    s = s[:m.start()] + "<svg" + new_head + ">" + s[m.end():]

    # 2) 删除白底 rect 与 16 px 标题行
    s, n1 = re.subn(r'\s*<rect width="' + str(w) + r'" height="\d+" fill="#ffffff"/>', "", s, count=1)
    s, n2 = re.subn(r'\n\s*<text[^>]*font-size="16"[^>]*>[^<]*</text>', "", s, count=1)
    assert n1 == 1 and n2 == 1, (path, n1, n2)

    # 3) 注入主题（紧跟 <desc> 之后；无 desc 时紧跟 <svg>）
    if re.search(r'<desc[^>]*>', s):
        s = re.sub(r'(<desc[^>]*>[^<]*</desc>)', r"\1\n  " + _THEME.replace("\\", "\\\\"), s, count=1)
    else:
        s = s.replace("</svg>", "  " + _THEME + "\n</svg>")
        s = re.sub(r'(<svg[^>]*>)', r"\1\n  " + _THEME.replace("\\", "\\\\"), s, count=1)

    # 4) 颜色 / 字号映射（<style> 块内不动）
    fix = fix_colors

    s = re.sub(r'(<style>.*?</style>)|(.*?)(?=<style>|</svg>|$)',
               lambda m: m.group(1) or fix(m.group(2) or ""), s, flags=re.S)
    open(path, "w", encoding="utf-8", newline="\n").write(s)
    return "migrated"


if __name__ == "__main__":
    for n in LEGACY:
        print(n, migrate(os.path.join(ANIM_DIR, n + ".svg")))
