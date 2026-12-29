"""把经人工筛选的视频目录生成可无脚本阅读的章节伴学页面。"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def render(catalog):
    esc = html.escape
    intro = """# 视频伴学：先看懂，再做出来

这里按学习任务整理 B 站和 YouTube 视频。选片看的是主题是否明确、是否能对照本书练习、发布者与演示对象是否可辨认；播放量不作为入选条件。

**核对日期：2026 年 12 月 29 日。** 已核对公开页面的标题、账号、简介及可见选集或章节目录；尚未逐帧审看全部内容，以下推荐是基于这些资料的教学匹配判断。字幕、清晰度和播放权限以源站为准。

## 先选一条观看路线

| 现在的任务 | 视频顺序 | 回到书里做什么 |
| --- | --- | --- |
| 第一次建立工程 | [InoProShop](#inoproshop) → [ST 调用](#st) → [POU](#pou) | [第 4 章](ch04.md)建工程，[第 9 章](ch09.md)区分实例状态 |
| 看懂模拟量与闭环 | [PID 入门](#pid) → [抗积分饱和](#windup) | [第 12 章](ch12.md)复算量程、标出限幅 |
| 读通设备数据 | [Modbus](#modbus) → [编码器实例](#encoder) | [第 14 章](ch14.md)整理通信参数和变量映射 |
| 从轴参数走到动作 | [回原点实例](#homing) → [编码器实例](#encoder) | [第 13 章](ch13.md)对照使能、回零和限位 |

每次选一段：先写下想弄明白的问题，看完后关掉视频，用本书的图、代码或实验重做。视频里的数值只有在型号、版本、单位与条件一致时才有参考意义。

## 按平台和主题找视频

<div data-video-filters></div>

"""
    cards = []
    for item in catalog:
        chapter_links = '、'.join(f'<a href="../ch{n:02d}/">第 {n} 章</a>' for n in item['chapters'])
        cards.append(
            f'<section class="video-card" id="{esc(item["id"])}" '
            f'data-video-platform="{esc(item["platform"])}" data-video-topic="{esc(item["topic"])}">\n'
            f'<h3>{esc(item["title"])}</h3>\n'
            f'<p class="video-meta">{esc(item["platform"])} · {esc(item["author"])} · {esc(item["language"])}</p>\n'
            f'<p>配合章节：{chapter_links}</p>\n'
            + ''.join(f'<p><strong>{label}：</strong>{esc(item[key])}</p>\n' for key, label in [
                ('watch', '建议看法'), ('why', '推荐理由'), ('boundary', '适用条件'), ('exercise', '看后练习')])
            + f'<p><a href="{esc(item["url"])}" target="_blank" rel="noopener noreferrer">在{esc(item["platform"])}打开原视频 ↗</a></p>\n</section>\n')
    outro = """
## 怎样判断自己已经看懂

看完后留下三样东西：一张标明输入与输出的图、一份预期与实测对照、一句话解释出现差异的原因。答不出来时，回看对应片段，再用更小的例子验证。

外部视频的权利归原作者或权利人所有，本站仅提供源站链接，不重新分发视频、音轨或字幕。打不开时，可用卡片上的完整标题和发布者到源站查找；原理学习仍可使用对应章节的动画与实验。
"""
    return intro + '\n'.join(cards) + outro


if __name__ == '__main__':
    data = json.loads((ROOT / 'tools/video-catalog.json').read_text(encoding='utf-8'))
    (ROOT / 'manuscript/video-guide.md').write_text(render(data), encoding='utf-8')
