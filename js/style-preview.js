// ?style page: shows the same mock AR screens in each style option so the user can pick one.
// Nothing here is used by the real experience; it only previews the look (see css/ui-themes.css).
// Card = the app now (E2: A+ shapes in the card colours) · A = "Cream poster" · A+ = "Sunburst" · A++ = "Colour blocks" · Teal pastel = A+ in the Animate palette "Teal pastel".

const OPTIONS = [
  { cls: "theme-ap theme-card", key: "Card", name: "Card colours · the app now (E2)",
    note: "The A+ shapes in your card's colours. Headings in the card's serif (Playfair Display). Animate keeps Teal pastel.",
    el: { arches: "#B23B2C", tower: "#34497A", dome: "#9DAACB", pilaster: "#E39780", brick: "#6E2018" },
    swatches: [["#B23B2C", "Brick red · main buttons, Arches"], ["#1E2A4A", "Navy · text, lines, shadows"], ["#FBF6EC", "Cream · panels"],
      ["#EDBBA9", "Light red · accents"], ["#CBD3E4", "Light navy · accents"],
      ["#34497A", "Navy-blue · Tower, progress"], ["#9DAACB", "Deep light navy · Dome"], ["#E39780", "Deep light red · Pilaster"], ["#6E2018", "Deep red · Brick"]] },
  { cls: "theme-ap", key: "A+", name: "A+ · Sunburst (before E2)", note: "Hard offset shadows, half-suns, stripes, sparkles. Coloured titles with a navy print edge." },
  { cls: "theme-app", key: "A++", name: "A++ · Colour blocks", note: "Coloured top strips, two-tone blocks, spirals. Label titles on a navy strip." },
  { cls: "theme-a", key: "A", name: "A · Cream poster", note: "The first style, for comparison." },
  { cls: "theme-ap theme-tp", key: "Teal pastel", name: "Teal pastel · A+ in the Animate colours",
    note: "These colours are used for Animate only (the pieces of the models). This shows how the buttons and panels would look in them. The app UI stays A+.",
    el: { arches: "#EFCB8F", tower: "#74A7AB", dome: "#D0D4D6", pilaster: "#82AFB0", brick: "#74A7AB" },
    swatches: [["#74A7AB", "Teal · walls, brick"], ["#DEE8E5", "Mint white · white bands"], ["#EFCB8F", "Sand · arch rings"],
      ["#82AFB0", "Soft teal · piers, columns"], ["#D0D4D6", "Light grey · capitals, domes"], ["#2F5D62", "Deep teal · iron work"]] },
];

// element colours (same as js/elements.js)
const EL_A = { arches: "#F2B705", tower: "#5D8A8A", dome: "#B39ACD", pilaster: "#FF6F3C", brick: "#FF6F3C" };

