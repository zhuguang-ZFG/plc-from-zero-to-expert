# 桌面实验台：按钮松开，电机为什么还在转？

先别看答案。把“启动信号”拨到 1，再点三次“执行下一步”。等传送带转起来，把启动拨回 0，再走一轮扫描。你猜它会停吗？

这里把一轮扫描拆成三步：采样、执行、刷新。每一步由你决定何时发生，方便看清端子、映像区和物理输出的区别。

<div class="plc-lab" data-plc-lab>
  <div class="lab-heading"><span>实验 01 / 启保停</span><span data-lab-cycle>已完成 0 轮扫描</span></div>
  <p class="lab-visual-hint">插画可左右滑动，键盘聚焦后可用方向键查看</p>
  <div class="lab-visual" tabindex="0" role="region" aria-label="传送带插画，可左右滚动">
  <svg class="lab-scene" viewBox="0 0 720 280" role="img" aria-labelledby="bench-title bench-desc">
    <title id="bench-title">PLC 控制传送带的桌面模型</title>
    <desc id="bench-desc">左侧控制器采集启动与停止信号，经程序运算后驱动右侧电机。下方文字同步显示当前输出。</desc>
    <g class="bench-wire" fill="none" stroke-width="3"><path d="M196 146H260V216H474V179"/><path d="M196 170H240V236H620V179"/></g>
    <g class="bench-controller">
      <rect x="40" y="40" width="156" height="160" rx="8"/>
      <path d="M56 68H180M56 174H180" fill="none"/>
      <text x="56" y="60" class="bench-label">PLC / 教学模型</text>
      <text x="56" y="98" class="bench-small">输入</text><text x="56" y="155" class="bench-small">输出</text>
      <circle cx="72" cy="116" r="6" data-lamp="start"/><circle cx="104" cy="116" r="6" data-lamp="stop"/>
      <circle cx="144" cy="151" r="6" data-lamp="output"/>
      <text x="56" y="190" class="bench-small">I0.0 / I0.1 → Q0.0</text>
    </g>
    <g class="bench-conveyor">
      <path d="M332 170V214M606 170V214M320 214H344M594 214H618" fill="none" stroke-width="5"/>
      <rect x="296" y="128" width="348" height="52" rx="26"/>
      <path class="bench-belt" d="M322 154H618" fill="none" stroke-width="3" stroke-dasharray="8 12"/>
      <g class="bench-roller" style="transform-origin:322px 154px"><circle cx="322" cy="154" r="16"/><path d="M310 154H334M322 142V166"/></g>
      <g class="bench-roller" style="transform-origin:618px 154px"><circle cx="618" cy="154" r="16"/><path d="M606 154H630M618 142V166"/></g>
      <g class="bench-parcel"><path d="M418 84H474V128H418Z"/><path d="M440 84V100H452V84"/><path d="M428 116H444"/></g>
      <rect x="454" y="182" width="40" height="28" rx="4"/><text x="474" y="201" text-anchor="middle" class="bench-label">M</text>
      <text x="470" y="64" text-anchor="middle" class="bench-label">先猜结果，再走一步</text>
      <text x="470" y="264" text-anchor="middle" class="bench-small">Q0.0 → 驱动接口 → 电机 → 传送带（示意）</text>
    </g>
  </svg>
  </div>
  <p class="lab-machine-state" data-lab-machine>物理输出 Q0.0 = 0 · 传送带静止</p>
  <div class="lab-inputs" role="group" aria-label="外部输入信号">
    <button type="button" class="lab-switch" data-lab-input="start" aria-pressed="false" disabled><span>启动信号</span><strong>0</strong><small>I0.0 / 点击切换 0 与 1</small></button>
    <button type="button" class="lab-switch" data-lab-input="stop" aria-pressed="false" disabled><span>停止请求</span><strong>0</strong><small>I0.1 / 1 表示请求停止</small></button>
  </div>
  <p class="lab-note">拨动开关只改变外部输入；“采样”后程序才读到它。开关保持当前值，再点一次切回，模拟按钮的按下与松开。</p>
  <ol class="lab-phases" aria-label="扫描阶段"><li data-lab-phase="0" aria-current="step">1 采样输入</li><li data-lab-phase="1">2 执行程序</li><li data-lab-phase="2">3 刷新输出</li></ol>
  <div class="lab-registers">
    <div><span>输入映像 Start / Stop</span><output data-lab-register="image">0 / 0</output></div>
    <div><span>内部状态 xRun</span><output data-lab-register="run">0</output></div>
    <div><span>物理输出 Q0.0</span><output data-lab-register="output">0</output></div>
  </div>
  <pre class="lab-code"><code>xRun := (xStart OR xRun) AND NOT xStop;</code></pre>
  <details class="lab-inspector">
    <summary>对照梯形图与信号轨迹</summary>
    <p>触点显示当前输入映像和内部 xRun；执行程序时才重新计算线圈，刷新输出时才改变 Q0.0。着色表示逻辑条件满足，不表示真实电流。</p>
    <div class="lab-visual" tabindex="0" role="region" aria-label="启保停梯形图，可左右滚动">
      <svg class="lab-ladder" viewBox="0 0 720 210" role="img" aria-labelledby="ladder-title ladder-desc">
        <title id="ladder-title">启动与自保持并联，再串联停止条件</title>
        <desc id="ladder-desc">启动输入或内部运行状态为真，且停止请求为假时，执行阶段把运行线圈置为真。</desc>
        <g fill="none" stroke-width="3" class="ladder-base"><path d="M44 44V180M676 44V180M44 88H108M300 88H376M464 88H548M604 88H676"/></g>
        <g fill="none" stroke-width="3" class="ladder-contact" data-ladder="start"><path d="M108 88H172M188 88H300M172 70V106M188 70V106"/></g>
        <g fill="none" stroke-width="3" class="ladder-contact" data-ladder="hold"><path d="M108 88V156H172M188 156H300V88M172 138V174M188 138V174"/></g>
        <g fill="none" stroke-width="3" class="ladder-contact" data-ladder="allow"><path d="M376 88H412M428 88H464M412 70V106M428 70V106M404 110L436 66"/></g>
        <g fill="none" stroke-width="3" class="ladder-contact" data-ladder="coil"><path d="M560 68C540 76 540 100 560 108M592 68C612 76 612 100 592 108"/></g>
        <g class="bench-label" text-anchor="middle"><text x="180" y="52">xStart</text><text x="180" y="202">xRun / 自保持</text><text x="420" y="52">xStop / 取反</text><text x="576" y="52">xRun</text></g>
      </svg>
    </div>
    <p data-lab-ladder-state>当前触点：Start = 0，xRun = 0，Stop = 0；物理输出 Q0.0 = 0。</p>
    <h3>刚才的信号怎么变了？</h3>
    <p>每格是一次输入切换或扫描操作，不代表固定时间。下方“采、算、刷”对应三个扫描阶段；“启、停”表示你拨动了输入。最多保留最近 16 次操作。</p>
    <div class="lab-visual" tabindex="0" role="region" aria-label="最近操作的信号轨迹，可左右滚动">
      <svg class="lab-trace" viewBox="0 0 720 248" role="img" aria-labelledby="trace-title trace-desc">
        <title id="trace-title">外部输入、输入映像、内部状态与物理输出的变化轨迹</title>
        <desc id="trace-desc">各行上沿表示 1，下沿表示 0。每次操作后更新，详细数值也显示在实验台寄存器中。</desc>
        <g data-lab-trace></g>
      </svg>
    </div>
  </details>
  <div class="lab-actions"><button type="button" class="lab-next" data-lab-next disabled>执行下一步：采样输入</button><button type="button" data-lab-undo disabled>撤销上一步</button><button type="button" data-lab-reset disabled>重新开始</button><label><input type="checkbox" data-lab-motion> 让机械动画静止</label></div>
  <p class="lab-note">想重看刚才那一步？撤销会把开关、扫描阶段、轨迹和任务判定一起退回，最多保留最近 64 次操作。重新开始或换任务会清空回退记录。<span data-lab-undo-state role="status" aria-live="polite" aria-atomic="true">还没有可撤销的操作</span>。</p>
  <p class="lab-feedback" data-lab-feedback role="status" aria-live="polite" aria-atomic="true">实验台需要 JavaScript。也可以按下方的纸上推演步骤完成练习。</p>
  <details class="lab-log"><summary>扫描记录（最近 6 步）</summary><ol data-lab-log><li>尚未执行</li></ol></details>
  <div class="lab-challenge">
    <h2>试着难住这条传送带</h2>
    <p>选一个任务，会从静止状态重新开始。没有倒计时，可以慢慢试。</p>
    <div class="lab-challenge-choices" role="group" aria-label="选择实验任务">
      <button type="button" data-lab-challenge="hold" aria-pressed="false" disabled>01 松手以后</button>
      <button type="button" data-lab-challenge="priority" aria-pressed="false" disabled>02 同时按下</button>
      <button type="button" data-lab-challenge="miss" aria-pressed="false" disabled>03 消失的脉冲</button>
    </div>
    <p data-lab-task>自由实验：让电机转起来，再让它停下来。</p>
    <p data-lab-result role="status" aria-live="polite" aria-atomic="true"></p>
    <details><summary>卡住了？看一条提示</summary><p data-lab-hint>想想输入何时采样，xRun 何时改变，Q0.0 又何时刷新。</p></details>
  </div>
