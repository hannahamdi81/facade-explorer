/* =========================================================
   CONTENT: ALL THE WORDS VISITORS SEE, IN ONE FILE
   ---------------------------------------------------------
   HOW TO EDIT (safe rules):
   1. Only change the words BETWEEN the quotes "like this".
      Keep the quotes, the commas at the end of lines and the
      names before the colons (title:, text:, name: …).
   2. If your text needs a double quote inside, write \" (single ' is fine)
   3. Length limits (checked by `node tools/test-content.js`):
      - label title : ONE line on the card (about 11 letters)
      - label text  : at most TWO short lines (about 22 letters in total)
      The full list with every limit is in CONTENT-TEMPLATE.md.
   4. When a label is checked against the Measured Drawing Report,
      change `draft: true` to `draft: false`.
   5. When ALL the content is final, set FINAL_CONTENT = true
      below. Then the test fails if anything is still a draft.
   Where the arrows point (the `point` numbers), the dot positions
   and the colours stay in js/elements.js.
   ========================================================= */

const FINAL_CONTENT = false;

const CONTENT = {
  /* ---------- the 5 elements: name + label cards ---------- */
  elements: {
    arch: {
      name: "Arches", draft: true,
      types: {
        horseshoe: {
          name: "Horseshoe Arch", draft: true,
          labels: {
            curve:   { title: "Curve", text: "Past a half-circle", draft: true },
            ring:    { title: "Arch ring", text: "White, a slight point", draft: true },
            impost:  { title: "Impost", text: "Block where it rises", draft: true },
            grille:  { title: "Fan grille", text: "Iron fan over gate", draft: true },
          },
        },
        pointed: {
          name: "Pointed Arch", draft: true,
          labels: {
            apex:       { title: "Apex", text: "Two curves meet", draft: true },
            curve:      { title: "Curve", text: "Turns in at the base", draft: true },
            column:     { title: "Columns", text: "Slim, carry the arcade", draft: true },
            balustrade: { title: "Balustrade", text: "Low pierced wall", draft: true },
          },
        },
        rounded: {
          name: "Rounded Arch", draft: true,
          labels: {
            round:   { title: "Round arch", text: "Half-circle, wide bay", draft: true },
            curve:   { title: "Curve", text: "Turns in, low", draft: true },
            capital: { title: "Capital", text: "Tall block on a column", draft: true },
            pier:    { title: "Pier", text: "Brick + white bands", draft: true },
          },
        },
      },
    },
    tower: {
      name: "Octagonal Corner Tower", draft: true,
      labels: {
        jali:   { title: "Jali", text: "Lattice on all 8 faces", draft: true },
        front:  { title: "Arches", text: "3 round, one level", draft: true },
        stair:  { title: "Stairs", text: "Step up the stair", draft: true },
        doors:  { title: "Doors", text: "Ground + first floor", draft: true },
        blind:  { title: "Blind arch", text: "5 on the outer faces", draft: true },
      },
    },
    dome: {
      name: "Dome", draft: true,
      labels: {
        finial:   { title: "Finial", text: "Rings + a tall spire", draft: true },
        onion:    { title: "Onion dome", text: "Mughal bulb on a drum", draft: true },
        small:    { title: "8 domes", text: "Each with a finial", draft: true },
        parapet:  { title: "Parapet", text: "Petals at the base", draft: true },
      },
    },
    pilaster: {
      name: "Pilaster", draft: true,
      labels: {
        chhatri:  { title: "Chhatri", text: "Domed, wide eave", draft: true },
        crown:    { title: "Crown arch", text: "Half-circle, petal edge", draft: true },
        pier:     { title: "Pier", text: "Bands step out", draft: true },
        entrance: { title: "Entrance", text: "Horseshoe + fan grille", draft: true },
      },
    },
    brick: {
      name: "Red & White Brick", draft: true,
      labels: {
        bond:   { title: "Brick bond", text: "Rows overlap", draft: true },
        band:   { title: "White band", text: "'Blood and bandage'", draft: true },
        red:    { title: "Red brick", text: "Warm bare clay", draft: true },
        plinth: { title: "Plinth", text: "Guards from splash", draft: true },
      },
    },
  },

  /* short building intro (for later use) */
  buildingIntro: {
    text: "Built in 1905 and designed by A.B. Hubback, this building first served the Federated Malay States Railways. Today it is the National Textile Museum.",
    draft: true,
  },

  /* ---------- buttons, hints and messages ----------
     { en: "English" } = an instruction, shown big.
     "just English"    = small buttons and names. */
  ui: {
    // top chip
    appName: "Facade Explorer",
    museum: "Muzium Tekstil Negara",
    // 1. start panel: the QR is done, now the card (two scans!)
    startTitle:  { en: "QR done! Now scan the CARD" },
    step1:       { en: "Point the camera at the whole card" },
    step2:       { en: "Wait, the museum pops up!" },
    allowHint:   { en: "Tap \"Allow\" if your phone asks" },
    startButton: { en: "Start" },
    startLoading: { en: "Loading {n} %" },
    gettingReady: { en: "Getting ready…" },
    updating:    { en: "Updating…" },
    startingCamera: { en: "Starting camera…" },
    // 2. scanning the card
    scanHint:    { en: "Fit the whole card in the frame" },
    scanTip:     { en: "Scan the whole card, not just the QR" },   // not found after INTRO.tipAfter seconds
    cardFound:   { en: "Card found!" },
    lostHint:    { en: "Point back at the card" },
    canMove:     { en: "You can move away from the card now" },
    exploreButton: { en: "Explore the facade" },
    // 3. tips: one at a time, each once per visit
    tipDot:      { en: "Tap a numbered dot" },
    tipDrag:     { en: "Drag to turn, pinch to zoom" },
    tipAnimate:  { en: "Tap Animate to see its parts" },
    tipArch:     { en: "Tap an arch" },
    allExplored: { en: "Well done! You explored it all" },
    // 4. camera problems (the menus of Safari and Chrome are different)
    cameraTitle: { en: "Camera needed" },
    cameraText:  { en: "Tap \"Allow\" when your phone asks" },
    cameraBlockedIphone:  { en: "Tapped \"Don't Allow\"? Safari: tap the icon next to the web address → Website Settings → Camera → \"Allow\"" },
    cameraBlockedAndroid: { en: "Tapped \"Block\"? Chrome: tap ⋮ → Site controls → Permissions → Camera → \"Allow\"" },
    tryAgain:    { en: "Try again" },
    // 5. inside an app (WhatsApp, Instagram …)
    inappTitle:  { en: "Open in Chrome or Safari" },
    inappText:   { en: "The camera may not work here" },
    inappSteps:  { en: "Tap ⋮ or …, then \"Open in browser\"" },
    inappChrome: { en: "Open in Chrome" },
    inappCopy: "Copy link",
    inappCopied: { en: "Link copied. Paste it into Chrome or Safari" },
    inappContinue: { en: "Try here anyway" },
    // explore
    progress: "{n} / {total} explored",
    restart: "Restart",
    arcoreText:  { en: "Want full AR? Install Google Play Services for AR (free)" },
    playStore: "Open Play Store",
    arcoreRetry: "Try room AR again",
    roomReopenFailed: { en: "AR could not reopen. Using camera mode" },
    // element view
    back: "Back",
    animate: "Animate",
    assemble: "Assemble",
    allArches: "All arches",
    modelFailed: { en: "Sorry, this model could not open" },
    // 6. snap
    snapFacadeTitle: "The Facade",
    snapHint:    { en: "Tap for a photo, hold for a video" },
    snapHintHandsFree: { en: "Tap to start and stop" },
    backToRoom: "Back to room AR",
    snapRoom:    { en: "This phone can't take the photo in this mode" },
    snapSwitch:  { en: "Switch to camera mode" },
    snapOr:      { en: "Or use your phone's screenshot" },
    save: "Save",
    share: "Share",
    retake: "Retake",
    yourPhoto: "Your photo",
    photoFailed: { en: "Sorry, the photo did not work" },
    videoFailed: { en: "Sorry, the video did not work" },
    micRefused:  { en: "The mic is off. Your video still records, without your voice" },
    noSound:     { en: "This video has no sound. Your phone can't record it" },
    // 7. the phone took the graphics away (too little memory)
    glLostText:  { en: "The picture stopped" },
    glLostButton: { en: "Tap to continue" },
    editMode: "Edit mode: tap the facade",
    // 8. only for the old stand sign (not used any more)
    signHeading: { en: "2 scans: the QR, then the CARD" },
    signScan:    { en: "Scan the QR code" },
    signSmall:   { en: "Open in Chrome or Safari. Tap \"Allow\" if your phone asks" },
  },
};

/* T("key", {n: 1}) = the text on one line, with {n} replaced. */
function T(key, vars) {
  const s = CONTENT.ui[key];
  if (s == null) { console.warn("missing text", key); return key; }
  return withVars(typeof s === "string" ? s : s.en, vars);
}
function withVars(s, vars) { if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]); return s; }

/* setText(element, "key", {n: 1}) = write a text into the page; an instruction gets the big style (css: .en) */
function setText(el, key, vars) {
  const s = CONTENT.ui[key];
  if (s == null || typeof s === "string") { el.textContent = T(key, vars); return; }
  const x = document.createElement("span"); x.className = "en"; x.textContent = T(key, vars);
  el.replaceChildren(x);
}

/* fill every element that has data-text="key" */
function fillTexts(root) {
  (root || document).querySelectorAll("[data-text]").forEach((el) => setText(el, el.dataset.text));
}
