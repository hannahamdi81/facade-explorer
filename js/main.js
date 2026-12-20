/* =========================================================
   MAIN: the order of the experience and the buttons.
   A. camera → scan card → card comes alive → "Explore the Facade"
   B. explore: room AR (Android) or gyro AR (iPhone / fallback)
   C. tap a dot → element view (3D model + infographic + gestures) → Back
   ========================================================= */
import * as THREE from "three";
import { startIntro } from "./intro.js";
import { createExploreScene, prebuildFacade } from "./explore-scene.js";
import { startRoom, PLAY_STORE_AR } from "./world-room.js";
import { startGyro, requestMotionPermission } from "./world-gyro.js";
import { openElementView, LIFT, keepUpright } from "./element-view.js";
import { attachGestures } from "./gestures.js";
import { canUseRoomAR, isAndroid, isIOS } from "./device.js";
import { sound } from "./sound.js";
import { createSnap } from "./snap.js";
import { createOffscreen } from "./offscreen-capture.js";

const $ = (id) => document.getElementById(id);
const show = (id, yes = true) => ($(id).hidden = !yes);
const params = new URLSearchParams(location.search);
const EDIT = params.has("edit"), DEBUG = params.has("debug");
// tests: pretend to be room AR on a desktop browser. ?fakeroom = no camera-access · =cam = camera-access (offscreen capture
// path, the camera video as the "camera image") · =fail = camera-access, but every capture throws
const FAKE_ROOM = DEBUG && params.has("fakeroom") ? (params.get("fakeroom") || "none") : null;

/* progress: which elements the visitor has explored */
const explored = new Set();
function updateProgress() {
  $("progress-text").textContent = `${explored.size} / ${ELEMENTS.length} explored`;
  $("progress-fill").style.width = (explored.size / ELEMENTS.length) * 100 + "%";
}
function markExplored(id) {
  const isNew = !explored.has(id);
  explored.add(id); updateProgress();
  if (world) world.scene3d.refreshDots();
  if (isNew && explored.size === ELEMENTS.length) { toast("You explored the whole facade!", 4000); sound.play("done"); }
}

let intro = null, world = null, buttonTimer = null;
let elementView = null, currentEl = null, busy = false;
let roomSupported = false;
canUseRoomAR().then((ok) => (roomSupported = ok));   // decided early, so the Explore tap can start AR at once

function toast(msg, ms = 2600) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => (t.hidden = true), ms);
}
/* tiny on-screen log, only with ?debug (helps test on a real phone) */
const logLines = [];
function log(msg) {
  if (!DEBUG) return;
  logLines.push(`${new Date().toLocaleTimeString()}  ${msg}`); while (logLines.length > 10) logLines.shift();
  $("debug-log").textContent = logLines.join("\n"); show("debug-log");
}

/* scale chip: "1 : 25" … "Real size" */
function scaleText(info) {
  if (info.real) return "Real size";
  const n = 1 / info.ratio;
  const r = n < 3 ? Math.round(n * 10) / 10 : n < 20 ? Math.round(n) : n < 100 ? Math.round(n / 5) * 5 : Math.round(n / 10) * 10;
  return `1 : ${r}`;
}
let chipText = "";
function updateScaleChip() {
  const info = elementView && elementView.phase === "open" && !$("element-ui").hidden ? elementView.scaleInfo() : null;
  const txt = info ? scaleText(info) : "";
  if (txt === chipText) return;
  chipText = txt;
  $("scale-chip").textContent = txt; show("scale-chip", !!txt);
  $("scale-chip").classList.toggle("real", !!(info && info.real));
}

/* called every frame by room / gyro mode */
const onFrame = (t) => {
  if (world) keepUpright(world.scene3d.group);           // the facade only ever turns round the vertical
  if (!elementView) return;
  elementView.update(t);
  updateScaleChip();
  if (world && elementView.phase !== "idle") world.scene3d.setFade(elementView.facadeFade);   // the facade fades with the lift (0 while open, 1 once back)
};
/* after each frame is drawn: place the 2D labels, keeping clear of the title, hint and buttons */
let lastLabelT = 0;
const LABEL_AVOID = () => [$("scale-chip"), $("btn-el-move"), $("btn-el-recenter"), $("btn-mute"), $("btn-snap"), document.querySelector(".chip-title"), document.querySelector("#explore-ui .progress"), $("element-title"), $("element-hint"), document.querySelector("#element-ui .bottom-bar")];
const onAfterFrame = (t) => {
  const dt = Math.min(0.1, Math.max(0, t - (lastLabelT || t))); lastLabelT = t;
  if (elementView && world) elementView.updateLabels(world.camera, dt, LABEL_AVOID());
  snap.afterFrame();                                  // SNAP: photos / video frames are made right after drawing
  if (DEBUG && window.FE_AFTER) { const f = window.FE_AFTER; window.FE_AFTER = null; f(world); }   // tests: run code right after a frame
};

