/* =========================================================
   TEST WORDS (round 4, part 3): the instructions (English only since 2026-12-26).
   Usage:  S=<folder with the pretend camera videos> node tools/test-words.js "iPhone SE" [A,B,C,D]      (no letters = everything)
     needs card.y4m, up0.y4m, up15.y4m, upside.y4m, empty.y4m:  python3 tools/make-fake-camera.py assets/card/card.png $S --name up15 --stand --lean 15 --above 12 --width 230
                                                                  (up0: --stand · upside: --stand --lean 10 --side 28 --above 8 · empty: --empty)
   A. start panel, scanning, card found, you can move, Explore: the right words in the right order
   B. no card: the tip comes after 8 s
   C. tips: one at a time, once per visit, gone when done or after 6 s · Explore → element → Animate → arches → Snap
   D. all the other panels (camera help, inside an app, Snap messages, graphics lost …), shown one by one
   On every screen: nothing is cut off, nothing overlaps, no Malay, instructions ≥ 16 px. Pictures: $S/words-<device>-*.png
   VIDEO=up15 = another pretend camera for part A.   DPR=2 = sharper pictures.   SLOW=1 = "Card found!" stays longer, so that it is on the picture
   (always use it together with DPR=2: this computer draws sharp pictures so slowly that the test looks too late).
   ========================================================= */
const { chromium, devices } = require("playwright");
const S = process.env.S || "/tmp", DEV = process.argv[2] || "Pixel 7", parts = (process.argv[3] || "A,B,C,D").split(","), VIDEO = process.env.VIDEO || "up0";
const URL = process.env.URL || "http://localhost:8080/", PRE = `${S}/words-${DEV.replace(/ /g, "")}`;
let fail = 0; const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fail++; };

/* everything that is visible on the screen now: cut off? overlapping? too small? */
const layout = () => {
  const bad = [], vis = (e) => { const r = e.getBoundingClientRect(); return !e.closest("[hidden]") && r.width > 0 && r.height > 0 && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden"; };
  const boxes = [...document.querySelectorAll("#ui .pill, #ui .panel, #ui .chip, #ui button, #ui .scan-frame, #ui .shutter")].filter(vis);
  const name = (e) => (e.id ? "#" + e.id : "." + e.className.split(" ")[0]);
  for (const e of boxes) {
    const r = e.getBoundingClientRect();
    if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) bad.push(`${name(e)} is off the screen (${[r.left, r.top, r.right, r.bottom].map(Math.round)})`);
    const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n;                 // the letters themselves (not the decorations)
    while ((n = words.nextNode())) { if (!n.textContent.trim() || !vis(n.parentElement) || n.parentElement.closest("svg")) continue;
      const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) if (q.left < r.left - 1 || q.right > r.right + 1 || q.top < r.top - 2 || q.bottom > r.bottom + 2) { bad.push(`${name(e)}: "${n.textContent.trim()}" is cut off`); break; } }
    for (const f of boxes) if (e !== f && !e.contains(f) && !f.contains(e) && boxes.indexOf(e) < boxes.indexOf(f)) {
      const q = f.getBoundingClientRect(), w = Math.min(r.right, q.right) - Math.max(r.left, q.left), h = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top);
      if (w > 1 && h > 1) bad.push(`${name(e)} and ${name(f)} overlap (${Math.round(w)} × ${Math.round(h)} px)`);
    }
  }
  for (const e of [...document.querySelectorAll(".en")].filter(vis)) {
    const px = parseFloat(getComputedStyle(e).fontSize), min = 16;
    if (px < min) bad.push(`"${e.textContent}" is only ${px} px`);
    const p = e.closest("button, .panel, .pill"), r = e.getBoundingClientRect(), q = p && p.getBoundingClientRect();
    if (q && (r.left < q.left - 1 || r.right > q.right + 1 || r.top < q.top - 1 || r.bottom > q.bottom + 1)) bad.push(`"${e.textContent}" sticks out of its box`);
  }
  if (/\b(kad|imbas|tekan|ketik|benarkan|mula|memuatkan|sebentar|seluruh|halakan|tunggu|telefon|maaf|sekarang|teroka|buka|cuba|foto)\b/i.test(document.getElementById("ui").textContent)) bad.push("there is still Malay on the page");
  return bad;
};

