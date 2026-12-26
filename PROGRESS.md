# Facade AR – Progress Log

## Current status
- **New plan (after lecturer feedback):** everything happens inside the AR camera view. 5 phases:
  - **A. Card intro** (20%): ✅ done
  - **B. Explore the facade in the room** (25%): ✅ done (room AR works on your Oppo; now no Move: the facade floats in front at once)
  - **C. Element view + 3D infographic + gestures** (25%): ✅ done (works on your Oppo, used in the F1 test)
  - **C2. Real models, built in code** (part of C): ✅ v1 done; Pilaster now v2
  - **Feedback part 1** (UI style, labels, Pilaster): ✅ done (new style = Option A "Cream poster")
  - **Feedback part 2** (graphic style, Arches v2, Tower v2, markers): ✅ done (style = **A+ Sunburst**)
  - **Prompt 2: full 3D facade** (replaces the photo): ✅ Facade v1 done (works on your Oppo, used in the F1 test)
  - **D. ANIMATE + SNAP photo** (20%): ✅ done (D1 Animate, D2 Snap photo/video), confirmed on your Oppo in F1 / F2
  - **Feedback round 3:** ✅ F1 done and confirmed on your Oppo (video fix, hands-free, no tilt, facade pinch) · ✅ F2 done and confirmed (solid pieces) · ✅ G1 done and confirmed on your Oppo (Teal pastel Animate colours + gamelan sounds, no changes) · ✅ **G2** (sound in Snap videos, gamelan music, mic button): published 2026-12-26, waiting for your test on real phones · ✅ **Calm & still** done and confirmed on your Oppo (all OK)
  - **E. Real content + exhibition ready** (10%): ✅ **E1** done (your card + pop-up intro, all words in one file, loading screen, saved copy + updates, in-app browser card). Your card is **published** (2026-12-20). ✅ **E2** done and **confirmed on your Oppo** (smaller labels, Start AR tap, sound, card colours; the flat pop-up is replaced in E3). ✅ **E3** done and **confirmed on your Oppo** (real 3D, portrait pop-up box). Real label texts still to come.
  - **Feedback round 4** (your friends' test): ✅ **Part 1** done and **confirmed on your Oppo + your friend's iPhone** (fast start, no memory leak, no crash). ✅ **Part 2** done (the model follows the phone), published 2026-12-25 and **confirmed on your Oppo + an iPhone** (all OK). ✅ **Part 3** (clear steps, now English only) published 2026-12-26 and **confirmed by you** (all OK). Round 4 is finished.
- **Overall: about 98% done** (real texts are still missing).
- **Model versions** (say e.g. "Dome v2: make the drum taller"):
  - Horseshoe Arch **v3** · Pointed Arch **v3** · Rounded Arch **v3** (v3: the white arch ring is one solid block through the whole wall; looks the same)
  - Octagonal Corner Tower **v3** · Dome **v1** · Pilaster **v2** · Red & White Brick **v1**
  - Full facade **v1** (`?models=facade`)
- **Model preview page:** https://hannahamdi81.github.io/facade-explorer/?models
- **Style:** **A+ shapes in your card colours** (brick red, navy, cream, light red, light navy; Playfair Display headings). Element colours: Arches brick red, Tower navy-blue, Dome light navy, Pilaster light red, Brick deep red. Animate keeps Teal pastel. Older variants at https://hannahamdi81.github.io/facade-explorer/?style
- **Live link:** https://hannahamdi81.github.io/facade-explorer/ (QR code: `qr-code.png`, and the QR on your card)
- **Code on GitHub:** https://github.com/hannahamdi81/facade-explorer
- **Your card:** MTN-kad-AR-scan-target-**v6** (4R, title in the museum's sign font). Scan report: **GOOD**. **Published** 2026-12-23.
- **No stand sign. Visitors scan the QR on AR card v6, then the whole card. Don't redesign the card or make a sign unless Hanna asks.**

## Done so far
- ✅ **Instructions anyone can understand (round 4, part 3; English only, published and **confirmed by you, all OK**, 2026-12-26):** one line of big English text. Start panel with 2 steps and drawings, your faint card in the scan frame, a tip after 8 s ("Scan the whole card, not just the QR"), "Card found!" with a tick and a short vibration (Android), "You can move away from the card now" when the card is no longer needed. Tips come one at a time, once per visit, and go away when done or after 6 s. Camera help has its own steps for iPhone (Safari) and Android (Chrome).
- ✅ **Intro, step 1 (E3, faster in round 4):** the steps show at once, the button counts the % → **Mula / Start** (your tap turns the sound on) → the camera opens → scan the card → your card opens into a **deep, portrait 3D box** (same shape as the card) and floats up to fill the phone screen, near or far from the card. Inside: songket wall, sun with rays, 4 clouds, the **real 3D building** from the entrance bay to the right tower and dome, a songket step, and the thick 3D title in the museum's sign font. One slow turn into place, then the building stays still. Move the phone and the box turns, so you see its sides. Motifs, ribbons, glitter and the gamelan sounds are kept. About 3 seconds after the card is found the scanner switches off: you can walk away from the card, and the box turns with the phone's motion sensors. "Explore the Facade" frees the pop-up's memory.
- ✅ **Your card as the scan target** (E1): compiled, QR checked (opens the live link), scan report GOOD. `node tools/new-card.js` swaps in a new card with one command.
- ✅ **All words in one file** (E1): `js/content.js` (names, labels, buttons, messages) + `CONTENT-TEMPLATE.md` (fill-in sheet with limits) + a test that fails if a text is too long (and, after "final content", if anything is still a draft).
- ✅ **Exhibition ready** (E1): the app is saved on the phone once Explore has opened (second visit fast, even with no signal); a new version is picked up on the next visit; inside WhatsApp / Instagram / Facebook / TikTok … an "Open in Chrome or Safari" card (Copy link, Open in Chrome on Android).
- ✅ A friendly "Camera needed" message with Try again, if the camera is blocked.
- ✅ **Explore, step 2:** "Explore the Facade" plays the intro sound and picks the AR mode by itself:
  - **Room AR (Android):** the facade appears in the middle of the screen at once (no floor finding) and follows the phone, also when you walk.
  - **Camera mode (iPhone + Android fallback):** the camera picture behind, the facade follows the phone when you turn or tilt it.
  - If room AR can't start on Android → gyro mode + a friendly "Install Google Play Services for AR" card (Open Play Store / Try room AR again).
- ✅ **Full 3D facade** (replaces the photo): both towers + domes, the entrance bay, all arcades on both floors, pinnacle bays, real 3D verandahs (the tower doors sit at the end of each verandah), cornice, balustrade parapet, hip roof, stone base. 1.5 m wide in AR. Light version for phones: about 80,000 triangles, 39 draw calls.
- ✅ 5 numbered pulsing dots ON the 3D elements, with big, easy tap areas; they keep a minimum size when the facade is far away.
- ✅ **Lift-out:** tap a dot → that element lifts out of the facade and grows into the element view while the facade fades; Back = the exact reverse, then the dot turns green.
- ✅ **Element view, steps 3–4:** tap a dot → the facade fades, and the element's 3D model floats in front of you, still (no bob, no drift). **3D labels:** small flat cards, about 1/5 of the screen wide (short title + 2 short lines, DRAFT text) left and right of the model, each with a thin line to a small dot on its part. They are part of the model, like signs stuck onto it: they turn and zoom with it and never move by themselves; the back of each card is readable too. Gestures: drag = turn, pinch = zoom (0.5 × to 3 ×). ← Back → facade returns, dot turns green ✓, progress x / 5 (🎉 at 5 / 5).
- ✅ **Arches:** a songket-style frame with 3 arches (Horseshoe + Pointed on top, Rounded below) → tap one: it comes forward and grows, and the other 2 arches, their name tags and the frame disappear → All arches brings them back.
- ✅ **Arches v2:** the grey floor slab and grey back wall are gone; the back is open, like Pilaster and Brick.
- ✅ **Tower v3:** openings face by face, as on the real tower. Only the 5 free faces have arches: ground tier = 5 blind pointed arches; first floor = 3 round arches at one level on the front faces (deep recesses with a small lattice window at the back) + 2 open spiral-stair openings on the outer side that step up above the sloping white band; the 2 faces joined to the building are plain; the verandah face (W) is white plaster with the ground-floor gate (star grille) and the first-floor door (4 panels, keyhole fanlight). Jali windows on all 8 faces. The stair was on the wrong (mirrored) side in v2: fixed. A `mirror` option makes the left tower.
- ✅ (old) **Tower v2:** the spiral stair shows on the middle tier: on the left and front-left faces the openings are short and step up (with small balustrades), and a sloping white band rises between them, as in your photos. 2 new tower photos on `?models`.
- ✅ **Real 3D models, built in code** from your measured drawing and photos, at real size in metres, with red brick + white plaster bands, mouldings, cornices, capitals, jali, finials. Each model is split into named parts (for labels and Phase D).
- ✅ **Pilaster v2:** the full entrance bay: main horseshoe entrance arch with fan grille + gate, big pointed window with 3 casements, slim columns, balustrade and tracery, the crown arch with its scalloped (petal) edge; on each pier a small arched opening (ground floor) and a narrow window with columns and a small balcony; chhatris kept.
- ✅ **Card colours (E2)** everywhere: brick red main buttons, cream panels, navy text, lines and hard shadows, light red / light navy accents, navy-blue striped progress bar; Playfair Display headings; the A+ shapes below are kept.
- ✅ **A+ Sunburst graphic layer** everywhere: hard navy offset shadows on buttons and panels, striped button ends, half-suns on the title, progress chip and panels, sparkles by the title and hints, a striped teal progress bar. Element names and label titles are in the element colour with a navy print edge; description text stays dark. Dots have a hard shadow; dot names and arch name tags have a half-sun, coloured name and sparkle; the arch frame has striped top/bottom edges, half-suns and sparkles. Decorations stay inside their own boxes, so they never cover the model, labels, lines or dots.
- ✅ **Base look, Option A "Cream poster"** everywhere: flat cream buttons and panels with thin navy lines, burnt-orange main buttons, teal progress bar, condensed uppercase headings, small mono captions, no glow, no blur, no emojis. Dots, dot names, the arch frame and arch name tags match. Fonts are stored in the project (nothing loads from Google any more).
- ✅ **Model preview page** (`?models`): each model alone, turn and zoom it, show labels, highlight parts, a 1.7 m person for scale, and your reference photos beside it.
- ✅ "x / 5 explored" progress bar, ⟲ Restart = the page loads again (clean memory, 0 / 5, the steps).
- ✅ **Solid pieces (F2):** every Animate piece is now a closed solid block: cuts are exact flat cuts, every open outline gets a flat lid (only shown while apart), the arch wedges are full-depth voussoirs.
- ✅ **Teal pastel Animate colours (G1):** teal walls/brick, mint-white bands, sand arch rings (wedges alternate sand / mint white), soft-teal piers and columns, light-grey capitals/domes/finials, deep-teal iron work. Soft shading (faces at different angles get different tones) and a thin darker edge line on every piece, only while apart.
- ✅ **Gamelan sound set (G1):** soft bonang note on a dot, whoosh + saron run when an element lifts out, bonang double hit on Animate, rising landing notes + low kenong on Assemble, wooden kentongan click for a photo, two bonang notes for video start / stop, a short flourish + gong at 5 / 5. All follow the mute button.
- ✅ **Animate (Phase D1):** in the element view, Animate gives every part a flat poster colour, pops the parts apart with a bounce (tower tiers stack up, dome layers lift, arch rings burst into wedges, pilaster parts step forward, brick layers fan out) and spins slowly. Assemble puts everything back exactly, with the real colours. A mute button (remembered).
- ✅ **Snap (Phase D2):** a camera button (bottom right) opens Snap mode: an A+ frame with the element name, "Muzium Tekstil Negara" and the date; every button, dot and label hides. Tap the shutter = photo, hold = video (up to 15 s, a ring fills), 3 s timer, Animate / Assemble toggle (so a video can show the parts popping apart). Preview: Save, Share (WhatsApp, Instagram…), Retake. In room AR: the camera picture is added if the phone allows it ("camera-access"); if not, a screenshot tip + "Switch to camera mode for the photo" (the model stays in the same place), then back to room AR.
- ✅ **Video fix (F1):** the video file is now made frame by frame (WebCodecs H.264 → a normal MP4 with its full length in the header), so the file is as long as the recording. Phones without it fall back to the built-in recorder automatically.
- ✅ **Hands-free video (F1):** a video-camera button in Snap: tap the shutter = start, tap again = stop (up to 30 s). Works with the 3 s timer. Animate can be switched while recording.
- ✅ **The model follows the phone (round 4, part 2):** the facade and the element model glide with the phone and are always in the middle of the screen, in both modes. No bounce, no flip at the floor or ceiling, completely still when the phone is still. It stays upright; if you tilt the phone a lot it leans to face you. A finger on the picture = it waits, then glides back. No floor, no Move, no Recenter.
- ✅ **Fingers in Explore (round 4, part 2):** 1 finger = turn the facade; 2 fingers = zoom up to 4 ×, to the place where your fingers are; moving both fingers slides the zoomed facade. At 1 × it is always back in the middle. A drag or pinch never opens a dot. The element models zoom the same way (0.5 × to 3 ×).
- 📦 Kept from the old Phase 1 for later phases: info text (DRAFT), progress logic.

## Session log (newest first)
### 2026-12-26 – G2: sound in Snap videos, music, mic button (published)
- **App sounds in the video:** every sound that plays while recording is also in the video, at the right moment.
- **Music:** a new soft gamelan loop (36 s, 217 KB, made in code). It loads only after Explore opens, repeats without a gap and stops when the page is hidden.
- **Mic button in Snap:** OFF each time Snap opens. ON: the voice is in the video, the music in the video is quieter, and the phone's speaker is silent while recording (your choice), so there is no echo.
- **AAC sound for WhatsApp and galleries:** made by the phone, or by our own small AAC maker on phones that can't (for example iPhones with iOS 16.4 to 18). If no sound is possible, the video is still saved and the visitor is told.
- **Mute:** no app sounds and no music, also in the video. The mic still works.
- **Tests:** full round of 101 runs on Pixel 7, iPhone 14 and iPhone SE (emulated), plus a basic run in Safari's engine. They found one real mistake (hands-free stopped at 15 s instead of 30 s), fixed.
- **Also:** the video preview now plays with sound; if the page is hidden while recording, the video ends there and is kept.

### 2026-12-26 – English only confirmed, G2 planned
- **English-only version: confirmed by you, all OK.** Round 4 is finished.
- **G2 (sound in Snap videos) is no longer on hold.** The updated plan is in the chat: app sounds, soft gamelan music, mic button. Nothing is built yet.

### 2026-12-26 – English only (final stage, published)
- **Your wish:** no Malay in the app. All 46 Malay texts are gone; the English words are the same as before. Only "Loading" now also shows the number ("Loading 45 %").
- **Style:** the English has the big style the Malay had. Nothing else changed (design, colours, drawings, 3D, sounds, Snap, card v6).
- **Stays:** the museum's name, and the Malay printed on your card (it is part of the card picture).
- **New check:** the content test fails if Malay comes back into the app.
- **Tests:** 79 runs on Pixel 7, iPhone 14 and iPhone SE (emulated). 77 passed at once; 2 found the small two-finger leftover (see "Not working yet") and passed when repeated.
- **The old sign tool** (`tools/make-sign.js`) no longer works, because it needs the Malay texts. You don't use it any more.

### 2026-12-26 – Feedback round 4, Part 3: instructions in Bahasa Melayu + English (published)
- **Why:** visitors didn't know there are 2 scans: the QR opens the app, then the CARD opens the 3D box.
- **Now:** new start panel (2 steps with drawings), faint card in the scan frame, clear messages at the right moment, one tip at a time, camera help for iPhone and for Android, Snap and WhatsApp / Instagram messages in both languages. Your 7 text changes are in.
- **Removed (you agreed):** "Turn your sound on" and the iPhone "hold your phone steady" tip.
- **New sign:** the words come from the same file as the app, so they always match. The small heading above the QR is gone, to make room for the red "2 imbasan" banner. QR still 50 mm.
- **New rule in CLAUDE.md:** plan first, build only after "OK, build", publish only after "OK to publish".
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE):** a pretend camera with the card standing upright, leaning back 15° and seen from the side; every message and panel fits, nothing overlaps, Malay at least 16 px and English at least 13 px.
- **All old tests pass** (68 runs), and the basic flow also ran in WebKit (the engine Safari uses).
- **Found and fixed:** the loading screen still pointed to a text that no longer exists. Nine old tests could say "OK" with a wrong answer inside; now they fail properly.
- **New files:** `tools/test-words.js`, `assets/card/card-faint.webp` (35 KB).
- **Your decision after publishing:** no stand sign (old or new). The QR on AR card v6 is enough, and the card stays exactly as it is.
- **Not testable here:** your printed card on its stand, a real iPhone / Oppo, the vibration, the exact menu names on your phones, and if real visitors understand it.

### 2026-12-25 – Feedback round 4, Part 2: the model follows the phone (published)
- **Your test of Part 1 + the 3D box:** all OK on your Oppo and your friend's iPhone (3 Restarts, no crash).
- **Now:** the facade and the element model glide with the phone and are always in the middle of the screen, in camera mode and room AR. Recenter is gone. A finger on the picture = the model waits. 1 finger = turn the facade. A drag or pinch never opens a dot.
- **Your choice:** zoom goes to where your fingers are. Without this, some dots could not be reached at 4 ×.
- **Found and fixed:** in room AR the app calculated the point under your finger wrongly (up to 1.6 × off, sideways). It was already there before; choosing an arch only worked because the tap areas are big.
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE; camera mode, pretend room AR, and the real room AR code on a stand-in AR system):** after turning 180°, tilting 60° up / down, pointing at the floor or ceiling, or walking 2 m, the model is back within 3.5 % of the middle in 1 second, no flip. Phone still for 5 s: 0 mm. All old tests pass too (dots, lift-out, Back, labels, Animate, Snap, "Switch to camera mode"). Explore after 3 Restarts: 1 WebGL context, 0 workers.
- **New files:** `js/follow-rig.js`, `tools/test-follow.js`, `tools/fake-xr.js`.
- **Not testable here:** real room AR on your Oppo, a real iPhone, how the glide feels in your hand.
- **Your test (2026-12-26):** all OK on your Oppo and an iPhone.

