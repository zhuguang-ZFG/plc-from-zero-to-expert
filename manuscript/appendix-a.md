# 附录 A　术语中英对照表

> 收录本书及 PLC 工程现场高频术语约 300 条，按主题分组。厂商特有名称以对应官方手册为准；缩写在同一术语多次出现时合并列出。

## A.1 标准、系统与通用概念

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 可编程逻辑控制器 | Programmable Logic Controller, PLC | 工业控制核心控制器 |
| 可编程控制器 | Programmable Controller | IEC 标准用语 |
| 国际电工委员会 | International Electrotechnical Commission, IEC | 标准组织 |
| 国际标准化组织 | International Organization for Standardization, ISO | 标准组织 |
| 电气电子工程师学会 | Institute of Electrical and Electronics Engineers, IEEE | 标准组织 |
| 自动化系统四层结构 | Automation Pyramid / ISA-95 Hierarchy | 现场/控制/监控/管理层 |
| 现场层 | Field Level | 传感器与执行器层 |
| 控制层 | Control Level | PLC 与运动控制层 |
| 监控层 | Supervisory Level | SCADA/HMI 层 |
| 管理层 | Management Level | MES/ERP 层 |
| 分布式控制系统 | Distributed Control System, DCS | 流程工业控制系统 |
| 数据采集与监视控制 | Supervisory Control And Data Acquisition, SCADA | 集中监控与历史数据 |
| 制造执行系统 | Manufacturing Execution System, MES | 工单、批次与追溯 |
| 企业资源计划 | Enterprise Resource Planning, ERP | 计划与经营管理系统 |
| 人机界面 | Human-Machine Interface, HMI | 操作员界面 |
| 工控机 | Industrial Personal Computer, IPC | 工业计算机 |
| 运动控制器 | Motion Controller | 多轴轨迹控制设备 |
| 远程 I/O | Remote I/O | 经总线扩展的 I/O |
| 边缘网关 | Edge Gateway | 协议转换与数据缓存 |
| 开放式系统互联参考模型 | OSI Reference Model | 网络分层模型 |
| 确定性 | Determinism | 响应时间上界可保证 |
| 实时性 | Real-Time | 在规定时限内完成响应 |
| 硬实时 | Hard Real-Time | 超时即视为失效 |
| 软实时 | Soft Real-Time | 允许偶发超时 |
| 抖动 | Jitter | 周期或响应时间偏差 |
| 扫描周期 | Scan Cycle / Cycle Time | 输入采样—程序执行—输出刷新 |
| 看门狗 | Watchdog Timer | 超时检测与复位机制 |
| 任务 | Task | 周期/事件触发的执行单元 |
| 循环任务 | Cyclic Task | 固定周期执行 |
| 事件任务 | Event Task | 事件触发执行 |
| 中断任务 | Interrupt Task | 硬件/定时中断触发 |
| 优先级 | Priority | 任务调度优先顺序 |
| 优先级反转 | Priority Inversion | 低优先级持锁阻塞高优先级 |
| 抢占 | Preemption | 高优先级打断低优先级 |
| 负载率 | CPU Load | 执行时间占周期比例 |
| 冷启动 | Cold Start | 复位全部变量后启动 |
| 暖启动 | Warm Start | 保留保持性变量后启动 |
| 热启动 | Hot Start | 保持运行状态重启 |
| 在线修改 | Online Change | 不停机替换部分代码 |
| 下载全部 | Download All | 停机后完整下载 |
| 源程序上传 | Source Upload | 从控制器读回源程序 |
| 强制 | Force | 覆盖实际信号值 |
| 监控表 | Watch Table / Watchlist | 在线变量监视 |
| 追踪/示波器 | Trace / Oscilloscope | 多变量时序记录 |
| 诊断缓冲区 | Diagnostic Buffer | 系统事件与故障日志 |
| 版本注记 | Version Note | 版本差异说明 |

