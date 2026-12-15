// ==UserScript==
// @name              X Views (X 浏览量)
// @name:zh-CN        X 浏览量
// @name:zh-TW        X 瀏覽量
// @namespace         https://github.com/luojiedev/x-views
// @version           1.1.0
// @description       Show post view counts directly in the X timeline action bar (works on iOS Safari & desktop).
// @description:zh-CN 在 X 帖子操作栏中直接显示推文浏览量，无需点进详情页（支持 iPhone Safari 与桌面浏览器）。
// @description:zh-TW 在 X 貼文操作列中直接顯示推文瀏覽量，無需點進詳情頁（支援 iPhone Safari 與桌面瀏覽器）。
// @author            luojiedev
// @match             https://x.com/*
// @match             https://twitter.com/*
// @match             https://mobile.x.com/*
// @match             https://mobile.twitter.com/*
// @run-at            document-idle
// @inject-into       content
// @grant             GM.xmlHttpRequest
// @grant             GM_xmlhttpRequest
// @connect           api.fxtwitter.com
// @license           MIT
// @homepageURL       https://github.com/luojiedev/x-views
// @downloadURL       https://raw.githubusercontent.com/luojiedev/x-views/main/x-views.user.js
// @updateURL         https://raw.githubusercontent.com/luojiedev/x-views/main/x-views.user.js
// ==/UserScript==

(() => {
  if (window.__xvUserLoaded) return;
  window.__xvUserLoaded = true;

  const ZH = /^zh/i.test(navigator.language || "");
  const T = (zh, en) => (ZH ? zh : en);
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

  const CACHE_KEY = "xv_views_cache_v1";
  const CACHE_TTL = 10 * 60 * 1000;
  const MAX_CACHE = 1000;
  const MAX_CONCURRENCY = 3;

  const views = new Map(); // tweetId -> { v: number | null, t: number }
  const pending = []; // tweetId queue
  const queuedIds = new Set();
  let activeRequests = 0;
  let queuedScan = false;

  const gmRequest =
    typeof GM !== "undefined" && typeof GM.xmlHttpRequest === "function"
      ? (opts) => GM.xmlHttpRequest(opts)
      : typeof GM_xmlhttpRequest === "function"
        ? (opts) => GM_xmlhttpRequest(opts)
        : null;

  function loadCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      const now = Date.now();
      for (const [id, entry] of Object.entries(obj)) {
        if (entry && typeof entry.t === "number" && now - entry.t < CACHE_TTL && (typeof entry.v === "number" || entry.v === null)) {
          views.set(id, entry);
        }
      }
    } catch {}
  }

  let saveTimer = null;
  function saveCache() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
      saveTimer = null;
      try {
        while (views.size > MAX_CACHE) views.delete(views.keys().next().value);
        sessionStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(views)));
      } catch {}
    }, 1000);
  }

  function setCachedView(id, v) {
    views.set(id, { v, t: Date.now() });
    saveCache();
  }

  function getCachedView(id) {
    const entry = views.get(id);
    if (!entry) return undefined;
    if (Date.now() - entry.t >= CACHE_TTL) {
      views.delete(id);
      return undefined;
    }
    return entry.v;
  }

  function pumpQueue() {
    if (!gmRequest) return;
    while (activeRequests < MAX_CONCURRENCY && pending.length > 0) {
      const id = pending.shift();
      if (getCachedView(id) !== undefined) {
        queuedIds.delete(id);
        continue;
      }
      activeRequests++;
      gmRequest({
        method: "GET",
        url: `https://api.fxtwitter.com/status/${id}`,
        headers: { Accept: "application/json" },
        anonymous: true,
        timeout: 10000,
        onload(res) {
          activeRequests--;
          queuedIds.delete(id);
          let count = null;
          try {
            if (res.status === 200) {
              const data = JSON.parse(res.responseText);
              const raw = data?.tweet?.views;
              if (typeof raw === "number" && Number.isFinite(raw)) count = raw;
              else if (typeof raw === "string" && /^\d+$/.test(raw)) count = Number(raw);
            }
          } catch {}
          setCachedView(id, count);
          if (count != null) later();
          pumpQueue();
        },
        onerror() {
          activeRequests--;
          queuedIds.delete(id);
          setCachedView(id, null);
          pumpQueue();
        },
        ontimeout() {
          activeRequests--;
          queuedIds.delete(id);
          setCachedView(id, null);
          pumpQueue();
        },
      });
    }
  }

  function requestView(id) {
    if (!id || !gmRequest || getCachedView(id) !== undefined || queuedIds.has(id)) return;
    queuedIds.add(id);
    pending.push(id);
    pumpQueue();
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

  const observed = new WeakSet();
  const io =
    typeof IntersectionObserver === "function"
      ? new IntersectionObserver(
          (entries) => {
            for (const entry of entries) {
              if (!entry.isIntersecting) continue;
              const id = readTweetId(entry.target);
              if (id) requestView(id);
            }
          },
          { rootMargin: "200px 0px" }
        )
      : null;

  function tweet(art) {
    const bar = art.querySelector('[data-testid="reply"]')?.closest('[role="group"]');
    if (!bar) return;
    const existing = bar.querySelector(":scope > .xv-views");
    const native = bar.querySelector('a[href*="/analytics"]');
    const hasNative = Boolean(native && native.offsetWidth > 0 && native.offsetHeight > 0);
    const id = readTweetId(art);
    if (!id || hasNative) return existing?.remove();

    let count = getCachedView(id);
    if (count === undefined) {
      const fromLabel = viewsFromLabel(bar);
      if (fromLabel != null) {
        setCachedView(id, fromLabel);
        count = fromLabel;
      } else if (io) {
        if (!observed.has(art)) {
          observed.add(art);
          io.observe(art);
        }
        // Also fetch immediately if already within viewport
        const rect = art.getBoundingClientRect?.();
        if (rect && rect.bottom >= -200 && rect.top <= (window.innerHeight || 900) + 200) requestView(id);
      } else {
        requestView(id);
      }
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
    if (queuedScan) return;
    queuedScan = true;
    requestAnimationFrame(() => {
      queuedScan = false;
      scan();
    });
  }

  function boot() {
    if (!document.body) return setTimeout(boot, 50);
    loadCache();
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
