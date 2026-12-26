/* =========================================================
   MAIN: the order of the experience and the buttons.
   A. camera → scan card → card comes alive → "Explore the Facade"
   B. explore: room AR (Android) or gyro AR (iPhone / fallback)
   C. tap a dot → element view (3D model + infographic + gestures) → Back
   ========================================================= */
import * as THREE from "three";
import { startIntro, prepareIntro } from "./intro.js";
import { warmScanner } from "./scanner.js";
import { closeCamera, clearStage } from "./camera.js";
import { restartApp } from "./gl-care.js";
import { requestMotionPermission } from "./motion.js";
import { createExploreScene, prebuildFacade } from "./explore-scene.js";
import { startRoom, PLAY_STORE_AR } from "./world-room.js";
import { startGyro } from "./world-gyro.js";
import { openElementView, LIFT } from "./element-view.js";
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
  $("progress-text").textContent = T("progress", { n: explored.size, total: ELEMENTS.length });
  $("progress-fill").style.width = (explored.size / ELEMENTS.length) * 100 + "%";
}
function markExplored(id) {
  const isNew = !explored.has(id);
  explored.add(id); updateProgress();
  if (world) world.scene3d.refreshDots();
  if (isNew && explored.size === ELEMENTS.length) { toast("allExplored"); sound.play("done"); }
}

let intro = null, world = null, buttonTimer = null, tipTimer = null;
let elementView = null, currentEl = null, busy = false;
let roomSupported = false;
canUseRoomAR().then((ok) => (roomSupported = ok));   // decided early, so the Explore tap can start AR at once

/* a short message (key = its name in js/content.js) */
function toast(key, ms = 4000) {
  tips.pause();                                                // never two messages at once
  setText($("toast"), key); show("toast");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => { show("toast", false); tips.next(); }, ms);
}
/* TIPS: one at a time, each once per visit; gone when the visitor does it, or after TIPS.stay seconds */
const tips = {
  seen: new Set(), now: null, since: 0, timer: 0,
  wanted() {                                                   // the tip that fits what is on the screen now
    if (!world || busy || EDIT || snap.isOpen || !$("toast").hidden || !$("arcore-card").hidden) return null;
    const v = elementView, list = !v ? ["tipDot", "tipDrag"] : v.isArches && !v.focusedName ? ["tipArch"] : ["tipAnimate"];
    return list.find((k) => !this.seen.has(k)) || null;
  },
  next(wait = TIPS.gap) {                                      // show the next one after a short pause (or none)
    this.pause();
    this.timer = setTimeout(() => {
      const k = this.wanted(); if (!k) return;
      this.now = k; this.since = performance.now(); this.seen.add(k);
      setText($("tip"), k); show("tip");
      this.timer = setTimeout(() => { this.now = null; this.next(); }, TIPS.stay * 1000);
    }, wait * 1000);
  },
  pause() {                                                    // something else needs the screen; a tip that was only on for a moment may come back later
    clearTimeout(this.timer); show("tip", false);
    if (this.now && performance.now() - this.since < 2000) this.seen.delete(this.now);
    this.now = null;
  },
  done(k) {                                                    // the visitor just did it
    this.seen.add(k);
    if (this.now === k) { this.now = null; this.next(); }
  },
};
/* tiny on-screen log, only with ?debug (helps test on a real phone) */
const logLines = [];
function log(msg) {
  if (!DEBUG) return;
  logLines.push(`${new Date().toLocaleTimeString()}  ${msg}`); while (logLines.length > 10) logLines.shift();
  drawLog();
}
/* ?debug: the numbers for a phone test (send a screenshot of this box) */
const stats = { tap: 0, ready: null, frames: 0, fps: 0, last: performance.now() };
function drawLog() {
  const n = window.FE_COUNT || { contexts: () => "?", workers: "?" }, I = window.FE_INTRO, cam = window.FE_CAMERA;
  $("debug-log").textContent = [
    `tap to scanner ready: ${stats.ready === null ? "-" : (stats.ready / 1000).toFixed(2) + " s"} · card found: ${I && I.found !== null ? I.found + " s" : "-"}`,
    `WebGL alive: ${n.contexts()} · workers alive: ${n.workers} · scanner: ${I ? I.scanner : "-"}`,
    `fps: ${stats.fps} · camera: ${cam.size} (opened ${cam.opened}x) · ${world ? world.mode : "card"}`,
    ...logLines].join("\n");
  show("debug-log");
}
if (DEBUG) setInterval(() => {
  const t = performance.now(), f = window.FE_INTRO && !world ? window.FE_INTRO.fps : Math.round(stats.frames * 1000 / (t - stats.last));
  stats.fps = f; stats.frames = 0; stats.last = t; drawLog();
}, 1000);