## A.2 硬件、电气与选型

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 中央处理单元 | Central Processing Unit, CPU | 控制器核心模块 |
| 电源模块 | Power Supply Module | 系统供电 |
| 底板/机架 | Rack / Backplane | 模块安装与背板总线 |
| 背板总线 | Backplane Bus | 模块间内部总线 |
| 电源 | Power Supply, PS | 供电单元 |
| 数字量输入 | Digital Input, DI | 开关量输入 |
| 数字量输出 | Digital Output, DO | 开关量输出 |
| 模拟量输入 | Analog Input, AI | 连续信号输入 |
| 模拟量输出 | Analog Output, AO | 连续信号输出 |
| 源型输入 | Sourcing Input / PNP | 电流由输入点流出 |
| 漏型输入 | Sinking Input / NPN | 电流流入输入点 |
| 继电器输出 | Relay Output | 机械触点输出，交直流通用 |
| 晶体管输出 | Transistor Output | 高速直流输出 |
| 可控硅输出 | Thyristor / Triac Output | 交流高速开关输出 |
| 常开触点 | Normally Open Contact, NO | 未动作时断开 |
| 常闭触点 | Normally Closed Contact, NC | 未动作时闭合 |
| 强制导向触点 | Positive-Guided / Mirror Contact | 安全接触器机械联动触点 |
| 中间继电器 | Auxiliary Relay | 信号放大与隔离 |
| 接触器 | Contactor | 动力回路通断 |
| 热继电器 | Thermal Overload Relay | 电机过载保护 |
| 断路器 | Circuit Breaker | 短路与过载保护 |
| 熔断器 | Fuse | 过流保护 |
| 浪涌保护器 | Surge Protective Device, SPD | 雷电与操作过电压保护 |
| 端子排 | Terminal Block | 接线端子 |
| 线号 | Wire Number | 导线标识 |
| 端子号 | Terminal Number | 端子标识 |
| 主回路 | Main Circuit | 动力回路 |
| 控制回路 | Control Circuit | 逻辑与线圈回路 |
| 互锁 | Interlock | 互斥条件约束 |
| 自保持/自锁 | Self-Holding / Latch | 状态保持 |
| 急停 | Emergency Stop, E-Stop | 紧急停机功能 |
| 安全继电器 | Safety Relay | 安全逻辑与诊断器件 |
| 安全 PLC | Safety PLC | 认证安全控制器 |
| 安全转矩关闭 | Safe Torque Off, STO | 切断驱动器转矩输出 |
| 安全停止 1 | Safe Stop 1, SS1 | 受控减速后安全停止 |
| 安全制动控制 | Safe Brake Control, SBC | 抱闸安全控制 |
| 安全速度监控 | Safely-Limited Speed, SLS | 安全限速监控 |
| 24 V 直流供电 | 24 V DC Supply | 控制系统常用电源 |
| 负载阻抗 | Load Impedance | 回路允许阻抗 |
| 回路压降 | Voltage Drop | 导线电阻引起压降 |
| 隔离 | Isolation / Galvanic Isolation | 电气隔离阻断地环路 |
| 共模电压 | Common-Mode Voltage | 信号端对地电位差 |
| 共模抑制比 | Common-Mode Rejection Ratio, CMRR | 抑制共模干扰能力 |
| 电磁兼容 | Electromagnetic Compatibility, EMC | 抗扰与发射合规 |
| 电磁干扰 | Electromagnetic Interference, EMI | 干扰现象 |
| 屏蔽 | Shielding | 抑制辐射与耦合 |
| 保护地 | Protective Earth, PE | 安全接地 |
| 信号地 | Signal Ground | 信号参考地 |
| 等电位连接 | Equipotential Bonding | 电位均衡 |
| 单点接地 | Single-Point Grounding | 一点接地防环流 |
| 接地环路 | Ground Loop | 多点接地形成环流 |
| 4–20 mA 电流环 | 4–20 mA Current Loop | 带活零点的模拟量传输 |
| 活零点 | Live Zero | 4 mA 表示量程下限 |
| 两线制变送器 | Two-Wire Transmitter | 供电与信号共两线 |
| 三线制 | Three-Wire | 独立供电共参考地 |
| 四线制 | Four-Wire | 供电与信号完全隔离 |
| 分辨率 | Resolution | 最小可分辨变化量 |
| 精度 | Accuracy | 测量值与真值偏差 |
| 满量程 | Full Scale, FS | 量程上限 |
| 零点漂移 | Zero Drift | 零点随温度/时间变化 |
| 标定/校准 | Calibration | 建立输入与真值关系 |
| 线性化 | Linearization | 修正非线性响应 |
| 断线检测 | Wire Break Detection | 检测信号回路断开 |
| 超量程 | Overrange | 超出量程上限 |
| 串模干扰 | Differential-Mode Noise | 叠加在信号两极间 |
| 续流二极管 | Flyback / Freewheeling Diode | 吸收感性负载反电动势 |
| 防护等级 | Ingress Protection, IP | 防尘防水等级 |
| 浪涌 | Surge | 瞬态过电压/电流 |
| 接地故障 | Ground Fault | 对地异常导通 |
| 短路保护 | Short-Circuit Protection | 短路时限流或切断 |
| 环境等级 | Environmental Rating | 温湿度/振动/腐蚀适应等级 |
| 步进电机 | Stepper Motor | 开环脉冲驱动电机 |
| 伺服电机 | Servo Motor | 带反馈闭环驱动电机 |
| 编码器 | Encoder | 位置/速度反馈器件 |
| 增量编码器 | Incremental Encoder | 输出相对脉冲 |
| 绝对编码器 | Absolute Encoder | 上电即知绝对位置 |
| 旋转变压器 | Resolver | 抗恶劣环境角度传感器 |
| 霍尔传感器 | Hall Sensor | 磁场位置检测 |
| 光电传感器 | Photoelectric Sensor | 光电遮挡检测 |
| 接近开关 | Proximity Switch | 非接触位置检测 |
| 磁性开关 | Reed / Magnetic Switch | 气缸位置检测 |
| 限位开关 | Limit Switch | 机械行程极限检测 |
| 光幕 | Safety Light Curtain | 非接触安全保护 |
| 安全门联锁 | Guard Interlock | 防护门状态联锁 |
| 三色灯/信号塔 | Stack Light / Andon | 设备状态指示 |
| 蜂鸣器 | Buzzer | 声音报警 |

