/* =========================================================
   FOLLOW RIG: the invisible holder of the facade and the element view.
   Only the holder moves; inside it nothing changes, so lift-out, Back,
   Animate, labels and Snap don't notice it. The same in camera mode and room AR.
   - Place: exactly where the middle of the screen points, `dist` away.
     The place comes from the point the phone looks at (not from a compass
     direction), so it can't flip at the floor or the ceiling.
   - Glide: about FOLLOW.glide seconds behind the phone, no bounce, the same
     at every frame rate. Hand trembling is ignored; phone still = holder still.
   - Upright: the model faces the phone and stays vertical. Seen from more than
     about FOLLOW.maxView degrees above / below, it leans to face the phone.
   - A finger on the picture: the holder waits (it only comes along when the
     phone turns far away), then glides back softly.
   Inside the holder: x = right, y = up, z = towards the phone, metres, 0 = the middle of the screen.
   ========================================================= */
import * as THREE from "three";

const rad = THREE.MathUtils.degToRad, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp01 = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0);

/* a "leash": `held` only moves when `now` is more than `slack` away, and then stays exactly `slack` behind (no steps).
   EXACT: ignore the computer's own rounding, so that "still" is exactly still */
const EXACT = 1e-6;
export function leashTurn(held, now, slack) {
  const a = held.angleTo(now);
  if (a > slack + EXACT) held.slerp(now, 1 - slack / a);
}
function leashMove(held, now, slack) {
  const d = held.distanceTo(now);
  if (d > slack + EXACT) held.lerp(now, 1 - slack / d);
}

/* how far the model leans (radians) when the phone looks up / down by `pitch`: 0 near level,
   then it takes over softly, so the model is never seen from more than maxView above / below */
export function leanFor(pitch, maxView = rad(FOLLOW.maxView)) {
  const a = Math.abs(pitch), from = maxView * 0.5, to = maxView * 1.5;
  const l = a <= from ? 0 : a >= to ? a - maxView : (a - from) ** 2 / (2 * (to - from));
  return Math.sign(pitch) * l;
}

