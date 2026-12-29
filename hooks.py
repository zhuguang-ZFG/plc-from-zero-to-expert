# -*- coding: utf-8 -*-
"""mkdocs 钩子：把 Markdown 中的 `![alt](…/*.svg)` 构建时内联为 <figure class="fig">。

为什么要内联：以 <img> 引入的 SVG 是隔离文档，外部 CSS 变量无法穿透，
深浅主题只能跟随系统 prefers-color-scheme，与 mkdocs-material 的主题切换按钮脱节。
内联后 SVG 直接消费 [data-md-color-scheme] 作用域下的 --md-* 变量，随站点主题切换。
"""
import os
import re

_IMG = re.compile(r"^!\[([^\]]*)\]\(([^)\s]+\.svg)\)\s*$", re.M)


def _inline_svg(svg_src, slug):
    # 根节点去掉固定 width/height 交给 CSS 自适应
    svg_src = re.sub(r'<svg([^>]*?)>',
                     lambda m: "<svg" + re.sub(r'\s(width|height)="\d+"', "", m.group(1)) + ">",
                     svg_src, count=1)
    # <title>/<desc> 的 id 加 slug 前缀，同页多幅插图时不重复；aria-labelledby 同步
    m = re.search(r'aria-labelledby="([^"]+)"', svg_src)
    ids = m.group(1).split() if m else []
    for i in ids:
        svg_src = svg_src.replace(f'id="{i}"', f'id="{slug}-{i}"')
    if m:
        svg_src = svg_src.replace(m.group(0), 'aria-labelledby="' + " ".join(f"{slug}-{i}" for i in ids) + '"')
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