/* called every frame by room / gyro mode */
const onFrame = (t) => {
  pinchFacade();
  if (!elementView) return;
  elementView.update(t);
  if (world && elementView.phase !== "idle") world.scene3d.setFade(elementView.facadeFade);   // the facade fades with the lift (0 while open, 1 once back)
};
/* after each frame is drawn (the 3D labels are part of the model: nothing to place here) */
const onAfterFrame = () => {
  stats.frames++;
  snap.afterFrame();                                  // SNAP: photos / video frames are made right after drawing
  if (DEBUG && window.FE_AFTER) { const f = window.FE_AFTER; window.FE_AFTER = null; f(world); }   // tests: run code right after a frame
};

/* ===================== A. CARD INTRO ===================== */
/* The steps are on the screen from the first moment (index.html). While the visitor reads them, boot.js downloads the files
   (% in the button), then the scanner warms up; then the button says "Start AR" and the pop-up is prepared.
   ?autostart skips the tap (tests). */
let motionAsked = null;            // the answer about the motion sensors: asked once per visit
const askMotion = () => (motionAsked = motionAsked || requestMotionPermission());
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function showStart() {
  if (params.has("autostart")) { show("start-panel", false); sound.unlock(); runIntro(); return; }
  const b = $("btn-start");
  show("loading", false); show("start-panel");
  setText(b, "gettingReady"); b.style.setProperty("--p", "100%");
  await pause(60);                                             // let the text appear first: warming up keeps the phone busy for a moment
  await warmScanner().catch((e) => console.warn("Scanner warm-up failed, will try again", e));
  b.disabled = false; setText(b, "startButton"); b.classList.remove("loading");
  if (window.FE_BOOT) window.FE_BOOT.startReady = performance.now();
  await pause(60);
  prepareIntro().catch((e) => console.warn("Pop-up build failed, will try again", e));
}
$("btn-start").addEventListener("click", () => {
  askMotion();                    // FIRST inside the tap: iPhone only asks then. The camera question comes after it.
  sound.unlock();                 // also inside the tap: phones allow sound from now on
  sound.preload("burst", "sparkle", "title");
  stats.tap = performance.now();
  show("start-panel", false);
  runIntro();
});

/* the message just above the Explore button: only one at a time (key = null: none) */
function introMsg(key, seconds = 0) {
  clearTimeout(introMsg.timer);
  const m = $("intro-msg"); m.hidden = !key; m.dataset.key = key || ""; m.classList.toggle("found", key === "cardFound");
  if (!key) return;
  setText(m, key);
  if (seconds) introMsg.timer = setTimeout(() => introMsg(null), seconds * 1000);
}
if (CARD.faint) { $("scan-card").src = CARD.faint; show("scan-card"); }
if (isIOS) setText($("camera-blocked"), "cameraBlockedIphone");

async function runIntro() {
  ["start-panel", "camera-help", "inapp-card", "explore-ui", "element-ui", "gesture-layer", "arcore-card", "toast", "edit-readout", "btn-mute", "btn-snap", "snap-ui", "snap-preview"]
    .forEach((id) => show(id, false));
  if (!stats.tap) stats.tap = performance.now();
  setText($("loading-text"), "startingCamera");
  show("loading"); show("scan-hint", false); introMsg(null); show("btn-explore", false);
  let everFound = false;
  try {
    intro = await startIntro({
      container: $("ar-container"), permission: motionAsked,
      onReady: () => {
        stats.ready = performance.now() - stats.tap; show("loading", false);
        setText($("scan-text"), "scanHint"); show("scan-hint"); show("btn-mute");                    // the burst has sound: offer mute
        clearTimeout(tipTimer); tipTimer = setTimeout(() => setText($("scan-text"), "scanTip"), INTRO.tipAfter * 1000);     // not found yet: "the whole card, not just the QR"
      },
      onFound: () => {
        clearTimeout(tipTimer); show("scan-hint", false);
        if (everFound) introMsg(null);
        else {
          everFound = true;
          introMsg("cardFound", INTRO.foundFor);
          try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* no vibration on this phone */ }
          buttonTimer = setTimeout(() => {
            show("btn-explore");
          }, INTRO.buttonDelay * 1000);
        }
      },
      onLost: () => { if (everFound) introMsg("lostHint"); },
      // the box is open and the scanner is gone (memory free): from now on the visitor may walk away from the card
      onScannerOff: () => {
        introMsg("canMove", INTRO.moveFor);
        // build the 3D facade now, in small steps during quiet moments, so the animation never stutters
        prebuildFacade().catch((e) => console.warn("Facade build failed", e));
        sound.preloadAll();                              // decode the (tiny) sounds now, so the first tap plays at once
      },
    });
  } catch (err) {
    console.warn("Camera could not start", err);
    clearTimeout(tipTimer);
    show("loading", false);
    // inside WhatsApp / Instagram …: their browser often blocks the camera → "Open in Chrome / Safari"
    if (window.FE_BOOT && window.FE_BOOT.inApp && window.showInAppCard) window.showInAppCard(() => runIntro());
    else show("camera-help");
  }
}

