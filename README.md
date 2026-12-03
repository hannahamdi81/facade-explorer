# Facade Explorer: Muzium Tekstil Negara (Web AR)

The whole experience happens **inside the AR camera view**. Visitors scan a QR code, the camera opens, they scan the printed card, and the card comes alive.
Live: https://hannahamdi81.github.io/facade-explorer/

## Folder map
```
facade-explorer/
├── index.html          ← the camera screen + floating buttons
├── css/style.css       ← colours, fonts, glowing AR buttons
├── js/config.js        ← ✏️ CARD (scan target), intro motifs, sounds
├── js/elements.js      ← ✏️ the 5 elements: info text (DRAFT), dot positions, models
├── js/main.js          ← the order of the experience + buttons
├── js/intro.js         ← A: card scanning + "comes alive" animation
├── js/explore-scene.js ← B: floating facade, dots, name labels
├── js/world-room.js    ← B: room AR on Android (floor, 📍 Move)
├── js/world-gyro.js    ← B: gyro AR on iPhone / fallback (🔄 Recenter)
├── js/device.js        ← picks room AR or gyro automatically
├── js/element-view.js  ← C: 3D model view, arches 2 × 2 grid, fading
├── js/infographic.js   ← C: floating labels + arrows
├── js/gestures.js      ← C: drag / pinch / two-finger move / twist
├── assets/
│   ├── images/         ← facade.jpg, card-placeholder.png
│   ├── targets/        ← card.mind (the scanner's memory of the card)
│   ├── intro/          ← motif-1 … motif-6 (textile-style graphics, transparent PNG)
│   ├── models/         ← 3D models (.glb)
│   └── sounds/         ← intro.mp3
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
| **Label texts + arrows** | `labels` in `js/elements.js` (marked DRAFT): `title`, `text` (1 short sentence), `point` = where the arrow touches the model (metres on the model, 0,0,0 = bottom centre), `offset` = only its left/right sign is used (cards stack above/below the model automatically so they stay readable) |
| **Arch types** | `types` under Arches in `js/elements.js` (grid order: top-left, top-right, bottom-left, bottom-right) |

## Cut-out facade PNG (transparent background)
- **Size:** about **2048 px wide** (max 2560), height as the building needs. **Under 1.5 MB** (compress at tinypng.com).
- **PNG-24 with transparency**: delete the sky and surroundings, crop tight around the building.
- Straight-on view (correct the perspective first) so the dots line up.
- Save as `assets/images/facade.png`, then change `EXPLORE.facadeImage` in `js/config.js` and re-place the dots with `?edit&skip`.

## Testing links
- `?mode=room`: force room AR (Android) · `?mode=gyro`: force gyro mode
- `?skip`: jump straight to the facade (no card) · `?edit`: tap the facade to read dot positions (dots don't open in edit mode)
- `?debug`: small on-screen log (taps, floor) for testing on a real phone

## Card design tips (for MindAR scanning)
A6 or bigger at 300 dpi · lots of small details and sharp edges · high contrast · asymmetric (no mirror symmetry or repeating patterns) · matte paper · keep it flat and well lit.

## SketchUp → models
- **.glb** via the free "glTF Exporter" extension (Extension Warehouse); otherwise **.dae** and Claude converts it.
- **≤ 2 MB per model** (5 MB max), all models ≤ 10 MB, about 50,000 triangles or fewer, textures ≤ 1024 px.
- Metres, real size, origin at the bottom centre.
- Keep important parts as **separate named groups** (for labels and the "parts separating" animation).
- Purge unused items before exporting.
