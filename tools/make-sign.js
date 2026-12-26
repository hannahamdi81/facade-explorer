/* =========================================================
   MAKE SIGN: the printable 4R stand sign (102 × 152 mm, portrait), in the card's style:
   cream stamp sheet, brick red + navy, soft diamond pattern, a big QR (≈ 50 mm) to the
   live link, "Muzium Tekstil Negara", 3 steps in Bahasa Melayu + English, and the
   facade drawing from the card (assets/card/facade-cutout.png) along the bottom.
   Writes print/sign-4r.pdf (exact 4R size) + print/sign-4r.png (300 dpi, 1205 × 1795 px)
   + print/sign-4r.html. print/ is git-ignored (it contains the card drawing).
   Usage:  node tools/make-sign.js        (needs python3 + qrcode, and the card cut-out)
   The words come from js/content.js (signHeading, signScan, step1, step2, signSmall), so the sign and the app always say the same.
   ========================================================= */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const LINK = "https://hannahamdi81.github.io/facade-explorer/";
const UI = require("vm").runInNewContext(fs.readFileSync(path.join(ROOT, "js/content.js"), "utf8") + "\nCONTENT.ui");
const STEPS = [UI.signScan, UI.step1, UI.step2];
const C = { red: "#B23B2C", navy: "#1E2A4A", cream: "#FBF6EC", light: "#EDBBA9", mat: "#EAE0CB" };

const b64 = (f) => fs.readFileSync(path.join(ROOT, f)).toString("base64");
const cutout = path.join(ROOT, "assets/card/facade-cutout.png");
if (!fs.existsSync(cutout)) { console.error("No assets/card/facade-cutout.png: run node tools/new-card.js first"); process.exit(1); }

