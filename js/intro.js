/* =========================================================
   INTRO (E2): scan the card → a big, lively POP-UP BURST.
   Uses MindAR (image tracking) + three.js (3D graphics).
   Sizes are in "card widths": 1 = the width of the card, y up, z out of the card.

   Like a pop-up book, the card's own art comes off in layers (made by tools/card-layers.py):
     songket backdrop (behind everything, wider than the card) → sun + turning rays →
     drifting clouds → the facade (stands up, bigger, with a flash) → the songket border (a step
     in front) → the 3D title "MUZIUM TEKSTIL NEGARA" (thick letters, small bounce).
   Then textile motifs spiral out towards the camera, awan larat ribbons swirl round the facade,
   and glitter twinkles all over the screen. After the burst everything stays ALIVE (sparkles
   twinkle, motifs float, rays turn, clouds drift, ribbons wave) until "Explore the Facade".
   The layers always LEAN TOWARDS THE PHONE (between INTRO.lean degrees), so they are never seen
   edge-on, whether the card lies on a table or is held up; their depths give real parallax.
   Card lost: the scene stays where it was for INTRO.hold s, then fades; it comes back (no restart).
   Slow phone: the frame time is measured during the burst and the scene gets lighter by itself
   (fewer motifs / sparkles, lower resolution). Sounds: burst, sparkle, title (gamelan set, mute respected).
   Without a pop-up (the old placeholder card) the card itself lifts, with the same burst around it.
   Test info: window.FE_INTRO.
   ========================================================= */
import * as THREE from "three";
import { MindARThree } from "mindar-image-three";
import { FontLoader } from "three/addons/loaders/FontLoader.js";
import { TextGeometry } from "three/addons/geometries/TextGeometry.js";
import { sound } from "./sound.js";

const loader = new THREE.TextureLoader();
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeBack = (x) => { x = clamp01(x); const c = 1.6; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };   // small overshoot
const lerp = (a, b, k) => a + (b - a) * k;
const DEG = Math.PI / 180;
const [RED, NAVY, CREAM, BLUSH, MIST] = INTRO.colors;
const PAPER = 0xeee3d1;

function tex(src) { const t = loader.load(src); t.colorSpace = THREE.SRGBColorSpace; return t; }
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function plane(w, h, mat) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); }
function star4(g, x, y, r, fill) {
  const k = r * 0.16;
  g.beginPath(); g.moveTo(x, y - r);
  g.quadraticCurveTo(x + k, y - k, x + r, y); g.quadraticCurveTo(x + k, y + k, x, y + r);
  g.quadraticCurveTo(x - k, y + k, x - r, y); g.quadraticCurveTo(x - k, y - k, x, y - r);
  g.closePath(); g.fillStyle = fill; g.fill();
}