### 2026-12-25 – Feedback round 4, Part 1: fast start + no iPhone crash (published)
- **Your friends' test:** slow before the scanner is ready, slow / crashing iPhone, the model gets lost, people don't know they must also scan the card.
- **Found:** the scanner was never freed. Every Restart left 1 more worker and 1 more WebGL context alive. This is the likely, not proven, cause of the iPhone crash.
- **Now:** the steps show at once and everything loads behind them · the scanner warms up before the tap · smaller scan file (500 px copy, zipped) and smaller motif pictures · the phone saves the app only after Explore opens, without the old test card · the scanner switches off 3 s after the card is found · one camera for scan + Explore · motion sensors are asked first in the Start tap · Restart loads a fresh page · "Tap to continue" if the phone takes the graphics away · `?debug` shows the numbers.
- **Before → after (this computer, CPU 4× slower):** Start tap → scanner ready 3.6 s → **0.24 s** if you read the steps for 4 s first; 4.6 s → **2.2 s** if you tap at once. Before the Start button works: **1.19 MB**. During the scan: **0 KB**. Explore: **1 WebGL context, 0 workers**, the same after 3 Restarts. Camera opened **once**.
- **Scan report with the smaller file: GOOD** (found in about 0.2 s straight, tilted, far, dim, partly covered).
- **Tested:** all old tests + the new `tools/test-start.js` on emulated Pixel 7, iPhone 14, iPhone SE. The basic flow also ran in Ubuntu's WebKit (a relative of Safari, not iPhone Safari).
- **Not testable here:** a real iPhone (speed, memory, questions), real room AR on your Oppo, the printed card.
- **Your tests:** Oppo A78: all OK, including the 3D box. Friend's iPhone (Safari): all OK; Explore → open 2–3 elements → Restart, 3 times: no crash.