## A.3 编程语言、标准与 POU

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 结构化文本 | Structured Text, ST | IEC 高级文本语言 |
| 梯形图 | Ladder Diagram, LAD / LD | 图形联锁语言 |
| 功能块图 | Function Block Diagram, FBD | 信号流图形语言 |
| 顺序功能图 | Sequential Function Chart, SFC | 步与迁移的顺序语言 |
| 指令表 | Instruction List, IL | Ed4 已移除 |
| 结构化控制语言 | Structured Control Language, SCL | 西门子 ST 实现 |
| 程序组织单元 | Program Organization Unit, POU | 函数/功能块/程序统称 |
| 函数 | Function, FC | 无状态、有返回值 |
| 功能块 | Function Block, FB | 有实例状态 |
| 程序 | Program, PRG | 任务入口程序 |
| 组织块 | Organization Block, OB | 西门子系统事件入口 |
| 数据块 | Data Block, DB | 西门子全局/背景数据区 |
| 方法 | Method | 属于 FB 的函数 |
| 属性 | Property | 受控读写访问器 |
| 接口 | Interface | 能力契约 |
| 继承 | Inheritance / EXTENDS | 派生复用 |
| 多态 | Polymorphism | 同一接口不同实现 |
| 覆写 | Override | 重写基类方法 |
| 组合 | Composition | 持有其他实例复用 |
| 命名空间 | Namespace | 名称隔离 |
| 库 | Library | 可复用的 POU 与类型集合 |
| 设备树 | Device Tree | 硬件与任务组态树 |
| 设备描述 | Device Description | 硬件组态信息 |
| 任务配置 | Task Configuration | 周期/优先级/POU 绑定 |
| 全局变量表 | Global Variable List, GVL | 全局变量集合 |
| 变量 | Variable | 命名数据对象 |
| 形参 | Formal Parameter | POU 声明的参数 |
| 实参 | Actual Parameter | 调用时传入的值 |
| 输入变量 | VAR_INPUT | 按值传入 |
| 输出变量 | VAR_OUTPUT | 调用后写回 |
| 输入输出变量 | VAR_IN_OUT | 按引用传递 |
| 局部变量 | VAR | POU 内部变量 |
| 临时变量 | VAR_TEMP | 每次调用重新初始化 |
| 静态变量 | VAR_STAT | 跨调用保持 |
| 全局变量 | VAR_GLOBAL | 全局可见 |
| 保持性变量 | RETAIN Variable | 断电/重启保持 |
| 持久性变量 | PERSISTENT Variable | 掉电保持且写次数受限 |
| 枚举 | Enumeration, ENUM | 命名整数集合 |
| 结构体 | Structure, STRUCT | 命名字段集合 |
| 数组 | Array | 同类型元素集合 |
| 联合 | Union | 共享内存的多种解释 |
| 用户自定义类型 | User-Defined Type, UDT | 自定义数据类型 |
| 引用 | REFERENCE TO | 类型安全的别名 |
| 指针 | POINTER TO | 地址变量 |
| 泛型类型 | ANY / ANY_<type> | 通用参数类型 |
| 常量 | Constant | 编译期定值 |
| 条件编译 | Conditional Compilation | 按编译开关选择代码 |
| 布尔代数 | Boolean Algebra | 与/或/非运算体系 |
| 能流 | Power Flow | LAD 中的逻辑状态流 |
| 网络/梯级 | Network / Rung | LAD 的一条横档 |
| 触点 | Contact | LAD 条件元素 |
| 线圈 | Coil | LAD 输出元素 |
| 置位线圈 | Set Coil | 条件成立置 1 |
| 复位线圈 | Reset Coil | 条件成立清 0 |
| 双线圈 | Double Coil | 同一变量多处赋值隐患 |
| 边沿检测 | Edge Detection | 检测 0→1 或 1→0 跳变 |
| 上升沿 | Rising Edge | 0→1 跳变 |
| 下降沿 | Falling Edge | 1→0 跳变 |
| 短路求值 | Short-Circuit Evaluation | 按需跳过右侧表达式 |
| 表达式 | Expression | 运算符与操作数组合 |
| 运算符优先级 | Operator Precedence | 求值绑定顺序 |
| 语句 | Statement | 控制流指令 |
| 分支 | Branch / Selection | IF/CASE 选择 |
| 循环 | Loop | FOR/WHILE/REPEAT |
| 嵌套深度 | Nesting Depth | 控制结构嵌套层数 |
| 圈复杂度 | Cyclomatic Complexity | 分支复杂度指标 |
| 状态机 | State Machine | 状态与迁移模型 |
| 枚举状态机 | CASE State Machine | CASE + 枚举实现 |
| 状态表 | State Table | 数据驱动迁移表 |
| 分层架构 | Layered Architecture | 设备/单元/工艺/调度四层 |
| 单一写入者 | Single Writer | 变量仅一处赋值 |
| 代码评审 | Code Review | 按清单审查代码 |
| 架构决策记录 | Architecture Decision Record, ADR | 记录架构决策与后果 |
| 单元测试 | Unit Test | 对单个 POU 的断言测试 |
| 断言 | Assert | 开发期条件检查 |
| 测试用例 | Test Case | 输入与期望输出 |
| 回归测试 | Regression Test | 变更后重跑全套用例 |
| 静态检查 | Static Analysis | 不运行代码检查规范 |
| 版本控制 | Version Control | 追踪源码变更 |
| 目标系统 | Target System | 编译下载的运行平台 |
| 软 PLC | Soft PLC | 运行在 PC 上的 PLC 运行时 |
| 仿真 | Simulation | 无实机验证逻辑 |

