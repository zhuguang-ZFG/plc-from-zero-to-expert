# -*- coding: utf-8 -*-
"""mkdocs 钩子：把 Markdown 中的 `![alt](…/*.svg)` 构建时内联为 <figure class="fig">。

为什么要内联：以 <img> 引入的 SVG 是隔离文档，外部 CSS 变量无法穿透，
深浅主题只能跟随系统 prefers-color-scheme，与 mkdocs-material 的主题切换按钮脱节。
内联后 SVG 直接消费 [data-md-color-scheme] 作用域下的 --md-* 变量，随站点主题切换。
"""
import os
import re

_IMG = re.compile(r"^!\[([^\]]*)\]\(([^)\s]+\.svg)\)\s*$", re.M)
_LAZY_IMG = re.compile(r'<img\b(?![^>]*\bloading=)[^>]*>', re.I)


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
    for i in re.findall(r'\bid="([^"]+)"', svg_src):
        svg_src = svg_src.replace(f'id="{i}"', f'id="{slug}-{i}"')
        svg_src = svg_src.replace(f"url(#{i})", f"url(#{slug}-{i})")
        svg_src = svg_src.replace(f'href="#{i}"', f'href="#{slug}-{i}"')
    svg_src = re.sub(r'aria-labelledby="([^"]*)"',
                     lambda m: 'aria-labelledby="' + " ".join(f"{slug}-{i}" for i in m.group(1).split()) + '"', svg_src)
    return svg_src


def on_page_markdown(markdown, *, page, config, files):
    docs_dir = config["docs_dir"]

    def repl(m):
        rel = m.group(2)
        path = os.path.normpath(os.path.join(docs_dir, rel.replace("/", os.sep)))
        if not os.path.isfile(path):
            return m.group(0)  # 让 mkdocs 自己报缺失文件
        src = open(path, encoding="utf-8").read().strip()
        slug = os.path.splitext(os.path.basename(rel))[0]
        # 视觉图注由紧随其后的 *图 X-Y…* 段落承担；读屏文本由 SVG 自带的
        # <title>/<desc>（aria-labelledby 引用）承担，不再另放 figcaption 以免重复朗读
        return f'<figure class="fig">{_inline_svg(src, slug)}</figure>'

    return _IMG.sub(repl, markdown)


def on_page_content(html, *, page, config, files):
    return _LAZY_IMG.sub(_lazy_image, html)