/* ===================== A. CARD INTRO ===================== */
async function runIntro() {
  ["camera-help", "explore-ui", "element-ui", "gesture-layer", "floor-hint", "arcore-card", "move-hint", "move-bar", "toast", "edit-readout", "btn-mute", "btn-snap", "snap-ui", "snap-preview"]
    .forEach((id) => show(id, false));
  if (snap.isOpen) snap.close();
  document.body.classList.remove("snapping");
  if (elementView) elementView.destroy();
  elementView = null; currentEl = null; busy = false;
  $("loading-text").textContent = "Starting camera…";
  show("loading"); show("scan-hint", false); show("lost-hint", false); show("btn-explore", false);
  document.body.classList.remove("exploring");
  let everFound = false;
  try {
    intro = await startIntro({
      container: $("ar-container"),
      onReady: () => { show("loading", false); show("scan-hint"); },
      onFound: () => {
        show("scan-hint", false); show("lost-hint", false);
        if (!everFound) {
          everFound = true;
          buttonTimer = setTimeout(() => {
            show("btn-explore");
            // the "comes alive" animation is done: build the 3D facade now, in small steps during quiet moments,
            // so the card animation and tracking never stutter
            prebuildFacade().catch((e) => console.warn("Facade build failed", e));
            sound.preloadAll();                          // decode the (tiny) sounds now, so the first tap plays at once
          }, INTRO.buttonDelay * 1000);
        }
      },
      onLost: () => { if (everFound) show("lost-hint"); },
    });
  } catch (err) {
    console.warn("Camera could not start", err);
    show("loading", false); show("camera-help");
    $("ar-container").innerHTML = "";
  }
}

/* ===================== B. EXPLORE ===================== */
function onTapDot(origin, dir) {
  if (!world || elementView || busy || EDIT) return;          // in ?edit mode taps only show positions
  if (pinch.active || performance.now() < pinch.until) { log("tap ignored (pinch)"); return; }   // a pinch never opens a dot
  const el = world.scene3d.pick(origin, dir);
  log(el ? `dot tapped: ${el.name}` : "tap: no dot");
  if (el) { sound.play("dot"); openElement(el); }
}
function onEditTap(origin, dir) {
  if (!EDIT || !world || elementView) return;
  const p = world.scene3d.pickPoint(origin, dir);
  if (p) { $("edit-readout").textContent = `anchor: [${p.join(", ")}]`; show("edit-readout"); }
}

/* Move finished (floor tapped or Place here): element = it was the element view's Move */
const onMoveDone = (element) => (element || elMoving ? endElementMove() : showExploreBar());
function showExploreBar() {
  show("explore-ui"); show("explore-bar"); show("move-bar", false); show("move-hint", false);
  show("btn-move", world.mode === "room"); show("btn-recenter", world.mode === "gyro");
  $("btn-move").classList.remove("active");
}

function enterExploreUI(mode) {
  document.body.classList.add("exploring");
  show("loading", false);
  showExploreBar();
  updateProgress();
  show("btn-mute"); show("btn-snap");
  if (mode === "gyro" && isIOS) toast("Tip: hold your phone steady and turn around slowly", 3500);
}

async function startGyroMode(motionPromise, showArcoreCard = false) {
  const motionAllowed = await motionPromise;
  const scene3d = await createExploreScene(explored);
  const ctrl = await startGyro({ container: $("ar-container"), scene3d, motionAllowed, onTap: onTapDot, onEditTap, onFrame, onAfterFrame });
  world = { ...ctrl, scene3d };
  enterExploreUI("gyro");
  if (showArcoreCard && isAndroid) show("arcore-card");
}

