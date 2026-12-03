// Compiles a card picture into a MindAR scan target. Serve the site on :8080 first.
// Usage: node tools/compile-card.js /assets/images/card.png assets/targets/card.mind
// Usage: node compile.js <card image URL path> <out.mind>   (site served on :8080)
const { chromium } = require('playwright'); const fs = require('fs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('[err]', e.message));
  await p.goto('http://localhost:8080/README.md');
  const data = await p.evaluate(async (src) => {
    const { Compiler } = await import('/vendor/mindar/mindar-image.prod.js');
    const im = new Image(); im.src = src; await im.decode();
    const c = new Compiler();
    await c.compileImageTargets([im], () => {});
    return Array.from(new Uint8Array(await c.exportData()));
  }, process.argv[2]);
  fs.writeFileSync(process.argv[3], Buffer.from(data)); console.log('wrote', data.length, 'bytes');
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
