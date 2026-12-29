# 故障状态机：确认、复位与重新启动

传送带堵料后，按了“确认”为什么还不运行？因为确认只表示操作员已经知晓；复位需要原因消失；重新启动还需要一次新的启动请求。先在这个离线模型里分清三件事，再写自己的工位程序。

建议先完成[启保停](workbench.md)与[短脉冲采样](pulse-lab.md)。本实验对应[六阶段学习路线的第三关](learning-path.md#stage3)。

## 先预测，再执行一拍

这里的“一拍”是一次状态机调用，**不代表固定秒数，也没有拆分输入采样和输出刷新**。改变按钮只准备输入，点“执行一拍”才计算状态。首次调用同步按钮记忆：上电已经按住启动，也不会起动。

<div class="plc-lab state-lab" data-state-lab>
  <div class="lab-heading"><span>实验 03 / 故障处理</span><span data-state-value="tick">已执行 0 拍</span></div>
  <div class="state-diagram-scroll" tabindex="0" role="region" aria-label="状态转移图，可左右滚动"><svg class="state-scene" viewBox="0 0 720 230" role="img" aria-labelledby="state-title state-desc">
    <title id="state-title">待机、运行与故障锁存</title>
    <desc id="state-desc">待机收到新的启动边沿进入运行；停止回待机；许可丢失或运行连续遮挡三拍进入故障。原因清除后，新的复位边沿只返回待机。</desc>
    <defs><marker id="state-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z" fill="currentColor"/></marker></defs>
    <g class="state-links" fill="none" stroke="currentColor" stroke-width="2" marker-end="url(#state-arrow)"><path d="M230 55H470"/><path d="M470 90H230"/><path d="M550 110V165H450"/><path d="M270 190H150V110"/><path d="M205 110L285 165"/></g>
    <g class="state-node is-current" data-state-node="idle"><rect x="70" y="30" width="160" height="80" rx="12"/><text x="150" y="78">待机</text></g>
    <g class="state-node" data-state-node="running"><rect x="470" y="30" width="160" height="80" rx="12"/><text x="550" y="78">运行</text></g>
    <g class="state-node" data-state-node="fault"><rect x="270" y="155" width="180" height="60" rx="12"/><text x="360" y="192">故障锁存</text></g>
    <g class="state-caption"><text x="350" y="43">新启动边沿</text><text x="350" y="82">停止</text><text x="605" y="145">许可 / 堵料故障</text><text x="155" y="223">原因清除 + 新复位边沿</text><text x="180" y="145">许可丢失</text></g>
  </svg></div>
  <p class="lab-note">当前节点有粗边框；下方文字和记录表同时给出结果。手机上可左右滑动状态图，聚焦图框后也可用方向键查看。故障中的确认不改变节点。</p>
  <div class="lab-inputs" role="group" aria-label="准备下一拍输入">
    <button type="button" class="lab-switch" data-state-input="start" aria-pressed="false" disabled><span>启动</span><strong>0</strong><small>只接受新的上升沿</small></button>
    <button type="button" class="lab-switch" data-state-input="stop" aria-pressed="false" disabled><span>停止</span><strong>0</strong><small>优先于启动</small></button>
    <button type="button" class="lab-switch" data-state-input="blocked" aria-pressed="false" disabled><span>光电遮挡</span><strong>0</strong><small>运行连续三拍触发堵料</small></button>
    <button type="button" class="lab-switch" data-state-input="permit" aria-pressed="true" disabled><span>运行许可</span><strong>1</strong><small>普通工艺许可，非安全信号</small></button>
    <button type="button" class="lab-switch" data-state-input="ack" aria-pressed="false" disabled><span>确认报警</span><strong>0</strong><small>仅记录已知晓</small></button>
    <button type="button" class="lab-switch" data-state-input="reset" aria-pressed="false" disabled><span>故障复位</span><strong>0</strong><small>原因清除后需新边沿</small></button>
  </div>
  <p class="lab-note">按钮保持切换后的值。要产生第二次边沿，必须先切回 0 并执行一拍，再切到 1。</p>
  <div class="lab-actions"><button type="button" class="lab-next" data-state-next disabled>执行一拍</button><button type="button" data-state-reset disabled>重置整个实验</button><button type="button" data-state-export disabled>导出 CSV</button></div>
  <p class="lab-feedback" data-state-value="reason" role="status" aria-live="polite" aria-atomic="true">交互需要 JavaScript；下方纸上推演无需脚本。</p>
  <dl class="state-values"><div><dt>状态</dt><dd data-state-value="state">待机</dd></div><div><dt>软件运行命令</dt><dd data-state-value="output">0 / 不发运行命令</dd></div><div><dt>首个故障</dt><dd data-state-value="fault">无</dd></div><div><dt>报警确认</dt><dd data-state-value="ack">未确认</dd></div><div><dt>连续遮挡</dt><dd data-state-value="blocked">0 / 3 拍</dd></div></dl>
  <details><summary>展开最近 12 拍记录</summary><div class="state-table-scroll" tabindex="0" role="region" aria-label="调用记录，可左右滚动"><table><thead><tr><th>拍</th><th>启动</th><th>停止</th><th>遮挡</th><th>许可</th><th>确认</th><th>复位</th><th>状态</th><th>命令</th><th>故障</th><th>已确认</th></tr></thead><tbody data-state-rows></tbody></table></div></details>
  <p class="lab-note">内存与 CSV 最多保留最近 200 拍，重置或离开页面会清空；需要保留证据请先导出。</p>
</div>

## 纸上推演：先走完一次故障恢复

每行执行一拍，表中未列出的输入沿用上一行。初始启动、停止、遮挡、确认、复位均为 0，许可为 1。先遮住结果列，自己填写。

| 拍 | 这一拍修改的输入 | 结果状态 | 命令 | 为什么 |
| --- | --- | --- | --- | --- |
| 1 | 无 | 待机 | 0 | 建立按钮记忆 |
| 2 | 启动 = 1 | 运行 | 1 | 接受新启动 |
| 3 | 启动 = 0，遮挡 = 1 | 运行 | 1 | 连续遮挡计数 1 |
| 4 | 无 | 运行 | 1 | 连续遮挡计数 2 |
| 5 | 无 | 故障锁存 | 0 | 计数 3，锁存 JAM |
| 6 | 确认 = 1 | 故障锁存 | 0 | 已确认，故障仍在 |
| 7 | 复位 = 1 | 故障锁存 | 0 | 遮挡未清，拒绝复位 |
| 8 | 遮挡 = 0 | 故障锁存 | 0 | 按住复位不产生新边沿 |
| 9 | 复位 = 0 | 故障锁存 | 0 | 先采到释放 |
| 10 | 复位 = 1，启动 = 1 | 待机 | 0 | 本拍只复位，不能同时起动 |
| 11 | 启动 = 0，复位 = 0 | 待机 | 0 | 再采到启动释放 |
| 12 | 启动 = 1 | 运行 | 1 | 新启动边沿才重新运行 |

## 再做四组反例

| 改变的条件 | 先预测什么 | 通过条件 |
| --- | --- | --- |
| 重置后先置启动为 1，再执行首拍 | 上电会不会直接起动？ | 保持待机；采到释放再按下才运行 |
| 待机同时给启动与停止 | 谁优先？ | 命令为 0；只撤销停止而按住启动也不运行 |
| 运行中遮挡两拍、清一拍、再遮挡 | 之前的两拍还算吗？ | 连续计数从 1 重新开始 |
| JAM 后再撤销许可 | 故障码会不会被覆盖？ | 保留首个 JAM；许可恢复且遮挡清除后才能新边沿复位 |

优先级是：活动故障 → 故障复位处理 → 停止 → 新启动 → 保持。许可丢失在待机也锁存；堵料只在运行时累计。确认是独立标记，不是复位的必要条件。这里保留首因码，没有实现完整报警队列。

## 把模型迁移到工位程序

将三拍遮挡改为实际任务中连续调用的 TON；用需求规定的时间判断堵料，并测试信号中断后的清零。三拍不等于三秒，不能直接把浏览器点击间隔当成 PLC 计时。

本页显示的是**软件运行命令**，不代表接触器吸合、伺服到位或机械已停止。运行许可是普通工艺条件，本模型不实现急停、STO 或安全功能。实际反馈、复位授权及停止类别按设备设计验证，参见[第 20 章](ch20.md)。

完成后，用[第 10 章](ch10.md)的状态机组织方法重写转移表；用[第 21 章](ch21.md)记录“现象—证据—原因—措施”；再按[第 23 章](ch23.md)把以上反例变成回归用例。