/* room AR ended by itself (phone's Back button, or the share sheet). While Snap is open, keep the
   photo and offer "Back to AR" instead of restarting the intro. */
function onRoomEnded() {
  world = null;
  if (snap.keepAlive) { log("AR session ended (snap open)"); snap.sessionLost(); }
  else runIntro();
}
async function startRoomMode() {
  // Note: AR must be requested immediately inside the tap, before any waiting.
  show("floor-hint");
  const ctrl = await roomStarter({
    container: $("ar-container"), overlayRoot: $("ui"),
    scenePromise: createExploreScene(explored),
    onFloorFound: () => show("floor-hint", false),
    onMoveDone,
    onMoveFail: () => toast("Point at the floor until you see the yellow ring"),
    onTap: (o, d) => { onTapDot(o, d); onEditTap(o, d); },
    onEnded: onRoomEnded,
    onFrame, onAfterFrame, log,
  });
  world = ctrl;
  enterExploreUI("room");
}

$("btn-explore").addEventListener("click", async () => {
  sound.play("intro");                                 // phones allow sound after a tap
  sound.preloadAll();
  const motionPromise = requestMotionPermission();     // iPhone asks permission here
  clearTimeout(buttonTimer);
  show("btn-explore", false); show("lost-hint", false);
  $("loading-text").textContent = "Getting ready…"; show("loading");
  if (intro) { intro.stop(); intro = null; }

  if (roomSupported) {
    try { await startRoomMode(); return; }
    catch (err) { console.warn("Room AR not available, using gyro mode", err); show("floor-hint", false); $("ar-container").innerHTML = ""; }
    await startGyroMode(motionPromise, true);
  } else {
    await startGyroMode(motionPromise, false);
  }
});

/* ----- explore buttons ----- */
$("btn-move").addEventListener("click", () => {
  if (!world || world.mode !== "room") return;
  world.setMoveMode(true);
  show("explore-bar", false); show("move-bar"); show("move-hint");
  if (!world.floorFound()) toast("Move your phone slowly to find the floor first");
});
$("btn-place").addEventListener("click", () => {          // backup: place at the yellow ring
  if (world && world.placeAtRing && !world.placeAtRing()) toast("Point at the floor until you see the yellow ring");
});
$("btn-move-cancel").addEventListener("click", () => {     // Cancel: nothing moves
  if (world) world.setMoveMode(false);
  if (elMoving) endElementMove(); else showExploreBar();
});
$("btn-recenter").addEventListener("click", () => world && world.recenter && world.recenter());
$("btn-restart").addEventListener("click", () => {
  if (world) { const w = world; world = null; w.stop(); }
  runIntro();
});

/* ----- FACADE PINCH ZOOM (Explore): two fingers anywhere on the screen ----- */
const pinch = { pts: new Map(), active: false, until: 0, d0: 0, z0: 1 };
const pinchOn = () => world && !elementView && !snap.isOpen && !EDIT;
const pdist = () => { const [a, b] = [...pinch.pts.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
window.addEventListener("pointerdown", (e) => {
  if (e.target.closest && e.target.closest("button, .panel")) return;
  pinch.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch.pts.size === 2 && pinchOn()) { pinch.active = true; pinch.d0 = pdist(); pinch.z0 = world.scene3d.zoom; }
});
window.addEventListener("pointermove", (e) => {
  if (!pinch.pts.has(e.pointerId)) return;
  pinch.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch.active && pinch.pts.size === 2 && pinchOn() && pinch.d0 > 10) world.scene3d.setZoom(pinch.z0 * pdist() / pinch.d0);
});
const pinchEnd = (e) => {
  pinch.pts.delete(e.pointerId);
  if (pinch.active) { pinch.until = performance.now() + 300; if (pinch.pts.size < 2) { pinch.active = pinch.pts.size > 0; if (world) log(`facade zoom ×${world.scene3d.zoom.toFixed(2)}`); } }
  if (!pinch.pts.size) pinch.active = false;
};
window.addEventListener("pointerup", pinchEnd);
window.addEventListener("pointercancel", pinchEnd);

