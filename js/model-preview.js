/* =========================================================
   MODEL PREVIEW PAGE (open the site with ?models)
   View each 3D model alone, turn it, and compare it with the
   reference photos side by side. No camera, no card.
   - Tabs: one per model (with its version number)
   - Drag = turn · pinch / wheel = zoom · two fingers = move
   - Labels: the same flat labels as in AR, from js/elements.js
   - Parts: list of the named parts; tap one to highlight it
   - Person: a 1.7 m figure for scale
   - Full facade: the 5 dots on their 3D anchor points (Dots button)
   ?models=tower opens one model straight away.
   ========================================================= */
import * as THREE from "three";
import { MODELS, buildModel, modelVersion } from "./models/index.js";
import { createLabels2D } from "./labels2d.js";
import { attachGestures } from "./gestures.js";
import { stats } from "./models/common.js";
import { createFacadeDots } from "./facade-dots.js";

const params = new URLSearchParams(location.search);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

/* label data for a model id, from elements.js */
function labelsFor(id) {
  for (const E of ELEMENTS) {
    if (E.types) { const t = E.types.find((t) => t.model === id); if (t) return { labels: t.labels, color: E.color }; }
    else if (E.model === id) return { labels: E.labels, color: E.color };
  }
  return { labels: [], color: "#FF6F3C" };
}

/* a simple 1.7 m person, for scale */
function person() {
  const g = new THREE.Group(); g.name = "person (1.7 m)";
  const m = new THREE.MeshStandardMaterial({ color: 0x4a6fa5, roughness: 0.8 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.05, 4, 10), m); body.position.y = 0.17 + 0.525 + 0.03;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), m); head.position.y = 1.58;
  g.add(body, head);
  return g;
}

