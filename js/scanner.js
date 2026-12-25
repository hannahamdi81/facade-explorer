/* =========================================================
   SCANNER: finds the printed card in the camera picture (MindAR's "Controller", used directly).
   - warmScanner(): does the slow part (graphics programs + the card's scan file) while the visitor
     still reads the steps, with an empty picture of 480 × 640. The SAME scanner is used after the tap.
   - startScanner(): looks for the card in the camera video. Same camera maths as MindAR's own
     three.js helper (MindARThree), so the box still opens exactly on the card.
   - scannerOff(): switches it off completely: worker ended, graphics memory given back.
     It cannot be started again after that (Restart reloads the page).
   ========================================================= */
import * as THREE from "three";
import { C as Controller } from "mindar-controller";
import { guard, releaseContext } from "./gl-care.js";

const W0 = 480, H0 = 640;               // the scanner's picture: 4:3, phone upright
let now = null;                         // { controller, post, W, H } the scanner that is ready / running
let warming = null, offPromise = null;

/* the card's scan file: the zipped copy if this phone can unzip it, else the plain one */
async function scanFile() {
  const kept = window.FE_BOOT && window.FE_BOOT.card;            // the loading screen already has it
  const get = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(`${url} ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };
  const unzip = async (b) => b[0] === 0x1f && b[1] === 0x8b        // still zipped? (some servers unzip it themselves)
    ? new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()) : b;
  try { return await unzip(kept || await get(CARD.file)); }
  catch (e) { console.warn("Zipped scan file failed, using the plain one", e); return get(CARD.target); }
}

const glOf = () => { try { return globalThis._tfengine.backendInstance.gpgpu.gl; } catch (e) { return null; } };
let guarded = null;

function build(W, H, data) {
  const s = { W, H, handler: null };
  s.controller = new Controller({ inputWidth: W, inputHeight: H, maxTrack: 1, filterMinCF: 0.0001, filterBeta: 0.001,
    onUpdate: (m) => s.handler && s.handler(m) });
  const [w, h] = s.controller.addImageTargetsFromBuffer(data).dimensions[0];
  s.post = new THREE.Matrix4().compose(new THREE.Vector3(w / 2, h / 2, 0), new THREE.Quaternion(), new THREE.Vector3(w, w, w));   // 1 = the card's width, from its middle
  const blank = document.createElement("canvas"); blank.width = W; blank.height = H;
  blank.getContext("2d").fillRect(0, 0, W, H);
  s.controller.dummyRun(blank);                                    // builds the graphics programs: the slow part
  const gl = glOf(); if (gl && guarded !== gl) { guarded = gl; guard(gl.canvas); }
  return s;
}

let data = null;
export function warmScanner() {
  if (!warming) warming = (async () => {
    data = await scanFile();
    if (!now && !offPromise) now = build(W0, H0, data);
  })().catch((e) => { warming = null; throw e; });
  return warming;
}

/* The scanner draws the video at its width / height attributes: small for the scanner, while the screen shows the sharp picture. */
function sizeFor(video) {
  const vw = video.videoWidth, vh = video.videoHeight, up = vh >= vw, r = up ? vh / vw : vw / vh;
  const long = Math.abs(r - H0 / W0) < 0.02 ? H0 : Math.round(W0 * r / 2) * 2;
  return up ? [W0, long] : [long, W0];
}

export async function startScanner({ video, container, camera, onFound, onLost }) {
  await warmScanner();
  const [w, h] = sizeFor(video);
  if (w !== now.W || h !== now.H) {                                // the camera gives another shape: build one that fits
    now.controller.worker.terminate();
    now = build(w, h, data);
  }
  const s = now, anchor = { matrix: new THREE.Matrix4(), visible: false };

  function resize() {                                              // the same maths as MindARThree.resize()
    const [vw, vh] = sizeFor(video);
    video.setAttribute("width", vw); video.setAttribute("height", vh);
    const cw = container.clientWidth, ch = container.clientHeight, m = s.controller.getProjectionMatrix();
    const wide = s.W / s.H > cw / ch;
    const shown = wide ? ch * (vw / s.W) : (cw / s.W) * s.H * (vh / s.H);
    camera.fov = 2 * Math.atan((1 / m[5]) * (ch / shown)) * 180 / Math.PI;
    camera.near = m[14] / (m[10] - 1); camera.far = m[14] / (m[10] + 1);
    camera.aspect = cw / ch; camera.updateProjectionMatrix();
  }
  resize();

  s.handler = ({ type, worldMatrix }) => {
    if (type === "processDone") { if (s.idle) s.idle(); return; }
    if (type !== "updateMatrix") return;
    if (worldMatrix) anchor.matrix.fromArray(worldMatrix).multiply(s.post);
    const seen = !!worldMatrix;
    if (seen !== anchor.visible) { anchor.visible = seen; (seen ? onFound : onLost)(); }
  };
  s.controller.processVideo(video);
  return { anchor, resize };
}

export function scannerOff() {
  if (!offPromise) offPromise = (async () => {
    const s = now; now = null; data = null;
    if (s) {
      if (s.controller.processingVideo) {                          // let the picture it is working on finish first
        const done = new Promise((ok) => { s.idle = ok; setTimeout(ok, 800); });
        s.controller.stopProcessVideo(); await done;
      }
      s.handler = null;
      s.controller.worker.terminate();
    }
    const gl = glOf(); if (gl && s) releaseContext(gl);
  })();
  return offPromise;
}
