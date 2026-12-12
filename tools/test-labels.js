// Checks the 2D labels (js/labels2d.js): nothing overlaps, leader lines never cross,
// list mode when there is no room, calm side changes while turning the model.
// Covers all 7 models in the AR element view (gyro mode) and on ?models.
// Serve the site on :8080 first.
// Usage: S=<screenshot folder> node tools/test-labels.js "Pixel 7" pixel
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';

const ELEMENTS_NAMES = ['horseshoe', 'pointed', 'rounded'];
const OVER = 1;   // px of overlap we tolerate (rounding)
const rect = (r) => r && { x0: r.x, y0: r.y, x1: r.x + r.width, y1: r.y + r.height };
const hit = (a, b) => a && b && Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > OVER && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > OVER;
function segCross(a, b, c, d) {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return o(c, d, a) * o(c, d, b) < -1e-6 && o(a, b, c) * o(a, b, d) < -1e-6;
}
function segHitsRect(p, q, r) {  // does segment p→q pass through rect r (sampled)
  for (let t = 0.02; t < 0.98; t += 0.02) {
    const x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
    if (x > r.x0 + 1 && x < r.x1 - 1 && y > r.y0 + 1 && y < r.y1 - 1) return true;
  }
  return false;
}

/* read the screen in the page: label boxes, lines, UI pieces */
const SNAP = (avoidSel) => {
  const vis = (e) => e && !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05;
  const r = (e) => { const b = e.getBoundingClientRect(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
  const labels = [...document.querySelectorAll('.l2-label')].filter((e) => vis(e) && +e.style.opacity > 0.5).map((e) => ({ t: e.querySelector('b').textContent, r: r(e) }));
  const lines = [...document.querySelectorAll('.l2-lines line')].filter((l) => +l.style.opacity > 0.5 && l.closest('.l2').style.display !== 'none')
    .map((l) => { const o = l.ownerSVGElement.getBoundingClientRect(); return ['x1', 'y1', 'x2', 'y2'].map((k, i) => +l.getAttribute(k) + (i % 2 ? o.y : o.x)); });
  const markers = [...document.querySelectorAll('.l2-marker')].filter((e) => vis(e) && +e.style.opacity > 0.5 && e.closest('.l2').style.display !== 'none').map((e) => ({ t: e.textContent, r: r(e) }));
  const list = [...document.querySelectorAll('.l2')].filter((e) => e.style.display !== 'none').map((e) => e.querySelector('.l2-list')).find(vis) || null;
  const avoid = avoidSel.map((s) => document.querySelector(s)).filter(vis).map((e) => ({ s: e.id || e.className, r: r(e) }));
  return { labels, lines, markers, list: vis(list) && +list.style.opacity > 0.5 ? r(list) : null, avoid };
};

function check(name, snap, modelRect, R) {
  const bad = [];
  const L = snap.labels.map((l) => ({ ...l, b: rect(l.r) }));
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hit(L[i].b, L[j].b)) bad.push(`label/label ${L[i].t} × ${L[j].t}`);
  for (const l of L) {
    for (const a of snap.avoid) if (hit(l.b, rect(a.r))) bad.push(`label/${a.s} ${l.t}`);
    if (modelRect && hit(l.b, modelRect)) bad.push(`label/model ${l.t}`);
  }
  const ln = snap.lines;
  for (let i = 0; i < ln.length; i++) for (let j = i + 1; j < ln.length; j++)
    if (segCross(ln[i].slice(0, 2), ln[i].slice(2), ln[j].slice(0, 2), ln[j].slice(2))) bad.push(`lines cross ${i}×${j}`);
  // a line must not run through another label
  ln.forEach((s, i) => L.forEach((l) => {
    const own = Math.abs(s[1] - (l.b.y0 + l.b.y1) / 2) < 1 && (Math.abs(s[0] - l.b.x0) < 1 || Math.abs(s[0] - l.b.x1) < 1);
    if (!own && segHitsRect(s.slice(0, 2), s.slice(2), l.b)) bad.push(`line ${i} through ${l.t}`);
  }));
  if (snap.list) for (const a of snap.avoid) if (hit(rect(snap.list), rect(a.r))) bad.push(`list/${a.s}`);
  // numbered markers must never overlap each other (nor the list or the UI pieces)
  const mk = snap.markers.map((m) => ({ ...m, b: rect(m.r) }));
  for (let i = 0; i < mk.length; i++) for (let j = i + 1; j < mk.length; j++) if (hit(mk[i].b, mk[j].b)) bad.push(`marker/marker ${mk[i].t} × ${mk[j].t}`);
  for (const m of mk) { if (snap.list && hit(m.b, rect(snap.list))) bad.push(`marker/list ${m.t}`); for (const a of snap.avoid) if (hit(m.b, rect(a.r))) bad.push(`marker/${a.s} ${m.t}`); }
  const mode = snap.list ? `list(${mk.length} markers)` : `cols(${L.length})`;
  R.push({ name, mode, ok: !bad.length, bad });
}

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const dev = devices[process.argv[2]] || devices['Pixel 7'];
  const ctx = await b.newContext({ ...dev, permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  const R = [];
  const avoid = ['#scale-chip', '#btn-mute', '#btn-snap', '.chip-title', '#explore-ui .progress', '#element-title', '#element-hint', '#element-ui .bottom-bar'];
  const modelRect = async () => { const s = await p.evaluate(() => FE.view.labelsState()); return s && s.model && { x0: s.model.x0, y0: s.model.y0, x1: s.model.x1, y1: s.model.y1 }; };

  // ---------- AR element view (gyro mode) ----------
  await p.goto('http://localhost:8080/?debug&skip&mode=gyro'); await p.addStyleTag({ content: '.debug-log{display:none!important}' });
  await p.waitForSelector('#explore-ui:not([hidden])', { state: 'attached', timeout: 120000 });
  await p.waitForTimeout(1200);
  const views = [['arch', 0], ['arch', 1], ['arch', 2], ['tower'], ['dome'], ['pilaster'], ['brick']];
  for (const [id, arch] of views) {
    if (!(id === 'arch' && arch > 0)) {
      await p.evaluate((id) => FE.openElement(ELEMENTS.find((e) => e.id === id)), id);
      await p.waitForFunction(() => FE.view, null, { timeout: 60000 });
    }
    if (id === 'arch') await p.evaluate((i) => FE.view.focus(i), arch);
    const name = id === 'arch' ? ELEMENTS_NAMES[arch] : id;
    await p.waitForTimeout(2600);
    check(`AR ${name}`, await p.evaluate(SNAP, avoid), await modelRect(), R);
    await p.screenshot({ path: `${pre}-L-${name}.png` });
    // hint gone (after 4.5 s) → labels may use its space
    // zoomed in: labels must switch to the numbered list (or still fit)
    await p.evaluate(() => FE.view.pinch(2.6)); await p.waitForTimeout(1800);
    check(`AR ${name} zoomed`, await p.evaluate(SNAP, avoid), null, R);   // model may fill the screen: no model check
    await p.screenshot({ path: `${pre}-L-${name}-zoom.png` });
    // the user's Oppo case: model turned about 70° and zoomed in → markers bunch up, must still not overlap
    await p.evaluate(() => { FE.view.rotate(120, 0); FE.view.pinch(1.6); }); await p.waitForTimeout(2200);
    check(`AR ${name} turned+zoomed`, await p.evaluate(SNAP, avoid), null, R);
    await p.screenshot({ path: `${pre}-L-${name}-edge.png` });
    await p.evaluate(() => FE.view.resetView()); await p.waitForTimeout(1500);
    // turning slowly all the way round: count side changes (calm = few), and check a few moments
    if (['pilaster', 'dome', 'horseshoe'].includes(name)) {
      const changes = await p.evaluate(async () => {
        const sides = () => (FE.view.labelsState() || { labels: [] }).labels.map((l) => l.side);
        let last = sides(), n = 0;
        for (let k = 0; k < 120; k++) {          // 120 × 3° = 360° in ~6 s, with small back-and-forth wobble
          FE.view.rotate(k % 10 < 7 ? 5.2 : -2.6, 0);
          await new Promise((r) => setTimeout(r, 50));
          const s = sides(); s.forEach((v, i) => { if (v && last[i] && v !== last[i]) n++; }); last = s;
        }
        return n;
      });
      await p.waitForTimeout(1500);
      check(`AR ${name} turned`, await p.evaluate(SNAP, avoid), await modelRect(), R);
      R[R.length - 1].sideChanges = changes;
      await p.screenshot({ path: `${pre}-L-${name}-turned.png` });
      await p.evaluate(() => FE.view.resetView());
    }
    if (!(id === 'arch' && arch < 2)) { await p.click('#btn-back'); await p.waitForTimeout(1000); }
  }

  // ---------- ?models page ----------
  for (const id of ['horseshoe', 'pointed', 'rounded', 'tower', 'dome', 'pilaster', 'brick']) {
    await p.goto(`http://localhost:8080/?models=${id}&labels`);
    await p.waitForFunction(() => window.PV && PV.ready, null, { timeout: 120000 }); await p.waitForTimeout(2200);
    const mr = await p.evaluate(() => { const s = PV.labels && PV.labels.state(); const o = document.querySelector('.pv-3d').getBoundingClientRect();
      return s && s.model && { x0: s.model.x0 + o.x, y0: s.model.y0 + o.y, x1: s.model.x1 + o.x, y1: s.model.y1 + o.y }; });
    check(`models ${id}`, await p.evaluate(SNAP, ['.pv-tools', '.pv-tabs']), mr, R);
    await p.screenshot({ path: `${pre}-M-${id}.png` });
  }

  // ---------- fixed case: 4 points almost on top of each other, model fills the screen ----------
  // (like markers 2 + 4 on the turned Pointed Arch): list mode, and the markers must be spread apart
  {
    const res = await p.evaluate(async () => {
      const THREE = await import('three'); const { createLabels2D } = await import('./js/labels2d.js');
      const layer = document.createElement('div'); layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:99';
      document.body.append(layer);
      const model = new THREE.Mesh(new THREE.BoxGeometry(10, 10, 1)); model.updateMatrixWorld(true);
      const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100); camera.position.set(0, 0, 7); camera.updateMatrixWorld();
      const pts = [[0, 0, 0.5], [0.02, 0.01, 0.5], [0.05, -0.02, 0.5], [-0.03, 0.03, 0.5]];
      const L = createLabels2D({ layer, labels: pts.map((point, i) => ({ title: 'Part ' + (i + 1), text: 'Short line.', point })) });
      L.setModel(model);
      for (let f = 0; f < 150; f++) { L.update(camera, 1 / 30, []); await new Promise((r) => requestAnimationFrame(r)); }
      const st = L.state();
      const rects = [...layer.querySelectorAll('.l2-marker')].map((e) => e.getBoundingClientRect());
      return { mode: st.mode, rects: rects.map((b) => [b.x, b.y, b.width, b.height]) };
    });
    const bad = [];
    const rs = res.rects.map(([x, y, w, h]) => ({ x0: x, y0: y, x1: x + w, y1: y + h }));
    for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) if (hit(rs[i], rs[j])) bad.push(`marker ${i + 1} × ${j + 1}`);
    if (res.mode !== 'list') bad.push('expected list mode, got ' + res.mode);
    R.push({ name: 'bunched markers', mode: res.mode, ok: !bad.length, bad });
    await p.screenshot({ path: `${pre}-L-bunched-markers.png` });
  }

  for (const r of R) console.log(`${r.ok ? 'OK  ' : 'FAIL'} ${r.name.padEnd(24)} ${r.mode}${r.sideChanges != null ? ' sideChanges=' + r.sideChanges : ''} ${r.bad.join('; ')}`);
  console.log('errors:', JSON.stringify(errs.filter((e) => !/fonts\.g/.test(e))));
  await b.close();
  process.exit(R.every((r) => r.ok) ? 0 : 2);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });

