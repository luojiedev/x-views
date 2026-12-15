// In x.com's page world (MAIN):
// Capture tweet view counts from X's own API responses (with React Fiber fallback)
// so content.js can render them in the action bar without making any extra requests.
(() => {
  const wantApi = (u) => /\/i\/api\/(?:graphql|2)\//.test(u);
  const MAX_VIEWS = 5000;
  const views = new Map(); // tweetId -> number

  const postViews = (map) => Object.keys(map).length && postMessage({ type: "xv:views", views: map }, location.origin);

  const rememberView = (id, n) => {
    if (views.size >= MAX_VIEWS && !views.has(id)) views.delete(views.keys().next().value);
    views.set(id, n);
  };

  function collectViews(root, out, maxDepth = 30) {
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
          out[k] = n;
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
          if (v && typeof v === "object" && !(v instanceof Node) && v !== window) stack.push([v, d + 1]);
        }
      }
    }
  }

  function probeDom() {
    const out = {};
    const arts = document.querySelectorAll('article[data-testid="tweet"], article[role="article"]');
    for (let i = 0; i < arts.length; i++) {
      const nodes = [arts[i], arts[i].querySelector('[role="group"]')];
      for (const el of nodes) {
        if (!el) continue;
        const fk = Object.keys(el).find((k) => k.startsWith("__reactFiber$") || k.startsWith("__reactInternalInstance$"));
        let f = fk ? el[fk] : null;
        for (let step = 0; f && step < 25; step++, f = f.return) {
          if (f.memoizedProps && typeof f.memoizedProps === "object") collectViews(f.memoizedProps, out, 3);
        }
      }
    }
    postViews(out);
  }

  const handleBody = (body) => {
    try {
      const data = typeof body === "string" ? JSON.parse(body) : body;
      if (!data || typeof data !== "object") return;
      const out = {};
      collectViews(data, out, 30);
      postViews(out);
    } catch {}
  };

  addEventListener("message", (e) => {
    if (e.source !== window) return;
    if (e.data?.type === "xv:views:ask") postViews(Object.fromEntries(views));
    else if (e.data?.type === "xv:views:probe") probeDom();
  });

  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) {
    const url = String(u);
    if (wantApi(url)) {
      this.addEventListener("load", () => {
        if (this.status !== 200) return;
        try {
          const body = this.responseType === "json" ? this.response : (!this.responseType || this.responseType === "text") ? this.responseText : null;
          if (body) handleBody(body);
        } catch {}
      });
    }
    return open.apply(this, arguments);
  };

  const f = window.fetch;
  window.fetch = function (i) {
    const p = f.apply(this, arguments);
    const url = String(i?.url ?? i);
    if (wantApi(url)) p.then((r) => r.ok && r.clone().text().then(handleBody)).catch(() => {});
    return p;
  };
})();
