/* =========================================================
   BOOT: runs first, before the AR code.
   1. Inside WhatsApp / Instagram / Facebook / TikTok … ? → "Open in Chrome / Safari" card.
   2. Version check (version.json from the network, 2.5 s timeout): new version →
      delete the saved copy + reload once ("Updating…").
   3. Loading screen: downloads the big AR files with a progress bar
      ("Loading AR… 42 %"), then starts the app (main.js / ?models / ?style).
   4. Saves the app on the phone (service worker sw.js + the file list in version.json)
      so the second visit and a weak signal still work.
   The service worker is OFF on localhost (so editing + testing always uses fresh files)
   unless the address has ?sw. ?nosw turns it off anywhere.
   Test info: window.FE_BOOT.
   ========================================================= */
(function () {
  const q = new URLSearchParams(location.search);
  const CACHE = "fe-app";
  const LIVE = "https://hannahamdi81.github.io/facade-explorer/";
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const SW_ON = "serviceWorker" in navigator && "caches" in window && !q.has("nosw") && (!local || q.has("sw"));
  const B = (window.FE_BOOT = { phase: "start", loaded: 0, total: 0, version: null, netVersion: null, inApp: null, sw: SW_ON, precache: null, updated: false });
  const $ = (id) => document.getElementById(id);
  const show = (id, on = true) => { const el = $(id); if (el) el.hidden = !on; };

  /* ---------- 1. in-app browsers ---------- */
  function inAppName(ua) {
    const list = [[/Instagram/i, "Instagram"], [/FBAN|FBAV|FB_IAB|FBIOS|FB4A/i, "Facebook"], [/Messenger/i, "Messenger"],
      [/WhatsApp/i, "WhatsApp"], [/\bLine\//i, "LINE"], [/musical_ly|Bytedance|TikTok|trill/i, "TikTok"],
      [/Snapchat/i, "Snapchat"], [/Twitter/i, "X"], [/MicroMessenger/i, "WeChat"], [/Telegram/i, "Telegram"]];
    for (const [re, n] of list) if (re.test(ua)) return n;
    if (/Android/.test(ua) && /; wv\)/.test(ua)) return "app";                         // Android WebView
    if (/iPhone|iPad|iPod/.test(ua) && /AppleWebKit/.test(ua) && !/Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)) return "app";   // iOS WebView
    return null;
  }
  const isAndroid = /Android/i.test(navigator.userAgent);
  B.inApp = q.has("inapp") ? "test" : inAppName(navigator.userAgent);

  /* the card (also opened by main.js when the camera fails inside an app) */
  window.showInAppCard = function (onContinue) {
    const card = $("inapp-card");
    if (!card) return;
    show("loading", false);
    show("btn-inapp-chrome", isAndroid);
    const url = location.href.split("#")[0];
    $("btn-inapp-chrome").onclick = () => {
      const u = new URL(url);
      location.href = `intent://${u.host}${u.pathname}${u.search}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(url)};end`;
    };
    $("btn-inapp-copy").onclick = async () => {
      let ok = false;
      try { await navigator.clipboard.writeText(url); ok = true; } catch (e) {
        const t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select();
        try { ok = document.execCommand("copy"); } catch (e2) {}
        t.remove();
      }
      $("inapp-link").textContent = url;
      $("inapp-copied").hidden = !ok;
      B.copied = ok;
    };
    $("btn-inapp-continue").hidden = !onContinue;
    $("btn-inapp-continue").onclick = () => { show("inapp-card", false); show("loading"); onContinue && onContinue(); };
    $("inapp-link").textContent = url.length > 60 ? LIVE : url;
    show("inapp-card");
    B.inAppShown = true;
  };

  /* ---------- 2. version check ---------- */
  async function getVersion() {
    let net = null;
    try {
      const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 2500);
      const r = await fetch("version.json?t=" + Date.now(), { cache: "no-store", signal: ctl.signal });
      clearTimeout(t);
      if (r.ok) net = await r.json();
    } catch (e) { /* offline or slow: use the saved copy */ }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem("fe-version") || "null"); } catch (e) {}
    B.netVersion = net && net.version;
    return { net, saved };
  }
  async function clearCache() {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith("fe-")).map((k) => caches.delete(k)));
  }

  /* ---------- 3. loading with progress ---------- */
  function setLoading(text, frac) {
    const p = $("loading-text"), bar = $("loading-bar");
    if (p) p.textContent = text;
    if (bar) { bar.hidden = frac == null; if (frac != null) $("loading-fill").style.width = Math.round(frac * 100) + "%"; }
  }
  async function download(files) {
    const sizes = files.map((f) => f.size || 300000);
    B.total = sizes.reduce((a, b) => a + b, 0);
    const got = files.map(() => 0);
    const tick = () => {
      B.loaded = got.reduce((a, b) => a + b, 0);
      const f = Math.min(1, B.loaded / B.total);
      setLoading(`${T("loadingAR")} ${Math.round(f * 100)} %`, f);
    };
    tick();
    await Promise.all(files.map(async (f, i) => {
      try {
        const r = await fetch(f.path, { cache: "no-cache" });
        if (!r.ok || !r.body) { got[i] = sizes[i]; tick(); return; }
        const reader = r.body.getReader();
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          got[i] = Math.min(sizes[i], got[i] + value.length); tick();
        }
        got[i] = sizes[i]; tick();
      } catch (e) { got[i] = sizes[i]; tick(); }   // the app loads it again itself; it then shows its own error
    }));
  }

  /* ---------- 4. save the app on the phone ---------- */
  async function precache(files) {
    const cache = await caches.open(CACHE);
    B.precache = { done: 0, total: files.length, failed: 0 };
    let i = 0;
    const worker = async () => {
      while (i < files.length) {
        const f = files[i++];
        try {
          if (!(await cache.match(new URL(f.path, location.href).href))) {
            const r = await fetch(f.path, { cache: "no-cache" });
            if (r.ok && r.status === 200) await cache.put(new URL(f.path, location.href).href, r);
            else B.precache.failed++;
          }
        } catch (e) { B.precache.failed++; }
        B.precache.done++;
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }

  function startApp() {
    B.phase = "app";
    if (q.has("models")) return import("./model-preview.js").then((m) => m.startPreview());
    if (q.has("style")) return import("./style-preview.js").then((m) => m.startPreview());
    if (q.has("popup")) return import("./popup-preview.js").then((m) => m.startPreview());
    return import("./main.js");
  }

  async function run() {
    let v = { net: null, saved: null };
    if (SW_ON) {
      v = await getVersion();
      const { net, saved } = v;
      if (net && saved && net.version !== saved.version && sessionStorage.getItem("fe-updated") !== net.version) {
        B.phase = "updating";
        setLoading(T("updating"), null);
        sessionStorage.setItem("fe-updated", net.version);
        localStorage.setItem("fe-version", JSON.stringify(net));
        await clearCache();
        location.reload();
        return;
      }
      if (net) localStorage.setItem("fe-version", JSON.stringify(net));
      B.updated = sessionStorage.getItem("fe-updated") === (net && net.version);
      navigator.serviceWorker.register("sw.js").catch((e) => console.warn("service worker", e));
    } else if (q.has("progress")) {
      try { v.net = await (await fetch("version.json", { cache: "no-store" })).json(); } catch (e) {}   // tests: progress without the cache
    }
    const info = v.net || v.saved;
    B.version = info && info.version;
    if (!q.has("style")) {
      B.phase = "loading";
      const boot = (info && info.boot) || [];
      const card = typeof CARD !== "undefined" ? CARD.target : null;
      const files = boot.filter((f) => !/\.mind$/.test(f.path) || (f.path === card && !q.has("models")) );
      if (files.length) await download(files);
      setLoading(T("startingCamera"), null);
    }
    await startApp();
    if (SW_ON && info && info.files) setTimeout(() => precache(info.files).catch(() => {}), 3000);
  }

  function go() { run().catch((e) => { console.error("boot", e); startApp(); }); }
  if (B.inApp && !q.has("models") && !q.has("style")) window.showInAppCard(go);
  else go();
})();
