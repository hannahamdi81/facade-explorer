/* =========================================================
   SCAN REPORT: how well will the scanner find the card?  → good / OK / poor + why
   1. picture checks (tools/card-check.py): QR link, flat areas, repeating details
   2. the scanner's memory (.mind): how many detail points, how evenly spread
   3. pretend-camera runs in the real app (headless Chromium, the app's own MindAR):
      straight, tilted 30°, far away (small), dim light, a hand over a corner
      → found yes / no, how fast, lost again?
   4. the same runs with the QR area blanked out: does the QR help or hurt?
   Writes cards/report/scan-report.md (+ .json).
   Usage (site served on :8080):  node tools/scan-report.js [--card assets/card/card.png] [--mind assets/card/card.mind]
          [--noqr-mind assets/card/test/card-noqr.mind] [--quick]
   ========================================================= */
const { chromium } = require("playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const CARD = arg("--card", "assets/card/card.png");
const MIND = arg("--mind", "assets/card/card.mind");
const NOQR_PNG = arg("--noqr", "assets/card/test/card-noqr.png");
const NOQR_MIND = arg("--noqr-mind", "assets/card/test/card-noqr.mind");
const OUT = path.join(ROOT, "cards", "report");
const TMP = path.join(OUT, "videos");
const QUICK = process.argv.includes("--quick");
const LIVE = "https://hannahamdi81.github.io/facade-explorer/";
const URL = process.env.URL || "http://localhost:8080/";

const VARIANTS = [
  { id: "straight", name: "Straight on", opts: [] },
  { id: "tilted", name: "Tilted 30°", opts: ["--tilt", "30"] },
  { id: "far", name: "Far away (card half the size)", opts: ["--width", "150"] },
  { id: "dim", name: "Dim light", opts: ["--dim", "0.45"] },
  { id: "covered", name: "A hand over a quarter", opts: ["--cover", "0.25"] },
];

function py(script, args) { return execFileSync("python3", ["-I", path.join(__dirname, script), ...args], { cwd: ROOT, encoding: "utf8" }); }

async function mindStats(mindPath) {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"] });
  const p = await b.newPage();
  await p.goto(URL + "README.md");
  const r = await p.evaluate(async (src) => {
    const { Compiler } = await import("/vendor/mindar/mindar-image.prod.js");
    const d = new Compiler().importData(await (await fetch(src)).arrayBuffer())[0];
    const t0 = d.trackingData[0], m0 = d.matchingData[0];
    const grid = (pts, w, h) => {             // 4 × 6 cells: how many have points
      const cells = new Set(pts.map((q) => Math.min(3, Math.floor(q.x / w * 4)) + "," + Math.min(5, Math.floor(q.y / h * 6))));
      return cells.size;
    };
    const mpts = [...m0.maximaPoints, ...m0.minimaPoints];
    return { tracking: t0.points.length, trackingCells: grid(t0.points, t0.width, t0.height),
      matching: mpts.length, matchingCells: grid(mpts, m0.width, m0.height),
      matchingAllLevels: d.matchingData.reduce((a, l) => a + l.maximaPoints.length + l.minimaPoints.length, 0) };
  }, "/" + mindPath);
  await b.close();
  return r;
}

async function cameraRun(video, mind, label) {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist",
    "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-video-capture=${video}`] });
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, permissions: ["camera"] });
  const p = await ctx.newPage();
  const res = { label, found: false, seconds: null, lost: 0 };
  try {
    await p.goto(URL + `?autostart&keepscan&card=final&cardmind=${encodeURIComponent(mind)}`);
    await p.waitForFunction(() => window.FE_INTRO && window.FE_INTRO.ready, null, { timeout: 120000 });
    try {
      await p.waitForFunction(() => window.FE_INTRO.found !== null, null, { timeout: 15000 });
      res.found = true;
      res.seconds = await p.evaluate(() => window.FE_INTRO.found);
      await p.waitForTimeout(4000);                    // stays found? (lost + found again = shaky)
      res.lost = await p.evaluate(() => window.FE_INTRO.lostCount);
      await p.screenshot({ path: path.join(OUT, `run-${label}.png`) });
    } catch (e) { /* not found within 15 s */ }
  } finally { await b.close(); }
  return res;
}

