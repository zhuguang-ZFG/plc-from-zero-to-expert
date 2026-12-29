"""Generate the hardware photo/action guide from the checked Commons ledger."""
import html
from html.parser import HTMLParser
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PlainText(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts = []

    def handle_data(self, data):
        self.parts.append(data)


def plain(value):
    parser = PlainText()
    parser.feed(value)
    return ' '.join(''.join(parser.parts).split())


PHOTOS = {
    'h01-din-rail': ('H01 · 导轨与安装关系', '安装在金属导轨上的插拔继电器、端子及线槽',
        '先找底部金属导轨，再找继电器底座、端子和左侧线槽。机械固定不等于电气连接，不能仅凭安装在同一导轨就判断导通。'),
    'h02-terminal-blocks': ('H02 · 螺钉式接线端子', '四位螺钉式接线端子的螺钉、压线片和绝缘隔板',
        '辨认螺钉、压线片与绝缘隔板。这是端子结构近照，不是某款 PLC 端子图；跨接关系、线径和扭矩还须查具体资料。'),
    'h03-contactor': ('H03 · 完整接触器', '导轨式接触器的主触点端子、辅助触点标识和线圈端子',
        '对照照片上的 L1/L2/L3、T1/T2/T3、13/14 和 A2，区分主回路、辅助触点与线圈。看不到的端子不要猜；这张照片不代表所有型号布局。'),
    'h04-contactor-parts': ('H04 · 接触器拆解', '拆开的接触器外壳、铜线线圈、弹簧和铁磁组件',
        '中央铜线绕组、下方弹簧与铁磁组件，帮助理解通电吸合、断电释放。与 H03 不是同一型号；本图用于结构识别，不安排拆机操作。'),
    'h05-induction-motor': ('H05 · 三相电机结构', '露出绕组、输出轴、带轮和安装支脚的三相电机',
        '找输出轴、前端带轮、绕组与安装支脚。轴转动经传动件才带动物料；“接触器已吸合”不能代替转速或机构位置反馈。'),
    'h06-stepper-motor': ('H06 · 步进电机', '带方形法兰、伸出轴和四根引线的 NEMA 17 步进电机',
        '找安装法兰、轴端和引线。外观与线色不能替代相序核对；本照片也不能证明电机带编码器，实际位置须按反馈配置判断。'),
    'h07-variable-frequency-drive': ('H07 · 小型变频器', '带显示面板、RUN 和 STOP RESET 按钮及端子排的小型变频器',
        '把显示面板、操作键与下方端子区分开。面板显示不能直接解释为实际轴转速；控制来源、给定单位和监控量含义须查参数与手册。'),
    'h08-pneumatic-cylinder': ('H08 · 装机气缸与位置开关', '装在机构上的立式气缸、活塞杆、气路接头和缸体外侧两个开关',
        '从上方活塞杆找到缸体，再沿外侧安装件找两个位置开关和上下气路接口。开关位置、夹具位置与气路都可能影响到位结果。'),
}


def photo(entry):
    title, alt, note = PHOTOS[entry['id']]
    meta = entry['metadata']
    artist = plain(meta.get('Artist', {}).get('value', '作者见原始文件页'))
    license_name = plain(meta['LicenseShortName']['value'])
    license_url = meta.get('LicenseUrl', {}).get('value') or entry['source_page'] + '#Licensing'
    license_url = license_url.replace('http://', 'https://', 1)
    esc = html.escape
    return f'''<figure class="hardware-photo" id="{entry['id']}">
  <a class="hardware-photo-open" href="../{esc(entry['file'], quote=True)}" aria-label="打开完整照片：{esc(alt, quote=True)}"><img src="../{esc(entry['file'], quote=True)}" alt="{esc(alt, quote=True)}" loading="lazy" decoding="async" width="{entry['width']}" height="{entry['height']}"></a>
  <figcaption><strong>{title}</strong><p>{note}</p><p class="hardware-credit">作者：{esc(artist)} · <a href="{esc(entry['source_page'], quote=True)}">Wikimedia 原始页</a> · <a href="{esc(license_url, quote=True)}">{esc(license_name)}</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>'''


def generate():
    catalog = json.loads((ROOT / 'tools/hardware-media.json').read_text(encoding='utf-8'))
    assert {item['id'] for item in catalog} == set(PHOTOS), 'Photo ledger must match guide'
    entries = {item['id']: item for item in catalog}

    def gallery(*ids):
        return '<div class="hardware-gallery">\n' + '\n'.join(photo(entries[key]) for key in ids) + '\n</div>\n'

    content = '''# 从实物到动作：看见部件怎样工作

先在照片里找部件，再用动画追踪动作和信号，最后回答一道看图题。这里新增 8 张实物照片与 6 幅分步动画，配合已有的[传感器实物图集](atlas-sensors.md)、[接线图谱](atlas-wiring.md)和[传动图集](atlas-drives.md)使用。

**怎样看：** 动画上方用“上一步／下一步”逐步看，当前步骤说明会随画面更新；下方展开“按步骤读图”可直接跳到关键画面。手机可放大后左右滑动。点实物照片可在大图中对照说明和署名，选“放大细节”观察端子与结构，按 Esc 或“关闭大图”返回正文。动画每步停留 2 秒，仅为教学慢放，不代表现场动作耗时。

| 你想弄明白什么 | 从这里开始 | 配套章节 |
| --- | --- | --- |
| 线槽、导轨和端子各做什么 | [安装与连接](#mounting) | [第 3 章](ch03.md) |
| 输出为 1，电机为何未必转 | [接触器与电机](#contactor) | [第 3 章](ch03.md)、[第 21 章](ch21.md) |
| 气缸伸出为什么要等反馈 | [气缸顺序控制](#cylinder) | [第 10 章](ch10.md)、[第 15 章](ch15.md) |
| 光电开关如何发现工件 | [光路与计件](#photoeye) | [第 11 章](ch11.md) |
| 电机、驱动、编码器如何分工 | [运动与位置](#motion) | [第 13 章](ch13.md)、[第 16 章](ch16.md) |
| 堵料后怎样受控重新运行 | [故障恢复](#recovery) | [第 21 章](ch21.md)、[状态机实验](state-lab.md) |

照片按各自许可署名，不受本书原创图许可覆盖；品牌与型号仅用于识别实物，不代表平台推荐。照片不作为接线、拆机或安全设计依据。

## 先分清安装与电气连接 {#mounting}

''' + gallery('h01-din-rail', 'h02-terminal-blocks') + '''
**看图题：** 两个器件装在同一导轨，能不能据此说它们的 0 V 已连接？

??? note "展开核对"
    不能。导轨首先提供机械安装；特定 PE 端子可能借导轨形成规定的保护连接，但普通端子的电气连通须按产品结构、接线图与检查结果确认，不能一概推断。回看[第 3 章](ch03.md)的电源、端子与接地。

## 接触器吸合，与电机转动之间还有什么？ {#contactor}

''' + gallery('h03-contactor', 'h04-contactor-parts') + '''
![接触器发出命令、机构吸合、辅助触点反馈与等待超时分步动画](assets/animations/field-contactor.svg)

*图 H-A1：主回路、线圈和辅助反馈分开表示；连线仅说明功能关系，不是可用于施工的电路图（原创 SVG，CC BY-SA 4.0）。*

**先预测：** “发命令”这一步辅助反馈仍是 0，要立即报故障吗？等到新命令后的约定时间仍无反馈，又该怎样处理？

??? note "展开核对"
    应先进入等待并依据需求设定超时，不能把正常动作延迟立即判为故障。超时后记录命令、反馈、状态和时间，再按设备策略处理。辅助触点已动作，也不等于电机已经旋转；电源、主回路、传动和实际反馈仍需分别判断。

## 气缸：伸出命令不是到位信号 {#cylinder}

''' + gallery('h08-pneumatic-cylinder') + '''
![气缸活塞杆移动、原位和伸出到位开关变化及中途超时](assets/animations/field-cylinder.svg)

*图 H-A2：原位、移动、到位与超时分步对照。动画另行约定撤销伸出命令后回程；不能据此反推照片所用阀路（原创 SVG，CC BY-SA 4.0）。*

**看图题：** 两个位置开关都为 0，是不是传感器坏了？

??? note "展开核对"
    不一定：移动途中可能两端都未检测到。应结合当前状态、动作等待时间与机构位置判断；如果在要求时间内未到目标位置，再保留故障证据。用[第 10 章](ch10.md)的转移表写出“等待到位”和“超时退出”两个出口。

## 光电检测：先看光路，再看计件 {#photoeye}

实物对照：[回归反射式光电开关 S03](atlas-sensors.md#s03)与[支架上的光电检测头 S04](atlas-sensors.md#s04)。先确认发射、接收、反光板和工件各在什么位置，再解释输入变化。

![工件经过回归反射式光电开关时去程回程光路和归一化遮挡量变化](assets/animations/field-photoeye.svg)

*图 H-A3：图中遮挡统一为 1；实际输入电平取决于传感器亮通/暗通配置与程序归一化（原创 SVG，CC BY-SA 4.0）。*

**看图题：** 同一工件连续遮挡五拍，为什么不能直接每拍加一件？

??? note "展开核对"
    持续遮挡只有一次从 0 到 1 的变化。用边沿记忆区分“新工件进入”和“这件还没离开”。再用[短脉冲捕手](pulse-lab.md)看另一种问题：信号过短，可能连那次变化也没采到。

## 运动控制：把驱动、轴和位置分开看 {#motion}

''' + gallery('h05-induction-motor', 'h06-stepper-motor', 'h07-variable-frequency-drive') + '''
这些照片展示不同器件，不是一套可直接互连的驱动系统。步进电机应配对应驱动器；变频器与电机匹配、给定来源和参数按具体型号核对。编码器实物可继续看 [S07–S09](atlas-sensors.md#s07)。

### A/B 两相：既看次数，也看先后

![旋转孔盘、A与B两相采样状态及A上升沿加减计数](assets/animations/field-encoder.svg)

*图 H-A4：只在 A 上升沿判断 B 的单倍频教学解码。孔盘表示转动，具体采样序列由图中 A/B 数值给出，不按孔形推导相位（原创 SVG，CC BY-SA 4.0）。*

**看图题：** 最后一步也是 A 上升沿，为什么这次减 1？

??? note "展开核对"
    本图约定 A 上升沿时 B=0 为正向、B=1 为反向。方向正负不是所有设备的固定约定；交换接线或配置可能改变符号。实际高速计数与四倍频规则，按目标模块手册核对，见[第 11 章](ch11.md)和[第 13 章](ch13.md)。

### 相对移动与绝对定位：同样的 100，不同的终点

![两条滑台从250毫米起步，相对正100移动到350，绝对100移动到100](assets/animations/field-position.svg)

*图 H-A5：上轴相对 +100 mm，下轴绝对到 100 mm；虚线是起点，小圆点是目标，滑块是当前示意位置（原创 SVG，CC BY-SA 4.0）。*

**看图题：** 从 250 mm 起步，相对 −100 mm 的终点是多少？

??? note "展开核对"
    终点为 150 mm。先核对坐标零点、方向与单位，再计算 250 + (−100)。请求被受理不等于已完成，程序还须判断对应请求的终态与位置误差，详见[第 23 章](ch23.md)。

## 堵料恢复：机械现象与软件状态对上号 {#recovery}

![传送带连续遮挡三拍后锁存故障，确认、清原因、复位和重新启动依次发生](assets/animations/field-recovery.svg)

*图 H-A6：普通控制模型的“运行—堵料—确认—复位—新启动”。图中三拍仅为调用次数，工程中按需求使用实际计时（原创 SVG，CC BY-SA 4.0）。*

**动手题：** 打开[故障状态机实验](state-lab.md)，在原因仍存在时按复位，再清除原因但保持复位按住。先预测结果，再导出 CSV 对照。故障原因消失、报警确认与故障复位是不同动作；本模型不实现急停或安全功能。

## 把一张图变成自己的调试记录

每次看图留下四项：**看到了什么部件 → 它对应哪个信号 → 预期怎样变化 → 用什么记录证明**。完成后回到[六阶段项目验收](learning-path.md)，把看图练习放进对应关卡的交付物。

素材来源、作者、许可及下载地址保存在仓库的 `tools/hardware-media.json`。本页由 `tools/gen_hardware_guide.py` 生成；更新照片后同步检查图注与许可。
'''
    (ROOT / 'manuscript/atlas-hardware.md').write_text(content, encoding='utf-8')
    # Keep small, attributed photo groups beside the relevant chapter explanation.
    snippets = [
        ('ch03.md', 'contacts', '### 3.3.2 ', ('h03-contactor', 'h04-contactor-parts'),
         '先看实物：把完整接触器上的端子分组，与拆解图中的线圈、弹簧对应起来；再读下面的感性负载关断说明。分步动作见[实物动作图集](atlas-hardware.md#contactor)。'),
        ('ch03.md', 'terminals', '## 3.9 ', ('h01-din-rail', 'h02-terminal-blocks'),
         '识图前先辨认导轨、器件底座、线槽和接线端子；照片说明部件形态，具体连通关系仍以工程电气图与产品资料为准。'),
        ('ch10.md', 'cylinder', '## 10.3 ', ('h08-pneumatic-cylinder',),
         '用装机气缸想一想状态变化：命令发出、移动中、到位是三个不同事实。对照[活塞移动与到位信号动画](atlas-hardware.md#cylinder)，为每个等待态写出完成与超时出口。'),
        ('ch13.md', 'motors', '## 13.1 ', ('h05-induction-motor', 'h06-stepper-motor'),
         '先辨认电机的轴、安装面与引线，再读控制系统框图。这里分别是三相电机和步进电机；本章后续伺服轴模型还涉及匹配驱动与位置反馈，选型时须逐项对应。'),
    ]
    for chapter, key, heading, ids, introduction in snippets:
        path = ROOT / 'manuscript' / chapter
        text = path.read_text(encoding='utf-8')
        begin, end = f'<!-- hardware:{key}:start -->', f'<!-- hardware:{key}:end -->'
        block = begin + '\n\n' + introduction + '\n\n' + gallery(*ids) + '\n' + end
        if begin in text:
            start, finish = text.index(begin), text.index(end) + len(end)
            text = text[:start] + block + text[finish:]
        else:
            line = next(line for line in text.splitlines() if line.startswith(heading))
            start = text.index(line) + len(line)
            text = text[:start] + '\n\n' + block + text[start:]
        path.write_text(text, encoding='utf-8')
    print('Generated atlas-hardware.md: 8 photos, 6 guided SVG references.')


if __name__ == '__main__':
    generate()
