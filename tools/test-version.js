/* =========================================================
   TEST VERSION: fails if version.json is out of date
   (a file changed after the last `node tools/stamp-version.js`).
   Phones would then keep their old saved copy, so: stamp, then push.
   Run:  node tools/test-version.js
   ========================================================= */
const fs = require("fs");
const path = require("path");
const { compute } = require("./stamp-version.js");

const file = path.join(__dirname, "..", "version.json");
let saved = null;
try { saved = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) {}
const now = compute();
let fail = 0;
const ok = (c, m) => { console.log(`${c ? "PASS" : "FAIL"}  ${m}`); if (!c) fail++; };
ok(!!saved, "version.json exists");
if (saved) {
  ok(saved.version === now.version, `version is up to date (saved ${saved.version}, files now ${now.version})`);
  const a = new Set(saved.files.map((f) => f.path)), b = new Set(now.files.map((f) => f.path));
  const added = [...b].filter((p) => !a.has(p)), removed = [...a].filter((p) => !b.has(p));
  ok(!added.length && !removed.length, `file list matches${added.length ? " · new: " + added.join(", ") : ""}${removed.length ? " · gone: " + removed.join(", ") : ""}`);
  ok(saved.boot && saved.boot.length >= 4, `loading screen file list (${saved.boot ? saved.boot.length : 0} files)`);
}
if (fail) console.log("\nRun:  node tools/stamp-version.js   then commit version.json");
console.log(fail ? `\n${fail} FAILED` : "\nALL PASS");
process.exit(fail ? 1 : 0);
