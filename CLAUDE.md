# Facade Explorer: notes for Claude

## Project
- Web AR prototype about the facade of **Muzium Tekstil Negara, Kuala Lumpur**, for an Architectural Photography exhibition. Visitors scan a QR code and open it in their phone browser (no app). Test phone: Android.
- The user is an architecture student and a **beginner at coding and GitHub**. Explain each step simply, work in small phases, and **ask before big decisions**.
- Phases: 1 facade + hotspots + 3D/info · 2 scan-the-card start + live facade animation · 3 ANIMATE, place-on-floor AR, photo capture, progress · 4 Android testing, GitHub Pages, QR code.

## Tech
- Static HTML/CSS/JS, hosted on GitHub Pages. `<model-viewer>` 4.0.0 for 3D + AR; MindAR.js for card scanning (Phase 2).
- Visitor content (info text, hotspot positions, model paths) lives in `js/elements.js`.
- Keep models light: under about 2–3 MB per .glb. Design colours are in `:root` in `css/style.css`.

## RULE: progress log
- At the **END of every session**, update `PROGRESS.md`. Keep its exact headings, use simple English and keep it short. Newest session goes first in the Session log.
- When the user says **"update progress"**, update `PROGRESS.md`, then show the **whole file** in chat in one copyable block.
