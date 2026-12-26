# Facade Explorer: Muzium Tekstil Negara (Web AR)

The whole experience happens **inside the AR camera view**. Visitors scan a QR code, the camera opens, they scan the printed card, and the card comes alive.
Live: https://hannahamdi81.github.io/facade-explorer/

## Folder map
```
facade-explorer/
├── index.html          ← the camera screen + floating buttons
├── sw.js               ← keeps a copy of the app on the phone (fast second visit, works offline)
├── version.json        ← the app's version + file list (made by tools/stamp-version.js: run before every push)
├── CONTENT-TEMPLATE.md ← ✏️ fill-in sheet: every label, its DRAFT text and its length limit
├── css/style.css       ← ✏️ the look (A+ shapes in the card colours): palette + fonts at the top
├── css/fonts.css       ← the fonts stored in assets/fonts/ (free, open licence)
├── js/content.js       ← ✏️ ALL THE WORDS: element names, label cards, buttons, hints, messages (one file)
├── js/config.js        ← ✏️ CARD (scan target, USE_CARD), intro motifs + colours, sounds
├── js/elements.js      ← the 5 elements, technical part: dot anchors (3D points), arrow points, colours, models
├── js/boot.js          ← runs first: in-app browser card, version check, loading % in the Start button, saved copy
├── js/main.js          ← the order of the experience + buttons
├── js/intro.js         ← A: Start tap, card scanning + the 3D pop-up animation (place on the screen, turning, motifs, glitter, sounds)
├── js/scanner.js       ← A: finds the card (MindAR), warms up before the tap, switches off completely afterwards
├── js/camera.js        ← ONE camera for the scan and Explore
├── js/motion.js        ← the phone's motion sensors (permission, which way it is turned)
├── js/gl-care.js       ← graphics memory: give it back, "Tap to continue" if the phone takes it away, Restart
├── js/popup-box.js    ← A: the 3D pop-up box (frame, sun, rays, clouds, border step, title, light + shadows)
├── js/explore-scene.js ← B: the floating 3D facade, fading, the tappable elements
├── js/facade-dots.js   ← B: the 5 numbered dots on the 3D facade (also used by ?models)
├── js/world-room.js    ← B: room AR on Android
├── js/world-gyro.js    ← B: camera mode on iPhone / fallback
├── js/follow-rig.js    ← B: the model follows the phone (always in the middle of the screen)
├── js/device.js        ← picks room AR or gyro automatically
├── js/element-view.js  ← C: 3D model view, lift-out / put-back, 3-arch frame
├── js/models/          ← ✏️ the 3D models, BUILT IN CODE (one file per model + the full facade, see below)
├── js/model-preview.js ← the ?models page: view each model next to its reference photos
├── js/labels3d.js     ← C: 3D label cards + lines + dots, fixed onto the model
├── js/ui-paint.js     ← A+ Sunburst decorations for canvas-drawn dots, tags, frame
├── js/style-preview.js ← ?style page: Card colours (now) + older variants A+ / A++ / A
├── js/gestures.js      ← C: drag (turn) / pinch (zoom)
├── js/animate.js       ← D: Animate (poster colours, parts pop apart, spin) + Assemble
├── js/sound.js         ← sound effects (Web Audio, no overlaps, throttled landing notes) + the mute button (remembered)
├── js/snap.js          ← D: Snap mode (photo / video, timer, preview, Save / Share, room-AR fallbacks)
├── js/snap-frame.js    ← D: draws the A+ photo frame (caption: element name, museum, date)
├── js/offscreen-capture.js ← D: room AR photo/video copy (hidden picture inside each AR frame + read pixels)
├── js/video-writer.js  ← D: makes the Snap video file (WebCodecs H.264 + mp4-muxer; built-in recorder as fallback)
├── js/audio-mix.js, tap-worklet.js, audio-encoder.js, mic.js  ← G2: the sound of Snap videos (app sounds + music + voices)
├── assets/
│   ├── card/           ← YOUR card: card.png, card.mind (the scanner's memory) + card.mind.gz (the same, zipped: the only file phones download), facade cut-out for the sign
│   ├── images/         ← card-placeholder.png (the old test card)
│   ├── targets/        ← card.mind (the scanner's memory of the placeholder card)
│   ├── intro/          ← motif-1 … motif-6 (textile-style graphics, transparent PNG) + title-shapes.json (outlines of the title words, not a font)
│   └── sounds/         ← intro.mp3 + the gamelan set (burst, sparkle, title, dot, lift, pop, land, click, shutter, rec-start, rec-stop, done), made by tools/make-sounds.py + music.mp3 made by tools/make-music.py
├── reference/          ← your reference photos + measurements.txt (numbers from the measured drawing)
├── vendor/             ← libraries made by others (three.js, MindAR, mp4-muxer, aac-encoder). Don't edit.
├── cards/inbox/        ← put a new card picture here, then run node tools/new-card.js (never published)
├── cards/report/       ← scan report + cut-out check + test video (never published)
├── print/              ← the 4R stand sign (PDF + PNG), made by tools/make-sign.js (not published: it has your drawing)
└── tools/              ← helper scripts Claude uses (new card, sign, version stamp, tests)
```

