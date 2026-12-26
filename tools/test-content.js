/* =========================================================
   TEST CONTENT: do all the words in js/content.js fit?
   - every label title fits on ONE line of its card (no shrinking)
   - every label text fits on at most TWO lines of the small (1/5 screen) card
   - every element / arch name fits in its dot name tag
   - every label in js/elements.js has its text in content.js (and no text is unused)
   - every data-text key in index.html exists
   - every other text (buttons, hints, messages) has Malay AND English, unless it is in ENGLISH_ONLY;
     wherever the Malay names the phone's "Allow" button, "Benarkan" is there too
   - when FINAL_CONTENT = true: nothing may still be marked draft
   Measured in the browser with the real card fonts, exactly as the cards draw them.
   Run:  python3 -m http.server 8080   then   node tools/test-content.js
   Also writes the limits table used by CONTENT-TEMPLATE.md (tools/out/content-limits.json).
   ========================================================= */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");

const URL = process.env.URL || "http://localhost:8080/";

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(URL + "index.html?style", { waitUntil: "load" });
  await page.waitForFunction(() => typeof CONTENT !== "undefined" && typeof ELEMENTS !== "undefined");
  const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
  const htmlKeys = [...html.matchAll(/data-text="(\w+)"/g)].map((m) => m[1]);

  const r = await page.evaluate(async (htmlKeys) => {
    const L = await import("/js/labels3d.js");
    await L.loadLabelFonts();
    await document.fonts.load('700 60px "Barlow Condensed"');
    const g = document.createElement("canvas").getContext("2d");
    // dot name tag (facade-dots.js: 640 × 140 canvas, ui-paint nameTag): text must end before the sparkles
    const TAG_FONT = '700 60px "Barlow Condensed", "Arial Narrow", sans-serif';
    const H = 140, pad = 0.16 * H, bh = H - 2 * pad - 7, tagMax = (640 - 2 * pad - 7) - bh * 1.28;   // same as ui-paint nameTag
    const tag = (name) => { g.font = TAG_FONT; return g.measureText(String(name).toUpperCase()).width; };

    const rows = [], problems = [], drafts = [];
    const check = (where, label, elId) => {
      const m = L.measureLabel(label.title, label.text);
      const row = { where, key: label.key, title: label.title, text: label.text,
        titleW: Math.round(m.titleW), titleMax: Math.round(m.maxW), lines: m.lines, lineTexts: m.lineTexts };
      rows.push(row);
      if (!m.titleFits) problems.push(`${where}: title "${label.title}" is too long (${row.titleW} of ${row.titleMax} px): shorten it`);
      if (m.lines > 2) problems.push(`${where}: text "${label.text}" needs ${m.lines} lines (max 2): shorten it`);
      if (!label.text) problems.push(`${where}: text is empty`);
    };
    const names = [];
    for (const el of ELEMENTS) {
      const src = CONTENT.elements[el.id];
      if (!src) { problems.push(`content.js has no element "${el.id}"`); continue; }
      const groups = el.types ? el.types.map((t) => [t, src.types[t.id], `${el.id} / ${t.id}`]) : [[el, src, el.id]];
      names.push([el.id, src.name, tag(src.name)]);
      if (src.draft) drafts.push(`${el.id} name`);
      for (const [obj, s, where] of groups) {
        if (!s) { problems.push(`content.js has no "${where}"`); continue; }
        if (obj !== el) { names.push([where, s.name, tag(s.name)]); if (s.draft) drafts.push(`${where} name`); }
        const used = new Set();
        for (const l of obj.labels) {
          used.add(l.key);
          const t = s.labels[l.key];
          if (!t) { problems.push(`${where}: label key "${l.key}" (elements.js) has no text in content.js`); continue; }
          if (t.draft) drafts.push(`${where} · ${l.key}`);
          check(`${where} · ${l.key}`, { key: l.key, title: t.title, text: t.text });
        }
        for (const k of Object.keys(s.labels)) if (!used.has(k)) problems.push(`${where}: content.js label "${k}" is not used in elements.js (no arrow point)`);
      }
    }
    // names: the dot name tag shrinks a long name, but not below 75 % (else it gets hard to read)
    for (const [where, name, w] of names) if (w > tagMax / 0.75) problems.push(`${where}: name "${name}" is too long for the dot name tag (${Math.round(w)} px, max ${Math.round(tagMax / 0.75)} px even when shrunk): shorten it`);
    if (CONTENT.buildingIntro.draft) drafts.push("buildingIntro");
    for (const k of htmlKeys) if (!(k in CONTENT.ui)) problems.push(`index.html uses text "${k}" which is missing in content.js ui`);
    for (const [k, t] of Object.entries(CONTENT.ui)) {
      if (ENGLISH_ONLY.includes(k)) { if (typeof t !== "string") problems.push(`ui "${k}" is in ENGLISH_ONLY: it must be just one text`); continue; }
      if (typeof t === "string" || !t.bm || !t.en) { problems.push(`ui "${k}" needs { bm: "...", en: "..." }`); continue; }
      if (/"Allow"(?! \/ "Benarkan")/.test(t.bm)) problems.push(`ui "${k}": the Malay must say "Allow" / "Benarkan"`);
      if ((t.bm.match(/\{\w+\}/g) || []).join() !== (t.en.match(/\{\w+\}/g) || t.bm.match(/\{\w+\}/g) || []).join()) problems.push(`ui "${k}": the {numbers} differ`);
    }
    for (const k of ENGLISH_ONLY) if (!(k in CONTENT.ui)) problems.push(`ENGLISH_ONLY names "${k}", which does not exist`);
    // a rough "letters" limit for the template: the widest letters-per-px seen
    return { rows, names: names.map(([w, n, px]) => ({ where: w, name: n, px: Math.round(px), max: Math.round(tagMax) })),
      problems, drafts, final: FINAL_CONTENT, both: Object.keys(CONTENT.ui).length - ENGLISH_ONLY.length, ui: CONTENT.ui };
  }, htmlKeys);

  fs.mkdirSync(path.join(__dirname, "out"), { recursive: true });
  fs.writeFileSync(path.join(__dirname, "out", "content-limits.json"), JSON.stringify(r, null, 2));

  let fail = 0;
  const ok = (cond, msg) => { console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`); if (!cond) fail++; };
  ok(errors.length === 0, `no page errors ${errors.join(" | ")}`);
  for (const row of r.rows) console.log(`      ${row.where.padEnd(28)} title ${String(row.titleW).padStart(3)}/${row.titleMax}px · text ${row.lines} line${row.lines > 1 ? "s" : ""}`);
  for (const n of r.names) console.log(`      name ${n.where.padEnd(22)} ${String(n.px).padStart(3)}/${n.max}px  ${n.name}${n.px > n.max ? `  (tag shrinks it to ${Math.round(100 * n.max / n.px)} %)` : ""}`);
  ok(r.problems.length === 0, `all ${r.rows.length} labels + ${r.names.length} names fit, keys match, ${r.both} texts in Malay + English` + (r.problems.length ? "\n        " + r.problems.join("\n        ") : ""));
  if (r.final || process.argv.includes("--final")) ok(r.drafts.length === 0, `FINAL content: nothing marked draft` + (r.drafts.length ? ` (${r.drafts.length} still draft: ${r.drafts.slice(0, 6).join(", ")}${r.drafts.length > 6 ? " …" : ""})` : ""));
  else console.log(`INFO  draft check is OFF (FINAL_CONTENT = false): ${r.drafts.length} texts still marked draft`);
  await browser.close();
  console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
  process.exit(fail ? 1 : 0);
})();