### 2026-12-23 – Card v6 published
- You asked for the new card as a PNG and said **"OK to publish card v6"**.
- **Card v6:** made by Claude from your v5 card. Only the title "MUZIUM TEKSTIL NEGARA" changed: now in the museum's sign font, same colours and place. The songket pattern behind it was rebuilt exactly. Small texts keep their old font.
- **Scan report: GOOD:** found in about 0.3 s straight, tilted, far, in dim light and partly covered. The QR opens the live link.
- **Files:** `assets/card/card.png`, `assets/card/card.mind`, `js/config.js` (note only), `version.json`. The 3D pop-up did not need any change.
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE):** all pass: card found in 0.2–0.4 s, the box opens and fits, sounds, lost and found, Explore, Restart, loading screen, saved copy, update. An already printed v5 card still opens the pop-up too.
- **Not testable here:** the printed card in real light.

### 2026-12-23 – E3: real 3D, portrait pop-up
- **Your Oppo test of E2:** sound OK, other features OK. Two problems: the pop-up looked flat, and it was not portrait.
- **Your choices:** version **A** (entrance bay → right tower), building colours **palette 2 "Like your card"** (dark brick red, cream domes, light blue roof, dark blue openings and lines), box turns at least 35° left / right and 20° up / down.
- **New pop-up:** a deep box in the shape of your card (102 × 152). The building is our real 3D model (light version), with the entrance and the tower + dome pushed out furthest. Sun, rays, clouds, border step and title are thick pieces at different depths. Soft light from the upper left, soft shadows (drawn once, so they cost almost nothing). The cream domes have a thin dark blue outline, so they stay readable on the cream wall.
- **Always fits:** the box floats at 87 % of the screen width, between the top buttons and "Explore the Facade", whatever the distance to the card. If a turned box is too tall for the screen, it gets a little smaller; the turn stays the same.
- **Title:** in Berlin Sans FB Demi, from your Word PDF. Only the outlines of the 3 words are in the project; the font and the PDF are not.
- **New card (v6):** `node tools/new-card.js` is enough. The pop-up does not use the card picture any more, so no 3D work has to be redone.
- **Small extras:** the app name no longer covers part of the sound button; phones download about 2.8 MB less (old card pictures that nothing shows any more).
- **Files:** new `js/popup-box.js`, `js/models/popup-building.js`, `js/popup-preview.js` (`?popup` page), `assets/intro/title-shapes.json`, `tools/make-title-shapes.py`; rewritten `js/intro.js`, `tools/test-intro.js`; changed `js/config.js`, `js/main.js`, `js/boot.js`, `js/models/facade.js` (only shares its parts), `css/style.css`, `tools/new-card.js`, `tools/scan-report.js`, `tools/stamp-version.js`, `.gitignore`, `README.md`; removed the old title letters (`title-font.json`, `make-title-font.py`) and 2 unused three.js files.
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE):** all pass. Card near, far, tilted and off-centre: the whole box stays on screen and clear of the buttons in 9 directions, 87 % of the width from the front (82–87 % when turned far to the side on the iPhones, because the height is the limit there). The box turns 36–42° left / right and 26° up / down. Every layer at its own depth, building completely still after the turn, each sound once, card lost → held → faded → back, Restart, pop-up memory 0 after Explore. About 60,000 triangles, 27 draw calls + motifs. Speed on the test computer: 6–14 fps during the burst (light version chosen by itself). Old test card still works. All earlier tests pass too (facade, element, Animate, labels, Snap, sounds, saved copy, words, version).
- **Card swap tested** in a throwaway copy, also with the cutting step failing. This found 2 old mistakes in the card tools, both fixed: `new-card.js` blocked its own web server and stopped, and the quick scan report said "POOR" for a good card.
- **Not testable here:** the real speed on your Oppo (this computer has no graphics chip and always uses the light version), and how the box looks and turns in your hand with your printed card.

### 2026-12-20 – E2: smaller labels, pop-up burst intro, card colours
- **Your Oppo test of E1:** the card scans well and the app works. Your changes: labels too big, intro too flat, use the card colours.
- **Labels:** each card is now about **1/5 of the screen wide** (was about 1/3 on the tower), the same for every element. Title about 13 px (up to about 11 letters), text about 10–11 px on at most 2 short lines (about 22 letters). Thinner lines, smaller dots. They still turn and zoom with the model and never move. All 29 DRAFT texts shortened (listed in the chat). `CONTENT-TEMPLATE.md` + content test have the new limits.
- **Intro:** new **Start AR** tap (so sound can play), then the pop-up burst (see Done so far). Your card art was split into layers by a new script (`tools/card-layers.py`: sun, clouds, border, card base). 3D title letters made from the card's serif font (Playfair Display). New gamelan sounds: burst, sparkle, title.
- **Colours:** the whole app uses your card palette; A+ shapes kept; headings in Playfair Display; 5 new element colours (this also fixes Pilaster and Brick sharing one colour). `?style` has a new first option "Card".
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE):** labels 19.5–21.6 % of the screen wide, no overlaps, all on screen, fixed after turning + zoom; intro with a pretend camera showing your card (straight and on a table, tilted): Start tap, card found in 0.3 s, all 11 layers, title, motifs, glitter, alive after the burst, each sound once, card lost → held → faded → back; 4× slower CPU: still plays, quality drops to the light level by itself (6.6 fps in the burst on the test computer, which has no graphics chip; your Oppo will be faster); old test card still works; all earlier tests pass.
- **Not testable here:** real speed on your Oppo, how the burst feels in your hand, colours on your real screen.

### 2026-12-20 – Your card published
- You said **"OK to publish"**. Your card (picture, scan file, pop-up cut-out) is now on the live site; the app uses it by default. The stand sign and test copies stay on Claude's computer.
- Small fix: the loading screen now downloads only your card's scan file (not the old test card's too): about 0.7 MB less on the first visit.
- **Files:** `.gitignore`, `js/config.js` (`USE_CARD = "final"`), `tools/stamp-version.js`, `version.json`, new `assets/card/` (card.png, card.mind, facade-cutout/mask/shadow.png, popup.json).
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE, pretend camera showing your card, no test switch):** card found, pop-up plays, still after it settles, Explore starts; old test card still works with `?card=placeholder`; loading %, offline second visit, update, in-app card all pass; content + version tests pass. GitHub publish: success.
- **Not testable here:** your printed card with your Oppo's real camera.

### 2026-12-20 – E1: exhibition ready + your final card
- **Your Oppo test:** Calm & still all OK.
- **Your answers:** two-step publishing (card files wait for "OK to publish"), pop-up cut-out intro, 4R sign with your drawing, use the lossless PNG (it came in a zip; the chat turns pictures into WebP).
- **Card:** compiled as the new scan target. **Scan report: GOOD:** only 11 % empty areas (old test card 61 %), 6 % repeating details (old 58 %), detail points in all 24 areas of the card, found in 0.2–0.3 s straight, tilted 30°, far away, in dim light and with a hand over a quarter. The bottom third repeats most (arches + songket border, 22 %): fine, because the rest of the card is unique.
- **QR on the front:** it reads `https://hannahamdi81.github.io/facade-explorer/` ✔ (about 21 mm wide). With vs without the QR area: no real difference in finding speed or points, so it does not hurt tracking.
- **New intro (pop-up):** your facade is cut out along its skyline by a script (domes, chhatris, pinnacles, spire; no clouds, rays or sun arc) and folds up to 42° (60° looked too flat from above, because you look down at the card). Motifs recoloured to the card colours. The old floating, spinning and swaying is gone; everything eases in and then stays still.
- **One command for a new card:** put it in `cards/inbox/`, run `node tools/new-card.js`: copy, compile, QR check, cut-out, size, test video, scan report (steps in README).
- **Content in one place:** `js/content.js` + `CONTENT-TEMPLATE.md` + `tools/test-content.js`. The test found 2 real problems: one arch label wrapped to 3 lines (shortened: "Curves in past a half-circle.") and "OCTAGONAL CORNER TOWER" ran past its dot name tag (long names now shrink to fit).
- **Exhibition robustness:** loading screen with %, saved copy (service worker) + version check (`version.json`; stamp before every push), in-app browser card (also offered when the camera fails).
- **4R stand sign:** `print/sign-4r.pdf` + `.png` (sent in chat). The Bahasa Melayu text is my draft: please check it.
- **Files:** new `js/content.js`, `js/boot.js`, `sw.js`, `version.json`, `CONTENT-TEMPLATE.md`, `.gitignore`, `cards/inbox/README.txt`, `tools/new-card.js`, `card-cutout.py`, `card-check.py`, `scan-report.js`, `make-sign.js`, `stamp-version.js`, `test-version.js`, `test-content.js`, `test-boot.js`, `tools/sign/fonts/` (Playfair Display, OFL); changed `js/intro.js` (rewritten), `js/config.js` (CARDS, USE_CARD, card colours, popup), `js/elements.js` (keys only), `js/main.js`, `js/snap.js`, `js/snap-frame.js`, `js/labels3d.js`, `js/ui-paint.js`, `index.html`, `css/style.css`, `assets/intro/motif-*.png`, `tools/make-motifs.py`, `tools/make-fake-camera.py`, `tools/compile-card.js`, `tools/test-intro.js`, `README.md`, `CLAUDE.md`. Kept local (not published): `assets/card/` (card, scan file, cut-out), `cards/report/`, `print/`.
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE, pretend camera showing your card):** card found (0.3–0.7 s), pop-up plays, nothing moves after it settles, Explore starts; old test card still works. Loading screen % goes up on a slow network; second visit with the network OFF starts the camera; a new version reloads once and shows the changed text, then no more reloads; in-app card for Instagram / Facebook / WhatsApp (Open in Chrome only on Android), Copy link works, normal Chrome / Safari never see it, camera blocked → help → card. Content test passes; DRAFT check fails when switched on (as it should). Sign QR decodes. All earlier tests pass: labels 14 / 14 on all 3 phones, element, animate, explore (all variants), Snap, F1, sounds, facade, models, solid. No errors.
- **Not testable here:** your printed card in real light, real WhatsApp / Instagram browsers, real venue Wi-Fi, printed colours, real iPhone Safari.

