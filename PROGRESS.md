# Facade AR – Progress Log

## Current status
- **New plan (after lecturer feedback):** everything happens inside the AR camera view. 5 phases:
  - **A. Card intro** (20%): ✅ done
  - **B. Explore the facade in the room** (25%): ✅ done (room AR works on your Oppo; Move fixed in Phase C, to confirm)
  - **C. Element view + 3D infographic + gestures** (25%): ✅ done (to confirm on your Oppo)
  - **D. ANIMATE + SNAP photo** (20%): next
  - **E. Real content + exhibition ready** (10%)
- **Overall: about 70% done.**
- **Live link:** https://hannahamdi81.github.io/facade-explorer/ (QR code: `qr-code.png`)
- **Code on GitHub:** https://github.com/hannahamdi81/facade-explorer
- **Share with your lecturer:** the live link above + the card image: https://hannahamdi81.github.io/facade-explorer/assets/images/card-placeholder.png

## Done so far
- ✅ **Intro, step 1:** the camera opens straight away → scan the card → the card rises and floats, 12 textile motifs pop out and spin, confetti drifts → "Explore the Facade" button.
- ✅ A friendly "Camera needed" message with Try again, if the camera is blocked.
- ✅ **Explore, step 2:** "Explore the Facade" plays the intro sound and picks the AR mode by itself:
  - **Room AR (Android):** "Move your phone slowly to find the floor" → the facade appears in front of you (or after 8 s anyway) → 📍 Move, then tap the floor.
  - **Gyro AR (iPhone + Android fallback):** the camera stays behind, the facade floats in front and stays put when you turn → 🔄 Recenter.
  - If room AR can't start on Android → gyro mode + a friendly "Install Google Play Services for AR" card (Open Play Store / Try room AR again).
- ✅ 5 numbered pulsing dots with big, easy tap areas.
- ✅ **Element view, steps 3–4:** tap a dot → the facade fades, and the element's 3D model appears in the same spot with a **3D infographic** (3–4 labels with arrows to the parts, DRAFT text). Gestures: drag = turn, pinch = zoom, two fingers = move / twist; ↺ Reset. ← Back → facade returns, dot turns green ✓, progress x / 5 (🎉 at 5 / 5).
- ✅ **Arches:** 2 × 2 grid in a songket-style frame (Horseshoe, Pointed / Tudor, Elliptical) → tap one: it comes forward and grows, the others fade → tap another to swap → ▦ All back to the grid.
- ✅ **Move fix:** taps on the floor now place the facade, plus big ✓ Place here / ✕ Cancel buttons.
- ✅ "x / 5 explored" progress bar, ⟲ Restart back to the card.
- ✅ The facade auto-fits the screen width. It can be a cut-out PNG later (file name in `js/config.js`).
- 📦 Kept from the old Phase 1 for later phases: info text (DRAFT), dot positions, facade photo, 5 placeholder models, progress logic.

