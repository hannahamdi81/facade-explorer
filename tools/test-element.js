// Tests Phase C (element view, 3-arch frame, gestures, Back + progress) in gyro mode,
// calm gestures (drag = turn, pinch = zoom; two-finger move / twist do nothing at the start size; zoomed in, a two-finger
// move slides the model), the model stays still when untouched,
// and the lift-out / put-back transition (Prompt 2): every frame is recorded and checked for jumps.
// Serve the site on :8080 first.  Usage: S=<screenshot folder> node tools/test-element.js "Pixel 7" pixel
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ ...devices[process.argv[2]], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const cdp = await ctx.newCDPSession(p);
  const pre = `${S}/${process.argv[3]}`, vp = p.viewportSize(), cx = vp.width / 2, cy = vp.height / 2;
  const R = {};
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  const drag1 = async (dx, dy) => { await touch('touchStart', [[cx, cy]]); for (let i = 1; i <= 6; i++) await touch('touchMove', [[cx + dx * i / 6, cy + dy * i / 6]]); await touch('touchEnd', []); };
  const two = async (fn) => { // fn(i) → [[x1,y1],[x2,y2]] for step i (0..6)
    await touch('touchStart', fn(0)); for (let i = 1; i <= 6; i++) await touch('touchMove', fn(i)); await touch('touchEnd', []); };
  const g = () => p.evaluate(() => FE.view && FE.view.gestureState());
  const dots = () => p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height]);
  const tapAt = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); };

  await p.goto('http://localhost:8080/?debug&skip'); await p.addStyleTag({ content: '.debug-log{display:none!important}' });
  await p.waitForSelector('#explore-ui:not([hidden])', { state: 'attached', timeout: 120000 });
  await p.waitForTimeout(1500);

  // frame recorder: where the model is (world), the view phase and the facade fade, every animation frame
  const startRec = () => p.evaluate(() => { window.__rec = []; const loop = () => { if (!window.__rec) return;
    const v = FE.view; if (v) window.__rec.push({ t: performance.now(), phase: v.phase, h: v.holderWorld()[0], fade: FE.world.scene3d.fade });
    requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
  const stopRec = () => p.evaluate(() => { const r = window.__rec; window.__rec = null; return r; });
  /* checks a recorded move: no jumps (largest step vs the average step) and never backwards along the path */
  const analyse = (rec, phase) => {
    const r = rec.filter((x) => x.phase === phase || (phase === 'back' && x.phase === 'closed'));
    if (r.length < 3) return { frames: r.length };
    const P = r.map((x) => x.h.pos), d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    const ms = r.at(-1).t - r[0].t;
    const total = d(P[0], P.at(-1)), steps = P.slice(1).map((q, i) => d(q, P[i]));
    const dir = P.at(-1).map((v, i) => (v - P[0][i]) / (total || 1));
    const proj = P.map((q) => q.reduce((s, v, i) => s + (v - P[0][i]) * dir[i], 0));
    const backwards = Math.max(0, ...proj.slice(1).map((v, i) => proj[i] - v));
    return { frames: r.length, ms: Math.round(ms), distanceM: +total.toFixed(3), scaleFromTo: [+r[0].h.scale.toFixed(4), +r.at(-1).h.scale.toFixed(4)],
      // speed (distance per time) vs the average speed: an ease-in-out move peaks at 1.5×; a jump would be far higher
      maxSpeedVsAvg: +(Math.max(...steps.map((st, i) => st / Math.max(1, r[i + 1].t - r[i].t))) / (total / Math.max(1, ms))).toFixed(2),
      backwardsM: +backwards.toFixed(4),
      fadeFromTo: [+r[0].fade.toFixed(2), +r.at(-1).fade.toFixed(2)], first: P[0], last: P.at(-1) };
  };

  // ---- tap dot 4 (Pilaster) on screen → LIFT-OUT → element view ----
  const d = (await dots()).find(d => d.id === 'pilaster');
  R.heroSlot = await p.evaluate(() => { const s = FE.world.scene3d.heroSlots('pilaster')[0]; return { at: s.at, scale: +s.scale.toFixed(4) }; });
  await startRec();
  await p.mouse.click(d.x + 15, d.y);
  await p.waitForFunction(() => FE.view, null, { timeout: 60000 }); await p.waitForTimeout(350);
  await p.screenshot({ path: pre + '-c0-lifting.png' });
  await p.waitForTimeout(1200);
  const recLift = await stopRec();
  R.lift = analyse(recLift, 'lift');
  R.heroHiddenDuringView = await p.evaluate(() => !FE.world.scene3d.group.getObjectByName('hero:pilaster').visible);
  R.pilasterTitle = await p.textContent('#element-title');
  R.facadeHidden = await p.evaluate(() => FE.world.scene3d.faded);
  await p.screenshot({ path: pre + '-c1-pilaster.png' });
  // still: nothing moves for 5 s when nobody touches it (no bob, no drift, no settle)
  const pose = () => p.evaluate(() => { const h = FE.view.holderWorld().find((x) => x.visible); return { pos: h.pos, scale: h.scale, yaw: FE.world.scene3d.rig.group.quaternion.y }; });
  const s0 = await pose(); let still = 0;
  for (let i = 0; i < 10; i++) { await p.waitForTimeout(500); const s1 = await pose();
    still = Math.max(still, Math.hypot(...s1.pos.map((v, k) => v - s0.pos[k])), Math.abs(s1.scale - s0.scale), Math.abs(s1.yaw - s0.yaw)); }
  R.stillMaxChangeMm = +(still * 1000).toFixed(3);
  R.noRemovedButtons = !(await p.$('#btn-reset-view')) && !(await p.$('#scale-chip')) && !(await p.$('#btn-el-move')) && !(await p.$('#btn-move'));
  // gestures: drag turns, pinch zooms; two-finger move and twist change nothing
  const g0 = await g();
  await drag1(120, 0); R.afterDrag = await g();
  const pos0 = await pose(), g1 = await g();
  // at the start size: a two-finger move and a twist change nothing (the model stays in the middle)
  await two(i => [[cx - 80, cy - i * 12], [cx + 80, cy - i * 12]]); R.afterPan = await g();
  await two(i => { const a = i * 0.08; return [[cx - 80 * Math.cos(a), cy - 80 * Math.sin(a)], [cx + 80 * Math.cos(a), cy + 80 * Math.sin(a)]]; }); R.afterTwist = await g();
  await p.waitForTimeout(400);
  const pos1 = await pose();
  R.panTwistMoveMm = +(1000 * Math.hypot(...pos1.pos.map((v, k) => v - pos0.pos[k]))).toFixed(2);
  // pinch out: bigger; then a two-finger move slides the zoomed model; back at the start size it is in the middle again
  await two(i => [[cx - 60 - i * 15, cy], [cx + 60 + i * 15, cy]]); R.afterPinch = await g();
  await two(i => [[cx - 80, cy - i * 8], [cx + 80, cy - i * 8]]); R.afterSlide = await g();
  const wide = Math.min(160, cx - 15), inwards = (i) => { const d = wide - i * (wide - 35) / 6; return [[cx - d, cy], [cx + d, cy]]; };     // both fingers on the screen (iPhone SE is narrow)
  await two(inwards); await two(inwards); R.afterPinchIn = await g();
  R.gesturesOk = R.afterDrag.yaw !== g0.yaw && R.afterPinch.zoom > R.afterDrag.zoom + 0.5 && R.panTwistMoveMm < 1 && Math.abs(R.afterTwist.yaw - g1.yaw) < 1e-9 && Math.abs(R.afterTwist.zoom - g1.zoom) < 0.05 &&
    R.afterSlide.y > R.afterPinch.y + 0.05 && Math.abs(R.afterSlide.zoom - R.afterPinch.zoom) < 0.05 && R.afterPinchIn.zoom <= 1 && Math.abs(R.afterPinchIn.x) + Math.abs(R.afterPinchIn.y) < 1e-9;
  // zoom is clamped (0.5 … 3)
  await p.evaluate(() => { for (let i = 0; i < 40; i++) FE.view.pinch(1.2); }); R.zoomMax = (await g()).zoom;
  await p.evaluate(() => { for (let i = 0; i < 60; i++) FE.view.pinch(0.8); }); R.zoomMin = (await g()).zoom;
  await p.evaluate(() => FE.view.resetView()); await p.waitForTimeout(600);
  await p.waitForTimeout(800); await p.screenshot({ path: pre + '-c2-gestures.png' });
  await drag1(150, 20); await p.waitForTimeout(300);                   // turn it, so the put-back has to turn it home too
  await startRec();
  await p.click('#btn-back'); await p.waitForTimeout(450);
  await p.screenshot({ path: pre + '-c2b-putback.png' });
  await p.waitForTimeout(1000);
  const recBack = await stopRec();
  R.back = analyse(recBack, 'back');
  // the put-back must end exactly where the lift started (in the facade slot)
  R.backEndsInSlotMm = R.lift.first && R.back.last ? +(1000 * Math.hypot(...R.lift.first.map((v, i) => v - R.back.last[i]))).toFixed(2) : null;
  R.heroVisibleAfterBack = await p.evaluate(() => FE.world.scene3d.group.getObjectByName('hero:pilaster').visible);
  R.progressAfterPilaster = await p.textContent('#progress-text');
  R.backToFacade = !(await p.evaluate(() => FE.world.scene3d.faded)) && !(await p.$('#btn-recenter')) && await p.isVisible('#btn-restart');
  await p.screenshot({ path: pre + '-c3-back.png' });

  // ---- arches: grid, focus, swap, back to all ----
  const a = (await dots()).find(d => d.id === 'arch');
  await p.mouse.click(a.x, a.y);
  await p.waitForFunction(() => FE.view && FE.view.isArches, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  R.archHint = await p.waitForSelector('#tip:not([hidden])', { timeout: 10000 }).then(() => p.textContent('#tip')).catch(() => null);
  await p.screenshot({ path: pre + '-c4-arch-grid.png' });
  await tapAt(cx + vp.width * 0.2, cy - vp.height * 0.08); await p.waitForTimeout(1500);   // top-right = Pointed
  R.focused1 = await p.textContent('#element-title');
  await p.screenshot({ path: pre + '-c5-arch-pointed.png' });
  R.othersHidden = await p.evaluate(() => FE.world.scene.children.some((o) => o.isGroup) && FE.view.root.children.filter((o) => o.isGroup && o.visible).length === 1);
  await tapAt(cx, cy + vp.height * 0.12); await p.waitForTimeout(800);    // tapping where Rounded was: nothing happens (hidden)
  R.stillPointed = await p.textContent('#element-title');
  await p.click('#btn-all-arches'); await p.waitForTimeout(1200);         // all 3 + frame come back
  R.allBack = await p.evaluate(() => FE.view.root.children.filter((o) => o.isGroup && o.visible).length);
  await tapAt(cx, cy + vp.height * 0.12); await p.waitForTimeout(1500);   // bottom-centre = Rounded
  R.focused2 = await p.textContent('#element-title');
  await drag1(-90, 30); R.archGesture = await g();
  await p.screenshot({ path: pre + '-c6-arch-rounded.png' });
  await p.click('#btn-all-arches'); await p.waitForTimeout(800);
  R.afterAllArches = await p.textContent('#element-title');
  await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 }); await p.waitForTimeout(300);
  R.progressAfterArches = await p.textContent('#progress-text');

  // ---- the other 3 elements open and close ----
  for (const id of ['tower', 'dome', 'brick']) {
    await p.evaluate((id) => FE.openElement(ELEMENTS.find(e => e.id === id)), id);
    await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 60000 }); await p.waitForTimeout(800);
    await p.screenshot({ path: `${pre}-c7-${id}.png` });
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 }); await p.waitForTimeout(300);
  }
  R.progressFinal = await p.textContent('#progress-text');
  R.toast = await p.textContent('#toast');
  await p.screenshot({ path: pre + '-c8-all-done.png' });
  R.errors = errs.filter(e => !/fonts\.g/.test(e));
  R.ok = R.stillMaxChangeMm < 1 && R.noRemovedButtons && R.gesturesOk && R.backToFacade && R.zoomMax <= 3.0001 && R.zoomMin >= 0.4999 &&
    R.backEndsInSlotMm < 1 && R.progressFinal.startsWith('5') && !R.errors.length;
  console.log(JSON.stringify(R, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v, 1));
  if (!R.ok) process.exitCode = 1;   // a wrong answer = the test fails
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
