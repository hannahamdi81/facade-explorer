// Tests the FULL 3D FACADE (Prompt 2 / Facade v1) on the ?models page. Serve the site on :8080 first.
// Checks: builds, all pieces present, overall width/height vs the drawing, tower doors at the corridor ends,
// the 5 dots inside their element, dots keep a minimum size when far away, triangle + draw-call budget.
// Screenshots: front view (compare with the front elevation), corner view, person for scale.
// Usage: S=<screenshot folder> node tools/test-facade.js
const { chromium } = require('playwright');
const S = process.env.S || '/tmp';
const BUDGET = { triangles: 100000, drawCalls: 60 };          // whole facade, Oppo A78 target
const DRAWING = { width: 77.65, widthTol: 0.6, peak: 29.433, peakTol: 0.05 };   // tower cornice to cornice; street → spire tip
const MUST = ['towerLeft', 'towerRight', 'domeLeft', 'domeRight', 'pilaster', 'pinnacleLeft', 'pinnacleRight',
  'corridorLeft', 'corridorRight', 'parapetLeft', 'parapetRight', 'mouldingsLeft', 'mouldingsRight', 'plinthLeft', 'plinthRight',
  'roof', 'base', 'frontRange'];
const COUNTS = { horseshoe: 12, rounded: 6, pointed: 4 };
// which piece each dot must sit on (the anchor must be inside that piece's box, 0.6 m margin)
const DOT_ON = { arch: /^wingLeft\/rounded2$/, tower: /^towerLeft$/, dome: /^domeRight$/, pilaster: /^pilaster$/, brick: /^wingRight\// };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: 1400, height: 900 } }); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const R = {};
  const t0 = Date.now();
  await p.goto('http://localhost:8080/?models=facade');
  await p.waitForFunction(() => window.PV && PV.ready && PV.stats && PV.stats.id === 'facade', null, { timeout: 240000 });
  R.buildSeconds = +((Date.now() - t0) / 1000).toFixed(1);
  const info = await p.evaluate(() => {
    const u = PV.model.userData;
    return { pieces: u.pieces, corridor: u.corridor, towerCentreZ: u.towerCentreZ, timings: u.timings, stats: PV.stats,
      anchors: ELEMENTS.map((e) => ({ id: e.id, anchor: e.anchor })) };
  });
  const names = info.pieces.map((x) => x.name);
  R.version = info.stats.version;
  R.triangles = info.stats.triangles; R.drawCalls = info.stats.meshes;
  R.budgetOK = R.triangles <= BUDGET.triangles && R.drawCalls <= BUDGET.drawCalls;
  R.missingPieces = MUST.filter((n) => !names.includes(n));
  R.bayCounts = Object.fromEntries(Object.keys(COUNTS).map((k) => [k, names.filter((n) => n.endsWith('/' + k) || new RegExp('/' + k + '\\d$').test(n)).length]));
  R.bayCountsOK = Object.entries(COUNTS).every(([k, v]) => R.bayCounts[k] === v);
  // overall size vs the drawing
  const towers = info.pieces.filter((x) => /^tower/.test(x.name));
  R.widthM = +(Math.max(...towers.map((t) => t.max[0])) - Math.min(...towers.map((t) => t.min[0]))).toFixed(2);
  R.peakM = +Math.max(...info.pieces.map((x) => x.max[1])).toFixed(3);
  R.sizeOK = Math.abs(R.widthM - DRAWING.width) <= DRAWING.widthTol && Math.abs(R.peakM - DRAWING.peak) <= DRAWING.peakTol;
  // tower doors at the corridor ends: the corridor is centred on the tower, and ends at the tower's W face
  R.corridorCentreVsTowerMm = Math.round(1000 * Math.abs(info.corridor.centreZ - info.towerCentreZ));
  R.doorsAtCorridorEnd = R.corridorCentreVsTowerMm <= 20;
  // dots inside their element
  R.dots = {};
  for (const { id, anchor } of info.anchors) {
    const ps = info.pieces.filter((x) => DOT_ON[id].test(x.name));
    const inside = ps.some((x) => anchor.every((v, i) => v >= x.min[i] - 0.6 && v <= x.max[i] + 0.6));
    R.dots[id] = inside ? 'on element' : 'NOT on element ' + JSON.stringify(anchor);
  }
  R.dotsOK = Object.values(R.dots).every((v) => v === 'on element');
  R.longestBuildStepMs = Math.max(...info.timings);

  // screenshots: front + corner + person
  const shot = async (name, yaw, pitch, zoom, pan) => {
    await p.evaluate(([yaw, pitch, zoom, pan]) => { PV.orbit.yaw = yaw; PV.orbit.pitch = pitch; PV.orbit.dist *= zoom; PV.orbit.pan.set(...pan); }, [yaw, pitch, zoom, pan]);
    await p.waitForTimeout(1500);
    await p.locator('.pv-3d').screenshot({ path: `${S}/facade-${name}.png` });
    await p.evaluate(([zoom]) => { PV.orbit.dist /= zoom; PV.orbit.pan.set(0, 0, 0); }, [zoom]);
  };
  await shot('front', 0, 0, 1, [0, 0, 0]);
  await shot('corner', 0.62, 0.22, 1, [0, 0, 0]);
  await p.click('text=Person 1.7 m');
  await shot('person', 0.35, 0.06, 0.1, [2.6, -12.5, 3]);
  // dots keep a minimum size on screen when the facade is far away
  await p.evaluate(() => { PV.orbit.yaw = 0; PV.orbit.pitch = 0; PV.orbit.dist *= 3; });
  await p.waitForTimeout(1200);
  R.dotPxFar = await p.evaluate(() => {
    const cam = PV.camera, h = document.querySelector('.pv-3d canvas').clientHeight, THREE_V = cam.position.constructor;
    const d = PV.dots.dots[3], c = new THREE_V(); d.dot.getWorldPosition(c);
    const right = new THREE_V().setFromMatrixColumn(cam.matrixWorld, 0);
    const a = c.clone().project(cam), e = c.clone().addScaledVector(right, d.dot.scale.x).project(cam);
    return { px: +((e.x - a.x) / 2 * document.querySelector('.pv-3d canvas').clientWidth).toFixed(1), minExpected: +(h * 2.4 / cam.fov).toFixed(1) };
  });
  R.dotMinSizeOK = R.dotPxFar.px >= R.dotPxFar.minExpected * 0.9;
  await p.locator('.pv-3d').screenshot({ path: `${S}/facade-far.png` });
  R.errors = errs;
  R.allOK = R.budgetOK && !R.missingPieces.length && R.bayCountsOK && R.sizeOK && R.doorsAtCorridorEnd && R.dotsOK && R.dotMinSizeOK && !errs.length;
  console.log(JSON.stringify(R, null, 1));
  if (!R.allOK) process.exitCode = 1;   // a wrong answer = the test fails
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
