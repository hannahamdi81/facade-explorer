/* =========================================================
   GYRO AR (iPhone + Android fallback).
   Camera picture behind, 3D on top, turned by the phone's motion
   sensors (3DoF: it follows turning, not walking).
   ========================================================= */
import * as THREE from "three";

/* Must be called INSIDE the "Explore" tap (iPhone asks permission only then). */
export function requestMotionPermission() {
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === "function") {
    return D.requestPermission().then((r) => r === "granted").catch(() => false);
  }
  return Promise.resolve(true);
}

/* phone orientation → camera rotation (standard formula used by three.js) */
const zee = new THREE.Vector3(0, 0, 1);
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -90° around X
function orientationToQuaternion(q, alpha, beta, gamma, screenAngle) {
  const e = new THREE.Euler(THREE.MathUtils.degToRad(beta), THREE.MathUtils.degToRad(alpha), -THREE.MathUtils.degToRad(gamma), "YXZ");
  q.setFromEuler(e);
  q.multiply(q1);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(zee, -THREE.MathUtils.degToRad(screenAngle)));
}

export async function startGyro({ container, scene3d, motionAllowed, onTap, onEditTap, onFrame, onAfterFrame }) {
  // 1. camera picture in the background
  const video = document.createElement("video");
  video.setAttribute("playsinline", ""); video.muted = true; video.autoplay = true;
  video.className = "gyro-video";
  container.appendChild(video);
  let stream = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } });
    video.srcObject = stream; await video.play().catch(() => {});
  } catch (e) { container.classList.add("no-camera"); }   // still works, just without the camera picture

  // 2. 3D layer on top
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));   // a bit lighter for mid-range phones
  renderer.domElement.className = "gyro-canvas";
  renderer.localClippingEnabled = true;     // the element view clips arches while they lift out
  container.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(EXPLORE.gyroFov, 1, 0.05, 50);
  camera.position.set(0, 1.5, 0);     // pretend eye height
  scene.add(camera);
  scene.add(scene3d.group);

  function resize() {
    const w = container.clientWidth, h = container.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize(); window.addEventListener("resize", resize);

  // 3. motion sensors
  let latest = null;
  const onOrient = (e) => { if (e.alpha !== null || e.beta !== null) latest = e; };
  // Always listen: if permission was refused, no readings arrive and the facade just stays in front.
  window.addEventListener("deviceorientation", onOrient);
  const target = new THREE.Quaternion();
  const screenAngle = () => (screen.orientation && screen.orientation.angle) || window.orientation || 0;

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

  // 5. place the facade in front, then run
  const clock = new THREE.Clock();
  camera.updateMatrixWorld();
  scene3d.placeInFront(camera, 0);
  let placedWithSensors = false;

  renderer.setAnimationLoop(() => {
    const time = clock.getElapsedTime();
    if (latest) {
      orientationToQuaternion(target, latest.alpha || 0, latest.beta || 0, latest.gamma || 0, screenAngle());
      camera.quaternion.slerp(target, placedWithSensors ? 0.5 : 1);   // smooth out shaky sensors
      camera.updateMatrixWorld();
      if (!placedWithSensors) { placedWithSensors = true; scene3d.placeInFront(camera, time); }
    }
    scene3d.update(time, camera);
    onFrame && onFrame(time);
    renderer.render(scene, camera);
    onAfterFrame && onAfterFrame(time);   // after drawing: the camera now has this frame's pose
  });

  return {
    mode: "gyro",
    camera,
    scene,
    setElementMode(on) { elementMode = on; },
    hasSensors: () => !!latest,
    /* a "virtual floor" 1.5 m below the phone (gyro mode can't see the real floor) */
    floorY: () => 0,
    recenter() { camera.updateMatrixWorld(); scene3d.placeInFront(camera, clock.getElapsedTime()); },
    time: () => clock.getElapsedTime(),
    stop() {
      renderer.setAnimationLoop(null);
      window.removeEventListener("deviceorientation", onOrient);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      renderer.dispose();
      container.innerHTML = ""; container.classList.remove("no-camera");
    },
  };
}