/* ---------- drawn-in-code textures (card colours) ---------- */
function sunTexture() {           // the light-red sun disc, a soft glow round it
  return canvasTex(512, 512, (g, w) => {
    const c = w / 2, r = w * 0.36;
    const glow = g.createRadialGradient(c, c, r * 0.9, c, c, w / 2);
    glow.addColorStop(0, BLUSH + "aa"); glow.addColorStop(1, BLUSH + "00");
    g.fillStyle = glow; g.fillRect(0, 0, w, w);
    g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fillStyle = BLUSH; g.fill();
  });
}
function raysTexture() {          // red rays + a navy dashed arc + small red dots, like the card (drawn round, so it can turn)
  return canvasTex(1024, 1024, (g, w) => {
    const c = w / 2, R = w * 0.255;   // sun radius in this texture (the plane is sized to match)
    g.lineCap = "round";
    for (let i = 0; i < 44; i++) {
      const a = (i / 44) * Math.PI * 2, long = i % 2 ? 1.17 : 1.25;
      g.beginPath(); g.moveTo(c + Math.cos(a) * R * 1.07, c + Math.sin(a) * R * 1.07);
      g.lineTo(c + Math.cos(a) * R * long, c + Math.sin(a) * R * long);
      g.strokeStyle = RED; g.lineWidth = 7; g.stroke();
    }
    g.setLineDash([18, 14]); g.beginPath(); g.arc(c, c, R * 1.34, 0, Math.PI * 2); g.strokeStyle = NAVY; g.lineWidth = 5; g.stroke();
    g.setLineDash([]);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2 + 0.13; g.beginPath(); g.arc(c + Math.cos(a) * R * 1.5, c + Math.sin(a) * R * 1.5, 9, 0, Math.PI * 2); g.fillStyle = i % 3 ? RED : NAVY; g.fill(); }
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.4; star4(g, c + Math.cos(a) * R * 1.62, c + Math.sin(a) * R * 1.62, 18, NAVY); }
  });
}
function patternTexture() {       // the songket diamond backdrop, soft edges
  return canvasTex(1024, 640, (g, w, h) => {
    g.fillStyle = CREAM; g.fillRect(0, 0, w, h);
    const s = 56;
    for (let y = -s; y < h + s; y += s / 2) for (let x = -s; x < w + s; x += s) {
      const ox = x + ((y / (s / 2)) % 2 ? s / 2 : 0);
      g.strokeStyle = BLUSH; g.lineWidth = 3;
      g.beginPath(); g.moveTo(ox, y - s / 2); g.lineTo(ox + s / 2, y); g.lineTo(ox, y + s / 2); g.lineTo(ox - s / 2, y); g.closePath(); g.stroke();
      g.fillStyle = (Math.round(ox / s) + Math.round(y / s)) % 3 ? BLUSH : RED;
      g.beginPath(); g.moveTo(ox, y - 8); g.lineTo(ox + 8, y); g.lineTo(ox, y + 8); g.lineTo(ox - 8, y); g.closePath(); g.fill();
      g.fillStyle = MIST; g.beginPath(); g.arc(ox + s / 2, y, 3, 0, Math.PI * 2); g.fill();
    }
    // a red + navy songket band along the bottom, then soft fading edges
    for (let x = 0; x < w; x += 32) { g.fillStyle = RED; g.beginPath(); g.moveTo(x, h - 10); g.lineTo(x + 16, h - 38); g.lineTo(x + 32, h - 10); g.fill(); }
    g.fillStyle = NAVY; g.fillRect(0, h - 10, w, 10);
    g.globalCompositeOperation = "destination-in";
    const r = g.createRadialGradient(w / 2, h * 0.8, h * 0.2, w / 2, h * 0.8, w * 0.62);
    r.addColorStop(0, "rgba(0,0,0,0.95)"); r.addColorStop(0.75, "rgba(0,0,0,0.75)"); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}
function diamondMotif() {         // songket diamond motif (in code)
  return canvasTex(256, 256, (g, w) => {
    const c = w / 2, d = (r, f) => { g.beginPath(); g.moveTo(c, c - r); g.lineTo(c + r, c); g.lineTo(c, c + r); g.lineTo(c - r, c); g.closePath(); g.fillStyle = f; g.fill(); };
    d(118, NAVY); d(104, RED); d(78, CREAM); d(58, BLUSH); d(34, RED); d(14, CREAM);
  });
}
function starMotif() {            // bunga cengkih-like star (in code)
  return canvasTex(256, 256, (g, w) => { star4(g, w / 2, w / 2, 120, NAVY); star4(g, w / 2, w / 2, 96, BLUSH); star4(g, w / 2, w / 2, 40, RED); });
}
function sparkTexture() {         // glitter: a white 4-point star with a soft core (tinted per point)
  return canvasTex(64, 64, (g, w) => {
    const gl = g.createRadialGradient(32, 32, 0, 32, 32, 14); gl.addColorStop(0, "rgba(255,255,255,0.9)"); gl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gl; g.fillRect(0, 0, w, w); star4(g, 32, 32, 30, "#ffffff");
  });
}
function flashTexture() {
  return canvasTex(256, 256, (g, w) => {
    const r = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    r.addColorStop(0, "rgba(255,252,244,1)"); r.addColorStop(0.35, "rgba(251,246,236,0.7)"); r.addColorStop(1, "rgba(237,187,169,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, w);
    for (let i = 0; i < 12; i++) { g.save(); g.translate(w / 2, w / 2); g.rotate(i * Math.PI / 6); g.fillStyle = "rgba(255,250,240,0.55)"; g.fillRect(-2, 0, 4, w * 0.48); g.restore(); }
  });
}

async function loadPopup() {
  if (!CARD.popup) return null;
  try {
    const r = await fetch(CARD.popup);
    if (!r.ok) return null;
    const p = await r.json();
    const dir = CARD.popup.replace(/[^/]*$/, "");
    return { ...p, dir, cutout: dir + "facade-cutout.png", mask: dir + "facade-mask.png", shadow: dir + "facade-shadow.png" };
  } catch (e) { return null; }
}
async function loadFont() {
  try { return await new FontLoader().loadAsync(INTRO.titleFont); } catch (e) { console.warn("title font", e); return null; }
}

/* ======================= BUILD ======================= */
function buildDiorama(popup, font) {
  const root = new THREE.Group();
  const H = CARD.aspect;
  const P = { popup: !!popup, layers: [], mats: [], motifSets: [], ribbons: [], theta: (INTRO.lean || [15, 70])[0] * DEG, fadeK: 1, quality: 3 };
  const track = (m, o = 1) => { m.transparent = true; m.userData.o = o; P.mats.push(m); return m; };

  // card, drawn over the real one (paper cut-out holes where the layers were)
  const cardMat = track(new THREE.MeshBasicMaterial({ map: tex(popup && popup.base ? popup.dir + popup.base : CARD.image) }));
  P.card = new THREE.Group();
  P.cardPlane = plane(1, H, cardMat); P.card.add(P.cardPlane);
  const edge = plane(1.05, H + 0.05, track(new THREE.MeshBasicMaterial({ color: CREAM })));
  edge.position.z = -0.002; P.card.add(edge);
  root.add(P.card);

  const hingeY = popup ? H / 2 - popup.hinge * H : -H * 0.18;
  const cx = popup ? ((popup.x0 + popup.x1) / 2 - 0.5) : 0;
  const pw = popup ? popup.x1 - popup.x0 : 0.9;
  const ph = popup ? (popup.y1 - popup.y0) * H : 0.55;
  const S = INTRO.facadeScale || 1.3;
  Object.assign(P, { hingeY, cx, pw, ph, S });
  const cardXY = (fx, fy) => [fx - 0.5 - cx, H / 2 - fy * H - hingeY];     // card fraction → position from the hinge

  // a layer: a pivot on the hinge line (leans by `lean` × the live angle) + the object moving from its place on the card
  const layer = (obj, o) => {
    const pivot = new THREE.Group(); pivot.position.set(cx, hingeY, 0); root.add(pivot); pivot.add(obj);
    const L = { obj, pivot, lean: 1, delay: 0, dur: 0.9, ease: easeOut, from: { x: 0, y: 0, z: 0.001, s: 1 }, to: { x: 0, y: 0, z: 0, s: 1 }, ...o };
    obj.position.set(L.from.x, L.from.y, L.from.z); obj.scale.setScalar(L.from.s);
    P.layers.push(L); return L;
  };

  if (popup) {
    // hole the facade leaves + its soft shadow
    P.hole = plane(pw, ph, track(new THREE.MeshBasicMaterial({ color: PAPER, alphaMap: tex(popup.mask), alphaTest: 0.5 })));
    P.hole.position.set(cx, hingeY + ph / 2, 0.001); P.card.add(P.hole);
    const [sx, sy] = popup.shadowPad;
    P.shadowMat = track(new THREE.MeshBasicMaterial({ color: NAVY, alphaMap: tex(popup.shadow), opacity: 0, depthWrite: false }), 0);
    P.shadow = plane(pw * (1 + 2 * sx), ph * (1 + 2 * sy), P.shadowMat);
    P.shadowGroup = new THREE.Group(); P.shadowGroup.position.set(cx, hingeY, 0.002);
    P.shadow.position.y = ph / 2; P.shadowGroup.add(P.shadow); P.card.add(P.shadowGroup);
  }
  const topY = ph * S;                                         // top of the standing facade (from the hinge)

  // 1. songket backdrop: far behind, wider than the card
  {
    const m = track(new THREE.MeshBasicMaterial({ map: patternTexture(), depthWrite: false, side: THREE.DoubleSide }), 0);
    const o = plane(2.5, 1.56, m); o.renderOrder = 1;
    P.backdrop = layer(o, { lean: 1.12, delay: 0.1, dur: 1.0, from: { x: 0, y: 0.3, z: -0.05, s: 0.35 }, to: { x: 0, y: topY * 0.62, z: 0.004, s: 1 }, fadeIn: [0.1, 0.6, 1] });
  }
  // 2. sun + rays
  if (popup && popup.sun) {
    const r = popup.sun.r, [sx, sy] = cardXY(popup.sun.cx, popup.sun.cy);
    const sm = track(new THREE.MeshBasicMaterial({ map: sunTexture(), depthWrite: false }));
    const sun = plane(r * 2 / 0.72, r * 2 / 0.72, sm); sun.renderOrder = 2;
    P.sun = layer(sun, { delay: 0.2, dur: 1.0, from: { x: sx, y: sy, z: 0.0008, s: 1 }, to: { x: sx * 0.3, y: topY * 0.66, z: 0.03, s: 1.45 } });
    const rm = track(new THREE.MeshBasicMaterial({ map: raysTexture(), depthWrite: false }), 0);
    const rays = plane(r * 2 / 0.51, r * 2 / 0.51, rm); rays.renderOrder = 2;
    P.rays = layer(rays, { delay: 0.3, dur: 1.1, from: { x: sx, y: sy, z: 0.0009, s: 0.8 }, to: { x: sx * 0.3, y: topY * 0.66, z: 0.035, s: 1.45 }, fadeIn: [0.3, 0.7, 1] });
  } else {
    const sm = track(new THREE.MeshBasicMaterial({ map: sunTexture(), depthWrite: false }), 0);
    const sun = plane(0.8, 0.8, sm); sun.renderOrder = 2;
    P.sun = layer(sun, { delay: 0.2, dur: 1.0, from: { x: 0, y: 0.3, z: 0.001, s: 0.4 }, to: { x: 0, y: topY * 0.7, z: 0.03, s: 1.2 }, fadeIn: [0.2, 0.6, 1] });
    const rm = track(new THREE.MeshBasicMaterial({ map: raysTexture(), depthWrite: false }), 0);
    const rays = plane(1.1, 1.1, rm); rays.renderOrder = 2;
    P.rays = layer(rays, { delay: 0.3, dur: 1.1, from: { x: 0, y: 0.3, z: 0.001, s: 0.5 }, to: { x: 0, y: topY * 0.7, z: 0.035, s: 1.2 }, fadeIn: [0.3, 0.7, 1] });
  }
  // 3. clouds: lift to different heights and depths, then drift
  if (popup && popup.clouds) {
    popup.clouds.forEach((c, i) => {
      const w = c.x1 - c.x0, h = (c.y1 - c.y0) * H, [x, y] = cardXY((c.x0 + c.x1) / 2, (c.y0 + c.y1) / 2);
      const m = track(new THREE.MeshBasicMaterial({ map: tex(popup.dir + c.file), depthWrite: false, side: THREE.DoubleSide }));
      const o = plane(w, h, m); o.renderOrder = 3;
      const side = x < 0 ? -1 : 1;
      const L = layer(o, { delay: 0.35 + i * 0.08, dur: 1.0,
        from: { x, y, z: 0.001, s: 1 }, to: { x: x * 1.5 + side * 0.08, y: topY * (0.55 + 0.22 * ((i * 7) % 4) / 3) + 0.05, z: 0.07 + i * 0.06, s: 1.7 } });
      L.drift = { amp: 0.035 + 0.01 * i, speed: 0.25 + 0.07 * i, phase: i * 1.7 };
    });
  }
  // 4. the facade: stands up, bigger (front = the drawing, back = paper)
  if (popup) {
    const g = new THREE.Group();
    const front = plane(pw, ph, new THREE.MeshBasicMaterial({ map: tex(popup.cutout), alphaTest: 0.5 }));
    const back = plane(pw, ph, new THREE.MeshBasicMaterial({ color: 0xf3ebdc, alphaMap: tex(popup.mask), alphaTest: 0.5 }));
    back.rotation.y = Math.PI; front.position.y = back.position.y = ph / 2;
    front.renderOrder = back.renderOrder = 5;
    g.add(front, back);
    P.facadeMats = [front.material, back.material];
    P.facade = layer(g, { delay: 0.25, dur: 1.0, ease: easeInOut, from: { x: 0, y: 0, z: 0.002, s: 1 }, to: { x: 0, y: 0, z: 0.14, s: S } });
  } else {
    P.facade = null;   // placeholder: the card itself lifts (see animate)
  }
  // 5. songket border: folds up in front like a step
  if (popup && popup.border) {
    const b = popup.border, w = b.x1 - b.x0, h = (b.y1 - b.y0) * H, [x, y] = cardXY((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2);
    const m = track(new THREE.MeshBasicMaterial({ map: tex(popup.dir + "border.png"), side: THREE.DoubleSide }));
    const o = plane(w, h, m); o.renderOrder = 6;
    P.border = layer(o, { lean: 0.55, delay: 0.6, dur: 0.9, from: { x, y, z: 0.003, s: 1 }, to: { x: 0, y: -h * 0.2, z: 0.32, s: 1.2 } });
    // the band it leaves on the card: plain paper
    const hole = plane(w, h, track(new THREE.MeshBasicMaterial({ color: PAPER })));
    hole.position.set(x + cx, y + hingeY, 0.0012); P.card.add(hole);
  }
  // 6. 3D title, above the facade
  if (font) {
    const lines = INTRO.title || ["MUZIUM TEKSTIL", "NEGARA"];
    const g = new THREE.Group();
    const cols = [[NAVY, "#0e1529"], [RED, "#6e2018"]];
    let y = 0;
    const geos = lines.map((t) => { const geo = new TextGeometry(t, { font, size: 1, height: 0.22, curveSegments: 3, bevelEnabled: false }); geo.computeBoundingBox(); return geo; });
    const widest = Math.max(...geos.map((g2) => g2.boundingBox.max.x - g2.boundingBox.min.x));
    const k = Math.min(1.25, pw * S * 1.02) / widest;                // the title is as wide as the standing facade
    geos.forEach((geo, i) => {
      const bb = geo.boundingBox, [c1, c2] = cols[Math.min(i, 1)];
      const mats = [track(new THREE.MeshBasicMaterial({ color: c1 })), track(new THREE.MeshBasicMaterial({ color: c2 }))];
      const m = new THREE.Mesh(geo, mats);
      const lineK = i === 0 ? k : k * 1.15;                         // NEGARA a bit bigger, like the card
      m.scale.setScalar(lineK);
      m.position.set(-(bb.min.x + bb.max.x) / 2 * lineK, y - bb.max.y * lineK, 0);
      m.renderOrder = 7;
      y -= (bb.max.y - bb.min.y) * lineK * 1.12;
      g.add(m);
    });
    const tg = new THREE.Group(); tg.add(g); g.position.y = -y / 2;    // centred on its own middle
    P.titleH = -y;
    P.title = layer(tg, { lean: 0.9, delay: 1.45, dur: 0.75, ease: easeBack,
      from: { x: 0, y: topY * 0.6, z: 0.15, s: 0.001 }, to: { x: 0, y: topY + P.titleH * 0.62 + 0.16, z: 0.42, s: 1 } });
  }
  // 7. flash when the facade stands
  P.flashMat = track(new THREE.MeshBasicMaterial({ map: flashTexture(), depthWrite: false, blending: THREE.AdditiveBlending }), 0);
  P.flash = plane(1, 1, P.flashMat); P.flash.renderOrder = 8;
  P.flashL = layer(P.flash, { delay: 0, dur: 0.01, from: { x: 0, y: topY * 0.5, z: 0.16, s: 0.001 }, to: { x: 0, y: topY * 0.5, z: 0.16, s: 0.001 } });

  // 8. motifs: spiral burst towards the camera, then a gentle float (one InstancedMesh per picture)
  const motifTex = [...INTRO.motifs.map(tex), diamondMotif(), starMotif()];
  const N = INTRO.motifCount || 60;
  const quad = new THREE.PlaneGeometry(1, 1);
  P.motifPivot = new THREE.Group(); P.motifPivot.position.set(cx, hingeY, 0); root.add(P.motifPivot);
  motifTex.forEach((t, j) => {
    const items = [];
    for (let i = j; i < N; i += motifTex.length) {
      const u = i / N, a0 = u * Math.PI * 2 * 3.1;                  // three turns of a spiral
      const far = 0.55 + 1.35 * Math.pow(((i * 37) % N) / N, 0.8);   // some stay near, many fly past the screen edges
      items.push({ a0, far, size: 0.09 + 0.13 * ((i * 13) % 7) / 6, z: 0.05 + 1.1 * ((i * 29) % N) / N,
        delay: 1.0 + 0.6 * u, spin: ((i * 53) % 9 - 4) * 0.25, bob: (i * 0.71) % (Math.PI * 2), rank: (i * 7919) % N });
    }
    const mat = track(new THREE.MeshBasicMaterial({ map: t, depthWrite: false, side: THREE.DoubleSide }));
    const mesh = new THREE.InstancedMesh(quad, mat, items.length);
    mesh.frustumCulled = false; mesh.renderOrder = 9;
    P.motifPivot.add(mesh); P.motifSets.push({ mesh, items });
  });

  // 9. awan larat ribbons round the facade (a strip that draws itself in, then waves)
  P.ribbonPivot = new THREE.Group(); P.ribbonPivot.position.set(cx, hingeY, 0); root.add(P.ribbonPivot);
  for (let r = 0; r < (INTRO.ribbons ?? 3); r++) {
    const n = 120, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, a = r * 2.1 + s * Math.PI * 2.3, rad = (0.5 + 0.28 * s) * pw * S * 0.75;
      const y = topY * (0.15 + 0.75 * s) + 0.05 * Math.sin(s * Math.PI * 6 + r);
      const x = Math.cos(a) * rad, z = 0.16 + Math.sin(a) * rad * 0.28, w = 0.017 * (1 - 0.6 * Math.abs(s - 0.5));
      pos.push(x, y - w, z, x, y + w, z); uv.push(s, 0, s, 1);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uProg: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, c1: { value: new THREE.Color(r % 2 ? BLUSH : CREAM) }, c2: { value: new THREE.Color(RED) } },
      vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec2 vUv; uniform float uProg, uTime, uFade; uniform vec3 c1, c2;
        void main(){ if (vUv.x > uProg) discard;
          float stripe = step(0.5, fract(vUv.x * 26.0 - uTime * 0.6));
          float edge = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
          vec3 col = mix(c1, c2, stripe * 0.35 + step(0.82, abs(vUv.y - 0.5) * 2.0) * 0.6);
          gl_FragColor = vec4(col, (0.2 + 0.6 * edge) * uFade * smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.93, vUv.x)); }`,
    });
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 4; mesh.frustumCulled = false;
    P.ribbonPivot.add(mesh); P.ribbons.push({ mesh, mat, phase: r * 1.3 });
  }

  // 10. glitter: twinkling stars all over (one draw call; bursts out of the facade centre)
  {
    const G = INTRO.glitter || 520, pos = new Float32Array(G * 3), seed = new Float32Array(G), col = new Float32Array(G * 3);
    const palette = [CREAM, BLUSH, "#ffffff", MIST, RED].map((c) => new THREE.Color(c));
    for (let i = 0; i < G; i++) {
      const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random());
      pos[i * 3] = Math.cos(a) * rr * 1.9; pos[i * 3 + 1] = topY * 0.5 + Math.sin(a) * rr * 1.5; pos[i * 3 + 2] = 0.02 + Math.random() * 1.3;
      seed[i] = Math.random();
      const c = palette[i % 5 === 4 ? 4 : (i % 4)]; col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    P.glitterMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.NormalBlending,
      uniforms: { uTime: { value: 0 }, uBurst: { value: 0 }, uFade: { value: 1 }, uSize: { value: 0.045 }, uMap: { value: sparkTexture() }, uCentre: { value: new THREE.Vector3(0, topY * 0.5, 0.16) }, uHalfH: { value: 500 } },
      vertexShader: `attribute float seed; attribute vec3 color; uniform float uTime, uBurst, uSize, uHalfH; uniform vec3 uCentre; varying vec3 vCol; varying float vTw;
        void main(){ vec3 p = mix(uCentre, position, uBurst);
          p.y += sin(uTime * (0.4 + seed) + seed * 40.0) * 0.02;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
          vTw = pow(0.5 + 0.5 * sin(uTime * (1.5 + 3.0 * seed) + seed * 60.0), 3.0);
          vCol = color; float unit = length(modelViewMatrix[0].xyz);   // one card width, in camera units
          gl_PointSize = uSize * unit * projectionMatrix[1][1] * uHalfH * (0.35 + 0.9 * seed) * (0.5 + vTw) / max(1e-4, -mv.z); }`,
      fragmentShader: `uniform sampler2D uMap; uniform float uFade, uBurst; varying vec3 vCol; varying float vTw;
        void main(){ vec4 t = texture2D(uMap, gl_PointCoord); float a = t.a * (0.25 + 0.75 * vTw) * uFade * min(1.0, uBurst * 3.0);
          if (a < 0.02) discard; gl_FragColor = vec4(vCol * t.rgb, a); }`,
    });
    P.glitter = new THREE.Points(geo, P.glitterMat); P.glitter.frustumCulled = false; P.glitter.renderOrder = 10;
    P.glitterPivot = new THREE.Group(); P.glitterPivot.position.set(cx, hingeY, 0); P.glitterPivot.add(P.glitter); root.add(P.glitterPivot);
    P.glitterCount = G;
  }
  return { root, P };
}

/* the number of motifs / sparkles to draw for a quality level (3 = all, 2 = about half, 1 = a third) */
function applyQuality(P, q) {
  P.quality = q;
  const share = q >= 3 ? 1 : q === 2 ? 0.55 : 0.33;
  for (const set of P.motifSets) set.mesh.count = set.items.filter((it) => it.rank / (INTRO.motifCount || 60) < share).length;
  for (const set of P.motifSets) set.items.sort((a, b) => a.rank - b.rank);
  P.glitter.geometry.setDrawRange(0, Math.round(P.glitterCount * share));
  P.ribbons.forEach((r, i) => { r.mesh.visible = q >= 2 || i === 0; });
}

/* ======================= ONE FRAME ======================= */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function animate(P, t, theta) {
  // the pop-up layers
  for (const L of P.layers) {
    const k = L.ease((t - L.delay) / L.dur);
    L.k = k;
    L.pivot.rotation.x = theta * L.lean * clamp01(k * 1.15);
    const f = L.from, to = L.to;
    L.obj.position.set(lerp(f.x, to.x, k), lerp(f.y, to.y, k), lerp(f.z, to.z, k));
    L.obj.scale.setScalar(Math.max(0.001, lerp(f.s, to.s, k)));
    if (L.fadeIn) L.obj.material.userData.o = L.fadeIn[2] * clamp01((t - L.fadeIn[0]) / L.fadeIn[1]);
    if (L.drift && k >= 1) L.obj.position.x += Math.sin(t * L.drift.speed + L.drift.phase) * L.drift.amp;   // clouds drift
  }
  P.rays.obj.rotation.z = -t * 0.12;                                // rays turn slowly
  P.backdrop.obj.position.y += Math.sin(t * 0.5) * 0.006 * P.backdrop.k;
  const fk = P.facade ? P.facade.k : easeOut((t - 0.2) / 0.9);
  P.fold = fk;
  if (P.popup) {
    P.shadowMat.userData.o = 0.25 * fk;
    P.shadowGroup.scale.y = Math.max(0.001, 1 - 0.55 * fk);
  } else {
    P.card.position.set(0, 0.03 * fk, 0.14 * fk); P.card.rotation.x = -0.12 * fk; P.card.scale.setScalar(1 - 0.18 * fk);
  }
  if (P.facade && P.facade.k >= 1) {                                // alive: the facade breathes very slightly
    P.facade.obj.scale.setScalar(P.S * (1 + 0.006 * Math.sin(t * 1.6)));
  }
  if (P.title && P.title.k >= 1) P.title.obj.position.y = P.title.to.y + 0.01 * Math.sin(t * 1.3);
  // flash + shimmer when the facade stands (t ≈ 1.25)
  const ft = (t - 1.2) / 0.7;
  P.flash.scale.setScalar(ft > 0 && ft < 1 ? 0.2 + 2.4 * easeOut(ft) : 0.001);
  P.flashMat.userData.o = ft > 0 && ft < 1 ? 0.9 * (1 - ft) : 0;
  P.flashL.pivot.rotation.x = theta;
  // motifs
  P.motifPivot.rotation.x = theta * 0.85;
  const centreY = P.ph * P.S * 0.55;
  for (const set of P.motifSets) {
    for (let i = 0; i < set.mesh.count; i++) {
      const it = set.items[i], k = easeOut((t - it.delay) / 1.4);
      const a = it.a0 + (1 - k) * 2.6 + t * 0.05 * (k >= 1 ? 1 : 0);
      const r = it.far * k;
      _p.set(Math.cos(a) * r * 1.1, centreY + Math.sin(a) * r * 0.85 + (k >= 1 ? Math.sin(t * 0.8 + it.bob) * 0.03 : 0), it.z * k + 0.03);
      _e.set(0, 0, it.spin * t + it.bob); _q.setFromEuler(_e);
      const sc = Math.max(0.0001, it.size * (k < 1 ? Math.min(1, k * 2.5) : 1 + 0.08 * Math.sin(t * 2 + it.bob)));
      _s.set(sc, sc, sc);
      set.mesh.setMatrixAt(i, _m.compose(_p, _q, _s));
    }
    set.mesh.instanceMatrix.needsUpdate = true;
  }
  // ribbons
  P.ribbonPivot.rotation.x = theta * 0.85;
  P.ribbonPivot.rotation.y = Math.sin(t * 0.3) * 0.25;
  P.ribbons.forEach((r) => { r.mat.uniforms.uProg.value = easeInOut((t - 1.1 - r.phase * 0.2) / 1.3); r.mat.uniforms.uTime.value = t; r.mat.uniforms.uFade.value = P.fadeK; r.mesh.position.y = Math.sin(t * 0.7 + r.phase) * 0.02; });
  // glitter
  P.glitterPivot.rotation.x = theta * 0.85;
  P.glitterMat.uniforms.uTime.value = t;
  P.glitterMat.uniforms.uBurst.value = easeOut((t - 1.15) / 1.2);
  P.glitterMat.uniforms.uFade.value = P.fadeK;
  // fade (card lost): every material's own opacity × fadeK
  for (const m of P.mats) m.opacity = (m.userData.o ?? 1) * P.fadeK;
  if (P.facadeMats) P.facadeMats.forEach((m) => { m.transparent = P.fadeK < 1; m.opacity = P.fadeK; });
}

/* all local transforms (tests: the scene keeps moving once it has settled = "alive") */
function snapshot(root) {
  const out = [];
  root.traverse((o) => { if (o !== root && !o.isInstancedMesh) out.push([...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].map((v) => +v.toFixed(5)).join(",")); });
  return out.join("|");
}

/* ======================= START / STOP ======================= */
export async function startIntro({ container, onFound, onLost, onReady }) {
  const [popup, font] = await Promise.all([loadPopup(), loadFont()]);
  const mindar = new MindARThree({
    container, imageTargetSrc: CARD.target, maxTrack: 1,
    uiLoading: "no", uiScanning: "no", uiError: "no",
    filterMinCF: 0.0001, filterBeta: 0.001,
  });
  const { renderer, scene, camera } = mindar;
  const anchor = mindar.addAnchor(0);
  const { root, P } = buildDiorama(popup, font);
  root.visible = false; root.matrixAutoUpdate = false;
  scene.add(root);
  const q = new URLSearchParams(location.search);
  applyQuality(P, Math.min(3, Math.max(1, +q.get("quality") || 3)));
  const lean = (INTRO.lean || [15, 70]).map((d) => d * DEG);

  let foundAt = null, startedAt = null, lostAt = null;
  const target = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
  const cur = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1) };
  const clock = new THREE.Clock();
  const played = new Set();
  const play = (name) => { if (!played.has(name)) { played.add(name); sound.play(name); } };
  const perf = { frames: 0, ms: 0, last: performance.now(), checked: 0, fps: 0, fpsBurst: 0, times: [] };
  const info = (window.FE_INTRO = { popup: !!popup, card: CARD.image, ready: null, found: null, foundCount: 0, lostCount: 0,
    t: 0, fold: 0, phase: "waiting", quality: P.quality, fps: 0, fpsBurst: 0, held: false, fade: 1, theta: 0,
    layers: P.layers.length, title: !!P.title, motifs: P.motifSets.reduce((a, s) => a + s.mesh.count, 0), glitter: P.glitter.geometry.drawRange.count,
    snapshot: () => snapshot(root) });

  anchor.onTargetFound = () => {
    info.foundCount++; lostAt = null; info.held = false;
    if (foundAt === null) {
      foundAt = clock.getElapsedTime();
      info.found = +(foundAt - startedAt).toFixed(2);
      anchor.group.matrix.decompose(cur.p, cur.q, cur.s);
    }
    onFound && onFound();
  };
  anchor.onTargetLost = () => { info.lostCount++; lostAt = clock.getElapsedTime(); onLost && onLost(); };

  // tests (?debug): pretend the card is lost / found again
  let forcedLost = false;
  if (q.has("debug")) {
    window.FE_INTRO_LOSE = () => { forcedLost = true; anchor.onTargetLost(); };
    window.FE_INTRO_FIND = () => { forcedLost = false; anchor.onTargetFound(); };
  }

  await mindar.start();
  startedAt = clock.getElapsedTime(); info.ready = true;
  onReady && onReady();

  const inv = new THREE.Matrix4(), camLocal = new THREE.Vector3(), dbs = new THREE.Vector2();
  renderer.setAnimationLoop(() => {
    const time = clock.getElapsedTime();
    const now = performance.now(), dt = now - perf.last; perf.last = now;
    if (foundAt !== null) {
      if (anchor.visible && !forcedLost) {
        anchor.group.matrix.decompose(target.p, target.q, target.s);
        cur.p.lerp(target.p, 0.35); cur.q.slerp(target.q, 0.35); cur.s.lerp(target.s, 0.35);
      }
      root.matrix.compose(cur.p, cur.q, cur.s);
      root.matrixWorld.copy(root.matrix);
      root.visible = true;
      // card lost: hold for INTRO.hold s, then fade out; found again: fade back in
      const hold = INTRO.hold ?? 2;
      if (lostAt !== null && time - lostAt > hold) { P.fadeK = Math.max(0, P.fadeK - dt / 600); info.held = false; }
      else { if (lostAt !== null) info.held = true; P.fadeK = Math.min(1, P.fadeK + dt / 400); }
      root.visible = P.fadeK > 0.001;
      info.fade = +P.fadeK.toFixed(3);
      // lean towards the phone: the camera's direction seen from the hinge, in the card's own space
      inv.copy(root.matrix).invert();
      camLocal.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inv);
      const phi = Math.atan2(-(camLocal.y - P.hingeY), camLocal.z);
      const want = Math.min(lean[1], Math.max(lean[0], phi));
      P.theta += (want - P.theta) * 0.05;
      info.theta = +(P.theta / DEG).toFixed(1);
      info.t = time - foundAt;
      const t = info.t;
      animate(P, t, P.theta);
      info.fold = P.fold;
      info.phase = t < 2.6 ? "burst" : "alive";
      if (t > 0.05) play("burst");
      if (t > 1.0) play("sparkle");
      if (t > 1.9 && P.title) play("title");
      // speed: frame time during the burst → lighter scene on slow phones
      if (t > 0.3 && t < 2.6 && dt < 1000) { perf.frames++; perf.ms += dt; }
      if (t >= 2.6 && !perf.checked) {
        perf.checked = 1;
        const avg = perf.ms / Math.max(1, perf.frames);
        info.fpsBurst = +(1000 / avg).toFixed(1);
        const want2 = avg > 50 ? 1 : avg > 30 ? 2 : 3;
        if (want2 < P.quality && !q.get("quality")) { applyQuality(P, want2); renderer.setPixelRatio(Math.min(1, window.devicePixelRatio)); }
        info.quality = P.quality;
        info.motifs = P.motifSets.reduce((a, s) => a + s.mesh.count, 0); info.glitter = P.glitter.geometry.drawRange.count;
      }
      // early check (already slow in the first second): lighten at once
      if (!perf.early && t > 1.0 && perf.frames > 5) {
        perf.early = 1;
        const avg = perf.ms / perf.frames;
        if (avg > 60 && P.quality > 1 && !q.get("quality")) { applyQuality(P, 1); renderer.setPixelRatio(Math.min(1, window.devicePixelRatio)); info.quality = 1; }
      }
    }
    // fps over the last second (tests + ?debug)
    perf.times.push(now); while (perf.times.length && now - perf.times[0] > 1000) perf.times.shift();
    info.fps = perf.times.length;
    P.glitterMat.uniforms.uHalfH.value = renderer.getDrawingBufferSize(dbs).y / 2;
    renderer.render(scene, camera);
  });

  return {
    stop() {
      renderer.setAnimationLoop(null);
      try { mindar.stop(); } catch (e) { /* camera already closed */ }
      renderer.dispose();
      container.innerHTML = "";
    },
  };
}
