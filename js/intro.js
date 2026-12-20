/* =========================================================
   INTRO: scan the card → the card "comes alive" (calm, no wobble).
   Uses MindAR (image tracking) + three.js (3D graphics).
   Sizes are in "card widths": 1 = the width of the card, y up, z out of the card.
   With the final card (CARD.popup), like a pop-up book:
     1. the drawn facade lifts off the card along its skyline and folds up
        from its base line, leaving its cut-out shape in the card + a soft shadow
     2. a light-red sun folds up behind it
     3. the soft songket diamond pattern floats up behind the sun
     4. the textile motifs pop out around it, confetti in the card colours
   Without a pop-up (placeholder card) the card itself lifts up a little.
   Everything eases in (no bounce) and then stays still.
   Test info: window.FE_INTRO.
   ========================================================= */
import * as THREE from "three";
import { MindARThree } from "mindar-image-three";

const loader = new THREE.TextureLoader();
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOut = (x) => 1 - Math.pow(1 - clamp01(x), 3);          // calm ease-out (cubic), no overshoot
const easeInOut = (x) => { x = clamp01(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const DEG = Math.PI / 180;
const [RED, NAVY, CREAM, LIGHT] = INTRO.colors;

function tex(src) {
  const t = loader.load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function plane(w, h, mat) { return new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); }

/* the sun behind the facade: a soft light-red glow (the printed sun stays on the card) */
function sunTexture() {
  return canvasTex(256, 256, (g, w, h) => {
    const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    r.addColorStop(0, LIGHT); r.addColorStop(0.55, LIGHT + "cc"); r.addColorStop(1, LIGHT + "00");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

/* the soft songket diamond pattern (drawn in code): light-red diamond lattice, small red diamonds,
   navy dots, fading out to the edges */
function patternTexture() {
  return canvasTex(1024, 640, (g, w, h) => {
    const s = 64;
    g.save();
    for (let y = -s; y < h + s; y += s / 2) for (let x = -s; x < w + s; x += s) {
      const ox = x + ((y / (s / 2)) % 2 ? s / 2 : 0);
      g.strokeStyle = LIGHT; g.lineWidth = 3;
      g.beginPath(); g.moveTo(ox, y - s / 2); g.lineTo(ox + s / 2, y); g.lineTo(ox, y + s / 2); g.lineTo(ox - s / 2, y); g.closePath(); g.stroke();
      g.fillStyle = (Math.round(ox / s) + Math.round(y / s)) % 3 ? LIGHT : RED;
      g.beginPath(); g.moveTo(ox, y - 9); g.lineTo(ox + 9, y); g.lineTo(ox, y + 9); g.lineTo(ox - 9, y); g.closePath(); g.fill();
      g.fillStyle = NAVY; g.beginPath(); g.arc(ox + s / 2, y, 2.6, 0, Math.PI * 2); g.fill();
    }
    g.restore();
    // soft edges: keep the middle, fade out to the sides and the top
    g.globalCompositeOperation = "destination-in";
    const r = g.createRadialGradient(w / 2, h, h * 0.25, w / 2, h, h * 1.05);
    r.addColorStop(0, "rgba(0,0,0,0.85)"); r.addColorStop(0.7, "rgba(0,0,0,0.45)"); r.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = r; g.fillRect(0, 0, w, h);
  });
}

async function loadPopup() {
  if (!CARD.popup) return null;
  try {
    const r = await fetch(CARD.popup);
    if (!r.ok) return null;
    const p = await r.json();
    const dir = CARD.popup.replace(/[^/]*$/, "");
    return { ...p, cutout: dir + "facade-cutout.png", mask: dir + "facade-mask.png", shadow: dir + "facade-shadow.png" };
  } catch (e) { return null; }
}

/* ---------- build the "comes alive" scene ---------- */
function buildAlive(popup) {
  const root = new THREE.Group();     // follows the card
  const H = CARD.aspect;              // card height (width = 1)
  const angle = (INTRO.popup && INTRO.popup.angle || 60) * DEG;
  const P = { popup: !!popup, angle, motifs: [], confetti: [] };

  // the card itself, drawn exactly over the real one (so the cut-out hole and the shadow sit on it)
  const cardMat = new THREE.MeshBasicMaterial({ map: tex(CARD.image) });
  P.card = new THREE.Group();
  P.cardPlane = plane(1, H, cardMat); P.card.add(P.cardPlane);
  const edge = plane(1.05, H + 0.05, new THREE.MeshBasicMaterial({ color: CREAM }));   // cream edge: hides the real card's edge
  edge.position.z = -0.002; P.card.add(edge);
  root.add(P.card);

  // the standing layers share the fold line (the facade's base line, or the lower third of the placeholder card)
  const hingeY = popup ? H / 2 - popup.hinge * H : -H * 0.18;
  const cx = popup ? ((popup.x0 + popup.x1) / 2 - 0.5) : 0;
  const pw = popup ? popup.x1 - popup.x0 : 0.9;                     // piece width (card widths)
  const ph = popup ? (popup.y1 - popup.y0) * H : 0.55;              // piece height
  P.hingeY = hingeY; P.pw = pw; P.ph = ph;

  if (popup) {
    const mask = tex(popup.mask);
    // the hole the piece leaves in the card (paper colour, a little darker than the card)
    P.hole = plane(pw, ph, new THREE.MeshBasicMaterial({ color: 0xeee3d1, alphaMap: mask, alphaTest: 0.5 }));
    P.hole.position.set(cx, hingeY + ph / 2, 0.001); P.card.add(P.hole);
    // soft shadow on the card behind the standing piece
    const [sx, sy] = popup.shadowPad;
    P.shadow = plane(pw * (1 + 2 * sx), ph * (1 + 2 * sy), new THREE.MeshBasicMaterial({
      color: NAVY, alphaMap: tex(popup.shadow), transparent: true, opacity: 0, depthWrite: false }));
    P.shadowGroup = new THREE.Group(); P.shadowGroup.position.set(cx, hingeY, 0.002);
    P.shadow.position.y = ph / 2; P.shadowGroup.add(P.shadow); P.card.add(P.shadowGroup);
  }

  // layers that fold up from the hinge (each in its own pivot group)
  const pivot = (y, z) => { const g = new THREE.Group(); g.position.set(cx, y, z); root.add(g); return g; };

  // 3. songket pattern (furthest back)
  P.patternPivot = pivot(hingeY + 0.05, 0.003);
  P.pattern = plane(1.15, 0.66, new THREE.MeshBasicMaterial({ map: patternTexture(), transparent: true, opacity: 0, depthWrite: false }));
  P.pattern.position.y = 0.33; P.pattern.renderOrder = 1; P.patternPivot.add(P.pattern);

  // 2. sun
  P.sunPivot = pivot(hingeY + 0.025, 0.004);
  const sunR = Math.min(0.42, ph * 0.7);
  P.sun = plane(sunR * 2, sunR * 2, new THREE.MeshBasicMaterial({ map: sunTexture(), transparent: true, opacity: 0, depthWrite: false }));
  P.sun.position.y = ph * 0.55; P.sun.renderOrder = 2; P.sunPivot.add(P.sun);

  // 1. the facade piece (front: the drawing; back: plain paper)
  P.piecePivot = pivot(hingeY, 0.005);
  if (popup) {
    const front = plane(pw, ph, new THREE.MeshBasicMaterial({ map: tex(popup.cutout), alphaTest: 0.5 }));
    const back = plane(pw, ph, new THREE.MeshBasicMaterial({ color: 0xf3ebdc, alphaMap: tex(popup.mask), alphaTest: 0.5 }));
    back.rotation.y = Math.PI;
    front.position.y = back.position.y = ph / 2;
    front.renderOrder = back.renderOrder = 3;
    P.piecePivot.add(front, back); P.piece = front;
  }

  // 4. motifs: around the standing facade, in a plane leaning like the layers
  P.motifPivot = pivot(hingeY, 0.006);
  const motifTex = INTRO.motifs.map(tex);
  const n = motifTex.length * 2;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (-0.08 + 1.16 * (i / (n - 1)));                 // from right-low, over the top, to left-low
    const rx = pw * 0.48 + (i % 2) * 0.06, ry = ph * 0.95 + (i % 2) * 0.12;    // stays over the card (narrow phones)
    const size = 0.12 + (i % 3) * 0.035;
    const m = plane(size, size, new THREE.MeshBasicMaterial({ map: motifTex[i % motifTex.length], transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.userData = {
      to: new THREE.Vector3(Math.cos(a) * rx, Math.max(0.06, ph * 0.35 + Math.sin(a) * ry), 0.02 + (i % 4) * 0.025),
      rot: ((i * 37) % 30 - 15) * DEG, delay: 1.0 + i * 0.06,
    };
    m.renderOrder = 4; m.scale.setScalar(0.001); P.motifPivot.add(m); P.motifs.push(m);
  }

  // confetti (card colours): a soft burst that settles and fades away
  const shapes = [new THREE.CircleGeometry(0.014, 12), new THREE.PlaneGeometry(0.03, 0.018), new THREE.CircleGeometry(0.02, 3)];
  for (let i = 0; i < 30; i++) {
    const m = new THREE.Mesh(shapes[i % 3], new THREE.MeshBasicMaterial({
      color: INTRO.colors[i % INTRO.colors.length], side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false }));
    const a = (i / 30) * Math.PI * 2 + (i % 5) * 0.21;
    m.userData = { to: new THREE.Vector3(Math.cos(a) * (0.3 + (i % 4) * 0.12), ph * 0.5 + Math.sin(a) * (0.22 + (i % 3) * 0.1), 0.03 + (i % 5) * 0.02),
      rot: (i * 47 % 180) * DEG };
    m.renderOrder = 5; P.motifPivot.add(m); P.confetti.push(m);
  }
  return { root, P };
}

/* ---------- one frame (t = seconds since the card was first found) ---------- */
function animate(P, t) {
  const A = P.angle, T = (INTRO.popup && INTRO.popup.time) || 1.1;
  const fold = easeInOut((t - 0.15) / T);                // the piece: flat → standing
  P.fold = fold;
  if (P.popup) {
    P.piecePivot.rotation.x = A * fold;
    P.shadow.material.opacity = 0.22 * fold;
    P.shadowGroup.scale.y = Math.max(0.001, 1 - 0.5 * fold);   // the shadow gets shorter as the piece stands up
  } else {
    // placeholder card: the card itself lifts toward the viewer and tilts back a little
    const k = easeOut(t / 0.9);
    P.card.position.set(0, 0.03 * k, 0.14 * k);
    P.card.rotation.x = -0.12 * k;
    P.card.scale.setScalar(1 - 0.18 * k);
  }
  const sun = easeOut((t - 0.4) / 1.0);
  P.sunPivot.rotation.x = A * 0.86 * sun;
  P.sun.material.opacity = 0.8 * sun;
  P.sun.scale.setScalar(Math.max(0.001, 0.6 + 0.4 * sun));

  const pat = easeOut((t - 0.6) / 1.2);
  P.patternPivot.rotation.x = A * 0.72 * Math.min(1, pat * 1.5);
  P.pattern.position.y = 0.33 - 0.18 * (1 - pat);           // floats up into place
  P.pattern.material.opacity = 0.7 * pat;

  P.motifPivot.rotation.x = A * 0.9;
  const from = new THREE.Vector3(0, P.ph * 0.45, 0);
  for (const m of P.motifs) {
    const d = m.userData, k = easeOut((t - d.delay) / 0.7);
    m.position.lerpVectors(from, d.to, k);
    m.rotation.z = d.rot * k;
    m.scale.setScalar(Math.max(0.001, k));
  }
  for (const m of P.confetti) {
    const d = m.userData, k = easeOut((t - 1.1) / 0.9);
    m.position.lerpVectors(from, d.to, k);
    m.rotation.z = d.rot * k;
    m.material.opacity = t < 1.1 ? 0 : t < 2.4 ? 1 : 1 - clamp01((t - 2.4) / 1.0);
    m.visible = m.material.opacity > 0.001;
  }
}

/* all local transforms (for the test: nothing may move once the intro has settled) */
function snapshot(root) {
  const out = [];
  root.traverse((o) => { if (o !== root) out.push([...o.position.toArray(), ...o.quaternion.toArray(), ...o.scale.toArray(), o.material ? o.material.opacity : 1].map((v) => +v.toFixed(5)).join(",")); });
  return out.join("|");
}

/* ---------- public: start / stop the intro ---------- */
export async function startIntro({ container, onFound, onLost, onReady }) {
  const popup = await loadPopup();
  const mindar = new MindARThree({
    container, imageTargetSrc: CARD.target, maxTrack: 1,
    uiLoading: "no", uiScanning: "no", uiError: "no",
    filterMinCF: 0.0001, filterBeta: 0.001,     // smoother, less shaky tracking
  });
  const { renderer, scene, camera } = mindar;
  const anchor = mindar.addAnchor(0);
  const { root, P } = buildAlive(popup);
  root.visible = false; root.matrixAutoUpdate = false;
  scene.add(root);

  let foundAt = null, startedAt = null;
  const target = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
  const cur = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1) };
  const clock = new THREE.Clock();
  const info = (window.FE_INTRO = { popup: !!popup, card: CARD.image, ready: null, found: null, foundCount: 0, lostCount: 0,
    t: 0, fold: 0, snapshot: () => snapshot(root) });

  anchor.onTargetFound = () => {
    info.foundCount++;
    if (foundAt === null) {
      foundAt = clock.getElapsedTime();
      info.found = +(foundAt - startedAt).toFixed(2);       // seconds from camera ready to card found
      anchor.group.matrix.decompose(cur.p, cur.q, cur.s);   // jump straight to the card the first time
    }
    onFound && onFound();
  };
  anchor.onTargetLost = () => { info.lostCount++; onLost && onLost(); };

  await mindar.start();          // opens the camera (throws if the camera is blocked)
  startedAt = clock.getElapsedTime(); info.ready = true;
  onReady && onReady();

  renderer.setAnimationLoop(() => {
    const time = clock.getElapsedTime();
    if (foundAt !== null) {
      // follow the card smoothly; if the card is lost, stay where it was last seen
      if (anchor.visible) {
        anchor.group.matrix.decompose(target.p, target.q, target.s);
        cur.p.lerp(target.p, 0.35); cur.q.slerp(target.q, 0.35); cur.s.lerp(target.s, 0.35);
      }
      root.matrix.compose(cur.p, cur.q, cur.s);
      root.visible = true;
      info.t = time - foundAt;
      animate(P, info.t);
      info.fold = P.fold;
    }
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
