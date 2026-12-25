/* =========================================================
   INTRO (E3): scan the card → the card opens into a real 3D, portrait POP-UP BOX.
   Uses js/scanner.js (MindAR image tracking) + three.js (3D graphics).
   The box (js/popup-box.js) has the shape of the card: 1 = the width of the card, y up, z out of the box.

   What happens (seconds after the card is found):
     0.1  the box starts exactly on the card, flat, then gets deep and floats up to its place on the screen
     0.2  rays, sun and clouds come out · 0.25 the building rises and pushes forward · 1.2 a flash of light
     1.0  textile motifs spiral out, glitter, awan larat ribbons · 1.45 the thick 3D title lands
     2.9  the one slow turn ends; from now on the building stays still. Motifs, glitter and clouds keep moving gently.
   PLACE: the box is always as big as the screen allows (INTRO.boxWidth), whatever the distance to the card.
   TURN: moving the phone round the card turns the box (up to INTRO.turn degrees). Too wide → a little smaller.
   SCANNER OFF: INTRO.scanFor s after the card is found the box is open, so the scanner is switched off completely
   (worker + graphics memory). From then on the visitor can walk away: the box stays on the screen and turns with the
   phone's motion sensors, easing back to its rest angle. No sensors → it just stays.
   Card lost BEFORE that: the scene stays where it was for INTRO.hold s, then fades; it comes back (no restart).
   Slow phone: the frame time is measured during the burst: fewer motifs + simple shadows, then also no thin outlines
   and a lower resolution. Sounds: burst, sparkle, title (gamelan set, mute respected).
   prepareIntro() builds everything while the visitor reads the steps, so after the tap only the camera is left to open.
   stop() frees all the 3D memory of the pop-up (and its WebGL context) before Explore starts. The camera stays open.
   Test info: window.FE_INTRO.
   ========================================================= */
import * as THREE from "three";
import { startScanner, scannerOff, warmScanner } from "./scanner.js";
import { openCamera } from "./camera.js";
import { watchMotion, headingOf, pitchOf } from "./motion.js";
import { guard, release } from "./gl-care.js";
import { isIOS } from "./device.js";
import { buildPopupBox, createFitter, freeArea } from "./popup-box.js";
import { idlePause } from "./models/index.js";
import { sound } from "./sound.js";

