// Phase D1: FREE SCALE (gyro mode, ?skip; floor = the virtual floor at y 0). Serve the site on :8080 first.
// Checks per element: the chip shows the default "1 : N"; pinching up reaches "Real size" (world scale 1 ± 1 %),
// vibrate is called once; the model stands on the floor (bottom = floor, never below) and is "grounded";
// it never goes past real size; NO spin at real size while animated; smaller sizes STILL stand on the floor; Reset → default size + chip.
// Usage: S=<screenshot folder> node tools/test-scale.js "Pixel 7" pixel
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const VIEWS = ['arch:0', 'brick', 'tower'];

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices[process.argv[2] || 'Pixel 7'], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  await p.addInitScript(() => { window.VIB = []; navigator.vibrate = (ms) => { window.VIB.push(ms); return true; }; });
  await p.goto('http://localhost:8080/?debug&skip');
  await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 180000 });
  const R = { views: {} };
  const worldScale = () => p.evaluate(() => { const h = FE.view.holderWorld().find((x) => x.visible && x.scale > 0.005); return h ? h.scale : null; });
  for (const v of VIEWS) {
    const [id, arch] = v.split(':');
    await p.evaluate((id) => FE.openElement(ELEMENTS.find((e) => e.id === id)), id);
    await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 });
    if (arch !== undefined) await p.evaluate((i) => FE.focusArch(i), +arch);
    await p.waitForTimeout(2000);
    const r = { chipDefault: await p.textContent('#scale-chip') };
    await p.evaluate(() => { VIB.length = 0; });
    // pinch up in small steps (like fingers do)
    for (let i = 0; i < 80; i++) await p.evaluate(() => FE.view.pinch(1.08));
    await p.waitForTimeout(2500);
    r.chipBig = await p.textContent('#scale-chip');
    r.chipYellow = await p.evaluate(() => document.querySelector('#scale-chip').classList.contains('real'));
    r.worldScale = +(await worldScale()).toFixed(4);
    r.vibrations = await p.evaluate(() => VIB.length);
    const info = await p.evaluate(() => FE.view.scaleInfo());
    r.grounded = info.grounded;
    r.bottomM = +(await p.evaluate(() => FE.view.modelBottomWorld())).toFixed(3);
    r.floorM = await p.evaluate(() => FE.world.floorY());
    await p.screenshot({ path: `${pre}-scale-${v.replace(':', '')}-real.png` });
    // more pinching never goes past real size; pinching in a little stays snapped (no flicker)
    for (let i = 0; i < 10; i++) await p.evaluate(() => FE.view.pinch(1.2));
    await p.evaluate(() => FE.view.pinch(0.95)); await p.waitForTimeout(800);
    r.stillRealAfterSmallPinch = (await p.evaluate(() => FE.view.scaleInfo())).real;
    r.neverPastReal = (await worldScale()) <= 1.0001;
    // animated + grounded: no spin
    await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
    const y0 = (await p.evaluate(() => FE.view.gestureState())).yaw;
    await p.waitForTimeout(2500);
    r.noSpinWhenGrounded = Math.abs((await p.evaluate(() => FE.view.gestureState())).yaw - y0) < 1e-6;
    r.bottomWhileApartM = +(await p.evaluate(() => FE.view.modelBottomWorld())).toFixed(3);
    await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 });
    // pinch out of the snap → smaller again, still standing on the floor (placement)
    for (let i = 0; i < 60; i++) await p.evaluate(() => FE.view.pinch(0.9));
    await p.waitForTimeout(2000);
    r.chipSmall = await p.textContent('#scale-chip');
    r.standsWhenSmall = (await p.evaluate(() => FE.view.scaleInfo())).grounded && Math.abs((await p.evaluate(() => FE.view.modelBottomWorld())) - r.floorM) <= 0.01;
    await p.click('#btn-reset-view'); await p.waitForTimeout(2000);
    r.chipAfterReset = await p.textContent('#scale-chip');
    r.ok = /^1 : \d/.test(r.chipDefault) && r.chipBig === 'Real size' && r.chipYellow && Math.abs(r.worldScale - 1) <= 0.01 && r.vibrations === 1 &&
      r.grounded && Math.abs(r.bottomM - r.floorM) <= 0.01 && r.stillRealAfterSmallPinch && r.neverPastReal && r.noSpinWhenGrounded &&
      r.bottomWhileApartM >= r.floorM - 0.01 && r.standsWhenSmall && r.chipAfterReset === r.chipDefault;
    R.views[v] = r;
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
  }
  R.errors = errs;
  R.allOK = Object.values(R.views).every((v) => v.ok) && !errs.length;
  console.log(JSON.stringify(R, null, 1));
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
