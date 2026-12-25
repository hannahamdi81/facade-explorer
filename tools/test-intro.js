// Tests the card intro (E3: the 3D pop-up box) with a fake camera. Serve the site on :8080 first.
// Usage: S=<folder with card.y4m> node tools/test-intro.js "Pixel 7" pixel
//   VIDEO=near            uses <S>/near.y4m instead of card.y4m (near / far / tilted card)
//   Q="card=placeholder"  extra address options (e.g. the old test card)
//   THROTTLE=4            slows the CPU 4× (like a slow phone): reports the frame rate and the automatic quality level
//   LOST=1                also tests a lost card: the scene holds, then fades, and comes back
//   ONLY=fit              stops after the pop-up checks (no Explore, no Restart): for the extra card positions
// The scanner switches itself off 3 s after the card is found; LOST=1 keeps it on (?keepscan) to test the lost card.
// Checks: Start AR tap, camera, card found, box opens, title, motifs + glitter, every layer at its own depth,
// the box fills 85-90 % of the width and stays on screen for every turn (35° left/right, 20° up/down), the building is
// completely still after the slow turn while the rest stays alive, sounds once each, Explore works, the pop-up's
// 3D memory is 0 afterwards, Restart builds it again.
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp', only = process.env.ONLY;
const Q = '?debug' + (process.env.LOST ? '&keepscan' : '') + (process.env.Q ? '&' + process.env.Q : '');
const MAX_TRIANGLES = 62000;
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-video-capture=${S}/${process.env.VIDEO || 'card'}.y4m`] });
  // lower pixel density than the real phones: this computer draws without a graphics chip
  const { defaultBrowserType, ...D } = devices[process.argv[2]];
  const ctx = await b.newContext({ ...D, deviceScaleFactor: +process.env.DPR || 1, permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = (global.ERRS = []);
  await p.addInitScript(() => { window.FE_SOUND_LOG = []; });
  const throttle = +process.env.THROTTLE || 0;
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type()==='error') errs.push(m.text()); else if (/Camera could not start|failed/.test(m.text())) errs.push(m.text()); });
  const pre = `${S}/${process.argv[3]}`;
  let fail = 0; const ok = (c, m) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${m}`); if (!c) fail++; };
  await p.goto('http://localhost:8080/' + Q);
  ok(await p.isVisible('#start-panel'), 'the steps are shown at once');
  await p.waitForSelector('#btn-start:not([disabled])', { state: 'visible', timeout: 60000 });
  if (throttle) { const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: throttle }); }
  await p.click('#btn-start');
  await p.waitForSelector('#loading', { state: 'hidden', timeout: 90000 });
  ok(await p.evaluate(() => window.FE_SOUND_LOG.some(e => e.name === 'unlock')), 'the Start tap unlocks the sound');
  await p.waitForFunction(() => window.FE_INTRO && window.FE_INTRO.found !== null, null, { timeout: 20000 });
  ok(true, `card found ${await p.evaluate(() => window.FE_INTRO.found)}s after the camera was ready`);
  const at = (t) => p.waitForFunction((t) => window.FE_INTRO.t > t, t, { timeout: 60000 });
  if (!only) for (const [t, n] of [[0.5, '2-opening'], [1.3, '3-burst']]) { await at(t); await p.screenshot({ path: `${pre}-${n}.png` }); }
  await at(3.6);
  const s1 = await p.evaluate(() => ({ ...window.FE_INTRO, snap: window.FE_INTRO.snapshot(), still: window.FE_INTRO.building() }));
  await p.screenshot({ path: `${pre}-4-alive.png` });
  await p.waitForTimeout(1200);
  const s2 = await p.evaluate(() => ({ snap: window.FE_INTRO.snapshot(), still: window.FE_INTRO.building(), t: window.FE_INTRO.t }));
  ok(s1.fold === 1 && s1.phase === 'alive', `the burst finished: building standing (fold ${s1.fold}), phase ${s1.phase}`);
  ok(s1.title && s1.layers >= 10, `3D title + ${s1.layers} layers`);
  ok(s1.motifs >= 15 && s1.glitter >= 100, `motifs ${s1.motifs}, sparkles ${s1.glitter} (quality ${s1.quality}, outlines ${s1.outlines})`);
  ok(s1.triangles <= MAX_TRIANGLES, `${s1.triangles} triangles (building ${s1.buildingTriangles}), ${s1.draws} draw calls + motifs`);
  const d = s1.depths, order = ['wall', 'rays', 'sun', 'cloud1', 'building', 'title'].map((k) => [k, d[k][1]]);
  ok(order.slice(0, 4).every((x, i) => !i || x[1] > order[i - 1][1] + 0.01) && d.building[1] > 0.1 && d.title[1] - d.title[0] > 0.04 && d.stage[1] > 0.1,
    'every layer at its own depth, building + title out of the frame: ' + Object.entries(d).map(([k, v]) => `${k} ${v.join('…')}`).join(' · '));
  ok(s1.still === s2.still, 'the building is completely still after the turn');
  ok(s1.snap !== s2.snap && s2.t > s1.t + 0.8, 'the rest stays alive (clouds, ribbons)');
  // the box on the screen, for every way the phone can move
  const res = [];
  for (const [yaw, pitch] of [[0,0],[36,0],[-36,0],[0,21],[0,-26],[36,21],[-36,21],[36,-26],[-36,-26]]) {
    await p.evaluate(([y, x]) => window.FE_INTRO_VIEW(y, x), [yaw, pitch]);
    const want = [Math.max(-42, Math.min(42, -7 - yaw * 1.2)), Math.max(-26, Math.min(26, 5 + pitch * 1.2))];
    await p.waitForFunction(([y, x]) => Math.abs(window.FE_INTRO.yaw - y) < 0.4 && Math.abs(window.FE_INTRO.pitch - x) < 0.4, want, { timeout: 25000 });
    await p.waitForTimeout(150);
    res.push(await p.evaluate(() => { const I = window.FE_INTRO, r = I.screen(); return { yaw: I.yaw, pitch: I.pitch, w: r.width, h: (r.y1 - r.y0) / (r.area.bottom - r.area.top), out: r.x0 < 0 || r.x1 > innerWidth || r.y0 < r.area.top - 2 || r.y1 > r.area.bottom + 2 }; }));
    if (!only && yaw && !pitch) await p.screenshot({ path: `${pre}-turn${yaw > 0 ? 'R' : 'L'}.png` });
  }
  ok(res.every((r) => !r.out), `always fully on screen, clear of the buttons (${res.length} directions)`);
  ok(res.every((r) => (r.w >= 0.845 && r.w <= 0.9) || (r.w < 0.9 && r.h > 0.97)), 'width of the box: ' + res.map((r) => `${r.yaw}/${r.pitch}° ${Math.round(r.w * 100)} %${r.w < 0.845 ? ' (height is the limit)' : ''}`).join(' · '));
  ok(Math.max(...res.map((r) => r.yaw)) >= 35 && Math.min(...res.map((r) => r.yaw)) <= -35 && Math.max(...res.map((r) => r.pitch)) >= 20 && Math.min(...res.map((r) => r.pitch)) <= -20, 'the box turns at least 35° left / right and 20° up / down');
  await p.evaluate(() => window.FE_INTRO_VIEW(null));
  console.log(`frame rate: burst ${s1.fpsBurst} fps, now ${s1.fps} fps · quality ${s1.quality}${throttle ? ` (CPU ${throttle}× slower)` : ''} · no graphics chip here`);
  if (throttle) ok(s1.fpsBurst >= 30 || s1.quality < 3, 'slow CPU: smooth, or the scene got lighter by itself');
  const log = await p.evaluate(() => window.FE_SOUND_LOG.filter(e => e.start).map(e => e.name)), count = (n) => log.filter(x => x === n).length;
  ok(['burst', 'sparkle', 'title'].every((n) => count(n) === 1), 'burst, sparkle and title sound once each');
  if (process.env.LOST) {
    const r = await p.evaluate(async () => {
      const wait = (ms) => new Promise(r => setTimeout(r, ms)), I = window.FE_INTRO, out = {};
      window.FE_INTRO_LOSE(); await wait(1000); out.held = I.held; out.f1 = I.fade;
      await wait(2300); out.f3 = I.fade; window.FE_INTRO_FIND(); await wait(1200); out.back = I.fade; return out;
    });
    ok(r.held && r.f1 > 0.95 && r.f3 < 0.05 && r.back > 0.95, `card lost: held (${r.f1}), faded (${r.f3}), found again: back (${r.back})`);
  }
  if (!only) {
    await p.waitForSelector('#btn-explore:not([hidden])', { timeout: 30000 });
    await p.evaluate(() => { window.OLD = window.FE_INTRO; });
    await p.click('#btn-explore');
    await p.waitForFunction(() => !document.getElementById('explore-ui').hidden && document.getElementById('loading').hidden, null, { timeout: 60000 });
    const freed = await p.evaluate(() => window.OLD.freed);
    await p.waitForFunction(() => window.OLD.scanner === 'off', null, { timeout: 10000 });
    const left = await p.evaluate(() => [FE_COUNT.contexts(), FE_COUNT.workers, FE_CAMERA.opened]);
    ok(left.join() === '1,0,1', `Explore: ${left[0]} WebGL context, ${left[1]} workers, camera opened ${left[2]}×`);
    ok(freed && freed.geometries === 0 && freed.textures === 0, `Explore starts, the pop-up's memory is free (${JSON.stringify(freed)})`);
    await p.click('#btn-restart');
    await p.waitForFunction(() => !window.OLD, null, { timeout: 30000 });                 // Restart = a fresh page
    await p.waitForSelector('#btn-start:not([disabled])', { state: 'visible', timeout: 60000 }); await p.click('#btn-start');
    await p.waitForFunction(() => window.FE_INTRO && window.FE_INTRO.fold === 1, null, { timeout: 60000 });
    ok(true, 'Restart: the steps again, then the pop-up is built again and plays');
  }
  ok(errs.length === 0, 'no errors ' + errs.join(' | '));
  await b.close();
  console.log(fail ? `\n${fail} FAILED` : '\nALL PASS');
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FAIL', e.message, (global.ERRS || []).join(' | ').slice(0, 1500)); process.exit(1); });