## A.4 数据类型与运算

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 布尔型 | Boolean, BOOL | TRUE/FALSE |
| 位 | Bit | 最小二进制单位 |
| 字节 | Byte, BYTE | 8 位 |
| 字 | Word, WORD | 16 位 |
| 双字 | Double Word, DWORD | 32 位 |
| 长字 | Long Word, LWORD | 64 位 |
| 短整数 | Short Integer, SINT | 8 位有符号 |
| 无符号短整数 | USINT | 8 位无符号 |
| 整数 | Integer, INT | 16 位有符号 |
| 无符号整数 | UINT | 16 位无符号 |
| 双整数 | Double Integer, DINT | 32 位有符号 |
| 无符号双整数 | UDINT | 32 位无符号 |
| 长整数 | Long Integer, LINT | 64 位有符号 |
| 无符号长整数 | ULINT | 64 位无符号 |
| 实数 | Real, REAL | 32 位浮点 |
| 长实数 | Long Real, LREAL | 64 位浮点 |
| 时间型 | Time, TIME | 32 位毫秒时间 |
| 长时型 | Long Time, LTIME | 64 位纳秒时间 |
| 日期 | Date, DATE | 日期类型 |
| 日期时间 | Date and Time, DT / DTL | 日期与时间 |
| 字符串 | STRING | 单字节字符序列 |
| 宽字符串 | WSTRING | UTF-16 字符序列 |
| Unicode 字符串 | USTRING [Ed4] | UTF-8 字符序列 |
| 字符 | CHAR / WCHAR / UCHAR | 单字符类型 |
| 码元 | Code Unit | 编码最小单元 |
| 类型转换 | Type Conversion | 显式/隐式转换 |
| 隐式转换 | Implicit Conversion | 编译器自动转换 |
| 显式转换 | Explicit Conversion | 转换函数明确指定 |
| 溢出 | Overflow | 超出类型表示范围 |
| 符号扩展 | Sign Extension | 有符号数扩展位宽 |
| 截断 | Truncation | 舍去小数或高位 |
| 整数除法 | Integer Division | 结果为整数 |
| 取余 | Modulo, MOD | 整数余数 |
| 幂运算 | Exponentiation, EXPT | 乘方 |
| 限幅 | Limit, LIMIT | 限制在上下界之间 |
| 容差比较 | Tolerance Comparison | 浮点用误差范围比较 |
| 字节序 | Endianness / Byte Order | 多字节排列顺序 |
| 大端 | Big-Endian | 高字节在前 |
| 小端 | Little-Endian | 低字节在前 |
| 字交换 | Word Swap | 高低字顺序互换 |
| 位运算 | Bitwise Operation | 与/或/异或/移位 |
| 移位 | Shift, SHL / SHR | 位左移/右移 |
| 循环移位 | Rotate, ROL / ROR | 位循环移位 |
| 绝对值 | Absolute Value, ABS | 取非负值 |
| 平方根 | Square Root, SQRT | 开方 |

