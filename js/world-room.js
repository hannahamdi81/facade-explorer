/* =========================================================
   ROOM AR (Android Chrome, WebXR "immersive-ar").
   The facade stays fixed in the real room; the visitor can walk around.
   Buttons float on top using WebXR "DOM overlay".
   ========================================================= */
import * as THREE from "three";
import { createOffscreen } from "./offscreen-capture.js";

export const PLAY_STORE_AR = "https://play.google.com/store/apps/details?id=com.google.ar.core";

/* IMPORTANT: call this directly inside a tap. The browser only allows AR to
   start from a tap, so the session is requested before anything else. */
export function startRoom(opts) {
  const { overlayRoot } = opts;
  const sessionPromise = navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: [],
    // camera-access (Chrome Android): lets SNAP photos/videos include the camera picture. Optional: AR starts without it too.
    optionalFeatures: ["hit-test", "dom-overlay", "local-floor", "camera-access"],
    domOverlay: { root: overlayRoot },
  });
  return setup(sessionPromise, opts);
}

/* place(camera, time) = optional: put the facade (and element view) back where it was relative to the phone
   (returning from camera mode after a photo) instead of waiting for the floor; t0 = carry the clock on */
async function setup(sessionPromise, { container, overlayRoot, scenePromise, onFloorFound, onMoveDone, onMoveFail, onTap, onEnded, onFrame, onAfterFrame, log = () => {}, place = null, t0 = 0 }) {
  const session = await sessionPromise;      // throws if AR can't start (e.g. Google AR not installed)
  const scene3d = await scenePromise;        // the 3D facade, building in the meantime

  // Without the DOM overlay our buttons would be invisible → give up and let the app use gyro mode.
  if (!session.domOverlayState) { await session.end().catch(() => {}); throw new Error("no-dom-overlay"); }

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.xr.enabled = true;
  renderer.localClippingEnabled = true;     // the element view clips arches while they lift out
  renderer.xr.setReferenceSpaceType("local");
  container.appendChild(renderer.domElement);
  await renderer.xr.setSession(session);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50);
  scene.add(camera);

  // floor finder ring
  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.16, 40).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xf2b705, transparent: true, opacity: 0.95 }));
  reticle.matrixAutoUpdate = false; reticle.visible = false; scene.add(reticle);

  // soft shadow on the floor under the facade
  const shadowTex = (() => {
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
    const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, "rgba(0,0,0,0.45)"); r.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(scene3d.width * 1.1, Math.max(0.4, scene3d.depth * 1.5)).rotateX(-Math.PI / 2),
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
  // floor under the FINGER when the visitor taps (more precise than the ring)
  let fingerSource = null;
  if (session.requestHitTestSourceForTransientInput) {
    try { fingerSource = await session.requestHitTestSourceForTransientInput({ profile: "generic-touchscreen" }); }
    catch (e) { fingerSource = null; }
  }
  log(`floor finder: ${hitSource ? "yes" : "NO"} · finger finder: ${fingerSource ? "yes" : "no"}`);

  // taps on buttons must not also count as taps "into the room"
  const blockSelect = (e) => { if (e.target.closest && e.target.closest("button, .panel, .gesture-layer")) e.preventDefault(); };
  overlayRoot.addEventListener("beforexrselect", blockSelect);

  let estFloor = null, frames = 0;
  // ----- SNAP: the camera picture (WebXR raw camera access) -----
  let camAccess = null, glBinding = null, curFrame = null, inFrame = false;          // camAccess: null = not known yet
  const gl = renderer.getContext();
  const FLIP = new URLSearchParams(location.search).has("camflip");  // ?camflip: if the camera picture comes out upside down
  const camTex = new THREE.Texture();                                 // version stays 0, so three.js binds the texture we hand it
  const offscreen = createOffscreen(renderer);
  const capCam = new THREE.PerspectiveCamera();
  capCam.matrixAutoUpdate = false; capCam.matrixWorldAutoUpdate = false;
  let floorY = null, placed = false, moveMode = false, elementMode = false, startTime = null;
  let onPlace = null;                 // Move in the element view: the tapped floor point goes to the element, not the facade
  const clock = new THREE.Clock();
  // MOVE FIX: remember where the floor was last seen (under the ring, and under the finger),
  // so a tap still works if the ring "blinks" for a split-second during the tap.
  const lastRing = { p: new THREE.Vector3(), t: -99 };
  const lastFinger = { p: new THREE.Vector3(), t: -99 };

  function placeAt(p, why) {
    const handler = onPlace;
    moveMode = false; onPlace = null;
    if (handler) handler(p, camera);                              // element view: the model goes to this floor spot
    else scene3d.placeInFront(camera, clock.getElapsedTime(), floorY, p);
    log(`placed (${why}${handler ? ", element" : ""})`); onMoveDone && onMoveDone(!!handler);
  }
  function placeAtRing() {
    const t = clock.getElapsedTime();
    if (t - lastRing.t < 1.5) { placeAt(lastRing.p.clone(), "ring"); return true; }
    return false;
  }

  // MOVE FIX: listen to taps on the AR session itself (not just three.js "controller 0")
  session.addEventListener("select", (e) => {
    const t = clock.getElapsedTime();
    log(`tap received · move=${moveMode} · ring ${(t - lastRing.t).toFixed(1)}s ago`);
    if (moveMode) {                                        // Move (facade OR element view): tap the floor
      if (t - lastFinger.t < 0.6) placeAt(lastFinger.p.clone(), "finger");
      else if (!placeAtRing()) { log("no floor yet"); onMoveFail && onMoveFail(); }
      return;
    }
    if (elementMode) return;                               // element view: taps are handled by gestures
    const pose = e.frame && e.frame.getPose(e.inputSource.targetRaySpace, renderer.xr.getReferenceSpace());
    if (!pose) { log("tap: no pose"); return; }
    const o = pose.transform.position, q = pose.transform.orientation;
    const origin = new THREE.Vector3(o.x, o.y, o.z);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)).normalize();
    onTap(origin, dir);
  });

  session.addEventListener("end", () => { renderer.setAnimationLoop(null); onEnded && onEnded(); });

  renderer.setAnimationLoop((t, frame) => {
    const time = clock.getElapsedTime() + t0;
    if (startTime === null) startTime = time;
    curFrame = frame; frames++;
    if (camAccess === null && frame) {                     // is the camera picture available? (first frame with a pose)
      const pose = frame.getViewerPose(renderer.xr.getReferenceSpace());
      if (pose && pose.views.length) { camAccess = !!pose.views[0].camera && typeof XRWebGLBinding !== "undefined"; log(`camera-access: ${camAccess ? "yes" : "no"}`); }
    }

    // look for the floor
    let hit = null;
    if (frame && hitSource) {
      const results = frame.getHitTestResults(hitSource);
      if (results.length) hit = results[0].getPose(renderer.xr.getReferenceSpace());
    }
    if (frame && fingerSource) {
      for (const r of frame.getHitTestResultsForTransientInput(fingerSource)) {
        if (!r.results.length) continue;
        const fp = r.results[0].getPose(renderer.xr.getReferenceSpace());
        if (fp) { const q = fp.transform.position; lastFinger.p.set(q.x, q.y, q.z); lastFinger.t = time; }
      }
    }
    if (hit) {
      reticle.matrix.fromArray(hit.transform.matrix);
      lastRing.p.set(hit.transform.position.x, hit.transform.position.y, hit.transform.position.z); lastRing.t = time;
      const y = hit.transform.position.y;
      if (floorY === null) { floorY = y; onFloorFound && onFloorFound(); }
      else floorY = Math.min(floorY, y);                 // the floor is the lowest flat surface seen
    }
    reticle.visible = !!hit && (moveMode || !placed);

    // back from camera mode: put everything where it was relative to the phone (no need to wait for the floor)
    if (!placed && place && frames > 2) {
      estFloor = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld).y - 1.4;
      place(camera, time); scene3d.group.visible = true; placed = true;
      onFloorFound && onFloorFound();
    }
    // first placement: when the floor is found, or after a few seconds anyway
    if (!placed && !place && (floorY !== null || time - startTime > EXPLORE.floorTimeout)) {
      if (floorY === null) onFloorFound && onFloorFound();
      estFloor = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld).y - 1.4;   // until the real floor is found
      scene3d.placeInFront(camera, time, floorY);
      scene3d.group.visible = true; placed = true;
    }
    if (placed && floorY !== null) {
      shadow.visible = true;
      shadow.position.set(scene3d.group.position.x, floorY + 0.005, scene3d.group.position.z);
      shadow.rotation.y = scene3d.group.rotation.y;
      shadow.scale.setScalar(scene3d.zoom || 1);              // pinch zoom: the shadow grows with the facade
    }

    scene3d.update(time, camera);
    onFrame && onFrame(time);
    renderer.render(scene, camera);
    inFrame = true;
    try { onAfterFrame && onAfterFrame(time); }    // after drawing: the camera now has this frame's pose (Snap captures here)
    finally { inFrame = false; }
  });

  return {
    mode: "room",
    camera,
    scene,
    scene3d,
    placeAtRing,
    setElementMode(on) { elementMode = on; moveMode = false; onPlace = null; },
    floorFound: () => floorY !== null,
    /* the floor height (world metres): the real floor, or an estimate 1.4 m below the phone */
    floorY: () => (floorY !== null ? floorY : estFloor),
    /* Move: on = show the ring and wait for a floor tap. handler(point, camera) = where the point goes
       (element view); without it the facade moves. */
    setMoveMode(on, handler = null) { moveMode = on; onPlace = on ? handler : null; },
    time: () => clock.getElapsedTime() + t0,
    /* SNAP: true / false once known (null = not yet) */
    cameraAccess: () => camAccess,
    hasCameraPicture: () => camAccess === true,
    /* SNAP: call right after a frame is drawn (onAfterFrame). Draws the camera picture + the 3D scene once more,
       into the page canvas (not the AR screen), then copies it into the 2D canvas g (W × H). false = not possible. */
    capture(g, W, H) {
      // must run INSIDE the AR frame (onAfterFrame): the camera image is only valid during that frame
      if (!camAccess) throw new Error("no camera-access");
      if (!curFrame || !inFrame) throw new Error("not inside an AR frame");
      const pose = curFrame.getViewerPose(renderer.xr.getReferenceSpace());
      const view = pose && pose.views[0];
      if (!view) throw new Error("no viewer pose this frame");
      if (!view.camera) throw new Error("no camera image this frame");
      if (!glBinding) glBinding = new XRWebGLBinding(session, gl);
      const glTex = glBinding.getCameraImage(view.camera);
      if (!glTex) throw new Error("getCameraImage gave nothing");
      renderer.properties.get(camTex).__webglTexture = glTex;
      capCam.projectionMatrix.fromArray(view.projectionMatrix); capCam.projectionMatrixInverse.copy(capCam.projectionMatrix).invert();
      capCam.matrixWorld.fromArray(view.transform.matrix); capCam.matrixWorldInverse.copy(capCam.matrixWorld).invert();
      offscreen.capture(g, W, H, { scene, camera: capCam, bgTexture: camTex, flipBg: FLIP, hide: [reticle] });
      return true;
    },
    stop() {
      overlayRoot.removeEventListener("beforexrselect", blockSelect);
      onEnded = null;
      renderer.setAnimationLoop(null);
      session.end().catch(() => {});
      offscreen.dispose();
      renderer.dispose();
      container.innerHTML = "";
    },
  };
}
