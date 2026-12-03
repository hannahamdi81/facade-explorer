# Facade AR – Progress Log

## Current status
- **New plan (after lecturer feedback):** everything happens inside the AR camera view. 5 phases:
  - **A. Card intro** (20%): ✅ done
  - **B. Explore the facade in the room** (25%): next
  - **C. Element view + 3D infographic + gestures** (25%)
  - **D. ANIMATE + SNAP photo** (20%)
  - **E. Real content + exhibition ready** (10%)
- **Overall: about 20% done.**
- **Live link:** https://hannahamdi81.github.io/facade-explorer/ (QR code: `qr-code.png`)
- **Code on GitHub:** https://github.com/hannahamdi81/facade-explorer
- **Share with your lecturer:** the live link above + the card image: https://hannahamdi81.github.io/facade-explorer/assets/images/card-placeholder.png

## Done so far
- ✅ **Intro, step 1:** the camera opens straight away → scan the card → the card rises and floats, 12 textile motifs pop out and spin, confetti drifts → "Explore the Facade" button.
- ✅ A friendly "Camera needed" message with Try again, if the camera is blocked.
- 🟡 "Explore the Facade" plays the intro sound, then shows a "Coming next" note (world AR comes in Phase B).
- 📦 Kept from the old Phase 1 for later phases: info text (DRAFT), dot positions, facade photo, 5 placeholder models, progress logic.

## Session log (newest first)
### 2026-12-03 – Sharing the project + card/QR ideas
- Wrote a ready-to-send message for your lecturer: open the card image on a laptop, then open the live link on a phone in Chrome/Safari (not inside WhatsApp).
- Explained why the card alone can't open the website (only apps can recognise a picture without a link). Ideas for later: a **QR code printed on the card** (one object, one tap) and an optional **NFC sticker** (touch the phone to the card).
- **Files changed:** `PROGRESS.md` only. No code changes.
- **Tested:** nothing new (you are testing Phase A on your phone).

### 2026-12-03 – Phase A: card intro built (new direction)
- **Built:** new full-screen camera app; card scanning with MindAR; "card comes alive" animation; glowing AR-style buttons; placeholder textile motifs and intro sound.
- **Files added/changed:**
  - `index.html`: rebuilt as a full-screen camera with floating buttons
  - `css/style.css`: rebuilt with glowing, see-through AR buttons
  - `js/config.js`: **one place** to swap the card, motifs and sound
  - `js/intro.js`: card scanning + "comes alive" animation
  - `js/main.js`: the order of the experience + buttons
  - `js/app.js`: removed (old web-page version)
  - `assets/targets/card.mind`: the scanner's memory of the placeholder card
  - `assets/intro/motif-1…6.png`: songket, batik flower, pucuk rebung, kawung, clove star, awan larat (placeholders)
  - `assets/sounds/intro.mp3`: placeholder pop + chime
  - `vendor/`: three.js + MindAR stored inside the project (no outside websites needed)
  - `tools/`: helper scripts (compile card, fake-camera tests, motifs, models)
  - `README.md`, `CLAUDE.md`: updated for the new direction
- **Tested:** emulated Pixel 7 and iPhone 14 with a fake camera showing the card: card found in about 5 s, button after about 9 s, no errors. Blocked camera → friendly message ✅. Fixed: the rising card looked white and was too big.

### 2026-12-03 – Published to GitHub Pages + real facade photo
- Used your facade photo, placed the dots, marked the info text as DRAFT, made the placeholder card, published the site and made the QR code.

### 2026-12-03 – Phase 1 built (old web-page version)
- Facade page with hotspots, 3D viewer + info card, progress x / 5. Replaced by the new AR-only direction.

## Not working yet / known issues
- "Explore the Facade" only shows a "Coming next" note. **Explore.** Fix: Phase B.
- Not tested with a real camera yet (only the fake one). **Intro.** Fix: you test on your Android phone (see Next steps).
- The test computer can't test real Safari, real iPhone permissions or real speed. **All.** Fix: borrow an iPhone before the exhibition.
- The first load downloads about 1 MB of AR code; on slow mobile data the camera may take a few seconds. **Intro.** Fix: OK for now; check at the exhibition venue.
- Links opened inside WhatsApp/Instagram may block the camera. **Intro.** Fix: open in Chrome/Safari (say so on the sign or card).
- Info text is still a DRAFT. **Element view.** Fix: you send corrections.
- The photo cuts off the dome and corner towers. **Explore.** Fix: a clearer photo.

## Files I still need to provide
- Your real **card design** (A6 or bigger, 300 dpi, detailed, high contrast, not symmetric)
  - leave a 2.5 × 2.5 cm corner for a QR code (if we use the QR-on-card idea)
- 5 element models from SketchUp (.glb, or .dae to convert), ≤ 2 MB each, parts as separate named groups
- 5 **arch type** models (or tell me which arch types to show)
- A clearer facade photo (same name: `facade.jpg`)
- Corrected info text + which parts the 3D arrows/labels should point to
- Optional: your own motif images and sounds

## Next steps
1. You and your lecturer test Phase A with the link (card on a laptop screen or a print).
2. Decide on QR-on-card and/or NFC sticker (later, not urgent).
3. Phase B: world AR on Android + iPhone gyro mode (facade floating in the room, 5 dots, 📍 Move, progress x / 5).

## Questions for me
- Does the card intro work on your phone? Is the animation too much, too little, or too slow?
- What is your phone **model** (Settings → About phone), and is "Google Play Services for AR" installed?
- Do you want the QR code printed on the card (and/or an NFC sticker)? Not urgent.