const loader = new THREE.TextureLoader(), waiting = [];       // waiting = pictures still loading
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const clamp = (x, a) => Math.min(a, Math.max(-a, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const easeBack = (x) => { x = clamp01(x); const c = 1.3; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };   // small overshoot
const lerp = (a, b, k) => a + (b - a) * k;
const tiny = (x) => Math.max(0.001, x);
const DEG = Math.PI / 180;
const [RED, NAVY, CREAM, BLUSH, MIST] = INTRO.colors;
const TURN_END = 2.9;                                          // s: the slow turn is over, the building is still

function tex(src) {
  let done; waiting.push(new Promise((ok) => { done = ok; }));
  const t = loader.load(src, done, undefined, done); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function star4(g, x, y, r, fill) {
  const k = r * 0.16;
  g.beginPath(); g.moveTo(x, y - r);
  g.quadraticCurveTo(x + k, y - k, x + r, y); g.quadraticCurveTo(x + k, y + k, x, y + r);
  g.quadraticCurveTo(x - k, y + k, x - r, y); g.quadraticCurveTo(x - k, y - k, x, y - r);
  g.closePath(); g.fillStyle = fill; g.fill();
}

/* ---------- drawn-in-code textures (card colours) ---------- */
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

/* ======================= THE BOX: built early, while the Start AR panel shows ======================= */
let prebuilt = null;
export function prebuildPopup() {
  if (!prebuilt) {
    prebuilt = buildPopupBox({ section: INTRO.section, pause: idlePause });
    prebuilt.catch(() => { prebuilt = null; });               // e.g. no signal: startIntro tries again
  }
  return prebuilt;
}

/* everything that does not need the camera: the box, its sparkle, the pictures, the shadow picture and the graphics programs */
let prepared = null;
export function prepareIntro() {
  if (!prepared) {
    prepared = (async () => {
      const box = await prebuildPopup(), P = buildSparkle(box);
      await Promise.all(waiting.splice(0));
      const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      guard(renderer.domElement);
      renderer.domElement.className = "gyro-canvas";
      const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera();
      scene.add(box.root);
      box.bakeShadow(renderer);                                // the one shadow picture
      await idlePause();
      renderer.compile(scene, camera);                         // prepare the materials now, not when the card is found
      box.root.visible = false;
      return { box, P, renderer, scene, camera };
    })();
    prepared.catch(() => { prepared = null; });
  }
  return prepared;
}

/* motifs, ribbons, glitter and the flash round the box */
function buildSparkle(box) {
  const root = box.root, H = box.H, P = { motifSets: [], ribbons: [], mats: [], quality: 3 }, disposables = [];
  const own = (x) => { disposables.push(x); return x; };
  const track = (m, o = 1) => { m.transparent = true; m.userData.o = o; P.mats.push(m); return own(m); };
  const flashT = own(flashTexture());
  P.flashMat = track(new THREE.MeshBasicMaterial({ map: flashT, depthWrite: false, blending: THREE.AdditiveBlending }), 0);
  P.flash = new THREE.Mesh(own(new THREE.PlaneGeometry(1, 1)), P.flashMat); P.flash.renderOrder = 8; P.flash.position.set(0.05, -0.25, 0.32); root.add(P.flash);

  // motifs: a spiral burst past the screen edges, then a gentle float ROUND the box (never in front of the building or title)
  const motifTex = [...INTRO.motifs.map(tex), diamondMotif(), starMotif()].map(own);
  const N = INTRO.motifCount || 60, quad = own(new THREE.PlaneGeometry(1, 1));
  motifTex.forEach((t, j) => {
    const items = [];
    for (let i = j; i < N; i += motifTex.length) {
      const u = i / N, a0 = u * Math.PI * 2 * 3.1;            // three turns of a spiral
      items.push({ a0, far: 1 + 0.75 * Math.pow(((i * 37) % N) / N, 1.4), size: 0.075 + 0.1 * ((i * 13) % 7) / 6, z: -0.42 + 0.85 * ((i * 29) % N) / N,
        delay: 1.0 + 0.6 * u, spin: ((i * 53) % 9 - 4) * 0.2, bob: (i * 0.71) % (Math.PI * 2), rank: (i * 7919) % N });
    }
    items.sort((a, b) => a.rank - b.rank);
    const mesh = own(new THREE.InstancedMesh(quad, track(new THREE.MeshBasicMaterial({ map: t, depthWrite: false, side: THREE.DoubleSide })), items.length));
    mesh.frustumCulled = false; mesh.renderOrder = 9; root.add(mesh); P.motifSets.push({ mesh, items });
  });

  // awan larat ribbons: a strip that draws itself in, winds round the outside of the box, then waves
  for (let r = 0; r < (INTRO.ribbons ?? 2); r++) {
    const n = 140, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const s = i / n, a = r * Math.PI + s * Math.PI * 2.4, y = lerp(-H / 2 - 0.02, H / 2 - 0.1, s) + 0.03 * Math.sin(s * Math.PI * 6 + r);
      const x = Math.cos(a) * 0.64, z = -0.2 + Math.sin(a) * 0.5, w = 0.015 * (1 - 0.6 * Math.abs(s - 0.5));
      pos.push(x, y - w, z, x, y + w, z); uv.push(s, 0, s, 1);
      if (i < n) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const geo = own(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx);
    const mat = own(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uProg: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 }, c1: { value: new THREE.Color(r % 2 ? BLUSH : CREAM) }, c2: { value: new THREE.Color(RED) } },
      vertexShader: "varying vec2 vUv; varying float vZ; void main(){ vUv = uv; vZ = position.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
      fragmentShader: `varying vec2 vUv; varying float vZ; uniform float uProg, uTime, uFade; uniform vec3 c1, c2;
        void main(){ if (vUv.x > uProg) discard;
          float stripe = step(0.5, fract(vUv.x * 26.0 - uTime * 0.6));
          float edge = smoothstep(0.0, 0.22, vUv.y) * smoothstep(1.0, 0.78, vUv.y);
          float front = 1.0 - 0.92 * smoothstep(-0.02, 0.12, vZ);              // almost invisible where it would cross the picture
          vec3 col = mix(c1, c2, stripe * 0.35 + step(0.82, abs(vUv.y - 0.5) * 2.0) * 0.6);
          gl_FragColor = vec4(col, (0.25 + 0.65 * edge) * front * uFade * smoothstep(0.0, 0.05, vUv.x) * smoothstep(1.0, 0.93, vUv.x)); }`,
    }));
    const mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 4; mesh.frustumCulled = false; root.add(mesh); P.ribbons.push({ mesh, mat, phase: r * 1.3 });
  }

  // glitter: twinkling stars all over (one draw call; bursts out of the building)
  const G = INTRO.glitter || 520, pos = new Float32Array(G * 3), seed = new Float32Array(G), col = new Float32Array(G * 3);
  const palette = [CREAM, BLUSH, "#ffffff", MIST, RED].map((c) => new THREE.Color(c));
  for (let i = 0; i < G; i++) {
    const a = Math.random() * Math.PI * 2, rr = Math.sqrt(Math.random());
    pos.set([Math.cos(a) * rr * 1.1, Math.sin(a) * rr * 1.5, -0.3 + Math.random() * 0.95], i * 3); seed[i] = Math.random();
    const over = Math.abs(pos[i * 3]) < 0.55 && Math.abs(pos[i * 3 + 1]) < 0.75;                        // over the picture: only light sparkles
    const c = palette[over ? i % 3 : i % 5 === 4 ? 4 : i % 4]; col.set([c.r, c.g, c.b], i * 3);
  }
  const geo = own(new THREE.BufferGeometry());
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3)); geo.setAttribute("seed", new THREE.BufferAttribute(seed, 1)); geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  P.glitterMat = own(new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.NormalBlending,
    uniforms: { uTime: { value: 0 }, uBurst: { value: 0 }, uFade: { value: 1 }, uSize: { value: 0.036 }, uMap: { value: own(sparkTexture()) }, uCentre: { value: new THREE.Vector3(0, -0.3, 0.1) }, uHalfH: { value: 500 } },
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
  }));
  P.glitter = new THREE.Points(geo, P.glitterMat); P.glitter.frustumCulled = false; P.glitter.renderOrder = 10; root.add(P.glitter); P.glitterCount = G;
  P.dispose = () => { for (const d of disposables) d.dispose(); };
  return P;
}

