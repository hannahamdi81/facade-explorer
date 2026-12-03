/* =========================================================
   MAIN: the order of the experience and the buttons.
   A. camera → scan card → card comes alive → "Explore the Facade"
   B. explore: room AR (Android) or gyro AR (iPhone / fallback)
   ========================================================= */
import { startIntro } from "./intro.js";
import { createExploreScene } from "./explore-scene.js";
import { startRoom, PLAY_STORE_AR } from "./world-room.js";
import { startGyro, requestMotionPermission } from "./world-gyro.js";
import { canUseRoomAR, isAndroid, isIOS } from "./device.js";

const $ = (id) => document.getElementById(id);
const show = (id, yes = true) => ($(id).hidden = !yes);
const params = new URLSearchParams(location.search);
const EDIT = params.has("edit");

/* progress: which elements the visitor has explored (Phase C marks them) */
const explored = new Set();
function updateProgress() {
  $("progress-text").textContent = `${explored.size} / ${ELEMENTS.length} explored`;
  $("progress-fill").style.width = (explored.size / ELEMENTS.length) * 100 + "%";
}
window.markExplored = (id) => { explored.add(id); updateProgress(); world && world.scene3d.refreshDots(); };  // ready for Phase C

let intro = null, world = null, buttonTimer = null;
let roomSupported = false;
canUseRoomAR().then((ok) => (roomSupported = ok));   // decided early, so the Explore tap can start AR at once

function toast(msg, ms = 2600) {
  const t = $("toast"); t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer); toast.timer = setTimeout(() => (t.hidden = true), ms);
}

/* ===================== A. CARD INTRO ===================== */
async function runIntro() {
  ["camera-help", "explore-ui", "floor-hint", "arcore-card", "move-hint", "toast", "edit-readout"].forEach((id) => show(id, false));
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
        if (!everFound) { everFound = true; buttonTimer = setTimeout(() => show("btn-explore"), INTRO.buttonDelay * 1000); }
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
  if (!world) return;
  const el = world.scene3d.pick(origin, dir);
  if (!el) return;
  world.scene3d.showLabel(el, world.time());
  toast(`${el.name}: element view coming in Phase C`);
}
function onEditTap(origin, dir) {
  if (!EDIT || !world) return;
  const p = world.scene3d.pickPercent(origin, dir);
  if (p) { $("edit-readout").textContent = `hotspot: { x: ${p.x}, y: ${p.y} }`; show("edit-readout"); }
}

function enterExploreUI(mode) {
  document.body.classList.add("exploring");
  show("loading", false); show("explore-ui");
  show("btn-move", mode === "room"); show("btn-recenter", mode === "gyro");
  updateProgress();
  if (mode === "gyro" && isIOS) toast("Tip: hold your phone steady and turn around slowly 🙂", 3500);
}

async function startGyroMode(motionPromise, showArcoreCard = false) {
  const motionAllowed = await motionPromise;
  const scene3d = await createExploreScene(explored);
  const ctrl = await startGyro({ container: $("ar-container"), scene3d, motionAllowed, onTap: onTapDot, onEditTap });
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
    onMoveDone: () => { $("btn-move").classList.remove("active"); show("move-hint", false); },
    onTap: (o, d) => { onTapDot(o, d); onEditTap(o, d); },
    onEnded: () => { world = null; runIntro(); },      // visitor pressed the phone's Back button
  });
  world = ctrl;
  enterExploreUI("room");
}

$("btn-explore").addEventListener("click", async () => {
  new Audio(INTRO.sound).play().catch(() => {});       // phones allow sound after a tap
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
  const on = !$("btn-move").classList.contains("active");
  $("btn-move").classList.toggle("active", on); world.setMoveMode(on); show("move-hint", on);
  if (on && !world.floorFound()) toast("Move your phone slowly to find the floor first");
});
$("btn-recenter").addEventListener("click", () => world && world.recenter && world.recenter());
$("btn-restart").addEventListener("click", () => {
  if (world) { const w = world; world = null; w.stop(); }
  runIntro();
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

/* testing helper (only with ?debug in the address) */
if (params.has("debug")) window.FE = { get world() { return world; }, explored };

/* testing shortcut: ?skip jumps straight to explore (gyro mode) */
if (params.has("skip")) { $("ar-container").innerHTML = ""; $("loading-text").textContent = "Getting ready…"; startGyroMode(Promise.resolve(true)); }
else runIntro();   // the camera opens straight away
