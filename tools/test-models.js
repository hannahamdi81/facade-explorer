// Tests the code-built 3D models on the ?models preview page.
// For each model: builds it, checks named parts + size + phone budget, takes screenshots
// (3/4 view, front view, labels on). Serve the site on :8080 first.
// Usage: S=<screenshot folder> node tools/test-models.js "Pixel 7" pixel [ids…]
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const IDS = process.argv.slice(4).length ? process.argv.slice(4) : ['horseshoe', 'pointed', 'rounded', 'tower', 'dome', 'pilaster', 'brick'];
// expected sizes (metres) and parts that must exist
const EXPECT = {
  horseshoe: { parts: ['archRing', 'piers', 'impost', 'grille'] },
  pointed: { parts: ['archRing', 'columns', 'capitals', 'balustrade'] },
  rounded: { parts: ['archRing', 'columns', 'capitals', 'balustrade'] },
  tower: { height: [16.8, 17.0], parts: ['plinth', 'tier1', 'tier1/blindArches', 'tier2', 'tier2/openings', 'tier2/balustrades', 'tier2/stairOpenings', 'tier2/stairBand', 'tier3', 'tier3/jali', 'doors/groundGate', 'doors/firstFloorDoor', 'roofCornice', 'topCornice'] },
  dome: { height: [12.3, 12.7], parts: ['serratedParapet', 'smallDomes', 'drum', 'onionDome', 'finial', 'spire'] },
  pilaster: { parts: ['pierLeft', 'pierRight', 'pierLeft/chhatri', 'pierRight/chhatri', 'pierLeft/balcony', 'entranceBay/wall', 'entranceBay/mainArch', 'entranceBay/fanGrille', 'entranceBay/gate', 'entranceBay/archWindow', 'entranceBay/tracery', 'entranceBay/crownArch'] },
  brick: { parts: ['redBrick', 'whiteBand', 'plinth'] },
};
const BUDGET = { triangles: 60000, meshes: 60 };

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices[process.argv[2] || 'Pixel 7'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  const out = {};
  await p.goto(`http://localhost:8080/?models=${IDS[0]}`);
  await p.waitForFunction(() => window.PV && PV.ready, null, { timeout: 120000 });
  for (const id of IDS) {
    const t0 = Date.now();
    await p.evaluate((id) => PV.select(id), id);
    await p.waitForFunction((id) => PV.stats && PV.stats.id === id, id, { timeout: 120000 });
    const st = await p.evaluate(() => PV.stats);
    st.buildMs = Date.now() - t0;
    const e = EXPECT[id] || {};
    st.missingParts = (e.parts || []).filter((n) => !st.parts.includes(n));
    st.heightOK = e.height ? st.size[1] >= e.height[0] && st.size[1] <= e.height[1] : 'n/a';
    st.budgetOK = st.triangles <= BUDGET.triangles && st.meshes <= BUDGET.meshes;
    delete st.parts;
    out[id] = st;
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${pre}-m-${id}-34.png` });
    await p.evaluate(() => { PV.orbit.yaw = 0; PV.orbit.pitch = 0.02; });
    await p.waitForTimeout(400);
    await p.screenshot({ path: `${pre}-m-${id}-front.png` });
    if (id === 'tower') {
      // Tower v3: what is on which face, and the mirror option (the left tower)
      st.towerV3 = await p.evaluate(async () => {
        const THREE = await import('three'); const T = await import('./js/models/tower.js');
        const centreX = (m, part) => { let g = null; m.traverse((o) => { if (o.userData.part === part) g = o; });
          return g ? +new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3()).x.toFixed(2) : null; };
        const size = (m) => new THREE.Box3().setFromObject(m).getSize(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2));
        const a = T.build(), b = T.build(T.PARAMS, { mirror: true }), f = a.userData.faces;
        const r = {
          blindArches: f.blindArches.length, levelArches: f.levelArches.length, stair: f.stair.length, jali: f.jali.length,
          doorsOnW: (f.doors.W || []).length, stairX: centreX(a, 'tier2/stairOpenings'), doorX: centreX(a, 'doors/firstFloorDoor'),
          mirrorStairX: centreX(b, 'tier2/stairOpenings'), mirrorDoorX: centreX(b, 'doors/firstFloorDoor'), size: size(a), mirrorSize: size(b),
        };
        r.ok = r.blindArches === 5 && r.levelArches === 3 && r.stair === 2 && r.jali === 8 && r.doorsOnW === 2 &&
          r.stairX > 0 && r.doorX < 0 && r.mirrorStairX < 0 && r.mirrorDoorX > 0 && JSON.stringify(r.size) === JSON.stringify(r.mirrorSize);
        return r;
      });
      // 4 views: front (front elevation), right side (right elevation), corner (photo tower_10), verandah side (doors)
      for (const [n, yaw, pitch] of [['front', 0, 0.02], ['right', Math.PI / 2, 0.05], ['corner', Math.PI / 4, 0.1], ['verandah', -Math.PI / 2, 0.05]]) {
        await p.evaluate(([y, pt]) => { PV.orbit.yaw = y; PV.orbit.pitch = pt; }, [yaw, pitch]);
        await p.waitForTimeout(400);
        await p.screenshot({ path: `${pre}-m-tower-view-${n}.png` });
      }
    }
    await p.evaluate(() => { PV.orbit.yaw = 0.45; PV.orbit.pitch = 0.12; PV.setLabels(true); });
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${pre}-m-${id}-labels.png` });
    await p.evaluate(() => PV.setLabels(false));
  }
  out.errors = errs.filter((e) => !/fonts\.g/.test(e));
  console.log(JSON.stringify(out, null, 1));
  if (/"(ok|heightOK|budgetOK)":false/.test(JSON.stringify(out))) process.exitCode = 1;   // a wrong answer = the test fails
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