/* ===================== C. ELEMENT VIEW ===================== */
/* MOVE (room AR) / RECENTER (gyro) in the element view: the same ring + floor tap as the facade (world-room.js) */
let elMoving = false;
const MOVE_HINT_FACADE = "Tap the floor where you want the facade, or tap Place here";
function startElementMove() {
  const v = elementView;
  if (!v || !v.canMove || !world || world.mode !== "room" || busy) return;
  elMoving = true;
  world.setMoveMode(true, (p, cam) => { if (elementView === v) v.placeAt(p, cam); });
  // the gesture layer would swallow the floor tap (beforexrselect), so it goes away while moving
  show("gesture-layer", false); show("element-title", false); show("element-hint", false); show("btn-snap", false); show("btn-el-move", false);
  document.querySelector("#element-ui .bottom-bar").hidden = true;
  $("move-hint").textContent = "Tap the floor where you want the model, or tap Place here";
  show("move-bar"); show("move-hint");
  if (world.floorFound && !world.floorFound()) toast("Move your phone slowly to find the floor first");
  log("element move: tap the floor");
}
function endElementMove() {
  if (!elMoving) return;
  elMoving = false;
  show("move-bar", false); show("move-hint", false);
  $("move-hint").textContent = MOVE_HINT_FACADE;
  if (!elementView) return;
  document.querySelector("#element-ui .bottom-bar").hidden = false;
  show("element-title"); show("gesture-layer"); show("btn-el-move", world && world.mode === "room");
  if (!snap.isOpen) show("btn-snap");
}
$("btn-el-move").addEventListener("click", startElementMove);
$("btn-el-recenter").addEventListener("click", () => {     // gyro: facade (hidden) + model back in front of you
  const v = elementView;
  if (!v || !v.canMove || !world || !world.recenter) return;
  world.recenter();
  const g = world.scene3d.group, fy = world.floorY ? world.floorY() : 0;
  v.placeAt(new THREE.Vector3(g.position.x, fy, g.position.z), world.camera, fy);
});
function updateElementUI() {
  const v = elementView;
  const focusedName = v && v.isArches ? v.focusedName : null;
  $("element-title").textContent = focusedName ? `${currentEl.name} · ${focusedName}` : currentEl.name;
  show("btn-all-arches", !!focusedName);
  show("btn-animate", !v || !v.isArches || !!focusedName);     // arch frame: only once an arch is chosen
  updateAnimateButton();
  show("btn-reset-view", !v || !v.isArches || !!focusedName);
  show("btn-el-move", world && world.mode === "room"); show("btn-el-recenter", world && world.mode !== "room");
  $("element-hint").textContent = v && v.isArches && !focusedName ? "Tap an arch to explore it" : "Drag to turn · Pinch to zoom";
  show("element-hint");
  clearTimeout(updateElementUI.t);                       // the hint disappears after a few seconds
  updateElementUI.t = setTimeout(() => show("element-hint", false), 4500);
}

async function openElement(el) {
  busy = true; currentEl = el;
  if (world.mode === "room") world.setMoveMode(false);
  world.setElementMode(true);
  elMoving = false; $("move-hint").textContent = MOVE_HINT_FACADE;
  show("explore-bar", false); show("move-bar", false); show("move-hint", false); show("edit-readout", false);
  show("element-ui"); show("gesture-layer");
  $("element-title").textContent = el.name;
  $("element-title").style.setProperty("--el", el.color);
  try {
    const hero = world.scene3d.heroSlots(el.id);
    const v = await openElementView({
      el, anchor: world.scene3d.group, facadeWidth: EXPLORE.facadeWidth, labelLayer: $("labels-layer"), hero,
      floorY: () => (world && world.floorY ? world.floorY() : null),
      onPop: () => sound.play("pop"), onClick: () => sound.play("click"), onLand: () => sound.land(),
      onSnap: () => { sound.play("real"); if (navigator.vibrate) navigator.vibrate(20); },     // real size reached (Android vibrates; iPhones can't)
    });
    // LIFT-OUT: in the same frame, the facade's light piece is hidden and the full model appears in its place,
    // then the model glides forward and grows while the rest of the facade fades out
    world.scene.add(v.root);
    world.scene3d.setHeroVisible(el.id, false);
    const t = world.time();
    v.begin(t);
    sound.play("lift");
    world.scene3d.fadeOut(t, LIFT);
    elementView = v;
    updateElementUI();
    log(`element view: ${el.name}`);
  } catch (err) {
    console.error("Could not open element view", err && err.stack ? err.stack : err);
    toast("Sorry, this model could not load");
    await closeElement(false);
  }
  busy = false;
}