### 2026-12-20 – Calm & still: no floor, fixed 3D labels, calm gestures
- **Your change of mind:** simpler = fewer glitches. No floor placement at all. Your answers: keep "Switch to camera mode" (every phone captures in the app), calm appear (no bounce), keep the dot names, keep the pop squash.
- **Facade:** room AR shows it floating in front of you at once (no "find the floor" wait, no yellow ring, no Move / Place here / Cancel); it stays fixed in the room. **Recenter** now in room AR too (same as camera mode). It fades in calmly (no bounce). No shadow under it.
- **Element view:** the model floats still in front of you. Animate = parts pop apart in the air + slow spin; Assemble = back exactly. Gestures: drag = turn, pinch = zoom (0.5 × to 3 ×). Removed: Move / Recenter in the element view, Reset, two-finger move, twist, Real size (snap, vibration, scale chip, kenong "real" sound), the virtual floor.
- **Labels = signs stuck onto the model:** each label is a flat 3D card (A+ look: cream, hard navy shadow, colour bar, title in the element colour) with a fixed line to a small dot on its part. Placed once, left and right, sorted by height, never overlapping each other or the model in the front view. They turn, move and zoom with the model and never re-arrange, change side, face you or fade. The back of each card shows the same text, readable. Hidden during the lift, in the 3-arch frame, while apart (Animate) and in Snap. `?models` uses the same labels. To keep the text readable I made the cards as big as fit beside the model (about 30 % of the screen width each) and removed the old "short screen" shrink.
- **Small extra:** the focused arch now sits at the same place and size as the other elements (so its cards fit the screen). With Reset gone, the 3 arch buttons fit in one row on the iPhone SE (old known issue fixed).
- **Files:** new `js/labels3d.js`; changed `js/world-room.js`, `js/world-gyro.js`, `js/explore-scene.js`, `js/element-view.js`, `js/gestures.js`, `js/main.js`, `js/model-preview.js`, `js/config.js`, `index.html`, `css/style.css`, `tools/make-sounds.py`, `tools/test-labels.js` (rewritten), `tools/test-element.js`, `tools/test-animate.js`, `tools/test-explore.js` (new "room" variant), `tools/test-f1.js`, `tools/test-snap.js`, `tools/test-sounds.js`, `README.md`; removed `js/labels2d.js`, `assets/sounds/real.mp3`, `tools/test-place.js`, `tools/test-scale.js`.
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE):** facade shows at once in pretend room AR (Pixel 7 + SE) and camera mode, Recenter works; element still over 5 s (0 mm change); drag turns, pinch zooms (stops at 0.5 × and 3 ×), twist and two-finger move change nothing; labels 14 / 14 on all 3 phones (5 elements + 3 arches + `?models`): same place relative to the model after a full 360° turn + zoom (exactly), no card overlaps, all cards on screen, back face readable, hidden while apart / back on Assemble, hidden in Snap; Back ends in the slot (0.06 mm). All other tests pass: element, animate, explore (all variants), intro, Snap (photo + video, Animate while recording, Switch to camera mode), F1, sounds, facade, models, solid. No errors.
- **Not testable here:** real room AR on your Oppo (walking round the model with the cards, Recenter), how readable the cards are on your real screen outdoors.

### 2026-12-20 – Clean-up + Placement (replaces Float / Floor)
- **Your Oppo test:** G1 confirmed (Teal pastel + all gamelan sounds OK, no changes).
- **PROGRESS.md clean-up:** removed known issues, next steps and questions that your F1 / F2 / G1 tests had already settled (room-AR video, 3D facade on a real phone, the old check-lists, Float height, hands-free limit, sounds, A+ readability). Kept "labels in real room AR untested" (your change). Next steps now: placement → E1 + card → G2.
- **Placement:** no more Float / Floor switch, round Snap button or gong sound. The element model stands on the floor at its spot:
  - After the lift it lands on the floor in one smooth move (no second drop).
  - Room AR: **Move** (under the scale chip) → yellow ring → tap the floor or Place here → it goes there, facing you; Cancel = nothing moves. The facade's own Move code is reused (one code for both).
  - Animate: the parts float up above the spot (the lowest piece rises a little off the floor) with the slow spin; Assemble = back down. No spin at real size (for posing).
  - Gyro (iPhone): stands on the virtual floor; **Recenter** brings it (and the hidden facade) in front of you. No Move.
  - Back: flies into its facade slot from wherever you placed it, turning to face the same way as the facade.
  - The 3-arch frame floats like a menu; the chosen arch stands on the floor.
  - Why Move is under the scale chip, not in the bottom bar: with an arch chosen, a 5th button made the bar wrap onto 2 rows and the camera button covered Reset.
- **Files:** changed `js/world-room.js`, `js/element-view.js`, `js/main.js`, `js/snap.js`, `js/config.js`, `index.html`, `css/style.css`, `tools/make-sounds.py`, `tools/test-f1.js`, `tools/test-scale.js`, `tools/test-sounds.js`; new `tools/test-place.js`; removed `assets/sounds/mode.mp3`.
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE):** new placement test passes on all 3: on the floor after the lift (0 cm drift), Move + floor tap puts the model exactly on the tapped spot (±2 cm), on the floor, facing the phone; Cancel = unchanged; Place here = at the ring; Animate parts 9 cm off the floor above the spot, never below, spinning; Assemble back on the floor; real size on the floor; Snap photo + hands-free video with Animate mid-recording (4.4 s file for 4.4 s); Back from the moved spot ends in the facade slot (0.3 mm); arches + gyro Recenter OK. All earlier tests pass: labels 32 / 32 on 3 phones, element, animate, scale, sounds, explore (all variants), intro, Snap, F1, facade, models, solid. No errors.
- **Not testable here:** a real floor tap in WebXR on your Oppo, and how low the model sits on your real screen (a model on the floor is lower than a floating one: tilt the phone down a little).

### 2026-12-20 – Handoff to a new session
- Nothing new built. Checked that everything is saved and published (GitHub branch = live site) and that no drawing files are in the project. A handoff note for the next session is at the top of CLAUDE.md. G2 is still on hold.

### 2026-12-17 – F2 follow-up, part G1: Teal pastel colours + gamelan sounds
- **Your first check:** "so far so good". G2 is saved for another day.
- **Your F2 test:** the solid pieces are good; the Songket colours were too dark and heavy.
- **Teal pastel palette** (from your reference image) for Animate: teal #74A7AB walls/brick, mint white #DEE8E5 bands, sand #EFCB8F arch rings (wedges alternate sand / mint white), soft teal #82AFB0 piers/columns, light grey #D0D4D6 capitals/domes/finials, deep teal #2F5D62 iron work. Songket is gone.
- **Keeping the two teals apart:** the poster colours no longer take the room light (that made them grey); a soft light "from the upper left of your eyes" makes faces turned away a bit darker, so a face turned to you shows the exact colour. Plus a thin, darker edge line on every piece (only while apart, so the assembled model is unchanged). Before/after pictures in chat.
- **`?style`:** "Songket" is now **"Teal pastel"** (A+ in these colours, for comparison only). The app UI did not change.
- **Gamelan / bonang sounds**, all made in code (`tools/make-sounds.py`, one pelog-like 5-note scale, same loudness, energy kept above ~250 Hz so phone speakers play it): dot (bonang), lift (whoosh + saron run), pop (bonang double hit), land (one note per landing piece, going up the scale, at least 0.09 s apart, at most 6), click (low kenong), mode (gong thud), real (kenong chime), shutter (kentongan), record start / stop (two bonang notes up / down), done (flourish + gong, 1.8 s). All under 0.6 s except "done". Swap any of them in `js/config.js` → `SOUNDS`.
- **New sound engine** (Web Audio): sounds are decoded once and play through one volume control (ready for videos in G2); a sound never plays on top of itself; muted = nothing plays.
- **Files:** changed `js/animate.js`, `js/sound.js`, `js/config.js`, `js/main.js`, `js/element-view.js`, `js/snap.js`, `js/style-preview.js`, `css/ui-themes.css`, `tools/make-sounds.py`, `tools/test-solid.js`, `tools/test-animate.js`; new `tools/test-sounds.js`, `assets/sounds/dot|lift|land|mode|real|shutter|rec-start|rec-stop|done.mp3` (pop + click remade).
- **Tested:** every poster colour is on the list; edge lines only while apart; all 7 models still solid and unchanged when assembled. Sounds: each event plays exactly once, landing notes throttled (tower: 8 landings → 3 rising notes, ≥ 93 ms apart), the same sound played 4× quickly = only 1 copy sounding, muted = nothing sounds. Labels 32 / 32 on Pixel 7, iPhone 14, iPhone SE; animate, scale, element, explore, intro, Snap, facade, models pass. No errors.
- **Not testable here:** how the sounds sound on your Oppo's speaker (volume, the low gong), and the colours in daylight. iPhone: Web Audio is set to "playback", so sounds play even with the silent switch on (as before).

