/* =========================================================
   TEST BOOT: loading screen, saved copy (offline), updates, in-app browser card.
   Usage (site served on :8080):  S=<folder with card.y4m> node tools/test-boot.js "Pixel 7" pixel
   A. loading: slow network → the steps are on the screen at once, "Memuatkan NN % / Loading" in the Start button goes up, then "Mula / Start"
   B. saved copy: first visit (?sw) saves the app once Explore has opened; second visit with the network OFF still starts the camera
   C. update: a new version.json + a changed file → the phone throws away its copy, reloads once,
      and shows the new text (not the old saved one)
   D. in-app browsers: Instagram / Facebook / WhatsApp user agents → "Open in Chrome or Safari" card
      (Chrome button only on Android, Copy link works, "Try here anyway" starts the app);
      normal Chrome / Safari never see it; camera blocked → camera help → link to the card
   ========================================================= */
const { chromium, devices } = require("playwright");
const fs = require("fs");
const S = process.env.S || "/tmp";
const DEV = process.argv[2] || "Pixel 7", PRE = `${S}/${process.argv[3] || "pixel"}`;
const URL = "http://localhost:8080/";
const ARGS = ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--use-fake-ui-for-media-stream",
  "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${S}/card.y4m`];
let fail = 0;
const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fail++; };
const isAndroid = !/iPhone|iPad/.test(DEV);
const UA = {
  instagram: isAndroid
    ? "Mozilla/5.0 (Linux; Android 14; Pixel 7 Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.6099.230 Mobile Safari/537.36 Instagram 312.0.0.32.112 Android"
    : "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 312.0.0.24.111 (iPhone15,2; iOS 17_2; en_US)",
  facebook: isAndroid
    ? "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/447.0.0.32.109;]"
    : "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/447.0.0.40.107;FBBV/123;FBDV/iPhone15,2;FBMD/iPhone;FBSN/iOS;FBSV/17.2]",
  whatsapp: isAndroid
    ? "Mozilla/5.0 (Linux; Android 14; Pixel 7; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 WhatsApp/2.23.25.83"
    : "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.23.25.83",
};

async function browser() { return chromium.launch({ args: ARGS }); }
// E2: the app waits for the Start tap first: press it whenever it shows, then wait for the camera
const waitCamera = (p, t = 240000) => p.waitForFunction(() => {
  const s = document.getElementById("btn-start");
  if (s && s.offsetParent !== null && !s.disabled && !s.dataset.tested) { s.dataset.tested = "1"; s.click(); }
  return window.FE_INTRO && window.FE_INTRO.ready;
}, null, { timeout: t, polling: 250 });

