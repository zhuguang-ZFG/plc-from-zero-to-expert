"""Synchronize process teaching sections with the exact downloadable ST files."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'manuscript'


def source(relative):
    return (DOCS / 'assets/examples' / relative).read_text(encoding='utf-8').rstrip()


def code(relative):
    return '```iecst\n' + source(relative) + '\n```\n'


def replace_section(text, start, end, replacement):
    a, b = text.index(start), text.index(end)
    return text[:a] + replacement.rstrip() + '\n\n' + text[b:]


def generate():
    path = DOCS / 'ch10.md'
    text = path.read_text(encoding='utf-8')
    body = '''### 10.8.2 参考代码

本例按“采样事件 → 调用定时器 → 根据旧状态选择唯一迁移 → 提交状态 → 解码输出”组织。公共故障优先于停止，停止优先于暂停，暂停优先于正常到位迁移；因此同拍液位到达与停止不会继续加热。进入故障或停止时，本次调用就撤销动作命令。

每阶段使用独立 TON，每轮都调用；输入为 0 时清零。暂停会清除当前阶段计时，新的恢复事件让该阶段重新计时；这可能延长喷淋/干燥总时间，工艺不允许时应另行设计剩余时间累计。泵反馈允许建立时间 tPumpFeedback，持续缺失满该时间才报警。

| 输入/状态 | 约定 |
| --- | --- |
| 启动、复位、恢复 | 上升沿事件，首拍屏蔽；条件不足时事件被消耗，不能按住等待自动生效 |
| 停止、暂停 | 电平请求；停止适用于所有非故障状态，不能借停止绕过故障 |
| xAllStopped | 独立停稳确认输入，不用已经清零的 xPump 命令替代实际反馈 |
| ST_Resetting | 所有动作输出关闭；等待停稳、泵反馈关闭、液位≤5%，才回等待；不自动排空 |
| 故障复位 | 监控许可恢复、停稳、泵反馈关闭、液位≤5%，再给新的复位；不自动启动 |
| 阶段计时 | 从进入该状态后的第一次调用起计；暂停后重来，故障码保留首因直到有效复位 |

先导入 [E_WashState.st](assets/examples/wash/E_WashState.st)，再导入 [FB_WashStation.st](assets/examples/wash/FB_WashStation.st)。在 IDE 中分别建立枚举和 FB；文件是文本参考，不是厂商工程格式。正文由 tools/gen_process_labs.py 同步，修改以下载源码为准。

''' + code('wash/E_WashState.st') + '\n' + code('wash/FB_WashStation.st')
    text = replace_section(text, '### 10.8.2 ', '### 10.8.3 ', body)
    body = '''### 10.8.3 步骤与记录表

在 10 ms 任务中建立一个 FB_WashStation 实例，每周期调用一次。初始显式给 xEStopNC、xDoorClosed、xPartPresent、xAllStopped 为 TRUE，液位为 0、温度为 20°C，其他按钮与泵反馈为 FALSE；首次调用进入 Idle 并同步事件。用例之间重建实例或完整初始化，避免保留计时和边沿记忆。

| 场景 | 操作 | 预期 |
| --- | --- | --- |
| 正常全流程 | 新启动；按阶段给液位、温度和泵反馈，结束前降液位 | Idle→DoorCheck→Fill→Heat→Spray→Drain→Dry→Done |
| 到位与停止同拍 | Fill 液位到达，同时 xStop=1；Heat 温度到达时重复 | Resetting，动作输出当拍全关，不能被后续到位条件覆盖 |
| 每阶段停止 | 分别在 DoorCheck、Fill、Heat、Spray、Drain、Dry、Paused、Done 给停止 | 均进入 Resetting；故障态仍须有效复位 |
| 暂停与恢复 | Fill 计时 29 s 后暂停，松开暂停再给新恢复事件 | Paused 时输出全关；回 Fill 后重新等待完整 30 s，不能接着上一段计时 |
| Fill 超时 | 从首次 TON.IN=1 起满 30 s，液位仍不足 | Fault，16#0020，动作输出当拍全关 |
| 泵反馈缺失 | Spray 中持续无反馈满 tPumpFeedback，默认 1 s | Fault，16#0040，不能用输出命令当反馈 |
| 门未关启动 | xDoorClosed=0 | 公共前置先报 Fault，16#0002；16#0010 专指 DoorCheck 时工件已消失 |
| 加热中失许可 | xEStopNC=0，之后再开门 | 故障首因保持 16#0001，不被后来的门故障覆盖 |
| 不满足恢复条件 | 停止后液位>5%，或 xAllStopped=0，或泵反馈仍为 1 | 保持 Resetting；先按独立人工恢复规程处理，不自动排空 |
| 复位与启动同拍 | 原因清除、已空且停稳，再同时按复位/启动 | 只复位；回等待后仍须释放并重新启动 |
| 非法状态 | 在仿真中把状态改为未定义值 | Fault，16#FFFF，动作输出全关 |

记录 oldState、nextState、eState、eResumeState、各 TON.IN/ET/Q、wFaultCode、实际停稳/泵反馈与六个输出。输出按提交后的状态解码，状态迁移与当前输出可在同一调用内变化；物理端子仍受目标 I/O 刷新机制影响。Python 测试直接读取这份 ST，按限定语法、理想时间进行执行，不代表通过目标编译器、任务调度或真实对象验收。

---

'''
    text = replace_section(text, '### 10.8.3 ', '## 10.9 ', body)
    text = text.replace('指出 10.8.2 代码中的两处 `tonStep` 复用问题，并写出修正版本（提示：每状态独立定时器或迁移时复位）。',
                        '将 10.8.2 的独立阶段定时器改成同一 tonStep 且不复位，预测 Fill→Heat 后的错误计时；解释原实现如何避免，并比较“暂停重计”与“暂停保留剩余时间”。')
    text = text.replace('代码中的两处已知简化点在习题 1 中要求修正。',
                        '源码已覆盖停止优先、独立阶段计时与恢复条件，习题 1 用修改后的错误变体分析计时差异。')
    path.write_text(text, encoding='utf-8')

    path = DOCS / 'ch15.md'
    text = path.read_text(encoding='utf-8')
    body = '''**主调度示例**（可下载的仿真骨架）：

[PRG_AssemblyDemo.st](assets/examples/assembly/PRG_AssemblyDemo.st)完整声明演示输入、输出和 FB 实例；输入初值为 FALSE，不带 AT 地址。绑定实际 I/O 时，用项目唯一映射层替换这些仿真输入，不能同时保留另一份同名全局映射。下面演示自动请求与双工位报警联动；手动点动和 L3 协调仍需按具体设备另行实现。

工位故障每轮汇总，任一故障本拍屏蔽最终夹紧/总使能输出，并向另一工位请求普通停止，另一工位最迟下一拍消费该停止请求。报警不跳过子块执行，不封锁复位通路；故障清除后不会让另一工位自动接着执行旧循环。

''' + code('assembly/PRG_AssemblyDemo.st')
    text = replace_section(text, '**主调度示例**', '**模式管理', body)
    body = '''### 15.9.2 设备、工位与报警参考实现

先导入 [StationTypes.st](assets/examples/assembly/StationTypes.st) 的枚举与配方类型，再分别建立 [FB_Clamp](assets/examples/assembly/FB_Clamp.st)、[FB_Station](assets/examples/assembly/FB_Station.st)、[FB_AlarmSummary](assets/examples/assembly/FB_AlarmSummary.st)，最后建立 15.4 节的 PRG_AssemblyDemo。正文与这些源码由 tools/gen_process_labs.py 同步。各 TYPE/POU 在目标 IDE 中分别创建，文件不含厂商工程、设备库与 I/O 组态。

**先看接口约定：** xFbClosed/xFbOpen 是实际夹紧/松开反馈；同为 1 视为冲突。FB_Clamp 每轮都执行，包括 Release 和 Fault；命令换向时清除上一段超时，再开始新的运动确认。FB_Station 用独立 TON 处理保压和装配，离开状态会收到 IN=0；Done 只输出一拍，停止中断不算完成一件。

工位 xFault 按故障状态每轮写入并锁存。复位要求新事件、许可恢复、子块当前无故障且松开到位；拒绝的事件不会在后来自动重放。首拍已按住启动不启动，故障复位与启动同拍只回等待。禁用/失许可时输出命令为 0，但这不等于实际机构已停稳，真实释放行为须由设备风险分析确定。

''' + '\n'.join(code(name) for name in ('assembly/StationTypes.st', 'assembly/FB_Clamp.st',
                                             'assembly/FB_Station.st', 'assembly/FB_AlarmSummary.st'))
    text = replace_section(text, '### 15.9.2 ', '### 15.9.3 ', body)
    body = '''### 15.9.3 步骤与验收表

先在仿真工程中显式给定自动选择、急停/继电器反馈、两工位门反馈、两路松开反馈为 TRUE；夹紧反馈、启动、停止、复位初始 FALSE。每周期调用一次主程序并先执行首拍同步。其他工位即使不参与试验，也要给出有效的静止反馈；否则它的故障会阻断最终输出。

1. 按依赖顺序建立类型与四个 POU，编译通过后先验证单工位正常轨迹：新启动→下一拍开始夹紧→给夹紧反馈→等待配方保压/装配时间→Release→给松开反馈→Done 一拍→WaitPart。
2. 不给夹紧或松开反馈，超过设备块超时，确认工位进入 Fault，xFault=1，顶层报警对应位=1、最终输出关闭。
3. 原因尚在时按住复位，再恢复原因，故障仍须保留；松开复位并执行一次，再重新按下才可清除。
4. 同时给复位与启动，确认只回等待；持续按住启动不能再次开始，须释放再按。
5. 在每个运行状态给停止，确认命令撤销、等待真实松开反馈，且不产生正常完成信号。两工位同时运行时注入一路故障，另一工位退出旧循环，清故障后仍需新启动。
6. 保存 Trace、I/O 表、编译报告及版本归档。手动点动、L3 节拍协调、气动动作与独立安全回路按项目另行验收，不能将骨架的自动演示当成完整整机交付。

| 验收项 | 预期 | 实测 |
| --- | --- | --- |
| 子块调用 | fbClamp、两个 TON、两个 R_TRIG 每个任务周期各执行一次 | |
| 正常释放 | xClampCmd=0 后仍更新子块，收到 xFbOpen=1 才完成 | |
| 故障传播 | 工位 xFault→报警字→最终夹紧/总使能阻断 | |
| 故障后复位 | 许可与松开反馈有效，再给新复位；不自动启动 | |
| 对方工位故障 | 最终输出本拍关闭，工位最迟下一拍退出旧循环；恢复后须新启动 | |
| 两次完整循环 | 各阶段等待完整配方时间，无上轮 TON.Q 残留 | |
| 停止中断 | 不输出 xDone，不累计完成件数 | |
| 编译与实机 | 离线语法子集测试不替代目标 IDE 编译、Trace 与设备验收 | |

---

'''
    text = replace_section(text, '### 15.9.3 ', '## 15.10 ', body)
    # Keep the earlier recipe introduction identical to the canonical definition.
    recipe = re.search(r'TYPE ST_Recipe.*?END_TYPE', source('assembly/StationTypes.st'), re.S)[0]
    text = re.sub(r'TYPE ST_Recipe.*?END_TYPE', lambda _: recipe, text, flags=re.S)
    text = text.replace('PRG_Main 四层骨架', 'PRG_AssemblyDemo 四层骨架')
    text = text.replace('`PRG_Main`', '`PRG_AssemblyDemo`')
    path.write_text(text, encoding='utf-8')
    print('Synchronized ch10/ch15 and seven process source downloads.')


if __name__ == '__main__':
    generate()
