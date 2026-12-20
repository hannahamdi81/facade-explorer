// Tests the card intro with a fake camera. Serve the site on :8080 first.
// Usage: S=<folder with card.y4m> node tools/test-intro.js "Pixel 7" pixel   (or "iPhone 14" iphone)
//   Q="card=final"  extra address options (the final card with the pop-up facade)
// Checks: camera starts, the card is found, the intro plays (pop-up: the facade folds up), then NOTHING moves
// (calm: all intro parts still once settled), the Explore button appears and works.
// THROTTLE=4 slows the CPU 4× (like a slow phone) and reports the facade's build steps while the camera runs:
// the 3D facade starts building after the card is found, in small steps during quiet moments.
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const Q = process.env.Q ? '?' + process.env.Q : '';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[process.argv[2]], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  if (process.env.THROTTLE) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.THROTTLE }); }
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3]}`; const t0 = Date.now(); const T = () => ((Date.now()-t0)/1000).toFixed(1)+'s';
  let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
  await p.goto('http://localhost:8080/' + Q);
  await p.waitForTimeout(1200); await p.screenshot({ path: pre+'-1-loading.png' });
  await p.waitForSelector('#loading', { state: 'hidden', timeout: 240000 });
  console.log('camera ready', T(), 'camera-help shown:', await p.isVisible('#camera-help'));
  await p.waitForFunction(() => window.FE_INTRO && window.FE_INTRO.found !== null, null, { timeout: 60000 });
  const found = await p.evaluate(() => window.FE_INTRO.found);
  ok(found !== null, `card found ${found}s after the camera was ready`);
  await p.waitForFunction(() => window.FE_INTRO.t > 0.7, null, { timeout: 30000 }); await p.screenshot({ path: pre+'-2-rising.png' });
  await p.waitForFunction(() => window.FE_INTRO.t > 3.5, null, { timeout: 60000 });
  const s1 = await p.evaluate(() => ({ snap: window.FE_INTRO.snapshot(), fold: window.FE_INTRO.fold, popup: window.FE_INTRO.popup, t: window.FE_INTRO.t }));
  await p.screenshot({ path: pre+'-3-alive.png' });
  await p.waitForTimeout(1500);
  const s2 = await p.evaluate(() => ({ snap: window.FE_INTRO.snapshot(), t: window.FE_INTRO.t }));
  if (/card=final/.test(Q)) ok(s1.popup, 'pop-up facade loaded (final card)');
  ok(s1.fold === 1, `the intro finished (fold ${s1.fold})`);
  ok(s1.snap === s2.snap && s2.t > s1.t + 1, `calm: nothing moves after it settled (t ${s1.t.toFixed(1)} → ${s2.t.toFixed(1)} s)`);
  await p.waitForSelector('#btn-explore:not([hidden])', { timeout: 30000 }); console.log('explore button', T());
  await p.waitForTimeout(500); await p.screenshot({ path: pre+'-4-button.png' });
  // the facade build (started when the card was found): longest single step, number of steps, total
  const fb = await p.evaluate(async () => { const I = await import('/js/models/index.js'); const t = performance.now();
    const g = await I.buildModel('facade'); return { waitedAfterButtonMs: Math.round(performance.now() - t), steps: g.userData.timings, longestStepMs: Math.max(...g.userData.timings) }; });
  console.log('facade build', T(), JSON.stringify(fb));
  await p.click('#btn-explore');
  await p.waitForFunction(() => !document.getElementById('explore-ui').hidden && document.getElementById('loading').hidden, null, { timeout: 90000 });
  ok(true, 'Explore starts');
  await p.waitForTimeout(800); await p.screenshot({ path: pre+'-5-explore.png' });
  const e = errs.filter(e => !/fonts\.g/.test(e));
  ok(e.length === 0, 'no errors ' + e.join(' | '));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nALL PASS');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
