/* =========================================================
   STAMP VERSION: writes version.json (run before EVERY push).
   - version = a short fingerprint of all the app's files; when any file
     changes, the version changes, and phones throw away their saved copy.
   - files   = everything the phone saves for offline use (with sizes)
   - boot    = the big AR files the loading screen shows progress for
   Only files git will publish are listed (git-ignored files, like an
   unpublished card, are left out).
   Run:  node tools/stamp-version.js        (check only: node tools/test-version.js)
   ========================================================= */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");
const APP = /^(index\.html|css\/|js\/|vendor\/|assets\/)/;
const SKIP = /(^|\/)(LICENSE|README[^/]*|\.DS_Store)$|\.(md|txt|py)$|^assets\/card\/(?!.*\.mind$)/i;   // card pictures: only for the sign and the tests, the app needs just the .mind file
const BOOT = [/^vendor\/three\/build\/three\.module\.min\.js$/, /^vendor\/mindar\/mindar-image-three\.prod\.js$/,
  /^vendor\/mindar\/controller-[^/]+\.js$/, /^vendor\/mindar\/ui-[^/]+\.js$/, /^vendor\/three\/examples\/jsm\/renderers\/CSS3DRenderer\.js$/,
  /^assets\/card\/[^/]+\.mind$/]; // only the card in use (the old test card loads on demand)

function compute() {
  const out = execSync("git ls-files --cached --others --exclude-standard", { cwd: ROOT, encoding: "utf8" });
  const paths = out.split("\n").filter((p) => p && APP.test(p) && !SKIP.test(p) && fs.existsSync(path.join(ROOT, p))).sort();
  const h = crypto.createHash("sha256");
  const files = paths.map((p) => {
    const buf = fs.readFileSync(path.join(ROOT, p));
    h.update(p + "\0" + buf.length + "\0"); h.update(buf);
    return { path: p, size: buf.length };
  });
  // sw.js is not saved by itself, but a change to it is a new version too
  const sw = fs.readFileSync(path.join(ROOT, "sw.js")); h.update("sw.js\0"); h.update(sw);
  const version = h.digest("hex").slice(0, 12);
  const boot = files.filter((f) => BOOT.some((re) => re.test(f.path)));
  return { version, files, boot };
}

if (require.main === module) {
  const v = compute();
  const json = { version: v.version, stamped: new Date().toISOString(), boot: v.boot, files: v.files };
  fs.writeFileSync(path.join(ROOT, "version.json"), JSON.stringify(json, null, 1) + "\n");
  const kb = (n) => Math.round(n / 1024);
  console.log(`version.json: ${v.version} · ${v.files.length} files (${kb(v.files.reduce((a, f) => a + f.size, 0))} KB saved offline) · loading screen tracks ${v.boot.length} files (${kb(v.boot.reduce((a, f) => a + f.size, 0))} KB)`);
}
module.exports = { compute };
