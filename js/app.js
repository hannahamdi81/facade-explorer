/* =========================================================
   APP LOGIC
   The site is one page with several "screens" (<section>s).
   We show one at a time by adding the class "active".
   ========================================================= */

const $ = (id) => document.getElementById(id);
const explored = new Set();          // ids of elements the visitor has finished
let current = null;                  // element currently open

/* ---------- helpers ---------- */
function showScreen(id) {
  document.querySelectorAll(".screen").forEach((s) => s.classList.toggle("active", s.id === id));
  window.scrollTo(0, 0);
}
function toast(msg, ms = 2200) {
  const t = $("toast");
  t.textContent = msg; t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.hidden = true), ms);
}

/* ---------- SCREEN A: build facade, hotspots, legend ---------- */
function buildFacade() {
  const img = $("facade-img");
  img.onerror = () => { img.onerror = null; img.src = FACADE_FALLBACK; }; // no photo yet → drawing
  img.src = FACADE_IMAGE;
  $("intro").textContent = BUILDING_INTRO;

  ELEMENTS.forEach((el, i) => {
    // pulsing dot on the photo
    const dot = document.createElement("button");
    dot.className = "hotspot";
    dot.id = "hs-" + el.id;
    dot.textContent = i + 1;
    dot.style.left = el.hotspot.x + "%";
    dot.style.top = el.hotspot.y + "%";
    dot.style.setProperty("--c", el.color);
    dot.setAttribute("aria-label", el.name);
    dot.addEventListener("click", (e) => { e.stopPropagation(); openElement(el); });
    $("facade").appendChild(dot);

    // list under the photo (bigger, easier tap targets)
    const li = document.createElement("li");
    li.innerHTML = `<button id="lg-${el.id}" style="--c:${el.color}">
        <span class="dot">${i + 1}</span>${el.name}<span class="tick"></span></button>`;
    li.querySelector("button").addEventListener("click", () => openElement(el));
    $("legend").appendChild(li);
  });
  updateProgress();
}

function updateProgress() {
  ELEMENTS.forEach((el) => {
    const done = explored.has(el.id);
    $("hs-" + el.id).classList.toggle("done", done);
    $("lg-" + el.id).classList.toggle("done", done);
    $("lg-" + el.id).querySelector(".tick").textContent = done ? "✓" : "";
  });
  $("progress-text").textContent = `${explored.size} / ${ELEMENTS.length}`;
  $("progress-fill").style.width = (explored.size / ELEMENTS.length) * 100 + "%";
  if (explored.size === ELEMENTS.length) toast("🎉 You explored the whole facade!", 3500);
}

/* ---------- SCREEN B: 3D model + info card ---------- */
function openElement(el) {
  current = el;
  const v = $("viewer");
  v.src = el.model;
  v.cameraOrbit = "30deg 75deg auto";   // nice starting angle
  v.autoRotate = true;
  $("info-card").style.setProperty("--c", el.color);
  $("info-name").textContent = el.name;
  $("info-style").textContent = el.style;
  $("info-material").textContent = el.material;
  $("info-func").textContent = el.func;
  $("btn-animate").hidden = true;            // appears after the visitor touches the model
  $("gesture-hint").classList.remove("hide");
  showScreen("screen-element");
}

// Step 4 of the user flow: once the visitor drags/pinches the model,
// stop auto-rotating and reveal the ANIMATE button.
$("viewer").addEventListener("camera-change", (e) => {
  if (e.detail.source !== "user-interaction") return;
  $("viewer").autoRotate = false;
  $("gesture-hint").classList.add("hide");
  $("btn-animate").hidden = false;
});

$("btn-animate").addEventListener("click", () => {
  toast("✨ The animated version arrives in Phase 3!");
});

$("btn-back").addEventListener("click", () => {
  if (current) explored.add(current.id);    // mark as explored → hotspot turns green
  showScreen("screen-facade");
  updateProgress();
});

/* ---------- EDIT MODE: add ?edit to the address ----------
   Tap anywhere on the facade photo to see its x / y in %.
   Copy those numbers into js/elements.js → hotspot.       */
if (new URLSearchParams(location.search).has("edit")) {
  $("edit-readout").hidden = false;
  $("facade").addEventListener("click", (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (((e.clientX - r.left) / r.width) * 100).toFixed(1);
    const y = (((e.clientY - r.top) / r.height) * 100).toFixed(1);
    $("edit-readout").textContent = `hotspot: { x: ${x}, y: ${y} }`;
  });
}

buildFacade();
