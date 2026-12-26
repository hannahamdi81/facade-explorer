/* Writes CONTENT-TEMPLATE.md (the fill-in sheet for the label texts) from the numbers
   that tools/test-content.js measured (tools/out/content-limits.json).
   Run:  node tools/test-content.js && node tools/make-content-template.js   */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const r = JSON.parse(fs.readFileSync(path.join(__dirname, "out", "content-limits.json"), "utf8"));

const TITLE_LETTERS = 11, TEXT_LETTERS = 22;   // rough guides; the test is the judge
const intro = (() => {
  const src = fs.readFileSync(path.join(root, "js", "content.js"), "utf8");
  const m = src.match(/buildingIntro:\s*\{\s*text:\s*"([^"]*)"/);
  return m ? m[1] : "";
})();

const groups = new Map();
for (const row of r.rows) {
  const where = row.where.split(" · ")[0];
  if (!groups.has(where)) groups.set(where, []);
  groups.get(where).push(row);
}
const nameOf = (w) => (r.names.find((n) => n.where === w) || {}).name || "";
const out = [];
out.push("# Content template: every label in the app", "");
out.push("Fill in **Your text**, then give it to Claude (or edit `js/content.js` yourself; the rules are at the top of that file).", "");
out.push("**Limits** (the label cards are small: about 1/5 of the phone screen wide. The test `node tools/test-content.js` measures with the real card font and is the final judge):");
out.push(`- **Title**: ONE line on the card, about **${TITLE_LETTERS} letters** (wide letters like M and W take more room). Shown in CAPITALS.`);
out.push(`- **Text**: at most **TWO short lines**, about **${TEXT_LETTERS} letters** in total.`);
out.push("- **Element / arch name**: about **18 letters** (it also appears in the dot name tag above the facade; longer names shrink a little, max ~24 letters).");
out.push("- Every text below is a **DRAFT** written by Claude. Please check it against the Measured Drawing Report.");
const ex = r.rows[0];
out.push(`- Room on the card now: \`title ${ex.titleW}/${ex.titleMax} px\` means the title uses ${ex.titleW} of ${ex.titleMax} pixels; \`2/2 lines\` means the text uses 2 of 2 lines.`, "");
out.push("When everything is final, say **\"final content\"**: Claude turns on `FINAL_CONTENT = true`, and the test then fails if anything is still marked draft.", "");
for (const [where, rows] of groups) {
  out.push(`## ${where}`, `**Name:** ${nameOf(where)}  ·  your name: ________________________`, "");
  out.push(`| key | Draft title | Draft text | Room now | Your title (≤ ${TITLE_LETTERS}) | Your text (≤ ${TEXT_LETTERS}) |`, "|---|---|---|---|---|---|");
  for (const row of rows) out.push(`| \`${row.key}\` | ${row.title} | ${row.text} | title ${row.titleW}/${row.titleMax} px · ${row.lines}/2 lines |  |  |`);
  out.push("");
}
out.push("## arch (the frame of 3)", `**Name:** ${nameOf("arch")}  ·  your name: ________________________`, "");
out.push("## Building intro (for later use)", `DRAFT: "${intro}"`, "", "Your text: ______________________________________________", "");
out.push("## Buttons and messages", "All the other words are in `js/content.js` under `ui:`, as `{ bm: \"Malay\", en: \"English\" }`: the Malay is shown big, the English smaller below. Small buttons and names stay English.", "",
  "| key | Bahasa Melayu | English |", "|---|---|---|",
  ...Object.entries(r.ui).map(([k, t]) => (typeof t === "string" ? `| \`${k}\` | (English only) | ${t} |` : `| \`${k}\` | ${t.bm.replace(/\n/g, " ")} | ${t.en} |`)), "");
fs.writeFileSync(path.join(root, "CONTENT-TEMPLATE.md"), out.join("\n"));
console.log("CONTENT-TEMPLATE.md written:", r.rows.length, "labels");
