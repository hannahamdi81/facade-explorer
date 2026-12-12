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
├── js/elements.js      ← ✏️ the 5 elements: info text (DRAFT), dot positions, models
├── js/main.js          ← the order of the experience + buttons
├── js/intro.js         ← A: card scanning + "comes alive" animation
├── js/explore-scene.js ← B: floating facade, dots, name labels
├── js/world-room.js    ← B: room AR on Android (floor, 📍 Move)
├── js/world-gyro.js    ← B: gyro AR on iPhone / fallback (🔄 Recenter)
├── js/device.js        ← picks room AR or gyro automatically
├── js/element-view.js  ← C: 3D model view, 3-arch frame, fading
├── js/models/          ← ✏️ the 3D models, BUILT IN CODE (one file per model, see below)
├── js/model-preview.js ← the ?models page: view each model next to its reference photos
├── js/labels2d.js     ← C: flat labels + leader lines (never overlapping)
├── js/ui-paint.js     ← A+ Sunburst decorations for canvas-drawn dots, tags, frame
├── js/style-preview.js ← ?style page: style variants A+ / A++ / A
├── js/gestures.js      ← C: drag / pinch / two-finger move / twist
├── assets/
│   ├── images/         ← facade.jpg, card-placeholder.png
│   ├── targets/        ← card.mind (the scanner's memory of the card)
│   ├── intro/          ← motif-1 … motif-6 (textile-style graphics, transparent PNG)
│   └── sounds/         ← intro.mp3
├── reference/          ← your reference photos + measurements.txt (numbers from the measured drawing)
├── vendor/             ← libraries made by others (three.js, MindAR). Don't edit.
└── tools/              ← helper scripts Claude uses (compile card, tests)
```

## Swapping things
| What | How |
|---|---|
| **Scan card** | Send Claude your card image → it compiles a new `assets/targets/card.mind` and updates `CARD` in `js/config.js` |
| **Intro motifs** | Replace `assets/intro/motif-*.png` (square, transparent PNG, about 512 px) with the same names |
| **Intro sound** | Replace `assets/sounds/intro.mp3` (same name, under 100 KB) |
| **Facade photo** | Replace `assets/images/facade.jpg` (same name), or use a cut-out PNG (below) |
| **Facade size / distance** | `EXPLORE` in `js/config.js` |
| **Dot positions** | Open the live link with `?edit&skip` at the end → tap the floating facade → copy the `hotspot: { x, y }` numbers into `js/elements.js` |
| **Label texts + arrows** | `labels` in `js/elements.js` (marked DRAFT): `title`, `text` (1 short line, about 35 characters), `point` = where the line touches the model (metres on the model: x from the centre line, y = height above the model's floor, z = towards you; check them with `?models&labels`) . Left/right is chosen automatically so labels never overlap; with no room they become numbered markers + a list |
| **Arch types** | `types` under Arches in `js/elements.js` (frame order: top-left, top-right, bottom-centre) |

## Cut-out facade PNG (transparent background)
- **Size:** about **2048 px wide** (max 2560), height as the building needs. **Under 1.5 MB** (compress at tinypng.com).
- **PNG-24 with transparency**: delete the sky and surroundings, crop tight around the building.
- Straight-on view (correct the perspective first) so the dots line up.
- Save as `assets/images/facade.png`, then change `EXPLORE.facadeImage` in `js/config.js` and re-place the dots with `?edit&skip`.

## Testing links
- `?mode=room`: force room AR (Android) · `?mode=gyro`: force gyro mode
- `?skip`: jump straight to the facade (no card) · `?edit`: tap the facade to read dot positions (dots don't open in edit mode)
- `?models`: model preview page (each model alone + your reference photos). `?models=dome` opens one model, `&labels` shows the labels
- `?style`: style preview page (the 2 style options to choose from)
- `?debug`: small on-screen log (taps, floor) for testing on a real phone

## Card design tips (for MindAR scanning)
A6 or bigger at 300 dpi · lots of small details and sharp edges · high contrast · asymmetric (no mirror symmetry or repeating patterns) · matte paper · keep it flat and well lit.

## 3D models (built in code)
Each model is one file in `js/models/` (`arch-horseshoe.js`, `arch-pointed.js`, `arch-rounded.js`, `tower.js`, `dome.js`, `pilaster.js`, `brick.js`).
- At the top of each file: `VERSION` (e.g. `v1`) and a **`PARAMS` box with all sizes (metres) and colours**. Change a number → the model changes.
- Shared colours (brick mix, mortar, plaster, white dome…) are in `COLORS` in `js/models/common.js`.
- Every model is split into **named parts** (e.g. `drum`, `onionDome`, `pierLeft/chhatri/roof`). Open `?models` → **Parts** to see them.
- Sizes come from the measured drawing: `reference/measurements.txt` (numbers only; the drawing itself is not in this project).
- The tower (`tower.js`, v3) uses face names N, NW, NE, E, SE, S, SW, W (N = street, E = outer side, W = front wing / verandah). `build(PARAMS, { mirror: true })` gives the left tower (or `buildModel("tower", { mirror: true })`).
- Real size in metres, so human scale in Phase D is correct. Each model stays well under 2 MB (they are a few KB of code) and under 30,000 triangles.
