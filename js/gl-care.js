/* =========================================================
   GRAPHICS MEMORY: phones (above all iPhones) only allow a few "WebGL contexts"
   and close the page when it uses too much. So:
   - release(): really gives a context back when we are done with it
   - guard():   if the PHONE takes one away, show "Tap to continue" (reload), never a frozen screen
   - restartApp(): the clean way to start again: reload the page (the files are already on the phone)
   ========================================================= */
import { closeCamera } from "./camera.js";

const ours = new WeakSet();             // canvases we closed ourselves: no message for those
let shown = false;

function onLost() {
  if (shown) return; shown = true;
  const el = document.getElementById("gl-lost");
  if (el) el.hidden = false;
}
export function guard(canvas) { canvas.addEventListener("webglcontextlost", () => { if (!ours.has(canvas)) onLost(); }); }

export function release(renderer) {
  ours.add(renderer.domElement);
  renderer.setAnimationLoop(null);
  renderer.dispose(); renderer.forceContextLoss();
  renderer.domElement.remove();
}
export function releaseContext(gl) {
  ours.add(gl.canvas);
  const x = gl.getExtension("WEBGL_lose_context"); if (x) x.loseContext();
}
export function restartApp() { closeCamera(); location.reload(); }

document.getElementById("btn-gl-lost")?.addEventListener("click", restartApp);
