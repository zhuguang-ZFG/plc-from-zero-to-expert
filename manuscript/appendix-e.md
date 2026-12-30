# 附录 E　实验清单与接线图索引

> 全书 24 章每章配一个最小可验证实验。实验代码多数为按标准与公开文档编写的参考实现，尚未在 InoProShop/AutoShop/TIA 实编译或实机运行；投入现场前须结合设备型号、固件版本与官方手册核对，并遵守每章给出的安全边界。

---

## E.1 实验总表

| 章 | 实验 | 核心验证点 | 环境 | 安全等级 |
| --- | --- | --- | --- | --- |
| 1 | 50 余行 ST 的启保停（[1.10](ch01.md)） | 急停、反馈监视、5 种异常 | 仿真/软 PLC | 低（纯逻辑） |
| 2 | 1 ms 与 10 ms 任务捕捉 5 ms 脉冲（[2.9](ch02.md)） | 扫描周期、抖动与脉冲丢失率 | 仿真/实机 | 低 |
| 3 | AM401 配 24 V 电源、急停链与 8 入 8 出（[3.10](ch03.md)） | 源型/漏型、接线与急停链 | 断电接线 + 24 V 实验台 | 中（电气） |
| 4 | 建立第一个 AM600 工程，配置 1 ms / 4 ms 任务（[4.7](ch04.md)） | 工程结构、任务执行顺序 | 软 PLC/实机 | 低 |
| 5 | 三台泵轮换：ST、LAD、SFC 对比（[5.7](ch05.md)） | 语言选型、代码量与可读性 | 仿真 | 低 |
| 6 | 配方结构体：掉电保持与版本兼容（[6.9](ch06.md)） | `RETAIN`/`PERSISTENT`、结构体版本 | 仿真/实机 | 低 |
| 7 | 滑动平均与一阶低通滤波（[7.8](ch07.md)） | 噪声抑制 vs 相位滞后 | 仿真 | 低 |
| 8 | 传送带联锁：LAD 与 ST 双实现（[8.7](ch08.md)） | 2 s 堵料确认、故障锁存、单一写入者 | 仿真/24 V 实验台 | 中 |
| 9 | 两种流量计的统一读取（[9.6](ch09.md)） | 接口/降级调度、切换不丢累计 | 仿真 | 低 |
| 10 | 清洗工位 CASE 状态机（[10.8](ch10.md)） | 12 状态、6 类异常、暂停/恢复 | 仿真 | 中（含加热概念） |
| 11 | 定时误差测量 + 连续时间确认（[11.8](ch11.md)） | 调用次数、确认与恢复延时 | 仿真 | 低 |
| 12 | 一阶对象 + PID 阶跃响应（[12.8](ch12.md)） | 超调 <10%、A/B/C 三组参数 | 数值仿真 | 低 |
| 13 | 单轴往返定位与跟随误差观察（[13.8](ch13.md)） | 回零、定位、ErrorStop 与复位 | 低速空载实验台/仿真 | 高（运动） |
| 14 | Modbus RTU 温控表读取与轮询分析（[14.9](ch14.md)） | 字节序、超时、故障保持 | 断电接线 + 只读通信 | 中 |
| 15 | 双工位装配机骨架程序（[15.9](ch15.md)） | 四层结构、三模式、下载全部 | 仿真/24 V 实验台 | 中 |
| 16 | 两轴电子凸轮飞剪简化模型（[16.9](ch16.md)） | CAM 表、DC 同步、切入相位 | 纯仿真/低速空载 | 高（多轴） |
| 17 | 把双工位装配机裁剪到 H5U（[17.8](ch17.md)） | 软元件映射与缺失功能替代 | 离线规划/仿真 | 低 |
| 18 | 3 画面 + 8 报警 + 2 配方（[18.9](ch18.md)） | 变量映射、报警闭环、掉电恢复 | 仿真/低压实验台 | 低 |
| 19 | 清洗工位状态机移植到 S7-1200 G2（[19.8](ch19.md)） | ST→SCL、GVL→DB、等价验证 | 仿真 | 低 |
| 20 | 装配机风险评估与安全回路图（[20.7](ch20.md)） | 风险评价、PL、双通道/STO/EDM | 文档设计 | 高（安全设计） |
| 21 | 5 种人为故障的定位演练（[21.8](ch21.md)） | 断线/EMC/掉站/超时/保持性 | 隔离动力实验台 | 高（故障注入） |
| 22 | OPC UA 数据入库与 OEE 报表（[22.9](ch22.md)） | 信息建模、订阅、A×P×Q | 测试网段 | 中（信息安全） |
| 23 | 10 个单元测试 + 并发竞态修复（[23.8](ch23.md)） | 断言、双缓冲/MUTEX、Trace 对比 | 仿真 | 低 |
| 24 | 产品系列库设计 + ADR + 技术评审（[24.9](ch24.md)） | L0–L4 库、配置化、评审纪要 | 设计评审 | 低 |

