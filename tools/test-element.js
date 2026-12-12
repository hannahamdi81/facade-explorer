// Tests Phase C (element view, 3-arch frame, gestures, Back + progress) in gyro mode.
// Serve the site on :8080 first.  Usage: S=<screenshot folder> node tools/test-element.js "Pixel 7" pixel
const { chromium, devices } = require('playwright');
const S = process.env.S || '/tmp';
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist',
    '--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'] });
  const ctx = await b.newContext({ ...devices[process.argv[2]], permissions: ['camera'] });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  const cdp = await ctx.newCDPSession(p);
  const pre = `${S}/${process.argv[3]}`, vp = p.viewportSize(), cx = vp.width / 2, cy = vp.height / 2;
  const R = {};
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i })) });
  const drag1 = async (dx, dy) => { await touch('touchStart', [[cx, cy]]); for (let i = 1; i <= 6; i++) await touch('touchMove', [[cx + dx * i / 6, cy + dy * i / 6]]); await touch('touchEnd', []); };
  const two = async (fn) => { // fn(i) → [[x1,y1],[x2,y2]] for step i (0..6)
    await touch('touchStart', fn(0)); for (let i = 1; i <= 6; i++) await touch('touchMove', fn(i)); await touch('touchEnd', []); };
  const g = () => p.evaluate(() => FE.view && FE.view.gestureState());
  const dots = () => p.evaluate(([w, h]) => FE.world.scene3d.screenPositions(FE.world.camera, w, h), [vp.width, vp.height]);
  const tapAt = async (x, y) => { await touch('touchStart', [[x, y]]); await touch('touchEnd', []); };

  await p.goto('http://localhost:8080/?debug&skip'); await p.addStyleTag({ content: '.debug-log{display:none!important}' });
  await p.waitForSelector('#explore-ui:not([hidden])', { state: 'attached', timeout: 120000 });
  await p.waitForTimeout(1500);

  // ---- tap dot 4 (Pilaster) on screen → element view ----
  const d = (await dots()).find(d => d.id === 'pilaster');
  await p.mouse.click(d.x + 15, d.y);
  await p.waitForFunction(() => FE.view, null, { timeout: 60000 }); await p.waitForTimeout(1200);
  R.pilasterTitle = await p.textContent('#element-title');
  R.facadeHidden = await p.evaluate(() => FE.world.scene3d.faded);
  await p.screenshot({ path: pre + '-c1-pilaster.png' });
  // gestures
  await drag1(120, 0); R.afterDrag = await g();
  await two(i => [[cx - 60 - i * 15, cy], [cx + 60 + i * 15, cy]]); R.afterPinch = await g();
  await two(i => [[cx - 80, cy - i * 12], [cx + 80, cy - i * 12]]); R.afterPan = await g();
  await two(i => { const a = i * 0.08; return [[cx - 80 * Math.cos(a), cy - 80 * Math.sin(a)], [cx + 80 * Math.cos(a), cy + 80 * Math.sin(a)]]; }); R.afterTwist = await g();
  await p.waitForTimeout(800); await p.screenshot({ path: pre + '-c2-gestures.png' });
  await p.click('#btn-reset-view'); R.afterReset = await g();
  await p.click('#btn-back'); await p.waitForTimeout(1200);
  R.progressAfterPilaster = await p.textContent('#progress-text');
  R.backToFacade = !(await p.evaluate(() => FE.world.scene3d.faded)) && await p.isVisible('#btn-recenter');
  await p.screenshot({ path: pre + '-c3-back.png' });

  // ---- arches: grid, focus, swap, back to all ----
  const a = (await dots()).find(d => d.id === 'arch');
  await p.mouse.click(a.x, a.y);
  await p.waitForFunction(() => FE.view && FE.view.isArches, null, { timeout: 60000 }); await p.waitForTimeout(1500);
  R.archHint = await p.textContent('#element-hint');
  await p.screenshot({ path: pre + '-c4-arch-grid.png' });
  await tapAt(cx + vp.width * 0.2, cy - vp.height * 0.08); await p.waitForTimeout(1500);   // top-right = Pointed
  R.focused1 = await p.textContent('#element-title');
  await p.screenshot({ path: pre + '-c5-arch-pointed.png' });
  R.othersHidden = await p.evaluate(() => FE.world.scene.children.some((o) => o.isGroup) && FE.view.root.children.filter((o) => o.isGroup && o.visible).length === 1);
  await tapAt(cx, cy + vp.height * 0.12); await p.waitForTimeout(800);    // tapping where Rounded was: nothing happens (hidden)
  R.stillPointed = await p.textContent('#element-title');
  await p.click('#btn-all-arches'); await p.waitForTimeout(1200);         // all 3 + frame come back
  R.allBack = await p.evaluate(() => FE.view.root.children.filter((o) => o.isGroup && o.visible).length);
  await tapAt(cx, cy + vp.height * 0.12); await p.waitForTimeout(1500);   // bottom-centre = Rounded
  R.focused2 = await p.textContent('#element-title');
  await drag1(-90, 30); R.archGesture = await g();
  await p.screenshot({ path: pre + '-c6-arch-rounded.png' });
  await p.click('#btn-all-arches'); await p.waitForTimeout(800);
  R.afterAllArches = await p.textContent('#element-title');
  await p.click('#btn-back'); await p.waitForTimeout(1200);
  R.progressAfterArches = await p.textContent('#progress-text');

  // ---- the other 3 elements open and close ----
  for (const id of ['tower', 'dome', 'brick']) {
    await p.evaluate((id) => FE.openElement(ELEMENTS.find(e => e.id === id)), id);
    await p.waitForFunction(() => FE.view, null, { timeout: 60000 }); await p.waitForTimeout(1400);
    await p.screenshot({ path: `${pre}-c7-${id}.png` });
    await p.click('#btn-back'); await p.waitForTimeout(900);
  }
  R.progressFinal = await p.textContent('#progress-text');
  R.toast = await p.textContent('#toast');
  await p.screenshot({ path: pre + '-c8-all-done.png' });
  R.errors = errs.filter(e => !/fonts\.g/.test(e));
  console.log(JSON.stringify(R, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v, 1));
  await b.close();
})().catch(e => { console.error('FAIL', e.message); process.exit(1); });
