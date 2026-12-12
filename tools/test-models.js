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
  tower: { height: [16.8, 17.0], parts: ['plinth', 'tier1', 'tier2', 'tier2/stairOpenings', 'tier2/stairBand', 'tier3', 'roofCornice', 'topCornice'] },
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
    await p.evaluate(() => { PV.orbit.yaw = 0.45; PV.orbit.pitch = 0.12; PV.setLabels(true); });
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${pre}-m-${id}-labels.png` });
    await p.evaluate(() => PV.setLabels(false));
  }
  out.errors = errs.filter((e) => !/fonts\.g/.test(e));
  console.log(JSON.stringify(out, null, 1));
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
