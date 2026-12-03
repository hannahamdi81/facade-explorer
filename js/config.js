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
