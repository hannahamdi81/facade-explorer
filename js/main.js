/* =========================================================
   MAIN: the order of the experience and the buttons.
   Phase A: camera → scan card → card comes alive → "Explore the Facade".
   ========================================================= */
import { startIntro } from "./intro.js";

const $ = (id) => document.getElementById(id);
const show = (id, yes = true) => ($(id).hidden = !yes);

let intro = null;
let buttonTimer = null;

async function runIntro() {
  show("camera-help", false); show("phase-b-note", false);
  show("loading"); show("scan-hint", false); show("lost-hint", false); show("btn-explore", false);
  let everFound = false;
  try {
    intro = await startIntro({
      container: $("ar-container"),
      onReady: () => { show("loading", false); show("scan-hint"); },
      onFound: () => {
        show("scan-hint", false); show("lost-hint", false);
        if (!everFound) {
          everFound = true;
          buttonTimer = setTimeout(() => show("btn-explore"), INTRO.buttonDelay * 1000);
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

/* "Explore the Facade": play the intro sound, then (Phase B) start world AR */
$("btn-explore").addEventListener("click", () => {
  const sound = new Audio(INTRO.sound);
  sound.play().catch(() => {});      // phones allow sound now, because the visitor tapped
  clearTimeout(buttonTimer);
  show("btn-explore", false); show("lost-hint", false);
  show("phase-b-note");               // TEMPORARY until Phase B
});

$("btn-back-card").addEventListener("click", () => {
  show("phase-b-note", false); show("btn-explore");
});

$("btn-retry").addEventListener("click", () => {
  if (intro) intro.stop();
  runIntro();
});

runIntro();   // the camera opens straight away
