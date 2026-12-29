# 从实物到动作：看见部件怎样工作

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

<div class="hardware-gallery">
<figure class="hardware-photo" id="h01-din-rail">
  <a class="hardware-photo-open" href="../assets/hardware/h01-din-rail.jpg" aria-label="打开完整照片：安装在金属导轨上的插拔继电器、端子及线槽"><img src="../assets/hardware/h01-din-rail.jpg" alt="安装在金属导轨上的插拔继电器、端子及线槽" loading="lazy" decoding="async" width="1004" height="669"></a>
  <figcaption><strong>H01 · 导轨与安装关系</strong><p>先找底部金属导轨，再找继电器底座、端子和左侧线槽。机械固定不等于电气连接，不能仅凭安装在同一导轨就判断导通。</p><p class="hardware-credit">作者：Ulfbastel · <a href="https://commons.wikimedia.org/wiki/File:Din_rail.jpg">Wikimedia 原始页</a> · <a href="https://commons.wikimedia.org/wiki/File:Din_rail.jpg#Licensing">Public domain</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
<figure class="hardware-photo" id="h02-terminal-blocks">
  <a class="hardware-photo-open" href="../assets/hardware/h02-terminal-blocks.jpg" aria-label="打开完整照片：四位螺钉式接线端子的螺钉、压线片和绝缘隔板"><img src="../assets/hardware/h02-terminal-blocks.jpg" alt="四位螺钉式接线端子的螺钉、压线片和绝缘隔板" loading="lazy" decoding="async" width="1280" height="854"></a>
  <figcaption><strong>H02 · 螺钉式接线端子</strong><p>辨认螺钉、压线片与绝缘隔板。这是端子结构近照，不是某款 PLC 端子图；跨接关系、线径和扭矩还须查具体资料。</p><p class="hardware-credit">作者：Retired electrician · <a href="https://commons.wikimedia.org/wiki/File:Screw-type_terminal_block,_10mm_spacing_01.jpg">Wikimedia 原始页</a> · <a href="https://creativecommons.org/publicdomain/zero/1.0/deed.en">CC0</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
</div>

**看图题：** 两个器件装在同一导轨，能不能据此说它们的 0 V 已连接？

??? note "展开核对"
    不能。导轨首先提供机械安装；特定 PE 端子可能借导轨形成规定的保护连接，但普通端子的电气连通须按产品结构、接线图与检查结果确认，不能一概推断。回看[第 3 章](ch03.md)的电源、端子与接地。

## 接触器吸合，与电机转动之间还有什么？ {#contactor}

<div class="hardware-gallery">
<figure class="hardware-photo" id="h03-contactor">
  <a class="hardware-photo-open" href="../assets/hardware/h03-contactor.jpg" aria-label="打开完整照片：导轨式接触器的主触点端子、辅助触点标识和线圈端子"><img src="../assets/hardware/h03-contactor.jpg" alt="导轨式接触器的主触点端子、辅助触点标识和线圈端子" loading="lazy" decoding="async" width="960" height="1138"></a>
  <figcaption><strong>H03 · 完整接触器</strong><p>对照照片上的 L1/L2/L3、T1/T2/T3、13/14 和 A2，区分主回路、辅助触点与线圈。看不到的端子不要猜；这张照片不代表所有型号布局。</p><p class="hardware-credit">作者：Kae · <a href="https://commons.wikimedia.org/wiki/File:Contactor_DIN_IEK.jpg">Wikimedia 原始页</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0">CC BY-SA 3.0</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
<figure class="hardware-photo" id="h04-contactor-parts">
  <a class="hardware-photo-open" href="../assets/hardware/h04-contactor-parts.jpg" aria-label="打开完整照片：拆开的接触器外壳、铜线线圈、弹簧和铁磁组件"><img src="../assets/hardware/h04-contactor-parts.jpg" alt="拆开的接触器外壳、铜线线圈、弹簧和铁磁组件" loading="lazy" decoding="async" width="1280" height="960"></a>
  <figcaption><strong>H04 · 接触器拆解</strong><p>中央铜线绕组、下方弹簧与铁磁组件，帮助理解通电吸合、断电释放。与 H03 不是同一型号；本图用于结构识别，不安排拆机操作。</p><p class="hardware-credit">作者：Dmitry G · <a href="https://commons.wikimedia.org/wiki/File:Telemecanique_contactor.JPG">Wikimedia 原始页</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0">CC BY-SA 3.0</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
</div>

![接触器发出命令、机构吸合、辅助触点反馈与等待超时分步动画](assets/animations/field-contactor.svg)

*图 H-A1：主回路、线圈和辅助反馈分开表示；连线仅说明功能关系，不是可用于施工的电路图（原创 SVG，CC BY-SA 4.0）。*