(async () => {
  fs.mkdirSync(TMP, { recursive: true });
  console.log("1/4 picture checks …");
  const pic = JSON.parse(py("card-check.py", [CARD]));
  console.log("2/4 scanner memory …");
  const mind = await mindStats(MIND);
  const mindNoQr = fs.existsSync(path.join(ROOT, NOQR_MIND)) ? await mindStats(NOQR_MIND) : null;
  console.log("3/4 pretend-camera runs …");
  const runs = [], runsNoQr = [];
  for (const v of QUICK ? VARIANTS.slice(0, 2) : VARIANTS) {
    const vid = path.join(TMP, `${v.id}.y4m`);
    py("make-fake-camera.py", [CARD, TMP, "--name", v.id, "--frames", "60", ...v.opts]);
    const r = await cameraRun(vid, MIND, v.id); r.name = v.name; runs.push(r);
    console.log(`   ${v.name}: ${r.found ? `found in ${r.seconds} s${r.lost ? `, lost ${r.lost}×` : ""}` : "NOT found"}`);
    if (mindNoQr) {
      const vid2 = path.join(TMP, `${v.id}-noqr.y4m`);
      py("make-fake-camera.py", [NOQR_PNG, TMP, "--name", `${v.id}-noqr`, "--frames", "60", ...v.opts]);
      const r2 = await cameraRun(vid2, NOQR_MIND, `${v.id}-noqr`); r2.name = v.name; runsNoQr.push(r2);
      console.log(`   ${v.name} (no QR): ${r2.found ? `found in ${r2.seconds} s` : "NOT found"}`);
      fs.rmSync(vid2, { force: true });
    }
    fs.rmSync(vid, { force: true });
  }

  console.log("4/4 report …");
  // rating
  const why = [], good = [], bad = [];
  const foundAll = runs.every((r) => r.found), straight = runs[0];
  if (pic.flatPct <= 25) good.push(`little empty space (${pic.flatPct} % flat; under 25 % is good)`);
  else bad.push(`a lot of empty space (${pic.flatPct} % flat): the scanner finds nothing in flat areas`);
  if (pic.repeatPct <= 20) good.push(`few repeating details (${pic.repeatPct} %; under 20 % is good)`);
  else bad.push(`many repeating details (${pic.repeatPct} %): repeats confuse where the scanner is looking`);
  if (mind.matchingCells >= 20) good.push(`detail points spread over the whole card (${mind.matchingCells} of 24 areas)`);
  else bad.push(`detail points bunched up (only ${mind.matchingCells} of 24 areas)`);
  if (mind.trackingCells >= 14) good.push(`tracking points spread out (${mind.trackingCells} of 24 areas)`);
  else why.push(`tracking points in ${mind.trackingCells} of 24 areas (OK; more spread = steadier)`);
  for (const r of runs) (r.found ? good : bad).push(`${r.name}: ${r.found ? `found in ${r.seconds} s` : "not found in 15 s"}`);
  const shaky = runs.filter((r) => r.lost > 0);
  if (shaky.length) why.push(`lost and found again in: ${shaky.map((r) => r.name).join(", ")} (a little shaky)`);
  let rating = "good";
  if (!straight.found || runs.filter((r) => r.found).length < Math.min(3, runs.length)) rating = "poor";
  else if (!foundAll || bad.length || straight.seconds > 2) rating = "OK";

  // QR effect
  let qr = "not tested (no blanked copy)";
  if (mindNoQr) {
    const t = (rs) => rs.filter((r) => r.found).map((r) => r.seconds);
    const avg = (a) => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
    const a1 = avg(t(runs)), a2 = avg(t(runsNoQr)), f1 = runs.filter((r) => r.found).length, f2 = runsNoQr.filter((r) => r.found).length;
    const diff = a1 !== null && a2 !== null ? a1 - a2 : 0;
    qr = f1 < f2 ? "the QR seems to HURT (fewer runs found with it)"
      : f1 > f2 ? "the QR HELPS (more runs found with it)"
      : Math.abs(diff) < 0.3 ? "no real difference: the QR does not hurt tracking"
      : diff > 0 ? `slightly slower with the QR (${diff.toFixed(1)} s)` : `slightly faster with the QR (${(-diff).toFixed(1)} s)`;
    qr += ` · points with QR ${mind.matching} (${mind.matchingCells}/24 areas), without ${mindNoQr.matching} (${mindNoQr.matchingCells}/24 areas)`;
  }
  const qrLink = pic.qr ? (pic.qr.text === LIVE ? `reads ${pic.qr.text} ✔ (the live link)` : `reads ${pic.qr.text} ✘ NOT the live link ${LIVE}`) : "✘ could not be read";

  const md = [
    `# Scan report: ${path.basename(CARD)}`, "",
    `**Rating: ${rating.toUpperCase()}**`, "",
    `Made ${new Date().toISOString().slice(0, 16).replace("T", " ")} by tools/scan-report.js (pretend camera in headless Chromium: real phones in real light can differ).`, "",
    "## Why", ...good.map((g) => `- ✔ ${g}`), ...bad.map((b) => `- ✘ ${b}`), ...why.map((w) => `- · ${w}`), "",
    "## QR on the front", `- QR code: ${qrLink}${pic.qr ? ` · about ${pic.qr.sizeMm} mm wide on a 4R card` : ""}`, `- With vs without the QR area: ${qr}`, "",
    "## Pretend-camera runs", "| Test | With QR | Without QR |", "|---|---|---|",
    ...runs.map((r, i) => `| ${r.name} | ${r.found ? `found in ${r.seconds} s${r.lost ? ` (lost ${r.lost}×)` : ""}` : "not found"} | ${runsNoQr[i] ? (runsNoQr[i].found ? `found in ${runsNoQr[i].seconds} s` : "not found") : "-"} |`), "",
    "## Numbers", `- Flat (empty) areas: ${pic.flatPct} % (top / middle / bottom third: ${pic.flatByThird.join(" / ")} %)`,
    `- Repeating details: ${pic.repeatPct} % (by third: ${pic.repeatByThird.join(" / ")} %)`,
    `- Scanner memory: ${mind.matching} matching points at full size (${mind.matchingAllLevels} over all sizes), ${mind.tracking} tracking points`, "",
  ].join("\n");
  fs.writeFileSync(path.join(OUT, "scan-report.md"), md);
  fs.writeFileSync(path.join(OUT, "scan-report.json"), JSON.stringify({ rating, pic, mind, mindNoQr, runs, runsNoQr }, null, 1));
  fs.rmSync(TMP, { recursive: true, force: true });
  console.log("\n" + md);
})().catch((e) => { console.error("FAIL", e.message); process.exit(1); });
