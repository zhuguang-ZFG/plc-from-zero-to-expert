# 附录 B　ST 指令速查 + 汇川/西门子对照

> 本附录用于日常编码速查。语法以 IEC 61131-3:2025（Ed4）与 CODESYS V3 为基准；西门子列以 TIA Portal V21 / SCL 为参照，具体支持与参数以所用版本手册核对（第 19 章）。

---

## B.1 ST 语法速查

### B.1.1 变量声明与类型

```iecst
VAR
    xRun        : BOOL := FALSE;
    iCount      : INT := 0;
    udiTotal    : UDINT;
    rTemp_C     : REAL := 25.0;
    lrValue     : LREAL;
    tDwell      : TIME := T#2S;
    wsName      : WSTRING[40];
    aBuf        : ARRAY[0..7] OF REAL;
    stRecipe    : ST_Recipe;
    fbTimer     : TON;
    refTarget   : REFERENCE TO REAL;
    pData       : POINTER TO BYTE;
END_VAR
VAR_INPUT       // 按值传入
VAR_OUTPUT      // 调用后写回
VAR_IN_OUT      // 按引用传递
VAR_TEMP        // 每次调用重新初始化
VAR_STAT        // 跨调用保持
VAR_GLOBAL RETAIN
VAR_GLOBAL PERSISTENT
```

### B.1.2 控制语句

```iecst
// 赋值与比较
xOut := xA AND xB;          // 赋值用 :=；比较用 =
IF xFault THEN ... ELSIF xStop THEN ... ELSE ... END_IF;

CASE eState OF
0:  ...;
1, 2: ...;
3..5: ...;
ELSE ...;                   // 务必写 ELSE
END_CASE;

FOR i := 1 TO 10 BY 1 DO ... END_FOR;
WHILE xCond DO ... END_WHILE;      // 必须保证终止；勿等待外部信号
REPEAT ... UNTIL xCond END_REPEAT; // 至少执行一次
EXIT;                              // 退出循环
CONTINUE;                          // 下一次迭代（平台相关）

// 短路保护（CODESYS 扩展；跨平台用嵌套 IF）
IF (i >= 0) AND_THEN (i <= 7) AND_THEN (aBuf[i] > 0.0) THEN ... END_IF;
```

### B.1.3 POU 骨架

```iecst
FUNCTION F_Name : REAL
VAR_INPUT
    rIn : REAL;
END_VAR
F_Name := rIn * 2.0;
END_FUNCTION

FUNCTION_BLOCK FB_Name
VAR_INPUT  xEnable : BOOL; END_VAR
VAR_OUTPUT xDone   : BOOL; END_VAR
VAR        tonDelay : TON; END_VAR
tonDelay(IN := xEnable, PT := T#1S);
xDone := tonDelay.Q;
END_FUNCTION_BLOCK

PROGRAM PRG_Name
VAR fb : FB_Name; END_VAR
fb(xEnable := TRUE);
END_PROGRAM
```

---

## B.2 标准函数与功能块速查

| 类别 | 名称 | 作用 | 关键注意 |
| --- | --- | --- | --- |
| 选择 | `SEL(G, IN0, IN1)` | `G=TRUE` 选 `IN1` 否则 `IN0` | 与 `IF` 等价 |
| 选择 | `MUX(K, IN0..INn)` | 按下标选择 | 下标越界保护 |
| 限幅 | `LIMIT(MIN, IN, MAX)` | 钳位到区间 | 先确保 `MIN ≤ MAX` |
| 数学 | `ABS`, `SQRT`, `EXPT`, `SIN`, `COS`, `EXP`, `LN`, `LOG` | 数值运算 | 浮点运算注意耗时 |
| 数值 | `MIN`, `MAX`, `MOD`, `TRUNC`, `ROUND` | 极值/取余/截断/舍入 | 整数除法先转 `REAL` |
| 转换 | `BOOL_TO_INT`, `INT_TO_REAL`, `REAL_TO_INT`, `WORD_TO_REAL`, `DWORD_TO_REAL` 等 | 显式类型转换 | 检查范围与溢出 |
| 位运算 | `SHL`, `SHR`, `ROL`, `ROR` | 移位/循环移位 | 操作数位串类型 |
| 字符串 | `LEN`, `LEN_MAX[Ed4]`, `LEN_CODE_UNIT[Ed4]` | 长度/最大长度/码元数 | 位置从 1 开始 |
| 字符串 | `LEFT`, `RIGHT`, `MID`, `CONCAT`, `INSERT`, `DELETE`, `REPLACE`, `FIND` | 截取/拼接/查找 | `MID(STR, LEN, POS)`；`FIND` 未找到返回 0 |
| 定时 | `TON`, `TOF`, `TP` | 延时/断开延时/定宽脉冲 | 每周期调用，`IN` 需稳定 |
| 计数 | `CTU`, `CTD`, `CTUD` | 加/减/双向计数 | 输入上升沿触发，受任务周期限制 |
| 边沿 | `R_TRIG`, `F_TRIG` | 上升/下降沿脉冲 | 脉冲宽度=1 个调用周期 |
| 运动 | `MC_Power`, `MC_Reset`, `MC_Home`, `MC_MoveAbsolute`, `MC_MoveRelative`, `MC_MoveVelocity`, `MC_Halt`, `MC_Stop`, `MC_GearIn`, `MC_CamIn` | PLCopen 运动控制 | 库名、枚举与 ErrorID 依平台版本 |

