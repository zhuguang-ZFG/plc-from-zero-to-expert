---
hide:
  - toc
---

<div class="home-hero">
  <div class="home-hero-copy">
    <p class="home-eyebrow">PLC 工程学习手册 · 汇川 / IEC 61131-3</p>
    <h1>从一个信号，<br>走向整条产线。</h1>
    <p class="home-lead">PLC 从入门到精通。先看懂按钮怎样让电机转起来，再学会编程、调试与交付，把每一步理解变成可以验证的结果。</p>
    <div class="home-actions"><a class="home-button" href="workbench/">开始第一个实验 <span aria-hidden="true">↗</span></a><a class="home-text-link" href="learning-path/">查看六阶段路线 <span aria-hidden="true">→</span></a></div>
  </div>
  <div class="home-signal" aria-label="从输入到验证的学习过程">
    <span class="signal-kicker">把原理走一遍</span>
    <ol><li><span class="signal-number">01</span><div><strong>输入信号</strong><span>按钮按下，程序何时看见？</span></div></li><li><span class="signal-number">02</span><div><strong>控制逻辑</strong><span>顺着扫描，推演状态变化</span></div></li><li><span class="signal-number">03</span><div><strong>动作与验证</strong><span>对照命令、反馈与实验记录</span></div></li></ol>
    <a href="reading-guide/">第一次阅读？从这里开始 →</a>
  </div>
</div>

<div class="home-facts" aria-label="全书概览"><span><strong>24</strong> 章循序进阶</span><span><strong>3</strong> 个浏览器实验</span><span><strong>147</strong> 幅原创 SVG 图示</span><span><strong>7</strong> 个附录随时查阅</span></div>

## 先动手，把一个问题弄明白

想自己改程序？[进入 Rust 编译与仿真实验室](studio.md)，编辑 ST 或搭建串并联梯形图，对照输入映像、输出端子和设备动作，完成四个可执行实验。

不用安装编程软件。先预测下一步，再操作、观察和解释；三个实验从基础启停逐步走向故障恢复。

<div class="home-labs">
  <a class="home-lab" href="workbench/"><span class="home-card-label">实验 01 · 扫描与自保持</span><h3>松开按钮，为什么还在转？</h3><p>逐步走完采样、执行和刷新，对照梯形图理解启保停。</p><span class="home-card-action">打开桌面实验台 <span aria-hidden="true">→</span></span></a>
  <a class="home-lab" href="pulse-lab/"><span class="home-card-label">实验 02 · 采样与边沿</span><h3>传感器亮过，为什么没计数？</h3><p>调整脉宽和采样相位，找出程序错过信号的那一刻。</p><span class="home-card-action">试试短脉冲捕手 <span aria-hidden="true">→</span></span></a>
  <a class="home-lab" href="state-lab/"><span class="home-card-label">实验 03 · 故障与恢复</span><h3>确认报警后，为什么不能启动？</h3><p>逐拍区分确认、复位与重新启动，导出记录核对结果。</p><span class="home-card-action">推演故障状态机 <span aria-hidden="true">→</span></span></a>
</div>

<a class="hardware-entry" href="atlas-hardware/"><span class="home-card-label">8 张新增实物照片 · 6 幅分步动画</span><strong>从实物到动作：把部件、信号和程序对上号</strong><span>看接触器怎样吸合、气缸如何到位、编码器怎样辨向，再用看图题检查理解 →</span></a>

## 按自己的起点，走向下一阶段

想专练梯形图？打开[进阶与排错案例](ladder-cases.md)，从定时计件做到互锁、顺序控制和双线圈排错。

