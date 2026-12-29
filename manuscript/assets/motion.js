(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const states = new WeakMap();
  let nextId = 0;
  const observer = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
        for (const entry of entries) {
          const state = states.get(entry.target);
          if (!state) continue;
          state.visible = entry.isIntersecting;
          update(entry.target);
        }
      }, { rootMargin: "80px" })
    : null;

  function update(svg) {
    const state = states.get(svg);
    if (!state || typeof svg.pauseAnimations !== "function") return;
    if (state.visible && !state.hover && !state.userPaused && !document.hidden) {
      svg.unpauseAnimations();
    } else {
      svg.pauseAnimations();
    }
    if (state.button) {
      state.button.textContent = state.userPaused ? "继续动画" : "暂停动画";
      state.button.classList.toggle("is-paused", state.userPaused);
      state.button.setAttribute("aria-pressed", String(state.userPaused));
    }
  }

  function addToggle(svg, state) {
    const figure = svg.closest("figure.fig");
    if (!figure || figure.dataset.motionToggle === "1") return;
    if (!svg.querySelector("animate, animateMotion, animateTransform")) return;
    figure.dataset.motionToggle = "1";
    if (!svg.id) svg.id = `fig-animation-${++nextId}`;
    const bar = document.createElement("div");
    bar.className = "fig-motion-control";
    const button = document.createElement("button");
    button.type = "button";
    button.className = "fig-motion-toggle";
    button.setAttribute("aria-controls", svg.id);
    button.textContent = state.userPaused ? "继续动画" : "暂停动画";
    button.addEventListener("click", () => {
      state.userPaused = !state.userPaused;
      update(svg);
    });
    button.setAttribute("aria-pressed", String(state.userPaused));
    const rewind = document.createElement("button");
    rewind.type = "button";
    rewind.className = "fig-rewind";
    rewind.textContent = "回到开头";
    rewind.setAttribute("aria-controls", svg.id);
    rewind.addEventListener("click", () => {
      svg.setCurrentTime(0);
      state.userPaused = true;
      update(svg);
    });
    const step = document.createElement("button");
    step.type = "button";
    step.className = "fig-step";
    step.textContent = "前进半秒";
    step.setAttribute("aria-controls", svg.id);
    step.addEventListener("click", () => {
      state.userPaused = true;
      svg.pauseAnimations();
      svg.setCurrentTime(svg.getCurrentTime() + 0.5);
      update(svg);
    });
    const back = document.createElement("button");
    back.type = "button";
    back.className = "fig-back";
    back.textContent = "后退半秒";
    back.setAttribute("aria-controls", svg.id);
    back.addEventListener("click", () => {
      state.userPaused = true;
      svg.pauseAnimations();
      svg.setCurrentTime(Math.max(0, svg.getCurrentTime() - 0.5));
      update(svg);
    });
    const zoom = document.createElement("button");
    zoom.type = "button";
    zoom.className = "fig-zoom-toggle";
    zoom.setAttribute("aria-controls", svg.id);
    const hint = document.createElement("span");
    hint.textContent = "可左右滚动";
    function setDetail(detail) {
      figure.classList.toggle("is-detail", detail);
      figure.tabIndex = detail ? 0 : -1;
      zoom.textContent = detail ? "查看全图" : "放大插图";
      zoom.setAttribute("aria-pressed", String(detail));
      hint.hidden = !detail;
    }
    // 窄屏先保证标签可读；切换只改变显示尺寸，不重建 SVG 或重置动画。
    setDetail(window.matchMedia("(max-width: 40em)").matches);
    zoom.addEventListener("click", () => setDetail(!figure.classList.contains("is-detail")));
    bar.append(hint, zoom, rewind, back, step, button);
    figure.insertAdjacentElement("beforebegin", bar);
    state.button = button;
    const seconds = Number(svg.dataset.stepSeconds);
    const count = Number(svg.dataset.stepCount);
    const notes = [...svg.querySelectorAll("[data-step-note]")];
    if (seconds > 0 && Number.isInteger(count) && count === notes.length) {
      const guide = document.createElement("details");
      guide.className = "fig-storyboard";
      const summary = document.createElement("summary");
      summary.textContent = "按步骤读图（点击跳转）";
      const list = document.createElement("ol");
      notes.forEach((note, index) => {
        const item = document.createElement("li");
        const jump = document.createElement("button");
        jump.type = "button";
        jump.textContent = note.textContent;
        jump.setAttribute("aria-controls", svg.id);
        jump.addEventListener("click", () => {
          state.userPaused = true;
          svg.pauseAnimations();
          svg.setCurrentTime(index * seconds);
          update(svg);
        });
        item.append(jump);
        list.append(item);
      });
      guide.append(summary, list);
      figure.insertAdjacentElement("afterend", guide);
    }
  }

  function init() {
    if (observer) observer.disconnect();
    for (const svg of document.querySelectorAll("figure.fig > svg")) {
      if (typeof svg.pauseAnimations !== "function") continue;
      let state = states.get(svg);
      if (!state) {
        state = { visible: !observer, hover: false, userPaused: reduced.matches, button: null };
        states.set(svg, state);
        svg.addEventListener("pointerenter", () => {
          state.hover = true;
          update(svg);
        });
        svg.addEventListener("pointerleave", () => {
          state.hover = false;
          update(svg);
        });
        addToggle(svg, state);
      }
      if (observer) observer.observe(svg);
      update(svg);
    }
  }

  const updateAll = () => {
    for (const svg of document.querySelectorAll("figure.fig > svg")) update(svg);
  };

  function syncReduced() {
    for (const svg of document.querySelectorAll("figure.fig > svg")) {
      const state = states.get(svg);
      if (!state) continue;
      state.userPaused = reduced.matches;
      update(svg);
    }
  }

  reduced.addEventListener?.("change", syncReduced);
  document.addEventListener("visibilitychange", updateAll);
  if (window.document$?.subscribe) window.document$.subscribe(init);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
