// F2 follow-up: the gamelan sound set. Each event plays its sound ONCE; muted = nothing sounds;
// Assemble landing notes are throttled (≤ SOUNDS.landMax, ≥ SOUNDS.landGap apart, going up the scale);
// a sound never plays on top of itself. Uses window.FE_SOUND_LOG (requests + real starts).
// Serve the site on :8080 first.  Usage: node tools/test-sounds.js ["Pixel 7"]
const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ ...devices[process.argv[2] || 'Pixel 7'], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => { window.FE_SOUND_LOG = []; });
  const cdp = await ctx.newCDPSession(p);
  const tapAt = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y, id: 0 }] }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const vp = p.viewportSize();
  await p.goto('http://localhost:8080/?debug&skip');
  await p.waitForSelector('#explore-ui:not([hidden])', { state: 'attached', timeout: 120000 });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { FE.sound.preloadAll(); FE.sound.context.resume(); });
  await p.waitForFunction(() => FE.sound.context.state === 'running', null, { timeout: 10000 });
  await p.waitForTimeout(800);                                            // decoded
  const clear = () => p.evaluate(() => { FE_SOUND_LOG.length = 0; });
  const log = () => p.evaluate(() => FE_SOUND_LOG.slice());
  const starts = (L, n) => L.filter((s) => s.start && s.name === n);
  const reqs = (L) => L.filter((s) => !s.start && s.name !== 'land-try').map((s) => s.name);
  const R = { events: {} };
  const once = (key, L, name) => { R.events[key] = { requests: reqs(L).filter((x) => x === name).length, starts: starts(L, name).length }; return R.events[key].requests === 1 && R.events[key].starts === 1; };
  let ok = true;

  // 1. tap a dot → dot + lift
  await clear();
  const d = (await p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height])).find((x) => x.id === 'tower');
  await tapAt(d.x, d.y);
  await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 });
  let L = await log();
  ok = once('dot', L, 'dot') && ok; ok = once('lift', L, 'lift') && ok;
  R.dotThenLift = reqs(L).join(',');
  await p.waitForTimeout(1000);

  // 2. Animate → pop; Assemble → landing notes (throttled, rising) + click
  await clear();
  await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
  ok = once('pop', await log(), 'pop') && ok;
  await clear();
  await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 });
  await p.waitForTimeout(400);
  L = await log();
  ok = once('click', L, 'click') && ok;
  const lands = starts(L, 'land'), tries = L.filter((s) => s.name === 'land-try').length;
  const cfg = await p.evaluate(() => ({ gap: SOUNDS.landGap, max: SOUNDS.landMax, pieces: FE.view.animInfo().pieces.length }));
  const gaps = lands.slice(1).map((s, i) => s.t - lands[i].t);
  R.land = { pieces: cfg.pieces, tries, notes: lands.length, minGapMs: gaps.length ? Math.round(Math.min(...gaps)) : null, rates: lands.map((s) => +s.rate.toFixed(3)) };
  R.land.ok = lands.length >= 1 && lands.length <= cfg.max && (!gaps.length || Math.min(...gaps) >= cfg.gap * 1000 - 5) && lands.every((s, i) => !i || s.rate > lands[i - 1].rate);
  ok = R.land.ok && ok;

  // 3. Float ↔ Floor → gong thud (only when it really changes)
  await clear();
  await p.click('#mode-toggle button[data-mode="floor"]'); await p.waitForTimeout(300);
  await p.click('#mode-toggle button[data-mode="floor"]'); await p.waitForTimeout(300);
  ok = once('mode', await log(), 'mode') && ok;
  await p.click('#mode-toggle button[data-mode="float"]'); await p.waitForTimeout(300);

  // 4. pinch to Real size → kenong chime once (more pinching: no repeat)
  await clear();
  for (let i = 0; i < 80; i++) await p.evaluate(() => FE.view.pinch(1.08));
  for (let i = 0; i < 10; i++) await p.evaluate(() => FE.view.pinch(1.05));
  await p.waitForTimeout(400);
  ok = once('real', await log(), 'real') && ok;
  await p.click('#btn-reset-view'); await p.waitForTimeout(500);

  // 5. Snap: photo → kentongan; video → rising + falling bonang
  await p.click('#btn-snap'); await p.waitForSelector('#btn-shutter:not([hidden])', { timeout: 10000 }); await p.waitForTimeout(600);
  await clear();
  await p.click('#btn-shutter');
  await p.waitForSelector('#snap-preview:not([hidden])', { timeout: 30000 });
  ok = once('shutter', await log(), 'shutter') && ok;
  await p.click('#btn-snap-retake'); await p.waitForTimeout(500);
  await clear();
  await p.dispatchEvent('#btn-shutter', 'pointerdown');
  await p.waitForFunction(() => FE.snap.state().recording, null, { timeout: 20000 });
  await p.waitForTimeout(1500);
  await p.dispatchEvent('#btn-shutter', 'pointerup');
  await p.waitForSelector('#snap-preview:not([hidden])', { timeout: 30000 });
  L = await log();
  ok = once('recStart', L, 'recStart') && ok; ok = once('recStop', L, 'recStop') && ok;
  R.recOrder = reqs(L).join(',');
  ok = R.recOrder === 'recStart,recStop' && ok;
  await p.click('#btn-snap-retake'); await p.waitForTimeout(300);
  await p.click('#btn-snap-close'); await p.waitForTimeout(500);

  // 6. never on top of itself: the same sound 4× quickly → only ONE copy is still sounding
  await p.evaluate(() => { for (let i = 0; i < 4; i++) FE.sound.play('dot'); });
  await p.waitForTimeout(150);
  R.copiesAfter4Plays = await p.evaluate(() => FE.sound.active().dot);
  ok = R.copiesAfter4Plays === 1 && ok;

  // 7. explore all 5 → the 5/5 flourish once (and not on the earlier ones)
  await clear();
  await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
  for (const id of ['arch', 'dome', 'pilaster', 'brick']) {
    await p.evaluate((id) => FE.openElement(ELEMENTS.find((e) => e.id === id)), id);
    await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 });
    if (id !== 'brick') { const n = (await log()).filter((s) => s.name === 'done').length; if (n) R.doneTooEarly = true; }
    await p.click('#btn-back'); await p.waitForFunction(() => !FE.view, null, { timeout: 30000 });
  }
  await p.waitForTimeout(300);
  ok = once('done', await log(), 'done') && !R.doneTooEarly && ok;
  R.progress = await p.textContent('#progress-text');

  // 8. muted: requests still logged, nothing sounds
  await p.click('#btn-mute');
  await clear();
  const d2 = (await p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height])).find((x) => x.id === 'dome');
  await tapAt(d2.x, d2.y);
  await p.waitForFunction(() => FE.view && FE.view.phase === 'open', null, { timeout: 90000 });
  await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'exploded', null, { timeout: 30000 });
  await p.click('#btn-animate'); await p.waitForFunction(() => FE.view.animState === 'assembled', null, { timeout: 30000 });
  await p.waitForTimeout(400);
  L = await log();
  R.muted = { requests: reqs(L).length, starts: L.filter((s) => s.start).length, sounding: await p.evaluate(() => Object.values(FE.sound.active()).reduce((a, b) => a + b, 0)) };
  ok = R.muted.requests >= 3 && R.muted.starts === 0 && R.muted.sounding === 0 && ok;
  await p.click('#btn-mute');

  R.errors = errs;
  R.allOK = ok && !errs.length;
  console.log(JSON.stringify(R, null, 1));
  await b.close();
})();