/* 3 = everything · 2 = about half the motifs, simple shadows · 1 = a third, no thin outlines, no second ribbon */
function applyQuality(box, P, q) {
  P.quality = q;
  const share = q >= 3 ? 1 : q === 2 ? 0.55 : 0.33;
  for (const set of P.motifSets) set.mesh.count = set.items.filter((it) => it.rank / (INTRO.motifCount || 60) < share).length;
  P.glitter.geometry.setDrawRange(0, Math.round(P.glitterCount * share));
  P.ribbons.forEach((r, i) => { r.mesh.visible = q >= 2 || i === 0; });
  box.uSoft.value = q >= 3 ? 1 : 0;
  box.parts.outlines.visible = q >= 2;
}

/* ======================= ONE FRAME (inside the box; its place on the screen is set in startIntro) ======================= */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
function animate(box, P, t, fade) {
  const { parts, layout: L } = box, B = box.building.scale;
  const deep = tiny(easeInOut((t - 0.1) / 1.1));                // the flat card gets deep
  parts.frame.scale.z = deep; parts.wall.position.z = (-L.depth + 0.002) * deep;
  parts.stage.scale.z = tiny(easeOut((t - 0.3) / 0.9));
  const sun = easeOut((t - 0.2) / 0.9), rays = easeOut((t - 0.35) / 1.0);
  parts.sun.scale.set(tiny(sun), tiny(sun), deep); parts.sun.position.z = (-L.depth + 0.07) * deep;
  parts.rays.scale.set(tiny(rays), tiny(rays), deep); parts.rays.position.z = (-L.depth + 0.035) * deep; parts.rays.rotation.z = (1 - rays) * -1.2;
  L.clouds.forEach(([x, , z], i) => {
    const k = easeOut((t - 0.35 - i * 0.09) / 1.0), c = parts[`cloud${i + 1}`], side = x < 0 ? -1 : 1;
    c.scale.setScalar(tiny(k));
    c.position.x = x + side * 0.12 * (1 - k) + Math.sin(t * (0.25 + 0.06 * i) + i * 1.7) * 0.011 * k;       // clouds drift a little
    c.position.z = lerp(-L.depth + 0.05, z, k);
  });
  // the building rises, then pushes forward out of the frame; after that its transform never changes
  const up = easeBack((t - 0.25) / 0.95), out = easeInOut((t - 0.4) / 1.0);
  parts.building.scale.set(B * tiny(up), B * tiny(up), B * tiny(out)); parts.building.position.z = lerp(-L.depth + 0.06, L.wingZ, out);
  P.fold = Math.min(clamp01((t - 0.25) / 0.95), out);
  const title = easeBack((t - 1.45) / 0.75);
  parts.title.scale.setScalar(tiny(title)); parts.title.position.set(0, (1 - title) * 0.35, L.title.z + (1 - title) * 0.25);
  box.uShadowOn.value = easeInOut((t - 0.9) / 0.9);              // the shadows settle in with the pieces
  // flash when the building stands
  const ft = (t - 1.2) / 0.7, on = ft > 0 && ft < 1;
  P.flash.visible = on; P.flash.scale.setScalar(on ? 0.2 + 2.2 * easeOut(ft) : 0.001); P.flashMat.userData.o = on ? 0.85 * (1 - ft) : 0;
  // motifs
  for (const set of P.motifSets) {
    for (let i = 0; i < set.mesh.count; i++) {
      const it = set.items[i], k = easeOut((t - it.delay) / 1.4), a = it.a0 + (1 - k) * 2.6 + t * 0.04;
      // on an ellipse just outside the frame; nearer motifs go further out, so perspective never brings them over the picture
      const r = it.far * k * (1 + 0.35 * Math.max(0, it.z));
      _p.set(Math.cos(a) * r * 0.78, Math.sin(a) * r * 1.02 + Math.sin(t * 0.8 + it.bob) * 0.02 * k, it.z * k);
      _q.setFromEuler(_e.set(0, 0, it.spin * t + it.bob));
      const sc = tiny(it.size * (k < 1 ? Math.min(1, k * 2.5) : 1 + 0.08 * Math.sin(t * 2 + it.bob)));
      set.mesh.setMatrixAt(i, _m.compose(_p, _q, _s.set(sc, sc, sc)));
    }
    set.mesh.instanceMatrix.needsUpdate = true;
  }
  P.ribbons.forEach((r) => { const u = r.mat.uniforms; u.uProg.value = easeInOut((t - 1.1 - r.phase * 0.2) / 1.3); u.uTime.value = t; u.uFade.value = fade; r.mesh.position.y = Math.sin(t * 0.7 + r.phase) * 0.012; });
  const g = P.glitterMat.uniforms; g.uTime.value = t; g.uBurst.value = easeOut((t - 1.15) / 1.2); g.uFade.value = fade;
  for (const m of P.mats) m.opacity = m.userData.o * fade;
  box.setFade(fade);
}