// small decorative SVGs, used as CSS background images
const svgUrl = (s) => `url("data:image/svg+xml,${encodeURIComponent(s)}")`;
function star(x, y, r, c) {
  const k = r * 0.14;
  return `<path fill="${c}" d="M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z"/>`;
}
function spiralPath() {
  let d = "";
  for (let i = 0; i <= 90; i++) {
    const a = i / 90 * Math.PI * 2 * 2.6, r = 1 + i / 90 * 10;
    d += (i ? "L" : "M") + (12 + Math.cos(a) * r).toFixed(2) + " " + (12 + Math.sin(a) * r).toFixed(2);
  }
  return d;
}
const spiral = (c) => svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="${spiralPath()}" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/></svg>`);

function addCss(href) {
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = href;
  document.head.appendChild(l);
}

// Phone 1: the explore screen (facade with dots, progress, buttons)
function explorePhone(opt) {
  const EL = opt.el || EL_A;
  const segs = opt.cls === "theme-app"
    ? ["arches", "tower", "dome", "pilaster", "brick"].map((k, i) => `<i class="${i < 3 ? "on" : ""}" style="--seg:${EL[k]}"></i>`).join("")
    : `<i style="width:60%"></i>`;
  return `
    <div class="sp-phone ${opt.cls}">
      <div class="sp-bg"></div>
      <div class="ui-chip sp-progress"><span class="ui-caption">03 / 05 explored</span><div class="ui-progress">${segs}</div></div>
      <span class="ui-dot sp-d1" style="--el:${EL.dome}">1</span><span class="ui-dotname sp-n1" style="--el:${EL.dome}"><span>Dome</span></span>
      <span class="ui-dot sp-d2" style="--el:${EL.tower}">2</span><span class="ui-dotname sp-n2" style="--el:${EL.tower}"><span>Tower</span></span>
      <span class="ui-dot sp-d3" style="--el:${EL.arches}">3</span><span class="ui-dotname sp-n3" style="--el:${EL.arches}"><span>Arches</span></span>
      <span class="ui-dot done sp-d4">✓</span><span class="ui-dotname sp-n4" style="--el:${EL.pilaster}"><span>Pilaster</span></span>
      <span class="ui-dot sp-d5" style="--el:${EL.brick}">5</span><span class="ui-dotname sp-n5" style="--el:${EL.brick}"><span>Brick</span></span>
      <div class="ui-hint sp-hint2">Tap a dot to look closer</div>
      <div class="sp-bar">
        <button class="ui-btn c-teal"><span>Move</span></button>
        <button class="ui-btn ui-btn-primary"><span>Explore the facade</span></button>
      </div>
    </div>`;
}

// Phone 2: the element view (title, hint, labels with leader lines, numbered list, Back / Reset)
function elementPhone(opt) {
  const EL = opt.el || EL_A;
  return `
    <div class="sp-phone ${opt.cls}">
      <div class="sp-bg dim"></div>
      <div class="ui-title sp-title" style="--el:${EL.pilaster}"><span>Pilaster</span></div>
      <div class="ui-hint sp-hint">Drag to turn · pinch to zoom</div>
      <svg class="sp-lines" viewBox="0 0 300 600" preserveAspectRatio="none">
        <polyline points="112,214 128,214 156,236" />
        <polyline points="188,292 172,292 150,304" />
        <circle cx="156" cy="236" r="3"/><circle cx="150" cy="304" r="3"/>
      </svg>
      <div class="sp-model"></div>
      <div class="ui-label sp-l1" style="--el:${EL.pilaster}"><b>Chhatri</b><span>Small domed pavilion on top</span></div>
      <div class="ui-label sp-l2" style="--el:${EL.pilaster}"><b>Stepped pier</b><span>Bands of red brick and plaster</span></div>
      <div class="ui-list sp-list" style="--el:${EL.dome}">
        <div><span class="ui-num">1</span><span><b>Onion dome</b>Mughal bulb on a round drum</span></div>
        <div><span class="ui-num">2</span><span><b>Small domes</b>8 little domes with finials</span></div>
      </div>
      <div class="sp-bar">
        <button class="ui-btn c-teal"><span>Back</span></button>
        <button class="ui-btn c-lav"><span>Reset</span></button>
      </div>
    </div>`;
}

const block = (opt) => `
  <figure class="sp-col">
    <figcaption class="sp-cap"><b>${opt.name}</b><span>${opt.note}</span>${opt.swatches ? `<div class="sp-sw">${opt.swatches.map(([c, t]) => `<i style="--c:${c}"></i><em>${t}</em>`).join("")}</div>` : ""}</figcaption>
    <div class="sp-pair">${explorePhone(opt)}${elementPhone(opt)}</div>
  </figure>`;

export function startPreview() {
  addCss("css/fonts.css");
  addCss("css/ui-themes.css");
  document.getElementById("ui").hidden = true;
  document.getElementById("ar-container").hidden = true;

  const root = document.documentElement.style;
  root.setProperty("--sparkles", svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${star(9, 14, 9, "#0D1B2A")}${star(19.5, 5, 4.5, "#FF6F3C")}</svg>`));
  root.setProperty("--sparkle1", svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${star(12, 12, 12, "#FF6F3C")}</svg>`));
  root.setProperty("--spiral", spiral("#0D1B2A"));
  root.setProperty("--spiral-cream", spiral("#F2EBD7"));

  const css = document.createElement("style");
  css.textContent = `
    html, body { height:auto !important; overflow:auto !important; position:static !important; }
    body { background:#1b1b1b; margin:0; font-family: system-ui, sans-serif; }
    .sp-top { color:#F2EBD7; padding:14px 16px 4px; display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
    .sp-top h1 { font:600 16px system-ui; margin:0; flex:1 1 100%; }
    .sp-top p { margin:0; font-size:13px; opacity:.8; flex:1 1 100%; }
    .sp-switch { display:flex; gap:8px; }
    .sp-switch button { font:600 13px system-ui; padding:8px 14px; border-radius:6px; border:1.5px solid #F2EBD7; background:none; color:#F2EBD7; }
    .sp-switch button.on { background:#F2EBD7; color:#0D1B2A; }
    .sp-wrap { display:flex; flex-direction:column; align-items:center; gap:22px; padding:12px; }
    .sp-col { margin:0; display:none; }
    .sp-col.show { display:block; }
    .sp-cap { color:#F2EBD7; font-size:13px; margin-bottom:10px; display:flex; flex-direction:column; gap:2px; max-width:620px; }
    .sp-cap span { opacity:.75; font-size:12px; }
    .sp-sw { display:grid; grid-template-columns:18px 1fr 18px 1fr; gap:6px 8px; align-items:center; margin-top:8px; font-size:12px; }
    .sp-sw i { width:18px; height:18px; border-radius:4px; background:var(--c); border:1.5px solid #F2EBD7; }
    .sp-sw em { font-style:normal; opacity:.9; }
    .theme-tp { --sparkles: ${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${star(9, 14, 9, "#2F5D62")}${star(19.5, 5, 4.5, "#EFCB8F")}</svg>`)};
      --sparkle1: ${svgUrl(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${star(12, 12, 12, "#EFCB8F")}</svg>`)}; }
    .sp-pair { display:flex; gap:20px; flex-wrap:wrap; justify-content:center; }
    .sp-phone { position:relative; width:300px; height:600px; border-radius:22px; overflow:hidden; outline:6px solid #000; }
    .sp-bg { position:absolute; inset:0; background:linear-gradient(180deg,#9fb3bf 0%,#c9c2b2 55%,#8f877a 100%); }   /* camera-like backdrop (the facade photo is gone) */
    .sp-bg.dim { filter:saturate(.5) brightness(.45); }
    .sp-phone > * { position:absolute; }
    .sp-progress { top:14px; left:50%; transform:translateX(-50%); white-space:nowrap; }
    .sp-d1 { top:150px; left:136px; } .sp-n1 { top:155px; left:172px; }
    .sp-d2 { top:250px; left:28px; }  .sp-n2 { top:255px; left:64px; }
    .sp-d3 { top:340px; left:118px; } .sp-n3 { top:345px; left:154px; }
    .sp-d4 { top:250px; left:190px; } .sp-n4 { top:212px; left:176px; }
    .sp-d5 { top:420px; left:40px; }  .sp-n5 { top:425px; left:76px; }
    .sp-hint2 { top:480px; left:50%; transform:translateX(-50%); white-space:nowrap; }
    .sp-title { top:22px; left:50%; transform:translateX(-50%); }
    .sp-hint { top:76px; left:50%; transform:translateX(-50%); white-space:nowrap; }
    .sp-model { left:126px; top:200px; width:50px; height:150px; background:
      repeating-linear-gradient(#b0603f 0 12px, #efebe2 12px 24px); border:1.5px solid rgba(0,0,0,.4); }
    .sp-lines { inset:0; width:100%; height:100%; pointer-events:none; }
    .sp-lines polyline { fill:none; stroke:#F2EBD7; stroke-width:1.5; vector-effect:non-scaling-stroke; }
    .sp-lines circle { fill:#F2EBD7; }
    .sp-l1 { left:8px; top:190px; width:104px; } .sp-l2 { right:8px; top:268px; width:104px; }
    .sp-list { left:12px; right:12px; top:392px; }
    .sp-bar { left:0; right:0; bottom:18px; display:flex; gap:10px; justify-content:center; }
  `;
  document.head.appendChild(css);

  const page = document.createElement("div");
  page.innerHTML = `
    <div class="sp-top">
      <h1>Style preview · pick one</h1>
      <p>Left phone: the facade screen. Right phone: a model with labels. Decorations stay inside the panels and buttons, so they never cover the model, labels, lines or dots.</p>
      <div class="sp-switch">${OPTIONS.map((o, i) => `<button data-i="${i}">${o.key}</button>`).join("")}</div>
    </div>
    <div class="sp-wrap">${OPTIONS.map(block).join("")}</div>`;
  document.body.appendChild(page);

  const cols = page.querySelectorAll(".sp-col");
  const btns = page.querySelectorAll(".sp-switch button");
  const show = (i) => {
    cols.forEach((c, j) => c.classList.toggle("show", j === i));
    btns.forEach((b, j) => b.classList.toggle("on", j === i));
  };
  btns.forEach((b) => b.addEventListener("click", () => show(+b.dataset.i)));
  show(0);
  window.SP = { show };
}
