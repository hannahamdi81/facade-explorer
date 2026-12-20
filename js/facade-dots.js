/* =========================================================
   FACADE DOTS: the 5 numbered dots on the 3D facade (A+ Sunburst).
   Used by the Explore scene and by the ?models "Full facade" tab.
   Each dot sits on a 3D anchor point of its element (elements.js → anchor,
   in facade metres), so it follows the model when it turns.
   - drawn on top of the building (never hidden behind a wall)
   - never smaller on screen than MIN_DOT_ANGLE, so it stays readable and
     easy to tap when the facade is small or far away
   - fades out when you look at the facade from behind
   ========================================================= */
import * as THREE from "three";
import { C, inkOn, nameTag } from "./ui-paint.js";

export const MIN_DOT_ANGLE = 2.4;     // degrees: smallest size of a dot on screen (≈ 34 px on a phone)

const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutBack = (x) => { const c = 1.9; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* numbered dot (A+ Sunburst): colour disc with a navy line, a cream ring and a hard navy offset shadow
   (navy disc + cream tick when explored) */
export function dotTexture(num, color, done) {
  return canvasTexture(128, 128, (g) => {
    const cx = 61, cy = 61;
    g.beginPath(); g.arc(cx + 6, cy + 6, 55, 0, Math.PI * 2); g.fillStyle = C.navy; g.fill();      // hard shadow
    g.beginPath(); g.arc(cx, cy, 55, 0, Math.PI * 2); g.fillStyle = C.cream; g.fill();
    g.lineWidth = 3; g.strokeStyle = C.navy; g.stroke();
    g.beginPath(); g.arc(cx, cy, 44, 0, Math.PI * 2);
    g.fillStyle = done ? C.navy : color; g.fill();
    g.lineWidth = 4; g.strokeStyle = C.navy; g.stroke();
    if (done) {                                            // tick drawn as lines (no emoji)
      g.beginPath(); g.moveTo(cx - 21, cy + 2); g.lineTo(cx - 6, cy + 17); g.lineTo(cx + 23, cy - 16);
      g.lineWidth = 10; g.lineCap = "square"; g.strokeStyle = C.cream; g.stroke();
    } else {
      g.fillStyle = inkOn(color);                          // E2: cream numbers on the dark element colours
      g.font = '700 52px "Space Mono", ui-monospace, monospace'; g.textAlign = "center"; g.textBaseline = "middle";
      g.fillText(String(num), cx, cy + 4);
    }
  });
}

function ringTexture(color) {
  return canvasTexture(128, 128, (g) => {
    g.beginPath(); g.arc(64, 64, 54, 0, Math.PI * 2);
    g.lineWidth = 6; g.strokeStyle = color; g.stroke();
  });
}

/* floating name label (A+ Sunburst): cream tag with a navy shadow, half-sun, coloured title, sparkle */
function labelTexture(text, color) {
  return canvasTexture(640, 140, (g, w, h) => nameTag(g, w, h, text, color, '700 60px "Barlow Condensed", "Arial Narrow", sans-serif'));
}

function sprite(map, size) {
  // depthTest off: the dots are always drawn on top of the building
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false }));
  s.scale.set(size, size, 1);
  return s;
}

/* parent  : the group the dots live in (it carries the facade's placement)
   toLocal : facade metres [x, y, z] → a Vector3 in `parent` space
   size    : dot size in `parent` units (at its normal distance)  */
