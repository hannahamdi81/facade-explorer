/* =========================================================
   ELEMENT VIEW: the 3D model(s) of one element, standing in AR
   in the same spot as the facade, with flat 2D labels (js/labels2d.js).
   - Arches: 3 arch types in a decorative frame (2 on top, 1 centred
     below); tap one → it comes forward and grows, the others fade.
   - Other elements: one model.
   The models are built in code (js/models/), at real size in metres.
   Gestures (rotate / zoom / move / twist) act on the shown model.
   LIFT-OUT: the view starts with each full model exactly where its light
   version sits in the 3D facade ("hero slot"), at the facade's size, then it
   glides forward and grows into place (LIFT seconds). Back = the reverse.
   While the arches lift, their wider side piers are clipped to the facade bay
   and slide in, so nothing pops.
   PLACEMENT: the shown model STANDS ON THE FLOOR at its spot (floorY, or the
   floor point tapped with Move in room AR: placeAt). Recenter in gyro mode.
   ANIMATE (js/animate.js): poster colours + the parts float up into the air
   above the spot + slow spin (no spin at real size); Assemble = back down.
   FREE SCALE: pinch from small up to REAL size (1 : 1), with a gentle snap
   at real size. The model always grows upwards from the floor.
   ========================================================= */
import * as THREE from "three";
import { createLabels2D } from "./labels2d.js";
import { buildModel } from "./models/index.js";
import { C, sparkle, sun, stripes, nameTag } from "./ui-paint.js";
import { createAnimator } from "./animate.js";
import * as Horseshoe from "./models/arch-horseshoe.js";
import * as Pointed from "./models/arch-pointed.js";
import * as Rounded from "./models/arch-rounded.js";
const ARCH_PARAMS = { horseshoe: Horseshoe.PARAMS, pointed: Pointed.PARAMS, rounded: Rounded.PARAMS };

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (x) => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

/* build a model once (js/models/), then hand out copies with their own materials (for fading + clipping) */
async function loadModel(id, opts = {}) {
  const proto = await buildModel(id, opts);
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

/* label points of a mirrored model (the left tower) are mirrored too */
const mirrorLabels = (labels, on) => (on && labels ? labels.map((l) => ({ ...l, point: [-l.point[0], l.point[1], l.point[2]] })) : labels);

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
    info, size, centre, focusScale, model,
    target: { pos: new THREE.Vector3(), scale: 1, fade: 1, dim: 1 },
    g: { yaw: 0, tilt: 0, zoom: 1, zoomRaw: 1, snapped: false, pan: new THREE.Vector3() },   // gesture values
    anim: null, grounded: false,
    cur: { scale: 0.001, fade: 0, dim: 1 },
  };
  return holder;
}

function fitScale(size, w, h) { return Math.min(w / size.x, h / size.y); }

