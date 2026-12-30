# 原创 SVG 插图生成器

`manuscript/assets/animations/` 与 `manuscript/assets/lad/` 下的 147 幅原创 SVG 由本目录脚本生成或迁移。SVG 是提交到仓库的成品；修改插图时，应修改生成器后重新生成，而不是直接改 SVG。

## 文件

| 文件 | 作用 |
| --- | --- |
| `svgkit.py` | 共用色板、主题变量（`--k-*`）、SVG 头与绘图工具；`ROOT` 固定指向仓库根目录 |
| `gen_anim.py` | 第 9–23 章概念动画（`pou-memory`、`wash-state-machine`、`timer-jitter`、`pid-loop`、`axis-homing`、`modbus-poll`、`cam-flyknife`、`safety-loop`、`data-pipeline`、`double-buffer`） |
| `gen_anim2.py` | 第 1、4–8、14、17–19、21、24 章概念动画（含 FBD、EtherCAT DC） |
| `gen_anim3.py` | `task-scheduling`、`opc-ua-subscription` |
| `gen_anim4.py` | 24 章与附录 G 的 34 幅读图动画（波形、设备、曲线、逐步对照） |
| `gen_field.py` | 6 幅实物与动作分步动画：接触器、气缸、光路、编码器、相对/绝对定位、堵料恢复 |
| `gen_basics.py` | 4 幅入门慢放：按钮到灯、TON 中断重来、上升沿计件、模拟量换算；支持图外步骤阅读与跳转 |
| `gen_wiring.py` | 接线图谱 W01–W20：20 幅接线原理动画 |
| `gen_drives.py` | 传动图谱 D01–D15：15 幅运动控制与传动动画 |
| `gen_process.py` | 工艺图谱 P01–P20：20 幅动作与故障排查动画 |
| `gen_lad.py` | 5 幅既有详细梯形图的兼容入口；委托 basics 与 cases 生成器 |
| `gen_ladder_basics.py` | 3 幅新入门图（实物与逻辑触点、串并联、普通线圈与 RS）与重绘的启保停、传送带；启保停数据来自 `tools/ladder_reference.py` |
| `gen_ladder_cases.py` | 5 幅新案例图（计件、互锁、顺序、双线圈、跳过调用）及重绘的三种定时器、边沿、模式报警图；数据来自 tools/ladder_cases.py |
| `gen_ladder_diagnostics.py` | 2 幅诊断训练分步图，正文观察表与空白 CSV；同源数据来自 tools/ladder_diagnostics.py |
| `gen_sequence_networks.py` | 2 幅顺序控制逐网络图，同步 ST 正文、静态记录和空白 CSV；数据来自 tools/sequence_networks.py |
| `gen_qualified_count.py` | 第 11 章使能门控与双向稳定计件两幅图，同步源码、静态记录、空白 CSV；模型 tools/qualified_count.py |
| `migrate_legacy.py` | 5 幅无独立生成器的旧图（`analog-4-20ma-loop`、`encoder-ab-phase`、`motor-contactor`、`pnp-npn-input`、`scan-cycle`）的主题色迁移；幂等，可重复运行 |

## 重新生成

在仓库根目录执行（仅需 Python 3 标准库）：

```bash
python tools/illustrations/gen_anim.py
python tools/illustrations/gen_anim2.py
python tools/illustrations/gen_anim3.py
python tools/illustrations/gen_anim4.py
python tools/illustrations/gen_field.py
python tools/illustrations/gen_basics.py
python tools/illustrations/gen_wiring.py
python tools/illustrations/gen_drives.py
python tools/illustrations/gen_process.py
python tools/illustrations/gen_lad.py
python tools/illustrations/gen_ladder_basics.py
python tools/illustrations/gen_ladder_cases.py
python tools/illustrations/gen_ladder_diagnostics.py
python tools/illustrations/gen_sequence_networks.py
python tools/illustrations/gen_qualified_count.py
python tools/illustrations/migrate_legacy.py
python -m mkdocs build --strict
```

脚本直接写入 `manuscript/assets/`。`svgkit.py` 将颜色映射到 CSS 变量，使内联后的 SVG 跟随 mkdocs-material 的浅色/slate 主题；`pou-memory.svg` 通过 `save(..., min_font=17.0)` 单独提高字号下限。
