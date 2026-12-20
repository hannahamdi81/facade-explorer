// Tests the card intro (E2 pop-up burst) with a fake camera. Serve the site on :8080 first.
// Usage: S=<folder with card.y4m> node tools/test-intro.js "Pixel 7" pixel
//   Q="card=placeholder"  extra address options (e.g. the old test card)
//   THROTTLE=4            slows the CPU 4× (like a slow phone): reports the frame rate and the automatic quality level
//   LOST=1                also tests a lost card: the scene holds, then fades, and comes back
// Checks: Start AR tap (sound unlocked), camera starts, the card is found, the burst plays (layers stand, title lands,
// motifs + glitter), screenshots at 3 moments (opening, peak, alive), the scene keeps moving after it settles (ALIVE),
// burst / sparkle / title sounds once each, the Explore button appears and works.
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
const Q = '?debug' + (process.env.Q ? '&' + process.env.Q : '');   // e.g. Q=quality=3 forces the full scene (screenshots)
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${S}/card.y4m`] });
  const ctx = await b.newContext({ ...devices[process.argv[2]], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  await p.addInitScript(() => { window.FE_SOUND_LOG = []; });
  const throttle = +process.env.THROTTLE || 0;
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  const pre = `${S}/${process.argv[3]}`; const t0 = Date.now(); const T = () => ((Date.now()-t0)/1000).toFixed(1)+'s';
  let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
  await p.goto('http://localhost:8080/' + Q);
  await p.waitForTimeout(1200); await p.screenshot({ path: pre+'-1-loading.png' });
  await p.waitForSelector('#btn-start', { state: 'visible', timeout: 240000 });
  ok(await p.isVisible('#start-panel'), 'Start AR panel shown after loading');
  await p.screenshot({ path: pre+'-1b-start.png' });
  if (throttle) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); console.log(`CPU ${throttle}× slower`); }
  await p.click('#btn-start');
  await p.waitForSelector('#loading', { state: 'hidden', timeout: 240000 });
  ok(await p.evaluate(() => window.FE_SOUND_LOG.some(e => e.name === 'unlock')), 'the Start tap unlocks the sound');
  console.log('camera ready', T(), 'camera-help shown:', await p.isVisible('#camera-help'));
  await p.waitForFunction(() => window.FE_INTRO && window.FE_INTRO.found !== null, null, { timeout: 60000 });
  const found = await p.evaluate(() => window.FE_INTRO.found);
  ok(found !== null, `card found ${found}s after the camera was ready`);
  const shot = async (t, name) => { await p.waitForFunction((t) => window.FE_INTRO.t > t, t, { timeout: 90000 }); await p.screenshot({ path: `${pre}-${name}.png` });
    return p.evaluate(() => ({ t: +window.FE_INTRO.t.toFixed(2), theta: window.FE_INTRO.theta })); };
  const m1 = await shot(0.6, '2-opening');
  const m2 = await shot(1.9, '3-burst');
  await p.waitForFunction(() => window.FE_INTRO.t > 4.0, null, { timeout: 90000 });
  const s1 = await p.evaluate(() => ({ ...window.FE_INTRO, snap: window.FE_INTRO.snapshot() }));
  await p.screenshot({ path: pre+'-4-alive.png' });
  console.log('screenshots at t =', m1.t, m2.t, s1.t.toFixed(2), 's · lean', s1.theta, '°');
  await p.waitForTimeout(1200);
  const s2 = await p.evaluate(() => ({ snap: window.FE_INTRO.snapshot(), t: window.FE_INTRO.t }));
  if (!/card=placeholder/.test(Q)) ok(s1.popup, 'pop-up layers loaded (your card)');
  ok(s1.fold === 1 && s1.phase === 'alive', `the burst finished: facade standing (fold ${s1.fold}), phase ${s1.phase}`);
  ok(s1.title, '3D title built');
  ok(s1.layers >= (s1.popup ? 6 : 4), `${s1.layers} pop-up layers${s1.popup ? '' : ' (old card: no cut-out layers)'}`);
  ok(s1.motifs >= 15 && s1.glitter >= 100, `motifs ${s1.motifs}, sparkles ${s1.glitter} (quality ${s1.quality})`);
  ok(s1.snap !== s2.snap && s2.t > s1.t + 0.8, `alive: it keeps moving after the burst (t ${s1.t.toFixed(1)} → ${s2.t.toFixed(1)} s)`);
  console.log(`frame rate: during the burst ${s1.fpsBurst} fps, now ${s1.fps} fps · quality ${s1.quality}${throttle ? ` (CPU ${throttle}× slower)` : ''}`);
  if (throttle) ok(s1.fpsBurst >= 30 || s1.quality < 3, `slow CPU: either smooth (${s1.fpsBurst} fps) or the scene got lighter by itself (quality ${s1.quality})`);
  const log = await p.evaluate(() => window.FE_SOUND_LOG.filter(e => e.start).map(e => e.name));
  const count = (n) => log.filter(x => x === n).length;
  ok(count('burst') === 1 && count('sparkle') === 1 && (count('title') === 1 || !s1.title), `burst sounds once each (${['burst','sparkle','title'].map(n => n + ' ' + count(n)).join(', ')})`);
  if (process.env.LOST) {
    // lost card: pretend MindAR lost it (anchor events) → held, then faded; found → back
    const r = await p.evaluate(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms));
      const I = window.FE_INTRO; const out = {};
      const a = document.querySelector('#ar-container'); // the anchor is internal: simulate through the intro hooks
      window.FE_INTRO_LOSE && window.FE_INTRO_LOSE();
      await wait(1000); out.heldAt1 = I.held; out.fadeAt1 = I.fade;
      await wait(2200); out.fadeAt3 = I.fade;
      window.FE_INTRO_FIND && window.FE_INTRO_FIND();
      await wait(900); out.fadeBack = I.fade;
      return out;
    });
    ok(r.heldAt1 && r.fadeAt1 > 0.95, `lost card: the scene stays for a while (after 1 s: held ${r.heldAt1}, opacity ${r.fadeAt1})`);
    ok(r.fadeAt3 < 0.05, `lost card: it fades out after the hold (after 3.2 s: opacity ${r.fadeAt3})`);
    ok(r.fadeBack > 0.95, `card found again: the scene comes back (opacity ${r.fadeBack})`);
  }
  await p.waitForSelector('#btn-explore:not([hidden])', { timeout: 30000 }); console.log('explore button', T());
  await p.waitForTimeout(300); await p.screenshot({ path: pre+'-5-button.png' });
  const fb = await p.evaluate(async () => { const I = await import('/js/models/index.js'); const t = performance.now();
    const g = await I.buildModel('facade'); return { waitedAfterButtonMs: Math.round(performance.now() - t), longestStepMs: Math.max(...g.userData.timings) }; });
  console.log('facade build', T(), JSON.stringify(fb));
  await p.click('#btn-explore');
  await p.waitForFunction(() => !document.getElementById('explore-ui').hidden && document.getElementById('loading').hidden, null, { timeout: 90000 });
  ok(true, 'Explore starts');
  await p.waitForTimeout(800); await p.screenshot({ path: pre+'-6-explore.png' });
  const e = errs.filter(e => !/fonts\.g/.test(e));
  ok(e.length === 0, 'no errors ' + e.join(' | '));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nALL PASS');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
