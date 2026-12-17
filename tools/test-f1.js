// Feedback round 3, part F1. Serve the site on :8080 first. Uses the fake camera (card.y4m).
// A. facade pinch zoom (×1 → ×4, grows from its base, dots stay on, no dot opens right after a pinch, Recenter resets)
// B. element view: no tilt (vertical drag, tilted phone), Float (bottom ≈ floor + 0.4 m), Floor (bottom = floor, 2.5 m tall),
//    real size still reachable, Animate + Floor never below the floor, smooth switch
// C. video file length = recording time (WebCodecs, hold 5 s; MediaRecorder fallback ?rec=mr; pretend room AR ?fakeroom=cam)
// D. hands-free: tap start / tap stop, Animate + Float/Floor switched while recording, auto-stop at 30 s
// Usage: S=<folder with card.y4m> node tools/test-f1.js "Pixel 7" pixel [quick]   (quick = no 30 s hands-free run)
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const QUICK = process.argv[4] === 'quick';
const step = (m) => process.stderr.write(`· ${m}\n`);   // progress (stderr)

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[process.argv[2] || 'Pixel 7'], permissions: ['camera'] });
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  const R = {}; const errs = [];
  const open = async (url) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => { window.FE_SNAP_LOG = []; });
    await p.goto(url);
    await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 180000 });
    await p.addStyleTag({ content: '.debug-log{display:none!important}' });
    await p.waitForTimeout(2500);
    const cdp = await ctx.newCDPSession(p);
    const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
    return { p, touch };
  };
  const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0; }, sel);
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  const hold = async (p, sel, ms) => { const bb = await p.locator(sel).boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); };
  const tapSel = async (p, sel) => hold(p, sel, 80);
  const lastVideo = async (p) => {
    step('waiting for the video preview');
    await p.waitForFunction(() => FE.snap.state().preview === 'video', null, { timeout: 60000 });
    await p.waitForFunction(() => { const v = FE_SNAP_LOG.filter((x) => x.video).at(-1); return v && v.fileDuration !== undefined; }, null, { timeout: 15000 }).catch(() => {});
    const v = await p.evaluate(() => FE_SNAP_LOG.filter((x) => x.video).at(-1));
    await p.click('#btn-snap-retake');
    return { method: v.method, config: v.config, ms: Math.round(v.ms), frames: v.frames, dropped: v.dropped, fileS: v.fileDuration && +v.fileDuration.toFixed(2), type: v.type, kb: Math.round(v.size / 1024) };
  };
  // file length = recording time (tol); recording time ≈ the planned seconds (slack: headless clicks are slow)
  const videoOK = (v, sec, tol = 0.35, slack = 1.2) => v.fileS !== undefined && isFinite(v.fileS) && near(v.fileS, v.ms / 1000, tol) && near(v.ms / 1000, sec, slack);

  /* ---------------- A + B + C + D in camera mode ---------------- */
  {
    const { p, touch } = await open('http://localhost:8080/?debug&skip');
    const vp = p.viewportSize(), cx = vp.width / 2, cy = vp.height / 2;
    const fac = () => p.evaluate(() => { const s = FE.world.scene3d; return { zoom: s.zoom, base: +(s.group.position.y - s.height / 2 * s.zoom).toFixed(4) }; });
    const dots = () => p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height]);
    const pinchTo = async (from, to) => { await touch('touchStart', [[cx - from, cy], [cx + from, cy]]); for (let i = 1; i <= 8; i++) { const d = from + (to - from) * i / 8; await touch('touchMove', [[cx - d, cy], [cx + d, cy]]); } await touch('touchEnd', []); };
    const tapAt = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); };
    step('// A. facade pinch');
    // A. facade pinch
    const A = { start: await fac() };
    await pinchTo(40, 80); await p.waitForTimeout(300);
    A.afterPinch2 = await fac();
    // a tap right after the pinch must NOT open a dot
    const d1 = (await dots()).find((d) => d.x > 30 && d.x < vp.width - 30 && d.y > 120 && d.y < vp.height - 200);
    // same-size pinch, then tap at once (< 0.3 s)
    if (d1) { await pinchTo(80, 80); await tapAt(d1.x, d1.y); await p.waitForTimeout(150); A.noOpenAfterPinch = !(await p.evaluate(() => !!FE.view)); }
    if (await p.evaluate(() => !!FE.view)) { await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 }); }
    await p.waitForTimeout(600);
    // at ×2 a dot still opens its own element
    const ds = (await dots()).filter((d) => d.x > 30 && d.x < vp.width - 30 && d.y > 120 && d.y < vp.height - 200);
    A.dotsVisibleAtX2 = ds.length;
    if (ds.length) {
      await tapAt(ds[0].x, ds[0].y);
      await p.waitForFunction(() => FE.view, null, { timeout: 30000 }).catch(() => {});
      A.openedAtX2 = await p.evaluate(() => FE.view ? document.getElementById('element-title').textContent : null);
      A.expected = ds[0].id;
      if (A.openedAtX2) { await p.waitForFunction(() => FE.view.phase === 'open', null, { timeout: 60000 }); await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 }); }
    }
    await pinchTo(30, 200); await p.waitForTimeout(300);
    A.max = await fac();
    await p.screenshot({ path: `${pre}-f1-facade-x4.png` });
    await p.click('#btn-recenter'); await p.waitForTimeout(400);
    A.afterRecenter = await fac();
    A.ok = A.start.zoom === 1 && A.afterPinch2.zoom > 1.6 && near(A.afterPinch2.base, A.start.base, 0.002) && A.noOpenAfterPinch !== false &&
      A.dotsVisibleAtX2 > 0 && !!A.openedAtX2 && A.max.zoom === 4 && near(A.max.base, A.start.base, 0.002) && A.afterRecenter.zoom === 1;
    R.facadePinch = A;

    step('// B. element view: tower');
    // B. element view: tower
    const Bv = {};
    await p.evaluate(() => FE.openElement(ELEMENTS.find((e) => e.id === 'tower')));
    await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 }); await p.waitForTimeout(2500);
    const st = () => p.evaluate(() => ({ bottom: +FE.view.modelBottomWorld().toFixed(3), height: +FE.view.modelHeightWorld().toFixed(3), tilt: +FE.view.modelTilt().toFixed(4), floor: FE.world.floorY(), mode: FE.view.mode, info: FE.view.scaleInfo() }));
    Bv.toggleShown = await visible(p, '#mode-toggle');
    Bv.float = await st();
    // vertical drag (was: tilt) + a tilted phone
    await touch('touchStart', [[cx, cy]]); for (let i = 1; i <= 6; i++) await touch('touchMove', [[cx + 10 * i, cy + 40 * i]]); await touch('touchEnd', []);
    for (const [a, be, ga] of [[0, 90, 0], [10, 60, 25], [-20, 120, -30]]) {
      await p.evaluate(([a, b, g]) => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a, beta: b, gamma: g })), [a, be, ga]);
      await p.waitForTimeout(300);
    }
    await p.waitForTimeout(800);
    Bv.tiltAfterDragAndPhone = (await st()).tilt;
    await p.screenshot({ path: `${pre}-f1-float.png` });
    // Floor (record the switch: no jumps)
    await p.evaluate(() => { window.__h = []; const loop = () => { if (!window.__h) return; window.__h.push(FE.view.modelBottomWorld()); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    await p.click('#mode-toggle button[data-mode="floor"]'); await p.waitForTimeout(3000);
    const trace = await p.evaluate(() => { const h = window.__h; window.__h = null; return h; });
    Bv.switchMaxStep = +Math.max(...trace.slice(1).map((v, i) => Math.abs(v - trace[i]))).toFixed(3);
    Bv.floor = await st();
    await p.screenshot({ path: `${pre}-f1-floor.png` });
    // Animate + Floor: never below the floor
    await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 }); await p.waitForTimeout(800);
    Bv.apartBottom = (await st()).bottom;
    await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 });
    // pinch up to real size still works in Floor
    for (let i = 0; i < 60; i++) await p.evaluate(() => FE.view.pinch(1.1));
    await p.waitForTimeout(2500);
    Bv.real = await st();
    // back to Float
    await p.click('#mode-toggle button[data-mode="float"]'); await p.waitForTimeout(2500);
    Bv.floatAgain = await st();
    Bv.ok = Bv.toggleShown && Bv.float.mode === 'float' && near(Bv.float.bottom, Bv.float.floor + 0.4, 0.04) && Bv.float.tilt < 1e-3 &&
      Bv.tiltAfterDragAndPhone < 1e-3 && Bv.floor.mode === 'floor' && near(Bv.floor.bottom, Bv.floor.floor, 0.01) && near(Bv.floor.height, 2.5, 0.05) &&
      Bv.floor.tilt < 1e-3 && Bv.apartBottom >= Bv.floor.floor - 0.01 && Bv.real.info.real && near(Bv.real.bottom, Bv.real.floor, 0.01) && Bv.real.height > 15 &&
      near(Bv.floatAgain.bottom, Bv.floatAgain.floor + 0.4, 0.04) && Bv.switchMaxStep < 0.3;
    R.floatFloor = Bv;

    step('// C + D. video');
    // C + D. video (element view still open: Animate + Float/Floor available in Snap)
    const C = {};
    await tapSel(p, '#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(800);
    C.modeBtnInSnap = await visible(p, '#btn-snap-mode');
    step("await hold(p, '#btn-shutter', 5300);\n   ");
    await hold(p, '#btn-shutter', 5300);
    C.hold5 = await lastVideo(p);
    step('// hands-free: tap = start');
    // hands-free: tap = start, switch Animate + Floor mid-recording, tap = stop
    await p.click('#btn-snap-handsfree');
    C.hintHandsFree = await p.textContent('#snap-hint');
    await tapSel(p, '#btn-shutter'); await p.waitForTimeout(2500);
    C.recordingAfterTap = await p.evaluate(() => FE.snap.recording);
    C.timerLocked = await p.evaluate(() => document.getElementById('btn-snap-timer').disabled);
    await p.click('#btn-snap-animate'); await p.waitForTimeout(1500);
    await p.click('#btn-snap-mode'); await p.waitForTimeout(1500);
    C.stillRecording = await p.evaluate(() => FE.snap.recording);
    C.modeNow = await p.evaluate(() => FE.view.mode);
    C.animNow = await p.evaluate(() => FE.view.animState);
    await p.screenshot({ path: `${pre}-f1-handsfree-recording.png` });
    await p.waitForTimeout(2500);
    await tapSel(p, '#btn-shutter');
    C.handsFree8 = await lastVideo(p);
    if (!QUICK) {                                   // auto-stop at 30 s
      await tapSel(p, '#btn-shutter');
      await p.waitForFunction(() => FE.snap.state().preview === 'video', null, { timeout: 60000 });
      C.handsFree30 = await lastVideo(p);
    }
    await p.click('#btn-snap-handsfree');
    await p.click('#btn-snap-close');
    C.ok = C.modeBtnInSnap && C.hold5.method === 'WebCodecs' && videoOK(C.hold5, 5) && /tap to start/i.test(C.hintHandsFree) && C.recordingAfterTap && C.timerLocked &&
      C.stillRecording && C.modeNow === 'floor' && C.animNow !== 'assembled' && videoOK(C.handsFree8, 8, 0.35) &&
      (QUICK || (near(C.handsFree30.ms / 1000, 30, 0.4) && videoOK(C.handsFree30, 30)));
    R.videoCamera = C;
    await p.close();
  }

  step('/* ---------------- C. MediaRecorder');
    /* ---------------- C. MediaRecorder fallback (?rec=mr) ---------------- */
  {
    const { p } = await open('http://localhost:8080/?debug&skip&rec=mr');
    await tapSel(p, '#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(600);
    await hold(p, '#btn-shutter', 4300);
    const v = await lastVideo(p);
    R.videoFallback = { ...v, ok: v.method === 'MediaRecorder' && videoOK(v, 4, 0.5) };
    await p.close();
  }

  step('/* ---------------- C. pretend room');
    /* ---------------- C. pretend room AR with camera-access (offscreen copy path) ---------------- */
  {
    const { p } = await open('http://localhost:8080/?debug&skip&fakeroom=cam');
    await tapSel(p, '#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(600);
    await hold(p, '#btn-shutter', 5300);
    const v = await lastVideo(p);
    R.videoRoom = { ...v, ok: v.method === 'WebCodecs' && videoOK(v, 5) };
    await p.close();
  }
  R.errors = errs;
  R.allOK = R.facadePinch.ok && R.floatFloor.ok && R.videoCamera.ok && R.videoFallback.ok && R.videoRoom.ok && !errs.length;
  console.log(JSON.stringify(R, null, 1));
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