/* ===================== B. EXPLORE ===================== */
function onTapDot(origin, dir) {
  if (!world || elementView || busy || EDIT) return;          // in ?edit mode taps only show positions
  if (notATap()) { log("tap ignored (drag / pinch)"); return; }
  const el = world.scene3d.pick(origin, dir);
  log(el ? `dot tapped: ${el.name}` : "tap: no dot");
  if (el) { sound.play("dot"); tips.done("tipDot"); openElement(el); }
}
function onEditTap(origin, dir) {
  if (!EDIT || !world || elementView || notATap()) return;
  const p = world.scene3d.pickPoint(origin, dir);
  if (p) { $("edit-readout").textContent = `anchor: [${p.join(", ")}]`; show("edit-readout"); }
}

function showExploreBar() {
  show("explore-ui"); show("explore-bar");
}

function enterExploreUI(mode) {
  document.body.classList.add("exploring");
  show("loading", false);
  showExploreBar();
  updateProgress();
  show("btn-mute"); show("btn-snap");
  sound.startMusic();                                  // the music is only loaded now, never before Start or during the scan
  if (window.FE_BOOT && window.FE_BOOT.saveOnPhone) window.FE_BOOT.saveOnPhone();     // only now: never during the scan
  tips.next(1);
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
  else restartApp();
}
async function startRoomMode() {
  // Note: AR must be requested immediately inside the tap, before any waiting.
  const ctrl = await roomStarter({
    container: $("ar-container"), overlayRoot: $("ui"),
    scenePromise: createExploreScene(explored),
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
  const motionPromise = askMotion();                   // already asked at Start: this only gives back the answer
  clearTimeout(buttonTimer);
  show("btn-explore", false); introMsg(null);
  setText($("loading-text"), "gettingReady"); show("loading");
  if (intro) { intro.stop(); intro = null; }           // the camera stays open for camera mode

  if (roomSupported) {
    closeCamera();                                     // room AR uses the camera itself
    try { await startRoomMode(); return; }             // (AR is requested directly inside this tap)
    catch (err) { console.warn("Room AR not available, using gyro mode", err); clearStage($("ar-container")); }
    await startGyroMode(motionPromise, true);
  } else {
    await startGyroMode(motionPromise, false);
  }
});

/* ----- explore buttons ----- */
$("btn-restart").addEventListener("click", () => {     // a fresh page: clean memory, 0 / 5 and the steps again for the next visitor
  if (world) { const w = world; world = null; w.stop(); }
  restartApp();
});

/* ----- FINGERS ON THE PICTURE (not on a button): the model waits while they are there (js/follow-rig.js).
   In Explore: 1 finger = turn the facade, 2 fingers = zoom towards them. (In the element view js/gestures.js does this.)
   A drag or pinch is never a tap: it can't open a dot, also not in room AR, where the tap comes from the AR session. */
const TAP_MOVE = 12, TURN_PER_PX = 0.007;                    // px a tap may wobble · radians per px (about 160° for a full swipe)
const fingers = { pts: new Map(), start: null, dragged: false, two: false, until: 0, mid: null };
const learntDrag = () => { if (world && !snap.isOpen) tips.done("tipDrag"); };
const notATap = () => fingers.dragged || performance.now() < fingers.until;
const facadeInHand = () => world && !elementView && !busy && !snap.isOpen;
const holdModel = () => { const s3 = world ? world.scene3d : scene3dRef; if (s3) s3.rig.setFinger(fingers.pts.size > 0); };
const midOf = () => { const [a, b] = [...fingers.pts.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
/* a point of the screen → a point {x, y} in the holder, at depth z (so "under the finger" stays under the finger) */
const _n = new THREE.Vector2(), _r = new THREE.Raycaster(), _m = new THREE.Matrix4();
function toHolder(p, z = 0) {
  _n.set((p.x / window.innerWidth) * 2 - 1, -(p.y / window.innerHeight) * 2 + 1);
  _r.setFromCamera(_n, world.camera);
  const o = _r.ray.applyMatrix4(_m.copy(world.scene3d.rig.group.matrixWorld).invert());
  const k = (z - o.origin.z) / o.direction.z;
  return { x: o.origin.x + o.direction.x * k, y: o.origin.y + o.direction.y * k };
}
/* pinch: once per frame, both fingers together (phones report them one after the other; taken one by one, a two-finger move
   would look like a tiny pinch) */
function pinchFacade() {
  if (fingers.pts.size !== 2 || !facadeInHand()) { fingers.mid = null; return; }
  const from = fingers.mid, to = (fingers.mid = midOf());
  if (from && from.d > 10 && (from.d !== to.d || from.x !== to.x || from.y !== to.y)) world.scene3d.pinch(to.d / from.d, (z) => toHolder(from, z), (z) => toHolder(to, z));
}
window.addEventListener("pointerdown", (e) => {
  if (e.target.closest && e.target.closest("button, .panel")) return;
  if (e.isPrimary) fingers.pts.clear();                       // a new first finger: forget any that got lost
  if (!fingers.pts.size) { fingers.start = { x: e.clientX, y: e.clientY }; fingers.dragged = false; fingers.two = false; }
  fingers.pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (fingers.pts.size > 1) { fingers.dragged = fingers.two = true; learntDrag(); }
  fingers.mid = null; pinchFacade();
  holdModel();
});
window.addEventListener("pointermove", (e) => {
  const f = fingers.pts.get(e.pointerId); if (!f) return;
  const dx = e.clientX - f.x;
  f.x = e.clientX; f.y = e.clientY;
  if (!fingers.dragged && Math.hypot(f.x - fingers.start.x, f.y - fingers.start.y) > TAP_MOVE) { fingers.dragged = true; learntDrag(); }
  if (fingers.dragged && !fingers.two && facadeInHand()) world.scene3d.turnBy(dx * TURN_PER_PX);       // after a pinch, the finger that is left does nothing
});
function fingersUp(e) {
  pinchFacade();                                              // the last bit of a pinch
  if (e) { if (!fingers.pts.delete(e.pointerId)) return; } else fingers.pts.clear();
  if (fingers.pts.size) return;
  if (fingers.dragged) { fingers.until = performance.now() + 300; if (facadeInHand()) log(`facade zoom ×${world.scene3d.zoom.toFixed(2)} · turn ${Math.round(world.scene3d.turn * 180 / Math.PI)}°`); }
  fingers.dragged = false;
  holdModel();
}
window.addEventListener("pointerup", fingersUp);
window.addEventListener("pointercancel", fingersUp);
// in case the phone never tells us that a finger was lifted (a question on the screen, another app …)
window.addEventListener("touchend", (e) => { if (!e.touches.length && fingers.pts.size) fingersUp(); });
window.addEventListener("blur", () => fingers.pts.size && fingersUp());
document.addEventListener("visibilitychange", () => fingers.pts.size && fingersUp());

/* ===================== C. ELEMENT VIEW ===================== */
function updateElementUI() {
  const v = elementView;
  const focusedName = v && v.isArches ? v.focusedName : null;
  $("element-title").textContent = focusedName ? `${currentEl.name} · ${focusedName}` : currentEl.name;
  show("btn-all-arches", !!focusedName);
  show("btn-animate", !v || !v.isArches || !!focusedName);     // arch frame: only once an arch is chosen
  updateAnimateButton();
  if (focusedName) { tips.done("tipArch"); if (!tips.now) tips.next(); }
}

async function openElement(el) {
  busy = true; currentEl = el; tips.pause();
  world.setElementMode(true);
  show("explore-bar", false); show("edit-readout", false);
  show("element-ui"); show("gesture-layer");
  $("element-title").textContent = el.name;
  $("element-title").style.setProperty("--el", el.color);
  try {
    const hero = world.scene3d.heroSlots(el.id);
    const v = await openElementView({
      el, parent: world.scene3d.rig.group, facadeTurn: () => world.scene3d.turn, facadeWidth: EXPLORE.facadeWidth, hero,
      onPop: () => sound.play("pop"), onClick: () => sound.play("click"), onLand: () => sound.land(),
    });
    // LIFT-OUT: in the same frame, the facade's light piece is hidden and the full model appears in its place,
    // then the model glides forward and grows while the rest of the facade fades out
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
    toast("modelFailed");
    await closeElement(false);
  }
  busy = false; tips.next();
}

async function closeElement(markDone = true) {
  if (busy && elementView) return;
  busy = true; tips.pause();
  const v = elementView, el = currentEl;                   // keep them: nothing may change them while we wait
  show("element-ui", false); show("gesture-layer", false);
  if (v && v.animated) await v.assembleNow();            // animated: fly back together first (quick), then put back
  if (v) {
    // PUT-BACK: the model shrinks back into its place while the facade fades in; then the light piece returns
    const t = world.time();
    world.scene3d.fadeIn(t, LIFT);
    await v.close(t);
    world.scene3d.setFade(1);
    if (el) world.scene3d.setHeroVisible(el.id, true);
  } else world.scene3d.fadeIn(world.time());
  elementView = null;
  world.setElementMode(false);
  if (markDone && el) markExplored(el.id);
  if (currentEl === el) currentEl = null;
  showExploreBar();
  busy = false; tips.next();
}

$("btn-back").addEventListener("click", () => closeElement(true));
$("btn-all-arches").addEventListener("click", async () => {
  if (!elementView) return;
  const v = elementView;
  if (v.animated) { await v.assembleNow(); if (v !== elementView) return; }
  v.unfocus(); updateElementUI(); tips.next();
});
/* ANIMATE / ASSEMBLE */
function updateAnimateButton() {
  const apart = !!elementView && ["exploding", "exploded"].includes(elementView.animState);
  $("btn-animate").textContent = apart ? T("assemble") : T("animate");
  $("btn-animate").classList.toggle("active", apart);
}
$("btn-animate").addEventListener("click", () => {
  if (!elementView || !elementView.canAnimate) return;
  elementView.toggleAnimate(); updateAnimateButton();
  tips.done("tipAnimate");
});
/* sound on / off */
sound.onChange((m) => { $("btn-mute").classList.toggle("muted", m); $("btn-mute").setAttribute("aria-label", m ? "Sound on" : "Sound off"); });
$("btn-mute").addEventListener("click", () => sound.toggle());

/* gestures on the model (element view only) */
const ndc = new THREE.Vector2(), ray = new THREE.Raycaster();
attachGestures($("gesture-layer"), {
  onRotate: (dx, dy) => elementView && elementView.rotate(dx, dy),
  onPinch: (r, from, to) => elementView && world && elementView.pinch(r, toHolder(from), toHolder(to)),
  onTap: (x, y) => {
    if (!elementView || !elementView.isArches || !world) return;
    ndc.set((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, world.camera);
    const i = elementView.pick(ray.ray.origin, ray.ray.direction);
    if (i >= 0) { sound.play("dot"); elementView.focus(i); updateElementUI(); log(`arch chosen: ${i}`); }
  },
});

/* ===================== D2. SNAP ===================== */
/* Switching between room AR and camera mode: the scene (facade, element view, zoom, turn) moves over as it is, and the
   follow rig puts it in the middle of the screen again. Only the clock has to be carried on. */
let scene3dRef = null, savedTime = 0;
function rememberScene() { if (world) { scene3dRef = world.scene3d; savedTime = world.time(); } }
function adoptWorld() {
  if (elementView) world.setElementMode(true); else showExploreBar();
  if (!snap.isOpen) show("btn-snap");
}
const reopenGyro = () => startGyro({ container: $("ar-container"), scene3d: scene3dRef, motionAllowed: true,
  onTap: onTapDot, onEditTap, onFrame, onAfterFrame, keep: true, t0: savedTime });
/* (b) room AR has no camera picture: switch to camera mode (like iPhone) for the photo */
async function switchRoomToCamera() {
  if (!world || world.mode !== "room") return;
  const w = world; rememberScene();
  world = null; w.stop(); clearStage($("ar-container"));
  log("snap: switch to camera mode");
  const ctrl = await reopenGyro();
  world = { ...ctrl, scene3d: scene3dRef, switchedFromRoom: true };
  adoptWorld();
}
/* back to room AR. Must run inside a tap. */
async function backToRoom() {
  const from = world; rememberScene();
  if (!scene3dRef) { restartApp(); return; }
  log("snap: back to room AR");
  let p;
  try {
    p = roomStarter({                                    // requested first, still inside the tap
      container: $("ar-container"), overlayRoot: $("ui"),
      scenePromise: Promise.resolve(scene3dRef),
      onTap: (o, d) => { onTapDot(o, d); onEditTap(o, d); },
      onEnded: onRoomEnded, onFrame, onAfterFrame, log,
      keep: true, t0: savedTime,
    });
  } catch (err) { p = Promise.reject(err); }
  if (from) { world = null; from.stop(); }
  clearStage($("ar-container"));
  try {
    world = await p;
    adoptWorld();
  } catch (err) {                                       // room AR would not open again: stay in camera mode
    console.warn("Room AR did not reopen", err);
    clearStage($("ar-container"));
    const ctrl = await reopenGyro();
    world = { ...ctrl, scene3d: scene3dRef, switchedFromRoom: true };
    adoptWorld();
    toast("roomReopenFailed");
  }
}
const snap = createSnap({
  getWorld: () => world,
  getContext: () => {
    if (elementView && currentEl) {
      const f = elementView.isArches ? elementView.focusedName : null;
      return { title: f || currentEl.name, color: currentEl.color, view: elementView };
    }
    return { title: T("snapFacadeTitle"), color: "#B23B2C", view: null };
  },
  onOpen: () => { tips.pause(); if (world) { rememberScene(); world.scene3d.setDotsVisible(false); } if (elementView) elementView.setSnapMode(true); show("btn-snap", false); },
  onClose: () => {
    const s3 = world ? world.scene3d : scene3dRef;
    if (s3) s3.setDotsVisible(true);
    if (elementView) elementView.setSnapMode(false);
    if (world) show("btn-snap");
    setTimeout(() => tips.next(), 0);                          // after Snap has really closed
  },
  onAnimate: () => updateAnimateButton(),
  switchToCamera: switchRoomToCamera,
  backToRoom,
  beforeShare: rememberScene,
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
    onFrame: opts.onFrame, onAfterFrame: opts.onAfterFrame, keep: opts.keep, t0: opts.t0 || 0 });
  let ended = opts.onEnded;
  const cam = FAKE_ROOM === "cam" || FAKE_ROOM === "fail";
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
    stop() { ended = null; ctrl.stop(); },
    simulateEnd() { const cb = ended; ended = null; ctrl.stop(); cb && cb(); } };
}
const roomStarter = FAKE_ROOM ? fakeRoom : startRoom;

/* "Install Google Play Services for AR" card */
$("btn-playstore").addEventListener("click", () => window.open(PLAY_STORE_AR, "_blank"));
$("btn-arcore-close").addEventListener("click", () => { show("arcore-card", false); tips.next(); });
$("btn-arcore-retry").addEventListener("click", async () => {
  show("arcore-card", false);
  if (world) { const w = world; world = null; w.stop(); }
  setText($("loading-text"), "gettingReady"); show("loading");
  try { await startRoomMode(); }
  catch (err) { clearStage($("ar-container")); await startGyroMode(Promise.resolve(true), true); }
});

/* ----- intro buttons ----- */
$("btn-retry").addEventListener("click", () => runIntro());         // everything prepared is still there: only the camera opens again
$("btn-camera-inapp").addEventListener("click", () => { show("camera-help", false); window.showInAppCard(() => runIntro()); });

/* testing helpers (only with ?debug in the address) */
if (DEBUG) window.FE = { get world() { return world; }, get view() { return elementView; }, explored, openElement, sound, snap, tips, createOffscreen, THREE, tapDot: onTapDot,
  focusArch(i) { if (elementView) { elementView.focus(i); updateElementUI(); } } };

/* testing shortcut: ?skip jumps straight to explore (gyro mode) */
if (params.has("skip") && FAKE_ROOM) { startRoomMode(); }
else if (params.has("skip")) { setText($("loading-text"), "gettingReady"); startGyroMode(Promise.resolve(true)); }
else showStart();   // one tap (Start AR): motion sensors, sound, then the camera
