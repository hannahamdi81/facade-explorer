/* =========================================================
   LABELS 3D: labels that are PART OF THE MODEL, like signs stuck onto it.
   Each label = a flat card (title + one short line, A+ look) beside the model,
   a thin fixed line from the card to a small dot on its part.
   Cards, lines and dots are placed ONCE (left and right of the model, sorted
   by height so lines don't cross, spaced so cards never overlap each other or
   the model in the front view). After that nothing moves relative to the
   model: no re-layout, no side changes, no facing the camera, no fading.
   The back of each card shows the same text, readable (not mirrored).
   Size (E2, half the old size): the AR element view passes `cardWidth` so a card
   is about 1/5 of the screen wide (on a 360-pt phone: title ≈ 13 px, text ≈ 10–11 px,
   at most 2 lines). ?models uses a width-based size. Lines and dots follow the card size.
   ========================================================= */
import * as THREE from "three";
import { C, shadowBox, printText } from "./ui-paint.js";

export const LABEL_FONTS = ['700 92px "Barlow Condensed"', '500 74px Inter'];
/* load the fonts the cards are drawn with (call before createLabels3D) */
export function loadLabelFonts() { return Promise.all(LABEL_FONTS.map((f) => document.fonts.load(f))).catch(() => {}); }

const PX = 512;                 // canvas width of one card (on a 360-pt phone the card is ~72 px: 1 px ≈ 7 canvas px)
const PAD = 22, OFF = 14;       // canvas padding, hard-shadow offset (≈ 2 px on the phone)
const TITLE_PX = 92;            // ≈ 13 px on the phone
const TITLE = `700 ${TITLE_PX}px "Barlow Condensed", "Arial Narrow", sans-serif`, TITLE_H = 86;
const BODY = '500 74px Inter, "Helvetica Neue", Arial, sans-serif', BODY_LH = 82;   // ≈ 10.5 px on the phone
const MAX_LINES = 2;
const CARD_W = 0.34;            // card width (× unit): unit = card width / CARD_W
const GAP = 0.03;               // model ↔ card gap (× unit)
const VGAP = 0.022;
const LINE_R = 0.0034;          // leader line radius (× unit): thin
const DOT_R = 0.0095;           // dot radius (× unit): small
const PREVIEW_CARD = 0.5;       // ?models: card width = 0.5 × the model's turning width

function wrap(g, text, maxW) {
  const words = String(text).split(/\s+/), lines = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

/* measure a label exactly as its card draws it (used by tools/test-content.js):
   title width at full size, the available width, the short line's wrapped lines */
export function measureLabel(title, text) {
  const g = document.createElement("canvas").getContext("2d");
  const textX = PAD + 20, maxW = PX - textX - PAD - OFF;
  g.font = TITLE;
  const titleW = g.measureText(String(title).toUpperCase()).width;
  g.font = BODY;
  const lines = wrap(g, text, maxW);
  return { titleW, maxW, titleFits: titleW <= maxW, lines: lines.length, lineTexts: lines };
}

/* one card texture: cream box with a hard navy shadow, an element-colour bar on the left,
   the title in the element colour with a navy print edge, the short line in navy */
function cardTexture(title, text, color) {
  const meas = document.createElement("canvas").getContext("2d");
  const textX = PAD + 20, maxW = PX - textX - PAD - OFF;
  meas.font = BODY;
  let lines = wrap(meas, text, maxW);
  if (lines.length > MAX_LINES) lines = [...lines.slice(0, MAX_LINES - 1), lines.slice(MAX_LINES - 1).join(" ")];   // the content test keeps texts short
  const H = Math.round(PAD + TITLE_H + 6 + lines.length * BODY_LH + PAD - 4 + OFF);
  const c = document.createElement("canvas"); c.width = PX; c.height = H;
  const g = c.getContext("2d");
  const bw = PX - OFF - 4, bh = H - OFF - 4, x0 = 2, y0 = 2;
  const stroke = shadowBox(g, x0, y0, bw, bh, 18, { line: 7, off: OFF });
  g.save(); g.beginPath(); g.roundRect(x0, y0, bw, bh, 18); g.clip();
  g.fillStyle = color; g.fillRect(x0, y0, 16, bh);             // element-colour bar
  g.restore();
  stroke();
  g.textAlign = "left"; g.textBaseline = "top";
  g.font = TITLE;
  const T = String(title).toUpperCase(), tw = g.measureText(T).width;
  if (tw > maxW) g.font = TITLE.replace(`${TITLE_PX}px`, Math.floor(TITLE_PX * maxW / tw) + "px");   // a long title shrinks to fit
  printText(g, T, textX, PAD, color, 3);
  g.font = BODY; g.fillStyle = C.navy;
  lines.forEach((l, i) => g.fillText(l, textX, PAD + TITLE_H + 6 + i * BODY_LH));
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, aspect: H / PX };
}

