# PLC Studio Windows 桌面版

同一个界面可运行于网页与 Windows App。桌面端由 Tauri 2 提供窗口与原生文件对话框，直接链接仓库的 Rust Session；网页仍通过 Worker 使用同源 Rust/WASM。安装后，编译、仿真、梯形图、四个实验、教材正文与本地图片/动画均可离线使用。视频与外部参考资料仍需联网，在系统浏览器打开。

## 本地构建

需要 Windows x64、Rust 1.95+（MSVC）、Visual Studio C++ Build Tools、Node.js/npm、Python 3.11+ 与仓库 Python 依赖。首次构建需要联网下载锁定依赖、Tauri 打包工具与 WebView2 引导程序。

```powershell
python -m pip install -r requirements.txt
rustup target add wasm32-unknown-unknown
python tools/build_desktop.py
```

输出到仓库 `dist/`：独立运行的 `PLC-Studio-0.1.3-windows-x64.exe` 与 NSIS 安装程序。仅构建独立 EXE 可运行 `python tools/build_desktop.py --no-bundle`。独立 EXE 需要系统已安装 Microsoft Edge WebView2；安装程序会在缺少运行时时下载安装，因此首次安装缺少运行时的电脑需要联网。应用运行时不依赖在线编译服务或本地 HTTP 服务器。

开发运行：在 `desktop/` 执行 `npm ci`，再执行 `npm run dev`。CLI 使用固定版本，Rust 使用提交的 Cargo.lock；新增依赖后核对锁文件。`cargo-platform` 锁定为 0.3.2，以兼容 Rust 1.95，避免新版的 1.97 要求。

## 使用

- 点击“梯形图优先”收起源码，从串联、并联、常闭、自保持、TON、上升沿六个示例循序练习；选择后载入图形，再“生成并编译”。载入示例图可撤销，生成前保留原 ST。
- 梯形图优先视图的顶部按钮编译当前图形；切回 ST 可对照源码。编辑图形会暂停仿真并解除执行证据绑定，编译匹配后重新启用网络单步。
- Ctrl+S 打开原生保存对话框，将工程保存为 JSON；Ctrl+O 打开本地工程。
- CSV、实验报告也通过原生保存对话框写入所选位置，取消不会写文件。
- 导入/导出格式与网页版本相同，可互相交换工程。
- 关闭窗口或进入离线教材前，在本机应用数据中保留最近编辑工程；重新打开时恢复编辑内容，仿真从初始状态开始。需要带走工程时仍应保存 JSON 文件。
- 教材页面右下角可返回仿真课堂，外部链接在系统浏览器打开。

首版仅验收 Windows x64；不包含物理 PLC 下载、串口或工业 I/O。安装包尚未进行发布者代码签名。

## 验证

```powershell
cargo test --manifest-path desktop/src-tauri/Cargo.toml --locked
cargo clippy --manifest-path desktop/src-tauri/Cargo.toml --locked --all-targets -- -D warnings
node --test tests/studio-platform.test.cjs
python -m pip install -r requirements-browser.txt
python tests/studio_desktop.py dist/PLC-Studio-0.1.3-windows-x64.exe
```

离线站点暂存于 `.tmp/desktop-site/`；App 图标由 `tools/build_desktop.py` 生成，构建产物与依赖缓存不提交。桌面依赖采用各自许可证，Rust 核心仍保持无第三方依赖。桌面版本没有改变 PLC 支持范围和教学语义。


每个梯形图网络下方可展开“为什么导通？逐步看懂本网络”，在下拉框选择支路和触点。依次核对指令读值、常开/常闭、前级断点、并联合并以及程序写入。自保持读取的是本次写入前值；TON 显示 ET/PT 与等待原因，上升沿显示上次调用记忆 M。回看历史时讲解随快照恢复；修改图形后须重新编译，才能看到新执行证据。


触点讲解现在与图形联动：直接点击图中触点展开说明；实线框标记所选触点，带“断点”文字的虚线框标记阻断它的前级触点。下拉框选择也会同步图中标记。用 Tab 聚焦图中触点后，按 Enter/空格展开，方向键或 Home/End 切换；每个重复变量触点按支路与位置分别定位。选图只切换观察对象，执行仍由扫描/单步按钮控制。
