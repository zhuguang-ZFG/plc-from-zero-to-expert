"""Keep ch12 source downloads, numerical results and its worked lab in sync."""
import argparse
import csv
from pathlib import Path

from pid_reference import GROUPS, metrics, simulate

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'manuscript/assets/examples/pid'


def code(name):
    return '```iecst\n' + (ASSETS / name).read_text(encoding='utf-8').rstrip() + '\n```\n'


def replace_section(text, first, following, body):
    start, end = text.index(first), text.index(following)
    return text[:start] + body.rstrip() + '\n\n' + text[end:]


def generate(plot=False):
    runs = [(name, kp, ti, simulate(kp, ti)) for name, kp, ti in GROUPS]
    with (ASSETS / 'pid-reference.csv').open('w', encoding='utf-8', newline='') as stream:
        writer = csv.writer(stream, lineterminator='\n')
        writer.writerow(['group', 'time_s', 'sp', 'pv', 'output'])
        for name, _, _, rows in runs:
            for row in rows:
                writer.writerow([name] + [f'{row[key]:.9f}' for key in ('time_s', 'sp', 'pv', 'output')])
    table = '| 组 | Kp | Ti / s | 超调 / % | 10%～90% 上升时间 / s | 20 s 末误差 | 末 2 s 极差 |\n'
    table += '| --- | ---: | ---: | ---: | ---: | ---: | ---: |\n'
    for name, kp, ti, rows in runs:
        result = metrics(rows)
        # Suppress a negative zero caused by floating point residuals in printouts.
        if abs(result['final_error']) < .0000005:
            result['final_error'] = 0.0
        rise = '未达到 90%' if result['rise_s'] is None else f"{result['rise_s']:.3f}"
        table += f"| {name} | {kp:g} | {ti:g} | {result['overshoot_pct']:.3f} | {rise} | {result['final_error']:.6f} | {result['tail_range']:.6f} |\n"

    controller = '''### 12.5.1 位置式 PID：先读接口契约

本节实现用于**有限输入、正增益对象、固定调用周期**的教学控制器，实验参数在每轮运行中保持不变。P、I、D 都用输出单位保存，输出为 bias + P + I + D；Ti=0 关闭积分，Td=0 关闭微分。它与某个厂商 PID 的参数语义不保证相同。

| 操作或条件 | 本实现的行为 | 观察点 |
| --- | --- | --- |
| 首次调用或 xReset=TRUE | 输出取钳位后的 rManual，清 D 并同步 PV 记忆 | rOut、rI、rD |
| xAuto=FALSE | 每次输出跟随钳位后的 rManual；启用 I 时持续跟踪积分 | 改 SP 不应改变手动输出 |
| 手动转自动，Ti>0 | 第一个自动调用跟踪切换前输出，本拍不额外积分；后续正常积分 | 切换首拍输出连续 |
| 手动转自动，Ti=0 | P/PD 直接按误差计算，可能跳变 | 不宣称纯 P/PD 无扰 |
| 输出限幅，Ti>0 | 直接把 I 投影到实际限幅输出，不除以 Kp | 长时饱和后 I 不持续堆积 |
| Td>0 | 对 PV 差分，并用 Tf 做一阶滤波 | SP 阶跃不产生 D 项跳变；P 仍可跳变 |
| Ts≤0、Kp≤0、时间参数非法或输出范围非法 | xParamError=TRUE，清状态，教学输出返回 0 | 此时不得把输出接到正常控制 |

输入必须是有限数值，过程量有效性由 12.4 节及调用层保证；本例不检测 NaN、无限大、任务漏调用或实际执行器与命令不一致。错误时的 0 只是数值实验退路，不代表设备安全输出。修改参数后先复位再开始新一轮，不把在线调参也称为无扰切换。

按“校验 → 初始化 → D 更新 → 手动／自动 → 限幅与积分校正”的顺序阅读。完整源文件可下载 [FB_PID_Pos.st](assets/examples/pid/FB_PID_Pos.st)。导入方式和所需类型按目标 IDE 核对。

''' + code('FB_PID_Pos.st') + '''
**自己验证：** 手动给定 37，保持 PV 不变并改变 SP，再切自动，Ti>0 时切换首拍仍应是 37；随后自动输出可按误差变化。把 Kp 改成 0，应该得到参数错误，不能发生除零。Ti=0 则是另一条明确允许输出跳变的 P/PD 路径。

'''
    lab = '''### 12.8.2 可复位的一阶对象

本实验固定对象增益 K=1、时间常数 τ=2 s、Ts=0.01 s，初始 PV=20。每次先用当前反馈计算控制量，再把该控制量保持一个 Ts 间隔，用后向欧拉系数更新下一次反馈：

```text
PV_next = PV + Ts/(τ + Ts) × (K × u_current − PV)
```

输入 u 在本实验中由控制器限幅到 0..100，初始 PV 也在此范围内；模型不另外模仿真实执行器的死区、速率限制、时滞和扰动。Ts、τ、K 非法会报告错误并保持已有反馈。下载 [FB_FirstOrderPlant.st](assets/examples/pid/FB_FirstOrderPlant.st)。

''' + code('FB_FirstOrderPlant.st') + '''
### 12.8.3 实验入口、时间与统计全部明确

创建下面的 PROGRAM 并只挂到一个 10 ms 任务。**每轮先把 xReset 置 TRUE 至少调用一次，填好 Kp/Ti，再把 xReset 置 FALSE；保持 TRUE 会持续复位。**这会同时复位对象、PID、计数和统计。完成 2000 个运行调用即冻结，复位后才能重新开始，不会沿用上一轮峰值。

前 2 s 的 SP=20，随后阶跃为 60，整轮观察 20 s。rBias=20 让初始 PV=20 时纯 P 也能保持平衡，避免把初始衰减混入阶跃比较；这与无偏置控制器是不同条件。计数从 0 开始，200..1999 为阶跃后的调用，统计使用每个 10 ms 间隔末的反馈。上升时间取首次达到 24 与首次达到 56 的时间差；未达到记 −1，不填成 0。

下载 [PRG_PIDLab.st](assets/examples/pid/PRG_PIDLab.st)。三个源文件与本节代码由 tools/gen_pid_lab.py 同步，不能只改页面而不改源文件。

''' + code('PRG_PIDLab.st') + '''
### 12.8.4 用真实的数值参考替代预设结论

下面来自本仓库 Python 离线伴随模型，不是 PLC Trace。模型采用双精度，ST 的 REAL 精度和运行时可能不同；数值用于核对趋势与统计定义，不作为逐位一致的验收值。运行 python tools/pid_reference.py 可复算，完整 6003 行数据见 [三组 CSV](assets/examples/pid/pid-reference.csv)。CSV 每组包含一个 0 s 初态及 2000 个间隔末样本。

''' + table + '''
![同一起点的三组闭环阶跃响应，上半图比较设定与反馈，下半图比较控制输出](assets/plots/pid-reference.png)

*图 12-5：三组使用相同复位、偏置、输出范围和观察窗口。图与表由离线模型生成，读取 CSV 可以复核曲线；不是现场实测。*

本模型中 B 组超调约 2.38%，不能预写成“超调很大、必然振荡”；C 组更平缓但上升更慢。A 组未达到 90% 阈值，应填写“未达到”，不能虚构上升时间。A 的理论稳态误差为 (SP−K×bias)/(1+Kp×K)=(60−20)/3≈13.333；忽略偏置会算成另一个系统的 20。

rFinalErr 是 **20 s 窗口末误差**，不是已经证明的无限时间静差；rTailRange 只描述末 200 个样本（18.01～20.00 s）的极差。不得仅凭到了某个时间点就把所有曲线称为稳态。xMetricValid 要在 xDone=TRUE 且整轮没有参数错误时才成立。

1. 检查 10 ms 任务只调用一次实验入口，按同一复位步骤分别运行 A/B/C，记录工具、库和程序版本。
2. 用 Trace 记录 rSP、fbPlant.rPV、fbPID.rOut、rI、rD、xParamError 与统计量，保存三轮完整数据。
3. 核对阶跃前 PV/输出均约 20，阶跃后输出始终在 0..100；复位后峰值、计数和“阈值未达到”标记都恢复初值。
4. 对 C 组检验：本窗口超调 <10%、末误差绝对值 <0.5、末 2 s 极差 <0.1，且参数有效。这个有限窗口判据不等于真实设备的稳定性证明。
5. 再单独做手动→自动、Kp=0、Ts=0、Ti=0、长时饱和后撤销偏差、重复复位六类用例。若目标平台结果与离线参考不同，保留原始记录并排查时间基准与数值差异。

---

'''
    page = ROOT / 'manuscript/ch12.md'
    text = page.read_text(encoding='utf-8')
    text = replace_section(text, '### 12.5.1 ', '### 12.5.2 ', controller)
    text = replace_section(text, '### 12.8.2 ', '## 12.9 ', lab)
    page.write_text(text, encoding='utf-8')
    if plot:
        make_plot(runs)
    print('Synchronized PID source examples, ch12 results and 6003 CSV rows.')


