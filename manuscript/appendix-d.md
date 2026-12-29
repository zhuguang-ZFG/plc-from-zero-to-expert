# 附录 D　参考资料：官方手册、社区与开源项目

> 本附录汇总全书引用与延伸阅读资源。链接与资料编号可能随厂商改版变化，访问时以官方站点最新版本为准；本书不重新分发厂商官方产品照片与受版权保护的手册内容。

---

## D.1 标准组织与规范入口

| 资源 | 链接 |
| --- | --- |
| IEC Webstore（IEC 61131-3:2025、IEC 62061、IEC 62443、IEC 62541 等） | <https://webstore.iec.ch/> |
| ISO（ISO 12100、ISO 13849-1、ISO 13850、ISO 14119） | <https://www.iso.org/> |
| IEC 61131-3:2025（Ed4）产品页 | <https://webstore.iec.ch/en/publication/68533> |
| IEC 61131-3:2013（Ed3）产品页 | <https://webstore.iec.ch/en/publication/4552> |
| PLCopen 标准（IEC 61131-3 与 Motion Control） | <https://www.plcopen.org/standards/> |
| EtherCAT 技术协会（ETG） | <https://www.ethercat.org/> |
| OPC Foundation | <https://opcfoundation.org/> |
| Modbus Organization（规范与测试工具） | <https://modbus.org/specs.php> |
| PROFIBUS & PROFINET International（PI） | <https://www.profibus.com/> |
| ISA（ISA-95、ISA-18.2、ISA/IEC 62443） | <https://www.isa.org/> |
| 中国国家标准全文公开系统 | <https://openstd.samr.gov.cn/> |

---

## D.2 厂商官方资料

### 汇川技术

| 资料 | 编号/入口 |
| --- | --- |
| 汇川技术官网与产品中心 | <https://www.inovance.com/> |
| AM600 产品页 | <https://www.inovance.com/product/details?productId=52> |
| H5U 产品页 | <https://www.inovance.com/product/details?productId=54> |
| 《中型 PLC 编程手册（软件使用篇）》 | PS00003145（以官网最新版为准） |
| 《中型 PLC 指令手册》 | 19011700 |
| 《H5U and Easy Series Programming Guide》 | 19012249 |
| InoProShop / AutoShop / InoTouchPad 软件与帮助 | 汇川官网下载中心 |
| IS620N 伺服手册与 EtherCAT 从站 ESI | 汇川官网对应产品页 |
| 汇川技术论坛 | <https://forum.inoplanet.com/> |

### 西门子与 CODESYS

| 资料 | 入口 |
| --- | --- |
| TIA Portal V21 与 S7-1200 G2 / S7-1500 文档 | <https://docs.tia.siemens.cloud/> |
| CODESYS 在线帮助（ST、LAD、FBD、Motion、OPC UA、诊断） | <https://content.helpme-codesys.com/> |
| CODESYS 库与设备描述 | <https://store.codesys.com/> |

### 第三方仪表与元件

- 4–20 mA 变送器与 NAMUR NE 43：以所用变送器厂商手册为准；
- 安全继电器、安全门开关、光幕：以认证证书与制造商安全手册为准；
- 变频器/伺服：以对应型号手册中的 EMC 安装规范与 STO 说明为准。

---

## D.3 标准解读、技术文章与社区

| 资源 | 用途 | 链接 |
| --- | --- | --- |
| Stefan Henneken《IEC 61131-3: Comparison of Edition 3 and Edition 4》 | Ed4 变更逐条解读（字符串、ASSERT、MUTEX/SEMA 等） | <https://stefanhenneken.net/2025/06/11/iec-61131-3-comparison-of-edition-3-and-edition-4> |
| PLCopen 技术白皮书与培训资料 | 运动控制与标准应用 | <https://www.plcopen.org/> |
| 本书第 3 章“图片来源与许可” | 第三方图片与动画来源、作者与许可完整清单 | [ch03.md](ch03.md) |

---

## D.4 开源项目与工具

| 项目 | 说明 | 链接 |
| --- | --- | --- |
| OpenPLC_v3 | 开源 IEC 61131-3 运行时与编辑器，适合学习 | <https://github.com/thiagoralves/OpenPLC_v3> |
| Beremiz | 开源 IEC 61131-3 开发环境 | <https://github.com/beremiz/beremiz> |
| MatIEC | IEC 61131-3 ST/IL 编译器（开源） | <https://github.com/beremiz/matiec> |
| PLCopen XML 示例 | 各厂商导出的 POU 交换文件，可用于工具链研究 | 见 PLCopen 及各 IDE 导出功能 |
| Mermaid | 本书状态机/时序图使用的文本绘图工具 | <https://mermaid.js.org/> |
| Material for MkDocs | 本书静态站点构建主题 | <https://squidfunk.github.io/mkdocs-material/> |

---

## D.5 本书配套资源与贡献

- 仓库：<https://github.com/zhuguang-ZFG/plc-from-zero-to-expert>
- 在线阅读：<https://zhuguang-zfg.github.io/plc-from-zero-to-expert/>
- 完整目录与体例：[00-目录.md](00-目录.md)
- 实验清单与图示索引：[附录 E](appendix-e.md)
- 包装线进阶专题：[附录 G 延伸阅读](appendix-g.md#further-reading)（从站同步、OPC UA PubSub、保护装置定位与安全功能评估）
- 勘误与建议：通过仓库 Issues 提交；涉及安全与标准条款的勘误请附标准版本与页码/条款号。

> 引用原则：标准条款以 IEC/ISO/GB 原文为准；厂商行为以对应版本手册为准；社区经验仅作线索，必须回到手册或实测验证。所有示例程序在投入设备前须结合现场风险评估、官方手册与实测结果复核。
