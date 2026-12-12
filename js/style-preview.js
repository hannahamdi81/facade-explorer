// ?style page: shows the same mock AR screen in the 2 style options so the user can pick one.
// Nothing here is used by the real experience; it only previews the look.
// Option A = "Cream poster" (class theme-a), Option B = "Navy night" (class theme-b), see css/ui-themes.css.

const OPTIONS = [
  { cls: "theme-a", name: "Option A · Cream poster", fonts: "Barlow Condensed · Inter · Space Mono" },
  { cls: "theme-b", name: "Option B · Navy night", fonts: "Oswald · DM Sans · IBM Plex Mono" },
];

function addCss(href) {
  const l = document.createElement("link");
  l.rel = "stylesheet"; l.href = href;
  document.head.appendChild(l);
}

// One phone-sized mock screen with every piece of the UI.
function phone(opt) {
  return `
  <figure class="sp-col">
    <figcaption class="sp-cap"><b>${opt.name}</b><span>${opt.fonts}</span></figcaption>
    <div class="sp-phone ${opt.cls}">
      <div class="sp-bg"></div>

      <!-- explore screen pieces -->
      <div class="ui-chip sp-progress"><span class="ui-caption">03 / 05 explored</span><div class="ui-progress"><i style="width:60%"></i></div></div>
      <span class="ui-dot sp-dot1">1</span><span class="ui-dotname sp-dn1">Arches</span>
      <span class="ui-dot done sp-dot2">✓</span>

      <!-- element view pieces -->
      <div class="ui-title sp-title" style="--el:#FF6F3C">Pilaster</div>
      <div class="ui-hint sp-hint">Drag to turn · pinch to zoom</div>

      <svg class="sp-lines" viewBox="0 0 300 600" preserveAspectRatio="none">
        <polyline points="104,206 128,206 158,232" />
        <polyline points="196,286 172,286 150,300" />
        <circle cx="158" cy="232" r="3"/><circle cx="150" cy="300" r="3"/>
      </svg>
      <div class="sp-model"></div>
      <div class="ui-label sp-l1" style="--el:#FF6F3C"><b>Chhatri</b><span>Small domed pavilion on top</span></div>
      <div class="ui-label sp-l2" style="--el:#FF6F3C"><b>Stepped pier</b><span>Bands of red brick and plaster</span></div>

      <div class="ui-list sp-list" style="--el:#5D8A8A">
        <div><span class="ui-num">1</span><span><b>Entrance arch</b>Fan grille over the gate</span></div>
        <div><span class="ui-num">2</span><span><b>Crown arch</b>Scalloped edge on top</span></div>
      </div>

      <div class="sp-bar">
        <button class="ui-btn">← Back</button>
        <button class="ui-btn">↺ Reset</button>
      </div>
      <button class="ui-btn ui-btn-primary sp-intro">Explore the facade</button>
      <span class="ui-accent sp-accent"></span>
    </div>
  </figure>`;
}

export function startPreview() {
  addCss("css/fonts.css");
  addCss("css/ui-themes.css");
  document.getElementById("ui").hidden = true;
  document.getElementById("ar-container").hidden = true;

  const css = document.createElement("style");
  css.textContent = `
    body { background:#1b1b1b; margin:0; overflow:auto; font-family: system-ui, sans-serif; }
    .sp-top { color:#F2EBD7; padding:14px 16px 4px; display:flex; flex-wrap:wrap; gap:10px; align-items:center; }
    .sp-top h1 { font:600 16px system-ui; margin:0; flex:1 1 100%; }
    .sp-top p { margin:0; font-size:13px; opacity:.8; flex:1 1 100%; }
    .sp-switch button { font:600 13px system-ui; padding:8px 12px; border-radius:6px; border:1.5px solid #F2EBD7; background:none; color:#F2EBD7; }
    .sp-switch button.on { background:#F2EBD7; color:#0D1B2A; }
    .sp-wrap { display:flex; gap:28px; justify-content:center; padding:12px; flex-wrap:wrap; }
    .sp-col { margin:0; }
    .sp-cap { color:#F2EBD7; font-size:13px; margin-bottom:8px; display:flex; flex-direction:column; gap:2px; }
    .sp-cap span { opacity:.7; font-size:12px; }
    .sp-phone { position:relative; width:300px; height:600px; border-radius:22px; overflow:hidden; outline:6px solid #000; }
    .sp-bg { position:absolute; inset:0; background:url(assets/images/facade.jpg) center/cover; filter:saturate(.8) brightness(.8); }
    .sp-phone > * { position:absolute; }
    .sp-progress { top:14px; left:50%; transform:translateX(-50%); }
    .sp-dot1 { top:62px; left:30px; } .sp-dn1 { top:67px; left:66px; } .sp-dot2 { top:62px; right:30px; }
    .sp-title { top:110px; left:50%; transform:translateX(-50%); }
    .sp-hint { top:152px; left:50%; transform:translateX(-50%); white-space:nowrap; }
    .sp-model { left:126px; top:200px; width:50px; height:150px; background:
      repeating-linear-gradient(#b0603f 0 12px, #efebe2 12px 24px); border:1.5px solid rgba(0,0,0,.4); }
    .sp-lines { inset:0; width:100%; height:100%; pointer-events:none; }
    .sp-lines polyline { fill:none; stroke:var(--leader); stroke-width:1.5; vector-effect:non-scaling-stroke; }
    .sp-lines circle { fill:var(--leader); }
    .sp-l1 { left:8px; top:188px; width:96px; } .sp-l2 { right:8px; top:268px; width:96px; }
    .sp-list { left:12px; right:12px; top:372px; }
    .sp-bar { left:0; right:0; bottom:16px; display:flex; gap:8px; justify-content:center; }
    .sp-intro { left:50%; bottom:74px; transform:translateX(-50%); white-space:nowrap; }
    .sp-accent { right:14px; bottom:132px; }
    @media (max-width: 680px) { .sp-wrap.one .sp-col:not(.show) { display:none; } }
  `;
  document.head.appendChild(css);

  const page = document.createElement("div");
  page.innerHTML = `
    <div class="sp-top">
      <h1>Style preview · pick one</h1>
      <p>The same screen in both options. Every piece is shown together here only to compare the look.</p>
      <div class="sp-switch"><button data-i="0" class="on">Option A</button> <button data-i="1">Option B</button></div>
    </div>
    <div class="sp-wrap one">${OPTIONS.map(phone).join("")}</div>`;
  document.body.appendChild(page);

  const cols = page.querySelectorAll(".sp-col");
  const btns = page.querySelectorAll(".sp-switch button");
  const show = (i) => {
    cols.forEach((c, j) => c.classList.toggle("show", j === i));
    btns.forEach((b, j) => b.classList.toggle("on", j === i));
  };
  btns.forEach((b) => b.addEventListener("click", () => show(+b.dataset.i)));
  show(0);
}
