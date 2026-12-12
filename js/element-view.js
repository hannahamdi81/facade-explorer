/* =========================================================
   ELEMENT VIEW: the 3D model(s) of one element, floating in AR
   in the same spot as the facade, with flat 2D labels (js/labels2d.js).
   - Arches: 3 arch types in a decorative frame (2 on top, 1 centred
     below); tap one → it comes forward and grows, the others fade.
   - Other elements: one model.
   The models are built in code (js/models/), at real size in metres.
   Gestures (rotate / zoom / move / twist) act on the shown model.
   ========================================================= */
import * as THREE from "three";
import { createLabels2D } from "./labels2d.js";
import { buildModel } from "./models/index.js";
import { C, sparkle, sun, stripes, nameTag } from "./ui-paint.js";

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

/* build a model once (js/models/), then hand out copies with their own materials (for fading) */
async function loadModel(id) {
  const proto = await buildModel(id);
  const m = proto.clone(true);
  m.traverse((o) => {
    if (o.isMesh) {
      o.material = o.material.clone();
      o.material.transparent = true;
      o.userData.baseColor = o.material.color.clone();
    }
  });
  return m;
}

function canvasTex(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* frame for the arch grid (A+ Sunburst): a flat cream poster panel with a hard navy offset shadow,
   a thin navy double line, striped bands at the top and bottom edges, songket diamonds in the corners,
   half-suns on the side edges and sparkles. Everything stays in the border band, never behind the arches. */
function frameTexture() {
  return canvasTex(1024, 1024, (g, W, H) => {
    const o = 12, x = 6, y = 6, w = W - 12 - o, h = H - 12 - o;
    g.fillStyle = C.navy; g.beginPath(); g.roundRect(x + o, y + o, w, h, 18); g.fill();            // hard shadow
    g.fillStyle = "rgba(242,235,215,0.94)"; g.beginPath(); g.roundRect(x, y, w, h, 18); g.fill();
    // striped bands between the outer and inner line (top and bottom only)
    stripes(g, x + 60, y + 6, w - 120, 22, C.orange, C.cream, 18);
    stripes(g, x + 60, y + h - 28, w - 120, 22, C.orange, C.cream, 18);
    // half-suns on the left and right edges (clipped to the border band)
    g.save(); g.beginPath(); g.roundRect(x, y, w, h, 18); g.clip();
    sun(g, x, y + h / 2, 26, C.yellow, C.orange); sun(g, x + w, y + h / 2, 26, C.yellow, C.orange);
    g.restore();
    g.lineWidth = 6; g.strokeStyle = C.navy; g.beginPath(); g.roundRect(x, y, w, h, 18); g.stroke();
    g.lineWidth = 3; g.beginPath(); g.roundRect(x + 28, y + 28, w - 56, h - 56, 10); g.stroke();
    const diamond = (cx, cy, s, fill) => {
      g.beginPath(); g.moveTo(cx, cy - s); g.lineTo(cx + s, cy); g.lineTo(cx, cy + s); g.lineTo(cx - s, cy); g.closePath();
      g.fillStyle = fill; g.fill(); g.lineWidth = 3; g.strokeStyle = C.navy; g.stroke();
    };
    const L = x + 28, R = x + w - 28, T = y + 28, B = y + h - 28;
    for (const [cx, cy] of [[L, T], [R, T], [L, B], [R, B]]) { diamond(cx, cy, 22, C.orange); diamond(cx, cy, 8, C.yellow); }
    for (const [cx, cy] of [[(L + R) / 2, T], [(L + R) / 2, B]]) diamond(cx, cy, 14, C.teal);
    sparkle(g, L + 52, T - 1, 13, C.navy); sparkle(g, R - 52, B + 1, 13, C.navy);
  });
}

/* name tag under each arch (A+ Sunburst): same tag as the facade dot names, in the arch colour */
function nameTexture(text) {
  return canvasTex(512, 110, (g, W, H) => nameTag(g, W, H, text, C.yellow, '700 50px "Barlow Condensed", "Arial Narrow", sans-serif'));
}

/* a "holder" is what the gestures move: the model, turning around its centre.
   Its labels are flat 2D labels on the screen (js/labels2d.js), not part of the 3D scene. */
function makeHolder(model, labels, color, W, layer) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  // the model sits in the middle third of the view, leaving room for a label column on each side.
  // Width = about its widest when turned, so turning it doesn't push the labels into the list.
  const turnW = Math.max(size.x, size.z) * 1.08;
  const focusScale = Math.min(W * 0.4 / turnW, W * 0.55 / size.y);
  const inner = new THREE.Group();
  inner.add(model);
  inner.position.copy(centre).negate();
  const holder = new THREE.Group(); holder.add(inner);
  const info = labels && labels.length ? createLabels2D({ layer, labels, color }) : null;
  if (info) { info.setModel(model); info.setVisible(false); }
  holder.userData = {
    info, size, focusScale, model,
    target: { pos: new THREE.Vector3(), scale: 1, fade: 1, dim: 1 },
    g: { yaw: 0, tilt: 0, zoom: 1, pan: new THREE.Vector3() },   // gesture values
    cur: { scale: 0.001, fade: 0, dim: 1 },
  };
  return holder;
}

