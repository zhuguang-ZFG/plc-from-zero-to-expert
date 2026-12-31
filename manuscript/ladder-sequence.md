# 顺序控制逐网络推演：候选值怎样变成动作命令

[进阶案例的气缸顺序图](ladder-cases.md#sequence)已经说明“每轮根据旧状态选一步”。本页把一次调用拆成 11 个网络：你会看到临时值先变化、被更高优先条件覆盖、最终提交，然后才解码输出。先在纸上写预测，再播放。

**前置：** 能读懂串并联、普通线圈与整数比较，知道程序执行和输出刷新是不同阶段。尚不熟悉时先读[第 8 章](ch08.md)和[梯形图诊断训练](ladder-diagnostics.md)。

想先用四个网络做一次实验，可以到[梯形图排错实训](studio.md#ladder-repair)选择“顺序控制 · 同一扫描跳步”。先复现启动和到位同拍，再用拍初快照修正。该题只练待机、送料、加工和停止，本页继续推演多状态候选与故障优先级。

## 1. 三个状态变量，各管一件事 {#variables}

| 变量 | 用途 | 谁能在本轮写它 |
| --- | --- | --- |
| `oldState` | 本轮起点的快照，所有迁移条件都读它 | N10；之后保持不变 |
| `nextState` | 计算中的候选，先默认保持，再按优先级改写 | N10 初始化，N20～N63 有条件覆盖 |
| `state` | 持久状态，供下一轮使用 | 执行期间只由 N70 提交一次 |
| `xExtend / xRetract` | 由已提交状态得到的普通线圈变量 | 分别由 N80 / N90 写一次 |

状态值：0 等待、10 伸出、20 缩回、30 完成、90 故障。`start / reset` 是已经经过首拍处理的单次事件，不是直接接按钮电平；本页不重复实现边沿处理。`home / end / stop / permit` 在一次调用内固定。新建实例从 state=0 开始；图中从 state=10 开始，是截取“上一轮已在伸出”的中间过程。

N10 之前的 oldState/nextState 用 `?` 表示不依赖其遗留值；N10 会重新赋值。图中每张卡片按“本网络执行前 → 执行后”阅读。

图的输入栏采用简写：start/reset 对应源码的 xStartEvent/xResetEvent，home/end/stop/permit 对应 xHome/xEnd/xStop/xPermit；触点标注使用源码名称，便于逐行核对。

**MOVE 与普通线圈的区别：** 受条件控制的 MOVE 在条件为假时不写入目标，目标保留已有值；普通线圈在执行时会写 1，也会写 0。因此 nextState 每轮必须在 N10 初始化，两个输出线圈也必须每轮执行。本页比较触点如 `[oldState=10]` 表示“整数比较结果成立”，不是名为 `oldState=10` 的 BOOL 变量。平台实际比较块和 MOVE 使能接法以编辑器为准。

## 2. 先排好网络，再讨论优先级 {#networks}

| 网络 | 条件与动作 | 为什么放这里 |
| --- | --- | --- |
| N10 | state→oldState；oldState→nextState | 冻结起点，并给“不迁移”定义默认值 |
| N20 | oldState=0、新启动、无复位、原位 → nextState=10 | 正常启动 |
| N30 | oldState=10、前端到位 → nextState=20 | 正常缩回 |
| N40 | oldState=20、原位到位 → nextState=30 | 正常完成 |
| N50 | oldState=30 → nextState=0 | 完成状态显示一轮 |
| N61 | oldState≠90、停止 → nextState=0 | 停止覆盖普通迁移，不绕过已锁存故障 |
| N62 | oldState=90、新复位、原位 → nextState=0 | 只是候选复位；活动故障仍可拒绝 |
| N63 | 失许可 **或** 两位置同时为 1 → nextState=90 | 活动故障最后覆盖，包括覆盖复位候选 |
| N70 | nextState→state | 只在所有仲裁结束后提交 |
| N80 / N90 | state=10→xExtend；state=20→xRetract | 只按提交后的状态驱动输出变量 |

N61～N63 展开了原案例的 N60 仲裁区。正常迁移网络有四条，但相同的 oldState 不可能同时等于 0、10、20、30，因而正常分支互斥。临时 nextState 有多个明确、按顺序执行的写入点；这与[双普通线圈无意覆盖](ladder-cases.md#double-coil)不同。不要把这种候选计算方法推广成允许多个任务随意写持久状态。

## 3. 正常到位：为什么下一条网络仍读到 10？ {#arrival}

给定：旧状态 10；end=1；home=0；permit=1；其余输入 0。上一轮输出为 Extend=1、Retract=0。先回答：N30 后 nextState 是多少？N40 的 `oldState=20` 成立吗？到 N70 后，两个输出变量是否已经一起更新？

![从伸出到缩回的一次调用，逐网络显示比较、MOVE、状态提交与普通线圈](assets/lad/lad-sequence-arrival.svg)

*每步是同一次调用中的一个网络，不是下一次扫描。播放两秒一格只为阅读，不代表设备执行时间。原创图，CC BY-SA 4.0。*

??? question "先核对三个答案，再看完整记录"

    N30 把 nextState 改成 20，但 oldState 始终为 10。N40 的旧状态比较不成立，候选仍为 20。N70 只提交 state，输出还保持上一次写入；N80 撤销伸出，N90 才写入缩回。两输出写入之间的中间值不代表真实阀动作时序或硬件换向死区。

**逐网络记录（打印或无动画时可用）：**

<!-- trace-arrival:start -->

| 网络后 | oldState | nextState | state | xExtend | xRetract |
| --- | --- | --- | --- | --- | --- |
| N10 | 10 | 10 | 10 | 1 | 0 |
| N20 | 10 | 10 | 10 | 1 | 0 |
| N30 | 10 | 20 | 10 | 1 | 0 |
| N40 | 10 | 20 | 10 | 1 | 0 |
| N50 | 10 | 20 | 10 | 1 | 0 |
| N61 | 10 | 20 | 10 | 1 | 0 |
| N62 | 10 | 20 | 10 | 1 | 0 |
| N63 | 10 | 20 | 10 | 1 | 0 |
| N70 | 10 | 20 | 20 | 1 | 0 |
| N80 | 10 | 20 | 20 | 0 | 0 |
| N90 | 10 | 20 | 20 | 0 | 1 |

<!-- trace-arrival:end -->

只有一次状态提交，不等于整个程序的所有变量同时变化。若别的代码插在 N70 与 N90 之间，会读到尚未全部解码的输出；实际工程应明确调用顺序与读写所有权。本页没有建模任务抢占、立即输出或远程 I/O 刷新。

## 4. 同拍竞争：到位、停止、失许可同时发生 {#priority}

给定：旧状态仍为 10；end=1、stop=1、permit=0；home/start/reset 均为 0。用[空白逐网络记录表 CSV](assets/examples/ladder/sequence-worksheet.csv)先填 N30、N61、N63、N70、N80、N90 后的值，再播放验证。

![到位产生缩回候选、停止改为等待、活动故障最终覆盖为故障的逐网络过程](assets/lad/lad-sequence-priority.svg)

*与正常图使用相同网络；只改变输入。颜色表示逻辑路径，卡片用数字记录每个网络执行前后的值。原创图，CC BY-SA 4.0。*

??? question "候选曾经是 20，会不会发出一拍缩回命令？"

    本例不会。nextState 依次经历 10→20→0→90；N70 最终提交的是 90。xRetract 只在 N90 按 state=20 解码，所以本轮始终不被写成 1。若在 N30 后直接用候选驱动输出，便破坏了这里的仲裁边界。

**同拍竞争的完整记录：**

<!-- trace-priority:start -->

| 网络后 | oldState | nextState | state | xExtend | xRetract |
| --- | --- | --- | --- | --- | --- |
| N10 | 10 | 10 | 10 | 1 | 0 |
| N20 | 10 | 10 | 10 | 1 | 0 |
| N30 | 10 | 20 | 10 | 1 | 0 |
| N40 | 10 | 20 | 10 | 1 | 0 |
| N50 | 10 | 20 | 10 | 1 | 0 |
| N61 | 10 | 0 | 10 | 1 | 0 |
| N62 | 10 | 0 | 10 | 1 | 0 |
| N63 | 10 | 90 | 10 | 1 | 0 |
| N70 | 10 | 90 | 90 | 1 | 0 |
| N80 | 10 | 90 | 90 | 0 | 0 |
| N90 | 10 | 90 | 90 | 0 | 0 |

<!-- trace-priority:end -->

注意 N63 后图中 xExtend 仍可能为 1：它是前一轮留下的**程序变量值**，尚未执行 N80。不能把图中网络间的值换算成危险运动持续时间；物理输出、安全响应和机械停止时间须单独分析，参见[第 20 章](ch20.md)。

## 5. 把梯形图与可下载源码逐行对上 {#source}

[下载 FB_SequenceLesson.st](assets/examples/ladder/FB_SequenceLesson.st)。这是与图同序的教学 FB，未映射真实输出；不是可导入的完整工程。将事件、许可、位置输入赋值后，每周期调用一次。不要直接用输出区 state 作为外部写入口；图的 state=10 初态只用于离线截取和测试。

<!-- sequence-source:start -->

```iecst
FUNCTION_BLOCK FB_SequenceLesson
VAR_INPUT
    xStartEvent, xResetEvent : BOOL; // accepted one-call events; suppress startup events upstream
    xStop, xHome, xEnd : BOOL;
    xPermit : BOOL;
END_VAR
VAR_OUTPUT
    state : INT := 0; // lesson domain: 0, 10, 20, 30, 90
    xExtend, xRetract : BOOL;
END_VAR
VAR
    oldState, nextState : INT;
END_VAR

// N10: snapshot once; initialize the candidate on EVERY call.
oldState := state;
nextState := oldState;

// N20: ordinary transition, all selectors read the snapshot.
IF (oldState = 0) AND xStartEvent AND NOT xResetEvent AND xHome THEN
    nextState := 10;
END_IF;

// N30: reached the front endpoint.
IF (oldState = 10) AND xEnd THEN
    nextState := 20;
END_IF;

// N40: reached home.
IF (oldState = 20) AND xHome THEN
    nextState := 30;
END_IF;

// N50: done is visible for one call.
IF oldState = 30 THEN
    nextState := 0;
END_IF;

// N61: stop overrides ordinary transitions, but cannot clear a latched fault.
IF (oldState <> 90) AND xStop THEN
    nextState := 0;
END_IF;

// N62: only a fresh reset at home can leave the old fault state.
IF (oldState = 90) AND xResetEvent AND xHome THEN
    nextState := 0;
END_IF;

// N63: active causes override ALL previous candidates, including reset.
IF NOT xPermit OR (xHome AND xEnd) THEN
    nextState := 90;
END_IF;

// N70: the persistent state has exactly one runtime writer.
state := nextState;

// N80: ordinary coils, one writer each; no real hardware is mapped here.
xExtend := state = 10;

// N90: physical I/O refresh is outside this teaching block.
xRetract := state = 20;
END_FUNCTION_BLOCK
```

<!-- sequence-source:end -->

正文代码由下载文件同步，图的最终结果与原进阶案例的分支优先模型逐组合比较；下载源码也由受限 ST 测试解释器执行比较。该解释器只支持本仓库示例子集，不能替代目标 IDE 编译与 PLC 运行时验证。

## 6. 改条件，再独立推演 {#practice}

每题仍从指定旧状态重新开始；未列输入为 0，permit 默认 1。写出最终 state、两个输出，并指出哪个网络决定结果。

| 题目 | 旧状态与输入 |
| --- | --- |
| A 等待 | oldState=10，end=0 |
| B 正常完成 | oldState=20，home=1 |
| C 停止优先 | oldState=20，home=1，stop=1 |
| D 拒绝复位 | oldState=90，home=1，reset=1，permit=0 |
| E 复位不启动 | oldState=90，home=1，reset=1，start=1 |
| F 位置冲突 | oldState=10，home=1，end=1 |
| G 停止不能清故障 | oldState=90，stop=1 |

??? question "参考答案：每题说出决定性网络"

    A：state=10，Extend=1、Retract=0。无迁移成立，N10 的保持候选保留到提交。

    B：state=30，两输出 0。N40 产生完成候选；本轮 oldState=20，N50 不成立。下一轮旧状态为 30 时才返回等待。

    C：state=0，两输出 0。N40 曾写 30，但 N61 的停止覆盖为 0。

    D：state=90，两输出 0。N62 曾产生 0 候选，但 N63 仍检测到失许可，最终保持故障。

    E：state=0，两输出 0。N20 只接受旧状态 0，本轮旧状态为 90；N62 接受复位，不能在同轮重新启动。下一轮须有新的启动事件。

    F：state=90，两输出 0。N63 的位置冲突分支优先，不能把冲突当作同时到达两个位置。

    G：state=90，两输出 0。N61 显式排除旧故障态；没有有效复位时保持故障。

**通过条件：** 能独立填写两份 11 网络记录；解释“MOVE 不执行”和“普通线圈写 0”的区别；七道改变条件题全部给出决定网络；能说明本页缺少哪些设备级处理。

**模型边界：** 本页只处理 0/10/20/30/90 五个有效状态，没有动作超时、非法状态诊断、阀型差异、到位抖动或真实复位许可评估。停止在中途不会自动回原位，复位只允许在原位；不能据此推断关掉两个输出就已经停止或保持负载。进入[第 10 章](ch10.md)补齐诊断与恢复，再在目标平台验证声明、比较块、MOVE 接口、任务周期和实机行为。
