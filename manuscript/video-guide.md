# 视频伴学：先看懂，再做出来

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

<section class="video-card" id="inoproshop" data-video-platform="B站" data-video-topic="工程与编程">
<h3>汇川PLC软件Inoproshop基础教程</h3>
<p class="video-meta">B站 · 中国工控 · 中文</p>
<p>配合章节：<a href="../ch04/">第 4 章</a>、<a href="../ch06/">第 6 章</a>、<a href="../ch15/">第 15 章</a></p>
<p><strong>建议看法：</strong>先看第 4 集下载程序（11:32）、第 5 集流水灯（10:41），再看第 9 集变量关联 I/O 与掉电保持（17:28）。</p>
<p><strong>推荐理由：</strong>选集把工程操作、程序运行和点位关联分开，适合对照本书从工程到 I/O 的顺序。</p>
<p><strong>适用条件：</strong>2023 年发布的课程；菜单与固件操作须按自己的软件版本核对。只选上述基础操作集数。</p>
<p><strong>看后练习：</strong>写出流水灯程序由哪个任务调用，再记录一个变量、一个 I/O 地址与对应现场对象。</p>
<p><a href="https://www.bilibili.com/video/BV1ju4y1x7D9/" target="_blank" rel="noopener noreferrer">在B站打开原视频 ↗</a></p>
</section>

<section class="video-card" id="st" data-video-platform="B站" data-video-topic="工程与编程">
<h3>第2节：ST程序的创建及调用</h3>
<p class="video-meta">B站 · 工控孙老师 · 中文</p>
<p>配合章节：<a href="../ch07/">第 7 章</a>、<a href="../ch09/">第 9 章</a>、<a href="../ch11/">第 11 章</a>、<a href="../ch17/">第 17 章</a></p>
<p><strong>建议看法：</strong>先看本节创建及调用（08:12）；同系列可接着找第 3 节扫描周期、第 17 节沿指令、第 26–27 节定时器。</p>
<p><strong>推荐理由：</strong>把“写了一段 ST”和“程序确实被调用”连起来，适合刚能读懂语句、还不会组织工程的读者。</p>
<p><strong>适用条件：</strong>同为 ST，课程里的编辑器、指令和运动封装也可能与 AM/InoProShop 不同；先辨认截图中的平台。</p>
<p><strong>看后练习：</strong>画出任务 → 程序 → 功能块的调用链；再解释程序未调用与条件为 FALSE 有何不同。</p>
<p><a href="https://www.bilibili.com/video/BV18LcFzKE6a/" target="_blank" rel="noopener noreferrer">在B站打开原视频 ↗</a></p>
</section>

<section class="video-card" id="homing" data-video-platform="B站" data-video-topic="运动与通信">
<h3>汇川InoProShop学习：B8_上位机回原点MC_Homing</h3>
<p class="video-meta">B站 · 静静聆听宁大人 · 中文</p>
<p>配合章节：<a href="../ch13/">第 13 章</a>、<a href="../ch16/">第 16 章</a></p>
<p><strong>建议看法：</strong>读完本书回零与限位说明，再看本节的回原点操作；重点对照命令和反馈。</p>
<p><strong>推荐理由：</strong>主题集中在一次回零动作，适合把抽象的轴状态与工程操作对应起来。</p>
<p><strong>适用条件：</strong>作者实操分享；所用 MC_Homing 与本书 PLCopen MC_Home 的命名、回零模式及驱动参数须分别核对。</p>
<p><strong>看后练习：</strong>列出回零前置条件、完成反馈和失败反馈；说明“已使能”为什么不等于“已回零”。</p>
<p><a href="https://www.bilibili.com/video/BV1FWzcBPE4q/" target="_blank" rel="noopener noreferrer">在B站打开原视频 ↗</a></p>
</section>

<section class="video-card" id="encoder" data-video-platform="B站" data-video-topic="运动与通信">
<h3>上海了淼GME-58L-EC系列EtherCAT编码器与汇川中型PLC AM403 InoProShop应用教程2</h3>
<p class="video-meta">B站 · 上海了淼编码器厂家 · 中文</p>
<p>配合章节：<a href="../ch13/">第 13 章</a>、<a href="../ch14/">第 14 章</a>、<a href="../ch16/">第 16 章</a></p>
<p><strong>建议看法：</strong>按建工程、配置编码器、读取数据的顺序，对照自己的设备树和过程数据。</p>
<p><strong>推荐理由：</strong>设备厂家给出了具体编码器与控制器的配合场景，便于练习从设备对象追到程序变量。</p>
<p><strong>适用条件：</strong>示例设备为 GME-58L-EC 与 AM403；设备描述文件、数据类型和参数不能直接套到其他编码器。</p>
<p><strong>看后练习：</strong>画出编码器 → EtherCAT 过程数据 → PLC 变量 → 工程单位的四步路径，并标注每一步的单位。</p>
<p><a href="https://www.bilibili.com/video/BV1LYLtzbErq/" target="_blank" rel="noopener noreferrer">在B站打开原视频 ↗</a></p>
</section>

