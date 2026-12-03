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
  colors: ["#FFC93C", "#8FD3F4", "#9B7BEA", "#FF7A6B", "#4CC38A"], // confetti colours
  sound: "assets/sounds/intro.mp3", // plays when "Explore the Facade" is tapped
  buttonDelay: 2.2,                 // seconds after the card is found before the button appears
};

/* ---------- 3. EXPLORE: the floating facade (Phase B) ----------
   Sizes are in METRES in the real room.                          */
const EXPLORE = {
  // The facade picture. A cut-out PNG with a transparent background also works:
  // change to "assets/images/facade.png" (about 2048 px wide, under 1.5 MB).
  // After switching, re-place the dots with ?edit (see README).
  facadeImage: "assets/images/facade.jpg",
  facadeWidth: 1.6,     // how wide the facade looks in the room
  distance: 1.8,        // minimum distance in front of the visitor (it moves further away if needed so it fits on screen)
  height: -0.1,         // centre height, relative to the phone (0 = eye level)
  floorTimeout: 8,      // seconds to look for the floor before showing the facade anyway
  dotSize: 0.09,        // size of each visible dot
  tapSize: 0.24,        // size of each (invisible) tap area: bigger = easier to tap
  minTapAngle: 4,       // degrees: taps this close to a dot always count, even from far away
  gyroFov: 60,          // gyro mode only: the phone camera's view angle (adjust if things look too big/small)
};