计件不准时，先做[第 11 章信号与事件综合练习](ch11.md#qualified-count)：分清稳定电平、确认沿和可接受事件，逐拍查出使能误造沿与同件重复计入。

看得懂横档，却不会独立查故障？试试[梯形图诊断训练](ladder-diagnostics.md)：先算命令，再沿输出映像、端子电压和运行反馈逐项取证，配套六组练习与空白记录表。

准备把单条横档串成动作流程？用[顺序控制逐网络推演](ladder-sequence.md)拆开一次调用，看清旧状态、候选覆盖、最终提交和输出写入，练习到位、停止、故障同时出现时的优先级。

看懂了却还不会独立做？先试[四道逐步例题](worked-examples.md)：从采样、计时、量程换算到故障恢复，先预测，再展开解析，最后改变条件重算。

零基础从第一篇开始；已有项目经验，可以从当前问题进入。配合[六阶段项目验收](learning-path.md)，用交付物判断自己是否掌握。

<div class="home-paths">
  <section class="home-path"><span class="path-number">01</span><div><p class="home-card-label">认知与准备 · 第 1–4 章</p><h3>看懂信号与扫描</h3><p>认识 PLC、硬件与工程环境，建立从输入到输出的完整路径。</p><p class="path-links"><a href="ch01/">PLC 全景</a><a href="ch02/">扫描周期</a><a href="ch03/">硬件接线</a><a href="ch04/">工程环境</a></p></div></section>
  <section class="home-path"><span class="path-number">02</span><div><p class="home-card-label">编程语言基础 · 第 5–9 章</p><h3>写出清楚、可验证的逻辑</h3><p>掌握 ST、LAD、数据类型与功能块，理解调用顺序和实例记忆。</p><p class="path-links"><a href="ch05/">语言体系</a><a href="ch06/">数据类型</a><a href="ch07/">ST</a><a href="ch08/">LAD / FBD</a><a href="ch09/">程序组织</a></p></div></section>
  <section class="home-path"><span class="path-number">03</span><div><p class="home-card-label">工程方法与核心功能 · 第 10–14 章</p><h3>组织一台设备的控制</h3><p>用状态机管理工序，学习计时、模拟量、运动与通信。</p><p class="path-links"><a href="ch10/">结构化设计</a><a href="ch11/">定时与计数</a><a href="ch12/">模拟量 / PID</a><a href="ch13/">运动基础</a><a href="ch14/">通信</a></p></div></section>
  <section class="home-path"><span class="path-number">04</span><div><p class="home-card-label">汇川平台实战 · 第 15–19 章</p><h3>把方法用进实际工程</h3><p>从组态、调试到 HMI，结合平台差异完成自己的工程。</p><p class="path-links"><a href="ch15/">InoProShop</a><a href="ch16/">汇川运动</a><a href="ch17/">H5U</a><a href="ch18/">HMI</a><a href="ch19/">西门子对照</a></p></div></section>
  <section class="home-path"><span class="path-number">05</span><div><p class="home-card-label">系统集成与可靠性 · 第 20–22 章</p><h3>让异常有证据，交付有依据</h3><p>建立安全边界，练习故障诊断、产线集成与版本交付。</p><p class="path-links"><a href="ch20/">功能安全</a><a href="ch21/">故障诊断</a><a href="ch22/">系统集成</a></p></div></section>
  <section class="home-path"><span class="path-number">06</span><div><p class="home-card-label">精通与进阶 · 第 23–24 章</p><h3>做出可复用、可接手的系统</h3><p>用测试约束变化，以架构、库与工程记录支撑长期维护。</p><p class="path-links"><a href="ch23/">高级编程与测试</a><a href="ch24/">架构与平台化</a><a href="appendix-g/">包装线综合算例</a></p></div></section>
</div>

<div class="home-resource"><div><p class="home-card-label">配合章节，边看边做</p><h2>视频伴学与随手查阅</h2><p>B 站与 YouTube 视频配有适用条件和看后练习；完整目录与附录方便按问题回查。</p></div><div class="home-resource-links"><a href="video-guide/">视频伴学 ↗</a><a href="00-目录/">全书目录 →</a><a href="appendix-e/">实验与图示索引 →</a></div></div>

**读图提示：** 看不清标注时，点“放大插图”并左右滑动。用“前进半秒”和“后退半秒”暂停推演；入门图下的“按步骤读图”可直接跳到对应画面。

## 图谱速查

| 要解决的问题 | 阅读入口 |
| --- | --- |
| 把接触器、气缸与运动机构的实物对应到动作和反馈 | [从实物到动作](atlas-hardware.md) |
| 识别传感器、执行器的外观和安装关系 | [传感器与执行器实物图集](atlas-sensors.md) |
| 对照输入输出、模拟量和总线的接线关系 | [PLC 接线图谱 W01–W20](atlas-wiring.md) |
| 理解变频器、伺服和机械传动 | [运动控制与传动图集 D01–D15](atlas-drives.md) |
| 按动作、反馈和时序排查故障 | [工艺与故障排查图集 P01–P20](atlas-process.md) |

## 版本与安全说明

本书的设备参数和接线示意必须结合对应型号、固件和版本的官方手册核对。实验图不替代生产设备电气图、风险评估或安全回路设计；急停和危险能量切断不得仅由普通 PLC 程序承担。

本仓库不重新分发汇川官方样本中的产品照片，仅链接官方资料。第三方图片与动画按各自许可署名，详见第 3 章末尾。
