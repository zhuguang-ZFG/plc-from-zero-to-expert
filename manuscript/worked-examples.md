# 四道逐步例题：从看懂到独立排错

看动画时能跟上，合上书却不会做，往往是少了“自己预测一次”。这四题依次练习采样、计时、换算和故障恢复。每题先给条件，再给推演和反例；先写答案，再展开解析。

| 例题 | 先解决的问题 | 配套内容 |
| --- | --- | --- |
| [一：传感器亮过，为什么计数是 0](#sampling) | 区分外部信号、采样值和边沿 | [第 2 章](ch02.md)、[短脉冲捕手](pulse-lab.md) |
| [二：3 个 TRUE 为什么还没确认](#confirmation) | 区分调用次数与经过时间 | [第 11.8 节](ch11.md) |
| [三：同一个原始码为什么有两种压力](#scaling) | 先核对量程，再代公式 | [第 12 章](ch12.md)、[接线图谱](atlas-wiring.md) |
| [四：原因清除后为什么仍不能启动](#recovery) | 分开处理原因、确认、复位与启动 | [第 10 章](ch10.md)、[故障状态机](state-lab.md) |

这里的时间表采用明确的离散教学模型，尚未包含实际 I/O 滤波、总线延迟、任务抖动和执行器动态。Python 片段只需标准库，可独立复制运行；最后一题的 JavaScript 片段需在本仓库根目录用 Node.js 运行。它们用于复核题目推演，不代表 ST 已在目标 PLC 编译或实机验证。

专练图形逻辑可继续做[梯形图进阶与排错](ladder-cases.md)，每题配分步图、静态跟踪表和答案。

## 例题一：传感器亮过，为什么计数是 0 {#sampling}

**已知条件：** 传感器在 [12, 17) ms 为高，即 12 ms 已为 1，17 ms 已回到 0；其余时间为 0。任务每 10 ms 采样一次，输入滤波忽略，边沿记忆初始为 0。程序每次采样后做一次“本次为 1 且上次为 0”的计数，再保存本次值。

**先预测：** 第一组采样时刻是 0、10、20、30 ms。第二组把相位改为 5 ms，采样时刻是 5、15、25、35 ms。两组各计几次？传感器指示灯亮过，能否证明程序应当计数？

??? example "展开解析：先列采样点，再找上升沿"

    | 组别 | 时刻 ms | 采样值 | 比较前的上次值 | 本次上升沿 | 累计 |
    | --- | ---: | ---: | ---: | ---: | ---: |
    | 相位 0 | 0 | 0 | 0 | 0 | 0 |
    | 相位 0 | 10 | 0 | 0 | 0 | 0 |
    | 相位 0 | 20 | 0 | 0 | 0 | 0 |
    | 相位 0 | 30 | 0 | 0 | 0 | 0 |
    | 相位 5 | 5 | 0 | 0 | 0 | 0 |
    | 相位 5 | 15 | 1 | 0 | 1 | 1 |
    | 相位 5 | 25 | 0 | 1 | 0 | 1 |
    | 相位 5 | 35 | 0 | 0 | 0 | 1 |

    两组分别计 0 次、1 次。第一组没有采到任何 TRUE，边沿检测无法从缺失的样本中还原脉冲。第二组采到一次 TRUE，才有一次上升沿。灯亮过只能说明外部部件有过指示，尚缺程序实际采样的证据。

**换个条件再做：** 改成 20 ms 宽的脉冲 [12, 32) ms，相位仍为 0。20、30 ms 都采到 TRUE，会计两件吗？

??? success "核对变化题"

    不会。20 ms 从 0 变 1，计一次；30 ms 上次和本次均为 1，不再计数。“高电平采样次数”是 2，“上升沿次数”是 1。

~~~python
def pulse_trace(times, start, end):
    previous, count = False, 0
    rows = []
    for time in times:
        high = start <= time < end
        rising = high and not previous
        count += int(rising)
        rows.append((time, int(high), int(previous), int(rising), count))
        previous = high
    return rows

assert pulse_trace([0, 10, 20, 30], 12, 17)[-1][-1] == 0
assert pulse_trace([5, 15, 25, 35], 12, 17)[-1][-1] == 1
wide = pulse_trace([0, 10, 20, 30, 40], 12, 32)
assert sum(row[1] for row in wide) == 2
assert wide[-1][-1] == 1
~~~

**现场要补的证据：** 实际脉宽、输入滤波、模块或总线更新周期、任务采样间隔及抖动。改成更短的任务周期后，还应核对信号能否经过输入通道；单改程序不能证明已解决漏采。

## 例题二：连续 3 个 TRUE 为什么还没确认 {#confirmation}

**已知条件：** 从首次观察到 TRUE 开始计时，后续调用仍为 TRUE 且经过至少 30 ms 才确认。观察到 FALSE 后重新计时，连续正常至少 50 ms 才清除确认状态。初态未确认，每 10 ms 调用一次。

**先预测：** 0、10、20 ms 都采到 TRUE，30 ms 已为 FALSE，是否确认？如果 30 ms 仍为 TRUE 呢？确认后在 100 ms 变 FALSE、140 ms 又变 TRUE，会清除吗？

??? example "展开解析：数时间间隔，不把样本数当毫秒"

    | 时刻 ms | 输入 | 距首次 TRUE 的观察时间 | 确认状态 |
    | ---: | ---: | ---: | ---: |
    | 0 | 1 | 0 ms | 0 |
    | 10 | 1 | 10 ms | 0 |
    | 20 | 1 | 20 ms | 0 |
    | 30，情况 A | 0 | TRUE 计时复位 | 0 |
    | 30，情况 B | 1 | 30 ms | 1 |

    3 个样本之间只有 2 个间隔。情况 A 没有在满足 30 ms 的调用中继续观察到 TRUE，因此不确认；情况 B 才确认。确认后若在 100 ms 开始为 FALSE，到 140 ms 只有 40 ms，而且此时又读到 TRUE，恢复计时复位，确认状态继续保持。

**换个条件再做：** 0、10、20、40 ms 为 TRUE，其余先不调用；40 ms 的调用会确认吗？

??? success "核对变化题"

    在本题模型中会，40 ms 已超过 30 ms，且中间没有观察到 FALSE。但这只能说明本模型的采样记录满足条件，不能证明 20～40 ms 间的物理输入从未中断。检查连续时间条件时，要同时检查最大采样间隔。

~~~python
def confirmation_trace(samples, confirm_ms=30, recover_ms=50):
    # 教学模型：samples 是严格递增的 (毫秒, 已采样输入)。
    true_since, false_since = None, None
    confirmed = False
    rows = []
    for time, raw in samples:
        if raw:
            false_since = None
            if true_since is None:
                true_since = time
            if time - true_since >= confirm_ms:
                confirmed = True
        else:
            true_since = None
            if false_since is None:
                false_since = time
            if time - false_since >= recover_ms:
                confirmed = False
        rows.append((time, confirmed))
    return rows

assert not any(value for _, value in confirmation_trace(
    [(0, 1), (10, 1), (20, 1), (30, 0)]))
assert confirmation_trace([(0, 1), (10, 1), (20, 1), (30, 1)])[-1] == (30, True)
long_fault = confirmation_trace([(t, t < 200) for t in range(0, 261, 10)])
assert next(t for t, value in long_fault if value) == 30
assert dict(long_fault)[240] and not dict(long_fault)[250]
assert confirmation_trace([(t, not (100 <= t < 140))
                           for t in range(0, 181, 10)])[-1][1]
assert not any(value for _, value in confirmation_trace(
    [(t, t in (0, 20, 40)) for t in range(0, 101, 10)]))
assert confirmation_trace([(0, 1), (10, 1), (20, 1), (40, 1)])[-1] == (40, True)
~~~

**常见误解：** 把上面的确认状态当成“已锁存的报警”。这里正常持续 50 ms 会自动清除；要求人工复位的工艺故障，应由上层状态机另行锁存。对应 ST 参考实现和目标平台的验证边界见[第 11.8 节](ch11.md)。

## 例题三：同一个原始码为什么有两种压力 {#scaling}

**已知条件：** 压力变送器 4～20 mA 对应 0～1.6 MPa，当前原始码为 13824。A 模块配置为 4～20 mA 对应原始码 0～27648；B 模块配置为 0～20 mA 对应原始码 0～27648。两种配置都按线性比例计算。

**先预测：** 两种配置读到同一个原始码时，压力相同吗？若读到原始码 0，又该如何解释？

??? example "展开解析：先从原始码求电流，再换成压力"

    | 配置 | 13824 对应的电流 | 有效跨度内的比例 | 压力 |
    | --- | --- | --- | --- |
    | A：0～27648 → 4～20 mA | 4 + 13824/27648 × 16 = 12 mA | (12−4)/16 = 0.5 | 0.5 × 1.6 = 0.8 MPa |
    | B：0～27648 → 0～20 mA | 13824/27648 × 20 = 10 mA | (10−4)/16 = 0.375 | 0.375 × 1.6 = 0.6 MPa |

    配置 A 的原始码 0 对应 4 mA，可以是正常量程下限。配置 B 的原始码 0 对应 0 mA，已经不在本题有效测量范围内，不能直接解释成 0 MPa。仍须结合通道诊断，区分接线、供电、配置和变送器状态；不能仅凭一个数值就断言断线。

**换个条件再做：** B 配置中 4 mA 对应的理想原始码是多少？

??? success "核对变化题"

    理想原始码是 27648 × 4/20 = 5529.6。实际码是离散整数，如何取整及有效范围按模块资料核对；两点换算中的“正常测量下限原始码”与“模块编码下限”在 B 配置中不是同一个数。

~~~python
def pressure_from_raw(raw, current_low, current_high):
    current = current_low + raw / 27648 * (current_high - current_low)
    # 本题只处理正常测量区间；不以钳位后的零值掩盖异常。
    if not 4 <= current <= 20:
        return None
    return (current - 4) / 16 * 1.6

assert abs(pressure_from_raw(13824, 4, 20) - 0.8) < 1e-12
assert abs(pressure_from_raw(13824, 0, 20) - 0.6) < 1e-12
assert pressure_from_raw(0, 4, 20) == 0
assert pressure_from_raw(0, 0, 20) is None
assert abs(27648 * 4 / 20 - 5529.6) < 1e-9
~~~

**答对还要说明：** 本题两种映射是人为给定条件，不是某个品牌的通用参数；有效测量区间、诊断阈值和故障处理策略是三件不同的事。完整信号链见[第 12 章](ch12.md)。

### 再查一步：显示正常数字，是否就能继续控制

沿用[第 12.4 节](ch12.md)的实验策略：数据有效且电流在 4～20 mA 才允许正常控制；低端故障信号 ≤3.6 mA 连续 200 ms、高端 ≥21 mA 连续 500 ms 才确认报警。它们是两个独立计时过程。数据无效立即报异常，不能在无效期间累计确认时间。

**先预测：** 0 mA 只出现了 100 ms，还没有低端报警，能否正常控制？显示恰好是 12 mA，但通道数据已经过期，又该怎样？

两种情况都不可用于本题正常控制。前者“尚未到报警确认时间”不等于“测量有效”，后者“数值在范围内”不等于“数据新鲜”。先按下面的模型核对，再回目标平台检查通道诊断与时间戳；不要只给 PID 传一个被钳位后的数字。

~~~python
def quality_trace(samples):
    # 输入为 (毫秒, 有限电流值, 数据有效标志)，初态无报警。
    low_since, high_since = None, None
    rows = []
    for time, current, valid in samples:
        if valid and current <= 3.6:
            if low_since is None:
                low_since = time
        else:
            low_since = None
        if valid and current >= 21.0:
            if high_since is None:
                high_since = time
        else:
            high_since = None
        low_alarm = low_since is not None and time - low_since >= 200
        high_alarm = high_since is not None and time - high_since >= 500
        rows.append(dict(time=time, usable=valid and 4 <= current <= 20,
                         low=low_alarm, high=high_alarm,
                         fault=not valid or low_alarm or high_alarm))
    return rows

low = quality_trace([(t, 0.0, True) for t in range(0, 211, 10)])
assert not low[10]['usable'] and not low[10]['fault']  # 100 ms：不可用但尚未确认
assert not low[19]['low'] and low[20]['low']
high = quality_trace([(t, 21.0, True) for t in range(0, 511, 10)])
assert not high[49]['high'] and high[50]['high']
assert quality_trace([(0, 12.0, False)])[0]['fault']
assert not quality_trace([(0, 12.0, False)])[0]['usable']
for boundary in (4.0, 20.0):
    assert quality_trace([(0, boundary, True)])[0]['usable']
assert not quality_trace([(0, 20.6, True)])[0]['usable']
assert not quality_trace([(0, 20.6, True), (1000, 20.6, True)])[-1]['high']
changed = quality_trace([(t, 0.0 if t < 200 else 21.0, True)
                         for t in range(0, 711, 10)])
assert not changed[69]['high'] and changed[70]['high']  # 高、低端时间不相加
recovered = quality_trace([(t, 0.0 if t < 200 else 12.0, True)
                           for t in range(0, 211, 10)])
assert recovered[20]['usable'] and not recovered[20]['low']
gap = quality_trace([(t, 0.0, t != 200) for t in range(0, 421, 10)])
assert gap[20]['fault']  # 数据无效立即报异常
assert not gap[40]['low'] and gap[41]['low']  # 无效调用打断连续确认
~~~

### 反向再算：50% 输出能否变成负码

**条件：** 工程量 0～100% 对应无符号原始码 0..65535，输入为有限数值。50% 对应理想码 32767.5；本例明确采用非负数半码向上，结果是 32768。先在浮点范围内完成钳位与运算，再转换到目标整数类型，不能把无符号上半区先当成 INT。

~~~python
import math

def scale_ao(value, eng_low=0.0, eng_high=100.0, raw_low=0, raw_high=65535):
    if eng_high <= eng_low or raw_high <= raw_low:
        return raw_low  # 约定退路；调用方仍须报配置错误
    norm = min(1.0, max(0.0, (value - eng_low) / (eng_high - eng_low)))
    raw = raw_low + norm * (raw_high - raw_low)
    return math.floor(min(65535.0, max(0.0, raw)) + 0.5)

assert [scale_ao(value) for value in (0, 50, 100)] == [0, 32768, 65535]
assert [scale_ao(value) for value in (-10, 110)] == [0, 65535]
assert scale_ao(50, raw_high=27648) == 13824
assert scale_ao(50, raw_low=100, raw_high=100) == 100
assert scale_ao(50, eng_high=0, raw_low=100) == 100
assert all(scale_ao(value) <= scale_ao(value + 1) for value in range(-10, 110))
~~~

这些例题只检查所给量程与舍入策略。AO 配置错误时返回的下限不自动等于设备的安全输出；无效数据如何停止正常控制、是否保持或转入预定状态，要由工艺层明确规定。

## 例题四：原因清除后为什么仍不能启动 {#recovery}

**已知条件：** 使用本站故障状态机模型。初始待机，许可为 1，按钮都为 0。运行中连续遮挡 3 拍锁存故障，确认只记录已知晓；原因清除后，新复位只回待机，该拍不接受启动。每行表示执行一次模型调用，未列出的输入均为 0，许可始终为 1。

**先预测：** 第 6 拍确认，第 7 拍清除遮挡，第 8 拍同时按复位和启动，第 9 拍仍按住启动。哪一拍才重新运行？

??? example "展开解析：沿着状态与按钮记忆走完"

    | 拍 | 启动 | 遮挡 | 确认 | 复位 | 调用后的状态 | 运行命令 | 理由 |
    | ---: | ---: | ---: | ---: | ---: | --- | ---: | --- |
    | 1 | 0 | 0 | 0 | 0 | 待机 | 0 | 建立初值 |
    | 2 | 1 | 0 | 0 | 0 | 运行 | 1 | 新启动 |
    | 3 | 0 | 1 | 0 | 0 | 运行 | 1 | 遮挡第 1 拍 |
    | 4 | 0 | 1 | 0 | 0 | 运行 | 1 | 遮挡第 2 拍 |
    | 5 | 0 | 1 | 0 | 0 | 故障 | 0 | 遮挡第 3 拍 |
    | 6 | 0 | 1 | 1 | 0 | 故障 | 0 | 确认不解除锁存 |
    | 7 | 0 | 0 | 0 | 0 | 故障 | 0 | 原因消失不自动复位 |
    | 8 | 1 | 0 | 0 | 1 | 待机 | 0 | 复位仅回待机 |
    | 9 | 1 | 0 | 0 | 0 | 待机 | 0 | 启动仍按住，没有新边沿 |
    | 10 | 0 | 0 | 0 | 0 | 待机 | 0 | 松开并更新记忆 |
    | 11 | 1 | 0 | 0 | 0 | 运行 | 1 | 再次出现新启动 |

    所以第 11 拍重新运行。第 8 拍的启动边沿已被本次调用观察并记忆，不能留到第 9 拍再消费。

**换个条件再做：** 故障未清除时就按住复位，随后清除遮挡但一直不松复位，模型是否会自动回待机？

??? success "核对变化题"

    不会。故障原因尚在时，复位被拒绝；原因清除后，仍按住复位不构成新边沿，必须松开并调用一次，再重新按下。去[故障状态机](state-lab.md)复现，导出 CSV，与这份表对照。

~~~javascript
const assert = require('node:assert/strict');
const { initial, advance } = require('./manuscript/assets/state-lab.js');
const inputs = [
  {}, { start: true },
  { blocked: true }, { blocked: true }, { blocked: true },
  { blocked: true, ack: true }, {},
  { reset: true, start: true }, { start: true }, {}, { start: true },
];
let state = initial();
const rows = inputs.map(input => {
  state = advance(state, input);
  return [state.state, state.output];
});
assert.deepEqual(rows.map(row => row[1]),
  [false, true, true, true, false, false, false, false, false, false, true]);
assert.deepEqual(rows.slice(4, 10).map(row => row[0]),
  ['fault', 'fault', 'fault', 'idle', 'idle', 'idle']);
~~~

**进阶时改变什么：** 把 3 拍确认换成有明确时间要求的定时器；把“复位被拒绝”的原因显示在 HMI；加入等待超时和反馈矛盾时，逐一补测试。浏览器模型的运行命令不代表物理反馈，也不承担安全功能。

## 做完后怎样判断掌握了

给每题留下三行记录：原题预测是否正确；变化题是否能独立推演；还缺哪一类现场证据。每题都能说清条件、走出轨迹并解释一个反例后，再进入[六阶段项目验收](learning-path.md)的相应关卡。

本页 Python 与 JavaScript 片段分别由 python -m unittest discover -s tests -v 和 node --test tests/book-examples.test.cjs 复核。仓库测试只核对离线题解和既有模型，不替代目标平台编译、Trace 或实机验收。