function fitScale(size, w, h) { return Math.min(w / size.x, h / size.y); }

/* ---------------- public ---------------- */
export async function openElementView({ el, anchor, facadeWidth, time, labelLayer }) {
  // the fonts drawn into canvases must be loaded first (they are stored in assets/fonts)
  await Promise.all(['700 60px "Barlow Condensed"', '700 54px "Space Mono"'].map((f) => document.fonts.load(f))).catch(() => {});
  const root = new THREE.Group();
  anchor.updateMatrixWorld();
  anchor.matrixWorld.decompose(root.position, root.quaternion, new THREE.Vector3());
  // shorter screens (e.g. iPhone Safari with its toolbars) → shrink a little so labels don't hit the buttons
  root.scale.setScalar(clamp((window.innerHeight / window.innerWidth) / 2.2, 0.6, 1));
  root.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1, 2, 3); root.add(sun);

  const W = facadeWidth;   // the element view uses the same width as the facade (metres)
  const isArches = !!el.types;
  const holders = [], names = [], hits = [];
  let focused = -1, frame = null, frameFade = 1;

  if (isArches) {
    const gw = W * 0.95, gh = gw;
    // 3 cells: top-left, top-right, bottom-centre  ([x, y] of each cell centre, as a fraction of the frame)
    const cells = [[-0.25, 0.25], [0.25, 0.25], [0, -0.25]];
    frame = new THREE.Mesh(new THREE.PlaneGeometry(gw, gh),
      new THREE.MeshBasicMaterial({ map: frameTexture(), transparent: true, depthWrite: false }));
    frame.position.z = -0.05; root.add(frame);
    const models = await Promise.all(el.types.map((t) => loadModel(t.model)));
    el.types.forEach((t, i) => {
      const cx = cells[i][0] * gw, cy = cells[i][1] * gh;
      const h = makeHolder(models[i], t.labels, el.color, W, labelLayer);
      const u = h.userData;
      u.gridPos = new THREE.Vector3(cx, cy + gh * 0.04, 0.02);
      u.gridScale = fitScale(u.size, gw * 0.36, gh * 0.3);
      u.focusPos = new THREE.Vector3(0, W * 0.05, gw * 0.35);
      u.target.pos.copy(u.gridPos); u.target.scale = u.gridScale;
      h.position.copy(u.gridPos);
      root.add(h); holders.push(h);
      // name under each arch
      const n = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTexture(t.name), transparent: true, depthWrite: false }));
      n.scale.set(gw * 0.4, gw * 0.4 * 110 / 512, 1);
      n.position.set(cx, cy - gh * 0.19, 0.04); n.renderOrder = 5;
      root.add(n); names.push(n);
      // invisible tap area covering the cell (the bottom one is the full width)
      const hit = new THREE.Mesh(new THREE.PlaneGeometry(cy < 0 ? gw : gw / 2, gh / 2),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }));
      hit.position.set(cx, cy, 0.01); hit.userData.index = i;
      root.add(hit); hits.push(hit);
    });
  } else {
    const model = await loadModel(el.model);
    const h = makeHolder(model, el.labels, el.color, W, labelLayer);
    const u = h.userData;
    u.focusPos = new THREE.Vector3(0, W * 0.05, 0.05);   // a little higher: away from the buttons
    u.target.pos.copy(u.focusPos); u.target.scale = u.focusScale;
    h.position.copy(u.focusPos);
    root.add(h); holders.push(h);
  }

  let fade = 0, fadeTarget = 1, fadeFrom = 0, fadeStart = time, onFaded = null;
  const shown = () => (isArches ? (focused >= 0 ? holders[focused] : null) : holders[0]);

  function setLook(obj, opacity, dim) {
    obj.traverse((o) => {
      if (!o.material) return;
      o.material.opacity = opacity;
      if (o.userData.baseColor) o.material.color.copy(o.userData.baseColor).multiplyScalar(dim);
    });
  }

  const api = {
    root, isArches,
    get focused() { return focused; },
    get focusedName() { return focused >= 0 ? el.types[focused].name : null; },

    update(t) {
      // whole view fading in / out
      const k = ease((t - fadeStart) / 0.4);
      fade = fadeFrom + (fadeTarget - fadeFrom) * k;
      if (k >= 1 && onFaded) { const f = onFaded; onFaded = null; f(); }
      // one arch chosen → the frame, the other arches and all name tags fade away completely
      frameFade += ((focused >= 0 ? 0 : 1) - frameFade) * 0.2;
      if (frame) { frame.material.opacity = fade * frameFade; frame.visible = frame.material.opacity > 0.01; }
      names.forEach((n) => { n.material.opacity = fade * frameFade; n.visible = n.material.opacity > 0.01; });
      // each model glides smoothly to its target (grid or focused), plus the visitor's gestures
      for (const h of holders) {
        const u = h.userData, c = u.cur, g = u.g;
        const tp = u.target.pos.clone().add(g.pan);
        h.position.lerp(tp, 0.18);
        c.scale += (u.target.scale * g.zoom - c.scale) * 0.18;
        h.scale.setScalar(Math.max(0.001, c.scale));
        h.rotation.set(g.tilt, g.yaw, 0);
        c.fade += (u.target.fade - c.fade) * 0.2;
        c.dim += (u.target.dim - c.dim) * 0.2;
        setLook(h, fade * c.fade, c.dim);
        h.visible = fade * c.fade > 0.01;
      }
    },

    /* labels: call AFTER the frame is drawn (then the camera has this frame's pose, also in room AR).
       avoid = the UI pieces the labels must keep clear of. */
    updateLabels(camera, dt, avoid) {
      const sh = shown();
      for (const h of holders) {
        const info = h.userData.info;
        if (!info) continue;
        // only the shown model has labels, once it has arrived and while the view is not fading out
        const on = h === sh && fadeTarget === 1 && fade > 0.9 && h.userData.cur.fade > 0.9;
        info.setVisible(on);
        info.update(camera, dt, avoid);
      }
    },
    labelsState() { const sh = shown(); return sh && sh.userData.info ? sh.userData.info.state() : null; },

    /* close: fade out, then call back */
    close(t) {
      for (const h of holders) if (h.userData.info) h.userData.info.setVisible(false);
      return new Promise((res) => { fadeFrom = fade; fadeTarget = 0; fadeStart = t; onFaded = () => { api.destroy(); res(); }; });
    },
    destroy() { for (const h of holders) if (h.userData.info) h.userData.info.destroy(); },

    /* arches: what was tapped? returns the arch index, or -1 */
    pick(origin, dir) {
      if (!isArches || focused >= 0) return -1;          // one arch chosen: the others are hidden, "All arches" brings them back
      const ray = new THREE.Raycaster(origin, dir);
      const hit = ray.intersectObjects(hits, false)[0];
      return hit ? hit.object.userData.index : -1;
    },

    focus(i) {
      if (!isArches || i === focused) return;
      if (focused >= 0) api.resetView();
      focused = i;
      holders.forEach((h, j) => {
        const u = h.userData;
        if (j === i) { u.target.pos.copy(u.focusPos); u.target.scale = u.focusScale; u.target.fade = 1; u.target.dim = 1; }
        else { u.target.pos.copy(u.gridPos); u.target.scale = u.gridScale; u.target.fade = 0; u.target.dim = 1; }
      });
    },

    unfocus() {
      if (!isArches) return;
      api.resetView();
      focused = -1;
      holders.forEach((h) => {
        const u = h.userData;
        u.target.pos.copy(u.gridPos); u.target.scale = u.gridScale; u.target.fade = 1; u.target.dim = 1;
      });
    },

    /* ---------- gestures (only on the shown model) ---------- */
    rotate(dx, dy) { const h = shown(); if (!h) return; const g = h.userData.g; g.yaw += dx * 0.01; g.tilt = clamp(g.tilt + dy * 0.006, -0.6, 0.6); },
    twist(da) { const h = shown(); if (h) h.userData.g.yaw -= da; },
    pinch(ratio) { const h = shown(); if (h) h.userData.g.zoom = clamp(h.userData.g.zoom * ratio, 0.4, 3); },
    pan(dx, dy, camera, viewportH) {
      const h = shown(); if (!h) return;
      const wp = h.getWorldPosition(new THREE.Vector3());
      const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const perPx = 2 * wp.distanceTo(camPos) / camera.projectionMatrix.elements[5] / viewportH;
      const q = camera.getWorldQuaternion(new THREE.Quaternion());
      const move = new THREE.Vector3(1, 0, 0).applyQuaternion(q).multiplyScalar(dx * perPx)
        .add(new THREE.Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar(-dy * perPx));
      move.applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()).invert());
      h.userData.g.pan.add(move);
    },
    resetView() {
      const h = shown(); if (!h) return;
      Object.assign(h.userData.g, { yaw: 0, tilt: 0, zoom: 1 }); h.userData.g.pan.set(0, 0, 0);
    },
    /* for tests: current gesture values of the shown model */
    gestureState() { const h = shown(); return h ? { ...h.userData.g, pan: h.userData.g.pan.toArray() } : null; },
  };
  return api;
}
