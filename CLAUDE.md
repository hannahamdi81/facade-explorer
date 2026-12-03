# Facade Explorer: notes for Claude

## Project
- Web AR prototype about the facade of **Muzium Tekstil Negara, Kuala Lumpur**, for an Architectural Photography exhibition. Visitors scan a QR code → phone browser (no app).
- The user is an architecture student and a **beginner at coding and GitHub**. Explain simply, work phase by phase, **ask before big decisions**, wait for their OK on plans.
- Live: https://hannahamdi81.github.io/facade-explorer/ · Repo: hannahamdi81/facade-explorer (push to `main` = publish).

## NEW DIRECTION (lecturer feedback, 2026-12-03)
Everything happens **inside the AR camera view**: no normal web pages, only flat, rounded, glowing buttons over the camera.
- **A. Card intro** (MindAR image tracking): the camera opens straight away → scan card → the card rises and textile motifs pop out → "Explore the Facade" button. This is the only part that needs the card.
- **B. Explore** (world AR, no card): Android = WebXR immersive-ar + DOM overlay + hit-test; iPhone/no-ARCore = "gyro AR" (camera video background + DeviceOrientation 3DoF). Detect automatically, with no error messages. The facade (`facade.jpg`) floats in the room with the 5 dots from `elements.js`; Android has a 📍 Move button, then the visitor taps the floor. Progress chip x / 5. The intro sound plays on the Explore tap.
- **C. Element view:** the model floats in AR, sized to the screen. Arches = 5 arch types side by side, tap to select. A 3D infographic (arrows + labels + short text, data in `elements.js`). Gestures: 1-finger rotate, pinch zoom, 2-finger move, 2-finger twist. BACK → dot turns green, x / 5.
- **D. ANIMATE + SNAP:** playful colours and movement in code (bounce, spin, parts separating) → human scale (Android: on the real floor; iPhone: floats in front). SNAP = photo + decorative frame → share/save. Android WebXR camera image needs the 'camera-access' feature; fallback = frame + screenshot tip. iPhone tip: "Hold your phone steady for the best photo."
- **E.** Real content, real-phone testing, exhibition readiness.
- The same buttons and look on both platforms. The user tests on Android 15 only; Claude tests on emulated Pixel 7 + emulated iPhone and must say what couldn't be tested.

## Tech
- three.js 0.160 + MindAR 1.2.5 are **stored in `/vendor`** (CDNs are blocked in the cloud workspace; this also means no CDN dependency at the exhibition). Loaded with an import map in `index.html`.
- `js/config.js` = card target + intro motifs + sounds (classic script, globals). `js/elements.js` = element content (classic script, globals). Modules: `js/main.js`, `js/intro.js`.
- `tools/`: `compile-card.js` (makes the .mind file via headless Chromium), `make-fake-camera.py` + `test-intro.js` (fake-camera tests), `make-motifs.py`, `make-placeholder-models.py`. Serve the site with `python3 -m http.server 8080` first.
- Headless WebGL is software-only: be patient with timeouts. Three.js gotcha: solid planes need `depthWrite: true`.
- Models: ≤ 2 MB each, ≤ 10 MB total.

## RULE: progress log
- At the **END of every session** (and after every phase), update `PROGRESS.md`. Keep its exact headings, use simple English and keep it short. Newest session goes first in the Session log.
- When the user says **"update progress"**, update `PROGRESS.md`, then show the **whole file** in chat in one copyable block.
- After each phase: test (Pixel 7 + iPhone emulation) → push (publish) → update PROGRESS.md + CLAUDE.md.