// QR modules (python qrcode, error correction M) → one SVG path, navy squares
const mods = JSON.parse(execFileSync("python3", ["-I", "-c", `
import json, sys, qrcode
q = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=0); q.add_data(sys.argv[1]); q.make(fit=True)
print(json.dumps([[1 if c else 0 for c in r] for r in q.modules]))`, LINK], { encoding: "utf8" }));
const n = mods.length;
let d = "";
mods.forEach((row, y) => row.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
const qrSvg = `<svg viewBox="-0.02 -0.02 ${n + 0.04} ${n + 0.04}" shape-rendering="crispEdges"><path fill="${C.navy}" d="${d}"/></svg>`;

const pattern = `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 40 40">
<path d="M20 4L36 20L20 36L4 20Z" fill="none" stroke="${C.light}" stroke-width="1.4" opacity=".75"/>
<path d="M20 15L25 20L20 25L15 20Z" fill="none" stroke="${C.light}" stroke-width="1.2" opacity=".8"/>
<circle cx="0" cy="0" r="1.6" fill="#B9BFC9"/><circle cx="40" cy="0" r="1.6" fill="#B9BFC9"/><circle cx="0" cy="40" r="1.6" fill="#B9BFC9"/><circle cx="40" cy="40" r="1.6" fill="#B9BFC9"/></svg>`)}`;

const html = `<!doctype html><html><head><meta charset="utf-8"><title>Facade Explorer: 4R stand sign</title><style>
@font-face { font-family: "Playfair Display"; font-weight: 900; src: url(data:font/woff2;base64,${b64("tools/sign/fonts/playfair-display-latin-900-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Playfair Display"; font-weight: 700; src: url(data:font/woff2;base64,${b64("tools/sign/fonts/playfair-display-latin-700-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Inter"; font-weight: 400; src: url(data:font/woff2;base64,${b64("assets/fonts/inter-latin-400-normal.woff2")}) format("woff2"); }
@font-face { font-family: "Inter"; font-weight: 600; src: url(data:font/woff2;base64,${b64("assets/fonts/inter-latin-600-normal.woff2")}) format("woff2"); }
@page { size: 102mm 152mm; margin: 0; }
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 102mm; height: 152mm; }
body { background: ${C.mat}; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
/* stamp sheet: cream with perforated (scalloped) edges */
.stamp { position: absolute; inset: 2.6mm; background: ${C.cream};
  -webkit-mask: radial-gradient(circle at 1.2mm 1.2mm, transparent 0.75mm, #000 0.8mm) -1.2mm -1.2mm / 2.4mm 2.4mm;
  mask: radial-gradient(circle at 1.2mm 1.2mm, transparent 0.75mm, #000 0.8mm) -1.2mm -1.2mm / 2.4mm 2.4mm; }
.sheet { position: absolute; inset: 5.6mm; border: 0.45mm solid ${C.navy}; overflow: hidden;
  background: ${C.cream} url("${pattern}") 0 0 / 4.6mm 4.6mm; }
h1 { position: absolute; left: 3mm; right: 3mm; top: 3.2mm; font: 900 9.5mm/0.98 "Playfair Display", serif; color: ${C.navy}; letter-spacing: -.01em; }
h1 span { display: block; text-align: right; color: ${C.red}; font-size: 10.8mm; }
.sub { position: absolute; left: 3.2mm; top: 15.6mm; font: 700 1.95mm/1.55 "Playfair Display", serif; letter-spacing: .3em; color: ${C.navy}; }
.sub b { color: ${C.red}; font-weight: 700; }
.rule { position: absolute; left: 3mm; right: 3mm; top: 23.7mm; border-top: .3mm solid ${C.navy}; }
.qr { position: absolute; left: 3.9mm; top: 36.8mm; width: 56.4mm; background: ${C.cream};
  border: .45mm solid ${C.navy}; outline: .3mm solid ${C.navy}; outline-offset: .9mm; padding: 2.8mm 2mm 2.2mm; text-align: center; }
.qr .note { margin-top: 1.7mm; font: 600 2.1mm/1.2 Inter, sans-serif; color: ${C.navy}; }
.qr .note small { display: block; margin-top: .4mm; font: 400 1.9mm/1.2 Inter, sans-serif; }
.two-scans { position: absolute; left: 3mm; right: 3mm; top: 25.4mm; height: 8.7mm; background: ${C.red}; color: ${C.cream}; border: .3mm solid ${C.navy}; text-align: center;
  font: 900 3.9mm/1 "Playfair Display", serif; letter-spacing: .02em; padding-top: 1mm; }
.two-scans small { display: block; margin-top: .55mm; font: 400 2.2mm/1 Inter, sans-serif; letter-spacing: 0; }
.qr svg { display: block; width: 50mm; height: 50mm; margin: 0 auto; }
ol { position: absolute; left: 62.6mm; right: 2.6mm; top: 36.6mm; list-style: none; }
li { margin-bottom: 3mm; display: flex; }
li i { flex: none; width: 4.6mm; height: 4.6mm; border-radius: 50%; background: ${C.red}; color: ${C.cream}; margin: .1mm 1.3mm .4mm 0;
  font: 900 2.9mm/4.6mm "Playfair Display", serif; text-align: center; font-style: normal; }
li p { font: 600 2.55mm/1.2 Inter, sans-serif; color: ${C.navy}; }
li p small { display: block; margin-top: .5mm; font: 400 2.2mm/1.2 Inter, sans-serif; color: ${C.navy}; opacity: .85; }
.facade { position: absolute; left: 6mm; right: 6mm; bottom: 2.6mm; }
.facade img { display: block; width: 100%; }
.base { position: absolute; left: 0; right: 0; bottom: 0; height: 2.6mm; background: ${C.red};
  background-image: linear-gradient(135deg, transparent 50%, ${C.cream} 50%), linear-gradient(225deg, transparent 50%, ${C.cream} 50%);
  background-size: 2.6mm 2.6mm; background-position: 0 0, 1.3mm 0; border-top: .4mm solid ${C.navy}; }
.url { position: absolute; right: 3.2mm; top: 98mm; width: 16mm; text-align: right; font: 400 1.6mm/1.3 Inter, sans-serif; color: ${C.navy}; opacity: .7; }
</style></head><body>
<div class="stamp"></div>
<div class="sheet">
  <h1>MUZIUM TEKSTIL<span>NEGARA</span></h1>
  <div class="sub">FACADE EXPLORER · <b>AR</b><br>KUALA LUMPUR</div>
  <div class="rule"></div>
  <div class="qr">${qrSvg}<div class="note">${UI.signSmall.bm}<small>${UI.signSmall.en}</small></div></div>
  <ol>${STEPS.map((t, i) => `<li><i>${i + 1}</i><p>${t.bm}<small>${t.en}</small></p></li>`).join("")}</ol>
  <div class="two-scans">${UI.signHeading.bm}<small>${UI.signHeading.en}</small></div>
  <div class="facade"><img src="data:image/png;base64,${b64("assets/card/facade-cutout.png")}"></div>
  <div class="base"></div>
</div>
</body></html>`;

(async () => {
  const out = path.join(ROOT, "print"); fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "sign-4r.html"), html);
  const b = await chromium.launch();
  const mm = 96 / 25.4, W = 102 * mm, H = 152 * mm;
  const p = await b.newPage({ viewport: { width: Math.round(W), height: Math.round(H) }, deviceScaleFactor: 1205 / W });
  await p.setContent(html, { waitUntil: "load" });
  await p.evaluate(() => document.fonts.ready);
  // layout check: the steps must not run into the facade drawing, nothing outside the sheet
  const lay = await p.evaluate(() => {
    const mm = 96 / 25.4, r = (s) => document.querySelector(s).getBoundingClientRect();
    const ol = r("ol"), img = r(".facade img"), qr = r(".qr"), sheet = r(".sheet"), h1 = r("h1");
    // (chhatris and pinnacles stand about 4.5 mm above the roof line) the facade's tallest part (the dome) is on the right ~20 %; its roof line is ~39 % of the width above the base
    const roofTop = img.bottom - img.width * 0.392, domeTop = img.top;   // (the 3.8 mm side margins keep the dome under the steps)
    return { qrMm: +(document.querySelector(".qr svg").getBoundingClientRect().width / mm).toFixed(1),
      stepsBottomMm: +((ol.bottom - sheet.top) / mm).toFixed(1), qrBottomMm: +((qr.bottom - sheet.top) / mm).toFixed(1),
      roofTopMm: +((roofTop - sheet.top) / mm).toFixed(1), domeTopMm: +((domeTop - sheet.top) / mm).toFixed(1),
      ok: ol.bottom < domeTop - 2 && qr.bottom + 0.9 * mm + 1 < roofTop - img.width * 0.045 && r(".two-scans").bottom < qr.top - 1 && r(".two-scans").top > r(".rule").bottom && ol.right <= sheet.right && h1.right <= sheet.right };
  });
  if (!lay.ok) console.log("⚠ LAYOUT: something overlaps (see the numbers below)");
  await p.pdf({ path: path.join(out, "sign-4r.pdf"), width: "102mm", height: "152mm", printBackground: true, preferCSSPageSize: true });
  await p.screenshot({ path: path.join(out, "sign-4r.png"), clip: { x: 0, y: 0, width: W, height: H } });
  await b.close();
  // PNG at 300 dpi (metadata)
  execFileSync("python3", ["-I", "-c", `
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert("RGB"); im = im.resize((1205, 1795), Image.LANCZOS) if im.size != (1205, 1795) else im
im.save(sys.argv[1], dpi=(300, 300)); print(im.size)`, path.join(out, "sign-4r.png")], { stdio: "inherit" });
  console.log("layout (CSS px):", JSON.stringify(lay));
  console.log("wrote print/sign-4r.pdf, print/sign-4r.png, print/sign-4r.html");
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
