# Facade AR – Progress Log

## Current status
- **Phase 1 of 4**: Phase 1 is 100% done (about 25% of the whole project).
- **Live link:** not yet (the project is not on GitHub Pages yet).

## Done so far
- ✅ **Step 2:** Facade screen with 5 pulsing numbered hotspots (on a placeholder drawing), plus a big-button list of the 5 elements.
- ✅ **Step 3:** Tap a hotspot → 3D model (placeholder shape) + info card (name, style, material, function).
- ✅ **Step 4:** Drag to rotate, pinch to zoom, two-finger drag to move. The ANIMATE button appears after the first touch.
- 🟡 **Step 7 (part):** BACK button → that hotspot turns green and the progress bar shows x / 5.
- ⬜ **Not started:** Step 1 (scan the card), Step 5 (animation), Step 6 (place on floor), photo + frame in Step 7.

## Session log (newest first)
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
- No two-finger twist to rotate (one-finger drag rotates instead). **Step 4.** Fix: add a custom twist gesture in Phase 3, if wanted.
- The placeholder arch model shows flickering stripes. **Step 3.** Fix: goes away with your real model.
- Hotspot positions only fit the placeholder drawing. **Step 2.** Fix: re-place them on the real photo using `?edit`.
- Info text is a draft. **Step 3.** Fix: you check and correct it.
- Not tested on a real phone yet. **All steps.** Fix: publish to GitHub Pages and test on your Android phone.

## Files I still need to provide
- 5 element models (.glb, or .dae/.fbx to convert): arch, tower, dome, pilaster, brick
- Facade photo (about 1600 px wide, under 500 KB)
- Printed card image (for scanning)
- Checked info text for the 5 elements
- Intro sound + animate sound (optional; I can suggest free ones)

## Next steps
1. Publish to GitHub Pages early, so you can test on your phone after every phase.
2. Phase 2: scan-the-card start screen (MindAR) using your card image.
3. Phase 2: live facade "pop-out" animation + intro sound + NEXT button.

## Questions for me
- Can I put the site on GitHub Pages now? What is your GitHub username?
- Is the printed card image ready to send?
- Are the draft facts correct? (Especially the dome material and the arch details.)
- Do you want the two-finger twist gesture?