## A.5 定时、计数与运动控制

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 接通延时定时器 | Timer On Delay, TON | 输入持续为真后延时置位 |
| 断开延时定时器 | Timer Off Delay, TOF | 输入断开后延时复位 |
| 脉冲定时器 | Timer Pulse, TP | 定宽脉冲输出 |
| 预设时间 | Preset Time, PT | 定时设定值 |
| 经过时间 | Elapsed Time, ET | 已计时值 |
| 加计数器 | Count Up, CTU | 递增计数 |
| 减计数器 | Count Down, CTD | 递减计数 |
| 加减计数器 | Count Up/Down, CTUD | 双向计数 |
| 预设值 | Preset Value, PV | 计数目标 |
| 当前值 | Current Value, CV | 当前计数 |
| 高速计数器 | High-Speed Counter, HSC | 硬件计数通道 |
| 正交解码 | Quadrature Decoding | A/B 相 4 倍频判向 |
| 脉冲输出 | Pulse Train Output, PTO | 高速脉冲序列 |
| 脉冲宽度调制 | Pulse Width Modulation, PWM | 占空比可调输出 |
| 周期测量 | Period Measurement | 测量信号周期/频率 |
| 消抖 | Debounce | 滤除触点抖动 |
| 滤波 | Filtering | 抑制噪声 |
| 滑动平均 | Moving Average | N 点等权平均 |
| 一阶低通 | First-Order Low-Pass | 指数加权平滑 |
| 中值滤波 | Median Filter | 排序取中值去尖峰 |
| 相位滞后 | Phase Lag | 滤波引起的延迟 |
| 比例积分微分控制 | Proportional-Integral-Derivative, PID | 经典反馈控制 |
| 比例增益 | Proportional Gain, Kp | P 项系数 |
| 积分时间 | Integral Time, Ti | I 项时间常数 |
| 微分时间 | Derivative Time, Td | D 项时间常数 |
| 积分饱和 | Integral Windup | 积分项过度累积 |
| 抗积分饱和 | Anti-Windup | 限幅/回算/条件积分 |
| 无扰切换 | Bumpless Transfer | 手自动切换无跳变 |
| 位置式 PID | Positional PID | 输出绝对值 |
| 增量式 PID | Incremental PID | 输出增量 |
| 设定值 | Setpoint, SP | 目标值 |
| 过程值 | Process Value, PV | 实测反馈值 |
| 控制量 | Control Output, u | PID 输出 |
| 静差 | Steady-State Error | 稳态残余偏差 |
| 超调量 | Overshoot | 超过设定值的幅度 |
| 上升时间 | Rise Time | 达到目标区间时间 |
| 调节时间 | Settling Time | 进入并保持在误差带时间 |
| 整定 | Tuning | 确定 PID 参数 |
| 临界比例度法 | Ziegler-Nichols Ultimate Gain | 闭环振荡整定 |
| 阶跃响应法 | Step Response Method | 开环阶跃整定 |
| 一阶对象 | First-Order Process | 惯性环节模型 |
| 死区 | Deadband / Dead Zone | 不产生响应的输入区间 |
| 速度前馈 | Velocity Feedforward | 提前补偿速度指令 |
| 跟随误差 | Following Error | 目标位置与实际位置之差 |
| 电子齿轮 | Electronic Gearing | 固定速比同步 |
| 电子凸轮 | Electronic Camming | 非线性位置同步 |
| 凸轮表 | CAM Table | 主从位置对应表 |
| 直线插补 | Linear Interpolation | 多轴直线运动 |
| 圆弧插补 | Circular Interpolation | 多轴圆弧运动 |
| 运动组 | Motion Group | 插补轴集合 |
| 前瞻 | Look-Ahead | 提前规划拐角速度 |
| 回零/寻原点 | Homing / Reference Point | 建立机械零点 |
| 原点开关 | Home / Reference Switch | 回零触发开关 |
| 编码器零脉冲 | Index / Z Pulse | 高精度回零标记 |
| 软限位 | Software Limit | 控制器内行程限制 |
| 硬限位 | Hardware Limit | 物理开关行程限制 |
| 减速距离 | Braking Distance | v²/(2a) 所需距离 |
| 应用单位 | Application Units | 用户单位（mm/deg 等） |
| 电子齿轮比 | Electronic Gear Ratio | 电机/负载位移比 |
| 丝杠导程 | Lead Screw Lead | 每转直线位移 |
| 减速比 | Gear Ratio | 电机与输出转速比 |
| 惯量比 | Inertia Ratio | 负载与电机惯量之比 |
| 抱闸 | Holding Brake | 失电/停机保持负载 |
| 张力控制 | Tension Control | 放卷/收卷张力闭环 |
| 纠偏 | Edge Position Control, EPC | 料带边缘位置闭环 |
| 飞剪 | Flying Shear | 同步运动中裁切 |
| 分布式时钟 | Distributed Clocks, DC | EtherCAT 从站时钟同步 |
| 同步区 | Synchronous Zone | 同步运动阶段 |

