/* =========================================================
   CONFIG: swap the card, intro graphics and sounds here.
   ========================================================= */

/* ---------- 1. THE PRINTED CARD (scan target) ----------
   To change the card (see README "New card"):
   1. Put your new card picture in cards/inbox/
   2. Run  node tools/new-card.js  (or ask Claude: "compile the new card").
      It makes assets/card/card.png + card.mind (the scanner's memory of
      your card) and updates `aspect` below. The 3D pop-up needs no changes.
   USE_CARD picks the card: "final" = your card (assets/card/),
   "placeholder" = the old test card. Tests can force one with ?card=final.
   Card v6 (title in the sign font) published 2026-12-23.           */
const CARDS = {
  placeholder: {
    image: "assets/images/card-placeholder.png", // the picture printed on the card
    target: "assets/targets/card.mind",          // compiled scan target
    aspect: 1748 / 1240,                         // card height ÷ width (in pixels)
  },
  final: {
    image: "assets/card/card.png",
    target: "assets/card/card.mind",             // made from a small copy of the card (tools/new-card.js)
    zipped: "assets/card/card.mind.gz",          // the same file, zipped: half the download
    faint: "assets/card/card-faint.webp",        // small copy (under 40 KB), shown faintly inside the scan frame: "scan THIS"
    aspect: 1794 / 1203,
  },
};
const USE_CARD = "final";
const CARD = (() => {
  const q = new URLSearchParams(location.search);
  const c = { ...(CARDS[q.get("card")] || CARDS[USE_CARD]) };
  if (q.has("cardmind")) { c.target = q.get("cardmind"); c.zipped = null; }      // tests: another scan file for the same card
  c.file = c.zipped && "DecompressionStream" in window ? c.zipped : c.target;    // what this phone downloads (older phones can't unzip)
  return c;
})();

/* ---------- 2. INTRO "COMES ALIVE" GRAPHICS ----------
   Transparent PNG images (square, about 512 × 512 px).
   Replace these files with your own designs (same names), or
   add/remove lines. They burst out many times around the facade. */
const INTRO = {
  motifs: [
    "assets/intro/motif-1-songket.png",
    "assets/intro/motif-2-batik-flower.png",
    "assets/intro/motif-3-pucuk-rebung.png",
    "assets/intro/motif-4-kawung.png",
    "assets/intro/motif-5-clove-star.png",
    "assets/intro/motif-6-awan-larat.png",
  ],
  colors: ["#B23B2C", "#1E2A4A", "#FBF6EC", "#EDBBA9", "#CBD3E4"], // card colours: brick red, navy, cream, light red, light navy
  // E3 pop-up box: a deep 3D picture box in the shape of the card (js/popup-box.js + js/models/popup-building.js)
  section: "A",                     // which part of the building: "A" = entrance → right tower, "B" = closer crop on the tower
  palette: 2,                       // building colours (PALETTES in js/models/popup-building.js): 2 = like the card
  titleShapes: "assets/intro/title-shapes.json",   // the title in the museum's sign font, outlines only (tools/make-title-shapes.py)
  boxWidth: 0.87,                   // the box fills this share of the screen width (less if the screen is short)
  turn: [42, 26],                   // how far the box turns when you move the phone: left/right, up/down (degrees)
  rest: [-7, 5],                    // how it rests: turned a little, seen a little from above (degrees)
  spin: 34,                         // the one slow turn into place at the start (degrees)
  // numbers for the BEST quality; a slow phone automatically uses about half, then a third
  motifCount: 60,                   // textile motifs bursting out in a spiral
  glitter: 520,                     // twinkling sparkles all over the screen
  ribbons: 2,                       // awan larat ribbons swirling round the box
  scanFor: 3.0,                     // seconds after the card is found: the box is open, the scanner is switched off for good
  hold: 2.0,                        // before that: seconds the scene stays when the card is lost, before it fades out
  easeBack: 3.0,                    // scanner off: how slowly the turned box comes back to its rest angle (seconds)
  sound: "assets/sounds/intro.mp3", // plays when "Explore the Facade" is tapped
  tipAfter: 8.0,                    // seconds without finding the card before the tip "scan the whole card, not just the QR"
  foundFor: 1.5,                    // seconds the message "Card found!" stays
  moveFor: 6.0,                     // seconds the message "You can move away from the card now" stays
  buttonDelay: 3.0,                 // seconds after the card is found before the button appears
};