### 2026-12-17 – Feedback round 3, part F2: solid animate pieces + Songket palette
- **Your F1 test:** all OK on your Oppo (full-length video also in WhatsApp, hands-free, Float / Floor, no tilt, facade pinch). 
- **Why the pieces looked like torn paper (your screenshots):** each triangle went whole to one side of the cut (jagged edges), nothing closed the cut (open edges, see-through), and the white arch ring was only 5 cm thick (thin sheets). The horseshoe's wedges were also uneven because the angle range "wrapped round" at the curl.
- **Fix:**
  - Exact cuts: every triangle is cut at flat planes (arch wedges cut round the arch centre, piers cut down the middle line).
  - Lids: every open outline of every piece (a cut, or the open end of a dome, column or moulding) gets a flat lid, with holes where needed. Lids face outwards and are hidden while the model is assembled, so it looks exactly as before.
  - Arches v3: the arch ring is one solid block through the whole wall (looks the same assembled), so each wedge is a real voussoir with thickness.
  - The cutting is done once, in a quiet moment after a model opens (under 0.1 s here), so the Animate tap never waits.
- **Songket warisan palette** for the Animate colours: maroon #8C1C13 walls/brick, cream #F5EBD7 bands, gold #D4A017 arch rings (wedges alternate gold / cream), emerald #1F6F5C piers/columns, royal purple #5B3A82 capitals/domes, navy #14213D iron work. The app's buttons and panels did not change (**you chose: Songket for Animate only**, the UI stays A+ Sunburst). `?style` has a new **Songket** option (A+ in these colours, with the colour list) so you can compare.
- **Files:** new `js/solid-cut.js`, `tools/test-solid.js`; changed `js/animate.js`, `js/element-view.js`, `js/models/arch-horseshoe.js`, `arch-pointed.js`, `arch-rounded.js` (v3), `js/style-preview.js`, `css/ui-themes.css`, `tools/test-element.js` (waits for each model to open/close).
- **Tested:** all 7 models: every moving piece is closed (0 open edges), every lid faces outwards, no lid shows while assembled, the assembled picture is unchanged (at most 128 of 230,400 pixels differ), pieces go back exactly (≤ 0.1 mm). Animate on Pixel 7 + iPhone SE, labels 32 / 32 on Pixel 7, iPhone 14, iPhone SE; element (5 / 5), explore (all variants), intro, facade (now 76,840 triangles), models, scale, Snap, F1 all pass. No errors.
- **Not testable here:** how smooth the first Animate tap feels on your Oppo, and how the Songket colours look in daylight.

### 2026-12-17 – Feedback round 3, part F1: video length, hands-free, Float / Floor, no tilt, facade pinch
- **Video only ~1 s (your bug):** the phone's built-in recorder wrote the MP4 in small pieces without the total length, so WhatsApp showed 00:01. Now the app makes the file itself, frame by frame, with exact times (WebCodecs + a small MIT library `mp4-muxer`, stored in `/vendor`). Before recording it checks which H.264 setting your phone supports (keyframe every 1 s); if none, it uses the built-in recorder automatically (fixed too: one frame per copied picture, no small pieces). The writer is ready for a sound track later. `?debug` shows the encoder setting, frames, file length, size and fps after each video.
- **Hands-free:** new button in Snap (video camera). On: tap = start, tap = stop, max 30 s. Off: tap = photo, hold = video, as before. Timer + hands-free = 3-2-1 then recording. While recording you can press Animate and Float / Floor; the buttons are never in the video.
- **Float / Floor:** Float (default) = bottom 0.4 m above the floor, upright, tiny ±1.5 cm hover. Floor = standing on the floor, 2.5 m tall (or real size if smaller), 0.9 m further away; pinch to real size + snap still work; Animate never goes below the floor. The switch glides smoothly.
- **No tilt:** the up/down drag that tilted the model is gone (drag = turn only). The model and the facade are kept upright every frame, also after "Switch to camera mode".
- **Facade pinch:** ×1 to ×4 in Explore, grows from its base; a tap just after a pinch never opens a dot by mistake.
- **Files:** new `js/video-writer.js`, `vendor/mp4-muxer/` (+ LICENSE), `tools/test-f1.js`; changed `js/snap.js`, `js/element-view.js`, `js/explore-scene.js`, `js/main.js`, `js/world-room.js`, `js/config.js` (`SNAP.maxHandsFree`), `index.html`, `css/style.css`, `tools/test-snap.js`.
- **Tested (emulated Pixel 7, iPhone 14, iPhone SE):** video file length = recording time (5 s hold: 4.93 s file for 4.94 s; hands-free 8.8 s; hands-free auto-stop at 30.0 s → 30.07 s file; pretend room AR (offscreen copy) 4.77 s for 4.74 s; built-in recorder fallback 3.67 s for 3.88 s). Hands-free start/stop, timer locked while recording, Animate + Floor switched mid-recording without stopping. Float bottom 0.40 m, Floor bottom 0.00 m + 2.50 m tall, real size still 16.9 m on the floor, exploded parts never below the floor, switch smooth, 0 tilt after vertical drag + tilted phone. Facade pinch ×2 / ×4 with the base fixed, dot opens the right element at ×2, no open right after a pinch, Recenter resets. Labels 32 / 32 on 3 phones; snap, element, explore (all variants), intro, facade, models, animate, scale pass. No errors.
- **Not testable here (only on your Oppo):** the new video in real room AR (length, smoothness, plays in WhatsApp / gallery), how Float / Floor feel on a real floor, pinching the facade in real room AR.