/* local transforms, for the tests (the scene keeps moving = "alive"; the building does not) */
const trs = (o) => [...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray()].map((v) => +v.toFixed(5)).join(",");

/* ======================= START / STOP ======================= */
/* permission = the answer about the motion sensors (asked first inside the tap; the camera question comes after it) */
export async function startIntro({ container, permission = null, onFound, onLost, onReady, onScannerOff }) {
  // the camera opens while the last preparations finish. If it is refused, everything prepared is kept for "Try again".
  const opening = (async () => { await permission; return openCamera(container); })();
  const [video, pre] = await Promise.all([opening, prepareIntro(), warmScanner()]);
  prepared = null; prebuilt = null;                            // this intro owns them now (and frees them in stop)
  const { box, P, renderer, scene, camera } = pre, root = box.root;
  container.appendChild(renderer.domElement);
  const q = new URLSearchParams(location.search), forced = +q.get("quality") || 0, KEEP = q.has("keepscan");   // ?keepscan: tests of the tracking
  let scanning = true;
  // iPhone: less sharp while the scanner also needs the memory
  const maxPixels = (r) => renderer.setPixelRatio(Math.min(r, window.devicePixelRatio, isIOS ? (scanning ? 1.5 : 2) : 9));
  const pixelsFor = (n) => (n >= 3 ? 2.5 : n === 2 ? 1.75 : 1);
  const setQuality = (n) => { applyQuality(box, P, n); maxPixels(pixelsFor(n)); };
  const fitCanvas = () => renderer.setSize(container.clientWidth, container.clientHeight);
  fitCanvas();
  setQuality(forced ? Math.min(3, Math.max(1, forced)) : 3);
  const stats = box.stats();

  let foundAt = null, startedAt = null, lostAt = null, fade = 1, fit = null, area = null, stopped = false;
  const clock = new THREE.Clock(), played = new Set();
  const play = (name) => { if (!played.has(name)) { played.add(name); sound.play(name); } };
  const perf = { frames: 0, ms: 0, last: performance.now(), checked: 0, times: [] };
  const card = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };     // the card now
  const start = { p: new THREE.Vector3(), q: new THREE.Quaternion(), size: 1 };                   // the card when it was found
  const look = { ref: new THREE.Quaternion(), dir: new THREE.Vector3(), inv: new THREE.Quaternion(), yaw: 0, pitch: 0, wantYaw: 0, wantPitch: 0 };
  const place = { p: new THREE.Vector3(), q: new THREE.Quaternion() }, Z = new THREE.Vector3(0, 0, 1);
  const motion = watchMotion(), turn = { q: new THREE.Quaternion(), heading: null, pitch: 0 };          // the phone's own turning (scanner off)
  const count = () => ({ motifs: P.motifSets.reduce((a, s) => a + s.mesh.count, 0), glitter: P.glitter.geometry.drawRange.count, outlines: box.parts.outlines.visible });
  const info = (window.FE_INTRO = { popup: true, section: INTRO.section, card: CARD.image, ready: null, found: null, foundCount: 0, lostCount: 0,
    t: 0, fold: 0, phase: "waiting", quality: P.quality, fps: 0, fpsBurst: 0, held: false, fade: 1, yaw: 0, pitch: 0, view: null, freed: null, scanner: "on", sensors: false,
    title: !!box.parts.title, layers: Object.keys(box.parts).filter((k) => k !== "outlines").length, ...stats, ...count(),
    snapshot: () => root.children.filter((o) => !o.isInstancedMesh).map(trs).join("|"),
    building: () => trs(box.parts.building),
    screen: () => {                                            // where the box is on the screen, in px (every corner that must stay visible)
      const r = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; root.updateMatrixWorld(true);
      for (const c of box.fit) { _p.copy(c).applyMatrix4(root.matrixWorld).project(camera); const x = (_p.x + 1) / 2 * innerWidth, y = (1 - _p.y) / 2 * innerHeight; r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y); }
      return { ...r, width: (r.x1 - r.x0) / innerWidth, area };
    } });

  /* from which side does the phone look at the card? (0, 0, 1) = straight on, in the card's own space */
  const viewDir = (out) => out.copy(card.p).negate().applyQuaternion(look.inv.copy(card.q).invert()).normalize();
  const readCard = () => scan.anchor.matrix.decompose(card.p, card.q, card.s);

  let scan = null;
  const cardFound = () => {
    if (!scanning) return;
    info.foundCount++; lostAt = null; info.held = false;
    if (foundAt === null) {
      foundAt = clock.getElapsedTime(); info.found = +(foundAt - startedAt).toFixed(2);
      readCard();
      start.p.copy(card.p); start.q.copy(card.q); start.size = card.s.x; root.scale.setScalar(card.s.x);
      look.ref.setFromUnitVectors(viewDir(look.dir), Z);       // this side counts as "straight on"; moving the phone turns the box from here
      fit = createFitter(box.fit, start.size); area = freeArea(INTRO.boxWidth);
    }
    onFound && onFound();
  };
  const cardLost = () => { if (!scanning) return; info.lostCount++; lostAt = clock.getElapsedTime(); onLost && onLost(); };
  /* the box is open: no more scanning. Frees the scanner's worker and graphics memory. */
  const endScan = () => {
    if (!scanning) return; scanning = false;
    lostAt = null; info.held = false; info.scanner = "stopping";
    scannerOff().then(() => { info.scanner = "off"; info.offAt = Date.now(); if (!stopped) { maxPixels(pixelsFor(P.quality)); onScannerOff && onScannerOff(); } });
  };

  let forcedLost = false;
  if (q.has("debug")) {                                        // tests: pretend the card is lost / found, or the phone moves (degrees); FE_INTRO_TIME = freeze the show at that second
    window.FE_INTRO_LOSE = () => { forcedLost = true; cardLost(); };
    window.FE_INTRO_FIND = () => { forcedLost = false; cardFound(); };
    window.FE_INTRO_VIEW = (yaw, pitch) => { info.view = yaw === null ? null : [yaw, pitch]; };
  }
  const onResize = () => {
    fitCanvas(); if (scan) scan.resize();
    if (fit) area = freeArea(INTRO.boxWidth);
  };
  window.addEventListener("resize", onResize);

  const free = () => {
    if (stopped) return; stopped = true;
    window.removeEventListener("resize", onResize);
    renderer.setAnimationLoop(null); motion.stop(); endScan();
    P.dispose(); box.dispose(); scene.clear(); renderer.renderLists.dispose();
    info.freed = { ...renderer.info.memory };                 // tests: geometries + textures left (must be 0)
    release(renderer);                                         // gives the WebGL context back too
  };

  try { scan = await startScanner({ video, container, camera, onFound: () => cardFound(), onLost: () => cardLost() }); }
  catch (e) { free(); throw e; }
  startedAt = clock.getElapsedTime(); info.ready = true;
  onReady && onReady();

  const dbs = new THREE.Vector2();
  renderer.setAnimationLoop(() => {
    if (document.hidden) return;                               // nobody is looking: don't draw
    const time = clock.getElapsedTime(), now = performance.now(), dt = now - perf.last; perf.last = now;
    if (foundAt !== null) {
      const t = (info.t = window.FE_INTRO_TIME ?? time - foundAt), smooth = 1 - Math.exp(-dt / 130);
      // 1. which way is the box turned?
      if (t >= (INTRO.scanFor ?? 3) && scanning && !KEEP) endScan();
      if (!scanning) {
        // the phone's own turning since the last frame; moving it to the left shows the same side as walking to the right
        if (motion.read(turn.q)) {
          const h = headingOf(turn.q) ?? turn.heading, p = pitchOf(turn.q);
          if (turn.heading !== null && h !== null) {
            look.wantYaw += Math.atan2(Math.sin(h - turn.heading), Math.cos(h - turn.heading)) / DEG; look.wantPitch -= (p - turn.pitch) / DEG;
          }
          turn.heading = h; turn.pitch = p; info.sensors = true;
        }
        const back = Math.exp(-dt / 1000 / (INTRO.easeBack ?? 3));          // and slowly back to the rest angle
        look.wantYaw = clamp(look.wantYaw, 60) * back; look.wantPitch = clamp(look.wantPitch, 45) * back;
      } else if (scan.anchor.visible && !forcedLost) {
        readCard(); viewDir(look.dir).applyQuaternion(look.ref);
        const az = Math.atan2(look.dir.x, look.dir.z) / DEG, el = Math.asin(clamp(look.dir.y, 1)) / DEG;
        if (Math.abs(az - look.wantYaw) > 0.5) look.wantYaw = az;             // ignore the camera's tiny trembling
        if (Math.abs(el - look.wantPitch) > 0.5) look.wantPitch = el;
      }
      const [vy, vp] = info.view || [look.wantYaw, look.wantPitch], [ty, tp] = INTRO.turn, [ry, rp] = INTRO.rest;
      look.yaw = lerp(look.yaw, clamp(ry - vy * 1.2, ty), smooth); look.pitch = lerp(look.pitch, clamp(rp + vp * 1.2, tp), smooth);
      const spin = -INTRO.spin * (1 - easeInOut((t - 0.3) / (TURN_END - 0.3)));                       // the one slow turn into place
      info.yaw = +look.yaw.toFixed(1); info.pitch = +look.pitch.toFixed(1);
      // 2. where must it float to fill the screen? It starts exactly on the card.
      place.q.setFromEuler(_e.set(look.pitch * DEG, clamp(look.yaw + spin, 60) * DEG, 0, "XYZ"));
      fit(place.q, camera, area, place.p);
      const k = easeInOut((t - 0.1) / 1.5);
      root.position.lerpVectors(start.p, place.p, k); root.quaternion.slerpQuaternions(start.q, place.q, k);
      // 3. card lost: hold for INTRO.hold s, then fade out; found again: fade back in
      if (lostAt !== null && time - lostAt > (INTRO.hold ?? 2)) { fade = Math.max(0, fade - dt / 600); info.held = false; }
      else { if (lostAt !== null) info.held = true; fade = Math.min(1, fade + dt / 400); }
      root.visible = fade > 0.001; info.fade = +fade.toFixed(3);
      animate(box, P, t, fade);
      info.fold = P.fold; info.phase = t < TURN_END ? "burst" : "alive";
      if (t > 0.05) play("burst");
      if (t > 1.0) play("sparkle");
      if (t > 1.9) play("title");
      // 4. speed: frame time during the burst → lighter scene on slow phones
      if (t > 0.3 && t < 2.6 && dt < 1000) { perf.frames++; perf.ms += dt; }
      if (!forced && !perf.early && t > 1.0 && perf.frames > 5) { perf.early = 1; if (perf.ms / perf.frames > 60) setQuality(1); }   // already very slow: lighten at once
      if (t >= 2.6 && !perf.checked) {
        perf.checked = 1;
        const avg = perf.ms / Math.max(1, perf.frames), want = avg > 50 ? 1 : avg > 30 ? 2 : 3;
        info.fpsBurst = +(1000 / avg).toFixed(1);
        if (!forced && want < P.quality) setQuality(want);
      }
      if (info.quality !== P.quality || perf.checked === 1) { perf.checked = perf.checked && 2; info.quality = P.quality; Object.assign(info, count()); }
    }
    perf.times.push(now); while (perf.times.length && now - perf.times[0] > 1000) perf.times.shift();
    info.fps = perf.times.length;
    P.glitterMat.uniforms.uHalfH.value = renderer.getDrawingBufferSize(dbs).y / 2;
    renderer.render(scene, camera);
  });

  return { stop: free };
}
