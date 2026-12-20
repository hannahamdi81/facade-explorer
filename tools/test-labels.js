// Checks the 3D labels (js/labels3d.js): cards + lines + dots that are PART OF THE MODEL.
// For every element (3 arches, tower, dome, pilaster, brick), in camera (gyro) mode:
//  - hidden during the lift-out and in the 3-arch frame, shown once the model is open
//  - cards never overlap each other or the model in the front view (card corners projected to the screen)
//  - back face present (a second plane turned 180°, same texture → readable from behind)
//  - after a full 360° turn + zoom: every card / dot has EXACTLY the same place relative to the model
//  - hidden while apart (Animate), back on Assemble; hidden in Snap (checked once)
//  - screenshots: front, side, back
// Then the ?models page: the same 3D labels, as children of the model.
// Serve the site on :8080 first.  Usage: S=<screenshot folder> node tools/test-labels.js "Pixel 7" pixel
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';

/* runs in the page: screen rects of the cards (front planes) + the model rect, and the label transforms relative to the model */
const MEASURE = () => {
  const THREE = FE.THREE, v = FE.view, grp = v.labelsGroup(), info = v.labelsInfo();
  if (!grp || !info) return null;
  const cam = FE.world.camera, W = innerWidth, H = innerHeight;
  cam.updateMatrixWorld(); grp.updateMatrixWorld(true);
  const proj = (p) => { const q = p.clone().project(cam); return [(q.x + 1) / 2 * W, (1 - q.y) / 2 * H]; };
  const rectOf = (pts) => { const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }; };
  const cards = info.labels.map((l) => {
    const m = l.front, g = m.geometry; g.computeBoundingBox();
    const b = g.boundingBox, pts = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) pts.push(proj(new THREE.Vector3(x, y, 0).applyMatrix4(m.matrixWorld)));
    return { title: l.title, side: l.side, r: rectOf(pts) };
  });
  // the model = every sibling of the label group (same parent "inner")
  const box = new THREE.Box3();
  for (const o of grp.parent.children) if (o !== grp && o.visible) box.expandByObject(o);
  const corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(proj(new THREE.Vector3(x, y, z)));
  // label transforms relative to the model's parent (= model space)
  const inv = grp.parent.matrixWorld.clone().invert();
  const rel = [];
  grp.traverse((o) => { if (o.isMesh) rel.push(...new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld).elements); });
  const back = info.labels.every((l) => l.back && l.back.material === l.front.material && Math.abs(Math.abs(l.back.rotation.y) - Math.PI) < 1e-6 && l.back.visible);
  return { visible: info.visible, cards, model: rectOf(corners), rel, local: info.labels.map((l) => [...l.card, ...l.dot]), back, n: info.labels.length };
};