export async function createFacadeDots({ parent, toLocal, explored, size }) {
  await Promise.all(['700 60px "Barlow Condensed"', '700 54px "Space Mono"'].map((f) => document.fonts.load(f))).catch(() => {});
  const tmp = new THREE.Vector3(), camPos = new THREE.Vector3(), fwd = new THREE.Vector3();
  const minTan = Math.tan(THREE.MathUtils.degToRad(MIN_DOT_ANGLE));
  const dots = ELEMENTS.map((el, i) => {
    const d = new THREE.Group();
    d.position.copy(toLocal(el.anchor));
    const ring = sprite(ringTexture(el.color), size), dot = sprite(dotTexture(i + 1, el.color, explored.has(el.id)), size);
    ring.renderOrder = 20; dot.renderOrder = 21;
    d.add(ring, dot);
    parent.add(d);
    return { el, num: i + 1, group: d, dot, ring, label: null, labelBorn: 0, scale: size, facing: 1 };
  });

  const api = {
    dots,
    /* every frame. fade = the facade's fade (0…1); camera = this frame's camera (for the minimum size) */
    update(time, camera, fade = 1) {
      if (camera) camPos.setFromMatrixPosition(camera.matrixWorld);
      for (const d of dots) {
        let s = size, facing = 1;
        if (camera) {
          d.group.getWorldPosition(tmp);
          const dist = tmp.distanceTo(camPos);
          const ws = new THREE.Vector3(); d.group.getWorldScale(ws);
          s = Math.max(size, (dist * minTan) / Math.max(1e-6, ws.x));     // never smaller than MIN_DOT_ANGLE on screen
          // looking from behind the facade → fade the dot out
          fwd.set(0, 0, 1).transformDirection(parent.matrixWorld);
          const toCam = camPos.clone().sub(tmp).normalize();
          facing = clamp01((fwd.dot(toCam) + 0.15) / 0.3);
        }
        d.scale = s; d.facing = facing;
        const p = ((time + d.num * 0.3) % 1.6) / 1.6;                 // pulsing ring
        d.dot.scale.set(s, s, 1);
        d.ring.scale.setScalar(s * (1 + p * 1.1));
        d.dot.material.opacity = fade * facing;
        d.ring.material.opacity = fade * facing * (explored.has(d.el.id) ? 0 : 0.9 * (1 - p));
        d.group.visible = fade * facing > 0.01;
        if (d.label) {
          const lk = easeOutBack(clamp01((time - d.labelBorn) / 0.45));
          d.label.scale.set(s * 5.5 * lk + 0.001, s * 1.2 * lk + 0.001, 1);
          d.label.material.opacity = fade * facing;
        }
      }
    },
    /* which dot did the visitor tap? Counts a tap within the big invisible tap area (tapSize)
       or within a few degrees of the dot (so far-away dots are still easy). Dots seen from behind don't count. */
    pick(origin, direction, tapSize, minTapAngle) {
      let best = null, bestScore = Infinity;
      for (const d of dots) {
        if (d.facing < 0.5 || !d.group.visible) continue;
        d.group.getWorldPosition(tmp);
        const toDot = tmp.clone().sub(origin), dist = toDot.length(), angle = toDot.angleTo(direction);
        const ws = new THREE.Vector3(); d.group.getWorldScale(ws);
        const tap = Math.max(tapSize, d.scale * ws.x * 2.2);
        const allowed = Math.max(Math.atan((tap / 2) / dist), THREE.MathUtils.degToRad(minTapAngle));
        if (angle <= allowed && angle / allowed < bestScore) { best = d; bestScore = angle / allowed; }
      }
      return best ? best.el : null;
    },
    screenPositions(camera, w, h) {
      return dots.map((d) => {
        d.group.getWorldPosition(tmp); tmp.project(camera);
        return { id: d.el.id, x: (tmp.x + 1) / 2 * w, y: (1 - tmp.y) / 2 * h, visible: d.group.visible };
      });
    },
    refresh() {
      for (const d of dots) {
        d.dot.material.map.dispose();
        d.dot.material.map = dotTexture(d.num, d.el.color, explored.has(d.el.id));
      }
    },
    showLabel(el, time) {
      api.hideLabel();
      const d = dots.find((x) => x.el === el); if (!d) return;
      d.label = new THREE.Sprite(new THREE.SpriteMaterial({ map: labelTexture(el.name, el.color), transparent: true, depthWrite: false, depthTest: false }));
      d.label.center.set(0.5, -0.45); d.label.renderOrder = 22; d.labelBorn = time;
      d.group.add(d.label);
    },
    hideLabel() {
      for (const d of dots) if (d.label) { d.group.remove(d.label); d.label.material.map.dispose(); d.label = null; }
    },
    setVisible(on) { for (const d of dots) d.group.visible = on; },
  };
  return api;
}