## A.6 通信与网络

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 串行通信 | Serial Communication | 逐位传输 |
| 波特率 | Baud Rate | 每秒传输码元数 |
| 奇偶校验 | Parity Check | 简单差错检测 |
| 循环冗余校验 | Cyclic Redundancy Check, CRC | 帧差错检测 |
| RS-485 | Recommended Standard 485 | 差分半双工总线 |
| 终端电阻 | Termination Resistor | 匹配特性阻抗抑制反射 |
| 偏置电阻 | Bias Resistor | 空闲电平偏置 |
| 手拉手拓扑 | Daisy Chain Topology | 链式串联布线 |
| 主从通信 | Master-Slave Communication | 主站轮询、从站响应 |
| Modbus RTU | Modbus Remote Terminal Unit | 串行二进制帧协议 |
| Modbus TCP | Modbus over TCP/IP | 以太网封装 |
| 保持寄存器 | Holding Register | 可读写 16 位寄存器 |
| 输入寄存器 | Input Register | 只读 16 位寄存器 |
| 线圈 | Coil | 可读写位 |
| 离散输入 | Discrete Input | 只读位 |
| 功能码 | Function Code | Modbus 操作类型 |
| 异常响应 | Exception Response | 错误帧 |
| 事务标识 | Transaction Identifier | Modbus TCP 请求匹配 |
| 单元标识 | Unit Identifier, Unit ID | 网关后串行站号 |
| 网关 | Gateway | 协议转换设备 |
| 以太网 EtherCAT | Ethernet for Control Automation Technology | 实时工业以太网 |
| 从站控制器 | EtherCAT Slave Controller, ESC | 从站专用芯片 |
| 过程数据对象 | Process Data Object, PDO | 周期过程数据 |
| 服务数据对象 | Service Data Object, SDO | 非周期参数访问 |
| 设备描述文件 | ESI / GSD | 从站描述 XML/GSD |
| 应用状态 | AL Status | EtherCAT 从站状态 |
| 周期性数据 | Cyclic Data | 每周期交换数据 |
| 非周期性数据 | Acyclic Data | 按需交换数据 |
| PROFINET | Process Field Net | 西门子工业以太网 |
| 等时同步实时 | Isochronous Real-Time, IRT | PROFINET 同步模式 |
| OPC UA | OPC Unified Architecture | 跨平台工业通信标准 |
| 地址空间 | Address Space | OPC UA 节点集合 |
| 信息模型 | Information Model | 语义化数据结构 |
| 节点 | Node | 地址空间基本元素 |
| 订阅 | Subscription | 按变化/周期推送 |
| 死区（订阅） | Deadband | 变化阈值过滤 |
| 安全策略 | Security Policy | 签名与加密组合 |
| 证书 | Certificate | 身份与加密凭据 |
| 套接字 | Socket | 网络编程接口 |
| 传输控制协议 | Transmission Control Protocol, TCP | 面向连接可靠传输 |
| 用户数据报协议 | User Datagram Protocol, UDP | 无连接数据报 |
| 粘包/拆包 | TCP Sticky / Fragmented Packet | 字节流帧边界问题 |
| 心跳 | Heartbeat | 链路存活检测 |
| 重连 | Reconnect | 断线后自动恢复连接 |
| 超时 | Timeout | 等待响应上限 |
| 重试 | Retry | 失败后重复请求 |
| 网络分段 | Network Segmentation | 隔离不同安全区域 |
| 防火墙 | Firewall | 访问控制设备 |
| 非军事区 | Demilitarized Zone, DMZ | 内外网缓冲区域 |
| 虚拟专用网 | Virtual Private Network, VPN | 加密远程通道 |
| 网络时间协议 | Network Time Protocol, NTP | 时钟同步 |
| 精确时间协议 | Precision Time Protocol, PTP / IEEE 1588 | 高精度时钟同步 |
| IP 地址 | Internet Protocol Address | 网络节点地址 |
| 子网掩码 | Subnet Mask | 网络/主机位划分 |
| 介质访问控制地址 | MAC Address | 网卡物理地址 |
| 抓包 | Packet Capture | 报文录制分析 |

