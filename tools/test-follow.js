// Round 4 part 2: the model FOLLOWS THE PHONE (js/follow-rig.js). Serve the site on :8080 first.
// Usage: S=<folder with card.y4m> node tools/test-follow.js "Pixel 7" [gyro|fakeroom|xr] [A,B,C,D]
//   gyro = camera mode · fakeroom = pretend room AR (+ "Switch to camera mode") · xr = the real js/world-room.js on a stand-in AR system (tools/fake-xr.js)
// A. turned 180°, tilted 60° up / down, straight at the floor / ceiling and past it (and moved 2 m in room AR): within 5 % of the
//    middle after 1 s, never flips, no bounce, never seen from more than ~20° above / below; phone still = 0 mm in 5 s (trembling: less than 1 pixel)
// B. a finger on the picture: the model waits, comes along when the phone turns far, glides back
// C. drag = turn, pinch = zoom to the fingers; neither ever opens a dot; zoomed + turned: nothing comes through the screen
// D. the element view follows too; opened on a turned facade it faces you, and Back ends exactly in its slot
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp', DEV = process.argv[2] || 'Pixel 7', MODE = process.argv[3] || 'gyro', ONLY = (process.argv[4] || 'A,B,C,D').split(',');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[DEV], permissions: ['camera'] });
  if (MODE === 'xr') await ctx.addInitScript(require('./fake-xr.js'));
  const p = await ctx.newPage(), errs = [], R = {}, pre = `${S}/follow-${DEV.replace(/\W/g, '')}-${MODE}`;
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const vp = p.viewportSize(), cx = vp.width / 2, cy = vp.height / 2;
  if (MODE === 'xr') {
    await p.goto('http://localhost:8080/?debug&autostart');
    await p.waitForSelector('#btn-explore', { state: 'visible', timeout: 60000 }); await p.click('#btn-explore');
  } else await p.goto('http://localhost:8080/?debug&skip' + (MODE === 'fakeroom' ? '&fakeroom' : ''));
  await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 60000 }); await p.addStyleTag({ content: '.debug-log{display:none!important}' });
  await p.waitForTimeout(1200);
  R.mode = await p.evaluate(() => FE.world.mode);
  const cdp = await ctx.newCDPSession(p);
  const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });

  await p.evaluate((xr) => {
    const T = FE.THREE, V = (x, y, z) => new T.Vector3(x, y, z), D = Math.PI / 180;
    const st = (window.ST = { yaw: 0, tilt: 0, roll: 0, x: 0, z: 0, shake: 0, noMotion: false });
    const eu = new T.Euler(), q = new T.Quaternion(), base = FE.world.camera.position.clone();
    const send = () => {
      if (!window.FE || !FE.world) return;                            // switching room AR ↔ camera mode
      const s = st.shake * D, yaw = st.yaw * D + (Math.random() - 0.5) * s, tilt = st.tilt * D + (Math.random() - 0.5) * s;
      if (xr) { q.setFromEuler(eu.set(tilt, yaw, st.roll * D, 'YXZ')); PHONE.q = q.toArray(); PHONE.p = [st.x + (Math.random() - 0.5) * st.shake * 0.02, 0, st.z]; return; }
      window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: yaw / D, beta: 90 + tilt / D, gamma: 0 }));
      FE.world.camera.position.set(base.x + st.x, base.y, base.z + st.z); FE.world.camera.updateMatrixWorld();
    };
    setInterval(send, 16); send();
    /* go to a new pose in `ms`, at an even speed, like a hand would */
    window.go = (to, ms) => new Promise((ok) => { const from = { ...st }, t0 = performance.now(); const f = () => { const k = Math.min(1, (performance.now() - t0) / ms); for (const n in to) st[n] = from[n] + (to[n] - from[n]) * k; send(); k < 1 ? setTimeout(f, 8) : ok(); }; f(); });
    /* where is the model (facade or element) on the screen, how is it turned */
    window.look = () => {
      const w = FE.world, c = w.camera, rig = w.scene3d.rig.group; c.updateMatrixWorld();
      const o = FE.view ? V(...FE.view.holderWorld().find((h) => h.visible).pos) : w.scene3d.group.getWorldPosition(V());
      const n = o.clone().project(c), Q = rig.getWorldQuaternion(new T.Quaternion());
      const up = V(0, 1, 0).applyQuaternion(Q), cam = V().setFromMatrixPosition(c.matrixWorld), loc = rig.worldToLocal(cam.clone());
      return { t: performance.now(), x: n.x / 2 * 100, y: n.y / 2 * 100, behind: n.z > 1, up: up.y, side: Math.abs(V(1, 0, 0).applyQuaternion(Q).y), from: Math.asin(loc.y / loc.length()) / D, about: Math.atan2(loc.x, loc.z) / D, pos: o.toArray(), rig: [...rig.position.toArray(), ...rig.quaternion.toArray()] };
    };
    window.rec = null; const loop = () => { if (window.rec) rec.push(look()); requestAnimationFrame(loop); }; requestAnimationFrame(loop);
  }, MODE === 'xr');

  /* move the phone, then look: 1 s later in the middle? while moving: any flip, bounce or view from too high / low? */
  const move = async (name, to, ms) => {
    const r = await p.evaluate(async ([to, ms]) => {
      rec = []; const xy = (s) => Math.hypot(s.x, s.y);
      await go(to, ms); const t = performance.now(); await new Promise((r) => setTimeout(r, 1000)); const end = look(), all = rec; rec = null;
      const after = all.filter((s) => s.t >= t), off = after.map(xy); let back = 0;
      for (let i = 1; i < after.length; i++) if (!after[i].behind && !after[i - 1].behind) back = Math.max(back, off[i] - off[i - 1]);          // further away again after the phone has stopped = a bounce
      return { offPct: +Math.max(Math.abs(end.x), Math.abs(end.y)).toFixed(2), behind: end.behind, minUp: +Math.min(...all.map((s) => s.up)).toFixed(2), sideways: +Math.max(...all.map((s) => s.side)).toFixed(3),
        seenFrom: +Math.max(...after.slice(-3).map((s) => Math.abs(s.from))).toFixed(1), facingEnd: +Math.abs(end.about).toFixed(1), bouncePct: +back.toFixed(2), frames: all.length };
    }, [to, ms]);
    r.ok = !r.behind && r.offPct < 5 && r.minUp > (/^past|level|Turned/.test(name) ? -0.1 : 0) && r.sideways < 0.02 && r.seenFrom < 21.5 && r.facingEnd < 3 && r.bouncePct < 0.7;
    return (R[name] = r);
  };
  const still = (shake, secs = 5) => p.evaluate(async ([shake, secs]) => {
    ST.shake = shake; await new Promise((r) => setTimeout(r, 1800)); const a = look(); let mm = 0, turn = 0;
    const end = performance.now() + secs * 1000; while (performance.now() < end) { await new Promise((r) => requestAnimationFrame(r)); const s = look(); mm = Math.max(mm, 1000 * Math.hypot(...s.pos.map((v, i) => v - a.pos[i]))); turn = Math.max(turn, ...s.rig.slice(3).map((v, i) => Math.abs(v - a.rig[i + 3]))); }
    ST.shake = 0; return { mm: +mm.toFixed(4), turn: +turn.toFixed(6), ok: shake ? mm < 4 /* under 1 pixel */ : mm === 0 && turn === 0 };
  }, [shake, secs]);

  if (ONLY.includes('A')) {
    R.start = await p.evaluate(() => { const s = look(); return { offPct: +Math.max(Math.abs(s.x), Math.abs(s.y)).toFixed(2), ok: Math.max(Math.abs(s.x), Math.abs(s.y)) < 1 }; });
    await p.screenshot({ path: pre + '-1-start.png' });
    await move('turn180', { yaw: 180 }, 700); await move('turn180atOnce', { yaw: 0 }, 1);
    await move('up60', { tilt: 60 }, 500); await p.screenshot({ path: pre + '-2-up60.png' });
    await move('down60', { tilt: -60 }, 800); await p.screenshot({ path: pre + '-3-down60.png' });
    await move('floor', { tilt: -90 }, 300); await move('pastFloor', { tilt: -110 }, 300); await move('floorTurned', { tilt: -88, yaw: 100 }, 500);
    await move('ceiling', { tilt: 90 }, 900); await move('pastCeiling', { tilt: 112 }, 300); await move('level', { tilt: 0, yaw: 0 }, 700);
    if (MODE === 'xr') { await move('onItsSide', { roll: 88 }, 500); R.onItsSide.ok = !R.onItsSide.behind && R.onItsSide.offPct < 5 && R.onItsSide.minUp > 0; await move('uprightAgain', { roll: 0 }, 500); }
    if (MODE !== 'gyro') { await move('walk2m', { x: 2 }, 1200); await move('walkBack', { x: 0, z: -2 }, 1200); await move('home', { z: 0 }, 1200); }
    R.stillNoTouch = await still(0); R.stillTrembling = await still(0.25, 3);
  }
  if (ONLY.includes('B')) {
    const q = {};
    q.waits = await (async () => { await touch('touchStart', [[cx, cy + 120]]); return p.evaluate(async () => { const a = look(); await go({ yaw: 6 }, 300); await new Promise((r) => setTimeout(r, 500)); const s = look(); return { movedMm: +(1000 * Math.hypot(...s.pos.map((v, i) => v - a.pos[i]))).toFixed(2), offPct: +s.x.toFixed(1) }; }); })();
    q.far = await p.evaluate(async () => { await go({ yaw: 60 }, 800); await new Promise((r) => setTimeout(r, 900)); const s = look(), c = FE.world.camera, a = c.getWorldDirection(new FE.THREE.Vector3()).angleTo(new FE.THREE.Vector3(...s.pos).sub(new FE.THREE.Vector3().setFromMatrixPosition(c.matrixWorld))); return +(a * 180 / Math.PI).toFixed(1); });
    await touch('touchEnd', []);
    q.backAfter1s = await p.evaluate(async () => { rec = []; await new Promise((r) => setTimeout(r, 1000)); const all = rec; rec = null; const st = all.map((s) => Math.abs(s.x)); return { offPct: +st.at(-1).toFixed(2), firstStepPct: +(st[0] - st[1]).toFixed(2), biggestStepPct: +Math.max(...st.slice(1).map((v, i) => st[i] - v)).toFixed(1), bounce: st.slice(1).some((v, i) => v > st[i] + 0.3) }; });
    q.ok = q.waits.movedMm < 0.01 && Math.abs(q.waits.offPct) > 5 && q.far < 11.5 && q.backAfter1s.offPct < 5 && !q.backAfter1s.bounce && !(await p.evaluate(() => !!FE.view));
    // a button is not the picture: the model keeps following
    const bb = await p.locator('#btn-mute').boundingBox(); await p.mouse.move(bb.x + 5, bb.y + 5); await p.mouse.down(); q.buttonHolds = await p.evaluate(() => FE.world.scene3d.rig.finger); await p.mouse.up(); q.ok = q.ok && !q.buttonHolds;
    await p.evaluate(() => go({ yaw: 0 }, 200)); await p.waitForTimeout(900); R.finger = q;
  }
  const dots = () => p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height]);
  const opened = async () => { await p.waitForTimeout(500); return p.evaluate(() => !!FE.view || !document.getElementById('element-ui').hidden); };
  const s3 = () => p.evaluate(() => { const s = FE.world.scene3d; return { zoom: +s.zoom.toFixed(3), turn: +(s.turn * 180 / Math.PI).toFixed(1), at: s.group.position.toArray().map((v) => +v.toFixed(3)) }; });
  const pinch = async (m0, d0, m1, d1, n = 8) => { const at = (i) => { const k = i / n, x = m0[0] + (m1[0] - m0[0]) * k, y = m0[1] + (m1[1] - m0[1]) * k, d = d0 + (d1 - d0) * k; return [[x, y - d], [x, y + d]]; }; await touch('touchStart', at(0)); for (let i = 1; i <= n; i++) await touch('touchMove', at(i)); await touch('touchEnd', []); };
  const drag = async (pts) => { await touch('touchStart', [pts[0]]); for (const q of pts.slice(1)) await touch('touchMove', [q]); await touch('touchEnd', []); };
  const zoomOut = async () => { for (let i = 0; i < 2; i++) await pinch([cx, cy], 170, [cx, cy], 25); await p.waitForTimeout(350); };
  if (ONLY.includes('C')) {
    const q = {}; let d = (await dots()).find((x) => x.id === 'pilaster');
    await drag([[d.x, d.y], [d.x + 40, d.y], [d.x + 80, d.y + 4]]); q.dragFromDot = !(await opened()); q.turned = (await s3()).turn;
    await drag([[d.x, d.y], [d.x - 40, d.y], [d.x - 80, d.y]]); await p.waitForTimeout(350);
    d = (await dots()).find((x) => x.id === 'pilaster');
    await drag([[d.x, d.y], [d.x + 60, d.y], [d.x + 30, d.y], [d.x, d.y]]); q.dragBackToDot = !(await opened()); q.turnBack = (await s3()).turn;
    // the tap of room AR (`select`) can come just before or just after the page hears that the finger was lifted
    await touch('touchStart', [[d.x, d.y]]); await touch('touchMove', [[d.x + 40, d.y]]); await touch('touchMove', [[d.x, d.y]]);
    const tapNow = () => p.evaluate(() => { const w = FE.world, T = FE.THREE, o = new T.Vector3().setFromMatrixPosition(w.camera.matrixWorld), g = w.scene3d.group, dot = ELEMENTS.findIndex((e) => e.id === 'pilaster'); const [sp] = w.scene3d.screenPositions(w.camera, 2, 2).filter((x) => x.id === 'pilaster'); const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(sp.x - 1, 1 - sp.y), w.camera); FE.tapDot(r.ray.origin, r.ray.direction); });
    await tapNow(); q.selectBeforeLift = !(await opened()); await touch('touchEnd', []); await tapNow(); q.selectAfterLift = !(await opened());
    await p.waitForTimeout(350);
    // zoom to the right tower's dot: it stays under the fingers
    d = (await dots()).reduce((a, x) => (x.x > a.x ? x : a)); const m = [d.x, d.y];
    await pinch(m, 40, m, 120); q.pinchOpens = await opened(); let d2 = (await dots()).find((x) => x.id === d.id); q.zoom = (await s3()).zoom; q.underFingersPx = +Math.hypot(d2.x - m[0], d2.y - m[1]).toFixed(1);
    await p.screenshot({ path: pre + '-4-zoomed-tower.png' });
    // slide with both fingers: the other tower can be reached
    for (let i = 0; i < 6; i++) await pinch([cx - 130, cy], 60, [cx + 130, cy], 60, 5);
    const l = (await dots()).reduce((a, x) => (x.x < a.x ? x : a)); q.leftmostDotX = Math.round(l.x); q.leftReach = l.x > 15 && l.x < vp.width - 15;
    await p.waitForTimeout(350); await touch('touchStart', [[l.x, l.y]]); await touch('touchEnd', []); q.tapOpensZoomed = await p.waitForFunction((id) => FE.view && FE.view.phase === 'open' && document.getElementById('element-title').textContent === ELEMENTS.find((e) => e.id === id).name, l.id, { timeout: 20000 }).then(() => true, () => false);
    q.modelCentred = await p.evaluate(() => { const s = look(); return +Math.max(Math.abs(s.x), Math.abs(s.y)).toFixed(2); });
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 20000 });
    await zoomOut(); const z1 = await s3(); q.backAt1 = z1; await pinch([cx - 60, cy], 60, [cx + 90, cy + 60], 60); q.slideAt1 = (await s3()).at;
    // ×4 and turned sideways: nothing in front of the phone's nose
    await pinch([cx, cy], 30, [cx, cy], 200); q.zoomMax = (await s3()).zoom; q.nearest = 9;
    for (let i = 0; i < 8; i++) { await drag([[cx - 60, cy], [cx, cy], [cx + 60, cy]]); const n = await p.evaluate(() => { const s = FE.world.scene3d, b = new FE.THREE.Vector3(), W = s.width / 2, H = s.height / 2, D = s.depth / 2, c = FE.world.camera; let m = 9; s.group.updateWorldMatrix(true, false); for (const x of [-W, 0, W]) for (const y of [-H, H]) for (const z of [-D, D]) m = Math.min(m, -c.worldToLocal(s.group.localToWorld(b.set(x, y, z))).z); return m; }); q.nearest = Math.min(q.nearest, +n.toFixed(2)); }
    await p.screenshot({ path: pre + '-5-turned-x4.png' }); await p.waitForTimeout(350); await zoomOut();
    if (MODE === 'xr') {       // room AR "loses" a finger: 5 s later a tap opens a dot again
      await p.evaluate(() => { FE.world.scene3d.turnBy(-FE.world.scene3d.turn); LOSE_FINGER(); }); await p.waitForTimeout(5300);
      const c = (await dots()).find((x) => x.id === 'pilaster'); await touch('touchStart', [[c.x, c.y]]); await touch('touchEnd', []);
      q.tapAfterLostFinger = await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 20000 }).then(() => true, () => false);
      if (q.tapAfterLostFinger) { await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 20000 }); }
    }
    const zero = (a) => Math.abs(a[0]) < 1e-6 && Math.abs(a[1]) < 1e-6;
    q.ok = q.dragFromDot && q.dragBackToDot && q.selectBeforeLift && q.selectAfterLift && Math.abs(q.turned) > 20 && !q.pinchOpens && q.zoom > 2.5 && q.underFingersPx < 8 && q.leftReach && q.tapOpensZoomed && q.modelCentred < 5 && z1.zoom === 1 && zero(z1.at) && zero(q.slideAt1) && q.zoomMax === 4 && q.nearest > 0.5 && q.tapAfterLostFinger !== false;
    R.fingersOnFacade = q;
  }
  if (ONLY.includes('D')) {
    const q = {}; await p.evaluate(() => FE.world.scene3d.turnBy(0.7 - FE.world.scene3d.turn)); await p.waitForTimeout(300); await p.screenshot({ path: pre + '-6-turned.png' });
    await p.evaluate(() => FE.openElement(ELEMENTS.find((e) => e.id === 'tower'))); await p.waitForFunction(() => FE.view, null, { timeout: 60000 });
    q.liftFromSlotMm = await p.evaluate(() => { const v = FE.view, h = v.holderWorld()[0].pos, s = v.homeWorld(); return v.phase === 'lift' ? +(1000 * Math.hypot(...h.map((x, i) => x - s[i]))).toFixed(0) : null; });
    await p.waitForFunction(() => FE.view.phase === 'open', null, { timeout: 60000 }); await p.waitForTimeout(900); q.yaw = await p.evaluate(() => FE.view.gestureState().yaw); await p.screenshot({ path: pre + '-7-element.png' });
    await move('elementTurn180', { yaw: 180 }, 700); await move('elementDown60', { tilt: -60 }, 600); await p.screenshot({ path: pre + '-8-element-down60.png' }); q.tilt = await p.evaluate(() => FE.view.modelTilt());
    await move('elementUp60', { tilt: 60 }, 900); if (MODE !== 'gyro') await move('elementWalk2m', { x: 2 }, 1000);
    await move('elementLevel', { tilt: 0, yaw: 0, x: 0 }, 900); R.elementStill = await still(0, 5);
    // Back while the phone keeps turning: ends in the slot of the turned facade
    q.backEndMm = await p.evaluate(async () => { const v = FE.view; go({ yaw: 40 }, 700); document.getElementById('btn-back').click(); let last = null; while (FE.view) { const h = v.phase === 'back' || v.phase === 'closed' ? [v.phase, v.holderWorld()[0].pos, v.homeWorld()] : null; if (h) last = h; await new Promise((r) => requestAnimationFrame(r)); } return last ? +(1000 * Math.hypot(...last[1].map((x, i) => x - last[2][i]))).toFixed(1) : null; });
    q.turnKept = (await s3()).turn; q.heroBack = await p.evaluate(() => FE.world.scene3d.group.getObjectByName('hero:tower').visible); q.leftOver = await p.evaluate(() => FE.world.scene3d.rig.group.children.length);
    // switch room AR → camera mode in Snap: zoom and turn stay, in the middle
    if (MODE === 'fakeroom') {
      await pinch([cx, cy], 60, [cx, cy], 110); await p.waitForTimeout(400); const a = await s3();
      await p.click('#btn-snap'); await p.waitForSelector('#btn-snap-switch', { state: 'visible' }); await p.click('#btn-snap-switch'); await p.waitForFunction(() => FE.world && FE.world.mode === 'gyro', null, { timeout: 30000 }); await p.waitForTimeout(700); const c = await s3();
      const o = await p.evaluate(() => { const s = FE.world.scene3d, n = s.rig.group.position.clone().project(FE.world.camera); return Math.max(Math.abs(n.x), Math.abs(n.y)) * 50; }); q.switched = { a, c, offPct: +o.toFixed(2), ok: a.zoom === c.zoom && a.turn === c.turn && o < 1 };
      await p.click('#btn-snap-close'); await p.waitForFunction(() => FE.world && FE.world.mode === 'room', null, { timeout: 30000 }); await p.waitForTimeout(500); const e = await s3(); q.switched.ok = q.switched.ok && e.zoom === a.zoom && e.turn === a.turn;
    }
    q.ok = Math.abs(q.yaw) < 1e-6 && q.tilt < 1e-3 && q.backEndMm !== null && q.backEndMm < 1 && Math.abs(q.turnKept - 40.1) < 0.5 && q.heroBack && q.leftOver === 3 && (!q.switched || q.switched.ok);
    R.element = q;
  }
  R.noRecenter = !(await p.$('#btn-recenter')); R.errors = errs;
  const bad = Object.entries(R).filter(([, v]) => v && v.ok === false).map(([k]) => k); if (!R.noRecenter) bad.push('noRecenter'); if (errs.length) bad.push('errors');
  for (const [k, v] of Object.entries(R)) console.log(k.padEnd(16), JSON.stringify(v));
  console.log(bad.length ? 'FAILED: ' + bad.join(', ') : `ALL OK (${DEV}, ${MODE})`);
  await b.close(); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('FAIL', e.stack.slice(0, 600)); process.exit(1); });
