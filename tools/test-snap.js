// Phase D2: SNAP (photo + video). Serve the site on :8080 first. Uses the fake camera (card.y4m).
// Part 1 (gyro, ?skip): Snap mode hides the UI and dots; photo = cream frame edges + camera picture + model, no dots;
//   timer → photo ~3 s later; hold → video (MP4 here), auto-stop at 15 s, plays back; Save = download; Share = File;
//   Animate toggle inside Snap (element view), name tags hidden, labels hidden.
// Part 0: the offscreen copy path gives the same picture as the screen (way up + colours).
// Part 3 (?fakeroom=cam): room AR with camera-access through the offscreen copy path: photo + short video, frame below the status bar.
// Part 4 (?fakeroom=fail): every capture throws → fallback panel at once, error in the ?debug log, Switch works.
// Part 2 (?fakeroom = pretend room AR without camera-access): fallback panel, Switch → camera mode (same pose) → photo
//   → Back to room; AR session ends while Snap is open → no intro restart, "Back to AR" shown → back in room AR.
// Usage: S=<folder with card.y4m, screenshots go there too> node tools/test-snap.js "Pixel 7" pixel [skipvideo]
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const SKIP_VIDEO = process.argv[4] === 'skipvideo';

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[process.argv[2] || 'Pixel 7'], permissions: ['camera'], acceptDownloads: true });
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  const R = {}; const errs = [];
  const page = async (url) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => {
      window.FE_SNAP_LOG = []; window.SHARED = [];
      navigator.canShare = (d) => !!(d && d.files && d.files.length);
      navigator.share = async (d) => { window.SHARED.push(d.files.map((f) => ({ name: f.name, type: f.type, size: f.size }))); };
    });
    await p.goto(url);
    await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 180000 });
    await p.waitForTimeout(2500);
    return p;
  };
  const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e || e.hidden) return false; const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && getComputedStyle(e).visibility !== 'hidden' && r.width > 0; }, sel);
  const lastPhoto = (p) => p.waitForFunction(() => FE.snap.state().preview === 'photo', null, { timeout: 30000 });
  const tap = async (p, sel) => { const bb = await p.locator(sel).boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); };
  // pixels of the preview photo: frame edge colours, middle variety, patches at given (css) points
  const analyse = (p, pts) => p.evaluate(async (pts) => {
    const img = document.querySelector('#snap-media img'); await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const px = (x, y) => Array.from(g.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3));
    const W = c.width, H = c.height, k = W / innerWidth;
    const cream = (v) => Math.abs(v[0] - 242) < 22 && Math.abs(v[1] - 235) < 22 && Math.abs(v[2] - 215) < 26;
    const edges = [px(W * 0.012, H * 0.5), px(W * 0.988, H * 0.5), px(W * 0.012, H * 0.3), px(W * 0.988, H * 0.3)];
    const mid = g.getImageData(W * 0.2, H * 0.25, W * 0.6, H * 0.4).data; let mn = 255, mx = 0, sum = 0, n = 0;
    for (let i = 0; i < mid.length; i += 4 * 37) { const l = (mid[i] + mid[i + 1] + mid[i + 2]) / 3; mn = Math.min(mn, l); mx = Math.max(mx, l); sum += l; n++; }
    const patch = (x, y) => Array.from(g.getImageData(Math.round(x * k) - 6, Math.round(y * k) - 6, 12, 12).data);
    return { W, H, edges, edgesCream: edges.every(cream), midRange: mx - mn, midMean: Math.round(sum / n), patches: (pts || []).map((q) => patch(q.x, q.y)) };
  }, pts);
  const diff = (a, b) => { let s = 0; for (let i = 0; i < a.length; i += 4) s += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); return s / (a.length / 4) / 3; };

  /* ---------------- Part 1: gyro ---------------- */
  {
    const p = await page('http://localhost:8080/?debug&skip');
    const r = {};
    // the room-AR copy path (offscreen render target + readPixels) must give the SAME picture as the screen:
    // same way up, same colours (sRGB). Compared right after a frame, 3D only.
    r.offscreen = await p.evaluate(() => new Promise((res) => {
      window.FE_AFTER = (w) => {
        const src = w.renderer.domElement, W = Math.round(src.width / 2 / 2) * 2, H = Math.round(src.height / 2 / 2) * 2;
        const a = document.createElement('canvas'); a.width = W; a.height = H; const ga = a.getContext('2d');
        const b = document.createElement('canvas'); b.width = W; b.height = H; const gb = b.getContext('2d');
        ga.fillStyle = '#000'; ga.fillRect(0, 0, W, H); ga.drawImage(src, 0, 0, W, H);          // what the screen shows
        let err = null;
        try { FE.createOffscreen(w.renderer).capture(gb, W, H, { scene: w.scene, camera: w.camera }); } catch (e) { err = e.message; }
        const da = ga.getImageData(0, 0, W, H).data, db = gb.getImageData(0, 0, W, H).data;
        let d = 0, n = 0, dFlip = 0;
        for (let y = 0; y < H; y += 3) for (let x = 0; x < W; x += 3) {
          const i = (y * W + x) * 4, j = ((H - 1 - y) * W + x) * 4;
          d += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
          dFlip += Math.abs(da[i] - db[j]) + Math.abs(da[i + 1] - db[j + 1]) + Math.abs(da[i + 2] - db[j + 2]); n++;
        }
        res({ err, meanDiff: +(d / n / 3).toFixed(2), meanDiffIfFlipped: +(dFlip / n / 3).toFixed(2) });
      };
    }));
    r.snapBtn = await visible(p, '#btn-snap');
    await tap(p, '#btn-snap');
    await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 });
    await p.waitForTimeout(800);
    r.hidden = { exploreUI: !(await visible(p, '#explore-ui')), mute: !(await visible(p, '#btn-mute')), snapBtn: !(await visible(p, '#btn-snap')), shutter: await visible(p, '#btn-shutter'), timer: await visible(p, '#btn-snap-timer'), frame: await visible(p, '#snap-frame'), close: await visible(p, '#btn-snap-close'), roomPanel: !(await visible(p, '#snap-room')) };
    await p.screenshot({ path: `${pre}-snap-1-mode.png` });
    // dots: where they are on screen (they are hidden now)
    const pts = await p.evaluate(() => FE.world.scene3d.screenPositions(FE.world.camera, innerWidth, innerHeight).filter((q) => q.x > 40 && q.x < innerWidth - 40 && q.y > 80 && q.y < innerHeight * 0.75));
    r.dotsOnScreen = pts.length;
    await tap(p, '#btn-shutter'); await lastPhoto(p);
    const a = await analyse(p, pts);
    await p.screenshot({ path: `${pre}-snap-2-preview.png` });
    r.photo = { W: a.W, H: a.H, edgesCream: a.edgesCream, midRange: a.midRange, midMean: a.midMean, shareShown: await visible(p, '#btn-snap-share') };
    // the same photo WITH dots (only for this check) must differ at the dot spots → proves the first photo has none
    await p.click('#btn-snap-retake');
    await p.evaluate(() => FE.world.scene3d.setDotsVisible(true)); await p.waitForTimeout(1200);
    await tap(p, '#btn-shutter'); await lastPhoto(p);
    const a2 = await analyse(p, pts);
    await p.evaluate(() => FE.world.scene3d.setDotsVisible(false));
    r.photo.dotDiff = +(a.patches.map((q, i) => diff(q, a2.patches[i])).reduce((s, v) => s + v, 0) / Math.max(1, pts.length)).toFixed(1);
    // Save + Share
    const dl = p.waitForEvent('download', { timeout: 10000 });
    await p.click('#btn-snap-save'); const d = await dl;
    r.save = d.suggestedFilename();
    await p.click('#btn-snap-share'); await p.waitForTimeout(400);
    r.share = await p.evaluate(() => SHARED[0] && SHARED[0][0]);
    await p.click('#btn-snap-retake');
    // timer: tap → 3-2-1 → photo
    await p.click('#btn-snap-timer');
    const t0 = Date.now(); await tap(p, '#btn-shutter');
    await p.waitForTimeout(1200); r.countVisible = await visible(p, '#snap-count');
    await lastPhoto(p); r.timerDelayS = +((Date.now() - t0) / 1000).toFixed(1);
    await p.click('#btn-snap-retake'); await p.click('#btn-snap-timer');
    // video: press and hold > 15 s → stops by itself at 15 s
    if (!SKIP_VIDEO) {
      const bb = await p.locator('#btn-shutter').boundingBox();
      await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down();
      await p.waitForTimeout(5000);
      r.recordingWhileHeld = await p.evaluate(() => FE.snap.recording);
      r.ringOffset = await p.evaluate(() => +getComputedStyle(document.getElementById('shutter-ring')).strokeDashoffset.replace('px', ''));
      await p.screenshot({ path: `${pre}-snap-3-recording.png` });
      await p.waitForFunction(() => FE.snap.state().preview === 'video', null, { timeout: 30000 });
      await p.mouse.up();
      const v = await p.evaluate(() => FE_SNAP_LOG.find((x) => x.video));
      const meta = await p.evaluate(() => new Promise((res) => { const el = document.querySelector('#snap-media video'); const done = () => res({ dur: el.duration, w: el.videoWidth, h: el.videoHeight }); if (el.readyState >= 1) done(); else { el.onloadedmetadata = done; el.onerror = () => res({ error: true }); setTimeout(() => res({ timeout: true }), 8000); } }));
      r.video = { ms: Math.round(v.ms), fps: v.fps, type: v.type, sizeKB: Math.round(v.size / 1024), W: v.W, H: v.H, meta };
      await p.click('#btn-snap-retake');
    }
    // close → UI back, dots back
    await p.click('#btn-snap-close'); await p.waitForTimeout(500);
    r.afterClose = { exploreUI: await visible(p, '#explore-ui'), snapBtn: await visible(p, '#btn-snap') };
    // element view: animate toggle inside Snap, name tags + labels hidden
    await p.evaluate(() => FE.openElement(ELEMENTS.find((e) => e.id === 'brick')));
    await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 }); await p.waitForTimeout(1500);
    await tap(p, '#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(600);
    r.el = { animateBtn: await visible(p, '#btn-snap-animate'), labelsHidden: await p.evaluate(() => { const s = FE.view.labelsInfo(); return !!s && !s.visible; }), elementUIHidden: !(await visible(p, '#element-ui')) };
    await p.click('#btn-snap-animate');
    await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
    r.el.animActive = await p.evaluate(() => document.getElementById('btn-snap-animate').classList.contains('active'));
    await tap(p, '#btn-shutter'); await lastPhoto(p);
    await p.screenshot({ path: `${pre}-snap-4-element.png` });
    r.el.fileName = await p.evaluate(() => { const l = FE_SNAP_LOG.filter((x) => x.photo); return l.length; });
    await p.click('#btn-snap-retake');
    await p.click('#btn-snap-close'); await p.waitForTimeout(400);
    r.el.keptExploded = await p.evaluate(() => FE.view.animState === 'exploded');
    r.el.mainAnimBtn = await p.textContent('#btn-animate');
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
    r.ok = !r.offscreen.err && r.offscreen.meanDiff < 4 && r.offscreen.meanDiffIfFlipped > r.offscreen.meanDiff * 3 && r.snapBtn && Object.values(r.hidden).every(Boolean) && r.photo.edgesCream && r.photo.midRange > 40 && r.photo.dotDiff > 15 && r.photo.shareShown &&
      /^muzium-tekstil-the-facade-\d{4}-\d\d-\d\d\.jpg$/.test(r.save) && r.share && r.share.type === 'image/jpeg' &&
      r.countVisible && r.timerDelayS >= 2.8 && r.timerDelayS < 6 &&
      (SKIP_VIDEO || (r.recordingWhileHeld && r.video.type === 'video/mp4' && r.video.ms > 14500 && r.video.ms < 16500 && r.video.meta.dur > 1)) &&
      r.afterClose.exploreUI && r.afterClose.snapBtn && Object.values(r.el).every(Boolean);
    R.gyro = r;
    await p.close();
  }

  /* ---------------- Part 2: pretend room AR (no camera-access) ---------------- */
  {
    const p = await page('http://localhost:8080/?debug&skip&fakeroom');
    const r = { mode: await p.evaluate(() => FE.world.mode) };
    const rel = () => p.evaluate(() => {
      const c = FE.world.camera, g = FE.world.scene3d.group; c.updateMatrixWorld(); g.updateMatrixWorld();
      const local = c.worldToLocal(g.getWorldPosition(g.position.clone()));
      return [local.x, local.y, local.z].map((v) => +v.toFixed(3));
    });
    r.relBefore = await rel();
    await tap(p, '#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(500);
    r.fallbackPanel = await visible(p, '#snap-room'); r.shutterHidden = !(await visible(p, '#btn-shutter'));
    await p.screenshot({ path: `${pre}-snap-5-roomfallback.png` });
    await p.click('#btn-snap-switch');
    await p.waitForFunction(() => FE.world && FE.world.mode === 'gyro', null, { timeout: 60000 }); await p.waitForTimeout(1500);
    r.switched = await p.evaluate(() => FE.world.switchedFromRoom === true);
    r.relAfter = await rel();
    r.samePlace = r.relBefore.every((v, i) => Math.abs(v - r.relAfter[i]) < 0.05);
    r.backBtn = await visible(p, '#btn-back-room'); r.shutterNow = await visible(p, '#btn-shutter');
    await tap(p, '#btn-shutter'); await lastPhoto(p);
    const a = await analyse(p, []); r.photoCream = a.edgesCream; r.photoMid = a.midRange;
    await p.screenshot({ path: `${pre}-snap-6-switched-photo.png` });
    await p.click('#btn-snap-retake');
    await p.click('#btn-back-room');
    await p.waitForFunction(() => FE.world && FE.world.mode === 'room', null, { timeout: 60000 }); await p.waitForTimeout(800);
    r.backInRoom = true; r.panelAgain = await visible(p, '#snap-room');
    // the AR session ends while Snap is open (e.g. the share sheet) → NO intro, "Back to AR" instead
    await p.evaluate(() => FE.world.simulateEnd()); await p.waitForTimeout(1000);
    r.afterEnd = { world: await p.evaluate(() => !!FE.world), introLoading: await visible(p, '#loading'), scanHint: await visible(p, '#scan-hint'), backBtn: await visible(p, '#btn-back-room') };
    await p.click('#btn-back-room');
    await p.waitForFunction(() => FE.world && FE.world.mode === 'room', null, { timeout: 60000 });
    r.resumed = true;
    // switch again, then close Snap → room AR comes back by itself
    await p.click('#btn-snap-switch'); await p.waitForFunction(() => FE.world && FE.world.mode === 'gyro', null, { timeout: 60000 }); await p.waitForTimeout(800);
    await p.click('#btn-snap-close');
    await p.waitForFunction(() => FE.world && FE.world.mode === 'room', null, { timeout: 60000 }); await p.waitForTimeout(800);
    r.closeReturnsToRoom = true; r.exploreUI = await visible(p, '#explore-ui'); r.restartBtn = await visible(p, '#btn-restart');
    // outside Snap a session end loads the page again (clean memory, 0 / 5)
    await p.evaluate(() => { window.OLD = 1; FE.world.simulateEnd(); });
    r.introWhenNotSnapping = await p.waitForFunction(() => !window.OLD && window.FE_BOOT, null, { timeout: 20000 }).then(() => true, () => false);
    r.ok = r.mode === 'room' && r.fallbackPanel && r.shutterHidden && r.switched && r.samePlace && r.backBtn && r.shutterNow && r.photoCream && r.photoMid > 40 &&
      r.panelAgain && !r.afterEnd.world && !r.afterEnd.introLoading && !r.afterEnd.scanHint && r.afterEnd.backBtn && r.exploreUI && r.restartBtn && r.introWhenNotSnapping;
    R.fakeroom = r;
    await p.close();
  }

  /* ---------------- Part 3: pretend room AR WITH camera-access (offscreen copy path) ---------------- */
  {
    const p = await page('http://localhost:8080/?debug&skip&fakeroom=cam');
    const r = {};
    await tap(p, '#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(500);
    r.noFallback = !(await visible(p, '#snap-room')); r.shutter = await visible(p, '#btn-shutter');
    r.frameBelowStatusBar = await p.evaluate(() => document.getElementById('snap-frame').getBoundingClientRect().top >= 30);
    await tap(p, '#btn-shutter'); await lastPhoto(p);
    const a = await analyse(p, []); r.photoCream = a.edgesCream; r.photoMid = a.midRange;
    r.logPath = await p.evaluate(() => document.getElementById('debug-log').textContent.includes('room offscreen (camera-access yes)'));
    await p.screenshot({ path: `${pre}-snap-7-room-cam-photo.png` });
    await p.click('#btn-snap-retake');
    // a short video (3 s): records through the same copy path
    const bb = await p.locator('#btn-shutter').boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(3500); await p.mouse.up();
    await p.waitForFunction(() => FE.snap.state().preview === 'video', null, { timeout: 30000 });
    const v = await p.evaluate(() => FE_SNAP_LOG.find((x) => x.video));
    r.video = { ms: Math.round(v.ms), fps: v.fps, type: v.type, sizeKB: Math.round(v.size / 1024) };
    r.fpsLogged = await p.evaluate(() => /video: .* fps .* ms per copy/.test(document.getElementById('debug-log').textContent));
    await p.click('#btn-snap-retake'); await p.click('#btn-snap-close');
    r.ok = r.noFallback && r.shutter && r.frameBelowStatusBar && r.photoCream && r.photoMid > 40 && r.logPath && r.video.ms > 2500 && r.video.sizeKB > 5 && r.fpsLogged;
    R.roomCam = r;
    await p.close();
  }

  /* ---------------- Part 4: room AR, capture throws → the fallback panel right away (no "Sorry") ---------------- */
  {
    const p = await page('http://localhost:8080/?debug&skip&fakeroom=fail');
    const r = {};
    await tap(p, '#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(500);
    r.shutterFirst = await visible(p, '#btn-shutter');
    await tap(p, '#btn-shutter'); await p.waitForTimeout(1500);
    r.fallbackAfterPhoto = await visible(p, '#snap-room');
    r.text = await p.textContent('#snap-room-text');
    r.orTip = await visible(p, '.snap-room-or');
    r.noSorry = !(await visible(p, '#snap-msg'));
    r.errorLogged = await p.evaluate(() => document.getElementById('debug-log').textContent.includes('photo failed') && document.getElementById('debug-log').textContent.includes('forced test error'));
    r.shutterHidden = !(await visible(p, '#btn-shutter'));
    await p.screenshot({ path: `${pre}-snap-8-room-fail.png` });
    await p.click('#btn-snap-switch');
    await p.waitForFunction(() => FE.world && FE.world.mode === 'gyro', null, { timeout: 60000 }); await p.waitForTimeout(1000);
    await tap(p, '#btn-shutter'); await lastPhoto(p);
    r.photoAfterSwitch = true;
    await p.click('#btn-snap-retake');
    await p.click('#btn-back-room'); await p.waitForFunction(() => FE.world && FE.world.mode === 'room', null, { timeout: 60000 }); await p.waitForTimeout(800);
    // video in a fresh room world: the shutter is back; holding it fails → fallback again
    r.shutterInNewRoom = await visible(p, '#btn-shutter');
    const bb = await p.locator('#btn-shutter').boundingBox();
    await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(1200); await p.mouse.up(); await p.waitForTimeout(500);
    r.fallbackAfterVideo = await visible(p, '#snap-room'); r.noSorryVideo = !(await visible(p, '#snap-msg'));
    r.ok = r.shutterFirst && r.fallbackAfterPhoto && /Foto tidak boleh diambil/.test(r.text) && /can't take the photo/.test(r.text) && r.orTip && r.noSorry && r.errorLogged && r.shutterHidden &&
      r.photoAfterSwitch && r.shutterInNewRoom && r.fallbackAfterVideo && r.noSorryVideo;
    R.roomFail = r;
    await p.close();
  }
  R.errors = errs;
  R.allOK = R.gyro.ok && R.fakeroom.ok && R.roomCam.ok && R.roomFail.ok && !errs.length;
  console.log(JSON.stringify(R, null, 1));
  if (!R.allOK) process.exitCode = 1;   // a wrong answer = the test fails
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
