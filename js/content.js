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
     { bm: "Bahasa Melayu", en: "English" } = shown on two lines: Malay big on top, English smaller below.
     "just English" = small buttons and names: one line, English only (their list is ENGLISH_ONLY below).
     Rules for the Malay: "Tekan" = a button, "Ketik" = something in the picture;
     wherever the phone's Allow button is named, write  \"Allow\" / \"Benarkan\"  (phones set to Malay may show "Benarkan"). */
  ui: {
    // top chip
    appName: "Facade Explorer",
    museum: "Muzium Tekstil Negara",
    // 1. start panel: the QR is done, now the card (two scans!)
    startTitle:  { bm: "QR selesai!\nSekarang imbas KAD", en: "QR done! Now scan the CARD" },     // \n = new line
    step1:       { bm: "Halakan kamera ke seluruh kad", en: "Point the camera at the whole card" },
    step2:       { bm: "Tunggu, muzium akan timbul!", en: "Wait, the museum pops up!" },
    allowHint:   { bm: "Tekan \"Allow\" / \"Benarkan\" jika telefon bertanya", en: "Tap \"Allow\" if your phone asks" },
    startButton: { bm: "Mula", en: "Start" },
    startLoading: { bm: "Memuatkan {n} %", en: "Loading" },
    gettingReady: { bm: "Sebentar…", en: "Getting ready…" },
    updating:    { bm: "Mengemas kini…", en: "Updating…" },
    startingCamera: { bm: "Membuka kamera…", en: "Starting camera…" },
    // 2. scanning the card
    scanHint:    { bm: "Pastikan seluruh kad dalam bingkai", en: "Fit the whole card in the frame" },
    scanTip:     { bm: "Imbas seluruh kad, bukan QR sahaja", en: "Scan the whole card, not just the QR" },   // not found after INTRO.tipAfter seconds
    cardFound:   { bm: "Kad dijumpai!", en: "Card found!" },
    lostHint:    { bm: "Halakan semula ke kad", en: "Point back at the card" },
    canMove:     { bm: "Anda boleh bergerak sekarang", en: "You can move away from the card now" },
    exploreButton: { bm: "Teroka fasad", en: "Explore the facade" },
    // 3. tips: one at a time, each once per visit
    tipDot:      { bm: "Ketik titik bernombor", en: "Tap a numbered dot" },
    tipDrag:     { bm: "Seret untuk pusing, cubit untuk zoom", en: "Drag to turn, pinch to zoom" },
    tipAnimate:  { bm: "Tekan Animate untuk lihat bahagiannya", en: "Tap Animate to see its parts" },
    tipArch:     { bm: "Ketik satu gerbang", en: "Tap an arch" },
    allExplored: { bm: "Tahniah! Semua sudah diterokai", en: "Well done! You explored it all" },
    // 4. camera problems (the menus of Safari and Chrome are different)
    cameraTitle: { bm: "Kamera diperlukan", en: "Camera needed" },
    cameraText:  { bm: "Tekan \"Allow\" / \"Benarkan\" apabila telefon bertanya", en: "Tap \"Allow\" when your phone asks" },
    cameraBlockedIphone:  { bm: "Sudah tekan \"Don't Allow\"? Safari: tekan ikon di sebelah alamat web → Website Settings → Camera → \"Allow\" / \"Benarkan\"",
                            en: "Tapped \"Don't Allow\"? Safari: tap the icon next to the web address → Website Settings → Camera → \"Allow\"" },
    cameraBlockedAndroid: { bm: "Sudah tekan \"Block\"? Chrome: tekan ⋮ → Site controls → Permissions → Camera → \"Allow\" / \"Benarkan\"",
                            en: "Tapped \"Block\"? Chrome: tap ⋮ → Site controls → Permissions → Camera → \"Allow\"" },
    tryAgain:    { bm: "Cuba lagi", en: "Try again" },
    // 5. inside an app (WhatsApp, Instagram …)
    inappTitle:  { bm: "Buka dalam Chrome atau Safari", en: "Open in Chrome or Safari" },
    inappText:   { bm: "Kamera mungkin tidak berfungsi di sini", en: "The camera may not work here" },
    inappSteps:  { bm: "Tekan ⋮ atau …, kemudian \"Open in browser\"", en: "Tap ⋮ or …, then \"Open in browser\"" },
    inappChrome: { bm: "Buka dalam Chrome", en: "Open in Chrome" },
    inappCopy: "Copy link",
    inappCopied: { bm: "Pautan disalin. Tampal dalam Chrome atau Safari", en: "Link copied. Paste it into Chrome or Safari" },
    inappContinue: { bm: "Tetap cuba di sini", en: "Try here anyway" },
    // explore
    progress: "{n} / {total} explored",
    restart: "Restart",
    arcoreText:  { bm: "Mahu AR penuh? Pasang Google Play Services for AR (percuma)", en: "Want full AR? Install Google Play Services for AR (free)" },
    playStore: "Open Play Store",
    arcoreRetry: "Try room AR again",
    roomReopenFailed: { bm: "AR tidak dapat dibuka semula. Mod kamera digunakan", en: "AR could not reopen. Using camera mode" },
    // element view
    back: "Back",
    animate: "Animate",
    assemble: "Assemble",
    allArches: "All arches",
    modelFailed: { bm: "Maaf, model ini tidak dapat dibuka", en: "Sorry, this model could not open" },
    // 6. snap
    snapFacadeTitle: "The Facade",
    snapHint:    { bm: "Tekan untuk foto, tahan untuk video", en: "Tap for a photo, hold for a video" },
    snapHintHandsFree: { bm: "Tekan untuk mula dan berhenti", en: "Tap to start and stop" },
    backToRoom: "Back to room AR",
    snapRoom:    { bm: "Foto tidak boleh diambil dalam mod ini", en: "This phone can't take the photo in this mode" },
    snapSwitch:  { bm: "Tukar ke mod kamera", en: "Switch to camera mode" },
    snapOr:      { bm: "Atau guna tangkapan skrin telefon", en: "Or use your phone's screenshot" },
    save: "Save",
    share: "Share",
    retake: "Retake",
    yourPhoto: "Your photo",
    photoFailed: { bm: "Maaf, foto gagal diambil", en: "Sorry, the photo did not work" },
    videoFailed: { bm: "Maaf, video gagal dirakam", en: "Sorry, the video did not work" },
    // 7. the phone took the graphics away (too little memory)
    glLostText:  { bm: "Paparan terhenti", en: "The picture stopped" },
    glLostButton: { bm: "Tekan untuk sambung", en: "Tap to continue" },
    editMode: "Edit mode: tap the facade",
    // 8. only on the printed stand sign (tools/make-sign.js); its steps 2 and 3 are step1 and step2 above
    signHeading: { bm: "2 imbasan: QR, kemudian KAD", en: "2 scans: the QR, then the CARD" },
    signScan:    { bm: "Imbas kod QR", en: "Scan the QR code" },
    signSmall:   { bm: "Buka dalam Chrome atau Safari. Tekan \"Allow\" / \"Benarkan\" jika telefon bertanya", en: "Open in Chrome or Safari. Tap \"Allow\" if your phone asks" },
  },
};

