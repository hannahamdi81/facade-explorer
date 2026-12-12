// Tests the card intro with a fake camera. Serve the site on :8080 first.
// Usage: S=<folder with card.y4m> node tools/test-intro.js "Pixel 7" pixel   (or "iPhone 14" iphone)
// THROTTLE=4 slows the CPU 4× (like a slow phone) and reports the facade's build steps while the camera runs:
// the 3D facade starts building after the card is found, in small steps during quiet moments.
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[process.argv[2]], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  if (process.env.THROTTLE) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.THROTTLE }); }
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3]}`; const t0 = Date.now(); const T = () => ((Date.now()-t0)/1000).toFixed(1)+'s';
  await p.goto('http://localhost:8080/');
  await p.waitForTimeout(1200); await p.screenshot({ path: pre+'-1-loading.png' });
  await p.waitForSelector('#loading', { state: 'hidden', timeout: 240000 });
  console.log('camera ready', T(), 'camera-help shown:', await p.isVisible('#camera-help'));
  await p.waitForTimeout(1500); await p.screenshot({ path: pre+'-3-alive.png' });
  await p.waitForSelector('#btn-explore:not([hidden])', { timeout: 30000 }); console.log('explore button', T());
  await p.waitForTimeout(1500); await p.screenshot({ path: pre+'-4-button.png' });
  // the facade build (started when the card was found): longest single step, number of steps, total
  const fb = await p.evaluate(async () => { const I = await import('/js/models/index.js'); const t = performance.now();
    const g = await I.buildModel('facade'); return { waitedAfterButtonMs: Math.round(performance.now() - t), steps: g.userData.timings, longestStepMs: Math.max(...g.userData.timings) }; });
  console.log('facade build', T(), JSON.stringify(fb));
  await p.click('#btn-explore'); await p.waitForTimeout(500); await p.screenshot({ path: pre+'-5-explore.png' });
  console.log('errors:', errs.filter(e => !/fonts\.g/.test(e)));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