**先预测：** “发命令”这一步辅助反馈仍是 0，要立即报故障吗？等到新命令后的约定时间仍无反馈，又该怎样处理？

??? note "展开核对"
    应先进入等待并依据需求设定超时，不能把正常动作延迟立即判为故障。超时后记录命令、反馈、状态和时间，再按设备策略处理。辅助触点已动作，也不等于电机已经旋转；电源、主回路、传动和实际反馈仍需分别判断。

## 气缸：伸出命令不是到位信号 {#cylinder}

<div class="hardware-gallery">
<figure class="hardware-photo" id="h08-pneumatic-cylinder">
  <a class="hardware-photo-open" href="../assets/hardware/h08-pneumatic-cylinder.jpg" aria-label="打开完整照片：装在机构上的立式气缸、活塞杆、气路接头和缸体外侧两个开关"><img src="../assets/hardware/h08-pneumatic-cylinder.jpg" alt="装在机构上的立式气缸、活塞杆、气路接头和缸体外侧两个开关" loading="lazy" decoding="async" width="960" height="1280"></a>
  <figcaption><strong>H08 · 装机气缸与位置开关</strong><p>从上方活塞杆找到缸体，再沿外侧安装件找两个位置开关和上下气路接口。开关位置、夹具位置与气路都可能影响到位结果。</p><p class="hardware-credit">作者：Mixabest · <a href="https://commons.wikimedia.org/wiki/File:Pneumatic_cylinder_2172.jpg">Wikimedia 原始页</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0">CC BY-SA 3.0</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
</div>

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

<div class="hardware-gallery">
<figure class="hardware-photo" id="h05-induction-motor">
  <a class="hardware-photo-open" href="../assets/hardware/h05-induction-motor.jpg" aria-label="打开完整照片：露出绕组、输出轴、带轮和安装支脚的三相电机"><img src="../assets/hardware/h05-induction-motor.jpg" alt="露出绕组、输出轴、带轮和安装支脚的三相电机" loading="lazy" decoding="async" width="1107" height="945"></a>
  <figcaption><strong>H05 · 三相电机结构</strong><p>找输出轴、前端带轮、绕组与安装支脚。轴转动经传动件才带动物料；“接触器已吸合”不能代替转速或机构位置反馈。</p><p class="hardware-credit">作者：LorenzoMignanelli · <a href="https://commons.wikimedia.org/wiki/File:ThreePhaseMotor.JPG">Wikimedia 原始页</a> · <a href="https://commons.wikimedia.org/wiki/File:ThreePhaseMotor.JPG#Licensing">Public domain</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
<figure class="hardware-photo" id="h06-stepper-motor">
  <a class="hardware-photo-open" href="../assets/hardware/h06-stepper-motor.jpg" aria-label="打开完整照片：带方形法兰、伸出轴和四根引线的 NEMA 17 步进电机"><img src="../assets/hardware/h06-stepper-motor.jpg" alt="带方形法兰、伸出轴和四根引线的 NEMA 17 步进电机" loading="lazy" decoding="async" width="1280" height="853"></a>
  <figcaption><strong>H06 · 步进电机</strong><p>找安装法兰、轴端和引线。外观与线色不能替代相序核对；本照片也不能证明电机带编码器，实际位置须按反馈配置判断。</p><p class="hardware-credit">作者：oomlout · <a href="https://commons.wikimedia.org/wiki/File:Nema_17_Stepper_Motor.jpg">Wikimedia 原始页</a> · <a href="https://creativecommons.org/licenses/by-sa/2.0">CC BY-SA 2.0</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
<figure class="hardware-photo" id="h07-variable-frequency-drive">
  <a class="hardware-photo-open" href="../assets/hardware/h07-variable-frequency-drive.jpg" aria-label="打开完整照片：带显示面板、RUN 和 STOP RESET 按钮及端子排的小型变频器"><img src="../assets/hardware/h07-variable-frequency-drive.jpg" alt="带显示面板、RUN 和 STOP RESET 按钮及端子排的小型变频器" loading="lazy" decoding="async" width="925" height="1062"></a>
  <figcaption><strong>H07 · 小型变频器</strong><p>把显示面板、操作键与下方端子区分开。面板显示不能直接解释为实际轴转速；控制来源、给定单位和监控量含义须查参数与手册。</p><p class="hardware-credit">作者：C J Cowie · <a href="https://commons.wikimedia.org/wiki/File:Small_variable-frequency_drive.jpg">Wikimedia 原始页</a> · <a href="https://creativecommons.org/licenses/by-sa/3.0/">CC BY-SA 3.0</a><br>处理：按比例缩略，本地未裁切、未修图。点照片查看大图。</p></figcaption>
</figure>
</div>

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
