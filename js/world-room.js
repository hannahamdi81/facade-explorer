/* =========================================================
   ROOM AR (Android Chrome, WebXR "immersive-ar").
   The facade stays fixed in the real room; the visitor can walk around.
   Buttons float on top using WebXR "DOM overlay".
   ========================================================= */
import * as THREE from "three";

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
  let camAccess = null, glBinding = null, curFrame = null;          // camAccess: null = not known yet
  const gl = renderer.getContext();
  const FLIP = new URLSearchParams(location.search).has("camflip");  // ?camflip: if the camera picture comes out upside down
  const camTex = new THREE.Texture();                                 // version stays 0, so three.js binds the texture we hand it
  const bgScene = new THREE.Scene(), bgCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const bgQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { map: { value: camTex } }, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: "uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); }",
  }));
  if (FLIP) bgQuad.scale.y = -1;
  bgScene.add(bgQuad);
  const capCam = new THREE.PerspectiveCamera();
  capCam.matrixAutoUpdate = false; capCam.matrixWorldAutoUpdate = false;
  let floorY = null, placed = false, moveMode = false, elementMode = false, startTime = null;
  const clock = new THREE.Clock();
  // MOVE FIX: remember where the floor was last seen (under the ring, and under the finger),
  // so a tap still works if the ring "blinks" for a split-second during the tap.
  const lastRing = { p: new THREE.Vector3(), t: -99 };
  const lastFinger = { p: new THREE.Vector3(), t: -99 };

  function placeAt(p, why) {
    scene3d.placeInFront(camera, clock.getElapsedTime(), floorY, p);
    moveMode = false; log(`placed (${why})`); onMoveDone && onMoveDone();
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
    if (elementMode) return;                               // element view: taps are handled by gestures
    if (moveMode) {
      if (t - lastFinger.t < 0.6) placeAt(lastFinger.p.clone(), "finger");
      else if (!placeAtRing()) { log("no floor yet"); onMoveFail && onMoveFail(); }
      return;
    }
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
    }

    scene3d.update(time, camera);
    onFrame && onFrame(time);
    renderer.render(scene, camera);
    onAfterFrame && onAfterFrame(time);   // after drawing: the camera now has this frame's pose
  });

  return {
    mode: "room",
    camera,
    scene,
    scene3d,
    placeAtRing,
    setElementMode(on) { elementMode = on; if (on) moveMode = false; },
    floorFound: () => floorY !== null,
    /* the floor height (world metres): the real floor, or an estimate 1.4 m below the phone */
    floorY: () => (floorY !== null ? floorY : estFloor),
    setMoveMode(on) { moveMode = on; },
    time: () => clock.getElapsedTime() + t0,
    /* SNAP: true / false once known (null = not yet) */
    cameraAccess: () => camAccess,
    hasCameraPicture: () => camAccess === true,
    /* SNAP: call right after a frame is drawn (onAfterFrame). Draws the camera picture + the 3D scene once more,
       into the page canvas (not the AR screen), then copies it into the 2D canvas g (W × H). false = not possible. */
    capture(g, W, H) {
      if (!camAccess || !curFrame) return false;
      const prevRT = renderer.getRenderTarget(), prevAuto = renderer.autoClear;
      try {
        const pose = curFrame.getViewerPose(renderer.xr.getReferenceSpace());
        const view = pose && pose.views[0];
        if (!view || !view.camera) return false;
        if (!glBinding) glBinding = new XRWebGLBinding(session, gl);
        const glTex = glBinding.getCameraImage(view.camera);
        if (!glTex) return false;
        renderer.properties.get(camTex).__webglTexture = glTex;
        capCam.projectionMatrix.fromArray(view.projectionMatrix); capCam.projectionMatrixInverse.copy(capCam.projectionMatrix).invert();
        capCam.matrixWorld.fromArray(view.transform.matrix); capCam.matrixWorldInverse.copy(capCam.matrixWorld).invert();
        const cv = renderer.domElement;
        renderer.xr.enabled = false;
        if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
        renderer.setRenderTarget(null);
        renderer.setViewport(0, 0, W, H);
        renderer.autoClear = false;
        renderer.setClearColor(0x000000, 1); renderer.clear(true, true, true);
        const ringOn = reticle.visible; reticle.visible = false;
        renderer.render(bgScene, bgCam);
        renderer.clearDepth();
        renderer.render(scene, capCam);
        reticle.visible = ringOn;
        g.drawImage(cv, 0, 0, W, H);
        return true;
      } catch (e) {
        log(`capture failed: ${e.message}`); camAccess = false;
        return false;
      } finally {
        renderer.autoClear = prevAuto; renderer.setClearColor(0x000000, 0);
        renderer.xr.enabled = true; renderer.setRenderTarget(prevRT);
      }
    },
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
