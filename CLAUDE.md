# Facade Explorer: notes for Claude

## Project
- Web AR prototype about the facade of **Muzium Tekstil Negara, Kuala Lumpur**, for an Architectural Photography exhibition. Visitors scan a QR code → phone browser (no app).
- The user is an architecture student and a **beginner at coding and GitHub**. Explain simply, work phase by phase, **ask before big decisions**, wait for their OK on plans.
- Live: https://hannahamdi81.github.io/facade-explorer/ · Repo: hannahamdi81/facade-explorer (push to `main` = publish).

## NEW DIRECTION (lecturer feedback, 2026-12-03)
Everything happens **inside the AR camera view**: no normal web pages, only flat, rounded, glowing buttons over the camera.
- **A. Card intro** (MindAR image tracking): the camera opens straight away → scan card → the card rises and textile motifs pop out → "Explore the Facade" button. This is the only part that needs the card.
- **B. Explore** (world AR, no card): Android = WebXR immersive-ar + DOM overlay + hit-test; iPhone/no-ARCore = "gyro AR" (camera video background + DeviceOrientation 3DoF). Detect automatically, with no error messages. The facade (`facade.jpg`) floats in the room with the 5 dots from `elements.js`; Android has a 📍 Move button, then the visitor taps the floor. Progress chip x / 5. The intro sound plays on the Explore tap.
- **C. Element view:** the model floats in AR, sized to the screen. Arches = 3 arch types in a frame (2 top, 1 bottom centre), tap to select. A 3D infographic (arrows + labels + short text, data in `elements.js`). Gestures: 1-finger rotate, pinch zoom, 2-finger move, 2-finger twist. BACK → dot turns green, x / 5.
- **D. ANIMATE + SNAP:** playful colours and movement in code (bounce, spin, parts separating) → human scale (Android: on the real floor; iPhone: floats in front). SNAP = photo + decorative frame → share/save. Android WebXR camera image needs the 'camera-access' feature; fallback = frame + screenshot tip. iPhone tip: "Hold your phone steady for the best photo."
- **E.** Real content, real-phone testing, exhibition readiness, **printable QR** (for the stand/poster and/or small on the BACK of the card; never on the front).
- **Phase B status (done):** `explore-scene.js` (facade + dots + labels; tap = angular pick with big invisible tap area; auto-fits the facade width to the screen), `world-room.js` (WebXR: hit-test floor ring, 8 s timeout, 📍 Move, dom-overlay required or fall back), `world-gyro.js` (camera video + deviceorientation; ALWAYS listen, because Chrome may also have `requestPermission`), `device.js` (`?mode=room|gyro`). Room AR failure on Android → gyro + "Install Google Play Services for AR" card. `window.markExplored(id)` is ready for Phase C. `?debug` exposes `window.FE` for tests; `?skip` jumps to explore; `?edit` reads dot %.
- **Phase C status (done):** `element-view.js` (models built once by `js/models/index.js` then cloned + cloned materials for fading; 3-arch songket frame (top-left, top-right, bottom-centre), focus = forward + bigger, others opacity 0.35 + darkened; single model otherwise; root placed at the facade's world transform; root scaled down on short screens), `infographic.js` (camera-facing canvas sprites STACKED ABOVE/BELOW the model so they're readable on narrow phones; lines + cone tips + dots to `point`; `offset` sign = left/right lean only), `gestures.js` (pointer events on `#gesture-layer`, which is in the beforexrselect block list). Dots → `openElement`, Back → `markExplored`. `?edit` disables opening elements. ANIMATE is still hidden (Phase D).
- **Move fix (Phase C):** taps now come from `session 'select'` (not three.js controller 0); last ring/finger floor hits are remembered (1.5 s / 0.6 s); transient-input hit-test for the finger position; "✓ Place here" / "✕ Cancel" buttons. Root cause not 100% confirmed (could not test WebXR here): most likely the tap was rejected because `reticle.visible` was false at that instant, or the select went to a controller slot we didn't listen to. `?debug` shows an on-screen log for the Oppo.
- User's phone: **Oppo A78 5G** (room AR WORKS on it: floor found, facade stays, dots tappable; size/distance OK).
- The same buttons and look on both platforms. The user tests on Android 15 only; Claude tests on emulated Pixel 7 + emulated iPhone and must say what couldn't be tested.

