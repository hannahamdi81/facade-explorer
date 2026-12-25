/* =========================================================
   ROOM AR (Android Chrome, WebXR "immersive-ar").
   The facade appears floating in front of the visitor as soon as AR starts
   (no floor finding) and stays fixed in the real room; the visitor can walk
   around it. Recenter puts it back in front.
   Buttons float on top using WebXR "DOM overlay".
   ========================================================= */
import * as THREE from "three";
import { createOffscreen } from "./offscreen-capture.js";
import { guard, release } from "./gl-care.js";

export const PLAY_STORE_AR = "https://play.google.com/store/apps/details?id=com.google.ar.core";

/* IMPORTANT: call this directly inside a tap. The browser only allows AR to
   start from a tap, so the session is requested before anything else. */
export function startRoom(opts) {
  const { overlayRoot } = opts;
  const sessionPromise = navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: [],
    // camera-access (Chrome Android): lets SNAP photos/videos include the camera picture. Optional: AR starts without it too.
    optionalFeatures: ["dom-overlay", "camera-access"],
    domOverlay: { root: overlayRoot },
  });
  return setup(sessionPromise, opts);
}

/* place(camera, time) = optional: put the facade (and element view) back where it was relative to the phone
   (returning from camera mode after a photo); t0 = carry the clock on */
async function setup(sessionPromise, { container, overlayRoot, scenePromise, onShown, onTap, onEnded, onFrame, onAfterFrame, log = () => {}, place = null, t0 = 0 }) {
  const session = await sessionPromise;      // throws if AR can't start (e.g. Google AR not installed)
  const scene3d = await scenePromise;        // the 3D facade, building in the meantime

  // Without the DOM overlay our buttons would be invisible → give up and let the app use gyro mode.
  if (!session.domOverlayState) { await session.end().catch(() => {}); throw new Error("no-dom-overlay"); }

  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.xr.enabled = true;
  renderer.localClippingEnabled = true;     // the element view clips arches while they lift out
  renderer.xr.setReferenceSpaceType("local");
  container.appendChild(renderer.domElement); guard(renderer.domElement);
  await renderer.xr.setSession(session);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 50);
  scene.add(camera);

  scene3d.group.visible = false;
  scene.add(scene3d.group);

  // taps on buttons must not also count as taps "into the room"
  const blockSelect = (e) => { if (e.target.closest && e.target.closest("button, .panel, .gesture-layer")) e.preventDefault(); };
  overlayRoot.addEventListener("beforexrselect", blockSelect);

  let frames = 0;
  // ----- SNAP: the camera picture (WebXR raw camera access) -----
  let camAccess = null, glBinding = null, curFrame = null, inFrame = false;          // camAccess: null = not known yet
  const gl = renderer.getContext();
  const FLIP = new URLSearchParams(location.search).has("camflip");  // ?camflip: if the camera picture comes out upside down
  const camTex = new THREE.Texture();                                 // version stays 0, so three.js binds the texture we hand it
  const offscreen = createOffscreen(renderer);
  const capCam = new THREE.PerspectiveCamera();
  capCam.matrixAutoUpdate = false; capCam.matrixWorldAutoUpdate = false;
  let placed = false, elementMode = false;
  const clock = new THREE.Clock();

  // taps "into the room" come from the AR session itself (not just three.js "controller 0")
  session.addEventListener("select", (e) => {
    if (elementMode) return;                               // element view: taps are handled by gestures
    const pose = e.frame && e.frame.getPose(e.inputSource.targetRaySpace, renderer.xr.getReferenceSpace());
    if (!pose) { log("tap: no pose"); return; }
    const o = pose.transform.position, q = pose.transform.orientation;
    const origin = new THREE.Vector3(o.x, o.y, o.z);
    const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(new THREE.Quaternion(q.x, q.y, q.z, q.w)).normalize();
    onTap(origin, dir);
  });

  // the end of AR (Stop, or the phone's Back button): give the graphics memory back, after three.js has tidied up its own AR part
  let freed = false;
  const free = () => { if (freed) return; freed = true; offscreen.dispose(); release(renderer); };
  session.addEventListener("end", () => { renderer.setAnimationLoop(null); setTimeout(free, 0); onEnded && onEnded(); });

  renderer.setAnimationLoop((t, frame) => {
    const time = clock.getElapsedTime() + t0;
    curFrame = frame; frames++;
    if (camAccess === null && frame) {                     // is the camera picture available? (first frame with a pose)
      const pose = frame.getViewerPose(renderer.xr.getReferenceSpace());
      if (pose && pose.views.length) { camAccess = !!pose.views[0].camera && typeof XRWebGLBinding !== "undefined"; log(`camera-access: ${camAccess ? "yes" : "no"}`); }
    }
    // show the facade at once (after 2 frames, so the camera has a real pose): in front of the phone,
    // or back where it was relative to the phone (returning from camera mode)
    if (!placed && frames > 2) {
      if (place) place(camera, time); else scene3d.placeInFront(camera, time);
      scene3d.group.visible = true; placed = true;
      onShown && onShown();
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
    setElementMode(on) { elementMode = on; },
    /* Recenter: the facade back in front of the phone */
    recenter() { camera.updateMatrixWorld(); scene3d.placeInFront(camera, clock.getElapsedTime() + t0); },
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
      offscreen.capture(g, W, H, { scene, camera: capCam, bgTexture: camTex, flipBg: FLIP, hide: [] });
      return true;
    },
    stop() {
      overlayRoot.removeEventListener("beforexrselect", blockSelect);
      onEnded = null;
      renderer.setAnimationLoop(null);
      session.end().catch(() => {}).then(() => setTimeout(free, 0));
    },
  };
}
