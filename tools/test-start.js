/* =========================================================
   TEST START (round 4, part 1): fast start, one camera, no memory leak.
   Usage:  S=<folder with card.y4m> node tools/test-start.js "Pixel 7" [A,B,C,D,E]     (no letters = everything)
   It has its own small web server that zips files the way GitHub Pages does (js, css, html, json, svg; not .mind / .gz).
   A. downloads: steps on the screen at once · at most 1.4 MB before the Start button works · 0 KB while scanning ·
      the phone's saved copy starts only after Explore has opened, without the old test card
   B. memory: Explore has 1 WebGL context and 0 workers, also after 3 Restarts · camera opened once per visit
   C. scanner off after the box is open: card gone = no message, no fade · the box turns with the motion sensors
      (within its limits) and comes back to rest · refused sensors = it stays still
   D. questions: motion sensors asked first, then the camera, each once
   E. coming back: page hidden → no drawing; camera track ended → opened again; graphics lost → "Tap to continue" → reload
   ========================================================= */
const { chromium, devices } = require("playwright");
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const S = process.env.S || "/tmp", DEV = process.argv[2] || "Pixel 7", parts = (process.argv[3] || "A,B,C,D,E").split(",");
const ROOT = path.join(__dirname, "..");
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png",
  ".svg": "image/svg+xml", ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".gz": "application/gzip" };
const sent = [];                                             // { path, bytes, t }
const server = http.createServer((q, r) => {
  let p = decodeURIComponent(new URL(q.url, "http://x").pathname); if (p.endsWith("/")) p += "index.html";
  const f = path.join(ROOT, path.normalize(p)), ext = path.extname(f);
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const raw = fs.readFileSync(f), tag = `"${raw.length}-${fs.statSync(f).mtimeMs}"`, head = { "Content-Type": TYPES[ext] || "application/octet-stream", ETag: tag, "Cache-Control": "max-age=600" };
  if (q.headers["if-none-match"] === tag) { r.writeHead(304, head); return r.end(); }
  const zip = /\.(html|js|mjs|css|json|svg)$/.test(f), body = zip ? zlib.gzipSync(raw) : raw;
  if (zip) head["Content-Encoding"] = "gzip";
  sent.push({ path: p, bytes: body.length, t: Date.now() });
  r.writeHead(200, { ...head, "Content-Length": body.length }); r.end(body);
});
let fail = 0; const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fail++; };
const kb = (list) => Math.round(list.reduce((a, x) => a + x.bytes, 0) / 1000);

