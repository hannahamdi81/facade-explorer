/* =========================================================
   NEW CARD: one command to swap in a new card picture.
   1. put the picture in cards/inbox/  (PNG best; JPG / WebP also work)
   2. run:  node tools/new-card.js
   It then:
     - copies it to assets/card/card.png (the newest picture in the inbox)
     - compiles assets/card/card.mind (+ .gz, the zipped copy phones download): the scanner's memory of the card,
       made from a copy 500 px wide (a small download). If the scan report is not GOOD it tries 700, then 900 px.
     - reads the QR and checks it opens the live link
     - cuts out the drawn facade for the stand sign (assets/card/facade-*.png); if that fails it warns and goes on
       (the 3D pop-up is real 3D work in js/popup-box.js: it needs NO picture of the card and NO changes for a new card)
     - updates the card's size in js/config.js (CARDS.final.aspect)
     - makes a pretend-camera video (cards/report/card.y4m) for the tests
     - runs the scan tests (with and without the QR) and writes cards/report/scan-report.md
   It starts its own small web server (no need to run one first).
   Nothing here is published: assets/card/, cards/inbox/ and cards/report/ are git-ignored
   until you say "OK to publish".
   Options: --quick (fewer scan tests), --keep (leave the picture in the inbox)
   Needs: node + playwright, python3 + numpy, pillow, opencv-python-headless, ffmpeg
   ========================================================= */
const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = path.join(__dirname, "..");
const INBOX = path.join(ROOT, "cards", "inbox");
const CARD_DIR = path.join(ROOT, "assets", "card");
const REPORT = path.join(ROOT, "cards", "report");
const PORT = +process.env.PORT || 8091;
const LIVE = "https://hannahamdi81.github.io/facade-explorer/";
const WIDTHS = [500, 700, 900];
const step = (n, msg) => console.log(`\n[${n}/8] ${msg}`);
// waits WITHOUT blocking: our own little web server must keep answering while a step runs
const run = (cmd, args, env = {}) => new Promise((ok, no) => {
  const c = spawn(cmd, args, { cwd: ROOT, stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, ...env } });
  let out = ""; c.stdout.setEncoding("utf8"); c.stdout.on("data", (d) => { out += d; });
  c.on("error", no); c.on("close", (code) => (code ? no(new Error(`${args.find((x) => /tools\//.test(x)) || cmd} stopped with code ${code}\n${out}`)) : ok(out)));
});

/* a tiny static server for the browser steps */
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".mind": "application/octet-stream",
  ".mp3": "audio/mpeg", ".woff2": "font/woff2", ".ttf": "font/ttf", ".md": "text/plain" };
function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    const f = path.join(ROOT, path.normalize(p).replace(/^(\.\.[/\\])+/, ""));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream" });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((ok) => srv.listen(PORT, () => ok(srv)));
}

