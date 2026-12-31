# PLC 从入门到精通

基于汇川 InoProShop、IEC 61131-3 和工程实践编写的中文 PLC 学习手册。

- 在线阅读：<https://zhuguang-zfg.github.io/plc-from-zero-to-expert/>
- 目录与写作约定：[`manuscript/00-目录.md`](manuscript/00-目录.md)
- 全书内容：6 篇 24 章 + 7 个附录（约 36 万字），每章含参考代码、实验、小结、能力自检与习题；代码验证状态见对应说明。
- [短脉冲捕手](manuscript/pulse-lab.md)：调整脉宽、采样周期与相位，对照传感器信号、输入映像和边沿计件。
- [桌面实验台](manuscript/workbench.md)：在浏览器里分步运行启保停，随时撤销回看，对照梯形图、信号轨迹、输入映像与物理输出，完成自保持、停止优先与脉冲漏检三个任务。
- [阅读指南](manuscript/reading-guide.md)：按学习起点选路线，分步读代码、看图，并记录可复核的实验结果。
- [逐步例题与排错](manuscript/worked-examples.md)：四组采样、计时、换算与恢复题，附逐步解析、变化题和自动复核的离线代码。
- 原创 SVG 插图：147 幅（含 19 幅梯形图及入门逻辑图与 128 幅概念、接线、传动及工艺图，全站共 151 处引用），覆盖全部 24 章、附录 G 与专题图谱。第 8 章新增按钮与程序触点、串并联、普通线圈与 RS 锁存对照；启保停支持 13 步采样、执行、刷新慢放。分步动画可跳转与前后回看。原创图示采用 CC BY-SA 4.0，见[附录 E](manuscript/appendix-e.md)。
- [视频伴学](manuscript/video-guide.md)：8 个 B 站 / YouTube 视频入口，按平台与主题筛选，附选段、适用条件、章节对应与看后练习；仅链接原站，不重新分发第三方视频。
- [从实物到动作](manuscript/atlas-hardware.md)：新增 8 张实物照片与 6 幅分步动画，涵盖接触器、气缸、光路、编码器、定位和故障恢复；每组附看图题。照片支持保留说明与署名的大图查看和细节放大，分步动画支持上一步、下一步与当前步骤说明。
- 专题图谱：[传感器与执行器实物](manuscript/atlas-sensors.md)、[PLC 接线](manuscript/atlas-wiring.md)、[运动控制与传动](manuscript/atlas-drives.md)、[工艺与故障排查](manuscript/atlas-process.md)。实物照片的来源、作者与许可见各图说明。
- 实验与素材索引：[附录 E](manuscript/appendix-e.md)；参考资料：[附录 D](manuscript/appendix-d.md)。
- [附录 G：包装线进阶算例](manuscript/appendix-g.md)：用离线记录复算定位误差、断网补传、OEE 与安全停止时间。

- [六阶段学习路线](manuscript/learning-path.md)：用同一条包装线串起基础、编程、故障恢复、运动、集成与工程交付。
- [故障状态机](manuscript/state-lab.md)：逐拍验证确认、复位和重新启动，支持 CSV 轨迹导出。

## 本地预览

[PLC Studio](manuscript/studio.md) 提供 Rust ST 编译器、确定性仿真内核与 WASM 浏览器工作台。支持源码诊断、扫描单步、快照回看、自由接线梯形图、整数算术与比较块，以及输送带、气缸、伺服、步进（含高速脉冲定位与模拟编码器计数）、机械臂设备模型与故障注入。[多任务实验](manuscript/assets/studio/scheduler.html)可对比优先级抢占、扫描超期和看门狗中止。学习路径包含 12 个自动验收分级练习和[运动控制综合实训](manuscript/assets/studio/interpolation.html)，支持本机成绩、错题复练和 JSON 报告。独立的 Modbus 训练可练习温控、HMI 组态与双 PLC 交接。自动验收仅覆盖列出的场景，ST 支持自定义功能块多实例运行、一维数组、越界诊断和结构体字段读写，尚未进行物理设备验证。范围与后续门槛见 [设计和验收记录](docs/plc-studio/README.md)。

预览仿真实验室前，安装 Rust 并运行：

```sh
rustup target add wasm32-unknown-unknown
python tools/build_studio.py
cargo test --manifest-path plc/Cargo.toml --offline
python tools/check_plc_core.py
node --test tests/studio-core.test.cjs
```

