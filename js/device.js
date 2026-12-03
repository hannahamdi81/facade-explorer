/* =========================================================
   DEVICE: which AR mode can this phone use?
   - "room": Android Chrome with WebXR AR (Google Play Services for AR)
   - "gyro": everything else (iPhone, older Android, laptops)
   Testing: add ?mode=room or ?mode=gyro to the address to force a mode.
   ========================================================= */
export const isAndroid = /Android/i.test(navigator.userAgent);
export const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const forced = new URLSearchParams(location.search).get("mode");

export async function canUseRoomAR() {
  if (forced === "gyro") return false;
  if (!navigator.xr) return false;
  if (forced === "room") return true;      // try anyway (falls back to gyro if it fails)
  try { return await navigator.xr.isSessionSupported("immersive-ar"); }
  catch (e) { return false; }
}