async function closeElement(markDone = true) {
  if (busy && elementView) return;
  if (elMoving) { if (world) world.setMoveMode(false); endElementMove(); }
  busy = true;
  const v = elementView, el = currentEl;                   // keep them: nothing may change them while we wait
  show("element-ui", false); show("gesture-layer", false); show("scale-chip", false); chipText = "";
  if (v && v.animated) await v.assembleNow();            // animated: fly back together first (quick), then put back
  if (v) {
    // PUT-BACK: the model shrinks back into its place while the facade fades in; then the light piece returns
    const t = world.time();
    world.scene3d.fadeIn(t, LIFT);
    await v.close(t);
    world.scene3d.setFade(1);
    if (el) world.scene3d.setHeroVisible(el.id, true);
    world.scene.remove(v.root);
  } else world.scene3d.fadeIn(world.time());
  elementView = null;
  world.setElementMode(false);
  if (markDone && el) markExplored(el.id);
  if (currentEl === el) currentEl = null;
  showExploreBar();
  busy = false;
}

$("btn-back").addEventListener("click", () => closeElement(true));
$("btn-all-arches").addEventListener("click", async () => {
  if (!elementView) return;
  const v = elementView;
  if (v.animated) { await v.assembleNow(); if (v !== elementView) return; }
  v.unfocus(); updateElementUI();
});
/* ANIMATE / ASSEMBLE */
function updateAnimateButton() {
  const apart = !!elementView && ["exploding", "exploded"].includes(elementView.animState);
  $("btn-animate").textContent = apart ? "Assemble" : "Animate";
  $("btn-animate").classList.toggle("active", apart);
}
$("btn-animate").addEventListener("click", () => {
  if (!elementView || !elementView.canAnimate) return;
  elementView.toggleAnimate(); updateAnimateButton();
  show("element-hint", false);
});
/* sound on / off */
sound.onChange((m) => { $("btn-mute").classList.toggle("muted", m); $("btn-mute").setAttribute("aria-label", m ? "Sound on" : "Sound off"); });
$("btn-mute").addEventListener("click", () => sound.toggle());
$("btn-reset-view").addEventListener("click", () => elementView && elementView.resetView());

/* gestures on the model (element view only) */
const ndc = new THREE.Vector2(), ray = new THREE.Raycaster();
attachGestures($("gesture-layer"), {
  onRotate: (dx, dy) => elementView && elementView.rotate(dx, dy),
  onPinch: (r) => elementView && elementView.pinch(r),
  onTwist: (a) => elementView && elementView.twist(a),
  onPan: (dx, dy) => elementView && world && elementView.pan(dx, dy, world.camera, window.innerHeight),
  onTap: (x, y) => {
    if (!elementView || !elementView.isArches || !world) return;
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, world.camera);
    const i = elementView.pick(ray.ray.origin, ray.ray.direction);
    if (i >= 0) { sound.play("dot"); elementView.focus(i); updateElementUI(); log(`arch chosen: ${i}`); }
  },
});

/* ===================== D2. SNAP ===================== */
/* Pose of an object relative to the phone, turning only around the vertical axis
   (used to keep the facade / model in the same place when switching between room AR and camera mode). */