</div>

想继续追问“消失的脉冲”？去[短脉冲捕手](pulse-lab.md)，调整脉宽、采样周期和相位，在同一条时间轴上找出漏掉的那一拍。

## 在纸上也能做

把三个数写在纸上：输入映像、xRun、物理输出，初始都为 0。按下启动后，依次做下面三件事：

1. **采样：** 把外部 Start / Stop 抄到输入映像，得到 1 / 0。
2. **执行：** 代入上面的表达式，xRun 变为 1。此时物理输出仍是 0。
3. **刷新：** 把 xRun 抄给物理输出，传送带开始运行。

松开启动，再做一轮。此时 Start 已经是 0，但表达式中的旧 xRun 是 1，所以新的 xRun 仍为 1。这就是自保持。再把停止请求置 1，完整执行一轮，看看哪一步真正让物理输出变为 0。

## 这个模型省略了什么

撤销只用于回看推演，真实设备不会随页面操作倒转。

交互状态、采样、程序执行、输出刷新和三种挑战判定由 PLC Rust/WASM 内核执行；浏览器负责波形和操作记录。它是一份离散扫描教学模型，按钮不是实时设备输入，画面速度也不对应毫秒。它省略了输入滤波、总线更新、任务调度和驱动器响应；启停逻辑没有加入复位及重新启动许可。图中电机连接只表示信号关系，不是电气接线图。实际 I/O 刷新方式请对照 [第 2 章](ch02.md)，安全功能见 [第 20 章](ch20.md)。

接下来可以读 [第 8 章](ch08.md)，看看同一段逻辑怎样画成梯形图；也可以去 [工艺与故障排查图集](atlas-process.md)，沿动作与反馈继续找问题。