---

## B.3 汇川 InoProShop / CODESYS ↔ 西门子 TIA Portal / SCL 对照

| 主题 | 汇川 InoProShop（CODESYS V3） | 西门子 TIA Portal（SCL） | 迁移要点 |
| --- | --- | --- | --- |
| 项目/工程 | Solution + Project | TIA Portal Project | 先对齐 I/O 与设备清单 |
| 主循环 | 任务配置中挂载 `PRG_Main`（如 10 ms） | `OB1` + 循环中断 OB | 重新规划执行时序 |
| 启动初始化 | 首次扫描位 / 初始化程序 | `OB100` | 保持变量与输出安全态 |
| 函数 | `FUNCTION F_X` | `FC "F_X"` | 符号名用双引号 |
| 功能块 | `FUNCTION_BLOCK FB_X` + 实例 | `FB "FB_X"` + 背景 DB / 多重实例 | 实例数据位置不同 |
| 全局变量 | `VAR_GLOBAL ... END_VAR`（GVL） | 全局 `DB` + PLC 变量表 | 定义 UDT 与 DB 结构 |
| 结构体/枚举 | `STRUCT` / `(A, B, C)` | UDT（PLC 数据类型） | 枚举常映射为 Int + 常量 |
| 保持性 | `RETAIN` / `PERSISTENT` | DB/变量属性 "Retain" | 起始值与保持值分开配置 |
| 绝对地址 | `%IX0.0`、`%QX0.0`、`%MW0` | `%I0.0`、`%Q0.0`、`%MW0` | 位/字节寻址写法不同 |
| 符号引用 | `xVar` | `"Tag_Name"` / `"DB".Field` | SCL 需双引号 |
| 赋值 | `x := 1;` | `"x" := 1;` | 赋值均为 `:=` |
| 定时器 | `ton : TON; ton(IN := x, PT := T#2S);` | IEC `TON` + 实例 DB / S7 定时器 | 实例存储与时基不同 |
| 短路逻辑 | `AND_THEN` / `OR_ELSE` | 不依赖短路，用嵌套 `IF` | 保护数组/指针一律用嵌套 `IF` |
| 引用/指针 | `REFERENCE TO` / `POINTER TO` + `ADR` | `REF_TO` / `POINTER`（版本相关） | 语法与限制需实测 |
| ANY 泛型 | `ANY`, `ANY_NUM` 等 | `Variant` / 参数化（依版本） | 接口层重写 |
| 运动轴 | 设备树轴对象 + `MC_*` | 工艺对象 TO + `MC_*` | 模式编码、ErrorID 与单位须核对 |
| 现场总线 | EtherCAT（ESI/PDO/DC） | PROFINET（GSD/IRT） | 物理网络需重设计 |
| HMI | InoTouchPad / IT7000 | WinCC (Basic/Advanced/Unified) | 变量映射与报警表重做 |
| 在线诊断 | 监控表、Trace、强制表 | 监控表、Trace、强制表、诊断缓冲 | 更新排错手册（第 21 章） |

---

## B.4 Ed3 → Ed4 变更速查 `[Ed4]`

| 项目 | Ed3 | Ed4 | 工程影响 |
| --- | --- | --- | --- |
| 指令表 IL | 五种语言之一 | **移除** | 新项目不用 IL；老项目制定迁移计划 |
| `USTRING` / `UCHAR` | 无 | 新增（UTF-8） | 中文与协议文本编码更统一；需查平台支持 |
| 字符串长度函数 | `LEN` | 新增 `LEN_MAX`、`LEN_CODE_UNIT` | 区分声明上限与码元数 |
| 字符串↔字节数组 | 无标准转换 | `STRING/USTRING_TO_ARRAY_OF_BYTE` 等 | 协议解析更规范 |
| 属性访问器 | 平台扩展 | `PROPERTY_GET` / `PROPERTY_SET` | 受控读写参数 |
| `ASSERT` | 无 | 新增 | 开发期不变量检查，不替代运行时保护 |
| `MUTEX` / `SEMA` | 无 | 新增任务同步原语 | 各厂商实现进度不一，须实测 |
| 八进制字面量 | `8#77` | 移除 | 避免与十进制混淆 |
| `TRUNC` | 形式差异 | 形式调整 | 跨平台移植核对调用 |

> 参考：IEC 61131-3:2025（Ed4）与 Stefan Henneken《IEC 61131-3: Comparison of Edition 3 and Edition 4》（见附录 D）。
