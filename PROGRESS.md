# Facade AR – Progress Log

## Current status
- **Phase 1 of 4**: Phase 1 is 100% done and published (about 25% of the whole project). Phase 2 is next.
- **Live link:** https://hannahamdi81.github.io/facade-explorer/ (QR code: `qr-code.png`)
- **Code on GitHub:** https://github.com/hannahamdi81/facade-explorer

## Done so far
- ✅ **Step 2:** Facade screen with your real facade photo and 5 pulsing numbered hotspots, plus a big-button list of the 5 elements.
- ✅ **Step 3:** Tap a hotspot → 3D model (placeholder shape) + info card (name, style, material, function).
- ✅ **Step 4:** Drag to rotate, pinch to zoom, two-finger drag to move. The ANIMATE button appears after the first touch.
- 🟡 **Step 7 (part):** BACK button → that hotspot turns green and the progress bar shows x / 5.
- ⬜ **Not started:** Step 1 (scan the card), Step 5 (animation), Step 6 (place on floor), photo + frame in Step 7.

## Session log (newest first)
### 2026-12-03 – Published to GitHub Pages + real facade photo
- **Built / changed:** used your facade photo, moved the 5 dots onto it and made them smaller; marked all info text as DRAFT; made a placeholder scan card; created the GitHub repo and published the site; made a QR code.
- **Files added/changed:**
  - `assets/images/facade.jpg`: your facade photo (160 KB). Swap it by replacing this file with the same name
  - `assets/images/card-placeholder.png`: temporary scan card for Phase 2
  - `qr-code.png`: QR code to the live site
  - `.nojekyll`: tells GitHub Pages to serve the files as they are
  - `js/elements.js`: big DRAFT banner + `// DRAFT` notes, new dot positions, photo fallback
  - `js/app.js`: shows the cartoon drawing if `facade.jpg` is missing
  - `css/style.css`: smaller hotspot dots
- **Tested:** emulated Pixel 7 (dots line up on the photo); you confirmed the live site opens on your phone.

### 2026-12-03 – Phase 1 built
- **Built:** project setup, facade screen with hotspots, 3D viewer + info card, progress tracker, `?edit` mode for placing hotspots.
- **Files added:**
  - `index.html`: the page with its screens and buttons
  - `css/style.css`: colours, fonts and rounded buttons
  - `js/app.js`: what happens when you tap things
  - `js/elements.js`: **your content** (info text, hotspot positions, model paths)
  - `assets/models/*.glb`: 5 placeholder 3D models (4–53 KB each)
  - `assets/images/facade-placeholder.svg`: cartoon facade until the real photo arrives
  - `README.md`: guide to where each file goes
  - `CLAUDE.md`: notes and rules so Claude remembers the project
  - `PROGRESS.md`: this log
- **Tested:** on a simulated Android phone (Pixel 7). No errors. Fixed: the brick hotspot colour looked like the "done" green, and the gesture hint overlapped the Back button.

## Not working yet / known issues
- ANIMATE only shows a message. **Step 5.** Fix: build it in Phase 3.
- No two-finger twist to rotate yet. **Step 4.** Fix: add a custom twist gesture in Phase 3 (confirmed: it is in your diagram).
- The placeholder arch model shows flickering stripes. **Step 3.** Fix: goes away with your real model.
- The current photo cuts off the dome and corner towers, and a lamp post covers the pilaster, so dots 2 and 3 are guesses. **Step 2.** Fix: new clearer photo, then re-place the dots with `?edit`.
- Info text is a draft. **Step 3.** Fix: you check and correct it.
- Not fully tested on a real phone yet (gestures, speed). **Steps 2–4.** Fix: try everything on your Android phone and report problems.

## Files I still need to provide
- 5 element models (.glb, or .dae/.fbx to convert): arch, tower, dome, pilaster, brick
- A clearer facade photo showing the dome and a corner tower (same name: `facade.jpg`)
- Printed card image for scanning (A6 or bigger, 300 dpi, detailed, high contrast, not symmetric)
- Corrected info text from your Measured Drawing Report
- Intro sound + animate sound (optional; I can suggest free ones)

## Next steps
1. Show you the Phase 2 plan (Plan mode) and wait for your OK.
2. Phase 2: scan-the-card start screen (MindAR) using the placeholder card.
3. Phase 2: live facade "pop-out" animation + intro sound + NEXT button.

## Questions for me
- Did anything look wrong or feel hard to use on your phone?
- Do you want to move any dots? (Send the `?edit` numbers.)