/* ---------- 3. EXPLORE: the floating facade (Phase B) ----------
   Sizes are in METRES in the real room.                          */
const EXPLORE = {
  // The facade is the 3D model built in code (js/models/facade.js). Dots: js/elements.js → anchor.
  facadeWidth: 1.5,     // how wide the facade looks in the room (tower to tower), table-top size
  distance: 1.8,        // minimum distance in front of the visitor (it moves further away if needed so it fits on screen)
  dotSize: 0.09,        // size of each visible dot (it never gets smaller than about 34 px on screen)
  tapSize: 0.24,        // size of each (invisible) tap area: bigger = easier to tap
  minTapAngle: 4,       // degrees: taps this close to a dot always count, even from far away
  gyroFov: 60,          // gyro mode only: the phone camera's view angle (adjust if things look too big/small)
};

/* ---------- TIPS in Explore and the element view ----------
   One at a time, each once per visit; gone when the visitor does it, or after this time. */
const TIPS = { stay: 6.0, gap: 0.5 };                        // seconds on the screen · pause before the next one

/* ---------- 3b. THE MODEL FOLLOWS THE PHONE (js/follow-rig.js) ---------- */
const FOLLOW = {
  glide: 0.18,          // seconds the model glides behind the phone (bigger = softer and slower)
  ignoreTurn: 0.3,      // degrees of hand trembling that are ignored
  ignoreMove: 0.01,     // the same for moving, in metres (room AR)
  maxView: 20,          // degrees: the model is never seen from further above / below; past that it leans to face you
  waitTurn: 10,         // a finger on the picture: the model waits, until the phone has turned this far (degrees) …
  waitMove: 0.5,        // … or moved this far (metres, room AR)
  release: 0.35,        // seconds until the glide is back to full strength after a touch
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
  shutter: "assets/sounds/shutter.mp3",   // photo: wooden kentongan click
  recStart: "assets/sounds/rec-start.mp3",// video starts: two bonang notes going up
  recStop: "assets/sounds/rec-stop.mp3",  // video stops: two bonang notes going down
  done: "assets/sounds/done.mp3",         // 5 / 5 explored: a short flourish ending on a gong
  burst: "assets/sounds/burst.mp3",       // E2 intro: the pop-up layers open (whoosh + saron run)
  sparkle: "assets/sounds/sparkle.mp3",   // E2 intro: the motifs burst out (high bonang shimmer)
  title: "assets/sounds/title.mp3",       // E2 intro: the 3D title lands (bonang chord + soft gong)
  scale: [1, 1.0718, 1.1688, 1.4723, 1.5734],  // pelog-like steps (0, 120, 270, 670, 785 cents) for the landing notes
  landGap: 0.09,                          // s: landing notes at least this far apart …
  landMax: 6,                             // … and at most this many per Assemble (never noisy)
  volume: 0.8,
};

/* ---------- 4b. MUSIC (G2): a soft, slow gamelan loop ----------
   Made in code by tools/make-music.py. Loaded only after Explore has opened. The mute button also stops it. */
const MUSIC = {
  file: "assets/sounds/music.mp3",
  start: 0.5, length: 36,   // s: the part that repeats (the file has 0.5 s more at both ends, so there is never a gap)
  volume: 0.25,             // the app sounds are 0.8: the music stays far behind them
  withVoice: 0.35,          // in a video with the mic ON: the music × this, so the voice is clear
  fadeIn: 3, fadeOut: 0.4,  // s
};

/* ---------- 5. SNAP: photo + video (Phase D2) ---------- */
const SNAP = {
  maxVideo: 15, maxHandsFree: 30,      // seconds: the longest video
  timer: 3,          // seconds: the self-timer countdown
  photoWidth: 1080,  // photo width in pixels (height follows the screen's shape)
  videoWidth: 720,   // video width in pixels (about 720p)
  fps: 30,           // video frames per second
};