## A.7 安全、可靠性与维护

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 功能安全 | Functional Safety | 安全相关系统正确执行安全功能 |
| 风险评价 | Risk Assessment | 识别危险并估计风险 |
| 危险 | Hazard | 可能导致伤害的根源 |
| 伤害严重程度 | Severity, S | 风险评价参数 |
| 暴露频率 | Frequency of Exposure, F | 风险评价参数 |
| 避免可能性 | Possibility of Avoidance, P | 风险评价参数 |
| 性能等级 | Performance Level, PL | ISO 13849-1 输出 a～e |
| 安全完整性等级 | Safety Integrity Level, SIL | IEC 62061/61508 输出 1～3 |
| 安全相关部件 | Safety-Related Part of Control System, SRP/CS | 实现安全功能的部件链 |
| 平均危险失效前时间 | Mean Time To Dangerous Failure, MTTFd | 安全可靠性指标 |
| 诊断覆盖率 | Diagnostic Coverage, DCavg | 故障被检出的比例 |
| 共因失效 | Common Cause Failure, CCF | 多通道同时失效 |
| 冗余 | Redundancy | 多重备份提高容错 |
| 结构类别 | Category (B, 1–4) | ISO 13849-1 架构分类 |
| 安全功能 | Safety Function | 降低风险的控制功能 |
| 安全状态 | Safe State | 安全功能达成后的状态 |
| 停止类别 0/1/2 | Stop Category 0/1/2 | IEC 60204-1 停止方式 |
| 反馈监控 | External Device Monitoring, EDM | 检查外部接触器状态 |
| 旁路/静音 | Bypass / Muting | 受控临时屏蔽安全功能 |
| 上锁挂牌 | Lockout/Tagout, LOTO | 维护时隔离危险能量 |
| 本质安全设计 | Inherently Safe Design | 从源头消除危险 |
| 防护装置 | Guard | 物理隔离危险区 |
| 联锁装置 | Interlock Device | 门/防护与动力互锁 |
| 安全距离 | Safety Distance | 光幕等安装距离要求 |
| 失效安全 | Fail-Safe | 故障时进入安全状态 |
| 故障诊断 | Fault Diagnosis | 定位故障根因 |
| 故障树分析 | Fault Tree Analysis, FTA | 自顶向下逻辑关系分析 |
| 5 Why | Five Whys | 连续追问根因法 |
| 鱼骨图 | Fishbone / Ishikawa Diagram | 分类穷举原因 |
| 故障复现 | Fault Reproduction | 可控重现问题 |
| 故障注入 | Fault Injection | 主动制造故障验证诊断 |
| 根本原因分析 | Root Cause Analysis, RCA | 找出真正原因与预防措施 |
| 5 Whys 复盘 | Blameless Postmortem | 无责备复盘 |
| 点检 | Routine Inspection | 定期检查 |
| 备件 | Spare Parts | 替换件库存 |
| 固件升级 | Firmware Upgrade | 更新控制器/驱动固件 |
| 恢复演练 | Recovery Drill | 验证备份可恢复 |
| 工业信息安全 | Industrial Cybersecurity / OT Security | 保护控制网络与设备 |
| IEC 62443 | IEC 62443 Series | 工业控制系统信息安全标准 |
| 区域与管道 | Zones and Conduits | IEC 62443 分段模型 |
| 最小权限 | Least Privilege | 仅授予必要权限 |
| 审计追踪 | Audit Trail | 变更与操作留痕 |
| 变更管理 | Change Management | 受控变更流程 |