## REMEMBER FOR LATER
- The real printed card will be the user's **own digital artwork/sketch of the facade**. Then: recompile the target AND redesign the "comes alive" animation to match the artwork (custom, still built by Claude). When the draft arrives, check trackability EARLY (detail, contrast, symmetry, flat areas) and say how to improve it.
- Entry: **no QR on the front of the card**. QR on the exhibition stand/poster and/or small on the back. Make the printable QR in Phase E.
- Facade may switch to a **cut-out PNG** (`EXPLORE.facadeImage`), about 2048 px wide, < 1.5 MB; dots must be re-placed with `?edit&skip`.

## Tech
- three.js 0.160 + MindAR 1.2.5 are **stored in `/vendor`** (CDNs are blocked in the cloud workspace; this also means no CDN dependency at the exhibition). Loaded with an import map in `index.html`.
- `js/config.js` = card target + intro motifs + sounds (classic script, globals). `js/elements.js` = element content (classic script, globals). Modules: `js/main.js`, `js/intro.js`, `js/explore-scene.js`, `js/world-room.js`, `js/world-gyro.js`, `js/device.js`, `js/element-view.js`, `js/infographic.js`, `js/gestures.js`.
- `tools/`: `compile-card.js` (makes the .mind file via headless Chromium), `make-fake-camera.py` + `test-intro.js` + `test-explore.js` (fake-camera tests; `test-explore.js` variants: ios, fallback, edit; it fakes motion with synthetic deviceorientation events, because headless Chrome has no sensors), `test-element.js` (Phase C: dots, gestures via CDP touch events, 3-arch frame, progress), `test-models.js` (Phase C2: builds each model on `?models`, checks parts/height/triangle budget, screenshots 3/4 + front + labels), `make-motifs.py`. Serve the site with `python3 -m http.server 8080` first.
- Headless WebGL is software-only: be patient with timeouts. Three.js gotcha: solid planes need `depthWrite: true`.
- Models: ≤ 2 MB each, ≤ 10 MB total, keep under ~50k triangles / 60 meshes each (phone budget).

## Phase C2 status (done): models BUILT IN CODE (user will NOT make SketchUp models)
- `js/models/common.js`: painted canvas textures (brick running bond 0.9 × 0.6 m tile, plaster grain, jali lattice, dot lattice, louvres), `BandedMaterial` (MeshStandard + onBeforeCompile: red brick where the model-space y is inside `bands`, plaster elsewhere; courses restart at each band bottom; clone-safe via class `copy`), helpers (`archCurve` with `point` = centre offset and `curl` = horseshoe angle below springing, `archOpening`, `archRingOutline`, `cuspedOutline`, `wallOutline`, `sweep` = mitred moulding profile round a plan path, `lathe`, `column`, `balustrade`, `panel`), `ModelBuilder` (named parts with "/" nesting, one merged mesh per material per part; banded/brick get metre wall UVs).
- One file per model with `VERSION` + `PARAMS` (all sizes/colours): `arch-horseshoe` (GF bay, street heights), `arch-pointed` (3 bays, verandah-floor heights), `arch-rounded` (1 bay, verandah-floor heights), `tower` (street → top cornice 16.92, no dome), `dome` (0 = top of tower cornice 16.92 → spire 29.43), `pilaster` (pair of pier blocks ±4.34 m + plain wall; `pierLeft|pierRight/chhatri/{base,lattice,columns,brackets,roof,dome,finial}`), `brick`. `index.js` = list + lazy `buildModel(id)` + reference photos per model.
- `?models` page (`js/model-preview.js`): tabs with versions, orbit/pinch, Labels (same infographic, W = max(size.x/0.38, size.y/0.36)), Parts list highlight, 1.7 m person, reference photos ◀ ▶. `window.PV` for tests.
- Measurements (numbers only) in `reference/measurements.txt`. NEVER commit the user's measured drawing PDF, the entrance-bay crop or the entrance photo (copyright / classmates' names).
- Version numbers per model are listed in PROGRESS.md ("Model versions"); bump `VERSION` in the file when a model changes.

## RULE: progress log
- At the **END of every session** (and after every phase), update `PROGRESS.md`. Keep its exact headings, use simple English and keep it short. Newest session goes first in the Session log.
- When the user says **"update progress"**, update `PROGRESS.md`, then show the **whole file** in chat in one copyable block.
- After each phase: test (Pixel 7 + iPhone emulation) → push (publish) → update PROGRESS.md + CLAUDE.md.
