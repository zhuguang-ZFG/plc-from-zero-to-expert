(() => {
  const MERMAID_URL = "https://unpkg.com/mermaid@11.17.2/dist/mermaid.min.js";
  let nextId = 0;
  let queue = Promise.resolve();
  let lastScheme = null;
  let watchingTheme = false;
  let mermaidPromise = null;

  const currentScheme = () => document.body?.dataset.mdColorScheme || "default";

  function loadMermaid() {
    if (window.mermaid) return Promise.resolve(window.mermaid);
    if (!mermaidPromise) {
      mermaidPromise = new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = MERMAID_URL;
        script.async = true;
        script.onload = () => window.mermaid ? resolve(window.mermaid) : reject(new Error("Mermaid did not initialize"));
        script.onerror = () => reject(new Error("Mermaid failed to load"));
        document.head.appendChild(script);
      });
    }
    return mermaidPromise;
  }

  async function renderDiagrams() {
    const blocks = Array.from(document.querySelectorAll(".mermaid-source, .mermaid-diagram"));
    if (!blocks.length) return;
    let mermaid;
    try {
      mermaid = await loadMermaid();
    } catch (error) {
      console.error(error);
      return;
    }

    mermaid.initialize({
      startOnLoad: false,
      securityLevel: "strict",
      theme: currentScheme() === "slate" ? "dark" : "default",
    });

    for (const block of blocks) {
      const rendered = block.classList.contains("mermaid-diagram");
      const source = rendered ? block.dataset.mermaidSource : block.textContent.trim();
      if (!source) continue;

      try {
        const result = await mermaid.render(`plc-diagram-${++nextId}`, source);
        if (rendered) {
          block.innerHTML = result.svg;
          result.bindFunctions?.(block);
        } else {
          const container = document.createElement("div");
          container.className = "mermaid-diagram";
          container.dataset.mermaidSource = source;
          container.innerHTML = result.svg;
          block.replaceWith(container);
          result.bindFunctions?.(container);
        }
      } catch (error) {
        block.classList.add("mermaid-error");
        console.error("Mermaid diagram failed to render", error);
      }
    }
  }

  function scheduleRender() {
    queue = queue.then(renderDiagrams).catch((error) => console.error(error));
  }

  function watchTheme() {
    if (watchingTheme || !document.body) return;
    watchingTheme = true;
    lastScheme = currentScheme();
    new MutationObserver(() => {
      const scheme = currentScheme();
      if (scheme === lastScheme) return;
      lastScheme = scheme;
      scheduleRender();
    }).observe(document.body, { attributes: true, attributeFilter: ["data-md-color-scheme"] });
  }

  function start() {
    watchTheme();
    scheduleRender();
  }

  if (window.document$?.subscribe) {
    window.document$.subscribe(start);
  } else if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
