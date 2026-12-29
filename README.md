# PLC 从入门到精通

基于汇川 InoProShop、IEC 61131-3 和工程实践编写的中文 PLC 学习手册。

- 在线阅读：<https://zhuguang-zfg.github.io/plc-from-zero-to-expert/>
- 目录与写作约定：[`manuscript/00-目录.md`](manuscript/00-目录.md)
- 全书内容：6 篇 24 章 + 7 个附录（约 36 万字），每章含可运行参考代码、实验、小结、能力自检与习题。
- 原创动画插图：34 幅 SVG（含 5 幅详细梯形图 LAD 能流动画与 29 幅概念原理动画，全书共 35 处引用），覆盖全部 24 章，全部 CC BY-SA 4.0，见[附录 E](manuscript/appendix-e.md)。
- 实验与素材索引：[附录 E](manuscript/appendix-e.md)；参考资料：[附录 D](manuscript/appendix-d.md)。
- [附录 G：包装线进阶算例](manuscript/appendix-g.md)：用离线记录复算定位误差、断网补传、OEE 与安全停止时间。

## 本地预览

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
python -m pip install -r requirements.txt
python -m mkdocs serve
```

## 构建

```bash
python -m mkdocs build --strict
```

静态站点输出到 `site/`，不会提交到仓库。推送到 `main` 后，GitHub Actions 会构建并部署 GitHub Pages。

## 许可与第三方素材

本仓库原创正文、原创图示与站点配置采用 **CC BY-SA 4.0**。第三方图片和动画继续使用各自的许可与署名要求，见第 3 章的“图片来源与许可”。汇川官方产品样本只作为外链引用；仓库不重新分发官方产品照片。贡献者提交新图像时，必须附来源、作者、许可和必要的改编说明。

- [CC BY-SA 4.0 法律文本](https://creativecommons.org/licenses/by-sa/4.0/legalcode)
- [贡献与勘误建议](https://github.com/zhuguang-ZFG/plc-from-zero-to-expert/issues)
