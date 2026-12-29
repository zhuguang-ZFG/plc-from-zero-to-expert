(() => {
  let active = null;
  function init() {
    const host = document.querySelector('[data-video-filters]');
    if (host?.dataset.ready === 'true') return;
    active?.abort();
    if (!host) return;
    active = new AbortController();
    const cards = [...document.querySelectorAll('.video-card')];
    if (!cards.length) return;
    host.dataset.ready = 'true';
    host.className = 'video-filters';
    const selectors = [];
    for (const [name, key] of [['平台', 'videoPlatform'], ['主题', 'videoTopic']]) {
      const label = document.createElement('label');
      label.append(name);
      const select = document.createElement('select');
      const values = [...new Set(cards.map(card => card.dataset[key]))];
      for (const value of ['', ...values]) {
        const option = document.createElement('option');
        option.value = value;
        option.textContent = value || '全部';
        select.append(option);
      }
      label.append(select);
      host.append(label);
      selectors.push({ select, key });
    }
    const count = document.createElement('output');
    count.setAttribute('aria-live', 'polite');
    host.append(count);
    function update() {
      let visible = 0;
      for (const card of cards) {
        card.hidden = !selectors.every(({ select, key }) => !select.value || select.value === card.dataset[key]);
        if (!card.hidden) visible++;
      }
      count.textContent = visible ? `显示 ${visible} / ${cards.length} 个视频` : '当前组合暂无视频，请切换平台或主题。';
    }
    for (const { select } of selectors) select.addEventListener('change', update);
    // 从目录锚点进入时恢复全部卡片，保证目标视频始终可见。
    function reveal(id) {
      const target = document.getElementById(id);
      if (!target?.matches('.video-card')) return;
      for (const { select } of selectors) select.value = '';
      update();
      target.scrollIntoView();
    }
    window.addEventListener('hashchange', () => reveal(location.hash.slice(1)), { signal: active.signal });
    host.closest('article')?.addEventListener('click', (event) => {
      const anchor = event.target.closest('a[href^="#"]');
      if (anchor) reveal(anchor.getAttribute('href').slice(1));
    }, { signal: active.signal });
    update();
  }
  if (window.document$?.subscribe) window.document$.subscribe(init);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