/* fitDistance(halfFovX) = how far away the facade must be to fit on this screen */
export function createRig(fitDistance) {
  const root = new THREE.Group();                 // goes into the scene, never moves (the sky light lives here)
  const group = new THREE.Group();                // the holder
  root.add(group);
  // The soft sky light. three.js takes its direction from where the light is in the WORLD, so inside the holder the
  // colours would change while walking. Here it always shines from the same side of the model.
  const sky = new THREE.HemisphereLight(0xffffff, 0x8a7a6a, 2.4); root.add(sky);
  const SKY = new THREE.Vector3(0, 2.4, -3.18);

  const camP = new THREE.Vector3(), camQ = new THREE.Quaternion(), camS = new THREE.Vector3();
  const heldP = new THREE.Vector3(), heldQ = new THREE.Quaternion();      // the phone, without the trembling
  const P = new THREE.Vector3(), Q = new THREE.Quaternion();              // where the glide is now
  const aim = new THREE.Vector3(), dir = new THREE.Vector3(), right = new THREE.Vector3(), v = new THREE.Vector3(), q2 = new THREE.Quaternion();
  let heading = 0, dist = 1.8, started = false, finger = false, pull = 1;

  /* Which way must the model face? From the phone's right-hand side: that is clear at the floor and the ceiling too.
     Phone rolled on its side: from the looking direction. Unclear for a moment: keep the last one (null). */
  function headingNow() {
    right.copy(X).applyQuaternion(Q); v.set(0, 0, -1).applyQuaternion(Q);
    const w = smooth((Math.hypot(right.x, right.z) - 0.4) / 0.3), f = Math.hypot(v.x, v.z) > 0.3 ? 1 - w : 0;
    const rl = Math.hypot(right.x, right.z) || 1, fl = Math.hypot(v.x, v.z) || 1;
    const x = w * right.z / rl + f * v.x / fl, z = -w * right.x / rl + f * v.z / fl;    // the level direction "straight ahead"
    return Math.hypot(x, z) < 0.3 ? null : Math.atan2(-x, -z);
  }

  function place() {
    dir.copy(aim).applyQuaternion(Q);
    group.position.copy(P).addScaledVector(dir, dist);
    const ahead = -dir.x * Math.sin(heading) - dir.z * Math.cos(heading);              // can be < 0 just past straight up / down
    const lean = leanFor(Math.atan2(dir.y, ahead));
    group.quaternion.setFromAxisAngle(Y, heading).multiply(q2.setFromAxisAngle(X, lean));
    sky.position.copy(SKY).applyQuaternion(group.quaternion);
    root.updateMatrixWorld();
  }

  const read = (camera) => {
    camera.matrixWorld.decompose(camP, camQ, camS);
    const e = camera.projectionMatrix.elements;
    aim.set(e[8] / e[0], e[9] / e[5], -1);                                             // the ray through the middle of the screen
    dist = fitDistance(Math.atan(1 / e[0]));
    aim.divideScalar(-aim.z); aim.normalize();
  };

  const api = {
    root, group,
    get distance() { return dist; },
    get finger() { return finger; },
    /* a finger is on the picture (not on a button): wait */
    setFinger(on) { finger = on; if (on) pull = 0; },

    /* go straight to the middle, without a glide (first moment, or after switching room AR ↔ camera mode) */
    snap(camera) {
      read(camera); heldP.copy(camP); heldQ.copy(camQ); P.copy(camP); Q.copy(camQ);
      const h = headingNow(); if (h !== null) heading = h;
      started = true; pull = 1; place();
    },

    /* every frame, before drawing. dt = seconds since the last frame */
    update(dt, camera) {
      if (!started) return api.snap(camera);
      dt = Math.min(0.25, Math.max(0, dt));
      read(camera);
      leashTurn(heldQ, camQ, rad(FOLLOW.ignoreTurn)); leashMove(heldP, camP, FOLLOW.ignoreMove);
      const k = 1 - Math.exp(-dt / FOLLOW.glide);
      if (finger) {
        // wait; but if the phone goes far away, come along at the edge, so the model never gets lost
        const a = Q.angleTo(heldQ), far = rad(FOLLOW.waitTurn), d = P.distanceTo(heldP);
        if (a > far) Q.slerp(heldQ, k * (1 - far / a));
        if (d > FOLLOW.waitMove) P.lerp(heldP, k * (1 - FOLLOW.waitMove / d));
      } else {
        pull = Math.min(1, pull + dt / FOLLOW.release);                                // after a touch: start softly
        const s = 1 - Math.exp(-dt * smooth(pull) / FOLLOW.glide);
        Q.slerp(heldQ, s); if (Q.angleTo(heldQ) < 2e-5) Q.copy(heldQ);                 // arrived: completely still
        P.lerp(heldP, s); if (P.distanceToSquared(heldP) < 1e-9) P.copy(heldP);
      }
      const h = headingNow();
      if (h !== null) { const d = wrap(h - heading); heading = Math.abs(d) < 2e-5 ? h : wrap(heading + d * (1 - Math.exp(-dt / 0.05))); }
      place();
    },
  };
  return api;
}

/* ---------- "zoom to the fingers", for the facade and the element models ----------
   o = { x, y, zoom } (x, y = how far the model is moved away from the middle). from / to = the point between the two
   fingers before and now, in the holder's metres. The point under the fingers stays under the fingers; moving both
   fingers slides the zoomed model. half = { x, y }: half the size at zoom 1. The model's edge can come as far in as it is at
   zoom 1, so every part can be reached and at zoom 1 it is always back in the middle. */
export function zoomAt(o, ratio, from, to, min, max, half) {
  const zoom = Math.min(max, Math.max(min, o.zoom * ratio)), r = zoom / o.zoom;
  if (from && to) { o.x = to.x - (from.x - o.x) * r; o.y = to.y - (from.y - o.y) * r; }
  o.zoom = zoom;
  return keepInside(o, half);
}
export function keepInside(o, half) {
  const mx = half.x * Math.max(0, o.zoom - 1), my = half.y * Math.max(0, o.zoom - 1);
  o.x = Math.min(mx, Math.max(-mx, o.x)); o.y = Math.min(my, Math.max(-my, o.y));
  return o;
}