/* model = the model object (its own space = label point space), labels = [{ title, text, point }],
   color = element colour, cardWidth = card width in the model's space (optional).
   Returns { group, setVisible, info }. Add `group` to the model's parent
   (same transform as the model) or as a child of the model. */
export function createLabels3D({ model, labels, color, cardWidth }) {
  const group = new THREE.Group();
  group.name = "labels3d";
  group.userData.label = true;
  if (!labels || !labels.length) return { group, setVisible() {}, info: () => [] };

  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const box = new THREE.Box3().setFromObject(model).applyMatrix4(inv);   // in the model's own space
  const size = box.getSize(new THREE.Vector3()), centre = box.getCenter(new THREE.Vector3());
  const turnW = Math.max(size.x, size.z) * 1.08;
  const cw = cardWidth || PREVIEW_CARD * turnW;
  const unit = cw / CARD_W;
  const zFront = box.max.z + 0.02 * unit;

  // cards (texture + world height)
  const items = labels.map((l) => {
    const { tex, aspect } = cardTexture(l.title, l.text, color);
    return { l, tex, h: cw * aspect, p: new THREE.Vector3(...l.point) };
  });
  // sides: by point x, balanced (at most one more on a side)
  const byX = [...items].sort((a, b) => a.p.x - b.p.x);
  let nLeft = byX.filter((it) => it.p.x < centre.x).length;
  nLeft = Math.min(Math.max(nLeft, Math.floor(items.length / 2)), Math.ceil(items.length / 2));
  byX.forEach((it, i) => { it.side = i < nLeft ? -1 : 1; });
  // columns: sorted by point height, pushed apart so cards never overlap, kept near the model's height
  for (const side of [-1, 1]) {
    const col = items.filter((it) => it.side === side).sort((a, b) => b.p.y - a.p.y);
    if (!col.length) continue;
    const gap = VGAP * unit;
    col.forEach((it) => { it.y = it.p.y; });
    for (let i = 1; i < col.length; i++) col[i].y = Math.min(col[i].y, col[i - 1].y - (col[i - 1].h + col[i].h) / 2 - gap);
    const lo = box.min.y + col[col.length - 1].h / 2, hi = box.max.y - col[0].h / 2;
    const shift = Math.max(0, lo - col[col.length - 1].y) - Math.max(0, col[0].y - hi);
    if (shift) col.forEach((it) => { it.y += shift; });
    col.forEach((it) => { it.x = centre.x + side * (turnW / 2 + GAP * unit + cw / 2); });
  }

  const lineMat = new THREE.MeshBasicMaterial({ color: C.navy });
  const dotMat = new THREE.MeshBasicMaterial({ color });
  const ringMat = new THREE.MeshBasicMaterial({ color: C.navy, side: THREE.BackSide });
  const dotGeo = new THREE.SphereGeometry(DOT_R * unit, 14, 10);
  const ringGeo = new THREE.SphereGeometry(DOT_R * unit * 1.35, 14, 10);
  const up = new THREE.Vector3(0, 1, 0);
  const out = [];
  for (const it of items) {
    const mat = new THREE.MeshBasicMaterial({ map: it.tex, alphaTest: 0.5 });
    const plane = new THREE.PlaneGeometry(cw, it.h);
    const card = new THREE.Group(); card.name = "card"; card.position.set(it.x, it.y, zFront);
    const front = new THREE.Mesh(plane, mat);
    const back = new THREE.Mesh(plane, mat); back.rotation.y = Math.PI;   // the back shows the text readable too
    card.add(front, back);
    // leader line: from the card's inner edge to the point, and a dot on the part
    const a = new THREE.Vector3(it.x - it.side * cw / 2, it.y, zFront), b = it.p.clone();
    const len = a.distanceTo(b);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(LINE_R * unit, LINE_R * unit, len, 6), lineMat);
    line.position.copy(a).add(b).multiplyScalar(0.5);
    line.quaternion.setFromUnitVectors(up, b.clone().sub(a).normalize());
    const dot = new THREE.Mesh(dotGeo, dotMat); dot.position.copy(b);
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.copy(b);
    group.add(card, line, dot, ring);
    out.push({ title: it.l.title, side: it.side, card, front, back, line, dot, w: cw, h: it.h });
  }
  group.traverse((o) => { o.userData.label = true; });

  return {
    group, unit,
    setVisible(on) { group.visible = on; },
    /* for tests: each label's card / dot position in the model's space, and the card meshes */
    info() { return out.map((o) => ({ title: o.title, side: o.side, card: o.card.position.toArray(), dot: o.dot.position.toArray(), w: o.w, h: o.h, front: o.front, back: o.back })); },
  };
}