完成第 14、16、20、22 章后，可用[附录 G 的包装线记录](appendix-g.md)做跨章复算，按[交付演练清单](appendix-g.md#handover)互评。全程离线，不连接设备。

---

## E.2 实验环境三档配置（回顾第 1 章）

| 档位 | 组成 | 可完成实验 |
| --- | --- | --- |
| A 纯软件 | InoProShop/CODESYS 软 PLC、AutoShop/TIA 仿真、OPC UA Client、数据库 | 1、2、4–12、17、19、22–24 |
| B 24 V 实验台 | AM/H5U CPU、DI/DO/AI/AO 模块、24 V 电源、按钮/指示灯、4–20 mA 信号源、Modbus 仪表、HMI | 3、8、13（低速）、14、15、18、21 |
| C 运动与安全实验台 | EtherCAT 伺服、硬限位、原点开关、安全继电器/安全 PLC、STO、急停与光幕 | 13、16、20、21（完整版） |

> 硬件实验必须在断电状态下接线，经上电前核对后逐步送电；涉及运动、安全、故障注入的实验须由具备资质的人员在隔离危险区条件下进行（第 16、20、21 章）。

---

## E.3 图示、接线图与动画索引

> 全站共收录 147 幅原创 SVG 插图：本节索引 19 幅梯形图及入门逻辑图与 67 幅概念原理动画，另有专题图谱中的 55 幅动画，以及[实物与动作图集](atlas-hardware.md)中的 6 幅分步动画；`lad-timer-counter.svg` 在第 8、11 章共用，全站合计 151 处 SVG 插图引用。配套外部视频与观看练习见[视频伴学](video-guide.md)。

### 专题图谱

| 图谱 | 内容 |
| --- | --- |
| [从实物到动作](atlas-hardware.md) | 新增 8 张实物照片与 6 幅分步动作动画，逐图附作者、来源与许可 |
| [传感器与执行器实物](atlas-sensors.md) | 20 幅实物照片，来源、作者、许可和处理方式见各图说明 |
| [PLC 接线 W01–W20](atlas-wiring.md) | 20 幅原创动画，覆盖数字量、模拟量、屏蔽接地与总线 |
| [运动控制与传动 D01–D15](atlas-drives.md) | 15 幅原创动画，覆盖变频器、伺服与机械传动 |
| [工艺与故障排查 P01–P20](atlas-process.md) | 20 幅原创动画，按动作、反馈与时序复核故障证据 |

### 梯形图（LAD）与入门逻辑图（SVG，CC BY-SA 4.0，见仓库 `LICENSE`）

| 文件 | 内容 | 相关章节 |
| --- | --- | --- |
| `assets/lad/lad-input-contact.svg` | 常闭实物按钮与程序触点：松开、按下和断线三种输入情况 | 第 8 章 |
| `assets/lad/lad-series-parallel.svg` | 四组输入下串联 AND 与并联 OR 的逐步对照 | 第 8 章 |
| `assets/lad/lad-coil-memory.svg` | 普通线圈与复位优先 RS 锁存的五步输入序列 | 第 8 章 |
| `assets/lad/lad-start-stop.svg` | 启保停 13 步慢放：输入端子、输入映像、内部状态与物理输出 | 第 8 章 |
| `assets/lad/lad-conveyor.svg` | N10～N60 传送带逻辑结构图：首拍同步、TON、复位接受、故障保持、运行保持与输出 | 第 8 章 |
| `assets/lad/lad-timer-counter.svg` | TON/TOF/TP 同输入逐调用对比 | 第 8、11 章 |
| `assets/lad/lad-edge.svg` | 电平直接输入 R_TRIG/F_TRIG 的逐调用对比 | 第 11 章 |
| `assets/lad/lad-alarm-mode.svg` | 顶层联锁 LAD：模式互锁、安全前置、报警汇总与总使能输出 | 第 15 章 |

### 原创概念动画（SVG，CC BY-SA 4.0，见仓库 `LICENSE`）

| 文件 | 内容 | 相关章节 |
| --- | --- | --- |
| `assets/animations/scan-cycle.svg` | 扫描周期：输入映像采样与输出刷新 | 第 2 章 |
| `assets/animations/task-scheduling.svg` | 多任务周期调度、优先级抢占与 CPU 负载 | 第 2、11 章 |
| `assets/animations/pnp-npn-input.svg` | PNP/NPN 传感器动作时的输入电流回路 | 第 3 章 |
| `assets/animations/encoder-ab-phase.svg` | 增量编码器 A/B 正交波形与判向 | 第 3、13 章 |
| `assets/animations/motor-contactor.svg` | PLC 输出经中间继电器驱动接触器与三相电机 | 第 3、15 章 |
| `assets/animations/analog-4-20ma-loop.svg` | 两线制 4–20 mA 电流回路（4 mA 与 20 mA 对比） | 第 3、12 章 |
| `assets/animations/learning-path.svg` | L1–L4 能力分级与三阶段学习路线 | 第 1 章 |
| `assets/animations/inoproshop-project.svg` | InoProShop 工程树、多任务调度与下载流程 | 第 4 章 |
| `assets/animations/language-compare.svg` | 同一逻辑的 ST / LAD / SFC 对照与 Ed4 变化 | 第 5 章 |
| `assets/animations/data-types-scope.svg` | 数据类型族与作用域/保持性内存 | 第 6 章 |
| `assets/animations/st-eval-order.svg` | AND 不短路越界 vs AND_THEN 短路保护 | 第 7 章 |
| `assets/animations/fbd-signal-flow.svg` | FBD 信号流与 EN/ENO 陷阱 | 第 8 章 |
| `assets/animations/pou-memory.svg` | FUNCTION 无状态 vs FUNCTION_BLOCK 多实例内存模型 | 第 9 章 |
| `assets/animations/wash-state-machine.svg` | 清洗工位 12 状态 CASE 状态机与异常复位回路 | 第 10 章 |
| `assets/animations/timer-jitter.svg` | 1 ms 与 10 ms 任务下 TON 定时误差对比 | 第 11 章 |
| `assets/animations/pid-loop.svg` | PID 闭环回路、扰动与抗积分饱和 | 第 12 章 |
| `assets/animations/axis-homing.svg` | 单轴回零、软限位与硬限位减速距离 | 第 13 章 |
| `assets/animations/modbus-poll.svg` | Modbus RTU 主从轮询、请求/响应帧与 CRC | 第 14 章 |
| `assets/animations/ethercat-dc.svg` | EtherCAT 菊花链帧转发与 DC 同步 | 第 14、16 章 |
| `assets/animations/opc-ua-subscription.svg` | OPC UA 轮询对比订阅：采样、队列、死区与发布 | 第 14、22 章 |
| `assets/animations/cam-flyknife.svg` | 两轴电子凸轮飞剪同步与 CAM 表曲线 | 第 16 章 |
| `assets/animations/platform-h5u-am.svg` | H5U/AutoShop 与 AM/InoProShop 对照与迁移 | 第 17 章 |
| `assets/animations/hmi-closed-loop.svg` | HMI 报警与配方闭环、变量映射 | 第 18 章 |
| `assets/animations/tia-mapping.svg` | InoProShop/CODESYS 与 TIA Portal 概念映射 | 第 19 章 |
| `assets/animations/safety-loop.svg` | 双通道急停、安全继电器、EDM 与 STO | 第 20 章 |
| `assets/animations/fault-tree.svg` | 五层诊断信息与通信故障树 | 第 21 章 |
| `assets/animations/data-pipeline.svg` | PLC→OPC UA→SCADA/MES→数据库→OEE 数据管道 | 第 22 章 |
| `assets/animations/double-buffer.svg` | 共享缓冲竞态撕裂 vs 双缓冲快照 | 第 23 章 |
| `assets/animations/library-layers.svg` | L0–L4 平台化库分层与配置驱动 | 第 24 章 |
| `assets/animations/start-stop-scan.svg` | 启动沿与停止优先 | [图 1-2](ch01.md) |
| `assets/animations/scan-lamp.svg` | 按钮到灯：四处数值与扫描阶段分步对照 | [图 2-5](ch02.md) |
| `assets/animations/ton-restart.svg` | TON：连续等满，中断清零重来 | [图 11-5](ch11.md) |
| `assets/animations/edge-count.svg` | 本次与上次比较：持续遮挡只计一件 | [图 11-6](ch11.md) |
| `assets/animations/analog-scale.svg` | 4–20 mA：电流、原始码、比例与工程量 | [图 12-4](ch12.md) |
| `assets/animations/last-writer.svg` | 输出映像：最后一次写入 | [图 2-3](ch02.md) |
| `assets/animations/sample-blind.svg` | 采样盲区：同宽脉冲的两种相位 | [图 2-4](ch02.md) |
| `assets/animations/io-rack.svg` | 扩展机架与通道余量 | [图 3-12](ch03.md) |
| `assets/animations/library-rebuild.svg` | 换一台电脑，库还能解析吗？ | [图 4-2](ch04.md) |
| `assets/animations/pump-deadtime.svg` | 三泵轮换：先断后合 | [图 5-2](ch05.md) |
| `assets/animations/byte-mask.svg` | 从一个字节提取第 2 位 | [图 6-2](ch06.md) |
| `assets/animations/filter-step.svg` | 同一阶跃，两种滤波响应 | [图 7-2](ch07.md) |
| `assets/animations/jam-sensor.svg` | 输送带光电堵料检测 | [图 8-5](ch08.md) |
| `assets/animations/flow-dispatch.svg` | 同一个接口，两种流量来源 | [图 9-2](ch09.md) |
| `assets/animations/reset-not-start.svg` | 复位不等于启动 | [图 10-2](ch10.md) |
| `assets/animations/pwm-duty.svg` | PWM：周期不变，改变高电平宽度 | [图 11-4](ch11.md) |
| `assets/animations/limit-windup.svg` | 执行器限幅与积分累积 | [图 12-2](ch12.md) |
| `assets/animations/pid-overshoot.svg` | 阶跃响应：超调量分母选什么？ | [图 12-3](ch12.md) |
| `assets/animations/axis-lag.svg` | 同一时刻读出跟随误差 | [图 13-2](ch13.md) |
| `assets/animations/gear-ratio.svg` | 电子齿轮：同起点的 2∶1 跟随 | [图 13-3](ch13.md) |
| `assets/animations/stream-buffer.svg` | 一次接收不等于一条消息 | [图 14-4](ch14.md) |
| `assets/animations/trace-trigger.svg` | Trace：为什么要留预触发数据？ | [图 15-2](ch15.md) |
| `assets/animations/xy-path.svg` | 同一起点和终点，两种刀路 | [图 16-2](ch16.md) |
| `assets/animations/roll-radius.svg` | 卷径变大，转速为什么要降低？ | [图 16-3](ch16.md) |
| `assets/animations/pulse-dir.svg` | 脉冲与方向：数边沿，再看方向 | [图 17-2](ch17.md) |
| `assets/animations/alarm-ack.svg` | 报警确认与复位不是一回事 | [图 18-2](ch18.md) |
| `assets/animations/pn-name.svg` | 设备上线：先核对身份，再查模块 | [图 19-2](ch19.md) |
| `assets/animations/safety-evidence.svg` | 从触发到危险消失：验收看哪一刻？ | [图 20-2](ch20.md) |
| `assets/animations/cycle-overrun.svg` | 平均值掩盖了哪一次超期？ | [图 21-2](ch21.md) |
| `assets/animations/brake-feedback.svg` | 运动诊断：先查抱闸反馈 | [图 21-3](ch21.md) |
| `assets/animations/batch-lineage.svg` | 从单件码反查配方版本 | [图 22-2](ch22.md) |
| `assets/animations/mutex-handoff.svg` | 互斥访问：读者何时能看到新值？ | [图 23-2](ch23.md) |
| `assets/animations/port-replay.svg` | 跨平台回放：相同输入，不同输出 | [图 24-2](ch24.md) |
| `assets/animations/offset-fit.svg` | 速度与位置偏差：第三点检验 | [图 G-1](appendix-g.md) |
| `assets/animations/event-ack.svg` | 补传时，最大序号不等于连续进度 | [图 G-2](appendix-g.md) |
| `assets/animations/queue-drain.svg` | 上行恢复后，积压还要多久消化？ | [图 G-3](appendix-g.md) |
| `assets/animations/oee-offset.svg` | 两本停机账，为什么 OEE 没变？ | [图 G-4](appendix-g.md) |
| `assets/animations/stop-trace.svg` | 停止过程：转矩切断后仍在运动 | [图 G-5](appendix-g.md) |

### 照片与第三方素材（许可与署名见第 3 章“图片来源与许可”）

| 文件 | 内容 | 相关章节 |
| --- | --- | --- |
| `assets/ch03/beckhoff-rack-io.jpg` | 远程 I/O 耦合器与端子实物 | 第 3、15 章 |
| `assets/ch03/source-input-wiring.jpg` | PLC 输入源型接线示意 | 第 3 章 |
| `assets/ch03/relay-module.jpg` | PLC 继电器输出模块实物 | 第 3 章 |
| `assets/ch03/analog-module-wiring.jpg` | 模拟量输入模块接线示意 | 第 3、12 章 |
| `assets/ch03/control-panel.jpg` | PLC 控制柜实物 | 第 3、15 章 |
| `assets/ch03/relay_flyback_diode.gif` | 继电器线圈关断时加续流二极管 | 第 3 章 |
| `assets/ch03/relay_no_flyback_diode.gif` | 继电器线圈关断时未加续流二极管 | 第 3 章 |

### 文本图（Mermaid）

| 章节 | 图 |
| --- | --- |
| 第 10 章 | 清洗工位工艺流程时序图（sequenceDiagram） |
| 其余章节 | 以文本框图、时序表与状态迁移表表达，原始源码见各章 `.md` |

> 站点 CSS 与 Mermaid 初始化脚本位于 `manuscript/assets/site.css` 与 `manuscript/assets/mermaid-init.js`；第三方素材不得脱离其许可与署名单独再分发。

### 梯形图进阶案例补充

[第 11 章计件综合](ch11.md#qualified-count)新增 `lad-count-enable.svg`、`lad-count-qualified.svg`，分别演示使能门控位置和 18 次调用的双向稳定确认链路；配有[教学 FB](assets/examples/ladder/FB_QualifiedBatch.st)与[空白记录表](assets/examples/ladder/qualified-count-worksheet.csv)。

[顺序控制逐网络推演](ladder-sequence.md)新增 `lad-sequence-arrival.svg`、`lad-sequence-priority.svg` 两幅 11 步图，展示比较触点、条件 MOVE、提交与普通线圈；提供[教学 FB 源码](assets/examples/ladder/FB_SequenceLesson.st)和[空白逐网络记录表](assets/examples/ladder/sequence-worksheet.csv)。

[梯形图诊断训练](ladder-diagnostics.md)增加两幅原创分步图，并提供[空白排查记录表](assets/examples/ladder/diagnosis-worksheet.csv)：

| 插图 | 训练内容 |
| --- | --- |
| `assets/lad/lad-diagnostic-contacts.svg` | 五种输入情景下比较停止许可的正确触点与错误取反 |
| `assets/lad/lad-diagnostic-chain.svg` | 六组独立快照，区分程序命令、输出映像、端子电压与运行反馈 |

[案例与答案](ladder-cases.md)复用定时、边沿、模式图，并新增以下五幅原创图：

| 文件 | 教学目标 |
| --- | --- |
| assets/lad/lad-count.svg | CTU 独立复位引脚、保持电平与清零优先 |
| assets/lad/lad-interlock.svg | 同时请求、停止与许可的完整结果 |
| assets/lad/lad-sequence.svg | 旧状态、单次迁移、提交与故障复位 |
| assets/lad/lad-double-coil.svg | 覆盖、网络顺序与并联单线圈修正 |
| assets/lad/lad-gated-timer.svg | 跳过调用与 IN=0 调用的差异 |
