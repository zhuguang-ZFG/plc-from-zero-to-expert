# ADR 001：首版教学内核与浏览器接口

日期：2026-12-30。状态：已采用，范围限于首版教学工具。

## 选择

首版采用独立的 Rust lexer、parser、类型检查、表达式栈字节码和扫描 VM。CLI 与 WASM 共用 Session / Simulator；无第三方 Rust 依赖，无硬件 I/O。前端使用本地静态 HTML/CSS/JS 和 Worker，暂不加入 Monaco 或框架依赖。目的在于让单条语句、输入采样、输出提交和 FB 记忆容易观察、测试和完整恢复。

参考 RuSTy、IronPLC 和 OpenPLC 的架构资料，记录见 [来源](references.md)。IronPLC 的编译器/VM/playground 分层与本项目接近，是后续兼容范围扩展时的主要候选。本轮只读了项目说明、目录和概览，没有完成 API 适配或组件替换试验，因此不宣称独立实现比复用方案更成熟。选择小范围内核是为了先满足教材可观察扫描和快照的纵向验收；支持面、标准兼容和长期维护仍需持续评估。未复制这些项目的实现或资源。

## 支持矩阵

| 项目 | 首版行为 |
| --- | --- |
| 程序单元 | 一个 PROGRAM 或 FUNCTION_BLOCK；VAR_INPUT/VAR_OUTPUT/VAR |
| 类型 | BOOL、INT（-32768..32767）、TIME（u32 毫秒） |
| 语句 | 赋值、IF/ELSIF/ELSE、内置 FB 的完整命名实参调用 |
| 表达式 | 逻辑、比较、整数四则/取负；类型严格，无隐式转换；所有操作数求值 |
| TON | 按调用虚拟时间计算 ET，达到 PT 置 Q；IN 为 FALSE 清零；首次 TRUE 的 ET 为 0 |
| R_TRIG | CLK 上升沿产生一次调用的 Q；初始记忆 FALSE |
| CTU | CU 上升沿加一，RESET 优先，CV 在 INT 上限饱和，Q 为 CV >= PV；不在 PV 封顶 |
| 条件调用 | 未调用时 FB 引脚与记忆保持；TON 恢复调用时包含此前的虚拟经过时间 |
| 算术错误 | 溢出/除零使当前指令回滚、进入 Fault；输出端子保留上次提交值，需复位 |
| 时间 | 默认 10 ms 单任务；CLI 可指定非负、严格递增的采样时刻，单次推进 <=60000 ms |
| 快照 | 同一程序实例内恢复输入/输出/FB/PC/虚拟时间/设备及待处理反馈延迟；跨程序快照拒绝 |
| 历史 | 最多 256 帧，总变量单元限制 32768；大工程缩小窗口；回看后写操作截断未来 |
| 设备 | 输送带：mm/s、0.1 mm 位置、500 mm/s² 斜坡、光电；气缸：100 mm 行程、单电控返回 |
| I/O 绑定 | 开启设备后按 xFeedback/xPhotoBlocked/xExtended/xRetracted 绑定 BOOL 输入；按 xMotor/xRun/xForward/xExtend 顺序选首个已声明输出作为命令 |
| LD | 24 网络、6 并联支路、6 串联触点/支路；NO/NC、普通线圈、TON/R_TRIG；生成 ST 的行号映射回网络 |
| 源码与运行 | 修改后禁用执行；编译失败清除旧 Session；Worker 请求/响应带源码版本 |
| 工程文件 | JSON v1，源码、LD 文档和模型配置；不恢复运行到一半的状态；报告另外包含近期快照 |

未支持：完整 IEC 61131-3、数组/结构体/字符串、用户 FB 实例、循环、函数、保持区、多任务、真实 PLC 下载、自由引脚连线、ST→LD、逐触点求值记录、双向机械驱动、随机设备误差和离线安装缓存。

LD 触点着色是当前快照的变量观察值，可能与该语句执行前值不同；不能当作记录了完整求值过程。波形按快照序号排布，时间标签为虚拟时间，同一时刻可能有采样、执行、刷新多帧。计件实验原版 FB 没有电机输出，因此默认手动输入；互锁实验无双向电机模型。

WASM 桥有五个固定 ABI 符号，仅导出属性允许 unsafe_code lint 例外；实现中没有 unsafe 块和指针解引用，编译与运行模块仍 deny unsafe_code。静态字节输入和 UTF-8 JSON 输出避免加入绑定生成器，但大量变量时 JSON 历史开销较大，采用总单元上限约束。

## 可复核证据

- cargo test --manifest-path plc/Cargo.toml --offline：扫描隔离、定时边界、FB 记忆、溢出、除零、教材源码、设备延迟与快照。
- python tools/check_plc_core.py：518 个场景，每拍 9 个信号，对照独立 Python 模型。
- node --test tests/studio-core.test.cjs：原生/WASM 全状态一致、Session 原子输入/回看分支/失败失效、LD 逻辑和 FB。
- python tests/studio_browser.py：真实 WASM 编辑/诊断/行为改变、设备/故障、工程持久化/下载、LD 编辑/撤销/执行，以及 320～1440 px 页面宽度。
- Windows/Linux 检查已配置到 CI；本地 Windows 结果与远程 CI 结果分别记录，不把配置等同于通过。
