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

  /* ---------- buttons, hints and messages ---------- */
  ui: {
    // top chip + start
    appName: "Facade Explorer",
    museum: "Muzium Tekstil Negara",
    loadingAR: "Loading AR…",
    updating: "Updating…",
    startLoading: "Loading {n} %",
    startingCamera: "Starting camera…",
    startButton: "Start AR",
    startText: "Turn your sound on, then point your camera at the card.",
    gettingReady: "Getting ready…",
    scanHint: "Point your camera at the facade card",
    lostHint: "Point back at the card to see it again",
    // the phone took the graphics away (too little memory)
    glLostText: "The picture stopped.",
    glLostButton: "Tap to continue",
    exploreButton: "Explore the facade",
    // camera problems
    cameraTitle: "Camera needed",
    cameraText: "This AR experience uses your camera. Please tap <b>Allow</b> when your phone asks.",
    cameraBlocked: "If you tapped \"Block\": tap the lock icon next to the web address → <b>Permissions</b> → turn <b>Camera</b> on, then try again.",
    tryAgain: "Try again",
    // inside an app (WhatsApp, Instagram …)
    inappTitle: "Open in Chrome or Safari",
    inappText: "This page is open inside another app, which may block the camera. Please open it in <b>Chrome</b> (Android) or <b>Safari</b> (iPhone).",
    inappSteps: "Tap the <b>⋮</b> or <b>…</b> menu, then <b>Open in browser</b>. Or copy the link and paste it into Chrome / Safari.",
    inappChrome: "Open in Chrome",
    inappCopy: "Copy link",
    inappCopied: "Link copied: paste it into Chrome or Safari",
    inappContinue: "Try here anyway",
    // explore
    progress: "{n} / {total} explored",
    allExplored: "You explored the whole facade!",
    recenter: "Recenter",
    restart: "Restart",
    iosTip: "Tip: hold your phone steady and turn around slowly",
    arcoreText: "<b>Want the full room AR?</b><br>Install <b>Google Play Services for AR</b> (free), then tap Try again.",
    playStore: "Open Play Store",
    arcoreRetry: "Try room AR again",
    roomReopenFailed: "Room AR could not reopen: staying in camera mode",
    // element view
    back: "Back",
    animate: "Animate",
    assemble: "Assemble",
    allArches: "All arches",
    tapArch: "Tap an arch to explore it",
    dragHint: "Drag to turn · Pinch to zoom",
    modelFailed: "Sorry, this model could not load",
    // snap
    snapFacadeTitle: "The Facade",
    snapHint: "Tap for a photo · Hold for a video",
    snapHintHandsFree: "Tap to start and stop a video",
    backToRoom: "Back to room AR",
    snapRoomNoCamera: "<b>Photo tip:</b> in room AR this phone can't add the camera picture to a photo.",
    snapRoomFailed: "<b>Photo tip:</b> the photo could not be made in room AR on this phone.",
    snapSwitch: "Switch to camera mode for the photo",
    snapOr: "Or use your phone's screenshot / screen recorder.",
    save: "Save",
    share: "Share",
    retake: "Retake",
    yourPhoto: "Your photo",
    photoFailed: "Sorry, the photo could not be made",
    videoStartFailed: "Sorry, the video could not start",
    videoSaveFailed: "Sorry, the video could not be saved",
    editMode: "Edit mode: tap the facade",
  },
};

/* T("key", {n: 1}) = the ui text, with {n} replaced. Used by the app code. */
function T(key, vars) {
  let s = CONTENT.ui[key];
  if (s == null) { console.warn("missing text", key); return key; }
  if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
  return s;
}

/* fill every element with data-text="key" (plain text) or data-html="key" (allows <b>) */
function fillTexts(root) {
  (root || document).querySelectorAll("[data-text]").forEach((el) => { el.textContent = T(el.dataset.text); });
  (root || document).querySelectorAll("[data-html]").forEach((el) => { el.innerHTML = T(el.dataset.html); });
}
