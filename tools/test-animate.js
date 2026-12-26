// Phase D1: ANIMATE on all 5 elements + each arch in the frame (gyro mode, ?skip). Serve the site on :8080 first.
// Checks: Animate → parts apart, poster colours, labels hidden, gestures still turn it, spin while floating;
// Assemble → every piece back (≤ 0.0001 m, same rotation), real colours back, labels back;
// sounds: pop + click when on, silent when muted, the mute choice survives a reload; Back while animated works.
// Usage: S=<screenshot folder> node tools/test-animate.js "Pixel 7" pixel
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const VIEWS = ['tower', 'dome', 'pilaster', 'brick', 'arch:0', 'arch:1', 'arch:2'];

(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const ctx = await b.newContext({ ...devices[process.argv[2] || 'Pixel 7'], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3] || 'pixel'}`;
  await p.addInitScript(() => { window.FE_SOUND_LOG = []; });
  await p.goto('http://localhost:8080/?debug&skip');
  await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 180000 });
  const R = { views: {} };
  const labelsOn = () => p.evaluate(() => { const s = FE.view.labelsInfo(); return s && s.visible ? s.labels.length : 0; });   // 3D labels (cards) shown
  for (const v of VIEWS) {
    const [id, arch] = v.split(':');
    await p.evaluate((id) => FE.openElement(ELEMENTS.find((e) => e.id === id)), id);
    await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 });
    if (arch !== undefined) await p.evaluate((i) => FE.focusArch(i), +arch);
    await p.waitForTimeout(2500);
    const r = { labelsBefore: await labelsOn(), animateBtn: await p.isVisible('#btn-animate') };
    await p.evaluate(() => { FE_SOUND_LOG.length = 0; });
    await p.click('#btn-animate');
    await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
    await p.waitForTimeout(600);
    const a = await p.evaluate(() => FE.view.animInfo());
    r.pieces = a.pieces.length; r.apartMaxM = +a.maxOffset.toFixed(2); r.poster = a.poster;
    r.btnText = await p.textContent('#btn-animate');
    r.labelsWhileApart = await labelsOn();
    // spin while floating (no touch for 1.5 s), then a drag still turns it
    const y0 = (await p.evaluate(() => FE.view.gestureState())).yaw;
    await p.waitForTimeout(2200);
    const y1 = (await p.evaluate(() => FE.view.gestureState())).yaw;
    r.spinsWhileFloating = y1 - y0 > 0.1;
    await p.evaluate(() => FE.view.rotate(80, 0));
    r.dragTurns = (await p.evaluate(() => FE.view.gestureState())).yaw - y1 > 0.5;
    await p.screenshot({ path: `${pre}-anim-${v.replace(':', '')}.png` });
    await p.click('#btn-animate');
    await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 });
    await p.waitForTimeout(2500);
    const back = await p.evaluate(() => FE.view.animInfo());
    r.backMaxM = back.maxOffset; r.backMaxRot = Math.max(...back.pieces.map((x) => x.q)); r.allVisible = back.pieces.every((x) => x.visible);
    r.posterAfter = back.poster;
    r.realMaterialsBack = await p.evaluate(() => { let ok = true; FE.view.root.traverse((m) => { if (m.isMesh && m.userData.anim && m.material !== m.userData.anim.orig) ok = false; }); return ok; });
    r.labelsAfter = await labelsOn();
    r.sounds = await p.evaluate(() => FE_SOUND_LOG.filter((s) => !s.start && s.name !== 'land-try').map((s) => s.name).join(',').replace(/(,land)+/, ',land*'));
    r.ok = r.animateBtn && r.pieces > 0 && r.apartMaxM > 0.3 && r.poster && r.btnText === 'Assemble' && r.labelsWhileApart === 0 && r.spinsWhileFloating && r.dragTurns &&
      r.backMaxM <= 1e-4 && r.backMaxRot <= 1e-6 && r.allVisible && !r.posterAfter && r.realMaterialsBack && r.labelsAfter > 0 && /^pop(,land\*)?,click$/.test(r.sounds);
    R.views[v] = r;
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
  }
  // arch frame: the Animate button only shows once an arch is chosen
  await p.evaluate(() => FE.openElement(ELEMENTS.find((e) => e.id === 'arch')));
  await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 });
  R.archGridHidesAnimate = !(await p.isVisible('#btn-animate'));
  // Back while animated: quick assemble, then put back
  await p.evaluate(() => FE.focusArch(1)); await p.waitForTimeout(800);
  await p.click('#btn-animate'); await p.waitForTimeout(400);
  await p.click('#btn-back');
  R.backWhileAnimated = await p.waitForFunction(() => !FE.view, null, { timeout: 30000 }).then(() => true, () => false);
  // mute: silent, remembered after a reload
  await p.click('#btn-mute');
  R.mutedClass = await p.evaluate(() => document.querySelector('#btn-mute').classList.contains('muted'));
  await p.evaluate(() => FE.openElement(ELEMENTS.find((e) => e.id === 'dome')));
  await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 });
  await p.evaluate(() => { FE_SOUND_LOG.length = 0; });
  await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
  R.mutedSoundsSilent = await p.evaluate(() => FE_SOUND_LOG.every((s) => s.muted && !s.start));
  await p.reload();
  await p.waitForFunction(() => window.FE && FE.world, null, { timeout: 180000 });
  R.muteRemembered = await p.evaluate(() => FE.sound.muted && document.querySelector('#btn-mute').classList.contains('muted'));
  await p.click('#btn-mute');
  R.errors = errs;
  R.allOK = Object.values(R.views).every((v) => v.ok) && R.archGridHidesAnimate && R.backWhileAnimated && R.mutedClass && R.mutedSoundsSilent && R.muteRemembered && !errs.length;
  console.log(JSON.stringify(R, null, 1));
  if (!R.allOK) process.exitCode = 1;   // a wrong answer = the test fails
  await b.close();
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