### 2026-12-12 – Snap fix: photo + video in room AR (your Oppo test)
- **Your test:** camera-access said **yes**, but tap → "photo could not be made", hold → "video could not start", and no fallback.
- **Why (simple words):** in room AR the picture goes straight to the AR screen, so the old code (drawing once more on the page canvas and copying it) got nothing back. Now, **inside each AR frame**, the camera picture + the 3D are drawn into a hidden picture, the pixels are read back and copied into the photo/video canvas (that's the only moment the camera picture exists). While building it the test also found a second bug: the smooth-edges (anti-aliasing) setting made the copy fail. Fixed too.
- **If it still fails for any reason:** no more "Sorry". The panel appears at once: "Switch to camera mode for the photo" + "Or use your phone's screenshot / screen recorder". Without camera-access you get the same panel (no photo on a plain background).
- **Video:** about 720 px wide; on a slow phone it copies fewer frames by itself (down to about 12 fps) so AR stays smooth.
- **`?debug` log:** the path used (room offscreen / camera mode), camera-access yes/no, the real error name + message, recorder type, fps and time per frame. In Snap mode the log sits at the top now.
- **Small UI fix:** in room AR the screen frame (top stripe, half-suns) and the ✕ start below the phone's status bar.
- **Files:** new `js/offscreen-capture.js`; changed `js/world-room.js`, `js/snap.js`, `js/main.js`, `js/world-gyro.js`, `index.html`, `css/style.css`, `tools/test-snap.js`.
- **Tested:** emulated Pixel 7 + iPhone SE: the new copy path gives the same picture as the screen (same way up, same colours); pretend room AR **with** camera-access → photo + video work through the new path, no fallback, frame below the status bar; pretend room AR **without** camera-access → panel + Switch + Back to room AR; **forced capture error** → panel at once, no "Sorry", error in the log, Switch works, video failure → panel too. Snap in camera mode (photo, timer, 15 s video, Save, Share, Animate) still passes. Labels 32 / 32 on 3 phones, element + explore (all variants) pass. No errors.
- **Not testable here:** the real camera image on your Oppo (does it now appear in the photo, the right way up?), the real fps.

### 2026-12-12 – Phase D2: Snap photo + video
- **Built:** a round **camera button** (bottom right) in Explore and in the element view → **Snap mode**: the A+ Sunburst frame (cream border, striped top band, half-suns, sparkles, caption with the element name in its colour, "Muzium Tekstil Negara", the date). All other UI, the dots, dot names, labels and arch name tags hide; the songket arch frame stays. Gestures still work, so you can pose the model.
- **Shutter:** tap = photo (1080 px wide JPEG); press and hold = silent video (720 px wide, 30 fps, MP4 if the phone can, else WebM with its length added), up to 15 s with a filling ring; let go to stop. **3 s timer** (tap → 3-2-1 → photo; hold → 3-2-1 → video, tap to stop). **Animate / Assemble** toggle inside Snap (your addition): the animate state is kept when you open or close Snap.
- **Preview:** Save (download), Share (the phone's share sheet with the file; hidden if the phone can't share files), Retake. File names like `muzium-tekstil-the-facade-2026-12-12.jpg`.
- **Room AR (Android):** Chrome's "camera-access" is asked for (optional); if given, the camera picture goes into the photo/video with one extra drawing pass, only while capturing. If not: a screenshot tip + **"Switch to camera mode for the photo"**: room AR closes, camera mode opens with the facade/model in the same place in front of you; **"Back to room AR"** (or closing Snap) reopens room AR in the same place. If room AR ends while Snap is open (e.g. by the share sheet), the intro does NOT restart: "Back to room AR" appears instead. `?debug` shows "camera-access: yes/no" and the video fps.
- **Files:** new `js/snap.js`, `js/snap-frame.js`, `tools/test-snap.js`; changed `js/main.js`, `js/world-room.js`, `js/world-gyro.js`, `js/element-view.js`, `js/explore-scene.js`, `js/config.js` (`SNAP`), `index.html`, `css/style.css`, `tools/test-labels.js`.
- **Tested:** emulated Pixel 7 + iPhone SE (camera mode with a fake camera): Snap hides all UI and dots; photo has the cream frame on its edges, the camera picture + 3D facade in the middle and no dots (checked against a photo with dots); timer photo comes after the 3-2-1; video records MP4 and stops by itself at 15.0 s, plays back (14.9 s); Save downloads, Share gets a JPEG file; Animate toggle works inside Snap and the model stays apart after closing. Pretend room AR without camera-access (`?debug&skip&fakeroom`): tip + Switch shown, switch keeps the facade in exactly the same place, photo OK, Back to room AR OK, AR ending while Snap is open → no intro restart + Back button, closing Snap returns to room AR. Labels 32 / 32 on 3 phones; element, explore (all variants), intro, facade, models, animate and scale tests pass. No errors.
- **Not testable here (only on your Oppo):** whether camera-access works (camera picture in room-AR photos), video speed (fps) in room AR, whether the share sheet keeps the AR session, how fast Switch / Back to room AR feels. Real iPhone Safari recording + sharing are untested.

### 2026-12-12 – Phase D1: Animate + free scale
- **Built:** the **Animate / Assemble** button (in the arch frame once an arch is chosen): poster colours from your palette, parts pop apart one after another with a bounce, slow spin (stops while you touch the screen, and never while the model stands on the floor), Assemble = parts fly back + small squash + real colours. Labels hide while animated. Back or All arches while animated: quick assemble first.
- **Free scale:** no size buttons. Pinch range from 0.15 × the start size up to real size (1 : 1, never bigger), with a gentle snap and a short vibration. A big model settles onto the floor (room AR: the real floor; iPhone: a "virtual floor" 1.5 m below the phone) and grows upwards; tilting is turned off while it stands. Scale chip under the title (turns yellow at "Real size"). Reset = start size.
- **Sound:** `pop.mp3` + `click.mp3` placeholders (made by `tools/make-sounds.py`, swap them in `js/config.js` → `SOUNDS`). Mute button top right (also mutes the intro sound), remembered on the phone.
- **Phone speed:** the cut pieces (arch wedges, left/right piers, brick layers) and poster colours are made once; each frame only moves pieces. The model files did not change (no new versions).
- **Also fixed:** closing the element view could fail if a new element was opened at the same moment (seen once in a busy test).
- **Files:** new `js/animate.js`, `js/sound.js`, `assets/sounds/pop.mp3`, `click.mp3`, `tools/make-sounds.py`, `tools/test-animate.js`, `tools/test-scale.js`; changed `js/element-view.js`, `js/main.js`, `js/world-room.js`, `js/world-gyro.js`, `js/config.js`, `index.html`, `css/style.css`, `tools/test-labels.js`.
- **Tested:** emulated Pixel 7, iPhone 14, iPhone SE. Animate on all 5 elements + the 3 arches: parts apart, poster colours, labels hidden, spin + drag work; Assemble: every piece back within 0.0001 m, real materials back, labels back; pop + click sounds, silent when muted, mute remembered after reload. Scale (arch, brick, tower): "Real size" reached and exact (scale 1.000), one vibration, standing exactly on the floor, never bigger than real, no spin while standing, floats again when small, Reset OK. Labels 32 / 32 on all 3 phones; element, explore (all variants), intro, facade and models tests pass. No errors.
- **Not testable here:** the real floor in room AR at real size, vibration, sound on your phone, speed on your Oppo.

### 2026-12-12 – Prompt 2 / Facade v1: full 3D facade replaces the photo
- **Built:** the whole front of the museum in 3D, from tower to tower, made from the element models (2 towers with domes, Pilaster, 12 horseshoe, 6 rounded and 4 pointed arch groups) plus new simple parts (pinnacle bays, walls, verandah corridors with doors, string course, cornice, balustrade parapet, hip roof, plain sides and back, thin stone base). The photo (`facade.jpg`) is removed.
- **Drawing check:** your grid spacings are right (all within 0.1 m; grid 1 → 11 = 73.48 m), but the facade is wider: the right tower stands past gridline 11, so tower to tower ≈ 76.9 m (77.6 m at the cornices). The model follows the drawing. Numbers only in `reference/measurements.txt`; the PDFs were only read, never saved.
- **Estimate:** the towers stand 1.3 m in front of the wings (not in the drawings). It is ONE number: `towerForward` in `js/models/facade.js`. Send a floor plan and I will correct it.
- **Phone speed:** light version (fewer curve segments, simpler iron work) merged into one mesh per material: **80,320 triangles, 39 draw calls** (76,840 since Arches v3) (the full models would be about 205,000 triangles and 200+ pieces). I used merging instead of instancing: same triangles, fewer draw calls. The element view still shows the full models. The facade is built in 11 small steps after the card animation (longest step under 0.1 s, about 0.2 s on a 4× slower phone), so the intro does not stutter.
- **Dots:** on 3D points (`anchor: [x, y, z]` in `js/elements.js`): Pilaster = entrance bay, Dome = right dome, Tower = left tower, Arches = left wing arches, Brick = right wing wall. `?edit` now shows these 3D points.
- **Lift-out / put-back:** about 0.8 s, smooth (eased, no jumps even if the phone hiccups). Arches fly into the 3-arch frame; the brick sample peels out of the wall; the left tower shows mirrored with mirrored labels.
- **Also fixed:** numbered markers could touch at their corners when placed diagonally (seen on iPhone SE, brick view). They are now kept apart in both directions.
- **Files:** new `js/models/facade.js`, `js/facade-dots.js`, `tools/test-facade.js`; changed `js/models/common.js` (detail level), `arch-horseshoe.js`, `pilaster.js` (simpler iron work in the light version), `js/models/index.js`, `js/explore-scene.js`, `js/element-view.js`, `js/main.js`, `js/world-room.js`, `js/world-gyro.js`, `js/elements.js`, `js/config.js`, `js/labels2d.js`, `js/model-preview.js` (Full facade tab, Dots button), `js/style-preview.js`, `tools/test-element.js`, `tools/test-explore.js`, `tools/test-intro.js`, `reference/measurements.txt`; removed `assets/images/facade.jpg`.
- **Tested:** emulated Pixel 7, iPhone 14, iPhone SE. Facade: all pieces present, 77.65 m wide, 29.43 m tall, tower doors exactly at the corridor ends, every dot on its element, dots keep their minimum size far away, budget OK. Element view: lift-out smooth, put-back ends in the slot (within 0.2 mm), dot turns green, 5 / 5 + 🎉 (Pixel 7 + iPhone 14). Labels: 32 / 32 checks on all 3 phones. Explore (gyro, fallback card, iPhone, edit), intro (also with a 4× slower CPU) and all 7 models: pass, no errors. Front view compared with the elevation: matches.
- **Not testable here:** real room AR on your Oppo (Move / Place here with the 3D facade), real phone speed (frame rate), real iPhone Safari.

### 2026-12-12 – Tower v3: correct openings face by face
- **Changed:** the tower now follows your face list (N, NW, NE, E, SE free; S, SW joined; W verandah). v2 had arches on all 8 faces and the stair mirrored onto the front-wing side; v3 fixes both. New: the 2 verandah doors on W (ground gate with an 8-point star grille + bar grille in the arch head; first-floor round-arched recess with a 4-panel door and keyhole fanlight), small lattice windows at the back of the 3 front arches, `mirror` option for the left tower (stair on its west side). Overall height still 16.92 m.
- **Photos:** `reference/tower_8.jpg` (first-floor door), `tower_9.jpg` (ground gate), `tower_10.jpg` (corner). Your spiral_1 photo was already in the project as `tower_6.jpg`, so it was not added twice. The 2 drawing PDFs were only read, not saved; only numbers went into `reference/measurements.txt`.
- **Labels (DRAFT):** Jali windows, Front arches, Stair openings, Verandah doors, Blind arches ("Top cornice" removed: the Dome shows it).
- **Files changed:** `js/models/tower.js` (v3), `js/models/common.js` (`mirrorX`, plinth `skip`, door colour), `js/models/index.js` (build options, photos), `js/elements.js` (tower labels), `reference/measurements.txt`, `reference/tower_8/9/10.jpg`, `tools/test-models.js` (faces + mirror check, 4 views).
- **Tested:** emulated Pixel 7, iPhone 14 and iPhone SE. Tower: right parts on the right faces (5 blind arches, 3 level + 2 stair openings, 8 jali, 2 doors on W), 16.92 m tall, about 26,000 triangles / 29 pieces (budget OK); the mirrored tower has the same size with the stair and doors on the other side. 4 views checked (front, right side, corner, verandah side). Labels: no overlaps, no crossing lines on all 3 phones. Element view, all models, explore and intro tests pass. No errors.
- **Not testable here:** real phone speed; how it compares with the real tower in AR.

### 2026-12-12 – A+ Sunburst applied everywhere
- **Changed:** you picked A+, so the whole app now has the graphic layer (see Done so far): buttons, title chip, progress bar, element title (in the element colour), hints, toast, panels, labels + numbered list + markers, facade dots + dot names, arch frame + arch name tags, and the `?models` page.
- **Files changed:** `css/style.css` (A+ layer at the end), `js/ui-paint.js` (new: the same decorations for canvas-drawn pieces), `js/explore-scene.js` (dots, dot names), `js/element-view.js` (arch frame, name tags), `PROGRESS.md`, `CLAUDE.md`, `README.md`.
- **Tested:** emulated Pixel 7, iPhone 14 and iPhone SE: labels on all 7 models (no overlaps, no crossing lines, markers apart), element view + arch frame (hide / All arches, 5 / 5), all 7 models, explore (also iPhone + fallback) and intro: all pass, no errors. Screenshots checked: intro, facade dots, arch frame, labels, numbered list, `?models`.
- **Not testable here:** how the colours look over your real camera picture outdoors, real room AR.

### 2026-12-12 – Feedback part 2: Arches v2, Tower v2, markers, style preview A+ / A++
- **Arches v2:** grey floor slab + grey back wall removed on all 3 arches (white pier bases kept, they are part of the building).
- **Arch frame:** tap one arch → the other 2, all name tags and the cream frame fade out completely; taps on the empty spots do nothing. "All arches" brings everything back.
- **Markers:** numbered markers are now spread apart (at least 26 px between centres) and stay above the list; a marker that moved shows a short line + dot to its point. Fixed a bug where markers behind the list were all lifted onto the same spot.
- **Tower v2:** short stepped openings (left face sill 7.6 m, front-left 9.25 m) with small balustrades, and a sloping white band rising from the back-left face to past the front-left opening, as in your confirmed sketch. Label text: "Some step up with the spiral stair." Photos added: `reference/tower_6.jpg`, `tower_7.jpg` (compressed).
- **Style preview:** `?style` now shows **A+ Sunburst** (hard navy offset shadows, half-suns, stripes, sparkles, coloured titles with a navy print edge) and **A++ Colour blocks** (coloured top strips, two-tone blocks, spirals, label titles on a navy strip, 5-colour progress bar), plus A (now) to compare. Each shows the facade screen and a model screen. **Not applied to the app yet: pick one first.**
- **Files changed:** `js/models/arch-horseshoe.js`, `arch-pointed.js`, `arch-rounded.js`, `tower.js` (all v2), `js/models/index.js` (tower photos), `js/element-view.js` (hide others), `js/labels2d.js` (spread markers), `css/style.css` (marker line), `js/elements.js` (tower label), `js/style-preview.js` + `css/ui-themes.css` (rewritten), `tools/test-labels.js` (marker checks, turned + zoomed case, bunched-markers case), `tools/test-element.js` (hide / All arches), `tools/test-models.js` (tower parts).
- **Tested:** emulated Pixel 7, iPhone 14 and the short iPhone SE: labels on all 7 models (AR view + `?models`, zoomed, turned, and a new "turned + zoomed" and "4 bunched markers" case): no overlaps, no crossing lines, markers never touch. Arch frame: others hide, taps on empty spots do nothing, All arches brings all 3 back. Models: all parts present, tower height 16.92 m, Tower v2 about 26,000 triangles (budget OK). Explore (also iPhone + fallback) and intro tests pass. No errors.
- **Not testable here:** real room AR, real speed on your Oppo.

### 2026-12-12 – New style applied: Option A "Cream poster"
- **Changed:** you picked Option A, so the whole app now uses it: buttons, title chip, progress bar, element title (with a small square in the element's colour), hints, panels, toast, the scan frame, the floor hint, dots + dot names, the arch frame + name tags, the `?models` page and the labels. Button texts are plain words now (no emojis). Element colours are from your palette: Arches yellow, Tower teal, Dome lavender, Pilaster + Brick burnt orange. The floor ring is sunburst yellow. Intro confetti uses the palette.
- **Files changed:** `css/style.css` (rewritten), `index.html` (Google Fonts removed, plain button texts), `js/explore-scene.js` (dots, names), `js/element-view.js` (frame, name tags), `js/elements.js` (colours), `js/main.js`, `js/model-preview.js`, `js/world-room.js` (ring colour), `js/intro.js`, `js/config.js` (confetti colours), `README.md`, `CLAUDE.md`.
- **Tested:** emulated Pixel 7 + iPhone 14: intro, explore, element view (all 5 + arches), labels (also iPhone SE), `?models`: all pass, no errors. The site makes no requests to outside websites any more.
- **Not testable here:** how the colours look over your real camera picture outdoors.

### 2026-12-12 – Feedback part 1: labels that never overlap, Pilaster v2, style preview
- **Labels:** the old 3D label cards (stacked above/below, could overlap) are replaced by flat labels on the screen that follow the model every frame. Left/right columns beside the model, sorted by height so lines don't cross, kept clear of the title, hint, progress bar and buttons. If there's no room: numbered markers + a list. Side changes wait a moment and use a short fade/slide, with a "dead zone" near the middle, so nothing flickers when you walk round the model. Label texts shortened to about 35 characters. Models are now a bit bigger, with room for the labels.
- **Pilaster v2:** full entrance bay + pier openings, windows and balconies (see Done so far). The museum sign is left out on purpose. New numbers added to `reference/measurements.txt` (numbers only). Labels: Chhatri, Crown arch, Stepped pier, Entrance arch (Plinth and Wide eave removed; the eave is now in the Chhatri text).
- **Style:** fonts are now inside the project (Barlow Condensed, Inter, Space Mono, Oswald, DM Sans, IBM Plex Mono). `?style` shows the same screen in **Option A "Cream poster"** and **Option B "Navy night"**. The new style is NOT applied everywhere yet: **pick one first**. Until then the app still has the old buttons, and the new labels use cream colours.
- **Files added/changed:**
  - `js/labels2d.js` (new): the flat label system; `js/infographic.js` removed
  - `js/style-preview.js`, `css/ui-themes.css`, `css/fonts.css` (new), `assets/fonts/` (new, 284 KB, with licence files)
  - `js/element-view.js`, `js/main.js`, `js/world-room.js`, `js/world-gyro.js`: labels drawn after each frame
  - `js/model-preview.js`: same labels on `?models`
  - `js/models/pilaster.js` (v2), `js/elements.js` (short texts, auto sides, Pilaster labels), `reference/measurements.txt`
  - `index.html` (`?style`, labels layer, local fonts), `css/style.css` (label style)
  - `tools/test-labels.js` (new), `tools/test-models.js` (Pilaster v2 parts)
- **Tested:** emulated Pixel 7, iPhone 14 and the short iPhone SE: all 7 models in the AR view (gyro) and on `?models`, also zoomed in and turned all the way round: no overlaps, no crossing lines (24 / 24 checks on each phone), only 3–4 side changes per full turn. Models, element view, explore and intro tests all pass on Pixel 7 + iPhone 14. Pilaster v2: about 25,600 triangles, 52 pieces (budget OK). No errors.
- **Not testable here:** real room AR (walking round the model with the labels), real speed on your Oppo.

### 2026-12-11 – Phase C2: real models, built in code
- **Change of plan:** no SketchUp models. I built all the models in code from your measured drawing (sizes) and your photos (colours, details). Only the measurements were saved (`reference/measurements.txt`); your drawing, the entrance crop and the entrance photo are NOT in the project.
- **Built (all v1):** Horseshoe Arch (ground-floor bay with fan grille + gate), Pointed Arch (3 verandah bays, curving inward at the springing), Rounded Arch (side bay, also curving inward), Octagonal Corner Tower (3 tiers up to the top cornice, no dome), Dome (serrated parapet, 8 small domes, drum, onion dome, stepped finial, spire), Pilaster (both piers + chhatris + plain wall between), Red & White Brick (wall section with a toothed end). Arches now sit in a 3-arch frame. Label arrows moved onto the new parts (texts still DRAFT). New `?models` preview page.
- **Files added/changed:**
  - `js/models/` (new): `common.js` (textures, materials, shape tools), one file per model, `index.js` (model list + reference photos)
  - `js/model-preview.js` (new): the `?models` page
  - `js/element-view.js`: uses the code-built models; 3-arch frame
  - `js/elements.js`: model names, 3 arch types (Tudor + Elliptical removed), new arrow points
  - `index.html`, `css/style.css`: `?models` page
  - `reference/` (unzipped from `reference.zip`, zip removed) + `reference/measurements.txt` (new)
  - `tools/test-models.js` (new), `tools/test-element.js` (3 arches)
  - Removed: `assets/models/*.glb` (placeholders), `tools/make-placeholder-models.py`, `tools/make-arches.py`
  - `README.md`, `CLAUDE.md`
- **Tested:** emulated Pixel 7 + iPhone 14: every model builds in about 0.1–0.2 s, has all its named parts, the right height (tower 16.92 m, dome 12.51 m from the cornice to the spire tip = 29.43 m from the street), and stays far under the phone budget (largest: tower, about 26,000 triangles; files a few KB each). All label arrows land on their parts. Element view: all 5 dots open, the 3-arch frame, swap, gestures, Back, 5 / 5 ✅. Phase A + B tests still pass. No errors.
- **Not testable here:** real speed on your Oppo, and how the models look over the real camera.

### 2026-12-03 – Move fix + Phase C: element view, 3D infographic, gestures
- **Move bug cause (simple words):** your tap DID reach the AR, but my code only accepted it if the yellow ring was "live" at that exact split-second, and it listened to taps on only one "channel". On your phone the tap was thrown away silently. Now: taps are heard on the AR session itself, the last floor position is remembered for 1.5 s, it places where your finger tapped, and there's a ✓ Place here button as a backup.
- **Built:** element view in AR (fade facade → model in the same spot), 4 new arch placeholder models with correct geometry, 2 × 2 arch grid with focus/swap, 3D infographic labels (stacked above/below so they're readable on a phone), all 4 gestures + Reset, Back → green dot + progress, `?debug` on-screen log.
- **Files added/changed:**
  - `js/element-view.js` (new): 3D model view, arch grid, fading, gestures on the model
  - `js/infographic.js` (new): floating labels + lines + arrows
  - `js/gestures.js` (new): drag / pinch / two-finger move / twist / tap
  - `js/world-room.js`: Move fix, Place here, element-view mode, debug log
  - `js/world-gyro.js`, `js/explore-scene.js`: element-view mode, facade fade out/in
  - `js/main.js`: element view flow, Back / ▦ All / ↺ Reset / ✓ Place here / ✕ Cancel
  - `js/elements.js`: DRAFT labels + 4 arch types (old style/material/function text removed)
  - `assets/models/arch-horseshoe/pointed/tudor/elliptical.glb` (new, about 9 KB each); `arch.glb` removed
  - `tools/make-arches.py`, `tools/test-element.js` (new); `index.html`, `css/style.css`, `README.md`, `CLAUDE.md`
- **Tested:** emulated Pixel 7 + iPhone 14 (gyro mode): every dot opens its model + labels; drag/pinch/two-finger move/twist all change the model, Reset restores; arches grid → Pointed → swap to Tudor → ▦ All; Back → green dot, progress 1 → 5 / 5 + 🎉; no errors. Phase A + B tests still pass. Fixed during testing: labels too small, 3 buttons wrapping, labels hitting the buttons on short iPhone screens.
- **Not testable here:** the Move fix in real room AR, and gestures in real room AR. Your Oppo is the test.

### 2026-12-03 – Phase B: explore the facade in the room
- **Built:** room AR for Android (floor finding, 📍 Move), gyro AR for iPhone + fallback (🔄 Recenter), automatic mode choice, Play Store card, floating facade with 5 dots + labels, progress bar, ⟲ Restart, `?edit` dot helper, testing links `?mode=room` / `?mode=gyro` / `?skip`.
- **Files added/changed:**
  - `js/explore-scene.js` (new): floating facade, dots, labels, easy tapping
  - `js/world-room.js` (new): Android room AR (floor, Move)
  - `js/world-gyro.js` (new): gyro AR (camera behind + motion sensors, Recenter)
  - `js/device.js` (new): picks room AR or gyro
  - `js/main.js`: connects intro → explore, buttons, progress, Restart
  - `js/config.js`: new `EXPLORE` settings (facade file name, size, distance, dot and tap sizes)
  - `js/elements.js`: facade file name moved to `config.js`
  - `index.html`, `css/style.css`: floor hint, progress bar, Move/Recenter/Restart, Play Store card
  - `tools/test-explore.js` (new): automated explore tests
  - `README.md`, `CLAUDE.md`: Phase B + "remember for later" notes
- **Tested:** emulated Pixel 7 + iPhone 14 (gyro mode): the facade appears centred, turning moves it, Recenter brings it back, tapping NEXT TO a dot still works, the label + note show, Restart returns to the card, no errors. iPhone motion permission asked inside the tap ✅. "Room AR fails" → gyro + Play Store card ✅. `?edit` shows dot positions ✅. Fixed: motion sensors were ignored on newer Chrome; the facade was wider than the screen.
- **Not testable here:** real room AR (floor, Move, walking around), real iPhone Safari. Your Oppo is the real test.

### 2026-12-03 – Sharing the project + card/QR ideas
- Wrote a ready-to-send message for your lecturer: open the card image on a laptop, then open the live link on a phone in Chrome/Safari (not inside WhatsApp).
- Explained why the card alone can't open the website (only apps can recognise a picture without a link). Ideas for later: a **QR code printed on the card** (one object, one tap) and an optional **NFC sticker** (touch the phone to the card).
- **Files changed:** `PROGRESS.md` only. No code changes.
- **Tested:** nothing new (you are testing Phase A on your phone).

### 2026-12-03 – Phase A: card intro built (new direction)
- **Built:** new full-screen camera app; card scanning with MindAR; "card comes alive" animation; glowing AR-style buttons; placeholder textile motifs and intro sound.
- **Files added/changed:**
  - `index.html`: rebuilt as a full-screen camera with floating buttons
  - `css/style.css`: rebuilt with glowing, see-through AR buttons
  - `js/config.js`: **one place** to swap the card, motifs and sound
  - `js/intro.js`: card scanning + "comes alive" animation
  - `js/main.js`: the order of the experience + buttons
  - `js/app.js`: removed (old web-page version)
  - `assets/targets/card.mind`: the scanner's memory of the placeholder card
  - `assets/intro/motif-1…6.png`: songket, batik flower, pucuk rebung, kawung, clove star, awan larat (placeholders)
  - `assets/sounds/intro.mp3`: placeholder pop + chime
  - `vendor/`: three.js + MindAR stored inside the project (no outside websites needed)
  - `tools/`: helper scripts (compile card, fake-camera tests, motifs, models)
  - `README.md`, `CLAUDE.md`: updated for the new direction
- **Tested:** emulated Pixel 7 and iPhone 14 with a fake camera showing the card: card found in about 5 s, button after about 9 s, no errors. Blocked camera → friendly message ✅. Fixed: the rising card looked white and was too big.

### 2026-12-03 – Published to GitHub Pages + real facade photo
- Used your facade photo, placed the dots, marked the info text as DRAFT, made the placeholder card, published the site and made the QR code.

### 2026-12-03 – Phase 1 built (old web-page version)
- Facade page with hotspots, 3D viewer + info card, progress x / 5. Replaced by the new AR-only direction.

## Not working yet / known issues
- **G2 not tested on real phones:** a real voice, echo, how loud it is, WhatsApp, the gallery, real iPhones, and the mic question in room AR (the phone may close AR to ask; then "Back to room AR" helps). **Snap.** Fix: test on your Oppo and an iPhone.
- **Small, rare (also in the live version since round 4 part 2, not fixed):** in Explore, after sliding the building with two fingers at normal size, it can stay about 5 % bigger and a little to the side (2 to 4 of about 90 slides on the test computer). A pinch smaller puts it back. Fix it only if Hanna asks.
- Camera mode follows turning and tilting, not walking (it can't feel steps). The model is still always in the middle. **Explore.** By design.
- The label cards are small (about 1/5 of the screen) so the text is small; turned sideways a card is seen edge-on, and from some angles a card can be behind the model (like a real sign). **Element view.** Fix: pinch to zoom or step closer; tell me if the cards should be bigger.
- In the pop-up, how far the entrance and tower stand forward is made bigger on purpose, to look 3D. It is not a real measurement. **Intro.** By design.
- Tower v3: the door, gate and stair-opening sizes are estimated from your photos (the drawing shows the stair openings blind). **Models.** Fix: tell me if a size looks wrong.
- Models are simplified: jali patterns, brackets and grilles are simple; depths (how far things stick out) are estimated from photos. **Models.** Fix: your feedback ("Tower v2: …").
- iPhone: Save opens the photo/video, then "Save to Photos"; real Safari recording is untested. **Snap.** Fix: borrow an iPhone.
- The test computer can't test real Safari, real iPhone permissions or real speed. **All.** Fix: borrow an iPhone before the exhibition.
- The first visit downloads about 1.2 MB before Start works (a % shows in the button); later visits load from the phone. **Intro.** Fix: check once on the venue Wi-Fi.
- Restart loads the page again, so an iPhone will probably ask for the camera again. **Explore.** By design.
- Android room AR opens the camera a second time (AR needs the camera for itself). **Explore.** By design.
- WhatsApp's own browser is not always recognisable, so the "Open in Chrome or Safari" card may not appear at once there; if the camera is then blocked, the camera help offers it. **Intro.** Fix: scan the QR with the phone's own camera; it normally opens the browser.
- The "camera blocked" steps use the menu names from Apple's and Google's help pages; they were not checked on a real phone, and another version can look a little different. **Camera help.** Fix: check once on your Oppo and an iPhone.
- Info text is still a DRAFT. **Element view.** Fix: you send corrections.
- Facade v1: how far the towers stand in front of the wings (1.3 m) and the verandah depth (≈ 2.65 m) are estimates; sides and back are simplified. **Explore.** Fix: send a floor plan.

## Files I still need to provide
- **Feedback on the 7 models** (use the `?models` page and the version numbers)
- Answers to the "unclear" list in chat (heights, tower back, depths), if you know them
- Optional: a **floor plan** (to correct how far the towers stand forward and the verandah depth)
- Corrected **label texts** (from your Measured Drawing Report) + which parts the arrows should point to: fill in `CONTENT-TEMPLATE.md`
- Optional: your own motif images and sounds

## Next steps
1. **G2** is live (2026-12-26): test on your Oppo and an iPhone (music, sound in the video, mic, room AR + mic question, WhatsApp, gallery).
2. **Real content:** fill in `CONTENT-TEMPLATE.md` → I put it in `js/content.js` → when all is checked, say "final content".
3. I refine the models (v2, v3…) whenever you send feedback.

## Questions for me
- New 3D pop-up: does it look 3D enough straight from the front? Does it play smoothly? Is the title easy to read?
- Ask a friend who has never seen the app to try it: do they understand the 2 scans without help?
- Animate: is the bounce and spin playful enough? Should any element separate differently?
- Does the 3D facade look right to you? Do the towers stand about 1.3 m in front of the wings?
- Tower v3: do the stair openings, band and the 2 doors match the real tower?
- Does the facade start at a good distance and height in room AR?
- Pilaster v2: is anything missing on the entrance bay?
- Do the gestures feel natural (turn, zoom)?
- Is the plinth about 0.40 m (street → ground floor level)? That makes your heights add up to 29.43 m.
- Do the models look like the real building? What should change first?
