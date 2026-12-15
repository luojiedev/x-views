// ==UserScript==
// @name              X Views (X 浏览量)
// @name:zh-CN        X 浏览量
// @name:zh-TW        X 瀏覽量
// @namespace         https://github.com/luojiedev/x-views
// @version           1.0.0
// @description       Show post view counts directly in the X timeline action bar (works on iOS Safari & desktop).
// @description:zh-CN 在 X 帖子操作栏中直接显示推文浏览量，无需点进详情页（支持 iPhone Safari 与桌面浏览器）。
// @description:zh-TW 在 X 貼文操作列中直接顯示推文瀏覽量，無需點進詳情頁（支援 iPhone Safari 與桌面瀏覽器）。
// @author            luojiedev
// @match             https://x.com/*
// @match             https://twitter.com/*
// @match             https://mobile.x.com/*
// @match             https://mobile.twitter.com/*
// @run-at            document-start
// @grant             none
// @license           MIT
// @homepageURL       https://github.com/luojiedev/x-views
// @downloadURL       https://raw.githubusercontent.com/luojiedev/x-views/main/x-views.user.js
// @updateURL         https://raw.githubusercontent.com/luojiedev/x-views/main/x-views.user.js
// ==/UserScript==

(() => {
  const win = typeof unsafeWindow !== "undefined" ? unsafeWindow : window;
  if (win.__xvLoaded) return;
  win.__xvLoaded = true;

  const ZH = /^zh/i.test(navigator.language || "");
  const T = (zh, en) => (ZH ? zh : en);
  const API_RE = /\/i\/api\/(?:graphql|2)\//;
  const STATUS_RE = /^\/[^/]+\/status\/(\d+)$/i;
  const VIEW_LABEL_RE = /(\d[\d,\s]*)\s*(?:views?|次观看|次查看|次觀看|浏览|瀏覽|件の表示|조회|vues?|Aufrufe?|visualizaciones|visualizações|visualizzazioni|просмотр)/i;
  const VIEW_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8.75 21V3h2v18h-2zM18 21V8.5h2V21h-2zM4 21l.004-10h2L6 21H4zm9.248 0v-7h2v7h-2z"/></svg>';
  const CSS = `
.xv-views{display:flex;align-items:center;align-self:center;flex:0 0 auto;margin:0 14px}
.xv-views.cell{flex:1 1 0%;margin:0;justify-content:flex-start}
.xv-vbtn{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;gap:4px;height:34px;padding:0 8px;margin:-8px;border-radius:999px;white-space:nowrap;cursor:default;
  font:13px/1 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;color:rgb(113,118,123);
  transition:color .15s ease,background-color .15s ease}
.xv-vbtn svg{width:18.75px;height:18.75px;flex:none}
@media (hover:hover) and (pointer:fine){.xv-vbtn:hover{color:rgb(29,155,240);background:rgba(29,155,240,.1)}}
@media (max-width:600px){
  .xv-views{margin:0 6px}
  .xv-vbtn{gap:3px;padding:0 6px;margin:-8px -6px;font-size:12px}
  .xv-vbtn svg{width:16px;height:16px}
}`;

  const MAX_VIEWS = 5000;
  const views = new Map(); // tweetId -> number
  const probed = new Set(); // tweetIds already probed via React Fiber
  let booted = false;
  let queued = false;

  const rememberView = (id, n) => {
    if (views.size >= MAX_VIEWS && !views.has(id)) views.delete(views.keys().next().value);
    views.set(id, n);
  };

  function collectViews(root, maxDepth = 30) {
    let changed = false;
    const seen = new Set();
    const stack = [[root, 0]];
    while (stack.length) {
      const [o, d] = stack.pop();
      if (!o || typeof o !== "object" || seen.has(o)) continue;
      seen.add(o);
      if (Array.isArray(o)) {
        if (d < maxDepth) for (let i = 0; i < o.length; i++) stack.push([o[i], d + 1]);
        continue;
      }
      const isTweetLike = o.views != null || o.ext_views != null || o.ext?.views != null || o.full_text != null || o.conversation_id_str != null || o.user_id_str != null || o.legacy != null;
      const raw = o.views?.count ?? o.ext_views?.count ?? o.ext?.views?.r?.ok?.count ?? (isTweetLike ? o.views_count : null);
      const id = o.rest_id ?? o.legacy?.id_str ?? o.id_str;
      if (raw != null && id && /^\d+$/.test(String(id)) && /^\d+$/.test(String(raw))) {
        const k = String(id), n = Number(raw);
        if (views.get(k) !== n) {
          rememberView(k, n);
          changed = true;
        }
      }
      if (d < maxDepth) {
        let keys;
        try { keys = Object.keys(o); } catch { continue; }
        for (let i = 0; i < keys.length; i++) {
          const k = keys[i];
          if (k === "return" || k === "child" || k === "sibling" || k === "stateNode" || k === "_owner") continue;
          let v;
          try { v = o[k]; } catch { continue; }
          if (v && typeof v === "object" && !(v instanceof Node) && v !== win) stack.push([v, d + 1]);
        }
      }
    }
    return changed;
  }

  const handleBody = (body) => {
    try {
      const data = typeof body === "string" ? JSON.parse(body) : body;
      if (data && typeof data === "object" && collectViews(data, 30) && booted) later();
    } catch {}
  };

  // Hook X's own API calls at document-start to capture views without extra requests
  const origOpen = win.XMLHttpRequest.prototype.open;
  win.XMLHttpRequest.prototype.open = function (m, u) {
    const url = String(u);
    if (API_RE.test(url)) {
      this.addEventListener("load", () => {
        if (this.status !== 200) return;
        try {
          const body = this.responseType === "json" ? this.response : (!this.responseType || this.responseType === "text") ? this.responseText : null;
          if (body) handleBody(body);
        } catch {}
      });
    }
    return origOpen.apply(this, arguments);
  };

  const origFetch = win.fetch;
  if (typeof origFetch === "function") {
    win.fetch = function (i) {
      const p = origFetch.apply(this, arguments);
      const url = String(i?.url ?? i);
      if (API_RE.test(url)) p.then((r) => r.ok && r.clone().text().then(handleBody)).catch(() => {});
      return p;
    };
  }

  function probeArticle(art, bar) {
    let changed = false;
    for (const el of [art, bar]) {
      if (!el) continue;
      const fk = Object.keys(el).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
      let f = fk ? el[fk] : null;
      for (let step = 0; f && step < 25; step++, f = f.return) {
        if (f.memoizedProps && typeof f.memoizedProps === "object" && collectViews(f.memoizedProps, 3)) changed = true;
      }
    }
    return changed;
  }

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

  function findAnchor(bar) {
    let before =
      bar.querySelector('[data-testid="bookmark"],[data-testid="removeBookmark"]') ??
      bar.querySelector('button[aria-label*="Share" i],button[aria-label*="分享"],button[aria-label*="共有"],button[aria-label*="공유"]');
    while (before && before.parentElement !== bar) before = before.parentElement;
    return before;
  }

  function tweet(art) {
    const bar = art.querySelector('[data-testid="reply"]')?.closest('[role="group"]');
    if (!bar) return;
    const existing = bar.querySelector(":scope > .xv-views");
    const native = bar.querySelector('a[href*="/analytics"]');
    const hasNative = Boolean(native && native.offsetWidth > 0 && native.offsetHeight > 0);
    const id = readTweetId(art);
    if (!id || hasNative) return existing?.remove();

    let count = views.get(id);
    if (count == null) {
      count = viewsFromLabel(bar);
      if (count != null) rememberView(id, count);
    }
    if (count == null && !probed.has(id)) {
      probed.add(id);
      probeArticle(art, bar);
      count = views.get(id);
    }
    if (count == null) return existing?.remove();

    const before = findAnchor(bar);
    if (existing) {
      paintViews(existing, count);
      fit(existing, before);
      if (before && existing.nextElementSibling !== before) bar.insertBefore(existing, before);
      return;
    }
    bar.insertBefore(fit(viewsWidget(count), before), before ?? null);
  }

  function scan() {
    document.querySelectorAll('article[data-testid="tweet"]').forEach(tweet);
  }

  function later() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      scan();
    });
  }

  function boot() {
    if (booted) return;
    if (!document.body) return setTimeout(boot, 50);
    booted = true;
    if (!document.getElementById("xv-style")) {
      const style = document.createElement("style");
      style.id = "xv-style";
      style.textContent = CSS;
      (document.head || document.documentElement).append(style);
    }
    new MutationObserver(later).observe(document.body, { childList: true, subtree: true });
    scan();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
  else boot();
})();