export async function startPreview() {
  document.body.classList.add("preview");
  document.getElementById("ui").hidden = true;
  document.getElementById("ar-container").hidden = true;

  // ---------- page layout ----------
  const root = el("div", "pv");
  const tabs = el("div", "pv-tabs");
  const main = el("div", "pv-main");
  const view = el("div", "pv-3d");
  const info = el("div", "pv-info");
  const tools = el("div", "pv-tools");
  const partsBox = el("div", "pv-parts"); partsBox.hidden = true;
  const ref = el("div", "pv-ref");
  const img = el("img"); img.alt = "Reference photo";
  const cap = el("div", "pv-cap");
  const prev = el("button", "pv-arrow pv-prev", "‹"), next = el("button", "pv-arrow pv-next", "›");
  ref.append(img, prev, next, cap);
  view.append(info, tools, partsBox);
  main.append(view, ref);
  root.append(tabs, main);
  document.body.append(root);

  const btn = (label, cls = "") => { const b = el("button", "pv-btn " + cls, label); tools.append(b); return b; };
  const bLabels = btn("Labels"), bParts = btn("Parts"), bPerson = btn("Person 1.7 m"), bDots = btn("Dots", "on"), bReset = btn("Reset");
  bDots.hidden = true;

  // ---------- 3D ----------
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  view.prepend(renderer.domElement);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4));
  const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(1, 2, 3); scene.add(sun);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 500);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0xd8cfb5 }));
  ground.rotation.x = -Math.PI / 2; scene.add(ground);
  const man = person(); man.visible = false; scene.add(man);

  const orbit = { yaw: 0.45, pitch: 0.12, dist: 10, target: new THREE.Vector3(), pan: new THREE.Vector3() };
  let home = { dist: 10, target: new THREE.Vector3() };
  let current = null, currentId = null, labels2d = null, labelsOn = params.has("labels"), refIndex = 0;
  let dots = null, dotsOn = true;                                  // Full facade only
  const partMeshes = new Map();   // part path → meshes

  function resize() {
    const r = view.getBoundingClientRect();
    renderer.setSize(r.width, r.height, false);
    renderer.domElement.style.width = r.width + "px"; renderer.domElement.style.height = r.height + "px";
    camera.aspect = r.width / Math.max(1, r.height); camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(view);

  function frame(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    const fitH = size.y / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const fitW = Math.max(size.x, size.z) / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / camera.aspect;
    home = { dist: Math.max(fitH, fitW) * 1.15 + Math.max(size.x, size.z) / 2, target: c };
    orbit.dist = home.dist; orbit.target.copy(c); orbit.pan.set(0, 0, 0);
  }

  // labels: the same flat 2D labels as in the AR element view, so the model is framed with room at the sides
  function setLabels(on) {
    labelsOn = on; bLabels.classList.toggle("on", on); info.hidden = on;
    if (on) { partsBox.hidden = true; bParts.classList.remove("on"); }
    if (labels2d) { labels2d.destroy(); labels2d = null; }
    if (on && current) {
      const { labels, color } = labelsFor(currentId);
      labels2d = createLabels2D({ layer: view, labels, color });
      labels2d.setModel(current);
    }
    if (current) { frame(current); if (on) { orbit.dist *= 2.1; home.dist = orbit.dist; } }
  }

  function highlight(path) {
    for (const [p, meshes] of partMeshes) for (const m of meshes) {
      const sel = !path || p === path || p.startsWith(path + "/");
      m.material.opacity = sel ? 1 : 0.18; m.material.transparent = !sel;
      m.material.emissive && m.material.emissive.setHex(path && sel ? 0x553300 : 0x000000);
    }
    partsBox.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.part === path));
  }

  async function select(id) {
    currentId = id;
    tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.id === id));
    info.textContent = "Building…";
    if (current) { scene.remove(current); current = null; }
    if (labels2d) { labels2d.destroy(); labels2d = null; }
    dots = null; bDots.hidden = id !== "facade";
    const proto = await buildModel(id);
    if (currentId !== id) return;
    const m = proto.clone(true);
    partMeshes.clear();
    m.traverse((o) => {
      if (!o.isMesh) return;
      o.material = o.material.clone();
      const path = o.parent.userData.part || o.parent.name;
      if (!partMeshes.has(path)) partMeshes.set(path, []);
      partMeshes.get(path).push(o);
    });
    current = m; scene.add(m);
    if (id === "facade") {                                         // the 5 dots, in facade metres (no explored state here)
      dots = await createFacadeDots({ parent: m, toLocal: (p) => new THREE.Vector3(...p), explored: new Set(), size: 2.2 });
      dots.setVisible(dotsOn);
    }
    // ground + person next to the model
    const box = new THREE.Box3().setFromObject(m), size = box.getSize(new THREE.Vector3());
    ground.scale.setScalar(Math.max(size.x, size.z) * 0.9 + 1); ground.position.y = box.min.y - 0.005;
    man.position.set(box.max.x + 0.6, box.min.y, box.max.z * 0.5);
    if (id === "facade") man.position.set(2.6, 0, 2.5);           // on the pavement, beside the entrance
    const s = stats(m);
    info.innerHTML = `<b>${MODELS[id].name} ${proto.userData.version}</b><br>${size.y.toFixed(2)} m tall · ${size.x.toFixed(2)} m wide · ${size.z.toFixed(2)} m deep<br>${s.triangles.toLocaleString()} triangles · ${s.meshes} pieces`;
    // parts list
    partsBox.innerHTML = "<b>Named parts</b> (tap to highlight)";
    const all = el("button", "on", "All"); all.dataset.part = ""; all.onclick = () => highlight("");
    partsBox.append(all);
    const paths = new Set();
    m.traverse((o) => { if (o.userData.part) paths.add(o.userData.part); });
    for (const p of paths) {
      const b = el("button");
      b.textContent = p.split("/").pop();
      b.style.paddingLeft = 8 + 14 * (p.split("/").length - 1) + "px";
      b.dataset.part = p; b.onclick = () => highlight(p);
      partsBox.append(b);
    }
    refIndex = 0; showRef();
    setLabels(labelsOn);
    window.PV.stats = { id, version: proto.userData.version, size: size.toArray().map((v) => +v.toFixed(2)), ...s, parts: [...paths] };
  }

  function showRef() {
    const refs = MODELS[currentId].refs;
    refIndex = (refIndex + refs.length) % refs.length;
    img.src = refs[refIndex];
    cap.textContent = `${refs[refIndex].split("/").pop()}  (${refIndex + 1} / ${refs.length})`;
    prev.hidden = next.hidden = refs.length < 2;
  }
  prev.onclick = () => { refIndex--; showRef(); };
  next.onclick = () => { refIndex++; showRef(); };
  img.onclick = () => window.open(img.src, "_blank");

  for (const [id, m] of Object.entries(MODELS)) {
    const b = el("button", "pv-tab", m.name.replace("Octagonal Corner ", "").replace("Red & White ", "") + ` <small>…</small>`);
    b.dataset.id = id; b.onclick = () => select(id);
    tabs.append(b);
    modelVersion(id).then((v) => (b.querySelector("small").textContent = v)).catch(() => (b.querySelector("small").textContent = "?"));
  }
  bLabels.onclick = () => setLabels(!labelsOn);
  bParts.onclick = () => { partsBox.hidden = !partsBox.hidden; bParts.classList.toggle("on", !partsBox.hidden); };
  bPerson.onclick = () => { man.visible = !man.visible; bPerson.classList.toggle("on", man.visible); };
  bDots.onclick = () => { dotsOn = !dotsOn; bDots.classList.toggle("on", dotsOn); };
  bReset.onclick = () => { orbit.yaw = 0.45; orbit.pitch = 0.12; orbit.dist = home.dist; orbit.target.copy(home.target); orbit.pan.set(0, 0, 0); };

  // ---------- gestures ----------
  attachGestures(renderer.domElement, {
    onRotate: (dx, dy) => { orbit.yaw -= dx * 0.008; orbit.pitch = THREE.MathUtils.clamp(orbit.pitch + dy * 0.006, -0.2, 1.4); },
    onPinch: (r) => { orbit.dist = THREE.MathUtils.clamp(orbit.dist / r, home.dist * 0.15, home.dist * 3); },
    onPan: (dx, dy) => {
      const k = orbit.dist / renderer.domElement.clientHeight * 0.9;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      orbit.pan.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    },
  });
  renderer.domElement.addEventListener("wheel", (e) => { e.preventDefault(); orbit.dist = THREE.MathUtils.clamp(orbit.dist * Math.exp(e.deltaY * 0.001), home.dist * 0.15, home.dist * 3); }, { passive: false });

  window.PV = { select, setLabels, highlight, get labels() { return labels2d; }, get camera() { return camera; }, get dots() { return dots; }, get model() { return current; }, orbit, stats: null, ready: false };
  resize();
  let lastT = 0;
  renderer.setAnimationLoop(() => {
    const t = orbit.target.clone().add(orbit.pan);
    camera.position.set(
      t.x + orbit.dist * Math.cos(orbit.pitch) * Math.sin(orbit.yaw),
      t.y + orbit.dist * Math.sin(orbit.pitch),
      t.z + orbit.dist * Math.cos(orbit.pitch) * Math.cos(orbit.yaw));
    camera.lookAt(t);
    if (dots) { if (dotsOn) dots.update(performance.now() / 1000, camera, 1); else dots.setVisible(false); }
    renderer.render(scene, camera);
    const now = performance.now() / 1000, dt = Math.min(0.1, now - (lastT || now)); lastT = now;
    if (labels2d) labels2d.update(camera, dt, [tools]);
  });
  const first = MODELS[params.get("models")] ? params.get("models") : "horseshoe";
  await select(first);
  window.PV.ready = true;
}
