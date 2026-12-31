# GitHub 参考项目与采用决策

核对日期：2026-12-30。通过 GitHub API 读取仓库元数据、README、目录与下列源码/设计文件。下列 SHA 是本次读取分支头的记录，正式复用前仍须锁定具体版本并复核其内容。

## RuSTy

- 仓库：https://github.com/PLC-lang/rusty
- 分支 master，本次头部：9c39cd1dba30dd5e962f0baa44f927658840cb35。
- GitHub 许可证标记 LGPL-3.0；仓库提供 COPYING 与 COPYING.LESSER，若复用需按具体文件复核。
- 已读 [README](https://github.com/PLC-lang/rusty/blob/9c39cd1dba30dd5e962f0baa44f927658840cb35/README.md)、[编译架构概览](https://github.com/PLC-lang/rusty/blob/9c39cd1dba30dd5e962f0baa44f927658840cb35/book/technical/overview.md)。
- 确认信息：Rust 编写的 ST 编译器，以 LLVM 生成原生代码；编译阶段包括 parse/index/annotate/validate/codegen/link。
- 参考点：来源信息贯穿编译阶段、类型检查与代码生成分离、可观察中间产物。
- 当前取舍：参考阶段划分。第一阶段采用可单步字节码后端，暂不引入 LLVM。

## IronPLC

- 仓库：https://github.com/ironplc/ironplc
- 分支 main，本次头部：914c56a7ef54eeb7d96b78124af8e6fb2d81f04d。
- GitHub 许可证标记 MIT，README 亦声明 MIT。
- 已读 [README](https://github.com/ironplc/ironplc/blob/914c56a7ef54eeb7d96b78124af8e6fb2d81f04d/README.md)、[compiler/README](https://github.com/ironplc/ironplc/blob/914c56a7ef54eeb7d96b78124af8e6fb2d81f04d/compiler/README.md)，检查 compiler 与 vm/src 目录。
- 确认信息：Rust 编译器、字节码运行时、浏览器 playground 和编辑器集成；compiler 工作区含 parser/analyzer/lowering/codegen/vm/playground 等模块。
- 参考点：编译与运行时分开、浏览器和命令行共用核心、平台语义配置显式化。
- 待评估：已有前端/VM 是否满足完整快照、语句/网络级调试与教学来源映射；M1 做一个独立复用决策，不预设必须重写全部功能。

## OpenPLC v3

- 仓库：https://github.com/thiagoralves/OpenPLC_v3
- 分支 master，本次头部：b5d41356dab4aeadca0dd7ca64ba542f870b595d。
- GitHub 许可证标记 GPL-3.0。
- 已检查 webserver/core 目录及 [main.cpp](https://github.com/thiagoralves/OpenPLC_v3/blob/b5d41356dab4aeadca0dd7ca64ba542f870b595d/webserver/core/main.cpp) 中的扫描循环。
- 确认信息：该循环区分 updateBuffersIn、config_run__ 与 updateBuffersOut，并记录周期/延迟信息。
- 参考点：输入映像、程序执行、输出刷新分层；区分目标任务周期与执行耗时。
- 当前取舍：教学工具使用可暂停和重放的虚拟时间；不将生产运行时的系统时钟或硬件接入直接搬到浏览器。

## 当前来源边界

以上项目仅作为架构参考；本仓库新增内核、工作台和测试为独立实现，没有拷贝这些项目的实现源码、图标、界面资源或测试。项目名及链接用于说明参考来源，不代表兼容、合作或官方认可。首版复用取舍见 [ADR 001](adr-001-teaching-core.md)。未来采用依赖/代码时，记录文件、版本、修改、许可证与必要声明；设计参考与代码复用分开登记。

## 梯形图课堂入口（2026-12-31）

- [OpenPLC Editor](https://github.com/Autonomy-Logic/openplc-editor) 的 GitHub 项目说明列出单元测试和 Playwright 端到端测试。这里也用浏览器操作和 Windows 离线程序核对图形与执行状态。
- [OpenPLC 社区问题 #653](https://github.com/Autonomy-Logic/openplc-editor/issues/653) 记录了一位用户切换启动输入后，电机输出没有按预期变化的现象。课堂把输入、网络写值和刷新后的输出端子分开显示。回归测试直接切换输入，检查刷新前后的端子值。该报告只作教学场景参考，未复现其全局变量问题。
- [CODESYS Standard 库 TON](https://content.helpme-codesys.com/en/libs/Standard/Current/Timer/TON.html) 用于核对持续输入、预设时间和输出的关系。第 05 课以 10 ms 扫描周期观察 20 ms 预设时间，第一拍 ET 从 0 开始。
- PLCtalk 公开目录列有 Basic Start Stop Latch 和 Seal In Branch Function 两个主题。原帖访问返回 403，仅用于选题，没有引用回帖观点。

## 梯形图排错练习

- [CODESYS Standard 库 CTU](https://content.helpme-codesys.com/en/libs/Standard/Current/Counter/CTU.html) 说明 CU 上升沿增加 CV，RESET 为真时清零。新题用多余的常闭触点演示接线如何在复位松开时制造一个 CU 上升沿。
- 复位和脉冲同拍、复位期间更新边沿记忆、松开复位后未出现新脉冲等行为，由本仓库 Rust 内核和逐拍验收测试验证。该题的结果以本工作台的扫描语义为准。
- [CODESYS LD 网络说明](https://content.helpme-codesys.com/en/CODESYS%204/_c4ld_elem_network.html) 说明网络按自上而下的顺序执行。顺序排错题用本项目内核验证同拍写读、拍初快照与端子刷新，是教材顺序控制章节的简化练习。
