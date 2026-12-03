/* =========================================================
   ROOM AR (Android Chrome, WebXR "immersive-ar").
   The facade stays fixed in the real room; the visitor can walk around.
   Buttons float on top using WebXR "DOM overlay".
   ========================================================= */
import * as THREE from "three";

export const PLAY_STORE_AR = "https://play.google.com/store/apps/details?id=com.google.ar.core";

/* IMPORTANT: call this directly inside a tap. The browser only allows AR to
   start from a tap, so the session is requested before anything else. */
export function startRoom({ container, overlayRoot, scenePromise, onFloorFound, onMoveDone, onTap, onEnded }) {
  const sessionPromise = navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: [],
    optionalFeatures: ["hit-test", "dom-overlay", "local-floor"],
    domOverlay: { root: overlayRoot },
  });
  return setup(sessionPromise, { container, overlayRoot, scenePromise, onFloorFound, onMoveDone, onTap, onEnded });
}

async function setup(sessionPromise, { container, overlayRoot, scenePromise, onFloorFound, onMoveDone, onTap, onEnded }) {
  const session = await sessionPromise;      // throws if AR can't start (e.g. Google AR not installed)
  const scene3d = await scenePromise;        // the facade picture, loading in the meantime

  // Without the DOM overlay our buttons would be invisible → give up and let the app use gyro mode.
  if (!session.domOverlayState) { await session.end().catch(() => {}); throw new Error("no-dom-overlay"); }

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");
  container.appendChild(renderer.domElement);
  await renderer.xr.setSession(session);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50);
  scene.add(camera);

  // floor finder ring
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.16, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffc93c, transparent: true, opacity: 0.9 }));
  reticle.matrixAutoUpdate = false; reticle.visible = false; scene.add(reticle);

  // soft shadow on the floor under the facade
  const shadowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(0,0,0,0.45)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(scene3d.width * 1.1, 0.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  shadow.visible = false; scene.add(shadow);

  scene3d.group.visible = false;
  scene.add(scene3d.group);

  // floor detection (hit-test)
  let hitSource = null;
  if (session.requestHitTestSource) {
    try {
      const viewer = await session.requestReferenceSpace("viewer");
      hitSource = await session.requestHitTestSource({ space: viewer });
    } catch (e) { hitSource = null; }
  }

  // taps on buttons must not also count as taps "into the room"
  const blockSelect = (e) => { if (e.target.closest && e.target.closest("button, .panel")) e.preventDefault(); };
  overlayRoot.addEventListener("beforexrselect", blockSelect);

  let floorY = null, placed = false, moveMode = false, startTime = null;
  const clock = new THREE.Clock();

  // a tap into the room
  const controller = renderer.xr.getController(0);
  scene.add(controller);
  controller.addEventListener("select", () => {
    const time = clock.getElapsedTime();
    if (moveMode) {
      if (!reticle.visible) return;                       // no floor under the ring yet
      const p = new THREE.Vector3().setFromMatrixPosition(reticle.matrix);
      scene3d.placeInFront(camera, time, floorY, p);
      moveMode = false; onMoveDone && onMoveDone();
      return;
    }
    const origin = new THREE.Vector3().setFromMatrixPosition(controller.matrixWorld);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(controller.getWorldQuaternion(new THREE.Quaternion())).normalize();
    onTap(origin, dir);
  });

  session.addEventListener("end", () => { renderer.setAnimationLoop(null); onEnded && onEnded(); });

  renderer.setAnimationLoop((t, frame) => {
    const time = clock.getElapsedTime();
    if (startTime === null) startTime = time;

    // look for the floor
    let hit = null;
    if (frame && hitSource) {
      const results = frame.getHitTestResults(hitSource);
      if (results.length) hit = results[0].getPose(renderer.xr.getReferenceSpace());
    }
    if (hit) {
      reticle.matrix.fromArray(hit.transform.matrix);
      const y = hit.transform.position.y;
      if (floorY === null) { floorY = y; onFloorFound && onFloorFound(); }
      else floorY = Math.min(floorY, y);                 // the floor is the lowest flat surface seen
    }
    reticle.visible = !!hit && (moveMode || !placed);

    // first placement: when the floor is found, or after a few seconds anyway
    if (!placed && (floorY !== null || time - startTime > EXPLORE.floorTimeout)) {
      if (floorY === null) onFloorFound && onFloorFound();
      scene3d.placeInFront(camera, time, floorY);
      scene3d.group.visible = true; placed = true;
    }
    if (placed && floorY !== null) {
      shadow.visible = true;
      shadow.position.set(scene3d.group.position.x, floorY + 0.005, scene3d.group.position.z);
      shadow.rotation.y = scene3d.group.rotation.y;
    }

    scene3d.update(time);
    renderer.render(scene, camera);
  });

  return {
    mode: "room",
    camera,
    scene3d,
    floorFound: () => floorY !== null,
    setMoveMode(on) { moveMode = on; },
    time: () => clock.getElapsedTime(),
    stop() {
      overlayRoot.removeEventListener("beforexrselect", blockSelect);
      onEnded = null;
      renderer.setAnimationLoop(null);
      session.end().catch(() => {});
      renderer.dispose();
      container.innerHTML = "";
    },
  };
}
