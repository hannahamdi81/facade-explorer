/* =========================================================
   BOOT: runs first, before the AR code.
   0. The steps (start panel) are already on the screen: everything here happens behind them.
   1. Inside WhatsApp / Instagram / Facebook / TikTok … ? → "Open in Chrome / Safari" card.
   2. AT THE SAME TIME: the download (% in the Start button) and the version check (version.json
      from the network, 2.5 s timeout). New version → stop, delete the saved copy + reload once ("Updating…").
      The Start button only works after both, so nobody is interrupted later.
   3. Then the app starts (main.js / ?models / ?style).
   4. saveOnPhone(): saves the app on the phone (service worker sw.js + the file list in version.json) so the
      second visit and a weak signal still work. main.js calls it when Explore has opened, NEVER during the scan.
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

  /* which page is this? The normal page shows the steps; the test / preview pages show a plain "Loading" */
  const PREVIEW = ["models", "style", "popup"].some((k) => q.has(k));
  const PANEL = !PREVIEW && !q.has("skip") && !q.has("autostart");
  const showWaiting = () => { show("start-panel", PANEL); show("loading", !PANEL); };

  /* ?debug: count the WebGL contexts and workers that are alive (main.js shows them) */
  if (q.has("debug")) {
    const gls = [], n = (window.FE_COUNT = { workers: 0, contexts: () => gls.filter((g) => !g.isContextLost()).length, contextsMade: () => gls.length });
    [window.HTMLCanvasElement, window.OffscreenCanvas].filter(Boolean).forEach((C) => {
      const get = C.prototype.getContext;
      C.prototype.getContext = function (type, ...a) { const g = get.call(this, type, ...a); if (g && /webgl/.test(type) && !gls.includes(g)) gls.push(g); return g; };
    });
    const W = window.Worker;
    window.Worker = class extends W {
      constructor(...a) { super(...a); n.workers++; this.alive = true; }
      terminate() { if (this.alive) { this.alive = false; n.workers--; } super.terminate(); }
    };
  }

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
    show("loading", false); show("start-panel", false);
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
    $("btn-inapp-continue").onclick = () => { show("inapp-card", false); onContinue && onContinue(); };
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
  /* What the scan needs, with sizes for the % (tools/test-version.js checks this list).
     The scan file is kept in memory (B.card), so it is never downloaded twice. */
  const THREE_JS = ["vendor/three/build/three.module.min.js", 670681];
  const FILES = [THREE_JS, ["vendor/mindar/controller-mGt1s8dJ.js", 2199370], [CARD.file, 300000]];
  const SMALL = [...(CARD.faint ? [CARD.faint] : []), ...INTRO.motifs, INTRO.titleShapes, SOUNDS.burst, SOUNDS.sparkle, SOUNDS.title];
  B.files = FILES; B.small = SMALL;

  let shown = "";
  function setLoading(key, frac, vars) {
    const p = $("loading-text"), bar = $("loading-bar"), b = $("btn-start");
    const now = key + JSON.stringify(vars || 0), same = now === shown; shown = now;      // write the words only when they change
    if (PANEL) { if (!same) setText(b, key, vars); b.style.setProperty("--p", Math.round((frac || 0) * 100) + "%"); return; }
    if (p && !same) setText(p, key, vars);
    if (bar) { bar.hidden = frac == null; if (frac != null) $("loading-fill").style.width = Math.round(frac * 100) + "%"; }
  }
  async function read(res, onBytes) {                       // the whole file, telling how much has arrived
    const reader = res.body.getReader(), parts = []; let n = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value); n += value.length; onBytes(n);
    }
    const out = new Uint8Array(n); let at = 0;
    for (const x of parts) { out.set(x, at); at += x.length; }
    return out;
  }
  async function download(files, small, signal) {
    const sizes = files.map((f) => f[1]), got = files.map(() => 0);
    B.total = sizes.reduce((a, b) => a + b, 0);
    const tick = () => {
      if (signal.aborted) return;
      B.loaded = got.reduce((a, b) => a + b, 0);
      const f = Math.min(1, B.loaded / B.total);
      setLoading("startLoading", f, { n: Math.round(f * 100) });
    };
    tick();
    const opts = { cache: "no-cache", signal };
    // a file that fails here is loaded again by the app itself; it then shows its own error
    await Promise.all([
      ...files.map(async ([path, size], i) => {
        try {
          const r = await fetch(path, opts);
          if (r.ok && r.body) { const data = await read(r, (n) => { got[i] = Math.min(size, n); tick(); }); if (path === CARD.file) B.card = data; }
        } catch (e) { /* see above */ }
        got[i] = size; tick();
      }),
      ...small.map((path) => fetch(path, opts).then((r) => r.arrayBuffer()).catch(() => {})),
    ]);
  }

  /* ---------- 4. save the app on the phone ---------- */
  async function precache(files) {
    const other = CARD.file === CARD.zipped ? CARD.target : CARD.zipped;         // the other copy of the scan file: not needed on this phone
    files = files.filter((f) => f.path !== other);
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

  let info = null, saving = null;
  B.saveOnPhone = () => {
    if (SW_ON && info && info.files && !saving) saving = precache(info.files).catch(() => {});
    return saving;
  };

  function startApp() {
    B.phase = "app";
    if (q.has("models")) return import("./model-preview.js").then((m) => m.startPreview());
    if (q.has("style")) return import("./style-preview.js").then((m) => m.startPreview());
    if (q.has("popup")) return import("./popup-preview.js").then((m) => m.startPreview());
    return import("./main.js");
  }

  async function run() {
    showWaiting();
    const stop = new AbortController();
    B.phase = "loading";
    const preview = q.has("style") ? [] : [THREE_JS];
    const loading = download(PREVIEW ? preview : FILES, PREVIEW ? [] : SMALL, stop.signal);
    if (SW_ON) {
      const { net, saved } = await getVersion();
      if (net && saved && net.version !== saved.version && sessionStorage.getItem("fe-updated") !== net.version) {
        B.phase = "updating"; stop.abort();
        setLoading("updating", PANEL ? 0 : null);
        sessionStorage.setItem("fe-updated", net.version);
        localStorage.setItem("fe-version", JSON.stringify(net));
        await clearCache();
        location.reload();
        return;
      }
      if (net) localStorage.setItem("fe-version", JSON.stringify(net));
      B.updated = sessionStorage.getItem("fe-updated") === (net && net.version);
      navigator.serviceWorker.register("sw.js").catch((e) => console.warn("service worker", e));
      info = net || saved; B.version = info && info.version;
      // the app's own small files: fetch them side by side now, instead of one after the other when the app starts
      const own = PREVIEW ? [] : ((info && info.files) || []).filter((f) => /^js\/(?!.*preview)|BufferGeometryUtils/.test(f.path));
      await Promise.all(own.map((f) => fetch(f.path, { cache: "no-cache" }).then((r) => r.arrayBuffer()).catch(() => {})));
    }
    await loading;
    if (!PANEL) setLoading(q.has("autostart") ? "startingCamera" : "gettingReady", null);
    await startApp();
  }

  function go() { run().catch((e) => { console.error("boot", e); startApp(); }); }
  if (!B.inApp) showWaiting();
  if (B.inApp && !q.has("models") && !q.has("style")) window.showInAppCard(go);
  else go();
})();
