// Compiles a card picture into a MindAR scan target. Serve the site on :8080 first.
// Usage: node tools/compile-card.js /assets/images/card.png assets/targets/card.mind
// URL=http://localhost:8091/ uses another server. WIDTH=500 makes the scan file from a smaller copy of the picture
// (a much smaller file that is found just as fast; new-card.js picks the width). Also writes <file>.gz, the zipped copy phones download.
const { chromium } = require('playwright'); const fs = require('fs'), zlib = require('zlib');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader','--enable-webgl','--ignore-gpu-blocklist'] });
  const p = await b.newPage();
  p.on('pageerror', e => console.log('[err]', e.message));
  await p.goto((process.env.URL || 'http://localhost:8080/') + 'README.md');
  const data = await p.evaluate(async ([src, width]) => {
    const { Compiler } = await import('/vendor/mindar/mindar-image.prod.js');
    const im = new Image(); im.src = src; await im.decode();
    let pic = im;
    if (width && width < im.naturalWidth) {                      // shrink in half steps first: fine lines stay clean
      let w = im.naturalWidth, h = im.naturalHeight; const H = Math.round(h * width / w);
      const draw = (w2, h2) => { const k = document.createElement('canvas'); k.width = w2; k.height = h2; const g = k.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(pic, 0, 0, w2, h2); pic = k; w = w2; h = h2; };
      while (w / 2 > width) draw(Math.round(w / 2), Math.round(h / 2));
      draw(width, H);
    }
    const c = new Compiler();
    await c.compileImageTargets([pic], () => {});
    return Array.from(new Uint8Array(await c.exportData()));
  }, [process.argv[2], +process.env.WIDTH || 0]);
  const zip = zlib.gzipSync(Buffer.from(data), { level: 9 });
  fs.writeFileSync(process.argv[3], Buffer.from(data)); fs.writeFileSync(process.argv[3] + '.gz', zip);
  console.log('wrote', data.length, 'bytes, zipped', zip.length);
  await b.close();
})().catch(e => { console.error(e.message); process.exit(1); });
