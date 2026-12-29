(() => {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const states = new WeakMap();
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
    if (state.visible && !state.hover && !reduced.matches && !document.hidden) {
      svg.unpauseAnimations();
    } else {
      svg.pauseAnimations();
    }
  }

  function init() {
    if (observer) observer.disconnect();
    for (const svg of document.querySelectorAll("figure.fig > svg")) {
      if (typeof svg.pauseAnimations !== "function") continue;
      let state = states.get(svg);
      if (!state) {
        state = { visible: !observer, hover: false };
        states.set(svg, state);
        svg.addEventListener("pointerenter", () => {
          state.hover = true;
          update(svg);
        });
        svg.addEventListener("pointerleave", () => {
          state.hover = false;
          update(svg);
        });
      }
      if (observer) observer.observe(svg);
      update(svg);
    }
  }

  const updateAll = () => {
    for (const svg of document.querySelectorAll("figure.fig > svg")) update(svg);
  };

  reduced.addEventListener?.("change", updateAll);
  document.addEventListener("visibilitychange", updateAll);
  if (window.document$?.subscribe) window.document$.subscribe(init);
  else if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();