def make_plot(runs):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib import font_manager
    font = Path('C:/Windows/Fonts/msyh.ttc')
    if font.is_file():
        font_manager.fontManager.addfont(str(font))
        plt.rcParams['font.family'] = font_manager.FontProperties(fname=str(font)).get_name()
    plt.rcParams['axes.unicode_minus'] = False
    fig, axes = plt.subplots(2, 1, figsize=(10, 6.4), sharex=True, constrained_layout=True)
    colors = ('#13796e', '#b4571b', '#366fc0')
    reference = runs[0][3]
    axes[0].plot([r['time_s'] for r in reference], [r['sp'] for r in reference], '--', color='#333333', label='SP')
    for (name, kp, ti, rows), color in zip(runs, colors):
        times = [r['time_s'] for r in rows]
        axes[0].plot(times, [r['pv'] for r in rows], color=color, label=f'{name}: Kp={kp:g}, Ti={ti:g} s')
        axes[1].plot(times, [r['output'] for r in rows], color=color, label=name)
    axes[0].set(title='同一起点、同一限幅：三组数值阶跃响应（离线模型）', ylabel='SP / PV')
    axes[1].set(ylabel='控制输出', xlabel='时间 / s', ylim=(-3, 105), xlim=(0, 20))
    for ax in axes:
        ax.grid(alpha=0.22)
        ax.axvline(2, color='#777777', linewidth=0.8, alpha=0.6)
        ax.legend(loc='lower right', fontsize=9)
    target = ROOT / 'manuscript/assets/plots/pid-reference.png'
    target.parent.mkdir(parents=True, exist_ok=True)
    fig.savefig(target, dpi=170, facecolor='white')
    plt.close(fig)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--plot', action='store_true', help='Regenerate the PNG (requires matplotlib)')
    generate(parser.parse_args().plot)
