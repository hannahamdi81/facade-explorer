/* =========================================================
   INTRO: scan the card → the card "comes alive".
   Uses MindAR (image tracking) + three.js (3D graphics).
   Sizes are in "card widths": 1 = the width of the card.
   ========================================================= */
import * as THREE from "three";
import { MindARThree } from "mindar-image-three";

const loader = new THREE.TextureLoader();
const easeOutBack = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function tex(src) {
  const t = loader.load(src);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* a soft round glow (drawn in code, no image needed) */
function glowTexture(color) {
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"), r = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  r.addColorStop(0, color); r.addColorStop(0.35, color + "aa"); r.addColorStop(1, color + "00");
  g.fillStyle = r; g.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

function flat(w, h, map, extra = {}) {
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...extra }));
}

/* ---------- build the "comes alive" scene ---------- */
function buildAlive() {
  const root = new THREE.Group();     // follows the card
  const H = CARD.aspect;              // card height (width = 1)
  const parts = { motifs: [], confetti: [], ring: null, card: null, glow: null };

  // glow behind the card
  parts.glow = flat(2.6, 2.6, glowTexture("#FFC93C"), { blending: THREE.AdditiveBlending, opacity: 0 });
  parts.glow.position.z = 0.02; root.add(parts.glow);

  // ring of small songket diamonds spinning behind the card
  parts.ring = new THREE.Group();
  const ringTex = tex(INTRO.motifs[0]);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, m = flat(0.16, 0.16, ringTex);
    m.position.set(Math.cos(a) * 0.95, Math.sin(a) * 0.95 * 1.15, 0);
    parts.ring.add(m);
  }
  parts.ring.position.z = 0.05; parts.ring.scale.setScalar(0.001); root.add(parts.ring);

  // the card picture that rises up
  const solid = { transparent: false, depthWrite: true };   // solid layers: the nearer one hides the one behind
  const card = flat(1, H, tex(CARD.image), solid);
  const border = flat(1.06, H + 0.06, null, { color: 0xffffff, ...solid });
  border.position.z = -0.02;   // white edge sits clearly behind the picture
  parts.card = new THREE.Group(); parts.card.add(border, card); root.add(parts.card);

  // textile motifs popping out around the card (each motif twice)
  const motifTex = INTRO.motifs.map(tex);
  const n = motifTex.length * 2;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const size = 0.26 + (i % 3) * 0.08;
    const m = flat(size, size, motifTex[i % motifTex.length]);
    m.userData = {
      angle: a, radius: 0.78 + (i % 2) * 0.22, z: 0.12 + (i % 4) * 0.1,
      delay: 0.35 + i * 0.07, spin: (i % 2 ? 1 : -1) * (0.4 + (i % 3) * 0.3), bob: i * 1.3,
    };
    m.scale.setScalar(0.001); root.add(m); parts.motifs.push(m);
  }

  // little confetti pieces drifting around
  const shapes = [new THREE.CircleGeometry(0.025, 12), new THREE.PlaneGeometry(0.05, 0.03), new THREE.CircleGeometry(0.035, 3)];
  for (let i = 0; i < 36; i++) {
    const m = new THREE.Mesh(shapes[i % 3], new THREE.MeshBasicMaterial({
      color: INTRO.colors[i % INTRO.colors.length], side: THREE.DoubleSide, transparent: true, opacity: 0 }));
    m.userData = { x: (Math.random() - 0.5) * 2.2, y: (Math.random() - 0.5) * H * 1.6,
      z: 0.1 + Math.random() * 0.6, speed: 0.08 + Math.random() * 0.15, phase: Math.random() * 10, spin: Math.random() * 4 - 2 };
    root.add(m); parts.confetti.push(m);
  }
  return { root, parts };
}

/* ---------- animate one frame (t = seconds since the card was first found) ---------- */
function animate(parts, t, time) {
  const H = CARD.aspect;
  // card rises up toward the viewer, then floats and sways gently
  const rise = easeOutBack(clamp01(t / 0.9));
  parts.card.position.set(0, 0.03 * rise, 0.16 * rise + Math.sin(time * 1.6) * 0.02 * rise);
  parts.card.rotation.set(-0.12 * rise, Math.sin(time * 0.9) * 0.12 * rise, Math.sin(time * 0.7) * 0.03 * rise);
  parts.card.scale.setScalar(0.72 + 0.1 * rise);

  parts.glow.material.opacity = clamp01(t / 0.8) * (0.55 + Math.sin(time * 2.4) * 0.15);

  const ringIn = easeOutBack(clamp01((t - 0.2) / 0.8));
  parts.ring.scale.setScalar(Math.max(0.001, ringIn * (1 + Math.sin(time * 1.5) * 0.03)));
  parts.ring.rotation.z = -time * 0.35;
  parts.ring.children.forEach((m) => (m.rotation.z = time * 1.2));

  for (const m of parts.motifs) {
    const d = m.userData, k = easeOutBack(clamp01((t - d.delay) / 0.7));
    const a = d.angle + time * 0.12;
    m.position.set(Math.cos(a) * d.radius * k, Math.sin(a) * d.radius * H * 0.62 * k + Math.sin(time * 1.4 + d.bob) * 0.04,
      0.05 + d.z * k);
    m.rotation.z = time * d.spin;
    m.scale.setScalar(Math.max(0.001, k * (1 + Math.sin(time * 2 + d.bob) * 0.06)));
  }

  for (const m of parts.confetti) {
    const d = m.userData;
    m.material.opacity = clamp01((t - 0.6) / 0.6);
    const y = ((d.y + time * d.speed + H) % (H * 1.6)) - H * 0.8;
    m.position.set(d.x + Math.sin(time + d.phase) * 0.05, y, d.z);
    m.rotation.set(time * d.spin, time * d.spin * 0.7, 0);
  }
}

/* ---------- public: start / stop the intro ---------- */
export async function startIntro({ container, onFound, onLost, onReady }) {
  const mindar = new MindARThree({
    container, imageTargetSrc: CARD.target, maxTrack: 1,
    uiLoading: "no", uiScanning: "no", uiError: "no",
    filterMinCF: 0.0001, filterBeta: 0.001,     // smoother, less shaky tracking
  });
  const { renderer, scene, camera } = mindar;
  const anchor = mindar.addAnchor(0);
  const { root, parts } = buildAlive();
  root.visible = false; root.matrixAutoUpdate = false;
  scene.add(root);

  let foundAt = null;
  const target = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() };
  const cur = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3(1, 1, 1) };
  const clock = new THREE.Clock();

  anchor.onTargetFound = () => {
    if (foundAt === null) {
      foundAt = clock.getElapsedTime();
      anchor.group.matrix.decompose(cur.p, cur.q, cur.s);   // jump straight to the card the first time
    }
    onFound && onFound();
  };
  anchor.onTargetLost = () => onLost && onLost();

  await mindar.start();          // opens the camera (throws if the camera is blocked)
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
      animate(parts, time - foundAt, time);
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
