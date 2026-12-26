// Tests Phase B (explore) with a fake camera + fake phone motion. Serve the site on :8080 first.
// Usage: S=<folder with card.y4m> node tools/test-explore.js "Pixel 7" pixel [fallback|ios|edit|room]
// room = pretend room AR (?skip&fakeroom): the facade appears in the middle at once (no Move, no floor, no Recenter).
// The model FOLLOWS the phone: turned 15° or 100° it is back in the middle. (All the details: tools/test-follow.js.)
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp', variant = process.argv[4] || '';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[process.argv[2]], permissions: ['camera'] });
  if (variant === 'fallback') await ctx.addInitScript(() => {   // pretend: Android says AR is supported, but it fails to start
    Object.defineProperty(Navigator.prototype, 'xr', { configurable: true, get: () => ({
      isSessionSupported: async () => true,
      requestSession: () => Promise.reject(new DOMException('ARCore not installed', 'NotSupportedError')) }) });
  });
  if (variant === 'ios') await ctx.addInitScript(() => {        // pretend: iPhone motion permission
    window.DeviceOrientationEvent.requestPermission = async () => { window.__askedMotion = true; return 'granted'; };
  });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3]}`; const vp = p.viewportSize();
  // fake phone motion (the test browser has no real motion sensors)
  const orient = (alpha, beta, gamma) => p.evaluate(([a, b, g]) =>
    window.dispatchEvent(new DeviceOrientationEvent('deviceorientation', { alpha: a, beta: b, gamma: g })), [alpha, beta, gamma]);
  const dots = () => p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height]);
  const result = {};

  if (variant === 'room') {
    await p.goto('http://localhost:8080/?debug&skip&fakeroom');
    await p.waitForSelector('#explore-ui:not([hidden])', { state: 'attached', timeout: 120000 });
    // the facade must show at once (no "find the floor" wait): visible within 1.5 s of the explore UI
    result.facadeShownAtOnce = await p.waitForFunction(() => FE.world && FE.world.scene3d.rig.group.visible, null, { timeout: 1500 }).then(() => true, () => false);
    await p.waitForTimeout(500);
  } else {
  await p.goto('http://localhost:8080/?debug&autostart' + (variant === 'edit' ? '&edit' : ''));
  await p.waitForSelector('#btn-explore', { state: 'visible', timeout: 240000 });
  await p.click('#btn-explore');
  await p.waitForSelector('#explore-ui:not([hidden])', { state: 'attached', timeout: 120000 }); await p.waitForTimeout(500);
  }
  result.mode = await p.evaluate(() => FE.world.mode);
  result.noMoveBtn = !(await p.$('#btn-move')) && !(await p.$('#floor-hint')); result.noRecenter = !(await p.$('#btn-recenter'));
  result.arcoreCard = await p.isVisible('#arcore-card');
  result.askedMotion = await p.evaluate(() => !!window.__askedMotion);
  // phone held upright, facing forward
  for (let i = 0; i < 5; i++) { await orient(0, 90, 0); await p.waitForTimeout(150); }
  await p.waitForTimeout(1500); await p.screenshot({ path: pre + '-b1-facade.png' });
  // turn the phone 15° to the left → the facade glides along and is in the middle again
  const before = (await dots())[0].x;
  for (let i = 0; i < 8; i++) { await orient(15, 90, 0); await p.waitForTimeout(120); }
  await p.waitForTimeout(600);
  const after = (await dots())[0].x; result.turnShiftPx = Math.round(after - before);
  await p.screenshot({ path: pre + '-b2-turned.png' });
  for (let i = 0; i < 4; i++) { await orient(100, 90, 0); await p.waitForTimeout(60); }
  await p.waitForTimeout(1000);
  await p.screenshot({ path: pre + '-b2b-turned100.png' });
  result.turn100ShiftPx = Math.round((await dots())[0].x - before);
  // tap 25 px NEXT TO dot 1 (tests the big tap area)
  const d1 = (await dots())[0];
  if (variant === 'fallback') await p.click('#btn-arcore-close');           // the card covers dot 1
  if (variant !== 'edit') {
  await p.mouse.click(d1.x + 25, d1.y + 10);
  result.dotOpensElementView = await p.waitForFunction(() => FE.view, null, { timeout: 60000 }).then(() => true, () => false);
  await p.waitForTimeout(900); await p.screenshot({ path: pre + '-b3-element.png' });
  await p.click('#btn-back'); await p.waitForTimeout(1200);
  result.progressAfterBack = await p.textContent('#progress-text');
  }
  if (variant === 'edit') {   // tap the wall just below the most central dot (the entrance bay) → 3D anchor readout
    const dc = (await dots()).reduce((a, d) => (Math.abs(d.x - vp.width / 2) < Math.abs(a.x - vp.width / 2) ? d : a));
    await p.mouse.click(dc.x, dc.y + 30); await p.waitForTimeout(300); result.edit = await p.textContent('#edit-readout'); }
  // restart → back to the card intro
  // (Restart loads the page again; with ?skip the test page goes straight to Explore, with ?autostart to the card)
  await p.evaluate(() => { window.OLD = 1; });
  await p.click('#btn-restart');
  await p.waitForFunction(() => !window.OLD && document.readyState === 'complete', null, { timeout: 30000 });
  result.restartShowsIntro = variant === 'room' ? await p.waitForFunction(() => window.FE && FE.world && FE.explored.size === 0, null, { timeout: 60000 }).then(() => true, () => false)
    : await p.waitForSelector('#btn-explore', { state: 'visible', timeout: 120000 }).then(() => true, () => false);
  result.exploreHiddenAfterRestart = await p.evaluate(() => document.getElementById('explore-ui').hidden);
  result.camera = await p.evaluate(() => FE_CAMERA.opened);
  result.errors = errs.filter(e => !/fonts\.g/.test(e));
  result.follows = Math.abs(result.turnShiftPx) <= vp.width * 0.05 && Math.abs(result.turn100ShiftPx) <= vp.width * 0.05;
  result.ok = result.noMoveBtn && result.noRecenter && result.follows && result.restartShowsIntro && !result.errors.length &&
    (variant === 'room' ? result.mode === 'room' && result.facadeShownAtOnce : true) && (variant === 'edit' || result.dotOpensElementView);
  console.log(JSON.stringify(result, null, 1));
  if (!result.ok) process.exitCode = 1;   // a wrong answer = the test fails
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
