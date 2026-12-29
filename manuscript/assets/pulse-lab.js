/* One ideal pulse, sampled on an explicit time grid. All times are milliseconds. */
(function (root) {
  "use strict";
  function simulate({ period = 10, width = 5, offset = 12, phase = 0 } = {}) {
    if (![period, width, offset, phase].every(Number.isInteger) ||
        ![5, 10, 20].includes(period) || width < 1 || width > 30 ||
        offset < 1 || offset > 25 || phase < 0 || phase >= period) {
      throw new RangeError("Invalid pulse sampling parameters");
    }
    let previous = false;
    let count = 0;
    const samples = [];
    for (let time = phase; time <= 60; time += period) {
      const high = time >= offset && time < offset + width;
      const rising = high && !previous;
      if (rising) count += 1;
      samples.push({ time, high, rising, count });
      previous = high;
    }
    return { samples, hits: samples.filter(sample => sample.high).length, count };
  }
  function inspect(config, time) {
    const result = simulate(config);
    const sample = result.samples.filter(sample => sample.time <= time).at(-1);
    return { external: time >= config.offset && time < config.offset + config.width,
      image: sample?.high ?? false, count: sample?.count ?? 0, sampledAt: sample?.time ?? null };
  }
  if (typeof module !== "undefined" && module.exports) module.exports = { simulate, inspect };
  if (!root.document) return;
  function init() {
    for (const lab of root.document.querySelectorAll("[data-pulse-lab]")) {
      if (lab.dataset.ready) continue;
      const find = selector => lab.querySelector(selector);
      let config = { period: 10, width: 5, offset: 12, phase: 0 };
      let time = 0;
      let challenge = false;
      const fields = Object.fromEntries(["period", "width", "offset", "phase"].map(key => [key, find("#pulse-" + key)]));
      const playhead = find("#pulse-time");
      const result = find("[data-pulse-result]");
      const ns = "http://www.w3.org/2000/svg";
      function render() {
        const all = simulate(config);
        const now = inspect(config, time);
        lab.dataset.signal = String(now.external);
        fields.phase.max = config.period - 1;
        for (const key of Object.keys(fields)) {
          fields[key].value = config[key];
          const value = find("[data-pulse-" + key + "]");
          if (value) value.textContent = config[key] + " ms";
        }
        playhead.value = time;
        find("[data-pulse-time]").textContent = time + " ms";
        find("[data-pulse-summary]").textContent = config.width + " ms 脉冲 / " + config.period + " ms 采样 / 相位 " + config.phase + " ms";
        find("[data-pulse-feedback]").textContent = "观察 " + time + " ms：外部信号 = " + Number(now.external) + "，输入映像 = " + Number(now.image) + "；" + (now.sampledAt === null ? "还没到第一拍采样。" : "最近一次采样在 " + now.sampledAt + " ms。");
        find("[data-pulse-hits]").textContent = all.hits;
        find("[data-pulse-count]").textContent = all.count + " 件";
        find("[data-pulse-count-now]").textContent = now.count + " 件";
        find("[data-pulse-explanation]").textContent = all.hits === 0 ? "这次漏掉了：高电平出现过，但所有采样点都读到 0。试着把相位往后挪一点。" : all.hits === 1 ? "抓到了一拍：输入映像从 0 变为 1，边沿检测计一件。" : "连续 " + all.hits + " 拍读到 1，但只有第一拍出现上升沿。直接按高电平每拍加一，会把一件算成多件。";
        const length = config.width * 6;
        const position = 360 + (time - config.offset - config.width) * 6;
        find("[data-pulse-parcel]").setAttribute("transform", "translate(" + position + " 0)");
        find("[data-pulse-box]").setAttribute("width", length);
        find("[data-pulse-lamp]").classList.toggle("is-on", now.external);
        find("[data-pulse-prev]").disabled = time === 0;
        find("[data-pulse-next]").disabled = time === 60;
        const nodes = [];
        function svg(tag, attrs, text) {
          const node = root.document.createElementNS(ns, tag);
          for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
          if (text !== undefined) node.textContent = text;
          nodes.push(node);
        }
        const x = value => 136 + value * 9;
        for (let tick = 0; tick <= 60; tick += 10) {
          svg("path", { d: "M" + x(tick) + " 24V164", class: "trace-grid" });
          svg("text", { x: x(tick), y: 190, "text-anchor": "middle", class: "bench-small" }, tick + " ms");
        }
        svg("text", { x: 8, y: 62, class: "bench-label" }, "外部输入");
        svg("text", { x: 8, y: 138, class: "bench-label" }, "输入映像");
        svg("path", { d: "M136 76H" + x(config.offset) + "V40H" + x(config.offset + config.width) + "V76H676", class: "trace-signal" });
        let path = "M136 152";
        for (const sample of all.samples) path += "H" + x(sample.time) + "V" + (sample.high ? 116 : 152);
        svg("path", { d: path + "H676", class: "trace-signal" });
        for (const sample of all.samples) {
          svg("circle", { cx: x(sample.time), cy: sample.high ? 40 : 76, r: 5, class: "pulse-sample" + (sample.high ? " is-hit" : "") });
        }
        svg("path", { d: "M" + x(time) + " 20V164", class: "pulse-cursor" });
        find("[data-pulse-chart]").replaceChildren(...nodes);
        find("[data-pulse-rows]").replaceChildren(...all.samples.map(sample => {
          const row = root.document.createElement("tr");
          for (const value of [sample.time + " ms", Number(sample.high), sample.rising ? "有" : "无", sample.count + " 件"]) {
            const cell = root.document.createElement("td"); cell.textContent = value; row.append(cell);
          }
          return row;
        }));
        if (challenge) result.textContent = all.hits ? "抓到了。采样相位改到 " + config.phase + " ms 后，有一拍落进高电平。再拖动时间，找找是哪一拍。" : "题目进行中：只挪动相位，把采样点移进 12–17 ms 的高电平里。";
      }
      function reset(next, task = false) {
        config = { ...next }; time = 0; challenge = task; result.textContent = "";
        for (const key of ["period", "width", "offset"]) fields[key].disabled = task;
        render();
      }
      for (const [key, field] of Object.entries(fields)) field.addEventListener("input", () => {
        config = { ...config, [key]: Number(field.value) };
        config.phase = Math.min(config.phase, config.period - 1);
        time = 0;
        render();
      });
      playhead.addEventListener("input", () => { time = Number(playhead.value); render(); });
      find("[data-pulse-prev]").addEventListener("click", () => { time = Math.max(0, time - 1); render(); });
      find("[data-pulse-next]").addEventListener("click", () => { time = Math.min(60, time + 1); render(); });
      find("[data-pulse-rewind]").addEventListener("click", () => { time = 0; render(); });
      const presets = { miss: 5, hit: 12, wide: 24 };
      for (const button of lab.querySelectorAll("[data-pulse-preset]")) button.addEventListener("click", () => {
        reset({ period: 10, width: presets[button.dataset.pulsePreset], offset: 12, phase: 0 });
      });
      find("[data-pulse-challenge]").addEventListener("click", () => {
        reset({ period: 10, width: 5, offset: 12, phase: 0 }, true);
      });
      for (const control of lab.querySelectorAll("[disabled]")) control.disabled = false;
      reset(config);
      lab.dataset.ready = "true";
    }
  }
  if (root.document$?.subscribe) root.document$.subscribe(init);
  else if (root.document.readyState === "loading") root.document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})(typeof window === "undefined" ? globalThis : window);
