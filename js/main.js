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
import { openElementView, LIFT } from "./element-view.js";
import { attachGestures } from "./gestures.js";
import { canUseRoomAR, isAndroid, isIOS } from "./device.js";
import { sound } from "./sound.js";

const $ = (id) => document.getElementById(id);
const show = (id, yes = true) => ($(id).hidden = !yes);
const params = new URLSearchParams(location.search);
const EDIT = params.has("edit"), DEBUG = params.has("debug");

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
  if (isNew && explored.size === ELEMENTS.length) toast("You explored the whole facade!", 4000);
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
  logLines.push(`${new Date().toLocaleTimeString()}  ${msg}`); while (logLines.length > 7) logLines.shift();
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
  if (!elementView) return;
  elementView.update(t);
  updateScaleChip();
  if (world && elementView.phase !== "idle") world.scene3d.setFade(elementView.facadeFade);   // the facade fades with the lift (0 while open, 1 once back)
};
/* after each frame is drawn: place the 2D labels, keeping clear of the title, hint and buttons */
let lastLabelT = 0;
const LABEL_AVOID = () => [$("scale-chip"), $("btn-mute"), document.querySelector(".chip-title"), document.querySelector("#explore-ui .progress"), $("element-title"), $("element-hint"), document.querySelector("#element-ui .bottom-bar")];
const onAfterFrame = (t) => {
  const dt = Math.min(0.1, Math.max(0, t - (lastLabelT || t))); lastLabelT = t;
  if (elementView && world) elementView.updateLabels(world.camera, dt, LABEL_AVOID());
};

/* ===================== A. CARD INTRO ===================== */
async function runIntro() {
  ["camera-help", "explore-ui", "element-ui", "gesture-layer", "floor-hint", "arcore-card", "move-hint", "move-bar", "toast", "edit-readout", "btn-mute"]
    .forEach((id) => show(id, false));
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
  const el = world.scene3d.pick(origin, dir);
  log(el ? `dot tapped: ${el.name}` : "tap: no dot");
  if (el) openElement(el);
}
function onEditTap(origin, dir) {
  if (!EDIT || !world || elementView) return;
  const p = world.scene3d.pickPoint(origin, dir);
  if (p) { $("edit-readout").textContent = `anchor: [${p.join(", ")}]`; show("edit-readout"); }
}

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
  show("btn-mute");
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

async function startRoomMode() {
  // Note: AR must be requested immediately inside the tap, before any waiting.
  show("floor-hint");
  const ctrl = await startRoom({
    container: $("ar-container"), overlayRoot: $("ui"),
    scenePromise: createExploreScene(explored),
    onFloorFound: () => show("floor-hint", false),
    onMoveDone: () => showExploreBar(),
    onMoveFail: () => toast("Point at the floor until you see the yellow ring"),
    onTap: (o, d) => { onTapDot(o, d); onEditTap(o, d); },
    onEnded: () => { world = null; runIntro(); },      // visitor pressed the phone's Back button
    onFrame, onAfterFrame, log,
  });
  world = ctrl;
  enterExploreUI("room");
}

$("btn-explore").addEventListener("click", async () => {
  sound.play("intro");                                 // phones allow sound after a tap
  sound.preload("pop", "click");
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
$("btn-move-cancel").addEventListener("click", () => { if (world) world.setMoveMode(false); showExploreBar(); });
$("btn-recenter").addEventListener("click", () => world && world.recenter && world.recenter());
$("btn-restart").addEventListener("click", () => {
  if (world) { const w = world; world = null; w.stop(); }
  runIntro();
});

/* ===================== C. ELEMENT VIEW ===================== */
function updateElementUI() {
  const v = elementView;
  const focusedName = v && v.isArches ? v.focusedName : null;
  $("element-title").textContent = focusedName ? `${currentEl.name} · ${focusedName}` : currentEl.name;
  show("btn-all-arches", !!focusedName);
  show("btn-animate", !v || !v.isArches || !!focusedName);     // arch frame: only once an arch is chosen
  updateAnimateButton();
  show("btn-reset-view", !v || !v.isArches || !!focusedName);
  $("element-hint").textContent = v && v.isArches && !focusedName ? "Tap an arch to explore it" : "Drag to turn · Pinch to zoom";
  show("element-hint");
  clearTimeout(updateElementUI.t);                       // the hint disappears after a few seconds
  updateElementUI.t = setTimeout(() => show("element-hint", false), 4500);
}

async function openElement(el) {
  busy = true; currentEl = el;
  if (world.mode === "room") world.setMoveMode(false);
  world.setElementMode(true);
  show("explore-bar", false); show("move-bar", false); show("move-hint", false); show("edit-readout", false);
  show("element-ui"); show("gesture-layer");
  $("element-title").textContent = el.name;
  $("element-title").style.setProperty("--el", el.color);
  try {
    const hero = world.scene3d.heroSlots(el.id);
    const v = await openElementView({
      el, anchor: world.scene3d.group, facadeWidth: EXPLORE.facadeWidth, labelLayer: $("labels-layer"), hero,
      floorY: () => (world && world.floorY ? world.floorY() : null),
      onPop: () => sound.play("pop"), onClick: () => sound.play("click"),
      onSnap: () => { if (navigator.vibrate) navigator.vibrate(20); },     // real size reached (Android vibrates; iPhones can't)
    });
    // LIFT-OUT: in the same frame, the facade's light piece is hidden and the full model appears in its place,
    // then the model glides forward and grows while the rest of the facade fades out
    world.scene.add(v.root);
    world.scene3d.setHeroVisible(el.id, false);
    const t = world.time();
    v.begin(t);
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
    if (i >= 0) { elementView.focus(i); updateElementUI(); log(`arch chosen: ${i}`); }
  },
});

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
if (DEBUG) window.FE = { get world() { return world; }, get view() { return elementView; }, explored, openElement, sound,
  focusArch(i) { if (elementView) { elementView.focus(i); updateElementUI(); } } };

/* testing shortcut: ?skip jumps straight to explore (gyro mode) */
if (params.has("skip")) { $("ar-container").innerHTML = ""; $("loading-text").textContent = "Getting ready…"; startGyroMode(Promise.resolve(true)); }
else runIntro();   // the camera opens straight away
