# -*- coding: utf-8 -*-
"""mkdocs 钩子：把 Markdown 中的 `![alt](…/*.svg)` 构建时内联为 <figure class="fig">。

为什么要内联：以 <img> 引入的 SVG 是隔离文档，外部 CSS 变量无法穿透，
深浅主题只能跟随系统 prefers-color-scheme，与 mkdocs-material 的主题切换按钮脱节。
内联后 SVG 直接消费 [data-md-color-scheme] 作用域下的 --md-* 变量，随站点主题切换。
"""
from pathlib import Path
import re
from urllib.parse import unquote, urlsplit

_IMG = re.compile(r"^!\[([^\]]*)\]\(([^)\s]+\.svg)\)[ \t\r]*$", re.M)
_LAZY_IMG = re.compile(r'<img\b(?![^>]*\bloading=)[^>]*>', re.I)
_FENCE = re.compile(r"^ {0,3}(`{3,}|~{3,})(.*)$")


def _lazy_image(match):
    tag = match.group(0)
    extra = ' loading="lazy" decoding="async"'
    if tag.endswith("/>"):
        return tag[:-2] + extra + " />"
    return tag[:-1] + extra + ">"


def _inline_svg(svg_src, slug):
    # 根节点去掉固定 width/height 交给 CSS 自适应
    svg_src = re.sub(r'<svg([^>]*?)>',
                     lambda m: "<svg" + re.sub(r'\s(width|height)="\d+"', "", m.group(1)) + ">",
                     svg_src, count=1)
    # 所有 id 加 slug 前缀，避免同页多幅图或重复内联时冲突；同步 url(#id)、href 和 aria-labelledby
    ids = {m.group(2): f"{slug}-{m.group(2)}"
           for m in re.finditer(r'''(?<![\w:-])id=(["'])(.*?)\1''', svg_src)}

    def attribute(m):
        name, quote, value = m.groups()
        if name == "id":
            value = ids.get(value, value)
        elif name in ("href", "xlink:href") and value.startswith("#"):
            value = "#" + ids.get(value[1:], value[1:])
        elif name in ("aria-labelledby", "aria-describedby"):
            value = " ".join(ids.get(i, i) for i in value.split())
        elif name in ("begin", "end"):
            value = re.sub(r"(^|;)(\s*)([^;\s]+?)\.",
                           lambda ref: ref[1] + ref[2] + ids.get(ref[3], ref[3]) + ".", value)
        return f"{name}={quote}{value}{quote}"

    svg_src = re.sub(
        r'''(?<![\w:-])(id|href|xlink:href|aria-labelledby|aria-describedby|begin|end)=(["'])(.*?)\2''',
        attribute, svg_src)
    svg_src = re.sub(r'''url\(\s*(["']?)#([^\s)'"]+)\1\s*\)''',
                     lambda m: f"url({m[1]}#{ids.get(m[2], m[2])}{m[1]})", svg_src)
    return svg_src


def on_page_markdown(markdown, *, page, config, files):
    docs_dir = Path(config["docs_dir"]).resolve()
    source_dir = (docs_dir / page.file.src_uri).parent
    count = 0

    def repl(m):
        nonlocal count
        rel = urlsplit(m.group(2))
        if rel.scheme or rel.netloc or rel.query or rel.fragment:
            return m.group(0)
        path = (source_dir / unquote(rel.path)).resolve()
        if not path.is_relative_to(docs_dir) or not path.is_file():
            return m.group(0)  # 让 mkdocs 自己报缺失文件
        src = path.read_text(encoding="utf-8").strip()
        count += 1
        slug = f"fig-{count}-{re.sub(r'[^a-zA-Z0-9_-]', '-', path.stem)}"
        # 视觉图注由紧随其后的 *图 X-Y…* 段落承担；读屏文本由 SVG 自带的
        # <title>/<desc>（aria-labelledby 引用）承担，不再另放 figcaption 以免重复朗读
        return f'<figure class="fig">{_inline_svg(src, slug)}</figure>'

    # 围栏中的图片语法是示例，必须保持原文（包括较长围栏与波浪线围栏）。
    output = []
    fence = None
    for line in markdown.splitlines(keepends=True):
        marker = _FENCE.match(line)
        if marker:
            token, tail = marker.groups()
            if fence is None:
                fence = token
            elif token[0] == fence[0] and len(token) >= len(fence) and not tail.strip():
                fence = None
            output.append(line)
        else:
            output.append(line if fence else _IMG.sub(repl, line))
    return "".join(output)


def on_page_content(html, *, page, config, files):
    return _LAZY_IMG.sub(_lazy_image, html)