(async () => {
  const pics = fs.existsSync(INBOX) ? fs.readdirSync(INBOX).filter((f) => /\.(png|jpe?g|webp)$/i.test(f))
    .map((f) => ({ f, t: fs.statSync(path.join(INBOX, f)).mtimeMs })).sort((a, b) => b.t - a.t) : [];
  if (!pics.length) { console.log("No picture in cards/inbox/. Put your card picture there (PNG best), then run this again."); process.exit(1); }
  const src = path.join(INBOX, pics[0].f);
  fs.mkdirSync(CARD_DIR, { recursive: true }); fs.mkdirSync(path.join(CARD_DIR, "test"), { recursive: true }); fs.mkdirSync(REPORT, { recursive: true });

  step(1, `picture: ${pics[0].f}`);
  const info = JSON.parse(await run("python3", ["-I", "-c", `
import sys, json
from PIL import Image
im = Image.open(sys.argv[1]); dpi = im.info.get("dpi", (0, 0))[0]
im.convert("RGB").save(sys.argv[2])
W = 400; im.convert("RGB").resize((W, round(im.height * W / im.width)), Image.LANCZOS).save(sys.argv[3], quality=55, method=6)   # the faint card in the scan frame
print(json.dumps({"w": im.width, "h": im.height, "dpi": round(float(dpi)), "format": im.format}))`, src, path.join(CARD_DIR, "card.png"), path.join(CARD_DIR, "card-faint.webp")]));
  console.log(`   ${info.w} × ${info.h} px, ${info.format}${info.dpi ? `, ${info.dpi} dpi` : ""} → assets/card/card.png`);
  if (info.w < 900) console.log("   ⚠ small picture: 1200 px wide or more scans better");
  if (info.format === "JPEG" || info.format === "WEBP") console.log("   ⚠ JPG / WebP can blur fine lines: a PNG export is better if you have one");

  const srv = await serve();
  const URL = `http://localhost:${PORT}/`;
  try {
    const compile = async (w) => {
      const out = await run("node", ["tools/compile-card.js", "/assets/card/card.png", "assets/card/card.mind"], { URL, WIDTH: w });
      if (hasQr) await run("node", ["tools/compile-card.js", "/assets/card/test/card-noqr.png", "assets/card/test/card-noqr.mind"], { URL, WIDTH: w });
      return out.trim();
    };
    let hasQr = false;
    step(2, `compiling the scan target from a copy ${WIDTHS[0]} px wide (assets/card/card.mind) …`);
    console.log("   " + await compile(WIDTHS[0]));

    step(3, "QR check");
    const chk = JSON.parse(await run("python3", ["-I", "tools/card-check.py", "assets/card/card.png", "--noqr", "assets/card/test/card-noqr.png"]));
    if (!chk.qr) console.log("   ⚠ no QR found on the card (fine if the QR is on the back or the stand)");
    else console.log(`   ${chk.qr.text === LIVE ? "✔" : "✘ NOT THE LIVE LINK:"} ${chk.qr.text} (about ${chk.qr.sizeMm} mm wide)`);
    if (chk.qr) { hasQr = true; await run("node", ["tools/compile-card.js", "/assets/card/test/card-noqr.png", "assets/card/test/card-noqr.mind"], { URL, WIDTH: WIDTHS[0] }); }

    step(4, "cutting out the facade for the stand sign …");
    try {
      console.log("   " + (await run("python3", ["-I", "tools/card-cutout.py", "assets/card/card.png", "assets/card", "--check", "cards/report/cutout-check.png"])).trim());
      console.log("   check the cut line by eye: cards/report/cutout-check.png");
    } catch (e) {
      console.log("   ⚠ could not cut out the facade from this picture. The 3D pop-up is fine, it does not use it.");
      console.log("     Only the stand sign (tools/make-sign.js) would still show the drawing from the old card.");
    }

    step(5, "card size in js/config.js");
    const cfgPath = path.join(ROOT, "js", "config.js");
    let cfg = fs.readFileSync(cfgPath, "utf8");
    const i = cfg.indexOf("final: {"), j = cfg.indexOf("},", i);
    const block = cfg.slice(i, j).replace(/aspect: [^,]+,/, `aspect: ${info.h} / ${info.w},`);
    cfg = cfg.slice(0, i) + block + cfg.slice(j);
    fs.writeFileSync(cfgPath, cfg);
    console.log(`   CARDS.final.aspect = ${info.h} / ${info.w}`);

    step(6, "pretend-camera video for the tests (cards/report/card.y4m)");
    await run("python3", ["-I", "tools/make-fake-camera.py", "assets/card/card.png", "cards/report"]);

    step(7, "scan tests (takes a few minutes) …");
    for (const w of WIDTHS) {
      if (w !== WIDTHS[0]) { console.log(`   not GOOD yet: trying a copy ${w} px wide …`); console.log("   " + await compile(w)); }
      await run("node", ["tools/scan-report.js", ...(process.argv.includes("--quick") ? ["--quick"] : [])], { URL });
      const { rating } = JSON.parse(fs.readFileSync(path.join(REPORT, "scan-report.json"), "utf8"));
      console.log(`   scan file from ${w} px: ${rating.toUpperCase()}`);
      if (rating === "good") break;
    }

    step(8, "done");
    console.log(fs.readFileSync(path.join(REPORT, "scan-report.md"), "utf8"));
    if (!process.argv.includes("--keep")) {
      const done = path.join(INBOX, "used"); fs.mkdirSync(done, { recursive: true });
      fs.renameSync(src, path.join(done, new Date().toISOString().slice(0, 10) + "-" + pics[0].f));
    }
    console.log("Next: test it with  ?card=final  (the live site keeps the old card until \"OK to publish\").");
  } finally { srv.close(); }
})().catch((e) => { console.error("FAILED:", e.message); process.exit(1); });
