/* =========================================================
   EXPLORE SCENE: the floating facade + 5 dots + name labels.
   Shared by both modes (room AR on Android, gyro AR on iPhone).
   Units are metres. The facade stands upright and faces the visitor.
   ========================================================= */
import * as THREE from "three";

const easeOutBack = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* numbered dot: flat colour circle with a navy line and a cream ring (navy + cream tick when explored) */
function dotTexture(num, color, done) {
  return canvasTexture(128, 128, (g) => {
    g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fillStyle = "#F2EBD7"; g.fill();
    g.beginPath(); g.arc(64, 64, 47, 0, Math.PI * 2);
    g.fillStyle = done ? "#0D1B2A" : color; g.fill();
    g.lineWidth = 4; g.strokeStyle = "#0D1B2A"; g.stroke();
    if (done) {                                            // tick drawn as lines (no emoji)
      g.beginPath(); g.moveTo(42, 66); g.lineTo(58, 82); g.lineTo(88, 48);
      g.lineWidth = 10; g.lineCap = "square"; g.strokeStyle = "#F2EBD7"; g.stroke();
    } else {
      g.fillStyle = "#0D1B2A";
      g.font = '700 54px "Space Mono", ui-monospace, monospace'; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(num), 64, 68);
    }
  });
}

function ringTexture(color) {
  return canvasTexture(128, 128, (g) => {
    g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2);
    g.lineWidth = 6; g.strokeStyle = color; g.stroke();
  });
}

/* floating name label: cream block, navy line, coloured square, condensed uppercase */
function labelTexture(text, color) {
  return canvasTexture(640, 140, (g, w, h) => {
    g.font = '700 60px "Barlow Condensed", "Arial Narrow", sans-serif';
    const T = text.toUpperCase();
    const tw = Math.min(w - 20, g.measureText(T).width + 104), x0 = (w - tw) / 2, y0 = 22, bh = h - 44;
    g.fillStyle = "#F2EBD7"; g.beginPath(); g.roundRect(x0, y0, tw, bh, 10); g.fill();
    g.lineWidth = 5; g.strokeStyle = "#0D1B2A"; g.stroke();
    g.fillStyle = color; g.fillRect(x0 + 28, h / 2 - 12, 24, 24);
    g.lineWidth = 3; g.strokeRect(x0 + 28, h / 2 - 12, 24, 24);
    g.fillStyle = "#0D1B2A"; g.textBaseline = "middle"; g.fillText(T, x0 + 72, h / 2 + 3);
  });
}

function sprite(map, size, extra = {}) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, ...extra }));
  s.scale.set(size, size, 1);
  return s;
}

