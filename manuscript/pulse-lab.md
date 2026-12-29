# 短脉冲捕手：传感器亮过，为什么没计数？

一件小包裹从光电开关前经过，指示灯亮了一下，计数却还是 0。先别急着换传感器：如果信号在两次采样之间已经恢复，程序就没有见过那个 1。

拖动下方的时间滑块，看包裹经过检测点。再调整脉冲宽度和采样相位，让蓝色采样点落到高电平里面。

<div class="plc-lab pulse-lab" data-pulse-lab>
  <div class="lab-heading"><span>实验 02 / 短脉冲采样</span><span data-pulse-summary>默认示例：5 ms 脉冲，10 ms 采样</span></div>
  <div class="lab-visual" tabindex="0" role="region" aria-label="包裹与光电开关示意">
    <svg class="pulse-scene" viewBox="0 0 720 216" role="img" aria-labelledby="pulse-scene-title pulse-scene-desc">
      <title id="pulse-scene-title">一件包裹经过光电开关</title>
      <desc id="pulse-scene-desc">包裹遮住检测点时外部信号为 1。蓝色采样点是 PLC 读取信号的时刻，数值状态在下方同步显示。</desc>
      <g class="bench-conveyor"><path d="M104 174V204M616 174V204" fill="none" stroke-width="4"/><rect x="76" y="140" width="568" height="36" rx="18"/></g>
      <path class="pulse-beam" data-pulse-beam d="M360 70V140"/>
      <g class="bench-controller"><rect x="328" y="36" width="64" height="36" rx="4"/><circle cx="374" cy="54" r="5" data-pulse-lamp/></g>
      <g class="pulse-parcel" data-pulse-parcel><rect x="0" y="94" width="60" height="46" rx="2" data-pulse-box/><path d="M22 94V108H34V94"/></g>
    </svg>
  </div>
  <p class="lab-note">上方是光电开关，包裹遮挡时指示灯亮、外部信号为 1。包裹长度只用于表示遮挡时长。</p>
  <div class="pulse-playhead"><label for="pulse-time">观察时刻 <output data-pulse-time>0 ms</output></label><input id="pulse-time" type="range" min="0" max="60" step="1" value="0" disabled><div class="lab-actions"><button type="button" data-pulse-prev disabled>后退 1 ms</button><button type="button" data-pulse-next disabled>前进 1 ms</button><button type="button" data-pulse-rewind disabled>回到开头</button></div></div>
  <p class="lab-feedback" data-pulse-feedback role="status" aria-live="polite" aria-atomic="true">实验需要 JavaScript。下方的纸上推演也能说明采样过程。</p>
  <div class="pulse-controls" role="group" aria-label="设置采样条件">
    <label for="pulse-period">采样周期 <select id="pulse-period" disabled><option value="5">5 ms</option><option value="10" selected>10 ms</option><option value="20">20 ms</option></select></label>
    <label for="pulse-width">脉冲宽度 <output data-pulse-width>5 ms</output><input id="pulse-width" type="range" min="1" max="30" step="1" value="5" disabled></label>
    <label for="pulse-offset">脉冲开始 <output data-pulse-offset>12 ms</output><input id="pulse-offset" type="range" min="1" max="25" step="1" value="12" disabled></label>
    <label for="pulse-phase">采样相位 <output data-pulse-phase>0 ms</output><input id="pulse-phase" type="range" min="0" max="9" step="1" value="0" disabled></label>
  </div>
  <p class="lab-note">相位表示第一拍相对 0 ms 向后移多少。改参数会从 0 ms 重新观察；播放头只选观察时刻，不改变采样结果。这里没有自动播放，可以逐步看。</p>
  <div class="pulse-presets" role="group" aria-label="选择对照示例"><button type="button" data-pulse-preset="miss" disabled>01 刚好错过</button><button type="button" data-pulse-preset="hit" disabled>02 抓住一拍</button><button type="button" data-pulse-preset="wide" disabled>03 两拍，一件</button></div>
  <h2>把外部信号与采样点放在同一条时间轴上</h2>
  <p class="lab-note">上排是外部输入，下排是采样后保持的输入映像。空心点读到 0，实心点读到 1；竖线是当前观察时刻。图中已显示整个 60 ms 窗口，拖动时间可逐步核对。</p>
  <p class="lab-visual-hint">时间轴可左右滑动；聚焦图框后也可按方向键查看</p>
  <div class="lab-visual" tabindex="0" role="region" aria-label="外部脉冲与采样点的时间轴，可左右滚动"><svg class="pulse-timeline" viewBox="0 0 720 210" role="img" aria-labelledby="pulse-chart-title pulse-chart-desc"><title id="pulse-chart-title">外部信号与输入映像时间轴</title><desc id="pulse-chart-desc">完整的数值采样记录可展开下方表格查看。</desc><g data-pulse-chart></g></svg></div>
  <div class="lab-registers pulse-registers"><div><span>窗口内采到 1 的次数</span><output data-pulse-hits>0</output></div><div><span>R_TRIG 上升沿计件</span><output data-pulse-count>0 件</output></div><div><span>截至观察时刻的计件</span><output data-pulse-count-now>0 件</output></div></div>
  <p data-pulse-explanation></p>
  <details class="lab-inspector"><summary>展开数值采样记录</summary><p>初始输入映像和边沿记忆均为 0；每个采样点调用一次边沿检测。表格显示整个窗口，最后一列是累计计件。</p><div class="lab-visual"><table class="pulse-table"><thead><tr><th scope="col">采样时刻</th><th scope="col">读到的值</th><th scope="col">上升沿</th><th scope="col">累计计件</th></tr></thead><tbody data-pulse-rows></tbody></table></div></details>
  <div class="lab-challenge"><h2>换你来：只挪动采样点</h2><p>保留 5 ms 脉宽和 10 ms 周期，只改相位，能抓到这件包裹吗？相位只能改变这一次采样的位置，不能保证每次都能捕获短脉冲。</p><button type="button" data-pulse-challenge disabled>开始这道题</button><p class="lab-note">想退出题目自由调试，点击上方任一对照示例。</p><p data-pulse-result role="status" aria-live="polite" aria-atomic="true"></p></div>
</div>

## 在纸上核对一遍

默认脉冲从 12 ms 开始，到 17 ms 恢复为 0。采样点在 0、10、20、30 ms……，都不在高电平区间内，所以采到 1 的次数和计件数都为 0。

把相位改成 3 ms，采样点变为 3、13、23、33 ms……，13 ms 读到 1，上升沿计件增加一次。把脉冲加宽到 24 ms，默认相位下 20、30 ms 都读到 1，但第二个 1 没有新的上升沿，计件仍只有一次。

本模型采用半开区间：脉冲从开始时刻起为 1，到结束时刻立即恢复为 0。例如在 12–17 ms 的脉冲中，17 ms 采样读到 0。真实设备在边界附近还会受输入滤波、任务与总线时序影响，不能据此设计临界时间裕量。

## 接下来查什么

短脉冲漏检时，先查脉宽、输入滤波和采样路径，再确认是否需要高速输入或硬件锁存。缩短任务周期也要核对输入实际更新时机。模型只演示一次理想矩形脉冲，不包含抖动、延迟、滤波与高速计数硬件；它不表示任何具体型号的极限性能。

- [第 2 章](ch02.md)：从端子到映像区，采样时机怎样影响结果。
- [第 11 章](ch11.md)：边沿检测的记忆、首次调用与高速计数器。
- [启保停实验](workbench.md)：把采样、执行与输出刷新逐步拆开看。
