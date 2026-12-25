/* =========================================================
   GYRO AR (iPhone + Android fallback).
   Camera picture behind, 3D on top, turned by the phone's motion
   sensors (3DoF: turning, not walking). The model follows the phone (js/follow-rig.js).
   ========================================================= */
import * as THREE from "three";
import { openCamera, closeCamera, cameraLive } from "./camera.js";
import { watchMotion } from "./motion.js";
import { guard, release } from "./gl-care.js";
import { leashTurn } from "./follow-rig.js";

/* draw a video "object-fit: cover" into W × H (the same crop as on the screen) */
export function drawCover(g, src, sw, sh, W, H) {
  const k = Math.max(W / sw, H / sh), w = sw * k, h = sh * k;
  g.drawImage(src, (W - w) / 2, (H - h) / 2, w, h);
}

/* keep = the scene comes from room AR (switched for a photo): no new fade-in, zoom and turn stay as they are;
   t0 = carry the clock on from the previous mode */
export async function startGyro({ container, scene3d, motionAllowed, onTap, onEditTap, onFrame, onAfterFrame, keep = false, t0 = 0 }) {
  // 1. camera picture in the background (the one the card scanner used, if it is still open)
  let video = null;
  try { video = await openCamera(container); }
  catch (e) { container.classList.add("no-camera"); }   // still works, just without the camera picture

  // 2. 3D layer on top
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));   // a bit lighter for mid-range phones
  renderer.domElement.className = "gyro-canvas";
  renderer.localClippingEnabled = true;     // the element view clips arches while they lift out
  container.appendChild(renderer.domElement); guard(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(EXPLORE.gyroFov, 1, 0.05, 50);
  camera.position.set(0, 1.5, 0);     // pretend eye height
  scene.add(camera);
  scene.add(scene3d.rig.root); scene3d.rig.group.visible = true;

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize(); window.addEventListener("resize", resize);

  // 3. motion sensors
  // Always listen: if permission was refused, no readings arrive and the model just stays in the middle.
  const motion = watchMotion();
  const target = new THREE.Quaternion(), steady = new THREE.Quaternion();

  // 4. taps on the 3D scene (not on buttons)
  let down = null;
  let elementMode = false;
  const onDown = (e) => { if (!elementMode && !e.target.closest("button, .panel, .gesture-layer")) down = { x: e.clientX, y: e.clientY }; };
  const onUp = (e) => {
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12) { down = null; return; }  // that was a drag
    down = null;
    const r = renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    const ray = new THREE.Raycaster(); ray.setFromCamera(ndc, camera);
    onTap(ray.ray.origin, ray.ray.direction);
    onEditTap && onEditTap(ray.ray.origin, ray.ray.direction);
  };
  window.addEventListener("pointerdown", onDown);
  window.addEventListener("pointerup", onUp);

  // 5. the model in the middle of the screen, then run
  const clock = new THREE.Clock();
  const now = () => clock.getElapsedTime() + t0;
  camera.updateMatrixWorld();
  scene3d.rig.snap(camera); if (!keep) scene3d.popIn(now());
  let withSensors = false, last = now();

  renderer.setAnimationLoop(() => {
    if (document.hidden) return;                                      // nobody is looking: don't draw
    const time = now(), dt = time - last; last = time;
    if (motion.read(target)) {
      if (!withSensors) steady.copy(target); else leashTurn(steady, target, 0.0012);   // the sensors' own noise (under 0.07°)
      camera.quaternion.slerp(steady, withSensors ? 1 - Math.exp(-dt / 0.024) : 1);    // smooth out shaky sensors
      if (camera.quaternion.angleTo(steady) < 2e-5) camera.quaternion.copy(steady);
      camera.updateMatrixWorld();
      if (!withSensors) { withSensors = true; scene3d.rig.snap(camera); }
    }
    scene3d.rig.update(dt, camera);
    scene3d.update(time, camera);
    onFrame && onFrame(time);
    renderer.render(scene, camera);
    onAfterFrame && onAfterFrame(time);   // after drawing: the camera now has this frame's pose
  });

  return {
    mode: "gyro",
    camera,
    renderer,
    scene,
    setElementMode(on) { elementMode = on; },
    hasSensors: () => motion.ok,
    time: now,
    /* SNAP: call right after a frame is drawn (onAfterFrame): camera picture + 3D into a 2D canvas of W × H */
    hasCameraPicture: () => cameraLive(),
    capture(g, W, H) {
      g.fillStyle = "#1E2A4A"; g.fillRect(0, 0, W, H);
      if (video && cameraLive()) drawCover(g, video, video.videoWidth, video.videoHeight, W, H);
      g.drawImage(renderer.domElement, 0, 0, W, H);       // the 3D canvas has the screen's shape
      return true;
    },
    stop() {
      renderer.setAnimationLoop(null);
      motion.stop();
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      closeCamera(); container.classList.remove("no-camera");
      release(renderer);                                  // also gives the WebGL context back
    },
  };
}