## Swapping things
| What | How |
|---|---|
| **Scan card** | See **New card** below (one command) |
| **Words (labels, names, buttons)** | `js/content.js` only. Fill-in sheet with limits: `CONTENT-TEMPLATE.md`. Check: `node tools/test-content.js` |
| **Intro motifs** | Replace `assets/intro/motif-*.png` (square, transparent PNG, 256 px, under about 10 KB each: they load before the scan) with the same names |
| **Intro sound** | Replace `assets/sounds/intro.mp3` (same name, under 100 KB) |
| **App sounds** | Replace any file in `assets/sounds/` (same name), change `SOUNDS` in `js/config.js`, or edit + run `python3 tools/make-sounds.py` (gamelan set, one pelog-like scale) |
| **Music** | Loudness: `MUSIC.volume` in `js/config.js`. Tune: edit + run `python3 tools/make-music.py` |
| **How parts separate (Animate)** | `RECIPES` in `js/animate.js` (one per model: which part moves where, in metres). Exact cuts + lids: `js/solid-cut.js` |
| **Animate colours** | `PAL` + `RULES` at the top of `js/animate.js` (Teal pastel palette: part name → colour; shading + edge lines in `shadePoster` / `addEdges`) |
| **The 3D facade** | `js/models/facade.js`: `PARAMS` at the top (bay positions, heights, roof, colours). `towerForward` (how far the towers stand in front of the wings) is an ESTIMATE: one number to change |
| **Snap (photo / video)** | `SNAP` in `js/config.js`: video length (15 s hold, `maxHandsFree` 30 s hands-free), timer (3 s), photo / video width, fps. The frame drawing is in `js/snap-frame.js` |
| **Facade size / distance** | `EXPLORE` in `js/config.js` (visitors can pinch it up to ×4: `ZOOM_MAX` in `js/explore-scene.js`) |
| **Dot positions** | Open the live link with `?edit&skip` at the end → tap the 3D facade → copy the `anchor: [x, y, z]` numbers (facade metres) into `js/elements.js`. Check them on `?models=facade` |
| **Label arrows** | `labels` in `js/elements.js`: `key` (matches the text in `js/content.js`) + `point` = where the line touches the model (metres on the model: x from the centre line, y = height above the model's floor, z = towards you; check them with `?models&labels`). Left/right is chosen automatically (placed once, cards never overlap in the front view) |
| **Intro pop-up** | `INTRO` in `js/config.js`: `section` (A = entrance → right tower, B = close on the tower), `palette` (1 to 4), `boxWidth`, `turn` (how far it turns). Preview without a card: `?popup` (add `&palette=1` … `&palette=4`, `&yaw=35`, `&pitch=20`; drag to turn) |
| **Arch types** | `types` under Arches in `js/elements.js` (frame order: top-left, top-right, bottom-centre) |

## Testing links
- `?mode=room`: force room AR (Android) · `?mode=gyro`: force gyro mode
- `?skip`: jump straight to the facade (no card) · `?edit`: tap the facade to read 3D dot anchors (dots don't open in edit mode)
- `?models`: model preview page (each model alone + your reference photos). `?models=dome` opens one model, `&labels` shows the labels, `?models=facade` = the full facade with its dots
- `?style`: style preview page (**Card colours** = the app now, A+, A++, A and Teal pastel)
- `?debug`: small on-screen log (taps, "camera-access: yes/no", video encoder, frames, file length, size, fps) for testing on a real phone
- `?card=final`: use your card (assets/card/) even before it is published · `?cardmind=…`: another scan file (tests)
- `?sw`: turn the saved copy (service worker) on at localhost (it is always on at the live site) · `?nosw`: off anywhere · `?inapp`: show the "Open in Chrome / Safari" card · `?keepscan`: the scanner stays on (tests; normally it switches off 3 s after the card is found)
- `?rec=mr`: force the built-in video recorder (MediaRecorder) instead of WebCodecs
- `?debug&skip&fakeroom`: pretend room AR without camera-access (tests the Snap fallbacks on a computer); `&fakeroom=cam` = with camera-access (uses the room-AR copy path); `&fakeroom=fail` = every capture fails · `?camflip`: flip the room-AR camera picture in Snap photos (only if it comes out upside down on a phone)

## New card (one command)
1. Put the new card picture in `cards/inbox/` (PNG is best; JPG / WebP work too).
2. Run `node tools/new-card.js` (or ask Claude: "compile the new card"). It needs no web server.
3. It copies the picture to `assets/card/card.png`, compiles `card.mind` + `card.mind.gz` from a copy 500 px wide (small and quick to download; if the scan report is not GOOD it tries 700, then 900 px), reads the QR (is it the live link?), cuts out the drawn facade for the stand sign (if that fails it only warns: the 3D pop-up does not use the card picture), updates the card size in `js/config.js`, makes a pretend-camera video and runs the scan tests (straight, tilted, far, dim, covered, with and without the QR).
4. Read `cards/report/scan-report.md` (good / OK / poor + why) and check the cut line in `cards/report/cutout-check.png`.
5. Try it with `?card=final`. The live site switches to it when `USE_CARD = "final"` in `js/config.js` and `assets/card/` is no longer in `.gitignore` (done: your card is live).

Card design tips (for MindAR scanning): lots of small details and sharp edges · high contrast · few repeating patterns · few empty areas · matte paper · keep it flat and well lit.

## Editing the words
- **The label texts are final as they are (2026-12-26).** The word DRAFT in the files below has no effect on the app.
- Every word visitors see is in `js/content.js` (a note at the top explains how to edit safely). Everything is in English; `{ en: "…" }` = an instruction, shown big.
- `CONTENT-TEMPLATE.md` lists every label with its DRAFT text and how much room is left on the card.
- `node tools/test-content.js` checks with the real card font that every title fits on one line, every text on two lines, every name in its dot tag. When all texts are checked, set `FINAL_CONTENT = true`: then the test also fails if anything is still marked `draft: true`.

## Stand sign (4R)
(Not used any more. The tool stopped working when the Malay texts were removed on 2026-12-26.)
`node tools/make-sign.js` → `print/sign-4r.pdf` (102 × 152 mm) + `print/sign-4r.png` (300 dpi): your facade drawing, a big QR to the live link, "Muzium Tekstil Negara" and 3 steps in Bahasa Melayu + English (the words come from `js/content.js`). Headline font: Playfair Display (OFL, `tools/sign/fonts/`).

## Saved copy, updates, loading screen
- The first visit saves the app on the phone (`sw.js`); the next visit loads from the phone, even with no signal.
- Every visit asks `version.json` (2.5 s at most) whether there is a new version; if yes, the saved copy is thrown away and the page reloads once.
- **Before every push:** `node tools/stamp-version.js` (new version number). `node tools/test-version.js` fails if you forgot.
- The steps show at once; the Start button shows "Loading… %" while the files download and the scanner warms up. The app is saved on the phone only after Explore has opened, never during the scan. Restart loads the page again (clean memory). Links opened inside WhatsApp / Instagram / Facebook / TikTok … show an "Open in Chrome or Safari" card (Copy link, and "Open in Chrome" on Android).

## 3D models (built in code)
Each model is one file in `js/models/` (`arch-horseshoe.js`, `arch-pointed.js`, `arch-rounded.js`, `tower.js`, `dome.js`, `pilaster.js`, `brick.js`, and `facade.js` = the full facade).
- At the top of each file: `VERSION` (e.g. `v1`) and a **`PARAMS` box with all sizes (metres) and colours**. Change a number → the model changes.
- Shared colours (brick mix, mortar, plaster, white dome…) are in `COLORS` in `js/models/common.js`.
- Every model is split into **named parts** (e.g. `drum`, `onionDome`, `pierLeft/chhatri/roof`). Open `?models` → **Parts** to see them.
- Sizes come from the measured drawing: `reference/measurements.txt` (numbers only; the drawing itself is not in this project).
- The tower (`tower.js`, v3) uses face names N, NW, NE, E, SE, S, SW, W (N = street, E = outer side, W = front wing / verandah). `build(PARAMS, { mirror: true })` gives the left tower (or `buildModel("tower", { mirror: true })`).
- Real size in metres (the AR views shrink them to fit the screen). Each model stays well under 2 MB (they are a few KB of code) and under 30,000 triangles.

## The full 3D facade (Explore)
- `js/models/facade.js` (Facade v1) builds the whole front, tower to tower (about 77.7 m wide, 29.4 m tall at the spires), from the element models plus simple parts made only here (pinnacle bays, walls, verandah corridors, cornice, balustrade parapet, hip roof, plain sides/back, stone base board).
- **Light version for phones:** the models are built with fewer curve segments (`withDetail` in `common.js`) and merged into one mesh per material: about 80,000 triangles and 39 draw calls for the whole facade. The element view still shows the FULL models.
- The 5 tappable elements stay separate ("heroes"): tapping a dot lifts that element out of the facade into the element view; Back puts it back.
- The facade is built in small steps in the background after the card animation, so the intro never stutters.
- Shown 1.5 m wide in AR (`EXPLORE.facadeWidth` in `js/config.js`).

## Animate (element view, Phase D1)
- **Animate:** every part gets a flat poster colour (palette), the parts pop apart with a bounce and the model spins slowly. **Assemble** puts them back exactly with the real colours. Labels hide while animated. Sounds: a gamelan / bonang set (dot, lift, pop, landing notes, kenong, gong, kentongan shutter, record start/stop, 5 / 5 flourish); the speaker button mutes all sounds (remembered on the phone).
- **Calm gestures:** drag = turn, pinch = zoom (0.5 × to 3 ×). The model floats still in front of you (no floor, no Move, no real size).

## Snap: photo + video (Phase D2)
- The camera button (bottom right) opens **Snap mode**: the A+ frame shows, everything else hides. **Tap** the shutter = photo, **hold** = video (max 15 s, silent, MP4 or WebM), **3s** = timer, the sparkle button = Animate / Assemble. Preview: Save · Share · Retake.
- The photo contains only the camera picture + the 3D model + the frame (no dots, labels or buttons).
- Room AR (Android): uses Chrome's "camera-access" if the phone allows it. If not: use the phone's screenshot, or "Switch to camera mode for the photo" → "Back to room AR".

## Copyright
Copyright (c) 2026 Hanna Hamdi. All rights reserved. No copying, changing, selling or public use without written permission: see [`LICENSE`](LICENSE).
This does not cover other people's work (libraries, fonts, the title letters, the museum's name and building): see [`THIRD-PARTY.md`](THIRD-PARTY.md).
