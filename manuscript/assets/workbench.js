/* Discrete scan state is executed by the PLC Rust/WASM teaching kernel.
   Canvas rendering, undo history and user interaction remain in this browser layer. */
(function (root) {
  "use strict";

  let core;
  const encoder = new TextEncoder(), decoder = new TextDecoder();
  const ready = (async () => {
    let bytes;
    if (typeof module !== "undefined" && module.exports) {
      const fs = require("node:fs");
      const path = require("node:path");
      bytes = fs.readFileSync(path.join(__dirname, "studio", "plc_lesson.wasm"));
    } else {
      const response = await fetch(new URL("../assets/studio/plc_lesson.wasm", root.location.href));
      if (!response.ok) throw new Error("Rust PLC 教学内核加载失败");
      bytes = await response.arrayBuffer();
    }
    core = (await WebAssembly.instantiate(bytes, {})).instance.exports;
  })();

  function encodeState(state) {
    return [state.phase ?? 0, state.cycles ?? 0, state.start, state.stop, state.imageStart,
      state.imageStop, state.run, state.output].map(value =>
      typeof value === "boolean" || value == null ? Number(!!value) : value).join("|");
  }

  async function invoke(payload) {
    await ready;
    core.plc_input_clear();
    for (const byte of encoder.encode(payload)) core.plc_input_byte(byte);
    core.plc_dispatch(25);
    const result = JSON.parse(decoder.decode(new Uint8Array(core.memory.buffer,
      core.plc_result_ptr(), core.plc_result_len())));
    if (!result.ok) throw new Error(result.error);
    return result;
  }

  const model = {
    initial: async () => (await invoke("init")).state,
    step: async state => (await invoke("step|" + encodeState(state))).state,
    solved: async (kind, before, after, evidence) => {
      const payload = ["solved", kind, encodeState(before), encodeState(after),
        !!evidence.started, !!evidence.rose, !!evidence.missed]
        .map(value => typeof value === "boolean" ? Number(value) : value).join("|");
      return (await invoke(payload)).solved;
    },
    ready
  };
  if (typeof module !== "undefined" && module.exports) { module.exports = model; return; }
  const phases = ["采样输入", "执行程序", "刷新输出"];
  const challenges = {
    hold: ["先启动电机，再松开启动信号，让它在新的一轮扫描后继续运行。", "先让 Q0.0 变成 1，再把启动拨回 0，完整走一轮。", "松手后仍在运行：上一轮留下的 xRun 维持了回路。"],
    priority: ["把启动和停止都拨到 1，完成一轮扫描，验证谁优先。", "两个外部输入都要在采样前置 1，再执行到输出刷新。", "停止优先：NOT xStop 为 0，启动与自保持都无法让 xRun 置 1。"],
    miss: ["让启动信号完整地出现又消失在两次采样之间，完成本轮，观察 PLC 是否发现它。", "先采样 0；在下一次采样前把启动拨到 1，再拨回 0，随后执行、刷新。", "脉冲被漏掉了：端子变化过，输入映像却一直是 0。"],
  };
  async function init() {
    try { await model.ready; }
    catch (error) {
      for (const lab of root.document.querySelectorAll("[data-plc-lab]")) {
        const feedback = lab.querySelector("[data-lab-feedback]");
        if (feedback) feedback.textContent = error.message;
      }
      return;
    }
    for (const lab of root.document.querySelectorAll("[data-plc-lab]")) {
      if (lab.dataset.ready) continue;
      lab.dataset.ready = "true";
      let state = await model.initial();
      let challenge = null;
      let complete = false;
      let evidence = { started: false, rose: false, missed: false };
      const history = [];
      const trace = [];
      const undo = [];
      const find = (selector) => lab.querySelector(selector);
      const bit = (value) => value ? "1" : "0";
      const feedback = find("[data-lab-feedback]");
      const result = find("[data-lab-result]");
      const motion = find("[data-lab-motion]");
      const preference = root.matchMedia("(prefers-reduced-motion: reduce)");
      motion.checked = preference.matches;
      motion.addEventListener("change", render);
      preference.addEventListener?.("change", (event) => { motion.checked = event.matches; render(); });
      let visible = true;
      if ("IntersectionObserver" in root) {
        const observer = new root.IntersectionObserver((entries) => {
          visible = entries[0].isIntersecting;
          render();
        });
        observer.observe(find(".lab-scene"));
      }
      root.document.addEventListener("visibilitychange", render);
      function record(label) {
        trace.push({ ...state, label });
        if (trace.length > 16) trace.shift();
      }
      function renderTrace() {
        const ns = "http://www.w3.org/2000/svg";
        const nodes = [];
        function element(tag, attrs, text) {
          const node = root.document.createElementNS(ns, tag);
          for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
          if (text !== undefined) node.textContent = text;
          nodes.push(node);
        }
        const lanes = [["start", "端子 Start"], ["stop", "端子 Stop"], ["imageStart", "映像 Start"], ["run", "内部 xRun"], ["output", "输出 Q0.0"]];
        const x = (index) => 144 + index * (520 / Math.max(trace.length - 1, 1));
        for (const [row, [key, label]] of lanes.entries()) {
          const y = 28 + row * 40;
          element("text", { x: 12, y: y + 12, class: "bench-label" }, label);
          element("path", { d: "M136 " + (y + 16) + "H680", class: "trace-grid" });
          let path = "";
          trace.forEach((sample, index) => {
            const level = y + (sample[key] ? 0 : 16);
            path += index === 0 ? "M" + x(index) + " " + level : "H" + x(index) + "V" + level;
          });
          if (trace.length === 1) path += "h16";
          element("path", { d: path, class: "trace-signal" });
        }
        trace.forEach((sample, index) => {
          element("text", { x: x(index), y: 236, "text-anchor": "middle", class: "bench-small" }, sample.label);
        });
        find("[data-lab-trace]").replaceChildren(...nodes);
      }
      function checkpoint() {
        undo.push({ state: { ...state }, evidence: { ...evidence }, complete,
          history: [...history], trace: trace.map(sample => ({ ...sample })),
          feedback: feedback.textContent, result: result.textContent });
        if (undo.length > 64) undo.shift();
      }
      function renderLog() {
        find("[data-lab-log]").replaceChildren(...history.map((line) => {
          const item = root.document.createElement("li"); item.textContent = line; return item;
        }));
      }
      function render() {
        find("[data-lab-undo]").disabled = undo.length === 0;
        find("[data-lab-undo-state]").textContent = undo.length ? "还能退回 " + undo.length + " 步" : "还没有可撤销的操作";
        renderLog();
        lab.dataset.running = String(state.output && !motion.checked && visible && !root.document.hidden);
        find("[data-lab-cycle]").textContent = "已完成 " + state.cycles + " 轮扫描";
        find("[data-lab-machine]").textContent = "物理输出 Q0.0 = " + bit(state.output) + " · 传送带" + (state.output ? "运行" : "静止");
        for (const key of ["start", "stop"]) {
          const button = find('[data-lab-input="' + key + '"]');
          button.setAttribute("aria-pressed", String(state[key]));
          button.querySelector("strong").textContent = bit(state[key]);
        }
        for (const key of ["start", "stop", "output"]) find('[data-lamp="' + key + '"]').classList.toggle("is-on", state[key]);
        find('[data-lab-register="image"]').textContent = bit(state.imageStart) + " / " + bit(state.imageStop);
        find('[data-lab-register="run"]').textContent = bit(state.run);
        find('[data-lab-register="output"]').textContent = bit(state.output);
        for (const item of lab.querySelectorAll("[data-lab-phase]")) {
          if (Number(item.dataset.labPhase) === state.phase) item.setAttribute("aria-current", "step");
          else item.removeAttribute("aria-current");
        }
        find("[data-lab-next]").textContent = "执行下一步：" + phases[state.phase];
        const conditions = { start: state.imageStart, hold: state.run,
          allow: (state.imageStart || state.run) && !state.imageStop, coil: state.run };
        for (const [key, active] of Object.entries(conditions)) {
          find('[data-ladder="' + key + '"]').classList.toggle("is-active", active);
        }
        find("[data-lab-ladder-state]").textContent = "当前触点：Start = " + bit(state.imageStart) + "，xRun = " + bit(state.run) + "，Stop = " + bit(state.imageStop) + "；物理输出 Q0.0 = " + bit(state.output) + "。";
        renderTrace();
      }
      async function reset() {
        state = await model.initial();
        complete = false;
        evidence = { started: false, rose: false, missed: false };
        undo.length = 0;
        history.length = 0;
        trace.length = 0;
        record("初");
        find("[data-lab-log]").replaceChildren();
        result.textContent = "";
        feedback.textContent = "现在端子和映像区都是 0。先改变输入，再执行下一步。";
        render();
      }
      for (const button of lab.querySelectorAll("[data-lab-input]")) {
        button.addEventListener("click", () => {
          checkpoint();
          const key = button.dataset.labInput;
          state = { ...state, [key]: !state[key] };
          record(key === "start" ? "启" : "停");
          if (key === "start" && state.phase !== 0 && !state.imageStart) {
            if (state.start) evidence.rose = true;
            else if (evidence.rose) evidence.missed = true;
          }
          feedback.textContent = (key === "start" ? "启动信号" : "停止请求") + "已变为 " + bit(state[key]) + "；输入映像仍是 " + bit(state.imageStart) + " / " + bit(state.imageStop) + "，等下一次采样才更新。";
          render();
        });
      }
      find("[data-lab-next]").addEventListener("click", async () => {
        checkpoint();
        const before = state;
        state = await model.step(state);
        record(["采", "算", "刷"][before.phase]);
        if (before.phase === 0) { evidence.rose = false; evidence.missed = false; }
        if (state.output) evidence.started = true;
        const messages = [
          "采样完成：Start / Stop = " + bit(state.imageStart) + " / " + bit(state.imageStop) + "。内部状态与物理输出保持原值。",
          "执行完成：xRun = " + bit(state.run) + "。物理输出仍是 " + bit(state.output) + "，要等刷新。",
          "刷新完成：Q0.0 = " + bit(state.output) + "，传送带" + (state.output ? "运行" : "静止") + "。",
        ];
        const message = messages[before.phase];
        feedback.textContent = message;
        history.unshift((state.cycles + (before.phase === 2 ? 0 : 1)) + " 轮 / " + message);
        history.splice(6);

        if (challenge && !complete && await model.solved(challenge, before, state, evidence)) {
          complete = true;
          result.textContent = "完成。" + challenges[challenge][2] + " 可以换个任务继续试。";
        }
        render();
      });
      find("[data-lab-undo]").addEventListener("click", () => {
        const previous = undo.pop();
        if (!previous) return;
        state = previous.state;
        evidence = previous.evidence;
        complete = previous.complete;
        history.splice(0, history.length, ...previous.history);
        trace.splice(0, trace.length, ...previous.trace);
        feedback.textContent = previous.feedback;
        result.textContent = previous.result;
        render();
      });
      find("[data-lab-reset]").addEventListener("click", () => { void reset(); });
      for (const button of lab.querySelectorAll("[data-lab-challenge]")) {
        button.addEventListener("click", async () => {
          challenge = button.dataset.labChallenge;
          await reset();
          for (const choice of lab.querySelectorAll("[data-lab-challenge]")) choice.setAttribute("aria-pressed", String(choice === button));
          find("[data-lab-task]").textContent = challenges[challenge][0];
          find("[data-lab-hint]").textContent = challenges[challenge][1];
        });
      }
      for (const button of lab.querySelectorAll("button[disabled]")) button.disabled = false;
      await reset();
    }
  }
  if (root.document$?.subscribe) root.document$.subscribe(init);
  else if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(typeof window === "undefined" ? globalThis : window);
