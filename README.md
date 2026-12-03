# Facade Explorer: Muzium Tekstil Negara (Web AR prototype)

## Folder map
```
facade-explorer/
├── index.html            ← the page (screens + buttons)
├── css/style.css         ← colours, fonts, button shapes
├── js/elements.js        ← ✏️ YOUR CONTENT: info text, hotspot positions, model paths
├── js/app.js             ← how the app behaves (you rarely need to touch this)
└── assets/
    ├── images/           ← facade photo (+ scan card image in Phase 2)
    ├── models/           ← arch.glb, tower.glb, dome.glb, pilaster.glb, brick.glb
    └── sounds/           ← intro + animate sounds (Phase 2–3)
```

## Replacing the placeholders
| What | Put it here | Then |
|---|---|---|
| Facade photo | `assets/images/facade.jpg` (landscape or 4:3, about 1600 px wide, under 500 KB) | In `js/elements.js` change `FACADE_IMAGE` to `"assets/images/facade.jpg"` |
| 3D models | `assets/models/` with the **same names** (`arch.glb` …) | Nothing else needed. Keep each under about 2–3 MB |
| Info text | `js/elements.js` → `style`, `material`, `func` | Keep each to 1–2 short sentences |
| Hotspot positions | `js/elements.js` → `hotspot: { x, y }` | Open the site with `?edit` at the end of the address and tap the photo to read off x / y |

## Model tips (SketchUp → .glb)
- Model in **metres** at real size (needed for life-size AR in Phase 3).
- Delete hidden geometry and people/trees; purge unused materials and components.
- Use small textures (1024 px max), or plain colours.
- If SketchUp can only export .dae / .fbx, send the file and it can be converted to .glb.

## Draft facts
The info text is a **draft**. Please check it against your own sources.
