// PLACEMENT (replaces Float / Floor): the element model stands on the floor and is moved like the facade.
// Serve the site on :8080 first. Uses the fake camera (card.y4m).
// Pretend room AR (?fakeroom=cam): after the lift the model stands on the floor (no second drop); Move → ring →
// floor tap → model at that spot, on the floor, facing the phone; Move → Cancel = unchanged; Place here = at the ring;
// Animate → parts in the air above the spot (never below the floor) + spin; Assemble → back on the floor;
// real size on the floor; Back from the moved spot ends in the facade slot (dot green); Snap photo + video.
// Gyro (?skip): stands on the virtual floor (y 0), no Move, Recenter brings it in front. Arches: focused arch on the floor.
// Usage: S=<folder with card.y4m> node tools/test-place.js "Pixel 7" pixel
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const step = (m) => process.stderr.write(`· ${m}\n`);

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[process.argv[2] || 'Pixel 7'], permissions: ['camera'] });
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  const R = {}; const errs = [];
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  const open = async (url) => {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.addInitScript(() => { window.FE_SNAP_LOG = []; });
    await p.goto(url);
    await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 180000 });
    await p.addStyleTag({ content: '.debug-log{display:none!important}' });
    await p.waitForTimeout(2500);
    return p;
  };
  const visible = (p, sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; let n = e; while (n) { if (n.hidden) return false; n = n.parentElement; } const r = e.getBoundingClientRect(); return getComputedStyle(e).display !== 'none' && r.width > 0; }, sel);
  const hold = async (p, sel, ms) => { const bb = await p.locator(sel).boundingBox(); await p.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2); await p.mouse.down(); await p.waitForTimeout(ms); await p.mouse.up(); };
  const st = (p) => p.evaluate(() => {
    const v = FE.view, h = v.holderWorld().find((x) => x.visible) || v.holderWorld()[0];
    const cam = new FE.THREE.Vector3().setFromMatrixPosition(FE.world.camera.matrixWorld);
    // does the root face the phone? (its +z points at the camera, in plan)
    const ry = v.rootYaw(), want = Math.atan2(cam.x - v.root.position.x, cam.z - v.root.position.z);
    return { bottom: +v.modelBottomWorld().toFixed(3), floor: +v.groundY.toFixed(3), x: +h.pos[0].toFixed(3), z: +h.pos[2].toFixed(3),
      faceErr: +Math.abs(Math.atan2(Math.sin(ry - want), Math.cos(ry - want))).toFixed(3), info: v.scaleInfo(), yaw: v.gestureState().yaw };
  });
  const openEl = async (p, id) => {
    await p.evaluate(() => { window.__b = []; const loop = () => { if (!window.__b) return; if (FE.view && FE.view.phase === 'open') window.__b.push(FE.view.modelBottomWorld()); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    await p.evaluate((id) => FE.openElement(ELEMENTS.find((e) => e.id === id)), id);
    await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 }); await p.waitForTimeout(2000);
    const tr = await p.evaluate(() => { const t = window.__b; window.__b = null; return t; });
    return +(Math.max(...tr) - Math.min(...tr)).toFixed(3);              // how much the bottom moved after the lift ended
  };

  /* ---------------- pretend room AR ---------------- */
  {
    const p = await open('http://localhost:8080/?debug&skip&fakeroom=cam');
    step('room: open tower');
    const A = {};
    A.driftAfterLift = await openEl(p, 'tower');
    A.start = await st(p);
    A.buttons = { move: await visible(p, '#btn-el-move'), recenter: await visible(p, '#btn-el-recenter'), modeToggle: await p.evaluate(() => !!document.getElementById('mode-toggle')) };
    await p.screenshot({ path: `${pre}-place-start.png` });
    // Move → floor tap
    step('room: Move → floor tap');
    await p.click('#btn-el-move'); await p.waitForTimeout(300);
    A.moving = { ring: await p.evaluate(() => FE.world.moving), moveBar: await visible(p, '#move-bar'), hint: await p.textContent('#move-hint'),
      elementBar: await visible(p, '#element-ui .bottom-bar'), gestures: await visible(p, '#gesture-layer') };
    const spot = await p.evaluate(() => { const c = FE.world.camera, P = new FE.THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
      const f = new FE.THREE.Vector3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new FE.THREE.Quaternion())); f.y = 0; f.normalize();
      const r = new FE.THREE.Vector3(-f.z, 0, f.x); return P.clone().addScaledVector(f, 2.6).addScaledVector(r, 0.7).setY(0).toArray().map((v) => +v.toFixed(3)); });
    await p.evaluate((s) => FE.world.simulateFloorTap(s), spot);
    await p.waitForTimeout(1200);
    A.spot = spot; A.placed = await st(p);
    A.afterPlaceUI = { elementBar: await visible(p, '#element-ui .bottom-bar'), moveBar: await visible(p, '#move-bar'), gestures: await visible(p, '#gesture-layer'), ring: await p.evaluate(() => FE.world.moving) };
    await p.screenshot({ path: `${pre}-place-moved.png` });
    // Move → Cancel: nothing moves
    step('room: Move → Cancel');
    await p.click('#btn-el-move'); await p.waitForTimeout(200); await p.click('#btn-move-cancel'); await p.waitForTimeout(800);
    A.afterCancel = await st(p);
    A.cancelUI = { elementBar: await visible(p, '#element-ui .bottom-bar'), ring: await p.evaluate(() => FE.world.moving) };
    // Move → Place here: at the ring (2 m straight ahead)
    step('room: Move → Place here');
    await p.click('#btn-el-move'); await p.waitForTimeout(200); await p.click('#btn-place'); await p.waitForTimeout(1200);
    A.ringSpot = await p.evaluate(() => { const c = FE.world.camera, P = new FE.THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
      const f = new FE.THREE.Vector3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new FE.THREE.Quaternion())); f.y = 0; f.normalize(); return P.addScaledVector(f, 2).toArray(); });
    A.atRing = await st(p);
    // back to the first spot for the rest
    await p.click('#btn-el-move'); await p.evaluate((s) => FE.world.simulateFloorTap(s), spot); await p.waitForTimeout(1000);
    // Animate: parts in the air above the spot, spin; Assemble: back on the floor
    step('room: Animate');
    await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
    await p.evaluate(() => { window.__m = Infinity; const loop = () => { if (window.__m === null) return; window.__m = Math.min(window.__m, FE.view.modelBottomWorld()); requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    await p.waitForTimeout(1200);
    A.apart = await st(p);
    A.apartCentre = await p.evaluate(() => { const bx = new FE.THREE.Box3().setFromObject(FE.view.root.children.find((c) => c.visible && c.userData.model)); const c = bx.getCenter(new FE.THREE.Vector3()); return [+c.x.toFixed(3), +c.z.toFixed(3)]; });
    await p.waitForTimeout(2000);
    A.spun = +Math.abs((await st(p)).yaw - A.apart.yaw).toFixed(3);
    await p.screenshot({ path: `${pre}-place-apart.png` });
    await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 }); await p.waitForTimeout(1200);
    A.minBottomWhileAnimated = +(await p.evaluate(() => { const m = window.__m; window.__m = null; return m; })).toFixed(3);
    A.assembled = await st(p);
    // real size: on the floor
    step('room: real size');
    for (let i = 0; i < 80; i++) await p.evaluate(() => FE.view.pinch(1.08));
    await p.waitForTimeout(2500);
    A.real = await st(p);
    await p.click('#btn-reset-view'); await p.waitForTimeout(1500);
    // Snap photo + video with the moved model (Animate during the recording)
    step('room: Snap');
    await p.click('#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(600);
    A.snapModeBtn = await p.evaluate(() => !!document.getElementById('btn-snap-mode'));
    await hold(p, '#btn-shutter', 80);
    await p.waitForFunction(() => FE.snap.state().preview === 'photo', null, { timeout: 30000 }).then(() => { A.photo = true; }).catch(() => { A.photo = false; });
    await p.screenshot({ path: `${pre}-place-photo.png` });
    await p.click('#btn-snap-retake'); await p.waitForTimeout(400);
    await p.click('#btn-snap-handsfree');
    await hold(p, '#btn-shutter', 80); await p.waitForTimeout(1500);
    await p.click('#btn-snap-animate'); await p.waitForTimeout(2000);
    A.recWhileAnim = await p.evaluate(() => FE.snap.recording && FE.view.animState !== 'assembled');
    await hold(p, '#btn-shutter', 80);
    await p.waitForFunction(() => FE.snap.state().preview === 'video', null, { timeout: 60000 }).then(() => { A.video = true; }).catch(() => { A.video = false; });
    await p.waitForTimeout(800);
    A.videoLog = await p.evaluate(() => { const v = FE_SNAP_LOG.filter((x) => x.video).at(-1); return v ? { method: v.method, ms: Math.round(v.ms), fileS: v.fileDuration } : null; });
    await p.click('#btn-snap-retake'); await p.click('#btn-snap-handsfree'); await p.click('#btn-snap-close'); await p.waitForTimeout(400);
    await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 });
    // Back from the moved spot: ends in the facade slot
    step('room: Back');
    const home = await p.evaluate(() => FE.view.homeWorld());
    await p.evaluate(() => { window.__last = null; const loop = () => { if (!FE.view) return; const h = FE.view.holderWorld()[0]; if (FE.view.phase === 'back') window.__last = h.pos; requestAnimationFrame(loop); }; requestAnimationFrame(loop); });
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
    const last = await p.evaluate(() => window.__last);
    A.backEndErr = +Math.hypot(last[0] - home[0], last[1] - home[1], last[2] - home[2]).toFixed(4);
    A.afterBack = await p.evaluate(() => ({ progress: document.getElementById('progress-text').textContent, bar: !document.getElementById('explore-bar').hidden }));
    A.ok = A.driftAfterLift <= 0.02 && near(A.start.bottom, A.start.floor, 0.01) && A.buttons.move && !A.buttons.recenter && !A.buttons.modeToggle &&
      A.moving.ring && A.moving.moveBar && /model/.test(A.moving.hint) && !A.moving.elementBar && !A.moving.gestures &&
      near(A.placed.x, spot[0], 0.02) && near(A.placed.z, spot[2], 0.02) && near(A.placed.bottom, 0, 0.01) && A.placed.faceErr < 0.01 &&
      A.afterPlaceUI.elementBar && !A.afterPlaceUI.moveBar && A.afterPlaceUI.gestures && !A.afterPlaceUI.ring &&
      near(A.afterCancel.x, A.placed.x, 0.005) && near(A.afterCancel.z, A.placed.z, 0.005) && A.cancelUI.elementBar && !A.cancelUI.ring &&
      Math.hypot(A.atRing.x - A.ringSpot[0], A.atRing.z - A.ringSpot[2]) < 0.02 && near(A.atRing.bottom, 0, 0.01) &&
      A.apart.bottom > 0.03 && A.minBottomWhileAnimated >= -0.001 && Math.hypot(A.apartCentre[0] - spot[0], A.apartCentre[1] - spot[2]) < 0.35 && A.spun > 0.3 &&
      near(A.assembled.bottom, 0, 0.01) && A.real.info.real && near(A.real.bottom, 0, 0.01) &&
      !A.snapModeBtn && A.photo && A.recWhileAnim && A.video && A.backEndErr < 0.01 && /^1 \//.test(A.afterBack.progress) && A.afterBack.bar;
    R.room = A;

    // arches in pretend room AR: the frame floats, the chosen arch stands on the floor
    step('room: arches');
    const B = {};
    await openEl(p, 'arch');
    B.frameRootAboveFloor = +(await p.evaluate(() => FE.view.root.position.y)).toFixed(3);
    await p.evaluate(() => FE.focusArch(1)); await p.waitForTimeout(2500);
    B.focused = await st(p);
    await p.click('#btn-el-move'); await p.evaluate((s) => FE.world.simulateFloorTap(s), spot); await p.waitForTimeout(1200);
    B.moved = await st(p);
    await p.screenshot({ path: `${pre}-place-arch.png` });
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
    B.ok = B.frameRootAboveFloor > 0.5 && near(B.focused.bottom, 0, 0.01) && near(B.moved.bottom, 0, 0.01) && near(B.moved.x, spot[0], 0.02) && near(B.moved.z, spot[2], 0.02);
    R.arches = B;
    await p.close();
  }

  /* ---------------- gyro (camera mode) ---------------- */
  {
    const p = await open('http://localhost:8080/?debug&skip');
    step('gyro: brick');
    const G = {};
    await openEl(p, 'brick');
    G.start = await st(p);
    G.buttons = { move: await visible(p, '#btn-el-move'), recenter: await visible(p, '#btn-el-recenter') };
    // turn the phone 90° to the left, then Recenter → in front again
    await p.evaluate(() => window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: 90, beta: 90, gamma: 0 })));
    await p.waitForTimeout(800);
    await p.click('#btn-el-recenter'); await p.waitForTimeout(1200);
    G.after = await st(p);
    G.angleToFront = await p.evaluate(() => { const c = FE.world.camera; const P = new FE.THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
      const f = new FE.THREE.Vector3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new FE.THREE.Quaternion())); f.y = 0; f.normalize();
      const h = FE.view.holderWorld()[0].pos; const d = new FE.THREE.Vector3(h[0] - P.x, 0, h[2] - P.z).normalize(); return +(Math.acos(Math.min(1, f.dot(d))) * 180 / Math.PI).toFixed(1); });
    await p.screenshot({ path: `${pre}-place-gyro.png` });
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
    G.ok = near(G.start.bottom, 0, 0.01) && !G.buttons.move && G.buttons.recenter && near(G.after.bottom, 0, 0.01) && G.after.faceErr < 0.01 && G.angleToFront < 12;
    R.gyro = G;
    await p.close();
  }
  R.errors = errs;
  R.allOK = R.room.ok && R.arches.ok && R.gyro.ok && !errs.length;
  console.log(JSON.stringify(R, null, 1));
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
