# 原创 SVG 插图生成器

`manuscript/assets/animations/` 与 `manuscript/assets/lad/` 下的 34 幅原创 SVG 由本目录脚本生成或迁移。SVG 是提交到仓库的成品；修改插图时，应修改生成器后重新生成，而不是直接改 SVG。

## 文件

| 文件 | 作用 |
| --- | --- |
| `svgkit.py` | 共用色板、主题变量（`--k-*`）、SVG 头与绘图工具；`ROOT` 固定指向仓库根目录 |
| `gen_anim.py` | 第 9–23 章概念动画（`pou-memory`、`wash-state-machine`、`timer-jitter`、`pid-loop`、`axis-homing`、`modbus-poll`、`cam-flyknife`、`safety-loop`、`data-pipeline`、`double-buffer`） |
| `gen_anim2.py` | 第 1、4–8、14、17–19、21、24 章概念动画（含 FBD、EtherCAT DC） |
| `gen_anim3.py` | `task-scheduling`、`opc-ua-subscription` |
| `gen_lad.py` | 5 幅详细梯形图（`assets/lad/*.svg`） |
| `migrate_legacy.py` | 5 幅无独立生成器的旧图（`analog-4-20ma-loop`、`encoder-ab-phase`、`motor-contactor`、`pnp-npn-input`、`scan-cycle`）的主题色迁移；幂等，可重复运行 |

## 重新生成

在仓库根目录执行（仅需 Python 3 标准库）：

```bash
python tools/illustrations/gen_anim.py
python tools/illustrations/gen_anim2.py
python tools/illustrations/gen_anim3.py
python tools/illustrations/gen_lad.py
python tools/illustrations/migrate_legacy.py
python -m mkdocs build --strict
```

脚本直接写入 `manuscript/assets/`。`svgkit.py` 将颜色映射到 CSS 变量，使内联后的 SVG 跟随 mkdocs-material 的浅色/slate 主题；`pou-memory.svg` 通过 `save(..., min_font=17.0)` 单独提高字号下限。
