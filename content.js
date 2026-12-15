// On x.com: show each tweet's view count directly in its action bar.

(() => {
  const ZH = /^zh/i.test(chrome.i18n.getUILanguage());
  const T = (zh, en) => (ZH ? zh : en);
  const VIEW_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z"/></svg>';
  const STATUS_RE = /^\/[^/]+\/status\/(\d+)$/i;
  const VIEW_LABEL_RE = /(\d[\d,\s]*)\s*(?:views?|次观看|次查看|次觀看|浏览|瀏覽|件の表示|조회|vues?|Aufrufe?|visualizaciones|visualizações|visualizzazioni|просмотр)/i;

  let enabled = true;
  const views = new Map(); // tweetId -> number
  const probed = new Set(); // tweetIds already probed via React Fiber

  function readTweetId(art) {
    let fallback = null;
    for (const a of art.querySelectorAll('a[href*="/status/"]')) {
      if (a.closest('[role="link"]:not(a)')) continue; // skip quoted tweet
      const m = (a.getAttribute("href") ?? "").match(STATUS_RE);
      if (!m) continue;
      if (a.querySelector("time")) return m[1];
      fallback ??= m[1];
    }
    return fallback ?? location.pathname.match(/^\/[^/]+\/status\/(\d+)/i)?.[1] ?? null;
  }

  function formatViews(n) {
    if (ZH) {
      if (n >= 1e8) return (Math.floor(n / 1e7) / 10).toFixed(1).replace(/\.0$/, "") + "亿";
      if (n >= 1e5) return Math.floor(n / 1e4) + "万";
      if (n >= 1e4) return (Math.floor(n / 1e3) / 10).toFixed(1).replace(/\.0$/, "") + "万";
      return String(n);
    }
    if (n >= 1e9) return (Math.floor(n / 1e8) / 10).toFixed(1).replace(/\.0$/, "") + "B";
    if (n >= 1e6) return (Math.floor(n / 1e5) / 10).toFixed(1).replace(/\.0$/, "") + "M";
    if (n >= 1e5) return Math.floor(n / 1e3) + "K";
    if (n >= 1e3) return (Math.floor(n / 1e2) / 10).toFixed(1).replace(/\.0$/, "") + "K";
    return String(n);
  }

  function viewsFromLabel(bar) {
    const m = (bar.getAttribute("aria-label") ?? "").match(VIEW_LABEL_RE);
    if (!m) return null;
    const n = Number(m[1].replace(/[,\s]/g, ""));
    return Number.isFinite(n) ? n : null;
  }

  function paintViews(wrap, count) {
    const key = String(count);
    if (wrap.dataset.v === key) return;
    wrap.dataset.v = key;
    const span = wrap.firstElementChild;
    span.lastElementChild.textContent = formatViews(count);
    const full = count.toLocaleString();
    const label = T(`${full} 次观看`, `${full} views`);
    span.title = label;
    span.setAttribute("aria-label", label);
  }

  function viewsWidget(count) {
    const wrap = document.createElement("div");
    wrap.className = "xv-views";
    const span = document.createElement("span");
    span.className = "xv-vbtn";
    span.innerHTML = `${VIEW_ICON}<span></span>`;
    span.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    wrap.append(span);
    paintViews(wrap, count);
    return wrap;
  }

  function fit(wrap, like) {
    wrap.classList.toggle("cell", Boolean(like) && parseFloat(getComputedStyle(like).flexGrow) > 0);
    return wrap;
  }

  function tweet(art, needProbe) {
    const bar = art.querySelector('[data-testid="reply"]')?.closest('[role="group"]');
    if (!bar) return;
    const existing = bar.querySelector(":scope > .xv-views");
    if (!enabled) return existing?.remove();

    const native = bar.querySelector('a[href*="/analytics"]');
    const hasNative = Boolean(native && native.offsetWidth > 0 && native.offsetHeight > 0);
    const id = readTweetId(art);
    if (!id || hasNative) return existing?.remove();

    let count = views.get(id);
    if (count == null) {
      count = viewsFromLabel(bar);
      if (count != null) views.set(id, count);
    }
    if (count == null) {
      if (!probed.has(id)) needProbe.push(id);
      return existing?.remove();
    }

    let before = bar.querySelector('[data-testid="bookmark"],[data-testid="removeBookmark"]');
    while (before && before.parentElement !== bar) before = before.parentElement;

    if (existing) {
      paintViews(existing, count);
      fit(existing, before);
      if (before && existing.nextElementSibling !== before) bar.insertBefore(existing, before);
      return;
    }
    bar.insertBefore(fit(viewsWidget(count), before), before ?? null);
  }

  function scan() {
    const needProbe = [];
    document.querySelectorAll('article[data-testid="tweet"]').forEach((art) => tweet(art, needProbe));
    if (enabled && needProbe.length) {
      needProbe.forEach((id) => probed.add(id));
      postMessage({ type: "xv:views:probe" }, location.origin);
    }
  }

  let queued = false;
  const later = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  };

  addEventListener("message", (e) => {
    if (e.source !== window || e.data?.type !== "xv:views" || !e.data.views || typeof e.data.views !== "object") return;
    let changed = false;
    for (const [id, n] of Object.entries(e.data.views)) {
      if (typeof n === "number" && views.get(id) !== n) {
        views.set(id, n);
        changed = true;
      }
    }
    if (changed) later();
  });
  postMessage({ type: "xv:views:ask" }, location.origin);

  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== "local" || !c.enabled) return;
    enabled = c.enabled.newValue !== false;
    later();
  });

  chrome.storage.local.get("enabled").then((s) => {
    enabled = s.enabled !== false;
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    scan();
  });
})();
