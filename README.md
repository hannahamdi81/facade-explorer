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
├── js/intro.js         ← card scanning + "comes alive" animation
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
| **Facade photo** | Replace `assets/images/facade.jpg` (same name) |
| **Info text** | Edit `js/elements.js` (marked DRAFT) |

## Card design tips (for MindAR scanning)
A6 or bigger at 300 dpi · lots of small details and sharp edges · high contrast · asymmetric (no mirror symmetry or repeating patterns) · matte paper · keep it flat and well lit.

## SketchUp → models
- **.glb** via the free "glTF Exporter" extension (Extension Warehouse); otherwise **.dae** and Claude converts it.
- **≤ 2 MB per model** (5 MB max), all models ≤ 10 MB, about 50,000 triangles or fewer, textures ≤ 1024 px.
- Metres, real size, origin at the bottom centre.
- Keep important parts as **separate named groups** (for labels and the "parts separating" animation).
- Purge unused items before exporting.
