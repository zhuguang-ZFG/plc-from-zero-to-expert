# PLC Studio 方案与原型

Rust ST 编译器、虚拟时间内核与 WASM 浏览器工作台已实现首版。真实入口见 [实验室使用说明](../../manuscript/studio.md)，内核支持矩阵和取舍见 [实现决定](adr-001-teaching-core.md)。本目录的 prototype.html 仍是早期预设数据原型，不是实际运行入口。

Windows 桌面版位于 [desktop/](../../desktop/README.md)，复用界面并直接调用 Rust 内核，打包离线教材及本地图片/动画，提供原生工程打开/保存与 EXE/NSIS 构建流程。

- [产品需求与阶段](prd.md)：功能范围、“精美/逼真”的验收要求。
- [技术设计](design.md)：Rust 编译、公共 IR、仿真时间、设备模型和界面分层。
- [实施与验收](implement.md)：M1～M5 的依赖和完成门槛。
- [GitHub 参考记录](references.md)：RuSTy、IronPLC、OpenPLC 的版本、许可与取舍。
- [打开交互原型](prototype.html)：深浅主题、LD/ST 视图、设备快照、波形、播放/暂停/前后回看及窄屏布局。

可以直接在浏览器打开 prototype.html；也可在仓库根目录执行：

```powershell
python -m http.server 8765 --bind 127.0.0.1
```

然后访问 http://127.0.0.1:8765/docs/plc-studio/prototype.html 。原型不依赖 CDN、npm 或远程字体。按右/左方向键前后回看，空格播放/暂停；聚焦控件时使用该控件自己的键盘操作。

原型持续标注“预设数据回放”。真实工作台位于 manuscript/assets/studio/index.html；先执行 python tools/build_studio.py，再通过 HTTP 访问。不要将原型的预设帧与真实内核测试证据混用。
