/* =========================================================
   INFOGRAPHIC: floating labels with arrows pointing at parts
   of a 3D model. Data comes from `labels` in js/elements.js.
   Phones held upright are narrow, so the label cards are stacked
   ABOVE and BELOW the model (big enough to read), each with a line
   + arrow to its exact `point` on the model. The higher parts get
   the upper labels, so lines don't cross. `offset` only decides
   whether a card leans left or right.
   Everything is a child of the model, so it turns and zooms with it.
   ========================================================= */
import * as THREE from "three";

function wrap(g, text, maxW) {
  const words = text.split(" "), lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? line + " " + w : w;
    if (g.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test;
  }
  if (line) lines.push(line);
  return lines.slice(0, 3);
}

/* rounded label card: coloured bar, bold title, one short sentence */
function labelCanvas(title, text, color) {
  const W = 600, pad = 30, c = document.createElement("canvas"), g = c.getContext("2d");
  const bodyFont = '700 40px "Nunito", system-ui, sans-serif';
  g.font = bodyFont;
  const lines = wrap(g, text, W - pad * 2);
  const H = 104 + lines.length * 50 + 18;
  c.width = W; c.height = H;
  g.fillStyle = "rgba(45,37,64,0.92)";
  g.beginPath(); g.roundRect(4, 4, W - 8, H - 8, 34); g.fill();
  g.lineWidth = 5; g.strokeStyle = "rgba(255,255,255,0.9)"; g.stroke();
  g.fillStyle = color; g.beginPath(); g.roundRect(pad, 22, 80, 12, 6); g.fill();
  g.fillStyle = "#fff"; g.textBaseline = "top";
  g.font = '800 58px "Baloo 2", system-ui, sans-serif'; g.fillText(title, pad, 36);
  g.font = bodyFont; g.fillStyle = "rgba(255,255,255,0.95)";
  lines.forEach((l, i) => g.fillText(l, pad, 104 + i * 50));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, aspect: H / W };
}

/* labels  : data from elements.js
   layout  : { s: model scale, W: view width in metres, top, bottom, cx: model box in model units } */
export function createInfographic(labels, color, layout) {
  const group = new THREE.Group();
  if (!labels || !labels.length) return group;
  const { s, W, top, bottom, cx } = layout;
  const u = (worldMetres) => worldMetres / s;          // world size → model units
  const cardW = u(W * 0.5), gap = u(W * 0.025), shift = u(W * 0.1);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true });
  const accentMat = new THREE.MeshBasicMaterial({ color, depthTest: false, transparent: true });
  const r = u(W * 0.0035);
  const up = new THREE.Vector3(0, 1, 0);

  // higher parts → upper cards; half above the model, half below
  const sorted = labels.map((L) => ({ L, p: new THREE.Vector3(...L.point) })).sort((a, b) => b.p.y - a.p.y);
  const nAbove = Math.ceil(sorted.length / 2);
  const cards = sorted.map(({ L, p }) => ({ L, p, ...labelCanvas(L.title, L.text, color) }));

  let yAbove = top + gap, yBelow = bottom - gap;
  // above: build from the model upwards, so the LAST above-card (lowest point) is nearest the model
  for (let k = nAbove - 1; k >= 0; k--) {
    const c = cards[k], h = cardW * c.aspect;
    c.pos = new THREE.Vector3(0, yAbove + h / 2, 0); yAbove += h + gap; c.edgeY = -h / 2;
  }
  for (let k = nAbove; k < cards.length; k++) {
    const c = cards[k], h = cardW * c.aspect;
    c.pos = new THREE.Vector3(0, yBelow - h / 2, 0); yBelow -= h + gap; c.edgeY = h / 2;
  }

  for (const c of cards) {
    const side = Math.sign(c.L.offset ? c.L.offset[0] : 0);
    c.pos.x = cx + side * shift;
    c.pos.z = c.p.z;
    // line from the card edge to the part
    const end = c.pos.clone().add(new THREE.Vector3(0, c.edgeY, 0));
    const dir = end.clone().sub(c.p), len = Math.max(dir.length(), 1e-3);
    const line = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), lineMat);
    line.position.copy(c.p).addScaledVector(dir, 0.5);
    line.quaternion.setFromUnitVectors(up, dir.clone().normalize());
    // arrow tip touching the part + a dot on it
    const tipLen = u(W * 0.03);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(u(W * 0.011), tipLen, 10), accentMat);
    tip.quaternion.setFromUnitVectors(up, dir.clone().normalize().negate());
    tip.position.copy(c.p).addScaledVector(dir.clone().normalize(), tipLen / 2);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(u(W * 0.009), 10, 8), accentMat);
    dot.position.copy(c.p);
    // the card (always faces the camera, drawn on top)
    const card = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.tex, depthTest: false, transparent: true }));
    card.scale.set(cardW, cardW * c.aspect, 1);
    card.position.copy(c.pos);
    for (const o of [line, tip, dot]) { o.renderOrder = 10; group.add(o); }
    card.renderOrder = 11; group.add(card);
  }
  return group;
}
