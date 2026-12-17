# Facade Explorer: Muzium Tekstil Negara (Web AR)

The whole experience happens **inside the AR camera view**. Visitors scan a QR code, the camera opens, they scan the printed card, and the card comes alive.
Live: https://hannahamdi81.github.io/facade-explorer/

## Folder map
```
facade-explorer/
├── index.html          ← the camera screen + floating buttons
├── css/style.css       ← ✏️ the look (Option A "Cream poster"): palette + fonts at the top
├── css/fonts.css       ← the fonts stored in assets/fonts/ (free, open licence)
├── js/config.js        ← ✏️ CARD (scan target), intro motifs, sounds
├── js/elements.js      ← ✏️ the 5 elements: info text (DRAFT), dot anchors (3D points), models
├── js/main.js          ← the order of the experience + buttons
├── js/intro.js         ← A: card scanning + "comes alive" animation
├── js/explore-scene.js ← B: the floating 3D facade, fading, the tappable elements
├── js/facade-dots.js   ← B: the 5 numbered dots on the 3D facade (also used by ?models)
├── js/world-room.js    ← B: room AR on Android (floor, 📍 Move)
├── js/world-gyro.js    ← B: gyro AR on iPhone / fallback (🔄 Recenter)
├── js/device.js        ← picks room AR or gyro automatically
├── js/element-view.js  ← C: 3D model view, lift-out / put-back, 3-arch frame
├── js/models/          ← ✏️ the 3D models, BUILT IN CODE (one file per model + the full facade, see below)
├── js/model-preview.js ← the ?models page: view each model next to its reference photos
├── js/labels2d.js     ← C: flat labels + leader lines (never overlapping)
├── js/ui-paint.js     ← A+ Sunburst decorations for canvas-drawn dots, tags, frame
├── js/style-preview.js ← ?style page: style variants A+ / A++ / A
├── js/gestures.js      ← C: drag / pinch / two-finger move / twist
├── js/animate.js       ← D: Animate (poster colours, parts pop apart, spin) + Assemble
├── js/sound.js         ← sound effects (Web Audio, no overlaps, throttled landing notes) + the mute button (remembered)
├── js/snap.js          ← D: Snap mode (photo / video, timer, preview, Save / Share, room-AR fallbacks)
├── js/snap-frame.js    ← D: draws the A+ photo frame (caption: element name, museum, date)
├── js/offscreen-capture.js ← D: room AR photo/video copy (hidden picture inside each AR frame + read pixels)
├── js/video-writer.js  ← D: makes the Snap video file (WebCodecs H.264 + mp4-muxer; built-in recorder as fallback; ready for audio)
├── assets/
│   ├── images/         ← card-placeholder.png
│   ├── targets/        ← card.mind (the scanner's memory of the card)
│   ├── intro/          ← motif-1 … motif-6 (textile-style graphics, transparent PNG)
│   └── sounds/         ← intro.mp3 + the gamelan set (dot, lift, pop, land, click, mode, real, shutter, rec-start, rec-stop, done), made by tools/make-sounds.py
├── reference/          ← your reference photos + measurements.txt (numbers from the measured drawing)
├── vendor/             ← libraries made by others (three.js, MindAR, mp4-muxer). Don't edit.
└── tools/              ← helper scripts Claude uses (compile card, tests)
```