/* ---------------- public ---------------- */
export const LIFT = 0.8;                         // seconds: lift-out and put-back
const easeInOut = (x) => { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const smooth = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const ZOOM_MIN = 0.15;          // smallest: 0.15 × the default size
const SNAP_IN = 0.10, SNAP_OUT = 0.15;   // snap to real size within 10 %, let go beyond 15 %
const SPIN = 0.35;              // rad/s (about 20° a second) while animated (not at real size)
// PLACEMENT: the shown model stands on the floor at its spot; Animate lifts the parts into the air above it
const AIR_GAP = 0.12;           // while apart: the lowest piece floats at least this far above the floor (× model height, max 0.2 m)
const AIR_MAX = 0.2;
const nowS = () => performance.now() / 1000;
const yawOf = (obj) => { const q = obj.getWorldQuaternion(new THREE.Quaternion()); return new THREE.Euler().setFromQuaternion(q, "YXZ").y; };
/* turn an object back to upright, keeping only its turn round the vertical */
const _eu = new THREE.Euler(0, 0, 0, "YXZ");
export function keepUpright(obj) {
  _eu.setFromQuaternion(obj.quaternion);
  if (Math.abs(_eu.x) > 1e-5 || Math.abs(_eu.z) > 1e-5) obj.quaternion.setFromAxisAngle(new THREE.Vector3(0, 1, 0), _eu.y);
}

/* hero = the element's slots in the 3D facade (explore-scene heroSlots), or null (no lift-out: grows in place) */
/* floorY() = the floor height in world metres (or null: no floor known);
   onPop / onClick / onLand / onSnap = sound + vibration hooks */
export async function openElementView({ el, anchor, facadeWidth, labelLayer, hero = null, floorY = () => null, onPop, onClick, onLand, onSnap }) {
  // the fonts drawn into canvases must be loaded first (they are stored in assets/fonts)
  await Promise.all(['700 60px "Barlow Condensed"', '700 54px "Space Mono"'].map((f) => document.fonts.load(f))).catch(() => {});
  const root = new THREE.Group();
  anchor.updateMatrixWorld();
  anchor.matrixWorld.decompose(root.position, root.quaternion, new THREE.Vector3());
  // shorter screens (e.g. iPhone Safari with its toolbars) → shrink a little so labels don't hit the buttons
  root.scale.setScalar(clamp((window.innerHeight / window.innerWidth) / 2.2, 0.6, 1));
  root.updateMatrixWorld(true);
  // (no lights here: the explore scene's lights light this view too, so nothing changes brightness)

  const W = facadeWidth;   // the element view uses the same width as the facade (metres)
  const isArches = !!el.types;
  const holders = [], names = [], hits = [];
  let focused = -1, frame = null, frameFade = 1;
  const slotFor = (model) => (hero || []).find((s) => s.model === model) || null;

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
      u.slot = slotFor(t.model); u.modelId = t.model; u.opts = {};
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
    const model = await loadModel(el.model, el.mirror ? { mirror: true } : {});
    const h = makeHolder(model, mirrorLabels(el.labels, el.mirror), el.color, W, labelLayer);
    const u = h.userData;
    u.focusPos = new THREE.Vector3(0, W * 0.05, 0.05);   // a little higher: away from the buttons
    u.target.pos.copy(u.focusPos); u.target.scale = u.focusScale;
    u.slot = slotFor(el.model); u.modelId = el.model; u.opts = el.mirror ? { mirror: true } : {};
    root.add(h); holders.push(h);
  }

  /* each holder's place in the facade (root space): where the lift starts and the put-back ends */
  for (const h of holders) {
    const u = h.userData, sl = u.slot;
    if (!sl) continue;
    const centre = u.centre;                                   // model centre, in model metres
    u.home = { pos: root.worldToLocal(sl.toWorld(centre.toArray())), scale: sl.scale / root.scale.x };
    u.clipHalf = sl.clip || 0;                                 // half width of the facade bay (model metres)
    u.planes = [new THREE.Plane(), new THREE.Plane()];
    if (u.clipHalf) u.model.traverse((o) => { if (o.isMesh) o.material.clippingPlanes = u.planes; });
    u.peel = !hero || sl.model === "brick";                     // the brick sample has no facade piece: it peels out of the wall
  }

  // view state: "lift" (moving out of the facade), "open", "back" (returning), "closed".
  // The lift has its own clock that moves at most MAX_STEP per frame: if the phone is busy for a moment
  // (e.g. preparing the new model's shaders), the motion waits instead of jumping ahead.
  const MAX_STEP = 1 / 20;
  let phase = "idle", t0 = 0, onDone = null, liftT = 0, lastT = null;
  let fade = 0, fadeTarget = 1, fadeFrom = 0, fadeStart = 0;
  let appear = 0;                                               // frame + name tags (arches)
  const shown = () => (isArches ? (focused >= 0 ? holders[focused] : null) : holders[0]);
  let lastTouch = -99, snapMode = false;
  let groundY = null;                                            // floor height under the spot (after Move), else the world's floor
  const ground = () => (groundY !== null ? groundY : floorY());
  const touch = () => { lastTouch = nowS(); };
  const animOf = (h) => {
    const u = h.userData;
    if (!u.anim) u.anim = createAnimator(u.model, u.modelId, { opts: u.opts, params: ARCH_PARAMS, onPop, onClick, onLand });
    return u.anim;
  };
  const realZoom = (u) => 1 / (root.scale.x * u.target.scale);   // the zoom that shows the model at real size
  const lifting = () => phase === "lift" || phase === "back";
  /* the holder's height (root space) that puts the model's bottom on the floor, at world scale S */
  const standY = (u, S, fy) => (fy - root.position.y) / root.scale.y + (u.size.y / 2) * S;

  function setLook(obj, opacity, dim) {
    obj.traverse((o) => {
      if (!o.material) return;
      o.material.opacity = opacity;
      if (o.userData.baseColor) o.material.color.copy(o.userData.baseColor).multiplyScalar(dim);
    });
  }
  /* clip the model to its facade bay: open = 0 → bay width, 1 → no clipping */
  function updateClip(h, open) {
    const u = h.userData;
    if (!u.clipHalf) return;
    const half = open >= 1 ? 1e4 : u.clipHalf + open * open * 6;
    h.updateMatrixWorld(true);
    const m = u.model.matrixWorld, axis = new THREE.Vector3().setFromMatrixColumn(m, 0).normalize();
    const p1 = new THREE.Vector3(half, 0, 0).applyMatrix4(m), p2 = new THREE.Vector3(-half, 0, 0).applyMatrix4(m);
    u.planes[0].setFromNormalAndCoplanarPoint(axis.clone().negate(), p1);
    u.planes[1].setFromNormalAndCoplanarPoint(axis, p2);
  }

  /* place each holder for the lift / put-back at progress k (0 = in the facade, 1 = in the view) */
  function applyTween(h, k) {
    const u = h.userData, c = u.cur, g = u.g, from = u.tw.from, to = u.tw.to;
    const e = easeInOut(k);
    h.position.lerpVectors(from.pos, to.pos, e);
    c.scale = from.scale + (to.scale - from.scale) * e;
    h.scale.setScalar(Math.max(0.0005, c.scale));
    g.yaw = from.yaw + (to.yaw - from.yaw) * e; g.tilt = from.tilt + (to.tilt - from.tilt) * e;
    h.rotation.set(g.tilt, g.yaw, 0);
    c.fade = from.fade + (to.fade - from.fade) * smooth(u.peel ? k * 3 : (to.fade > from.fade ? k * 2 : (k - 0.5) * 2));
    setLook(h, c.fade, 1);
    h.visible = c.fade > 0.01;
    updateClip(h, phase === "lift" ? smooth(k / 0.6) : smooth((1 - k) / 0.6));
  }

  const api = {
    root, isArches,
    get focused() { return focused; },
    get focusedName() { return focused >= 0 ? el.types[focused].name : null; },
    get phase() { return phase; },
    /* how visible the rest of the facade should be right now (follows the lift's own clock) */
    get facadeFade() { const k = smooth(liftT / LIFT); return phase === "lift" ? 1 - k : phase === "back" ? k : phase === "closed" ? 1 : 0; },
    get lifting() { return lifting(); },

    /* start the view: lift out of the facade (or grow in place without a hero) */
    begin(t) {
      t0 = t; fadeStart = t; fadeFrom = 0; fadeTarget = 1; liftT = 0; lastT = null;
      for (const h of holders) {
        const u = h.userData, c = u.cur;
        const toPos = u.target.pos.clone(), toScale = u.target.scale, fy = ground();
        if (fy !== null && h === shown()) toPos.y = standY(u, toScale, fy);   // the lift ends standing on the floor (no second drop)
        if (u.home) {
          u.tw = { from: { pos: u.home.pos.clone(), scale: u.home.scale, yaw: 0, tilt: 0, fade: u.peel ? 0 : 1 },
                   to: { pos: toPos, scale: toScale, yaw: 0, tilt: 0, fade: 1 } };
        } else {
          u.tw = { from: { pos: toPos.clone(), scale: toScale * 0.001, yaw: 0, tilt: 0, fade: 0 },
                   to: { pos: toPos, scale: toScale, yaw: 0, tilt: 0, fade: 1 } };
          u.peel = true;
        }
        c.fade = u.tw.from.fade;
        applyTween(h, 0);
      }
      phase = "lift";
    },

    update(t) {
      // whole view fade (labels, frame): in over the lift
      fade = fadeFrom + (fadeTarget - fadeFrom) * smooth((t - fadeStart) / LIFT);
      const slow = (window.FE_SLOW || 1);                        // ?debug only: slow motion for checking frames
      const dt = lastT !== null ? Math.min(MAX_STEP, Math.max(0, t - lastT)) / slow : 0;
      liftT += dt;
      lastT = t;
      const k = liftT / LIFT;
      if (lifting()) {
        for (const h of holders) applyTween(h, Math.min(1, k));
        if (k >= 1) {
          if (phase === "lift") {
            phase = "open";
            // Animate's pieces (exact cuts + lids) are prepared in quiet moments now, not on the first tap
            holders.forEach((h, i) => setTimeout(() => (window.requestIdleCallback || ((f) => f()))(() => { if (phase === "open") animOf(h).warm(); }, { timeout: 2000 }), 400 + i * 300));
            for (const h of holders) { const u = h.userData; u.cur.fade = 1; updateClip(h, 1); h.userData.model.traverse((o) => { if (o.isMesh) o.material.clippingPlanes = null; }); }
          } else { phase = "closed"; const f = onDone; onDone = null; if (f) f(); }
        }
      }
      // frame + name tags: appear as the arches land, go first when going back
      appear = phase === "lift" ? smooth((k - 0.55) / 0.45) : phase === "back" ? (focused >= 0 ? 0 : 1 - smooth(k / 0.3)) : phase === "open" ? 1 : 0;
      frameFade += ((focused >= 0 ? 0 : 1) - frameFade) * 0.2;
      if (frame) { frame.material.opacity = appear * frameFade; frame.visible = frame.material.opacity > 0.01; }
      names.forEach((n) => { n.material.opacity = snapMode ? 0 : appear * frameFade; n.visible = n.material.opacity > 0.01; });   // SNAP: no name tags in photos
      if (phase !== "open") return;
      // ALWAYS UPRIGHT: the root only ever turns round the vertical (also after switching camera mode / room AR)
      keepUpright(root);
      // each model glides smoothly to its target (grid or focused), plus the visitor's gestures
      const sh = shown(), fy = ground();
      for (const h of holders) {
        const u = h.userData, c = u.cur, g = u.g, a = u.anim;
        if (a) a.update(dt);
        // ANIMATE: slow spin while apart (not at real size: people posing beside a big model need it still)
        if (a && a.state === "exploded" && !g.snapped && h === sh && nowS() - lastTouch > 1.5) g.yaw += SPIN * dt;
        g.tilt = 0;                                                // no tilt: always upright
        const tp = u.target.pos.clone().add(g.pan);
        const rs = root.scale.y, S = u.target.scale * g.zoom;
        // PLACEMENT: the shown model always stands ON the floor at its spot (and grows upwards from it)
        const standing = fy !== null && h === sh;
        if (standing) tp.y = standY(u, S, fy);
        h.position.lerp(tp, 0.18);
        c.scale += (S - c.scale) * 0.18;
        const s = Math.max(0.001, c.scale), [pxz, py] = a ? a.pulse() : [1, 1];
        h.scale.set(s * pxz, s * py, s * pxz);
        h.rotation.set(0, g.yaw, 0);
        u.grounded = standing;
        // ANIMATE: the parts float up into the air above the spot (smoothly), and come back down on Assemble.
        // Never below the floor (also the flying parts). The root only turns round the vertical.
        u.air = (u.air || 0) + (((a && a.apart) ? 1 : 0) - (u.air || 0)) * Math.min(1, dt * 5);
        if (standing) {
          const hWorld = u.size.y * s * rs;
          const minY = fy + Math.min(AIR_MAX, AIR_GAP * hWorld) * u.air;
          let bottom = root.position.y + rs * (h.position.y - (u.size.y / 2) * s * py);
          if (a && a.apart) { h.updateMatrixWorld(true); bottom = Math.min(bottom, new THREE.Box3().setFromObject(u.model).min.y); }
          if (bottom < minY) { h.position.y += (minY - bottom) / rs; }
        }
        c.fade += (u.target.fade - c.fade) * 0.2;
        c.dim += (u.target.dim - c.dim) * 0.2;
        setLook(h, c.fade, c.dim);
        h.visible = c.fade > 0.01;
      }
    },

    /* labels: call AFTER the frame is drawn (then the camera has this frame's pose, also in room AR).
       avoid = the UI pieces the labels must keep clear of. */
    updateLabels(camera, dt, avoid) {
      const sh = shown();
      for (const h of holders) {
        const info = h.userData.info;
        if (!info) continue;
        // only the shown model has labels, once it has arrived (after the lift)
        const on = h === sh && phase === "open" && h.userData.cur.fade > 0.9 && !(h.userData.anim && h.userData.anim.apart) && !snapMode;
        info.setVisible(on);
        info.update(camera, dt, avoid);
      }
    },
    labelsState() { const sh = shown(); return sh && sh.userData.info ? sh.userData.info.state() : null; },

    /* close: put the model(s) back into the facade (the reverse of the lift), then call back */
    close(t) {
      for (const h of holders) if (h.userData.info) h.userData.info.setVisible(false);
      if (phase === "lift") { for (const h of holders) applyTween(h, 1); }      // closed during the lift: start from the end
      return new Promise((res) => {
        fadeFrom = fade; fadeTarget = 0; fadeStart = t; t0 = t; liftT = 0; lastT = null;
        for (const h of holders) {
          const u = h.userData, c = u.cur, g = u.g;
          if (u.clipHalf) u.model.traverse((o) => { if (o.isMesh) o.material.clippingPlanes = u.planes; });
          // the facade slot NOW (the model may have been moved somewhere else in the room), and the facade's direction
          let homeYaw = 0;
          if (u.slot) {
            root.updateMatrixWorld(true);
            u.home.pos.copy(root.worldToLocal(u.slot.toWorld(u.centre.toArray())));
            homeYaw = yawOf(anchor) - yawOf(root);
          }
          const home = u.home || { pos: h.position.clone(), scale: c.scale * 0.001 };
          u.tw = { from: { pos: h.position.clone(), scale: c.scale, yaw: g.yaw, tilt: g.tilt, fade: c.fade },
                   to: { pos: home.pos.clone(), scale: home.scale, yaw: homeYaw, tilt: 0, fade: u.home && !u.peel ? 1 : 0 } };
          u.tw.from.yaw = u.tw.to.yaw + wrapAngle(u.tw.from.yaw - u.tw.to.yaw);   // the shortest way back round
          // arches that were hidden (one arch chosen) come back from their grid cell, fading in
          if (c.fade < 0.05 && u.home) { u.tw.from.pos.copy(u.gridPos || h.position); u.tw.from.scale = u.gridScale || c.scale; }
        }
        phase = "back";
        onDone = () => { api.destroy(); res(); };
      });
    },
    destroy() { for (const h of holders) if (h.userData.info) h.userData.info.destroy(); },

    /* arches: what was tapped? returns the arch index, or -1 */
    pick(origin, dir) {
      if (!isArches || focused >= 0 || phase !== "open") return -1;   // one arch chosen: the others are hidden, "All arches" brings them back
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

    /* ---------- gestures (only on the shown model, not while it is moving in or out) ---------- */
    rotate(dx, dy) {                                             // 1 finger: turn only (no tilt: the model stays upright)
      const h = shown(); if (!h || phase !== "open") return; touch();
      h.userData.g.yaw += dx * 0.01;
    },
    twist(da) { const h = shown(); if (h && phase === "open") { touch(); h.userData.g.yaw -= da; } },
    /* pinch: from ZOOM_MIN up to real size; near real size it snaps to exactly 1 : 1 (and lets go beyond SNAP_OUT) */
    pinch(ratio) {
      const h = shown(); if (!h || phase !== "open") return; touch();
      const u = h.userData, g = u.g, zmax = realZoom(u);
      g.zoomRaw = clamp(g.zoomRaw * ratio, ZOOM_MIN, zmax);
      const r = g.zoomRaw / zmax;                                  // 1 = real size
      if (!g.snapped && r > 1 - SNAP_IN) { g.snapped = true; onSnap && onSnap(); }
      else if (g.snapped && r < 1 - SNAP_OUT) g.snapped = false;
      g.zoom = g.snapped ? zmax : g.zoomRaw;
    },
    pan(dx, dy, camera, viewportH) {
      const h = shown(); if (!h || phase !== "open") return; touch();
      const wp = h.getWorldPosition(new THREE.Vector3());
      const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const perPx = 2 * wp.distanceTo(camPos) / camera.projectionMatrix.elements[5] / viewportH;
      const q = camera.getWorldQuaternion(new THREE.Quaternion());
      const move = new THREE.Vector3(1, 0, 0).applyQuaternion(q).multiplyScalar(dx * perPx)
        .add(new THREE.Vector3(0, 1, 0).applyQuaternion(q).multiplyScalar(-dy * perPx));
      move.applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()).invert());
      move.divideScalar(root.scale.x);
      h.userData.g.pan.add(move);
    },
    resetView() {
      const h = shown(); if (!h) return;
      Object.assign(h.userData.g, { yaw: 0, tilt: 0, zoom: 1, zoomRaw: 1, snapped: false }); h.userData.g.pan.set(0, 0, 0);
    },
    /* ---------- PLACEMENT (Move in room AR, Recenter in gyro) ---------- */
    get canMove() { return phase === "open"; },
    /* put the view at a floor point: the model stands there, facing the camera. The root keeps
       floating at the facade's height above it (the 3-arch frame is a menu that floats). */
    placeAt(point, camera, floor = point.y) {
      const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      const y = Math.max(camPos.y + EXPLORE.height, floor + 0.3);
      root.rotation.set(0, Math.atan2(camPos.x - point.x, camPos.z - point.z), 0);
      // the shown model sits a little forward inside the view: shift the root so the MODEL lands on the tapped point
      const sh = shown(), off = sh ? new THREE.Vector3(sh.userData.target.pos.x, 0, sh.userData.target.pos.z) : new THREE.Vector3();
      off.multiplyScalar(root.scale.x).applyQuaternion(root.quaternion);
      root.position.set(point.x - off.x, y, point.z - off.z);
      root.updateMatrixWorld(true);
      groundY = floor;
      for (const h of holders) {
        const u = h.userData; u.g.pan.set(0, 0, 0);
        // jump straight there (no slide through the room)
        const S = u.target.scale * u.g.zoom;
        h.position.copy(u.target.pos);
        if (h === shown()) h.position.y = standY(u, S, floor);
      }
      touch();
    },
    /* the floor of the world changed (room AR ↔ camera mode): use the world's floor again */
    clearSpot() { groundY = null; },
    /* for tests: the spot's floor height */
    get groundY() { return ground(); },
    /* SNAP mode: no labels, no arch name tags (they are not part of the photo) */
    setSnapMode(on) { snapMode = on; },
    /* ---------- ANIMATE ---------- */
    get canAnimate() { return phase === "open" && !!shown(); },
    get animState() { const h = shown(); return h && h.userData.anim ? h.userData.anim.state : "assembled"; },
    get animated() { return holders.some((h) => h.userData.anim && h.userData.anim.apart); },
    toggleAnimate() { const h = shown(); if (!h || phase !== "open") return null; return animOf(h).toggle(); },
    /* quick assemble of everything (before Back / All arches) */
    assembleNow() { return Promise.all(holders.map((h) => (h.userData.anim ? h.userData.anim.assemble(true) : null))); },
    /* ---------- FREE SCALE ---------- */
    /* ratio = model size ÷ real size (1 = real size); real = snapped to 1 : 1; grounded = standing on the floor */
    scaleInfo() {
      const h = shown(); if (!h) return null;
      const u = h.userData;
      return { ratio: root.scale.x * u.target.scale * u.g.zoom, real: u.g.snapped, grounded: u.grounded };
    },
    /* for tests */
    animInfo() { const h = shown(); return h && h.userData.anim ? { state: h.userData.anim.state, poster: h.userData.anim.posterOn, maxOffset: h.userData.anim.maxOffset(), pieces: h.userData.anim.pieceInfo() } : null; },
    modelHeightWorld() { const h = shown(); if (!h) return null; const b = new THREE.Box3().setFromObject(h.userData.model); return b.max.y - b.min.y; },
    modelTilt() { const h = shown(); if (!h) return null; const q = h.userData.model.getWorldQuaternion(new THREE.Quaternion()); return new THREE.Vector3(0, 1, 0).applyQuaternion(q).angleTo(new THREE.Vector3(0, 1, 0)); },
    /* for tests: the facade slot of the shown model right now (where Back must end), and the spot's centre */
    homeWorld() { const h = shown() || holders[0], u = h.userData; return u.slot ? u.slot.toWorld(u.centre.toArray()).toArray() : null; },
    rootYaw() { return yawOf(root); },
    modelBottomWorld() { const h = shown(); if (!h) return null; return new THREE.Box3().setFromObject(h.userData.model).min.y; },
    /* for tests: current gesture values of the shown model, and where each model is (world) */
    gestureState() { const h = shown(); return h ? { ...h.userData.g, pan: h.userData.g.pan.toArray() } : null; },
    holderWorld() { return holders.map((h) => { const p = h.getWorldPosition(new THREE.Vector3()); const s = new THREE.Vector3(); h.getWorldScale(s); return { pos: p.toArray(), scale: s.x, visible: h.visible }; }); },
  };
  return api;
}