生成的 WASM 不入库；GitHub Actions 会在构建站点前从源码编译。普通教材预览仍可按下列命令启动，但未构建 WASM 时新仿真工作台会提示内核加载失败。

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
python -m mkdocs serve
```

## 构建

```bash
node --test tests/workbench.test.cjs tests/pulse-lab.test.cjs tests/state-lab.test.cjs tests/book-examples.test.cjs tests/ladder-teaching.test.cjs
python -m unittest discover -s tests -v
python -m mkdocs build --strict
python tools/check_site.py
```

实物照片来源维护在 `tools/hardware-media.json`；运行 `python tools/gen_hardware_guide.py` 重新生成实物动作图集，运行 `python tools/illustrations/gen_field.py` 重新生成配套六幅 SVG。

视频目录维护在 `tools/video-catalog.json`；编辑后运行 `python tools/gen_video_guide.py` 更新伴学页面。

第 12 章 PID 实验的三个 ST 源文件与完整数据位于 `manuscript/assets/examples/pid/`。修改源文件或离线模型后运行 `python tools/gen_pid_lab.py`，同步正文代码、参考表和 6003 行 CSV；如需重绘曲线，安装可选依赖 matplotlib 后加 `--plot`。`python tools/pid_reference.py` 与 `python tools/filter_reference.py` 分别复算 PID 和周期噪声滤波实验。离线模型不替代目标 IDE 编译和实机验证。

第 8 章梯形图入门插图由 `python tools/illustrations/gen_ladder_basics.py` 生成；启保停画面数据逐帧与桌面实验台模型比较。传送带源码在 `manuscript/assets/examples/ladder/FB_Conveyor.st`，修改后运行 `python tools/gen_ladder_guide.py` 同步正文。构建后运行 `python tests/ladder_browser.py` 检查全部分步画面、文字边界、源码下载和手机深浅色布局。

第 10、15 章的参考源码分别位于 `manuscript/assets/examples/wash/` 和 `assembly/`；修改后执行 `python tools/gen_process_labs.py` 同步正文。`tests/test_process_st.py` 直接读取源码，用 `tests/st_runtime.py` 的限定 ST 语法解释器执行工艺回归；计时采用理想毫秒时间，数值不模拟 PLC 的溢出、精度与调度，不能替代目标 IDE 编译和实机验证。

浏览器检查已接入 Pages CI，覆盖实验台（含短脉冲）、故障状态机、媒体目录、实物图集与梯形图；通过后才部署。CI 使用固定版本 Playwright 的 Chromium，截图保存为 browser-screenshots 制品。本地安装 `python -m pip install -r requirements-browser.txt`，默认使用 Chrome；也可安装 `python -m playwright install chromium` 并设置环境变量 `PLC_BROWSER_CHANNEL=chromium` 使用同款浏览器。

构建后运行 `python tests/workbench_browser.py`，加 `--screenshots` 可保存两种实验的桌面、手机和深色预览到 `.tmp/`。故障状态机使用 `python tests/state_browser.py`，检查故障恢复、键盘操作、CSV 导出、手机深色布局和无脚本说明。

运行 `python tests/media_browser.py` 检查视频筛选、无脚本原站链接、键盘步骤跳转、后退与手机深色显示。

运行 `python tests/hardware_browser.py` 检查新实物照片加载与署名、大图放大和关闭后的焦点返回、六幅动画的每个步骤与自动播放说明同步、定位坐标及手机深色布局。实物图集与第 3、10、13 章内的配套照片由 `tools/gen_hardware_guide.py` 同步生成。

静态站点输出到 `site/`，不会提交到仓库。拉取请求会自动运行回归测试和严格构建；推送到 `main` 后，GitHub Actions 会验证、构建并部署 GitHub Pages。

本轮问题修复、验证结果与目标 PLC 验证边界见 [教材验证记录](QUALITY.md)。

[Windows 桌面 App](desktop/README.md)直接运行 Rust 编译与仿真内核，包含离线教材、梯形图编辑和四个实验，并支持本地工程打开/保存、CSV 与报告导出。运行 `python tools/build_desktop.py` 生成 EXE 和安装包；Windows 构建工作流提供安装产物。

新增[梯形图进阶与排错](manuscript/ladder-cases.md)：定时计数、互锁、顺序控制与排错，含八幅配图、静态表与练习答案。图由 python tools/illustrations/gen_ladder_cases.py 生成，离线模型位于 tools/ladder_cases.py。

[梯形图诊断训练](manuscript/ladder-diagnostics.md)衔接基础与进阶：两幅分步图、六组独立快照、折叠答案及空白 CSV，练习从停止输入沿命令、输出映像、端子电压查到运行反馈。运行 `python tools/illustrations/gen_ladder_diagnostics.py` 同步插图、观察表与下载文件。

[顺序控制逐网络推演](manuscript/ladder-sequence.md)将一次调用拆成 11 个网络：两幅分步图、静态记录、七道变化题、ST 下载与空白 CSV。运行 `python tools/illustrations/gen_sequence_networks.py` 同步图与正文；回归直接执行下载的 ST 子集，检查 320 组状态/输入在每个网络后的值。

后续改进以梯形图教学与配套插图为重点，具体顺序和验收要求见 [改进计划](ROADMAP.md)。

[第 11 章计件综合](manuscript/ch11.md#qualified-count)增加使能门控与双向稳定确认两幅图、ST 下载及空白 CSV；运行 `python tools/illustrations/gen_qualified_count.py` 重新生成。回归直接执行下载源码，覆盖 512 组使能/复位/遮挡序列及时间边界、启动遮挡、同件防重计。

## 许可与第三方素材

本仓库原创正文、原创图示与站点配置采用 **CC BY-SA 4.0**。第三方图片和动画继续使用各自的许可与署名要求，见第 3 章的“图片来源与许可”。汇川官方产品样本只作为外链引用；仓库不重新分发官方产品照片。贡献者提交新图像时，必须附来源、作者、许可和必要的改编说明。

- [CC BY-SA 4.0 法律文本](https://creativecommons.org/licenses/by-sa/4.0/legalcode)
- [贡献与勘误建议](https://github.com/zhuguang-ZFG/plc-from-zero-to-expert/issues)