(async () => {
  const errs = [], open = async (video, query) => {
    const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required",
      "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${S}/${video}.y4m`] });
    const { defaultBrowserType, ...D } = devices[DEV];
    const ctx = await b.newContext({ ...D, deviceScaleFactor: +process.env.DPR || 1, permissions: ["camera"] });
    await ctx.addInitScript(() => {
      window.BUZZ = 0; navigator.vibrate = () => { window.BUZZ++; return true; };
      window.SAID = []; const t0 = performance.now();                    // every message, with its time
      const look = () => { for (const id of ["scan-text", "intro-msg", "tip", "toast"]) { const e = document.getElementById(id); if (!e) continue;
        const s = e.closest("[hidden]") ? "" : e.textContent, last = SAID.filter((x) => x.id === id).pop();
        if (s !== (last ? last.s : "")) SAID.push({ id, s, t: +((performance.now() - t0) / 1000).toFixed(2) }); } requestAnimationFrame(look); };
      requestAnimationFrame(look);
    });
    await ctx.addInitScript(() => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "#debug-log { display: none !important; }"; document.head.append(s); }));
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(URL + query); p.done = () => b.close(); p.cdp = await ctx.newCDPSession(p); return p;
  };
  const both = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); return (e.querySelector(".en") || {}).textContent; }, sel);
  const text = (p, key) => p.evaluate((k) => CONTENT.ui[k].en, key);
  const says = async (p, sel, key) => { const a = await both(p, sel), b = await text(p, key); ok(await p.isVisible(sel) && a === b, `${sel}: ${a}`); };
  const fits = async (p, name, shot = true) => { await p.waitForTimeout(shot ? 600 : 0); const bad = await p.evaluate(layout); if (shot) await p.screenshot({ path: `${PRE}-${name}.png` }); ok(!bad.length, `${name}: everything fits ${bad.join(" · ")}`); };
  const ready = (p) => p.waitForSelector("#btn-start:not([disabled])", { timeout: 60000 });

  if (parts.includes("A")) {
    const p = await open(VIDEO, "?debug");
    await says(p, ".start-title", "startTitle"); await fits(p, `${VIDEO}-0-loading`, false);
    await ready(p); await says(p, "#btn-start", "startButton"); await says(p, ".allow-hint", "allowHint");
    ok(await p.evaluate(() => document.querySelectorAll(".steps li").length) === 2, "2 steps"); await fits(p, `${VIDEO}-1-start`);
    await p.evaluate(() => { const show = () => { if (!document.getElementById("scan-hint").hidden) { window.SCAN_SEEN = document.getElementById("scan-card").naturalWidth; } requestAnimationFrame(show); }; show(); });
    if (process.env.SLOW) await p.evaluate(() => { INTRO.foundFor = 6; });
    await p.click("#btn-start");
    await p.waitForFunction(() => window.FE_INTRO && window.FE_INTRO.found !== null, null, { timeout: 30000 });
    ok(await p.evaluate(() => window.SCAN_SEEN > 100), "your card shows faintly in the scan frame");
    await p.waitForSelector("#intro-msg:not([hidden])"); await says(p, "#intro-msg", "cardFound"); await fits(p, `${VIDEO}-3-found`, !!process.env.SLOW);
    ok(await p.isVisible("#intro-msg") && await p.evaluate(() => document.getElementById("intro-msg").dataset.key === "cardFound"), "\"Card found!\" was on the screen while it was measured");
    await p.waitForSelector("#btn-explore:not([hidden])", { timeout: 40000 }); await p.waitForFunction(() => document.getElementById("intro-msg").dataset.key === "canMove", null, { timeout: 20000 });
    await p.waitForTimeout(700); await says(p, "#intro-msg", "canMove"); await says(p, "#btn-explore", "exploreButton"); await fits(p, `${VIDEO}-4-box`);
    const I = await p.evaluate(() => ({ found: FE_INTRO.found, box: FE_INTRO.screen(), msg: document.getElementById("intro-msg").getBoundingClientRect().top, buzz: BUZZ, scanner: FE_INTRO.scanner, w: FE_INTRO.screen().width }));
    ok(I.buzz === 1, "one short vibration"); ok(I.box.y1 <= I.msg, `the 3D box ends above the message (${Math.round(I.box.y1)} ≤ ${Math.round(I.msg)} px), ${Math.round(I.w * 100)} % of the width`);
    ok(I.scanner !== "on" && I.found < 5, `card found after ${I.found} s; "you can move" only once the scanner is off (${I.scanner})`);
    const said = await p.evaluate(() => SAID.filter((x) => x.s).map((x) => x.id + ":" + x.s));
    ok(!said.some((x) => /not just the QR/.test(x)), "the 8 s tip does not come when the card is found");
    await p.click("#btn-explore"); await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 60000 });
    await p.waitForSelector("#tip:not([hidden])", { timeout: 20000 }); await p.waitForTimeout(600); await says(p, "#tip", "tipDot"); await fits(p, `${VIDEO}-5-explore`);
    await p.done();
  }
  if (parts.includes("B")) {
    const p = await open("empty", "?debug"); await ready(p); await p.click("#btn-start"); await p.waitForSelector("#scan-hint:not([hidden])", { timeout: 30000 });
    await p.waitForTimeout(500); await says(p, "#scan-text", "scanHint"); await fits(p, "2-scanning");
    await p.waitForFunction(() => /not just the QR/.test(document.getElementById("scan-text").textContent), null, { timeout: 20000 });
    await says(p, "#scan-text", "scanTip"); await fits(p, "2-tip8s");
    const s = await p.evaluate(() => SAID.filter((x) => x.id === "scan-text" && x.s)), dt = s[1].t - s[0].t; ok(dt > 7.7 && dt < 9, `the tip comes after ${dt.toFixed(1)} s`);
    await p.done();
  }
  if (parts.includes("C")) {
    const p = await open("card", "?debug&skip"); await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 60000 });
    const vp = p.viewportSize(), touch = (type, pts) => p.cdp.send("Input.dispatchTouchEvent", { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
    const tap = async (x, y) => { await touch("touchStart", [[x, y]]); await touch("touchEnd", []); };
    const waitTip = async (key, ms = 15000) => { const t = await text(p, key); return p.waitForFunction((t) => { const e = document.getElementById("tip"); return !e.hidden && e.firstChild.textContent === t; }, t, { timeout: ms }).then(() => true, () => false); };
    const dot = async (id) => { const d = (await p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height])).find((x) => x.id === id); await tap(d.x, d.y); await p.waitForFunction(() => FE.view && FE.view.phase === "open", null, { timeout: 20000 }); };
    const back = async () => { await p.click("#btn-back"); await p.waitForFunction(() => !FE.view && !document.getElementById("explore-bar").hidden, null, { timeout: 20000 }); };
    ok(await waitTip("tipDot"), "tip 1 in Explore: tap a dot"); await dot("pilaster");
    ok(await waitTip("tipAnimate"), "element view: tap Animate"); await p.waitForTimeout(300); await fits(p, "6-element");
    await p.click("#btn-animate"); await p.waitForTimeout(150); ok(await p.isHidden("#tip"), "gone as soon as Animate is tapped");
    await p.waitForTimeout(2500); await back();
    ok(await waitTip("tipDrag"), "back in Explore: tip 2 (drag / pinch)"); await fits(p, "7-explore-tip2");
    await touch("touchStart", [[vp.width / 2, vp.height * .62]]); for (let i = 1; i < 6; i++) await touch("touchMove", [[vp.width / 2 + i * 12, vp.height * .62]]); 
    ok(await p.isHidden("#tip"), "gone as soon as the visitor drags"); await touch("touchEnd", []); await p.waitForTimeout(700);
    await dot("arch"); ok(await waitTip("tipArch"), "arches frame: tap an arch"); await fits(p, "8-arches");
    await p.waitForTimeout(1500); const t0 = Date.now(); await p.waitForSelector("#tip", { state: "hidden", timeout: 12000 });
    const seen = await p.evaluate(() => { const l = SAID.filter((x) => x.id === "tip"), i = l.findIndex((x) => /Tap an arch/.test(x.s)); return l[i + 1].t - l[i].t; });
    ok(seen > 5.6 && seen < 7.5, `a tip nobody follows goes away after ${seen.toFixed(1)} s`);
    await p.evaluate(() => FE.focusArch(1)); await p.waitForTimeout(1500); ok(await p.isHidden("#tip"), "the Animate tip does not come a second time");
    await p.click("#btn-all-arches"); await p.waitForTimeout(900); await back(); await p.waitForTimeout(1200);
    const said = await p.evaluate(() => SAID.filter((x) => x.id === "tip" && x.s).map((x) => x.s)); ok(new Set(said).size === said.length && said.length === 4, `each tip once: ${said.join(" · ")}`);
    await p.click("#btn-snap"); await p.waitForSelector("#snap-hint:not([hidden])"); await says(p, "#snap-hint", "snapHint"); await fits(p, "9-snap");
    await p.click("#btn-snap-handsfree"); await says(p, "#snap-hint", "snapHintHandsFree"); await fits(p, "9-snap-handsfree", false); await p.click("#btn-snap-handsfree"); await p.click("#btn-snap-close");
    for (const id of ["tower", "dome", "brick"]) { await p.waitForTimeout(400); await dot(id); await p.waitForTimeout(200); await back(); }
    await p.waitForSelector("#toast:not([hidden])", { timeout: 5000 }); await says(p, "#toast", "allExplored"); await fits(p, "10-all-done");
    await p.done();
  }
  if (parts.includes("D")) {
    const p = await open("empty", "?debug"); await ready(p); const chrome = /Pixel/.test(DEV);
    const only = (ids) => p.evaluate((ids) => { for (const e of document.querySelectorAll("#ui > *:not(.chip)")) e.hidden = true; for (const i of ids) document.getElementById(i).hidden = false; }, ids);
    await only(["camera-help"]); await says(p, "#camera-blocked", chrome ? "cameraBlockedAndroid" : "cameraBlockedIphone"); await says(p, "#btn-retry", "tryAgain"); await fits(p, "11-camera");
    await only([]); await p.evaluate(() => showInAppCard(() => {})); await p.evaluate(() => { document.getElementById("inapp-copied").hidden = false; }); await says(p, "#inapp-card h2", "inappTitle"); await says(p, "#btn-inapp-continue", "inappContinue"); await fits(p, "12-inapp");
    await only(["gl-lost"]); await says(p, "#btn-gl-lost", "glLostButton"); await fits(p, "13-graphics");
    await p.evaluate(() => document.body.classList.add("exploring")); await only(["arcore-card", "explore-ui"]); await fits(p, "14-arcore"); await p.evaluate(() => document.body.classList.remove("exploring"));
    await only(["snap-ui"]); await p.evaluate(() => { document.body.classList.add("snapping"); for (const i of ["btn-shutter", "btn-snap-timer", "btn-snap-handsfree", "btn-snap-mic", "snap-hint"]) document.getElementById(i).hidden = true; document.getElementById("snap-room").hidden = false; });
    await says(p, "#btn-snap-switch", "snapSwitch"); await fits(p, "15-snap-room");
    await p.evaluate(() => { document.getElementById("snap-room").hidden = true; for (const i of ["btn-shutter", "btn-snap-timer", "btn-snap-handsfree", "btn-snap-animate", "btn-snap-mic", "snap-hint", "snap-msg"]) document.getElementById(i).hidden = false; });
    for (const k of ["photoFailed", "videoFailed"]) { await p.evaluate((k) => setText(document.getElementById("snap-msg"), k), k); await fits(p, "16-" + k); }
    await p.evaluate(() => document.body.classList.remove("snapping"));
    for (const k of ["modelFailed", "roomReopenFailed"]) { await only(["toast", "explore-ui", "btn-snap", "btn-mute"]); await p.evaluate((k) => { document.body.classList.add("exploring"); setText(document.getElementById("toast"), k); }, k); await fits(p, "17-" + k); }
    await p.evaluate(() => document.body.classList.remove("exploring"));
    await only(["intro-msg", "btn-mute"]); await p.evaluate(() => { document.querySelector(".bottom-bar").hidden = false; document.getElementById("btn-explore").hidden = false; setText(document.getElementById("intro-msg"), "lostHint"); }); await fits(p, "18-lost");
    await only(["loading"]); for (const k of ["startingCamera", "gettingReady"]) { await p.evaluate((k) => setText(document.getElementById("loading-text"), k), k); await fits(p, "19-" + k, false); }
    await p.done();
  }
  ok(!errs.length, "no errors " + errs.join(" | "));
  console.log(fail ? `\n${fail} FAILED` : "\nALL PASS"); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error("FAIL", e.message.slice(0, 600)); process.exit(1); });
