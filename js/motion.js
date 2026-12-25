/* =========================================================
   MOTION: the phone's motion sensors (which way is the phone turned?).
   Used by the card intro (the box turns with the phone once the scanner is off)
   and by camera mode (js/world-gyro.js).
   ========================================================= */
import * as THREE from "three";

/* Must be called INSIDE a tap, before anything else (iPhone asks permission only then). */
export function requestMotionPermission() {
  const D = window.DeviceOrientationEvent;
  if (D && typeof D.requestPermission === "function") {
    try { return D.requestPermission().then((r) => r === "granted").catch(() => false); }
    catch (e) { return Promise.resolve(false); }
  }
  return Promise.resolve(true);
}

/* phone orientation → camera rotation (standard formula used by three.js) */
const zee = new THREE.Vector3(0, 0, 1), _e = new THREE.Euler(), _qs = new THREE.Quaternion();
const q1 = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)); // -90° around X
const screenAngle = () => (screen.orientation && screen.orientation.angle) || window.orientation || 0;
function orientationToQuaternion(q, alpha, beta, gamma) {
  const rad = THREE.MathUtils.degToRad;
  q.setFromEuler(_e.set(rad(beta), rad(alpha), -rad(gamma), "YXZ")).multiply(q1).multiply(_qs.setFromAxisAngle(zee, -rad(screenAngle())));
}

/* Always safe to start: if permission was refused no readings arrive, and read() stays false. */
export function watchMotion() {
  let latest = null;
  const on = (e) => { if (e.alpha !== null || e.beta !== null) latest = e; };
  window.addEventListener("deviceorientation", on);
  return {
    get ok() { return !!latest; },
    read(q) { if (!latest) return false; orientationToQuaternion(q, latest.alpha || 0, latest.beta || 0, latest.gamma || 0); return true; },
    stop() { window.removeEventListener("deviceorientation", on); },
  };
}

/* Which compass direction does the phone look in (radians, left = more)? Taken from the phone's right-hand side, so it never
   flips when the phone points at the floor or ceiling. null = unclear for a moment (phone rolled on its side): keep the last one. */
const _v = new THREE.Vector3();
export function headingOf(q) {
  _v.set(1, 0, 0).applyQuaternion(q);
  return Math.hypot(_v.x, _v.z) < 0.25 ? null : Math.atan2(-_v.z, _v.x);
}
/* looking up (+) or down (−), radians */
export function pitchOf(q) { _v.set(0, 0, -1).applyQuaternion(q); return Math.asin(Math.min(1, Math.max(-1, _v.y))); }
