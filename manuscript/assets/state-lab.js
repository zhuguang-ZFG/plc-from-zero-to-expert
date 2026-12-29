/* Discrete state-machine teaching model: one action equals one invocation. */
(function (root) {
  'use strict';
  const defaults = { start: false, stop: false, blocked: false, permit: true, ack: false, reset: false };
  function initial() {
    return { state: 'idle', fault: '', acknowledged: false, blockedTicks: 0, tick: 0,
      previous: { ...defaults }, output: false, cause: '', reason: '先执行一拍，建立输入初值。' };
  }
  function advance(before, input) {
    const inputs = { ...defaults, ...input };
    const rise = name => before.tick > 0 && inputs[name] && !before.previous[name];
    const next = { ...before, tick: before.tick + 1, previous: { ...inputs } };
    next.blockedTicks = before.state === 'running' && inputs.blocked
      ? Math.min(3, before.blockedTicks + 1) : 0;
    next.cause = !inputs.permit ? 'PERMIT' : next.blockedTicks >= 3 ? 'JAM' : '';
    if (next.cause) {
      next.state = 'fault';
      next.fault = before.fault || next.cause;
      if (before.state !== 'fault') next.acknowledged = false;
      next.reason = next.cause === 'PERMIT' ? '运行许可为 0：锁存故障并撤销运行命令。'
        : '运行中连续遮挡达到 3 拍：锁存堵料故障并撤销运行命令。';
    } else if (before.state === 'fault') {
      if (rise('reset') && inputs.permit && !inputs.blocked) {
        next.state = 'idle';
        next.fault = '';
        next.acknowledged = false;
        next.blockedTicks = 0;
        next.reason = '条件恢复且复位出现上升沿：只回待机，本拍不接受启动。';
      } else {
        next.reason = inputs.reset && (inputs.blocked || !inputs.permit)
          ? '复位被拒绝：先恢复许可并清除遮挡。'
          : '故障仍锁存；原因消失或确认报警都不会自动重新运行。';
      }
    } else if (inputs.stop) {
      next.state = 'idle';
      next.blockedTicks = 0;
      next.reason = '停止请求优先：启动同时为 1，也保持待机。';
    } else if (before.state === 'idle' && rise('start')) {
      next.state = 'running';
      next.reason = '待机中收到新的启动上升沿：进入运行。';
    } else {
      next.reason = before.tick === 0 ? '首次调用只同步按钮记忆；上电已按住启动也不会起动。'
        : next.state === 'running' ? '没有停止或故障，保持运行；遮挡计数只在运行中累加。'
          : '保持待机：松开启动并执行一拍，再按下才是新的上升沿。';
    }
    if (next.state === 'fault' && rise('ack')) {
      next.acknowledged = true;
      next.reason += ' 本拍确认报警，仅记录已知晓，故障保持。';
    }
    next.output = next.state === 'running';
    return next;
  }

  if (typeof module === 'object' && module.exports) module.exports = { initial, advance, defaults };
  if (!root.document) return;
  const names = { idle: '待机', running: '运行', fault: '故障锁存' };
  const faults = { '': '无', PERMIT: '许可丢失', JAM: '连续遮挡' };
  function init() {
    const lab = document.querySelector('[data-state-lab]');
    if (!lab || lab.dataset.ready === 'true') return;
    let state = initial(), inputs = { ...defaults }, history = [];
    const buttons = [...lab.querySelectorAll('[data-state-input]')];
    const write = (key, text) => { lab.querySelector('[data-state-value="' + key + '"]').textContent = text; };
    function render() {
      for (const button of buttons) {
        const value = inputs[button.dataset.stateInput];
        button.setAttribute('aria-pressed', String(value));
        button.querySelector('strong').textContent = value ? '1' : '0';
      }
      write('state', names[state.state]);
      write('output', state.output ? '1 / 发出运行命令' : '0 / 不发运行命令');
      write('fault', faults[state.fault]);
      write('ack', state.acknowledged ? '已确认' : '未确认');
      write('blocked', state.blockedTicks + ' / 3 拍');
      write('tick', '已执行 ' + state.tick + ' 拍');
      write('reason', state.reason);
      for (const node of lab.querySelectorAll('[data-state-node]')) {
        node.setAttribute('class', 'state-node' + (node.dataset.stateNode === state.state ? ' is-current' : ''));
      }
      const rows = lab.querySelector('[data-state-rows]');
      rows.replaceChildren();
      for (const row of history.slice(-12)) {
        const tr = document.createElement('tr');
        const values = [row.tick, Number(row.input.start), Number(row.input.stop), Number(row.input.blocked),
          Number(row.input.permit), Number(row.input.ack), Number(row.input.reset), names[row.state],
          Number(row.output), faults[row.fault], row.acknowledged ? '是' : '否'];
        for (const value of values) {
          const td = document.createElement('td');
          td.textContent = value;
          tr.append(td);
        }
        rows.append(tr);
      }
      lab.querySelector('[data-state-export]').disabled = history.length === 0;
    }
    for (const button of buttons) {
      button.disabled = false;
      button.addEventListener('click', () => {
        inputs = { ...inputs, [button.dataset.stateInput]: !inputs[button.dataset.stateInput] };
        render();
      });
    }
    lab.querySelector('[data-state-next]').disabled = false;
    lab.querySelector('[data-state-next]').addEventListener('click', () => {
      state = advance(state, inputs);
      history.push({ ...state, input: { ...inputs } });
      // Bound memory; the exported record has the same explicit 200-invocation limit.
      history = history.slice(-200);
      render();
    });
    lab.querySelector('[data-state-reset]').disabled = false;
    lab.querySelector('[data-state-reset]').addEventListener('click', () => {
      state = initial(); inputs = { ...defaults }; history = []; render();
    });
    lab.querySelector('[data-state-export]').addEventListener('click', () => {
      const records = [['拍', '启动', '停止', '遮挡', '许可', '确认', '复位', '状态', '运行命令', '故障', '已确认'],
        ...history.map(row => [row.tick, +row.input.start, +row.input.stop, +row.input.blocked, +row.input.permit,
          +row.input.ack, +row.input.reset, row.state, +row.output, row.fault, +row.acknowledged])];
      const url = URL.createObjectURL(new Blob(['\uFEFF' + records.map(row => row.join(',')).join('\r\n')],
        { type: 'text/csv;charset=utf-8' }));
      const link = document.createElement('a');
      link.href = url; link.download = 'plc-state-trace.csv'; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    lab.dataset.ready = 'true';
    render();
  }
  if (root.document$?.subscribe) root.document$.subscribe(init);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})(typeof window === 'object' ? window : globalThis);