/* ---------- build ---------- */
export async function createExploreScene(explored) {
  // the fonts drawn into canvases must be loaded first (they are stored in assets/fonts)
  await Promise.all(['700 60px "Barlow Condensed"', '700 54px "Space Mono"'].map((f) => document.fonts.load(f))).catch(() => {});
  const group = new THREE.Group();        // move/turn this to place the whole facade
  const inner = new THREE.Group();        // used for the "pop up" animation
  group.add(inner);

  // facade picture (works with JPG, or PNG with a transparent background)
  const tex = await new THREE.TextureLoader().loadAsync(EXPLORE.facadeImage);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const W = EXPLORE.facadeWidth, H = W * tex.image.height / tex.image.width;
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(W, H),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide }));
  inner.add(photo);
  const isCutout = /\.png$/i.test(EXPLORE.facadeImage);
  if (!isCutout) {   // a JPG gets a thin white edge, like a floating print
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(W + 0.03, H + 0.03), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
    edge.position.z = -0.005; inner.add(edge);
  }

  // the 5 dots
  const dots = ELEMENTS.map((el, i) => {
    const d = new THREE.Group();
    d.position.set((el.hotspot.x / 100 - 0.5) * W, (0.5 - el.hotspot.y / 100) * H, 0.03);
    const ring = sprite(ringTexture(el.color), EXPLORE.dotSize);
    const dot = sprite(dotTexture(i + 1, el.color, explored.has(el.id)), EXPLORE.dotSize);
    dot.renderOrder = 2; ring.renderOrder = 1;
    d.add(ring, dot);
    inner.add(d);
    return { el, num: i + 1, group: d, dot, ring, label: null, labelBorn: 0 };
  });

  let born = performance.now() / 1000;
  let fade = 1, fadeFrom = 1, fadeTo = 1, fadeStart = 0;   // 1 = visible, 0 = hidden (element view)
  const tmp = new THREE.Vector3();

  const api = {
    group, width: W, height: H,

    /* call every frame */
    update(time) {
      const k = easeOutBack(clamp01((time - born) / 0.8));     // pop-up when it appears
      inner.scale.setScalar(Math.max(0.001, k));
      fade = fadeFrom + (fadeTo - fadeFrom) * clamp01((time - fadeStart) / 0.4);   // fading out/in
      inner.visible = fade > 0.01;
      inner.traverse((o) => { if (o.material && o.userData.keepOpacity !== true) o.material.opacity = fade; });
      for (const d of dots) {
        const p = ((time + d.num * 0.3) % 1.6) / 1.6;             // pulsing ring
        d.ring.scale.setScalar(EXPLORE.dotSize * (1 + p * 1.1));
        d.ring.material.opacity = fade * (explored.has(d.el.id) ? 0 : 0.9 * (1 - p));
        if (d.label) {
          const lk = easeOutBack(clamp01((time - d.labelBorn) / 0.45));
          d.label.scale.set(0.5 * lk + 0.001, 0.11 * lk + 0.001, 1);
        }
      }
    },

    /* restart the pop-up animation (when the facade is (re)placed) */
    popIn(time) { born = time; },

    /* which dot did the visitor tap? (origin + direction of the tap ray).
       Counts a tap if it passes within the big invisible tap area,
       OR within a few degrees of the dot (so far-away dots are still easy). */
    pick(origin, direction) {
      let best = null, bestScore = Infinity;
      for (const d of dots) {
        d.group.getWorldPosition(tmp);
        const toDot = tmp.clone().sub(origin);
        const dist = toDot.length();
        const angle = toDot.angleTo(direction);
        const allowed = Math.max(Math.atan((EXPLORE.tapSize / 2) / dist), THREE.MathUtils.degToRad(EXPLORE.minTapAngle));
        if (angle <= allowed && angle / allowed < bestScore) { best = d; bestScore = angle / allowed; }
      }
      return best ? best.el : null;
    },

    /* screen positions of the dots, in pixels (used by automated tests) */
    screenPositions(camera, w, h) {
      return dots.map((d) => {
        d.group.getWorldPosition(tmp); tmp.project(camera);
        return { id: d.el.id, x: (tmp.x + 1) / 2 * w, y: (1 - tmp.y) / 2 * h };
      });
    },

    /* where on the facade picture was tapped? (for ?edit), in % */
    pickPercent(origin, direction) {
      const hit = new THREE.Raycaster(origin, direction).intersectObject(photo)[0];
      if (!hit) return null;
      return { x: +(hit.uv.x * 100).toFixed(1), y: +((1 - hit.uv.y) * 100).toFixed(1) };
    },

    /* show the floating name label above one dot (hides the others) */
    showLabel(el, time) {
      for (const d of dots) {
        if (d.label) { d.group.remove(d.label); d.label.material.map.dispose(); d.label = null; }
        if (d.el === el) {
          d.label = sprite(labelTexture(el.name, el.color), 0.001);
          d.label.position.y = EXPLORE.dotSize * 1.1; d.label.center.set(0.5, 0);
          d.label.renderOrder = 3; d.labelBorn = time;
          d.group.add(d.label);
        }
      }
    },

    /* fade the whole facade out (element view) or back in */
    fadeOut(time) { fadeFrom = fade; fadeTo = 0; fadeStart = time; api.hideLabel(); },
    fadeIn(time) { fadeFrom = fade; fadeTo = 1; fadeStart = time; },
    get faded() { return fadeTo === 0; },

    hideLabel() {
      for (const d of dots) if (d.label) { d.group.remove(d.label); d.label.material.map.dispose(); d.label = null; }
    },

    /* re-draw dots after progress changes (green = explored) */
    refreshDots() {
      for (const d of dots) {
        d.dot.material.map.dispose();
        d.dot.material.map = dotTexture(d.num, d.el.color, explored.has(d.el.id));
      }
    },

    /* put the facade in front of a camera, upright, facing it */
    placeInFront(camera, time, floorY = null, point = null) {
      const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      let target;
      if (point) target = point.clone();
      else {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
        fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
        // far enough that the whole facade width fits on screen (phones held upright see a narrow slice)
        const halfFov = Math.atan(1 / camera.projectionMatrix.elements[0]);
        const fitDist = (W * 1.15 / 2) / Math.tan(halfFov);
        target = camPos.clone().addScaledVector(fwd, Math.max(EXPLORE.distance, fitDist));
      }
      target.y = camPos.y + EXPLORE.height;
      if (floorY !== null) target.y = Math.max(target.y, floorY + H / 2 + 0.1);   // never sink into the floor
      group.position.copy(target);
      group.lookAt(camPos.x, target.y, camPos.z);
      api.popIn(time);
    },
  };
  return api;
}
