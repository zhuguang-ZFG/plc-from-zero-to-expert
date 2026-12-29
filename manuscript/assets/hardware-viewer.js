(() => {
  if (typeof HTMLDialogElement === "undefined") return;
  const dialog = document.createElement("dialog");
  dialog.className = "hardware-viewer md-typeset";
  dialog.setAttribute("aria-labelledby", "hardware-viewer-title");
  dialog.innerHTML = `
    <div class="hardware-viewer-toolbar">
      <h2 id="hardware-viewer-title">实物照片</h2>
      <button type="button" class="hardware-viewer-zoom" aria-pressed="false" aria-controls="hardware-viewer-image">放大细节</button>
      <a class="hardware-viewer-original">打开图片文件</a>
      <button type="button" class="hardware-viewer-close" autofocus>关闭大图</button>
    </div>
    <p class="hardware-viewer-hint" id="hardware-viewer-hint">放大后可在图片区域滚动查看；按 Esc 关闭。</p>
    <div class="hardware-viewer-viewport" tabindex="0" role="region" aria-label="实物照片，可滚动查看细节" aria-describedby="hardware-viewer-hint">
      <img id="hardware-viewer-image" alt="">
    </div>
    <div class="hardware-viewer-caption"></div>`;
  const zoom = dialog.querySelector(".hardware-viewer-zoom");
  const viewport = dialog.querySelector(".hardware-viewer-viewport");
  const image = dialog.querySelector("img");
  const caption = dialog.querySelector(".hardware-viewer-caption");
  let opener = null;
  function setZoom(value) {
    viewport.classList.toggle("is-zoomed", value);
    zoom.setAttribute("aria-pressed", String(value));
    zoom.textContent = value ? "适合窗口" : "放大细节";
    viewport.scrollTo(0, 0);
  }
  zoom.addEventListener("click", () => setZoom(zoom.getAttribute("aria-pressed") !== "true"));
  dialog.querySelector(".hardware-viewer-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.classList.remove("hardware-viewer-open");
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
    image.removeAttribute("src");
    caption.replaceChildren();
  });
  document.addEventListener("click", event => {
    const link = event.target.closest?.("a.hardware-photo-open");
    if (!link || event.defaultPrevented || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const photo = link.closest(".hardware-photo");
    const source = link.querySelector("img");
    const description = photo?.querySelector("figcaption");
    if (!source || !description) return;
    event.preventDefault();
    if (!dialog.isConnected) document.body.append(dialog);
    opener = link;
    image.src = link.href;
    image.alt = source.alt;
    dialog.querySelector("h2").textContent = description.querySelector("strong")?.textContent || source.alt;
    dialog.querySelector(".hardware-viewer-original").href = link.href;
    caption.replaceChildren(...[...description.children].map(child => child.cloneNode(true)));
    setZoom(false);
    dialog.showModal();
    document.body.classList.add("hardware-viewer-open");
  });
  window.document$?.subscribe(() => { if (dialog.open) dialog.close(); });
})();
