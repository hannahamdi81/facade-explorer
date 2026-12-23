/* =========================================================
   POP-UP PREVIEW (?popup): the pop-up box without a camera or card, to look at it and to test it.
   ?popup=A or B, &yaw=35 &pitch=20 (degrees), &nobg, &palette=1…4. Drag = turn. Test info: window.PB.
   ========================================================= */
import * as THREE from "three";
import { buildPopupBox, createFitter, freeArea } from "./popup-box.js";

export async function startPreview() {
  const q = new URLSearchParams(location.search), $ = (id) => document.getElementById(id);
  const el = $("ar-container"), renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio); renderer.setSize(innerWidth, innerHeight); el.appendChild(renderer.domElement);
  if (!q.has("nobg")) el.style.background = "radial-gradient(120% 60% at 70% 12%, #cfc9bd 0, #a39a8b 45%, #7d7264 62%, #8d6f50 62.5%, #6d5239 100%)";   // stands in for the camera picture
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.05, 50);
  const box = await buildPopupBox({ section: (q.get("popup") || INTRO.section || "A").toUpperCase(), palette: +q.get("palette") || undefined });
  box.bakeShadow(renderer); scene.add(box.root);
  let yaw = +(q.get("yaw") || 0), pitch = +(q.get("pitch") || 0);
  ["loading", "scan-hint"].forEach((id) => ($(id).hidden = true)); $("btn-explore").hidden = false; $("btn-mute").hidden = false;
  const fit = createFitter(box.fit), area = freeArea(INTRO.boxWidth);
  const draw = () => {
    const quat = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch * Math.PI / 180, yaw * Math.PI / 180, 0, "XYZ"));
    for (let i = 0; i < 4; i++) fit(quat, camera, area, box.root.position); box.root.quaternion.copy(quat);
    renderer.render(scene, camera);
  };
  draw();
  let last = null; addEventListener("pointerdown", (e) => (last = e)); addEventListener("pointerup", () => (last = null));
  addEventListener("pointermove", (e) => { if (!last) return; yaw += (e.clientX - last.clientX) * 0.35; pitch += (e.clientY - last.clientY) * 0.35; last = e; draw(); });
  window.PB = { box, renderer, camera, stats: box.stats(), set: (y, p) => { yaw = y; pitch = p; draw(); }, calls: () => renderer.info.render };
}