(async () => {
  const version = JSON.parse(fs.readFileSync(__dirname + "/../version.json", "utf8"));

  /* ---------- A. loading screen with progress (slow network) ---------- */
  {
    const b = await browser();
    const ctx = await b.newContext({ ...devices[DEV], permissions: ["camera"] });
    const p = await ctx.newPage();
    const cdp = await ctx.newCDPSession(p);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 4 * 1024 * 1024 / 8, uploadThroughput: 1024 * 1024 / 8 });
    await p.goto(URL, { waitUntil: "commit" }); await p.waitForFunction(() => window.FE_BOOT, null, { polling: 50 });
    const seen = [];
    for (let i = 0; i < 60; i++) {
      const s = await p.evaluate(() => ({ phase: window.FE_BOOT && window.FE_BOOT.phase, loaded: window.FE_BOOT && window.FE_BOOT.loaded,
        total: window.FE_BOOT && window.FE_BOOT.total, text: document.getElementById("btn-start").textContent, off: document.getElementById("btn-start").disabled,
        panel: !document.getElementById("start-panel").hidden }));
      seen.push(s);
      if (i === 4) await p.screenshot({ path: PRE + "-boot-loading.png" });
      if (s.phase === "app") break;
      await p.waitForTimeout(250);
    }
    const loading = seen.filter((s) => s.phase === "loading" && s.total > 0);
    const pcts = loading.map((s) => +(s.text.match(/(\d+) %/) || [0, -1])[1]).filter((x) => x >= 0);
    ok(loading.length >= 3 && seen.every((s) => s.panel) && loading.every((s) => s.off), `the steps show while the AR code downloads, the button waits (${loading.length} samples)`);
    ok(pcts.length >= 3 && pcts[pcts.length - 1] > pcts[0], `progress goes up: ${pcts.slice(0, 8).join(" → ")}${pcts.length > 8 ? " …" : ""} %`);
    ok(Math.abs(loading[0].total - version.boot.reduce((a, f) => a + f.size, 0)) < 40000, `the % counts the right files (${Math.round(loading[0].total / 1024)} KB)`);
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    await waitCamera(p);
    ok(true, "the camera starts after loading");
    await b.close();
  }

  /* ---------- B + C. saved copy (offline), then an update ---------- */
  {
    const b = await browser();
    const ctx = await b.newContext({ ...devices[DEV], permissions: ["camera"] });
    let p = await ctx.newPage();
    const errs = []; p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(URL + "?sw&autostart");
    await waitCamera(p);
    ok(await p.evaluate(() => window.FE_BOOT.precache === null), "nothing is saved on the phone while scanning");
    await p.waitForSelector("#btn-explore", { state: "visible", timeout: 60000 }); await p.click("#btn-explore");
    await p.waitForFunction(() => navigator.serviceWorker.controller !== null || window.FE_BOOT.precache, null, { timeout: 30000 });
    await p.waitForFunction(() => window.FE_BOOT.precache && window.FE_BOOT.precache.done === window.FE_BOOT.precache.total, null, { timeout: 120000 });
    const pc = await p.evaluate(() => window.FE_BOOT.precache);
    ok(pc.failed === 0 && pc.total === version.files.length - 1, `first visit saves the app after Explore opens: ${pc.done}/${pc.total} files (one of the two scan files), ${pc.failed} failed`);
    ok(await p.evaluate(() => !!navigator.serviceWorker.controller), "service worker controls the page");
    // B. network off → reload → still starts
    await ctx.setOffline(true);
    await p.reload();
    await waitCamera(p, 120000);
    const off = await p.evaluate(() => ({ v: window.FE_BOOT.version, net: window.FE_BOOT.netVersion, help: !document.getElementById("camera-help").hidden }));
    ok(off.net === null && off.v === version.version && !off.help, `second visit with NO network: app + camera start from the saved copy (version ${off.v})`);
    await p.screenshot({ path: PRE + "-boot-offline.png" });
    await ctx.setOffline(false);
    // C. a new version: version.json says "new", and content.js changed on the server
    await p.evaluate(async () => { const c = await caches.open("fe-app"); await c.put("/marker-old", new Response("old")); });
    await ctx.route(/version\.json/, (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify({ ...version, version: "test-new-version" }) }));
    await ctx.route(/\/js\/content\.js$/, async (r) => {
      const res = await r.fetch(); const body = (await res.text()).replace('appName: "Facade Explorer"', 'appName: "Facade Explorer NEW"');
      r.fulfill({ response: res, body });
    });
    const navs = []; p.on("framenavigated", (f) => { if (f === p.mainFrame()) navs.push(f.url()); });
    await p.reload();
    await waitCamera(p, 120000);
    const up = await p.evaluate(async () => ({ updated: window.FE_BOOT.updated, v: window.FE_BOOT.version,
      chip: document.querySelector("[data-text=appName]").textContent, marker: !!(await (await caches.open("fe-app")).match("/marker-old")),
      saved: JSON.parse(localStorage.getItem("fe-version")).version }));
    ok(up.updated && up.v === "test-new-version" && up.saved === "test-new-version", `new version found → reloaded once (${navs.length} page loads) and runs version ${up.v}`);
    ok(!up.marker, "the old saved copy was thrown away");
    ok(up.chip === "Facade Explorer NEW", `the changed file is used (title chip: "${up.chip}")`);
    // and the next visit does not reload again
    navs.length = 0; await p.reload(); await waitCamera(p, 120000);
    ok(navs.length === 1, `next visit: no extra reload (${navs.length} page load)`);
    ok(errs.length === 0, "no page errors " + errs.join(" | "));
    await b.close();
  }

  /* ---------- D. in-app browsers ---------- */
  for (const [name, ua] of Object.entries(UA)) {
    const b = await browser();
    const ctx = await b.newContext({ ...devices[DEV], userAgent: ua, permissions: ["camera", "clipboard-read", "clipboard-write"] });
    const p = await ctx.newPage();
    await p.goto(URL);
    await p.waitForSelector("#inapp-card:not([hidden])", { timeout: 20000 }).catch(() => {});
    const st = await p.evaluate(() => ({ card: !document.getElementById("inapp-card").hidden, chrome: !document.getElementById("btn-inapp-chrome").hidden,
      inApp: window.FE_BOOT.inApp, phase: window.FE_BOOT.phase, title: document.querySelector("#inapp-card h2").textContent }));
    ok(st.card && st.phase === "start", `${name}: "${st.title}" card shown before the camera (detected: ${st.inApp})`);
    ok(st.chrome === isAndroid, `${name}: "Open in Chrome" button ${isAndroid ? "shown (Android)" : "hidden (iPhone)"}`);
    if (name === "instagram") {
      await p.screenshot({ path: PRE + "-boot-inapp.png" });
      await p.click("#btn-inapp-copy");
      await p.waitForTimeout(300);
      const clip = await p.evaluate(() => navigator.clipboard.readText().catch(() => ""));
      ok(clip.startsWith(URL) && await p.isVisible("#inapp-copied"), `Copy link copies the address ("${clip}")`);
      await p.click("#btn-inapp-continue");
      await waitCamera(p);
      ok(await p.evaluate(() => document.getElementById("inapp-card").hidden), "\"Try here anyway\" starts the app");
    }
    await b.close();
  }
  {
    // normal browsers never see the card; camera blocked → help → link to the card
    const b = await browser();
    const ctx = await b.newContext({ ...devices[DEV], permissions: [] });
    const p = await ctx.newPage();
    await p.goto(URL);
    await p.waitForFunction(() => window.FE_BOOT && window.FE_BOOT.phase === "app", null, { timeout: 120000 });
    ok(await p.evaluate(() => window.FE_BOOT.inApp === null && document.getElementById("inapp-card").hidden), `normal ${isAndroid ? "Chrome" : "Safari"}: no in-app card`);
    await b.close();
    const b2 = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--deny-permission-prompts"] });
    const ctx2 = await b2.newContext({ ...devices[DEV] });
    const p2 = await ctx2.newPage();
    await p2.goto(URL + "?autostart");
    await p2.waitForSelector("#camera-help:not([hidden])", { timeout: 120000 });
    await p2.click("#btn-camera-inapp");
    ok(await p2.isVisible("#inapp-card") && await p2.isVisible("#btn-inapp-continue"), "camera blocked → camera help → \"Open in Chrome or Safari\" card");
    await b2.close();
  }
  console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