<section class="video-card" id="pou" data-video-platform="YouTube" data-video-topic="工程与编程">
<h3>What Are the Different Types of POUs Available in CODESYS?</h3>
<p class="video-meta">YouTube · RealPars · 英语；字幕以播放器可用选项为准</p>
<p>配合章节：<a href="../ch09/">第 9 章</a>、<a href="../ch23/">第 23 章</a></p>
<p><strong>建议看法：</strong>03:32 Program → 04:17 Function → 05:09 Function Block，按三个章节逐段比较。</p>
<p><strong>推荐理由：</strong>视频目录直接按三种 POU 分段，适合对照本书内存模型与功能块实例。</p>
<p><strong>适用条件：</strong>CODESYS 概念讲解；汇川平台的具体库、版本与工程入口以第 15 章及目标软件为准。</p>
<p><strong>看后练习：</strong>给两台电机各建一个功能块实例，预测只启动其中一台时，另一台的内部状态会不会改变。</p>
<p><a href="https://www.youtube.com/watch?v=GfQV6rA61ho" target="_blank" rel="noopener noreferrer">在YouTube打开原视频 ↗</a></p>
</section>

<section class="video-card" id="pid" data-video-platform="YouTube" data-video-topic="模拟量与PID">
<h3>What Is PID Control? | Understanding PID Control, Part 1</h3>
<p class="video-meta">YouTube · MATLAB / MathWorks，Brian Douglas · 英语；字幕以播放器可用选项为准</p>
<p>配合章节：<a href="../ch12/">第 12 章</a></p>
<p><strong>建议看法：</strong>全片约 12 分钟；先辨认给定、测量、误差与控制输出，再看 P/I/D。</p>
<p><strong>推荐理由：</strong>MathWorks 的原理解说先建立反馈控制的直觉，适合作为本书公式推导前的预习。</p>
<p><strong>适用条件：</strong>原理与仿真课程；不直接给出本书温控对象的整定参数。</p>
<p><strong>看后练习：</strong>用水箱或温控箱各举一例，写出设定值 SP、过程值 PV、控制输出及其单位。</p>
<p><a href="https://www.youtube.com/watch?v=wkfEZmsQqiA" target="_blank" rel="noopener noreferrer">在YouTube打开原视频 ↗</a></p>
</section>

<section class="video-card" id="windup" data-video-platform="YouTube" data-video-topic="模拟量与PID">
<h3>Anti-windup for PID control | Understanding PID Control, Part 2</h3>
<p class="video-meta">YouTube · MATLAB / MathWorks，Brian Douglas · 英语；字幕以播放器可用选项为准</p>
<p>配合章节：<a href="../ch12/">第 12 章</a></p>
<p><strong>建议看法：</strong>先看 Part 1，再看本片（约 11 分钟）；把注意力放在限幅前后的输出和积分状态。</p>
<p><strong>推荐理由：</strong>从理想控制器转向执行器饱和，适合解释“输出已经顶住，积分为什么还在增加”。</p>
<p><strong>适用条件：</strong>用于理解抗饱和思路；不同 PLC PID 库的积分状态、限幅与回算接口需要查本机手册。</p>
<p><strong>看后练习：</strong>画出输出限制为 100% 时的期望输出与实际输出，再预测取消大偏差后哪种情况恢复更慢。</p>
<p><a href="https://www.youtube.com/watch?v=NVLXCwc8HzM" target="_blank" rel="noopener noreferrer">在YouTube打开原视频 ↗</a></p>
</section>

<section class="video-card" id="modbus" data-video-platform="YouTube" data-video-topic="运动与通信">
<h3>How does Modbus Communication Protocol Work?</h3>
<p class="video-meta">YouTube · RealPars · 英语；字幕以播放器可用选项为准</p>
<p>配合章节：<a href="../ch14/">第 14 章</a>、<a href="../ch21/">第 21 章</a></p>
<p><strong>建议看法：</strong>00:55 消息结构 → 02:11 数据模型 → 03:17 功能码和地址 → 05:51 正常与异常响应。</p>
<p><strong>推荐理由：</strong>公开视频给出了完整分段，便于把帧结构、寄存器与异常响应逐项对应。</p>
<p><strong>适用条件：</strong>视频中的软件和寄存器示例不替代设备寄存器表；RTU 与 TCP 的封装需要分别核对。</p>
<p><strong>看后练习：</strong>为读取一个温度值写出站号、功能码、起始偏移、寄存器数量、数据类型与单位。</p>
<p><a href="https://www.youtube.com/watch?v=JBGaInI-TG4" target="_blank" rel="noopener noreferrer">在YouTube打开原视频 ↗</a></p>
</section>

## 怎样判断自己已经看懂

看完后留下三样东西：一张标明输入与输出的图、一份预期与实测对照、一句话解释出现差异的原因。答不出来时，回看对应片段，再用更小的例子验证。

外部视频的权利归原作者或权利人所有，本站仅提供源站链接，不重新分发视频、音轨或字幕。打不开时，可用卡片上的完整标题和发布者到源站查找；原理学习仍可使用对应章节的动画与实验。
