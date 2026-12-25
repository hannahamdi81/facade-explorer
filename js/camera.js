/* =========================================================
   CAMERA: ONE camera picture for the whole visit (camera mode).
   The same <video> is used by the card scanner and by Explore, so the phone
   opens its camera once. Only Android room AR needs it closed first
   (AR then uses the camera itself).
   ========================================================= */
const video = document.createElement("video");
video.setAttribute("playsinline", ""); video.setAttribute("muted", ""); video.muted = true; video.autoplay = true;
video.className = "gyro-video";

let stream = null, opening = null, wanted = false;
const info = (window.FE_CAMERA = { opened: 0, get live() { return cameraLive(); }, get size() { return cameraLive() ? `${video.videoWidth}×${video.videoHeight}` : "off"; } });

export const cameraVideo = video;
export function cameraLive() { return !!stream && stream.getVideoTracks().some((t) => t.readyState === "live") && video.videoWidth > 0; }

const hasSize = () => video.videoWidth ? Promise.resolve() : new Promise((ok) => video.addEventListener("loadedmetadata", ok, { once: true }));

/* opens the camera, or gives back the one that is already open. Throws if it is not allowed. */
export async function openCamera(container) {
  wanted = true;
  if (container && video.parentNode !== container) container.prepend(video);
  if (cameraLive()) { video.play().catch(() => {}); return video; }
  if (!opening) opening = (async () => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error("no camera in this browser");
    const s = await navigator.mediaDevices.getUserMedia({
      audio: false, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 960 } } });   // 4:3, the shape the scanner likes
    if (!wanted) { s.getTracks().forEach((t) => t.stop()); throw new Error("camera closed while opening"); }
    info.opened++;
    stream = s; video.srcObject = s;
    await hasSize();
    await video.play().catch(() => {});
    return video;
  })().finally(() => { opening = null; });
  return opening;
}

export function closeCamera() {
  wanted = false;
  if (stream) stream.getTracks().forEach((t) => t.stop());
  stream = null; video.srcObject = null; video.remove();
}

/* empty the AR area, but keep the camera picture if it is running */
export function clearStage(container) {
  [...container.children].forEach((c) => { if (c !== video || !wanted) c.remove(); });
}

/* coming back to the page: play the picture again; if the phone took the camera away, open it again */
document.addEventListener("visibilitychange", () => {
  if (document.hidden || !wanted || opening) return;
  if (cameraLive()) video.play().catch(() => {});
  else openCamera(video.parentNode).catch((e) => console.warn("Camera did not come back", e));
});