## Swapping things
| What | How |
|---|---|
| **Scan card** | Send Claude your card image → it compiles a new `assets/targets/card.mind` and updates `CARD` in `js/config.js` |
| **Intro motifs** | Replace `assets/intro/motif-*.png` (square, transparent PNG, about 512 px) with the same names |
| **Intro sound** | Replace `assets/sounds/intro.mp3` (same name, under 100 KB) |
| **App sounds** | Replace any file in `assets/sounds/` (same name), change `SOUNDS` in `js/config.js`, or edit + run `python3 tools/make-sounds.py` (gamelan set, one pelog-like scale) |
| **How parts separate (Animate)** | `RECIPES` in `js/animate.js` (one per model: which part moves where, in metres). Exact cuts + lids: `js/solid-cut.js` |
| **Animate colours** | `PAL` + `RULES` at the top of `js/animate.js` (Teal pastel palette: part name → colour; shading + edge lines in `shadePoster` / `addEdges`) |
| **The 3D facade** | `js/models/facade.js`: `PARAMS` at the top (bay positions, heights, roof, colours). `towerForward` (how far the towers stand in front of the wings) is an ESTIMATE: one number to change |
| **Snap (photo / video)** | `SNAP` in `js/config.js`: video length (15 s hold, `maxHandsFree` 30 s hands-free), timer (3 s), photo / video width, fps. The frame drawing is in `js/snap-frame.js` |
| **Facade size / distance** | `EXPLORE` in `js/config.js` (visitors can pinch it up to ×4: `ZOOM_MAX` in `js/explore-scene.js`) |
| **Float / Floor** | `FLOAT_LIFT` (0.4 m), `FLOAT_BOB`, `FLOOR_HEIGHT` (2.5 m), `FLOOR_PUSH` (0.9 m) at the top of `js/element-view.js` |
| **Dot positions** | Open the live link with `?edit&skip` at the end → tap the 3D facade → copy the `anchor: [x, y, z]` numbers (facade metres) into `js/elements.js`. Check them on `?models=facade` |
| **Label texts + arrows** | `labels` in `js/elements.js` (marked DRAFT): `title`, `text` (1 short line, about 35 characters), `point` = where the line touches the model (metres on the model: x from the centre line, y = height above the model's floor, z = towards you; check them with `?models&labels`) . Left/right is chosen automatically so labels never overlap; with no room they become numbered markers + a list |
| **Arch types** | `types` under Arches in `js/elements.js` (frame order: top-left, top-right, bottom-centre) |

## Testing links
- `?mode=room`: force room AR (Android) · `?mode=gyro`: force gyro mode
- `?skip`: jump straight to the facade (no card) · `?edit`: tap the facade to read 3D dot anchors (dots don't open in edit mode)
- `?models`: model preview page (each model alone + your reference photos). `?models=dome` opens one model, `&labels` shows the labels, `?models=facade` = the full facade with its dots
- `?style`: style preview page (A+, A++, A and **Teal pastel**)
- `?debug`: small on-screen log (taps, floor, "camera-access: yes/no", video encoder, frames, file length, size, fps) for testing on a real phone
- `?rec=mr`: force the built-in video recorder (MediaRecorder) instead of WebCodecs
- `?debug&skip&fakeroom`: pretend room AR without camera-access (tests the Snap fallbacks on a computer); `&fakeroom=cam` = with camera-access (uses the room-AR copy path); `&fakeroom=fail` = every capture fails · `?camflip`: flip the room-AR camera picture in Snap photos (only if it comes out upside down on a phone)

## Card design tips (for MindAR scanning)
A6 or bigger at 300 dpi · lots of small details and sharp edges · high contrast · asymmetric (no mirror symmetry or repeating patterns) · matte paper · keep it flat and well lit.

## 3D models (built in code)
Each model is one file in `js/models/` (`arch-horseshoe.js`, `arch-pointed.js`, `arch-rounded.js`, `tower.js`, `dome.js`, `pilaster.js`, `brick.js`, and `facade.js` = the full facade).
- At the top of each file: `VERSION` (e.g. `v1`) and a **`PARAMS` box with all sizes (metres) and colours**. Change a number → the model changes.
- Shared colours (brick mix, mortar, plaster, white dome…) are in `COLORS` in `js/models/common.js`.
- Every model is split into **named parts** (e.g. `drum`, `onionDome`, `pierLeft/chhatri/roof`). Open `?models` → **Parts** to see them.
- Sizes come from the measured drawing: `reference/measurements.txt` (numbers only; the drawing itself is not in this project).
- The tower (`tower.js`, v3) uses face names N, NW, NE, E, SE, S, SW, W (N = street, E = outer side, W = front wing / verandah). `build(PARAMS, { mirror: true })` gives the left tower (or `buildModel("tower", { mirror: true })`).
- Real size in metres, so human scale in Phase D is correct. Each model stays well under 2 MB (they are a few KB of code) and under 30,000 triangles.

## The full 3D facade (Explore)
- `js/models/facade.js` (Facade v1) builds the whole front, tower to tower (about 77.7 m wide, 29.4 m tall at the spires), from the element models plus simple parts made only here (pinnacle bays, walls, verandah corridors, cornice, balustrade parapet, hip roof, plain sides/back, stone base board).
- **Light version for phones:** the models are built with fewer curve segments (`withDetail` in `common.js`) and merged into one mesh per material: about 80,000 triangles and 39 draw calls for the whole facade. The element view still shows the FULL models.
- The 5 tappable elements stay separate ("heroes"): tapping a dot lifts that element out of the facade into the element view; Back puts it back.
- The facade is built in small steps in the background after the card animation, so the intro never stutters.
- Shown 1.5 m wide in AR (`EXPLORE.facadeWidth` in `js/config.js`).

## Animate + free scale (element view, Phase D1)
- **Animate:** every part gets a flat poster colour (palette), the parts pop apart with a bounce and the model spins slowly. **Assemble** puts them back exactly with the real colours. Labels hide while animated. Sounds: a gamelan / bonang set (dot, lift, pop, landing notes, kenong, gong, kentongan shutter, record start/stop, 5 / 5 flourish); the speaker button mutes all sounds (remembered on the phone).
- **Free scale:** pinch from very small up to **real size** (1 : 1, it snaps there and vibrates on Android). A big model stands on the floor and grows upwards (no spin while standing). The chip under the title shows the scale. Reset = start size.

## Snap: photo + video (Phase D2)
- The camera button (bottom right) opens **Snap mode**: the A+ frame shows, everything else hides. **Tap** the shutter = photo, **hold** = video (max 15 s, silent, MP4 or WebM), **3s** = timer, the sparkle button = Animate / Assemble. Preview: Save · Share · Retake.
- The photo contains only the camera picture + the 3D model + the frame (no dots, labels or buttons).
- Room AR (Android): uses Chrome's "camera-access" if the phone allows it. If not: use the phone's screenshot, or "Switch to camera mode for the photo" → "Back to room AR".
