/* =========================================================
   EXPLORE SCENE: the floating 3D facade + 5 dots.
   Shared by both modes (room AR on Android, gyro AR on iPhone).
   The facade is the full facade model built in code (js/models/facade.js),
   shrunk to a table-top size (EXPLORE.facadeWidth wide). It stands upright
   and faces the visitor. Units in the room are metres.
   The 5 tappable elements ("heroes") are separate pieces of the model, so the
   element view can lift them out of the facade (js/element-view.js).
   ========================================================= */
import * as THREE from "three";
import { buildModel } from "./models/index.js";
import { createFacadeDots } from "./facade-dots.js";

const easeOutBack = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

/* start building the facade early (it builds in small steps during quiet moments) */
export function prebuildFacade() { return buildModel("facade"); }

/* ---------- build ---------- */
export async function createExploreScene(explored) {
  const proto = await prebuildFacade();
  const group = new THREE.Group();        // move/turn this to place the whole facade (no scale)
  const inner = new THREE.Group();        // used for the "pop up" animation
  group.add(inner);

  // lights travel with the facade, so its shading stays the same when you walk round it.
  // (The element view has no lights of its own: these light it too, so nothing jumps in brightness.)
  group.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1, 2, 3);
  const sunTarget = new THREE.Object3D(); group.add(sun, sunTarget); sun.target = sunTarget;

  // the facade, shrunk to table-top size, centred on the group
  const model = proto.clone(true);
  const mats = new Map();                                        // own copies of the materials (for fading)
  model.traverse((o) => {
    if (!o.isMesh) return;
    if (!mats.has(o.material)) mats.set(o.material, o.material.clone());
    o.material = mats.get(o.material);
  });
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  const buildingWidth = 2 * (Math.max(...proto.userData.pieces.filter((p) => /^tower/.test(p.name)).map((p) => p.max[0])));
  const S = EXPLORE.facadeWidth / buildingWidth;                 // metres in the room per metre of building
  const fac = new THREE.Group();
  fac.add(model); model.position.copy(centre).negate();
  fac.scale.setScalar(S);
  inner.add(fac);
  const W = size.x * S, H = size.y * S, D = size.z * S;
  const ZOOM_MAX = 4; let zoom = 1;
  const heroes = {};
  model.traverse((o) => { if (o.userData.hero) heroes[o.userData.hero] = o; });
  const toLocal = (p) => new THREE.Vector3(...p).sub(centre).multiplyScalar(S);   // facade metres → inner space

  // the 5 dots, on their 3D anchor points
  const dots = await createFacadeDots({ parent: inner, toLocal, explored, size: EXPLORE.dotSize });

  let born = performance.now() / 1000;
  let fade = 1, fadeFrom = 1, fadeTo = 1, fadeStart = 0, fadeDur = 0.4;   // 1 = visible, 0 = hidden (element view)
  let lastCamera = null;

  function setOpacity(f) {
    for (const m of mats.values()) {
      const t = f < 0.999;
      if (m.transparent !== t) { m.transparent = t; m.needsUpdate = true; }
      m.opacity = f;
    }
  }

  let dotsHidden = false;
  const api = {
    group, width: W, height: H, depth: D, scale: S,

    /* call every frame (camera = for the dots' minimum size on screen) */
    update(time, camera) {
      if (camera) lastCamera = camera;
      const k = easeOutBack(clamp01((time - born) / 0.8));     // pop-up when it appears
      inner.scale.setScalar(Math.max(0.001, k));
      fade = fadeFrom + (fadeTo - fadeFrom) * smooth((time - fadeStart) / fadeDur);   // fading out/in
      fac.visible = fade > 0.01;
      setOpacity(fade);
      dots.update(time, lastCamera, dotsHidden ? 0 : fade);   // SNAP: no dots in photos
    },

    /* restart the pop-up animation (when the facade is (re)placed) */
    popIn(time) { born = time; },

    /* which dot did the visitor tap? (origin + direction of the tap ray) */
    pick(origin, direction) { return dots.pick(origin, direction, EXPLORE.tapSize, EXPLORE.minTapAngle); },

    /* screen positions of the dots, in pixels (used by automated tests) */
    screenPositions(camera, w, h) { return dots.screenPositions(camera, w, h); },

    /* ?edit: which point of the facade was tapped? → anchor [x, y, z] in facade metres */
    pickPoint(origin, direction) {
      const hit = new THREE.Raycaster(origin, direction).intersectObject(model, true)[0];
      if (!hit) return null;
      const p = model.worldToLocal(hit.point.clone());
      return [p.x, p.y, p.z].map((v) => +v.toFixed(2));
    },

    /* SNAP mode: hide the dots (and their names) so they are not in the photo */
    setDotsVisible(on) { dotsHidden = !on; if (!on) dots.hideLabel(); },
    showLabel(el, time) { dots.showLabel(el, time); },
    hideLabel() { dots.hideLabel(); },

    /* fade the whole facade out (element view) or back in */
    fadeOut(time, dur = 0.4) { fadeFrom = fade; fadeTo = 0; fadeStart = time; fadeDur = dur; api.hideLabel(); },
    fadeIn(time, dur = 0.4) { fadeFrom = fade; fadeTo = 1; fadeStart = time; fadeDur = dur; },
    /* set the fade directly (the element view drives it during the lift, on its own clock) */
    setFade(f) { fade = fadeFrom = fadeTo = f; fadeStart = -1e9; },
    get faded() { return fadeTo === 0; },
    get fade() { return fade; },

    /* re-draw dots after progress changes (green = explored) */
    refreshDots() { dots.refresh(); },

    /* ---- heroes: the tappable elements, for the lift-out ---- */
    /* hide / show an element's piece in the facade (it is swapped for the full model while lifted out) */
    setHeroVisible(id, on) { if (heroes[id]) heroes[id].visible = on; },
    /* where the element sits: its slots (one per model; Arches has 3), each with a function that turns
       a point of that model (model metres) into a world position, and the world size of 1 model metre */
    heroSlots(id) {
      inner.updateMatrixWorld(true);
      const info = proto.userData.heroes[id] || [];
      const ws = new THREE.Vector3(); fac.getWorldScale(ws);
      return info.map((sl) => ({
        ...sl,
        scale: ws.x * (sl.scale || 1),
        toWorld: (p) => {
          const v = new THREE.Vector3(...p).multiplyScalar(sl.scale || 1).add(new THREE.Vector3(...sl.at));
          return model.localToWorld(v);
        },
      }));
    },

    /* PINCH ZOOM (Explore): 1 = the start size … 4; grows from its base, so it never sinks into the floor */
    get zoom() { return zoom; },
    setZoom(z) {
      z = Math.min(ZOOM_MAX, Math.max(1, z));
      const base = group.position.y - (H / 2) * zoom;
      zoom = z; group.scale.setScalar(z);
      group.position.y = base + (H / 2) * z;
      group.updateMatrixWorld(true);
    },

    /* put the facade in front of a camera, upright, facing it */
    placeInFront(camera, time, floorY = null, point = null) {
      zoom = 1; group.scale.setScalar(1);                     // Move / Recenter: back to the start size
      const camPos = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
      let target;
      if (point) target = point.clone();
      else {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.getWorldQuaternion(new THREE.Quaternion()));
        fwd.y = 0; if (fwd.lengthSq() < 1e-4) fwd.set(0, 0, -1); fwd.normalize();
        // far enough that the whole facade width fits on screen (phones held upright see a narrow slice)
        const halfFov = Math.atan(1 / camera.projectionMatrix.elements[0]);
        const fitDist = (W * 1.15 / 2) / Math.tan(halfFov) + D / 2;
        target = camPos.clone().addScaledVector(fwd, Math.max(EXPLORE.distance, fitDist));
      }
      target.y = camPos.y + EXPLORE.height;
      if (floorY !== null) target.y = Math.max(target.y, floorY + H / 2 + 0.1);   // never sink into the floor
      group.position.copy(target);
      group.lookAt(camPos.x, target.y, camPos.z);
      api.popIn(time);
    },
  };
  setOpacity(1);
  return api;
}
