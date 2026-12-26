// F2: are the Animate pieces SOLID? For every model: build it, prepare the animator, and for every moving piece
// count the OPEN edges (an edge used by only one triangle after welding equal points) = holes / see-through cuts.
// Also: the assembled model is unchanged (same triangles as the original, caps hidden), caps only show when apart.
// Usage (serve the site on :8080 first): node tools/test-solid.js [modelId ...]
const { chromium } = require('playwright');
const fs = require('fs');
const S = process.env.S || '/tmp';
const IDS = process.argv.slice(2).length ? process.argv.slice(2) : ['horseshoe', 'pointed', 'rounded', 'tower', 'dome', 'pilaster', 'brick'];
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
  const p = await b.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto('http://localhost:8080/?models');
  await p.waitForFunction(() => window.PV && PV.ready, null, { timeout: 120000 });
  const R = {};
  for (const id of IDS) {
    R[id] = await p.evaluate(async (id) => {
      const THREE = await import('three');
      const { buildModel } = await import('/js/models/index.js');
      const { createAnimator, ANIM_PALETTE } = await import('/js/animate.js');
      const params = {};
      for (const [k, f] of [['horseshoe', 'arch-horseshoe'], ['pointed', 'arch-pointed'], ['rounded', 'arch-rounded']]) params[k] = (await import(`/js/models/${f}.js`)).PARAMS;
      const proto = await buildModel(id);
      const model = proto.clone(true);
      // a small renderer: assembled before/after pixels + a picture of the exploded model
      const W = 480, H = 480, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const rd = new THREE.WebGLRenderer({ canvas: cv, antialias: false, preserveDrawingBuffer: true });
      const scene = new THREE.Scene(); scene.background = new THREE.Color('#8a7a66');
      scene.add(new THREE.HemisphereLight(0xffffff, 0x666655, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(3, 6, 5); scene.add(dl);
      scene.add(model);
      const bb = new THREE.Box3().setFromObject(model), c0 = bb.getCenter(new THREE.Vector3()), r0 = bb.getSize(new THREE.Vector3()).length();
      const cam = new THREE.PerspectiveCamera(35, 1, 0.01, 500);
      const shoot = (far = 1) => { cam.position.copy(c0).add(new THREE.Vector3(0.55, 0.3, 1).normalize().multiplyScalar(r0 * 1.5 * far)); cam.lookAt(c0); rd.render(scene, cam); return cv.toDataURL('image/png'); };
      const pix = () => { const g = rd.getContext(); const a = new Uint8Array(W * H * 4); g.readPixels(0, 0, W, H, g.RGBA, g.UNSIGNED_BYTE, a); return a; };
      shoot(); const before = pix();
      const tris = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m.visible) n += m.geometry.attributes.position.count / 3; }); return n; };
      const lidsVisible = (o) => { let n = 0; o.traverse((m) => { if (m.isMesh && m.userData.lid && m.visible) n++; }); return n; };
      const triCount = tris(model);
      const an = createAnimator(model, id, { params });
      const tp = performance.now(); const objs = an.pieceObjects(); const prepMs = Math.round(performance.now() - tp);
      model.updateMatrixWorld(true);
      const lidsAssembled = lidsVisible(model);        // assembled: lids hidden
      const inv = new THREE.Matrix4(), mm = new THREE.Matrix4(), v = new THREE.Vector3();
      const q = (x) => Math.round(x * 2000);           // weld at 0.5 mm
      const pieceSet = new Set(objs), lidInfo = an.lidInfo();
      const pieces = objs.map((o, pi) => {
        inv.copy(o.matrixWorld).invert();
        const edges = new Map(); let n = 0, len = 0;
        const list = [];                                  // this piece's meshes (not the meshes of pieces inside it)
        const walk = (x) => { if (x.isMesh) list.push(x); for (const ch of x.children) if (!pieceSet.has(ch)) walk(ch); };
        walk(o);
        if (lidInfo[pi].loops === undefined) return { part: o.userData.part || o.name, hidden: true, tris: 0, open: 0, openM: 0 };
        list.forEach((m) => {
          if (m.material && (m.material.alphaTest > 0)) return;              // see-through textures (jali): not solid by design
          mm.multiplyMatrices(inv, m.matrixWorld);
          const a = m.geometry.attributes.position, keys = [];
          for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(mm); keys.push(`${q(v.x)},${q(v.y)},${q(v.z)}`); }
          for (let i = 0; i < a.count; i += 3) {
            n++;
            for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) {
              const k1 = keys[i + x], k2 = keys[i + y]; if (k1 === k2) continue;
              const k = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
              edges.set(k, (edges.get(k) || 0) + 1);
            }
          }
        });
        // open edges; an open edge that overlaps another open edge on the same line is a "T-junction"
        // (a long triangle edge meeting several short ones): no gap, nothing to see through → not counted
        const segs = [...edges].filter(([, c]) => c === 1).map(([k]) => k.split('|').map((t) => t.split(',').map((x) => Number(x) / 2000)));
        const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
        const onLine = (p0, [a, b]) => { const d = sub(b, a), L2 = dot(d, d), t = dot(sub(p0, a), d) / L2; const c = [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t]; return [Math.hypot(...sub(p0, c)), t]; };
        const overlaps = (e, f) => { const [d0, t0] = onLine(f[0], e), [d1, t1] = onLine(f[1], e); return d0 < 6e-4 && d1 < 6e-4 && Math.min(Math.max(t0, t1), 1) - Math.max(Math.min(t0, t1), 0) > 1e-3; };
        let open = 0; const sample = [];
        for (const e of segs) {
          if (segs.some((f) => f !== e && (overlaps(e, f) || overlaps(f, e)))) continue;
          open++; len += Math.hypot(...sub(e[0], e[1])); if (open <= 16) sample.push(e.map((q) => q.map((x) => +x.toFixed(3))));
        }
        return { part: o.userData.part || o.name, tris: n, open, openM: +len.toFixed(3), skipped: lidInfo[pi].skipped, sample };
      });
      // caps visible only when apart
      an.explode(); for (let i = 0; i < 80; i++) an.update(1 / 30);
      const lidsApart = lidsVisible(model);
      // palette: every poster colour is one of the Teal pastel colours (see-through jali textures are ×1.15 brighter: skipped)
      const pal = new Set(Object.values(ANIM_PALETTE).map((h) => new THREE.Color(h).getHexString()));
      const offPalette = new Set(); const used = new Set();
      model.traverse((m) => { if (m.isMesh && m.material && !(m.material.alphaTest > 0)) { const h = m.material.color.getHexString(); used.add(h); if (!pal.has(h)) offPalette.add(h); } });
      const edgesVis = (o) => { let n = 0; o.traverse((x) => { if (x.userData.edge && x.visible) n++; }); return n; };
      const edgesApart = edgesVis(model);
      const apartPng = shoot(1.35);
      // lids face OUTWARDS: every edge of a lid's outline must run the OPPOSITE way to the surface edge it meets
      // (that is how a closed solid's faces all point out). Where other solids meet on the same line their edges come in pairs,
      // so the rule is: opposite edges ≥ same-way edges, and at least one opposite.
      let lidChecked = 0, lidInward = 0; const badLids = [];
      const P3 = (a, i, m) => new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(m);
      for (const o of objs) {
        const lidsHere = [], solid = [];
        const walk = (x) => { if (x.isMesh) (x.userData.lid ? lidsHere : solid).push(x); for (const ch of x.children) if (!pieceSet.has(ch)) walk(ch); };
        walk(o);
        if (!lidsHere.length) continue;
        o.updateMatrixWorld(true);
        const segs = [];                                     // directed surface edges
        for (const m of solid) { if (m.material.alphaTest > 0) continue; const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i += 3) for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) segs.push([P3(a, i + x, m.matrixWorld), P3(a, i + y, m.matrixWorld)]); }
        for (const l of lidsHere) {
          const a = l.geometry.attributes.position, cnt = new Map(), es = [];
          const key = (v) => `${Math.round(v.x * 1e4)},${Math.round(v.y * 1e4)},${Math.round(v.z * 1e4)}`;
          for (let i = 0; i < a.count; i += 3) for (const [x, y] of [[0, 1], [1, 2], [2, 0]]) {
            const A = P3(a, i + x, l.matrixWorld), B = P3(a, i + y, l.matrixWorld), k1 = key(A), k2 = key(B), k = k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1;
            cnt.set(k, (cnt.get(k) || 0) + 1); es.push([A, B, k]);
          }
          const boundary = es.filter((e) => cnt.get(e[2]) === 1);
          const step = Math.max(1, Math.floor(boundary.length / 24));
          for (let j = 0; j < boundary.length; j += step) {
            const [A, B] = boundary[j], d = B.clone().sub(A), L = d.length(); d.divideScalar(L);
            let same = 0, opp = 0;
            for (const [C, D] of segs) {
              const e = D.clone().sub(C), Le = e.length(); if (Le < 1e-6) continue; e.divideScalar(Le);
              const dd = d.dot(e); if (Math.abs(dd) < 0.9999) continue;
              const off = C.clone().sub(A); if (off.clone().sub(d.clone().multiplyScalar(off.dot(d))).length() > 3e-4) continue;
              const t0 = C.clone().sub(A).dot(d), t1 = D.clone().sub(A).dot(d);
              if (Math.min(Math.max(t0, t1), L) - Math.max(Math.min(t0, t1), 0) < 1e-4) continue;
              if (dd > 0) same++; else opp++;
            }
            lidChecked++; if (!(opp > 0 && opp >= same)) { lidInward++; if (badLids.length < 20) badLids.push(`${o.userData.part || o.name} same ${same} opp ${opp} at ${A.toArray().map((x) => x.toFixed(3))} → ${B.toArray().map((x) => x.toFixed(3))}`); }
          }
        }
      }
      an.assemble(); for (let i = 0; i < 80; i++) an.update(1 / 30);
      shoot(); const after = pix();
      const edgesBack = edgesVis(model);
      let diff = 0; for (let i = 0; i < before.length; i += 4) if (Math.abs(before[i] - after[i]) + Math.abs(before[i + 1] - after[i + 1]) + Math.abs(before[i + 2] - after[i + 2]) > 24) diff++;
      rd.dispose();
      return { tris: tris(model), lidsAssembled, lidsApart, lidsBack: lidsVisible(model), pieces, lidChecked, lidInward, pixelsChanged: diff, apartPng, badLids, prepMs, offPalette: [...offPalette], used: used.size, edgesApart, edgesBack };
    }, id);
  }
  let worst = 0;
  for (const [id, r] of Object.entries(R)) {
    fs.writeFileSync(`${S}/solid-${id}.png`, Buffer.from(r.apartPng.split(',')[1], 'base64'));
    r.ok = r.pieces.every((pc) => !pc.open) && !r.offPalette.length && r.edgesApart > 0 && r.edgesBack === 0 && r.lidsAssembled === 0 && r.lidsBack === 0 && r.lidInward === 0 && r.pixelsChanged < 0.002 * 480 * 480;
    console.log(`== ${r.ok ? 'OK  ' : 'FAIL'} ${id}: lid edges facing the right way ${r.lidChecked - r.lidInward}/${r.lidChecked} · assembled pixels changed ${r.pixelsChanged} · prepare ${r.prepMs} ms`);
    console.log(`   lids shown: assembled ${r.lidsAssembled}, apart ${r.lidsApart}, back ${r.lidsBack} · edge lines apart ${r.edgesApart}, back ${r.edgesBack} · poster colours used ${r.used}, off the palette: ${r.offPalette.join(' ') || 'none'}`);
    delete r.apartPng;
    if (r.badLids.length) console.log('   doubtful lid edges: ' + r.badLids.join('\n      '));
    for (const pc of r.pieces) { if (pc.hidden) { console.log(`  --   ${pc.part} (hidden while apart)`); continue; } console.log(`  ${pc.open ? 'OPEN' : 'ok  '} ${pc.part.padEnd(34)} tris ${String(pc.tris).padStart(6)}  open edges ${pc.open} (${pc.openM} m)${pc.skipped ? ' · not flat: ' + pc.skipped : ''}`); worst += pc.open; if (pc.open && process.env.SHOW) console.log('    ' + JSON.stringify(pc.sample)); }
  }
  console.log('total open edges', worst, 'errors', JSON.stringify(errs));
  console.log('allOK', Object.values(R).every((r) => r.ok) && !errs.length);
  if (!Object.values(R).every((r) => r.ok) || errs.length) process.exitCode = 1;   // a wrong answer = the test fails
  await b.close();
})();
