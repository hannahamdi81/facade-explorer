/* =========================================================
   CONFIG: swap the card, intro graphics and sounds here.
   ========================================================= */

/* ---------- 1. THE PRINTED CARD (scan target) ----------
   To change the card:
   1. Put your new card picture in assets/images/
   2. Ask Claude to "compile the new card". This makes a new
      assets/targets/card.mind file (the scanner's memory of your card).
   3. Update `image` and `aspect` below.                        */
const CARD = {
  image: "assets/images/card-placeholder.png", // the picture printed on the card
  target: "assets/targets/card.mind",          // compiled scan target
  aspect: 1748 / 1240,                         // card height ÷ width (in pixels)
};

/* ---------- 2. INTRO "COMES ALIVE" GRAPHICS ----------
   Transparent PNG images (square, about 512 × 512 px).
   Replace these files with your own designs (same names), or
   add/remove lines. Each motif appears twice around the card. */
const INTRO = {
  motifs: [
    "assets/intro/motif-1-songket.png",
    "assets/intro/motif-2-batik-flower.png",
    "assets/intro/motif-3-pucuk-rebung.png",
    "assets/intro/motif-4-kawung.png",
    "assets/intro/motif-5-clove-star.png",
    "assets/intro/motif-6-awan-larat.png",
  ],
  colors: ["#FF6F3C", "#F2EBD7", "#5D8A8A", "#B39ACD", "#F2B705"], // confetti colours
  sound: "assets/sounds/intro.mp3", // plays when "Explore the Facade" is tapped
  buttonDelay: 2.2,                 // seconds after the card is found before the button appears
};

/* ---------- 3. EXPLORE: the floating facade (Phase B) ----------
   Sizes are in METRES in the real room.                          */
const EXPLORE = {
  // The facade is the 3D model built in code (js/models/facade.js). Dots: js/elements.js → anchor.
  facadeWidth: 1.5,     // how wide the facade looks in the room (tower to tower), table-top size
  distance: 1.8,        // minimum distance in front of the visitor (it moves further away if needed so it fits on screen)
  height: -0.1,         // centre height, relative to the phone (0 = eye level)
  floorTimeout: 8,      // seconds to look for the floor before showing the facade anyway
  dotSize: 0.09,        // size of each visible dot (it never gets smaller than about 34 px on screen)
  tapSize: 0.24,        // size of each (invisible) tap area: bigger = easier to tap
  minTapAngle: 4,       // degrees: taps this close to a dot always count, even from far away
  gyroFov: 60,          // gyro mode only: the phone camera's view angle (adjust if things look too big/small)
};

/* ---------- 4. SOUNDS: the gamelan / bonang set ----------
   Made in code by tools/make-sounds.py (python3 tools/make-sounds.py). Replace any file (same name),
   or change the paths here. Keep them short (under ~0.6 s; "done" under 2 s).
   Visitors can mute all sounds with the speaker button (remembered on their phone). */
const SOUNDS = {
  intro: INTRO.sound,                     // "Explore the Facade" tap
  dot: "assets/sounds/dot.mp3",           // tap a dot: one soft bonang note
  lift: "assets/sounds/lift.mp3",         // the element lifts out of the facade: whoosh + saron run
  pop: "assets/sounds/pop.mp3",           // ANIMATE: the parts pop apart (bonang double hit)
  land: "assets/sounds/land.mp3",         // ASSEMBLE: each piece landing (one note, played at the scale pitches below)
  click: "assets/sounds/click.mp3",       // ASSEMBLE done: low kenong "tok"
  mode: "assets/sounds/mode.mp3",         // Float ↔ Floor: low gong thud
  real: "assets/sounds/real.mp3",         // snap to "Real size": kenong chime
  shutter: "assets/sounds/shutter.mp3",   // photo: wooden kentongan click
  recStart: "assets/sounds/rec-start.mp3",// video starts: two bonang notes going up
  recStop: "assets/sounds/rec-stop.mp3",  // video stops: two bonang notes going down
  done: "assets/sounds/done.mp3",         // 5 / 5 explored: a short flourish ending on a gong
  scale: [1, 1.0718, 1.1688, 1.4723, 1.5734],  // pelog-like steps (0, 120, 270, 670, 785 cents) for the landing notes
  landGap: 0.09,                          // s: landing notes at least this far apart …
  landMax: 6,                             // … and at most this many per Assemble (never noisy)
  volume: 0.8,
};

/* ---------- 5. SNAP: photo + video (Phase D2) ---------- */
const SNAP = {
  maxVideo: 15, maxHandsFree: 30,      // seconds: the longest video
  timer: 3,          // seconds: the self-timer countdown
  photoWidth: 1080,  // photo width in pixels (height follows the screen's shape)
  videoWidth: 720,   // video width in pixels (about 720p)
  fps: 30,           // video frames per second
};