## A.8 工程、数据与集成

| 中文 | English / 缩写 | 说明 |
| --- | --- | --- |
| 工艺流程表 | Process Flow Table | 步序、条件、动作与超时 |
| I/O 清单 | I/O List | 地址、位号、类型与常态 |
| 时序图 | Timing Diagram / Sequence Diagram | 信号时间关系 |
| 状态迁移图 | State Transition Diagram | 状态与条件关系 |
| 命名规范 | Naming Convention | 统一标识符规则 |
| 匈牙利前缀 | Hungarian Notation | 类型前缀命名法 |
| 注释 | Comment | 解释意图的文本 |
| 变更记录 | Change Log | 修改历史 |
| 调试记录 | Commissioning Log | 现场调试与实测数据 |
| 验收报告 | Acceptance Report | 交付验收依据 |
| 报警字 | Alarm Word | 按位编码的报警集合 |
| 报警确认 | Alarm Acknowledgement | 操作员确认动作 |
| 报警历史 | Alarm History | 带时间戳的报警记录 |
| 配方 | Recipe | 一组工艺参数 |
| 批次 | Batch / Lot | 一次生产记录 |
| 工单 | Work Order | 生产任务单 |
| 追溯码 | Traceability Code / Barcode | 单件/批次标识 |
| 追溯 | Traceability | 正向与反向追踪 |
| 关系数据库 | Relational Database, RDBMS | SQL 结构化存储 |
| 时序数据库 | Time-Series Database | 高频时间序列存储 |
| 消息队列 | Message Queue | 异步解耦传输 |
| 数据字典 | Data Dictionary | 字段、类型与单位定义 |
| 全局唯一标识 | Globally Unique Identifier, GUID / UUID | 唯一标识 |
| 校验和 | Checksum | 数据完整性校验 |
| 时间戳 | Timestamp | 事件发生时刻 |
| 总体设备效率 | Overall Equipment Effectiveness, OEE | 可用率×性能率×质量率 |
| 可用率 | Availability, A | 计划运行时间占比 |
| 性能率 | Performance, P | 实际产出与理论节拍比 |
| 质量率 | Quality, Q | 良品率 |
| 节拍 | Cycle Time / Takt Time | 单件生产时间 |
| 产能 | Throughput / Capacity | 单位时间产出 |
| 握手 | Handshake | 双方确认的数据交接 |
| 阻塞 | Starvation / Blocking | 上下游等待状态 |
| 降级运行 | Degraded Operation | 部分功能受限运行 |
| 平台化 | Platformization | 跨产品复用架构与库 |
| 设备模板 | Equipment Template | 可配置的标准设备程序 |
| 配置化 | Configuration-Driven | 参数与选型驱动行为 |
| 版本四件套 | Version Bundle | 程序/参数/HMI/固件绑定 |
| 制品 | Artifact | 构建输出的可归档文件 |
| 持续集成 | Continuous Integration, CI | 自动构建与检查 |
| PLCopen XML | PLCopen XML | POU 交换格式 |
| 代码生成 | Code Generation | 由表格/模板自动生成代码 |
| 技术评审 | Technical Review | 架构/代码/安全审查 |
| 能力矩阵 | Competency Matrix | L1–L4 可观察能力表 |
| 作品集 | Portfolio | 可展示的项目工件 |
| 开源许可 | Open Source License | 如 CC BY-SA 4.0、MIT |
| 署名-相同方式共享 | Creative Commons Attribution-ShareAlike, CC BY-SA | 本书正文许可 |

---

> 说明：本表为工程阅读与查阅对照，术语定义以对应 IEC/ISO 标准原文与厂商官方手册为准； Ed4 新增术语已标注 `[Ed4]`。