(async () => {
  await new Promise((go) => server.listen(0, go));
  const URL = `http://localhost:${server.address().port}/`;
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required",
    "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${S}/${process.env.VIDEO || "card"}.y4m`] });
  const { defaultBrowserType, ...D } = devices[DEV];
  const errs = [];
  const open = async (query, init) => {
    const ctx = await b.newContext({ ...D, deviceScaleFactor: 1, permissions: ["camera"] });
    if (init) await ctx.addInitScript(init);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(URL + query); return p;
  };
  const ready = (p) => p.waitForSelector("#btn-start:not([disabled])", { timeout: 60000 });
  const scannerOff = (p) => p.waitForFunction(() => window.FE_INTRO && window.FE_INTRO.scanner === "off", null, { timeout: 40000 });
  const explore = async (p) => { await p.waitForSelector("#btn-explore", { state: "visible", timeout: 40000 }); await p.click("#btn-explore");
    await p.waitForFunction(() => window.FE && window.FE.world && !document.getElementById("explore-bar").hidden, null, { timeout: 60000 }); };
  const counts = (p) => p.evaluate(() => ({ gl: FE_COUNT.contexts(), workers: FE_COUNT.workers, cam: FE_CAMERA.opened }));
  const orient = (p, a, be, g) => p.evaluate(([x, y, z]) => window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { alpha: x, beta: y, gamma: z })), [a, be, g]);

  if (parts.includes("A")) {
    const p = await open("?sw&debug");
    const st = await p.evaluate(() => ({ panel: !document.getElementById("start-panel").hidden, off: document.getElementById("btn-start").disabled, load: document.getElementById("loading").hidden }));
    ok(st.panel && st.load, `the steps are on the screen from the first moment (button ${st.off ? "still loading" : "already works"})`);
    await ready(p); const n1 = sent.length, before = kb(sent);
    ok(before <= 1400, `downloaded before the Start button works: ${before} KB (limit 1400)`);
    await p.waitForTimeout(2500); const n2 = sent.length;                         // the visitor reads the steps
    if (n2 > n1) console.log(`      while reading: ${kb(sent.slice(n1))} KB (${sent.slice(n1).map((x) => x.path).join(", ")})`);
    await p.click("#btn-start"); await scannerOff(p);
    const offAt = await p.evaluate(() => FE_INTRO.offAt), scan = sent.slice(n2).filter((x) => x.t < offAt); ok(scan.length === 0, `downloaded during the scan: ${kb(scan)} KB ${scan.map((x) => x.path).join(", ")}`);
    ok(await p.evaluate(() => window.FE_BOOT.precache === null), "\"save on phone\" has not started yet");
    await explore(p); await p.waitForFunction(() => window.FE_BOOT.precache && FE_BOOT.precache.done === FE_BOOT.precache.total, null, { timeout: 60000 });
    const saved = await p.evaluate(async () => (await (await caches.open("fe-app")).keys()).map((r) => new window.URL(r.url).pathname));
    const pc = await p.evaluate(() => FE_BOOT.precache);
    ok(pc.failed === 0 && !saved.some((x) => /assets\/targets|card-placeholder|\.mind$/.test(x)) && saved.some((x) => /\.mind\.gz$/.test(x)), `saved after Explore opened: ${pc.done} files, one scan file, no old test card`);
    await p.context().close();
  }
  if (parts.includes("B")) {
    const p = await open("?debug");
    for (let i = 0; i <= 3; i++) {
      await ready(p); await p.click("#btn-start"); await explore(p); await p.waitForTimeout(700);
      const c = await counts(p);
      ok(c.gl === 1 && c.workers === 0 && c.cam === 1, `${i ? `after Restart ${i}` : "first visit"}: ${c.gl} WebGL context, ${c.workers} workers, camera opened ${c.cam}×`);
      if (i < 3) { await p.evaluate(() => { window.OLD = 1; }); await p.click("#btn-restart"); await p.waitForFunction(() => !window.OLD && document.getElementById("btn-start"), null, { timeout: 30000 }); }
    }
    ok(await p.evaluate(() => /^0/.test(document.getElementById("progress-text").textContent)), "Restart = 0 / 5 again");
    await p.context().close();
  }
  if (parts.includes("C")) {
    const p = await open("?debug"); await ready(p); await p.click("#btn-start"); await scannerOff(p);
    const I = (k) => p.evaluate((k) => window.FE_INTRO[k], k);
    await p.evaluate(() => window.FE_INTRO_LOSE()); await p.waitForTimeout(2600);
    ok(await I("fade") === 1 && await p.evaluate(() => document.getElementById("intro-msg").dataset.key !== "lostHint"), "card gone after the scanner is off: no message, no fade");
    const c = await counts(p); ok(c.gl === 1 && c.workers === 0, `scanner off while the pop-up plays: ${c.gl} WebGL context, ${c.workers} workers`);
    const rest = [await I("yaw"), await I("pitch")]; await p.waitForTimeout(700);
    ok(Math.abs(await I("yaw") - rest[0]) < 0.3 && !(await I("sensors")), `no sensors: the box stays still at rest (${rest.join(" / ")}°)`);
    for (let i = 0; i < 3; i++) await orient(p, 0, 90, 0);
    await p.waitForTimeout(200);
    for (let a = 5; a <= 30; a += 5) { await orient(p, a, 90, 0); await p.waitForTimeout(50); }
    await p.waitForTimeout(250); const y1 = await I("yaw");
    ok(y1 < rest[0] - 12, `phone turned 30° left: the box turns (${rest[0]}° → ${y1}°)`);
    for (let a = 30; a <= 200; a += 10) { await orient(p, a, 90, 0); await p.waitForTimeout(30); }
    const y2 = await I("yaw"); ok(y2 >= -42.1, `turned very far: stays inside the limit (${y2}°)`);
    for (let e = 90; e >= 60; e -= 5) { await orient(p, 200, e, 0); await p.waitForTimeout(40); }
    await p.waitForTimeout(250); const p1 = await I("pitch"); ok(p1 > rest[1] + 5 && p1 <= 26.1, `phone looks down: seen more from above (${rest[1]}° → ${p1}°)`);
    const scr = await p.evaluate(() => { const r = FE_INTRO.screen(); return r.x0 >= 0 && r.x1 <= innerWidth; }); ok(scr, "the box is still fully on the screen");
    await p.waitForFunction(([y, x]) => Math.abs(FE_INTRO.yaw - y) < 1 && Math.abs(FE_INTRO.pitch - x) < 1, rest, { timeout: 25000 });
    ok(true, "phone still again: the box comes back to its rest angle");
    await p.context().close();
  }
  if (parts.includes("D")) {
    const p = await open("?debug", () => {
      window.ASKED = []; window.DeviceOrientationEvent.requestPermission = async () => { window.ASKED.push(navigator.userActivation.isActive ? "motion" : "motion-outside-tap"); await new Promise((r) => setTimeout(r, 300)); return "denied"; };
      const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = (c) => { window.ASKED.push("camera"); return g(c); };
    });
    await ready(p); await p.click("#btn-start"); await explore(p); await p.waitForTimeout(300);
    const a = await p.evaluate(() => window.ASKED); ok(a.join() === "motion,camera", `asked: ${a.join(", then ")} (each once; motion refused: everything still opens)`);
    await p.context().close();
  }
  if (parts.includes("E")) {
    const p = await open("?debug"); await ready(p); await p.click("#btn-start"); await explore(p); await p.waitForTimeout(500);
    const hide = (on) => p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); document.dispatchEvent(new Event("visibilitychange")); }, on);
    const drawn = () => p.evaluate(async () => { const r = FE.world.renderer.info.render, a = r.frame; await new Promise((k) => setTimeout(k, 500)); return r.frame - a; });
    await hide(true); ok(await drawn() <= 1, "page hidden: nothing is drawn");
    await p.evaluate(() => document.querySelector("video").srcObject.getTracks().forEach((t) => t.stop()));   // the phone took the camera away
    await hide(false); await p.waitForFunction(() => FE_CAMERA.opened === 2 && FE_CAMERA.live, null, { timeout: 10000 });
    ok(await drawn() > 2, "back again: drawing, and the camera that had ended is open again");
    await p.evaluate(() => { window.OLD = 1; FE.world.renderer.getContext().getExtension("WEBGL_lose_context").loseContext(); });
    await p.waitForSelector("#gl-lost", { state: "visible", timeout: 5000 }); if (process.env.SHOT) await p.screenshot({ path: process.env.SHOT });
    await p.click("#btn-gl-lost"); await p.waitForFunction(() => !window.OLD, null, { timeout: 15000 }); await ready(p);
    ok(true, "graphics lost: \"Tap to continue\" → fresh page");
    await p.context().close();
  }
  ok(!errs.length, "no errors " + errs.join(" | "));
  await b.close(); server.close(); console.log(fail ? `\n${fail} FAILED` : "\nALL PASS"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL", e.message.slice(0, 600)); process.exit(1); });
