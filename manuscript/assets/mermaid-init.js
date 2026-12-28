(() => {
  let nextId = 0;

  async function renderDiagrams() {
    const mermaid = window.mermaid;
    if (!mermaid) return;

    mermaid.initialize({ startOnLoad: false, securityLevel: "strict" });
    const blocks = Array.from(document.querySelectorAll(".mermaid-source"));

    for (const block of blocks) {
      const source = block.textContent.trim();
      if (!source) continue;

      try {
        const result = await mermaid.render(`plc-diagram-${++nextId}`, source);
        const container = document.createElement("div");
        container.className = "mermaid-diagram";
        container.innerHTML = result.svg;
        block.replaceWith(container);
        result.bindFunctions?.(container);
      } catch (error) {
        block.classList.add("mermaid-error");
        console.error("Mermaid diagram failed to render", error);
      }
    }
  }

  function scheduleRender() {
    void renderDiagrams();
  }

  if (window.document$?.subscribe) {
    window.document$.subscribe(scheduleRender);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scheduleRender, { once: true });
  } else {
    scheduleRender();
  }
})();