/* these stay in English, on one line (small buttons, names, the test tools); every other text needs bm + en (tools/test-content.js) */
const ENGLISH_ONLY = ["appName", "museum", "inappCopy", "progress", "restart", "playStore", "arcoreRetry", "back", "animate", "assemble", "allArches",
  "snapFacadeTitle", "backToRoom", "save", "share", "retake", "yourPhoto", "editMode"];

/* T("key", {n: 1}) = the text on one line, with {n} replaced ("Malay / English" when there are two). */
function T(key, vars) {
  const s = CONTENT.ui[key];
  if (s == null) { console.warn("missing text", key); return key; }
  return typeof s === "string" ? withVars(s, vars) : `${withVars(s.bm, vars)} / ${withVars(s.en, vars)}`;
}
function withVars(s, vars) { if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]); return s; }

/* setText(element, "key", {n: 1}) = write a text into the page: Malay big, English smaller below (css: .bm, .en) */
function setText(el, key, vars) {
  const s = CONTENT.ui[key];
  if (s == null || typeof s === "string") { el.textContent = T(key, vars); return; }
  const line = (lang, cls, text) => { const x = document.createElement("span"); x.className = cls; x.lang = lang; x.textContent = withVars(text, vars); return x; };
  el.replaceChildren(line("ms", "bm", s.bm), line("en", "en", s.en));
}

/* fill every element that has data-text="key" */
function fillTexts(root) {
  (root || document).querySelectorAll("[data-text]").forEach((el) => setText(el, el.dataset.text));
}