const _e = new THREE.Euler(0, 0, 0, "YXZ");
function camYaw(cam) { _e.setFromQuaternion(cam.getWorldQuaternion(new THREE.Quaternion())); return _e.y; }
function relPose(cam, obj) {
  const cp = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld), yaw = camYaw(cam);
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -yaw);
  return { p: obj.position.clone().sub(cp).applyQuaternion(qy), q: qy.multiply(obj.quaternion.clone()) };
}
function applyPose(cam, obj, rel) {
  cam.updateMatrixWorld();
  const cp = new THREE.Vector3().setFromMatrixPosition(cam.matrixWorld);
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), camYaw(cam));
  obj.position.copy(rel.p).applyQuaternion(qy).add(cp);
  obj.quaternion.copy(qy).multiply(rel.q);
  obj.updateMatrixWorld(true);
}
let savedPoses = null;
function savePoses() {
  if (!world) return savedPoses;
  world.camera.updateMatrixWorld();
  savedPoses = { facade: relPose(world.camera, world.scene3d.group), view: elementView ? relPose(world.camera, elementView.root) : null, t: world.time() };
  return savedPoses;
}
const placeFrom = (poses) => (cam) => {
  applyPose(cam, scene3dRef.group, poses.facade);
  if (poses.view && elementView) { applyPose(cam, elementView.root, poses.view); elementView.clearSpot(); }   // new world, new floor
};
let scene3dRef = null;           // the explore scene survives switching worlds
/* put the element view (if open) into the new world's scene */
function adoptWorld() {
  if (elementView) { world.scene.add(elementView.root); world.setElementMode(true); }
  else showExploreBar();
  if (!snap.isOpen) show("btn-snap");
}
/* (b) room AR has no camera picture: switch to camera mode (like iPhone) for the photo */
async function switchRoomToCamera() {
  if (!world || world.mode !== "room") return;
  const w = world, poses = savePoses();
  scene3dRef = w.scene3d;
  world = null; w.stop(); $("ar-container").innerHTML = "";
  log("snap: switch to camera mode");
  const ctrl = await startGyro({ container: $("ar-container"), scene3d: scene3dRef, motionAllowed: true,
    onTap: onTapDot, onEditTap, onFrame, onAfterFrame, place: placeFrom(poses), t0: poses.t });
  world = { ...ctrl, scene3d: scene3dRef, switchedFromRoom: true };
  adoptWorld();
}
/* back to room AR, with everything in the same place relative to the phone. Must run inside a tap. */
async function backToRoom() {
  const from = world, poses = from ? savePoses() : savedPoses;
  if (!poses) { runIntro(); return; }
  if (from) scene3dRef = from.scene3d;
  log("snap: back to room AR");
  let p;
  try {
    p = roomStarter({                                    // requested first, still inside the tap
      container: $("ar-container"), overlayRoot: $("ui"),
      scenePromise: Promise.resolve(scene3dRef),
      onFloorFound: () => show("floor-hint", false),
      onMoveDone,
      onMoveFail: () => toast("Point at the floor until you see the yellow ring"),
      onTap: (o, d) => { onTapDot(o, d); onEditTap(o, d); },
      onEnded: onRoomEnded, onFrame, onAfterFrame, log,
      place: placeFrom(poses), t0: poses.t,
    });
  } catch (err) { p = Promise.reject(err); }
  if (from) { world = null; from.stop(); }
  $("ar-container").innerHTML = "";
  try {
    world = await p;
    adoptWorld();
  } catch (err) {                                       // room AR would not open again: stay in camera mode
    console.warn("Room AR did not reopen", err);
    $("ar-container").innerHTML = "";
    const ctrl = await startGyro({ container: $("ar-container"), scene3d: scene3dRef, motionAllowed: true,
      onTap: onTapDot, onEditTap, onFrame, onAfterFrame, place: placeFrom(poses), t0: poses.t });
    world = { ...ctrl, scene3d: scene3dRef, switchedFromRoom: true };
    adoptWorld();
    toast("Room AR could not reopen: staying in camera mode");
  }
}
const snap = createSnap({
  getWorld: () => world,
  getContext: () => {
    if (elementView && currentEl) {
      const f = elementView.isArches ? elementView.focusedName : null;
      return { title: f || currentEl.name, color: currentEl.color, view: elementView };
    }
    return { title: "The Facade", color: "#FF6F3C", view: null };
  },
  onOpen: () => { if (world) { scene3dRef = world.scene3d; if (world.mode === "room") savePoses(); world.scene3d.setDotsVisible(false); } if (elementView) elementView.setSnapMode(true); show("btn-snap", false); },
  onClose: () => {
    const s3 = world ? world.scene3d : scene3dRef;
    if (s3) s3.setDotsVisible(true);
    if (elementView) elementView.setSnapMode(false);
    if (world) show("btn-snap");
  },
  onAnimate: () => updateAnimateButton(),
  switchToCamera: switchRoomToCamera,
  backToRoom,
  beforeShare: () => { if (world && world.mode === "room") { scene3dRef = world.scene3d; savePoses(); } },
  log,
});
$("btn-snap").addEventListener("click", () => {
  if (!world || busy) return;
  if (world.mode === "room" && world.cameraAccess) log(`camera-access: ${world.cameraAccess() === true ? "yes" : "no"}`);
  snap.open();
});

