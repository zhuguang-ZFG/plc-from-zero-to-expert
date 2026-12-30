/* Design storyboard only. These snapshots are not compiled or simulated ST. */
'use strict';
(() => {
  const frames = [
    { time: 0, phase: 'idle', label: '初始快照', rawStart: 0, rawStop: 0, start: 0, stop: 0, hold: 0, run: 0, image: 0, output: 0, feedback: 0, position: 180,
      note: '初始运行位、输出映像和端子均为 0。当前只回放预设快照，不执行图中的程序。' },
    { time: 10, phase: 'sample', label: '输入采样', rawStart: 1, rawStop: 0, start: 1, stop: 0, hold: 0, run: 0, image: 0, output: 0, feedback: 0, position: 180,
      note: '启动按钮为 1，并已复制到输入映像。程序尚未执行，运行位和输出端子仍为 0。' },
    { time: 10, phase: 'execute', label: '程序执行', rawStart: 1, rawStop: 0, start: 1, stop: 0, hold: 0, run: 1, image: 1, output: 0, feedback: 0, position: 180,
      note: '本次语句读取自保持位 0，启动条件使运行位和输出映像写入 1。尚未刷新，端子仍为 0。' },
    { time: 10, phase: 'refresh', label: '输出刷新', rawStart: 1, rawStop: 0, start: 1, stop: 0, hold: 0, run: 1, image: 1, output: 1, feedback: 0, position: 180,
      note: '输出映像提交到 Q0.0，接触器收到命令。反馈延迟尚未到，不能把输出为 1 当作电机已运行。' },
    { time: 30, phase: 'sample', label: '输入采样', rawStart: 0, rawStop: 0, start: 0, stop: 0, hold: 1, run: 1, image: 1, output: 1, feedback: 1, position: 188,
      note: '释放启动后由运行位自保持。预设的 20 ms 反馈延迟结束，运行反馈为 1；该示意不计算实际机械运动。' },
    { time: 80, phase: 'external', label: '外部停止变化', rawStart: 0, rawStop: 1, start: 0, stop: 0, hold: 1, run: 1, image: 1, output: 1, feedback: 1, position: 212,
      note: '外部停止已变为 1，输入映像还没更新。对照下方波形：外部停止与采样停止暂时不同。' },
    { time: 80, phase: 'sample', label: '输入采样', rawStart: 0, rawStop: 1, start: 0, stop: 1, hold: 1, run: 1, image: 1, output: 1, feedback: 1, position: 212,
      note: '本轮采样读到停止请求 1。取反条件为假，但线圈尚未执行，运行位仍为之前的 1。' },
    { time: 80, phase: 'execute', label: '程序执行', rawStart: 0, rawStop: 1, start: 0, stop: 1, hold: 1, run: 0, image: 0, output: 1, feedback: 1, position: 212,
      note: '停止条件优先，将运行位和输出映像写为 0。输出刷新之前，Q0.0 与机械反馈仍是 1。' },
    { time: 80, phase: 'refresh', label: '输出刷新', rawStart: 0, rawStop: 1, start: 0, stop: 1, hold: 1, run: 0, image: 0, output: 0, feedback: 1, position: 212,
      note: 'Q0.0 已归零。预设释放反馈延迟为 30 ms，因此此时反馈仍为 1，不能凭命令认定机械已停止。' },
    { time: 110, phase: 'device', label: '设备响应', rawStart: 0, rawStop: 1, start: 0, stop: 1, hold: 0, run: 0, image: 0, output: 0, feedback: 0, position: 222,
      note: '预设释放延迟结束，运行反馈归零。本轮回放完成；真实设备响应将由后续 Rust 设备模型计算。' },
  ];
  let index = 4;
  let timer = null;
  const $ = id => document.getElementById(id);
  const text = (id, value) => { $(id).textContent = String(value); };
  const ns = 'http://www.w3.org/2000/svg';
  function element(tag, attrs, content) {
    const node = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([key, value]) => node.setAttribute(key, value));
    if (content !== undefined) node.textContent = content;
    return node;
  }
  const waveform = $('waveform');
  const colors = ['var(--cyan)', 'var(--orange)', 'var(--purple)', 'var(--green)', 'var(--blue)'];
  const signals = ['rawStart', 'rawStop', 'stop', 'output', 'feedback'];
  const left = 25, spacing = 78;
  for (let i = 0; i < frames.length; i += 1) {
    const x = left + i * spacing;
    waveform.append(element('line', { x1: x, x2: x, y1: 8, y2: 185, class: 'wave-grid' }));
    waveform.append(element('text', { x, y: 207, 'text-anchor': 'middle' }, String(frames[i].time)));
  }
  signals.forEach((key, row) => {
    const low = 35 + row * 35;
    waveform.append(element('line', { x1: 10, x2: 745, y1: low, y2: low, class: 'wave-grid' }));
    let path = '';
    frames.forEach((frame, i) => {
      const x = left + i * spacing;
      const y = low - frame[key] * 17;
      path += i === 0 ? 'M' + x + ' ' + y : 'H' + x + 'V' + y;
    });
    waveform.append(element('path', { d: path + 'H745', class: 'wave', stroke: colors[row] }));
  });
  const cursor = element('line', { x1: 0, x2: 0, y1: 4, y2: 189, class: 'wave-cursor' });
  const cursorPoint = element('circle', { cx: 0, cy: 5, r: 3, class: 'wave-point' });
  waveform.append(cursor, cursorPoint);
  function render() {
    const f = frames[index];
    text('frame-number', (index + 1) + ' / ' + frames.length);
    text('event-counter', String(index + 1).padStart(2, '0') + ' / 10');
    text('explanation', f.note);
    text('cursor-time', 't = ' + f.time + ' ms');
    text('footer-phase', f.label);
    text('network-state', '运行位 ' + f.run);
    text('start-bit', f.start);
    text('hold-value', 'xRun · 读取 ' + f.hold);
    text('stop-bit', f.stop + ' · 取反为' + (f.stop ? '假' : '真'));
    text('run-bit', (f.phase === 'execute' ? '本次写入 ' : '当前值 ') + f.run);
    text('v-raw-start', f.rawStart);
    text('v-raw-stop', f.rawStop);
    text('v-stop', f.stop);
    text('v-output', f.output);
    text('v-feedback', f.feedback);
    [['io-run', 'run'], ['io-image', 'image'], ['io-output', 'output'], ['io-feedback', 'feedback']].forEach(([id, key]) => {
      text(id, f[key]); $(id).classList.toggle('is-zero', !f[key]);
    });
    $('rung-start').classList.toggle('is-on', Boolean(f.start));
    $('rung-hold').classList.toggle('is-on', Boolean(f.hold));
    $('rung-stop').classList.toggle('is-on', !f.stop);
    $('rung-coil').classList.toggle('is-on', Boolean(f.run));
    document.querySelectorAll('[data-phase]').forEach(node => node.classList.toggle('is-active', node.dataset.phase === f.phase));
    document.querySelector('[data-line="10"]').classList.toggle('is-current', f.phase === 'execute');
    $('plc-out').setAttribute('fill', f.output ? '#51d6a0' : '#526678');
    $('command-wire').setAttribute('stroke', f.output ? '#3bcb9a' : '#526678');
    $('contactor-led').setAttribute('fill', f.output ? '#51d6a0' : '#526678');
    $('motor-feedback').setAttribute('fill', f.feedback ? '#51d6a0' : '#526678');
    $('belt-direction').setAttribute('stroke', f.feedback ? '#50dba9' : '#526678');
    $('parcel').setAttribute('transform', 'translate(' + f.position + ' -46)');
    text('device-state', f.feedback ? '运行反馈 = 1' : '运行反馈 = 0');
    text('motion-state', f.output !== f.feedback ? '命令 / 反馈暂不一致' : (f.feedback ? '反馈有效' : '反馈已归零'));
    $('timeline').value = String(index);
    $('timeline').setAttribute('aria-valuetext', '事件 ' + (index + 1) + '，' + f.time + ' 毫秒，' + f.label);
    const x = left + index * spacing;
    cursor.setAttribute('x1', x); cursor.setAttribute('x2', x); cursorPoint.setAttribute('cx', x);
    $('previous').disabled = index === 0;
    $('next').disabled = index === frames.length - 1;
    $('pause').disabled = timer === null;
    $('play').disabled = timer !== null;
    text('playback-status', timer !== null ? '● 回放中' : (index === frames.length - 1 ? '● 回放结束' : '● 已暂停'));
  }
  function pause() { if (timer !== null) clearInterval(timer); timer = null; render(); }
  function seek(next) { pause(); index = Math.max(0, Math.min(frames.length - 1, next)); render(); }
  function play() {
    pause();
    if (index === frames.length - 1) index = 0;
    timer = setInterval(() => {
      index += 1;
      if (index === frames.length - 1) pause();
      render();
    }, Number($('speed').value));
    render();
  }
  $('play').addEventListener('click', play);
  $('pause').addEventListener('click', pause);
  $('previous').addEventListener('click', () => seek(index - 1));
  $('next').addEventListener('click', () => seek(index + 1));
  $('reset').addEventListener('click', () => seek(0));
  $('timeline').addEventListener('input', event => seek(Number(event.target.value)));
  $('speed').addEventListener('change', () => { if (timer !== null) play(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  $('theme').addEventListener('click', () => {
    const light = document.documentElement.dataset.theme !== 'light';
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    $('theme').setAttribute('aria-label', light ? '切换到深色主题' : '切换到浅色主题');
  });
  function selectTab(id, focus) {
    ['ld', 'st'].forEach(name => {
      const selected = name === id;
      $('tab-' + name).setAttribute('aria-selected', String(selected));
      $('tab-' + name).tabIndex = selected ? 0 : -1;
      $('view-' + name).hidden = !selected;
    });
    if (focus) $('tab-' + id).focus();
  }
  ['ld', 'st'].forEach(id => {
    $('tab-' + id).addEventListener('click', () => selectTab(id, false));
    $('tab-' + id).addEventListener('keydown', event => {
      if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) {
        event.preventDefault();
        selectTab(event.key === 'Home' ? 'ld' : event.key === 'End' ? 'st' : id === 'ld' ? 'st' : 'ld', true);
      }
    });
  });
  document.querySelectorAll('[data-mobile]').forEach(button => button.addEventListener('click', () => {
    document.querySelector('.main-grid').dataset.mobilePanel = button.dataset.mobile;
    document.querySelectorAll('[data-mobile]').forEach(item => item.setAttribute('aria-pressed', String(item === button)));
  }));
  document.addEventListener('keydown', event => {
    if (['INPUT', 'SELECT', 'TEXTAREA', 'BUTTON', 'A'].includes(event.target.tagName) || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); seek(index - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); seek(index + 1); }
    if (event.code === 'Space') { event.preventDefault(); if (timer === null) play(); else pause(); }
  });
  render();
})();