const overlap = (a, b, pad = 0) => a.x0 < b.x1 - pad && b.x0 < a.x1 - pad && a.y0 < b.y1 - pad && b.y0 < a.y1 - pad;

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const dev = devices[process.argv[2]] || devices['Pixel 7'];
  const ctx = await b.newContext({ ...dev, permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  const R = [];
  const measure = () => p.evaluate(MEASURE);
  const turn = (rad) => p.evaluate(async (rad) => {           // turn by drag steps until the yaw has changed by rad
    const y0 = FE.view.gestureState().yaw; FE.view.rotate(10, 0); const k = (FE.view.gestureState().yaw - y0) / 10;
    let left = rad - 10 * k;
    while (Math.abs(left) > 1e-9) { const dx = Math.max(-40, Math.min(40, left / k)); FE.view.rotate(dx, 0); left -= dx * k; await new Promise((r) => requestAnimationFrame(r)); }
    return FE.view.gestureState().yaw - y0;
  }, rad);

  await p.goto('http://localhost:8080/?debug&skip&mode=gyro'); await p.addStyleTag({ content: '.debug-log{display:none!important}' });
  await p.waitForSelector('#explore-ui:not([hidden])', { state: 'attached', timeout: 120000 });
  await p.waitForTimeout(1200);
  const NAMES = ['horseshoe', 'pointed', 'rounded'];
  const views = [['arch', 0], ['arch', 1], ['arch', 2], ['tower'], ['dome'], ['pilaster'], ['brick']];
  for (const [id, arch] of views) {
    const name = id === 'arch' ? NAMES[arch] : id, r = { name };
    if (!(id === 'arch' && arch > 0)) {
      await p.evaluate((id) => FE.openElement(ELEMENTS.find((e) => e.id === id)), id);
      await p.waitForFunction(() => FE.view && FE.view.phase === 'lift', null, { timeout: 60000 }).catch(() => {});
      r.hiddenDuringLift = await p.evaluate(() => { const s = FE.view.labelsInfo(); return !s || !s.visible; });
      await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 60000 });
      if (id === 'arch') { await p.waitForTimeout(800); r.hiddenInFrame = await p.evaluate(() => { const s = FE.view.labelsInfo(); return !s || !s.visible; }); }
    }
    if (id === 'arch') await p.evaluate((i) => FE.view.focus(i), arch);
    await p.waitForFunction(() => { const s = FE.view.labelsInfo(); return s && s.visible; }, null, { timeout: 20000 }).catch(() => {});
    await p.waitForTimeout(1500);                                           // let it settle
    const m0 = await measure();
    r.labels = m0.n; r.shown = m0.visible; r.backFace = m0.back;
    // front view: no card overlaps another card or the model
    const bad = [];
    m0.cards.forEach((a, i) => { m0.cards.forEach((c, j) => { if (j > i && overlap(a.r, c.r)) bad.push(`${a.title} × ${c.title}`); });
      if (overlap(a.r, m0.model, 1)) bad.push(`${a.title} × model`); });
    r.overlaps = bad;
    const vw = await p.evaluate(() => innerWidth);
    r.cardPx = m0.cards.map((c) => Math.round(c.r.x1 - c.r.x0));            // card width on screen (readability)
    r.cardShare = +(Math.max(...r.cardPx) / vw).toFixed(3);                  // E2: about 1/5 of the screen
    r.cardShareOk = r.cardShare >= 0.17 && r.cardShare <= 0.23;
    r.onScreen = m0.cards.every((c) => c.r.x0 >= -2 && c.r.x1 <= vw + 2);
    r.spanPx = [Math.round(Math.min(...m0.cards.map((c) => c.r.x0))), Math.round(Math.max(...m0.cards.map((c) => c.r.x1))), vw];
    await p.screenshot({ path: `${pre}-L-${name}-front.png` });
    // side + back screenshots, then complete the full turn, then zoom: nothing moves relative to the model
    r.turned = +(await turn(Math.PI / 2)).toFixed(4); await p.waitForTimeout(600);
    await p.screenshot({ path: `${pre}-L-${name}-side.png` });
    r.turned += await turn(Math.PI / 2); await p.waitForTimeout(600);
    await p.screenshot({ path: `${pre}-L-${name}-back.png` });
    r.turned += await turn(Math.PI); r.turned = +r.turned.toFixed(4);
    await p.evaluate(() => FE.view.pinch(1.6)); await p.waitForTimeout(900);
    const m1 = await measure();
    r.maxRelChange = Math.max(...m0.rel.map((v, i) => Math.abs(v - m1.rel[i])));
    r.maxLocalChange = Math.max(...m0.local.flat().map((v, i) => Math.abs(v - m1.local.flat()[i])));
    await p.screenshot({ path: `${pre}-L-${name}-zoom.png` });
    await p.evaluate(() => FE.view.resetView()); await p.waitForTimeout(800);
    // Animate: hidden while apart, back on Assemble
    await p.evaluate(() => FE.view.toggleAnimate());
    await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
    r.hiddenApart = await p.evaluate(() => !FE.view.labelsInfo().visible);
    await p.evaluate(() => FE.view.toggleAnimate());
    await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 }); await p.waitForTimeout(400);
    r.backOnAssemble = await p.evaluate(() => FE.view.labelsInfo().visible);
    // Snap: hidden (once, on the pilaster)
    if (name === 'pilaster') {
      await p.click('#btn-snap'); await p.waitForFunction(() => FE.snap.isOpen, null, { timeout: 10000 }); await p.waitForTimeout(500);
      r.hiddenInSnap = await p.evaluate(() => !FE.view.labelsInfo().visible);
      await p.click('#btn-snap-close'); await p.waitForTimeout(600);
      r.backAfterSnap = await p.evaluate(() => FE.view.labelsInfo().visible);
    }
    r.ok = r.labels > 0 && r.cardShareOk && r.shown && r.backFace && !bad.length && r.onScreen && Math.abs(r.turned - 2 * Math.PI) < 1e-3 && r.maxRelChange < 1e-6 && r.maxLocalChange === 0 &&
      r.hiddenApart && r.backOnAssemble && r.hiddenDuringLift !== false && r.hiddenInFrame !== false && r.hiddenInSnap !== false && r.backAfterSnap !== false;
    R.push(r);
    if (!(id === 'arch' && arch < 2)) { await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 }); await p.waitForTimeout(300); }
  }

  // ---------- ?models page: the same 3D labels, children of the model ----------
  for (const id of ['horseshoe', 'pointed', 'rounded', 'tower', 'dome', 'pilaster', 'brick']) {
    await p.goto(`http://localhost:8080/?models=${id}&labels`);
    await p.waitForFunction(() => window.PV && PV.ready, null, { timeout: 120000 }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => { const L = PV.labels; return { name: 'models ' + PV.stats.id, labels: L ? L.info().length : 0, childOfModel: !!L && L.group.parent === PV.model }; });
    r.ok = r.labels > 0 && r.childOfModel;
    await p.screenshot({ path: `${pre}-M-${id}.png` });
    R.push(r);
  }

  const errors = errs.filter((e) => !/fonts\.g/.test(e));
  for (const r of R) console.log(JSON.stringify(r));
  console.log(`${R.filter((r) => r.ok).length}/${R.length} ok · errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  await b.close();
  process.exit(R.every((r) => r.ok) && !errors.length ? 0 : 1);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