/* ?debug&fakeroom: a pretend room AR (camera mode underneath, no camera-access) to test the Snap fallbacks */
async function fakeRoom(opts) {
  const s3 = await opts.scenePromise;
  const ctrl = await startGyro({ container: opts.container, scene3d: s3, motionAllowed: true, onTap: opts.onTap,
    onFrame: opts.onFrame, onAfterFrame: opts.onAfterFrame, place: opts.place, t0: opts.t0 || 0 });
  let ended = opts.onEnded;
  opts.onFloorFound && opts.onFloorFound();
  const cam = FAKE_ROOM === "cam" || FAKE_ROOM === "fail";
  let moving = false, moveHandler = null;
  const fakePlace = (p) => {
    const h = moveHandler; moving = false; moveHandler = null;
    if (h) h(p, ctrl.camera); else s3.placeInFront(ctrl.camera, ctrl.time(), 0, p);
    log(`placed (fake${h ? ", element" : ""})`); opts.onMoveDone && opts.onMoveDone(!!h);
  };
  const off = createOffscreen(ctrl.renderer);
  const vid = opts.container.querySelector("video");
  const vt = vid ? new THREE.VideoTexture(vid) : null;
  opts.log && opts.log(`camera-access: ${cam ? "yes" : "no"} (fake)`);
  return { ...ctrl, mode: "room", scene3d: s3, fake: true,
    cameraAccess: () => cam, hasCameraPicture: () => cam,
    capture(g, W, H) {
      if (!cam) throw new Error("no camera-access");
      if (FAKE_ROOM === "fail") throw new Error("forced test error");
      return off.capture(g, W, H, { scene: ctrl.scene, camera: ctrl.camera, bgTexture: vt });
    },
    // pretend Move: the "ring" is 2 m in front of the phone on the (virtual) floor; simulateFloorTap = a tap on the floor
    setMoveMode(on, handler = null) { moving = on; moveHandler = on ? handler : null; },
    get moving() { return moving; },
    placeAtRing() {
      if (!moving) return false;
      const c = ctrl.camera; c.updateMatrixWorld();
      const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(c.getWorldQuaternion(new THREE.Quaternion())); fwd.y = 0; fwd.normalize();
      fakePlace(new THREE.Vector3().setFromMatrixPosition(c.matrixWorld).addScaledVector(fwd, 2).setY(0)); return true;
    },
    simulateFloorTap(p) { if (!moving) return false; fakePlace(new THREE.Vector3(...p)); return true; },
    floorFound: () => true,
    stop() { ended = null; ctrl.stop(); },
    simulateEnd() { const cb = ended; ended = null; ctrl.stop(); cb && cb(); } };
}
const roomStarter = FAKE_ROOM ? fakeRoom : startRoom;

/* "Install Google Play Services for AR" card */
$("btn-playstore").addEventListener("click", () => window.open(PLAY_STORE_AR, "_blank"));
$("btn-arcore-close").addEventListener("click", () => show("arcore-card", false));
$("btn-arcore-retry").addEventListener("click", async () => {
  show("arcore-card", false);
  if (world) { const w = world; world = null; w.stop(); }
  $("loading-text").textContent = "Getting ready…"; show("loading");
  try { await startRoomMode(); }
  catch (err) { show("floor-hint", false); $("ar-container").innerHTML = ""; await startGyroMode(Promise.resolve(true), true); }
});

/* ----- intro buttons ----- */
$("btn-retry").addEventListener("click", () => { if (intro) intro.stop(); runIntro(); });

/* testing helpers (only with ?debug in the address) */
if (DEBUG) window.FE = { get world() { return world; }, get view() { return elementView; }, explored, openElement, sound, snap, createOffscreen, THREE,
  focusArch(i) { if (elementView) { elementView.focus(i); updateElementUI(); } } };

/* testing shortcut: ?skip jumps straight to explore (gyro mode) */
if (params.has("skip") && FAKE_ROOM) { $("ar-container").innerHTML = ""; startRoomMode(); }
else if (params.has("skip")) { $("ar-container").innerHTML = ""; $("loading-text").textContent = "Getting ready…"; startGyroMode(Promise.resolve(true)); }
else runIntro();   // the camera opens straight away