## Session log (newest first)
### 2026-12-03 – Move fix + Phase C: element view, 3D infographic, gestures
- **Move bug cause (simple words):** your tap DID reach the AR, but my code only accepted it if the yellow ring was "live" at that exact split-second, and it listened to taps on only one "channel". On your phone the tap was thrown away silently. Now: taps are heard on the AR session itself, the last floor position is remembered for 1.5 s, it places where your finger tapped, and there's a ✓ Place here button as a backup.
- **Built:** element view in AR (fade facade → model in the same spot), 4 new arch placeholder models with correct geometry, 2 × 2 arch grid with focus/swap, 3D infographic labels (stacked above/below so they're readable on a phone), all 4 gestures + Reset, Back → green dot + progress, `?debug` on-screen log.
- **Files added/changed:**
  - `js/element-view.js` (new): 3D model view, arch grid, fading, gestures on the model
  - `js/infographic.js` (new): floating labels + lines + arrows
  - `js/gestures.js` (new): drag / pinch / two-finger move / twist / tap
  - `js/world-room.js`: Move fix, Place here, element-view mode, debug log
  - `js/world-gyro.js`, `js/explore-scene.js`: element-view mode, facade fade out/in
  - `js/main.js`: element view flow, Back / ▦ All / ↺ Reset / ✓ Place here / ✕ Cancel
  - `js/elements.js`: DRAFT labels + 4 arch types (old style/material/function text removed)
  - `assets/models/arch-horseshoe/pointed/tudor/elliptical.glb` (new, about 9 KB each); `arch.glb` removed
  - `tools/make-arches.py`, `tools/test-element.js` (new); `index.html`, `css/style.css`, `README.md`, `CLAUDE.md`
- **Tested:** emulated Pixel 7 + iPhone 14 (gyro mode): every dot opens its model + labels; drag/pinch/two-finger move/twist all change the model, Reset restores; arches grid → Pointed → swap to Tudor → ▦ All; Back → green dot, progress 1 → 5 / 5 + 🎉; no errors. Phase A + B tests still pass. Fixed during testing: labels too small, 3 buttons wrapping, labels hitting the buttons on short iPhone screens.
- **Not testable here:** the Move fix in real room AR, and gestures in real room AR. Your Oppo is the test.

### 2026-12-03 – Phase B: explore the facade in the room
- **Built:** room AR for Android (floor finding, 📍 Move), gyro AR for iPhone + fallback (🔄 Recenter), automatic mode choice, Play Store card, floating facade with 5 dots + labels, progress bar, ⟲ Restart, `?edit` dot helper, testing links `?mode=room` / `?mode=gyro` / `?skip`.
- **Files added/changed:**
  - `js/explore-scene.js` (new): floating facade, dots, labels, easy tapping
  - `js/world-room.js` (new): Android room AR (floor, Move)
  - `js/world-gyro.js` (new): gyro AR (camera behind + motion sensors, Recenter)
  - `js/device.js` (new): picks room AR or gyro
  - `js/main.js`: connects intro → explore, buttons, progress, Restart
  - `js/config.js`: new `EXPLORE` settings (facade file name, size, distance, dot and tap sizes)
  - `js/elements.js`: facade file name moved to `config.js`
  - `index.html`, `css/style.css`: floor hint, progress bar, Move/Recenter/Restart, Play Store card
  - `tools/test-explore.js` (new): automated explore tests
  - `README.md`, `CLAUDE.md`: Phase B + "remember for later" notes
- **Tested:** emulated Pixel 7 + iPhone 14 (gyro mode): the facade appears centred, turning moves it, Recenter brings it back, tapping NEXT TO a dot still works, the label + note show, Restart returns to the card, no errors. iPhone motion permission asked inside the tap ✅. "Room AR fails" → gyro + Play Store card ✅. `?edit` shows dot positions ✅. Fixed: motion sensors were ignored on newer Chrome; the facade was wider than the screen.
- **Not testable here:** real room AR (floor, Move, walking around), real iPhone Safari. Your Oppo is the real test.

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
- The Move fix and gestures in room AR are untested on a real phone. **Explore + Element view.** Fix: you test on your Oppo (checklist in chat); if Move still fails, open the link with `?debug` and send a screenshot of the green log.
- Gyro mode follows turning, not walking, and may drift slowly. **Explore.** Fix: 🔄 Recenter (by design).
- On small screens the 4th label can sit behind the hint for the first 4.5 s. **Element view.** Fix: the hint disappears by itself (or pinch to zoom).
- Label arrows point at the PLACEHOLDER models. **Element view.** Fix: adjust `point` values when your SketchUp models arrive.
- No ANIMATE button yet. **Animate.** Fix: Phase D.
- The test computer can't test real Safari, real iPhone permissions or real speed. **All.** Fix: borrow an iPhone before the exhibition.
- The first load downloads about 1 MB of AR code; on slow mobile data the camera may take a few seconds. **Intro.** Fix: OK for now; check at the exhibition venue.
- Links opened inside WhatsApp/Instagram may block the camera. **Intro.** Fix: open in Chrome/Safari (say so on the sign or card).
- Info text is still a DRAFT. **Element view.** Fix: you send corrections.
- The photo cuts off the dome and corner towers. **Explore.** Fix: a clearer photo.

## Files I still need to provide
- Your real **card artwork** (your own digital artwork/sketch of the facade; A6 or bigger, 300 dpi, detailed, high contrast, not symmetric). Send a draft early so I can check it scans well. No QR on the front.
- 5 element models from SketchUp (.glb, or .dae to convert), ≤ 2 MB each, parts as separate named groups
- 4 **arch type** models from SketchUp: Horseshoe, Pointed, Tudor, Elliptical (keep parts as separate named groups)
- A clearer facade photo, or a **cut-out PNG** (about 2048 px wide, transparent background, under 1.5 MB)
- Corrected **label texts** (from your Measured Drawing Report) + which parts the arrows should point to
- Optional: your own motif images and sounds

## Next steps
1. You test the Move fix + Phase C on your Oppo (checklist in chat).
2. Show me the Phase D plan: ANIMATE (playful colours, bounce, spin, parts separating), human scale on the floor, SNAP photo with a frame.
3. Build Phase D after your OK.
- **Later (remember, not now):**
  - The printed card will be **your own artwork/sketch of the facade**. The scan target and the "comes alive" animation will be redesigned to match it. Send a draft early for a scan check.
  - **No QR on the front of the card.** The QR goes on the exhibition stand/poster and/or small on the back. Printable QR in Phase E.

## Questions for me
- Does 📍 Move work now (tapping the floor, and ✓ Place here)?
- Are the labels readable on your Oppo? Too big, too small, or too many?
- Do the gestures feel natural (turn, zoom, move, twist)?
- Are these the right 4 arch types for the facade, and in the right grid order?
