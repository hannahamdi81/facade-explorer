/* =========================================================
   PILASTER (pair): the two banded, stepped piers on each side of the
   main entrance bay, from the plinth up to the top cornice, each
   crowned by a small domed pavilion (CHHATRI), joined by a plain
   banded wall (the entrance arch itself is in the Arches model).
   Each pier block: two stepped pier strips with a narrow bay between
   them (blind pointed niche below, cusped window above).
   Chhatri: base with lattice panel · slender columns · brackets ·
   wide overhanging roof · small dome · finial.
   References: reference/pilaster_1…7.jpg, measured drawing
   (numbers in reference/measurements.txt). Heights from the street.
   ========================================================= */
import * as THREE from "three";
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, box, rect, archCurve, archOpening, archRingOutline,
  sweep, rectPath, lathe, column, balustrade, panel, cushion,
} from "./common.js";

export const VERSION = "v1";

/* ====== EDIT HERE: sizes in metres, colours ====== */
export const PARAMS = {
  pierCentre: 4.34,             // distance from the entrance centre line to each pier block centre
  blockWidth: 3.28,             // whole pier block (two strips + middle bay)
  stripWidth: 1.0,              // each stepped pier strip
  wallThickness: 0.5,           // the plain wall between the blocks (front face at z = 0)
  bayFront: 0.45,               // how far the block's middle bay stands out from the wall
  stripFront: 0.65,             // how far the pier strips stand out (one step further)
  stripStep: 0.15,              // the extra step on the inner edge of each strip
  blockBack: -2.42,             // the blocks go back into the building (hidden)
  plinthTop: 1.0,
  bands: [
    [0.90, 1.35], [1.78, 2.16], [2.60, 2.97], [3.45, 3.86], [4.31, 4.71],                              // ground floor
    [5.41, 5.83], [6.31, 6.72], [7.09, 7.58], [8.01, 8.45], [8.86, 9.30], [9.72, 10.16], [10.57, 10.99], // first floor
  ],
  niche: { span: 1.1, sill: 3.17, centreY: 3.75, point: 0.3, curl: 18, depth: 0.12 },       // apex ≈ 4.64
  window: { span: 1.0, sill: 5.41, centreY: 8.55, point: 0.35, curl: 20, depth: 0.3 },       // apex ≈ 9.4
  stringCourse: [5.15, 5.41],
  cornice: [11.05, 12.03], corniceOut: 0.33,
  parapet: { top: 13.2, ventRadius: 0.78, ventRing: 0.22 },
  chhatri: {
    size: 3.07, base: [13.3, 13.78], lattice: [1.3, 0.3],
    columnsTop: 14.8, columnSpacing: 2.44, columnRadius: 0.085,
    eaveWidth: 4.75, roofTop: 15.33,
    domeRadius: 1.22, domeSpring: 15.73, domeTop: 16.95, finialTop: 17.56,
  },
  colors: { ...COLORS },
};
/* ================================================= */

export function build(P = PARAMS) {
  const M = new ModelBuilder(makeMaterials(P.colors, P.bands));
  const T = P.wallThickness, gap = P.pierCentre - P.blockWidth / 2;

  // ---------- the plain banded wall between the piers ----------
  M.add("wall", "banded", box(2 * gap + 0.02, P.cornice[0], T, [0, 0, -T / 2]));
  M.add("wall", "plaster", sweep(rectPath(-gap, -T, gap, 0), [[0.1, 0], [0.1, 0.25], [0.05, 0.32], [0.05, P.plinthTop - 0.05], [0, P.plinthTop]], { capBottom: true }));
  M.add("wall", "plaster", sweep(rectPath(-gap, -T, gap, 0), corniceProfile(P.cornice, 0.25)));

  for (const side of [-1, 1]) buildPier(M, P, side, side < 0 ? "pierLeft" : "pierRight");

  const m = M.build("Pilaster");
  m.userData.height = P.chhatri.finialTop;
  return m;
}

function corniceProfile([y0, y1], out) {
  return [[0, y0], [out * 0.2, y0 + 0.05], [out * 0.2, y0 + 0.2], [out * 0.4, y0 + 0.25], [out * 0.4, y0 + 0.42], [out * 0.6, y0 + 0.48],
    [out * 0.6, y0 + 0.62], [out * 0.9, y0 + 0.7], [out * 0.9, y1 - 0.1], [out, y1 - 0.06], [out, y1], [0, y1]];
}

function buildPier(M, P, side, name) {
  const cx = side * P.pierCentre, bw = P.blockWidth, sw = P.stripWidth;
  const xL = cx - bw / 2, xR = cx + bw / 2, bayW = bw - 2 * sw;
  const add = (part, mat, ...g) => M.add(`${name}/${part}`, mat, ...g);
  const top = P.cornice[0];

  // ---------- block body (the middle bay face) with the niche and window cut in ----------
  const n = P.niche, w = P.window;
  const body = extrude(shape(rect(xL + 0.01, P.plinthTop, xR - 0.01, top), [
    archOpening(n, n.sill).map(([x, y]) => [x + cx, y]),
    archOpening(w, w.sill + 0.001).map(([x, y]) => [x + cx, y]),
  ]), P.bayFront - P.blockBack, P.blockBack);
  add("shaft", "banded", body);
  // back of the niche (brick) and of the window (dark)
  add("niche", "banded", box(n.span + 0.1, 1.6, 0.05, [cx, n.sill, P.bayFront - n.depth]));
  add("window", "dark", box(w.span + 0.1, 4.2, 0.05, [cx, w.sill, P.bayFront - w.depth]));
  add("niche", "plaster", extrude(shape(archRingOutline(n, 0.16).map(([x, y]) => [x + cx, y])), 0.04, P.bayFront));
  add("niche", "plaster", box(n.span + 0.3, 0.08, 0.16, [cx, n.sill - 0.08, P.bayFront - 0.04]));
  add("window", "plaster", extrude(shape(archRingOutline(w, 0.16).map(([x, y]) => [x + cx, y])), 0.04, P.bayFront));

  // ---------- the two stepped pier strips ----------
  for (const s of [-1, 1]) {
    const sx = s < 0 ? xL + sw / 2 : xR - sw / 2;
    const inner = s < 0 ? 1 : -1;                         // towards the middle bay
    const mainW = sw - P.stripStep;
    add("shaft", "banded", box(mainW, top - P.plinthTop, P.stripFront - P.bayFront, [sx - inner * P.stripStep / 2, P.plinthTop, (P.stripFront + P.bayFront) / 2]));
    add("shaft", "banded", box(P.stripStep, top - P.plinthTop, P.stripFront - P.bayFront - 0.1,
      [sx + inner * mainW / 2, P.plinthTop, (P.stripFront - 0.1 + P.bayFront) / 2]));
  }

  // ---------- plinth around the whole block ----------
  add("plinth", "plaster", sweep(rectPath(xL, P.blockBack, xR, P.stripFront),
    [[0.1, 0], [0.1, 0.25], [0.05, 0.32], [0.05, P.plinthTop - 0.05], [0, P.plinthTop]], { capBottom: true }));

  // ---------- first-floor window: colonettes + balustrade ----------
  const wc = archCurve(w), wfx = Math.abs(wc[0][0]), wfy = wc[0][1];
  for (const s of [-1, 1]) {
    const c = column({ x: cx + s * (wfx - 0.07), z: P.bayFront - 0.12, y0: w.sill, y1: wfy, r: 0.06, capH: 0.18 });
    add("window", "plaster", c.shaft, c.capital);
  }
  add("window", "plaster", balustrade(cx - wfx + 0.13, cx + wfx - 0.13, { y0: w.sill, h: 0.75, depth: 0.1, z: P.bayFront - 0.12, spacing: 0.19, slotW: 0.08 }));

  // ---------- string course + roof cornice around the block ----------
  const sc = P.stringCourse;
  add("stringCourse", "plaster", sweep(rectPath(xL, P.blockBack, xR, P.stripFront),
    [[0, sc[0]], [0.05, sc[0] + 0.05], [0.05, sc[0] + 0.12], [0.1, sc[1] - 0.04], [0.1, sc[1]], [0, sc[1]]]));
  add("cornice", "plaster", sweep(rectPath(xL, P.blockBack, xR, P.stripFront), corniceProfile(P.cornice, P.corniceOut)));

  // ---------- parapet block with the round-arched vent ----------
  const pa = P.parapet, ch = P.chhatri, zc = P.stripFront - ch.size / 2;
  add("parapet", "plaster", box(bw, pa.top - P.cornice[1], P.stripFront - P.blockBack, [cx, P.cornice[1], (P.stripFront + P.blockBack) / 2]));
  const vent = { span: pa.ventRadius * 2, centreY: P.cornice[1] + 0.02, point: 0, curl: 0 };
  add("parapet", "plaster", extrude(shape(archRingOutline(vent, pa.ventRing).map(([x, y]) => [x + cx, y])), 0.05, P.stripFront));
  const ventHalf = new THREE.CircleGeometry(pa.ventRadius, 24, 0, Math.PI).translate(cx, vent.centreY, P.stripFront + 0.003);
  add("parapet", "dark", ventHalf);
  for (let i = -2; i <= 2; i++) add("parapet", "plaster", box(0.07, pa.ventRadius * 0.75 * Math.cos(i * 0.32), 0.06, [cx + i * 0.26, vent.centreY, P.stripFront + 0.01]));
  add("parapet", "plaster", sweep(rectPath(cx - bw / 2, P.blockBack, cx + bw / 2, P.stripFront),
    [[0, pa.top - 0.04], [0.15, pa.top], [0.15, pa.top + 0.1], [0, pa.top + 0.1]]));

  // ========== CHHATRI (its own named part, for labels and Phase D) ==========
  const C = (part, mat, ...g) => add(`chhatri/${part}`, mat, ...g);
  const hs = ch.size / 2, [b0, b1] = ch.base;
  // base with the lattice panel
  C("base", "plaster", box(ch.size, b1 - b0, ch.size, [cx, b0, zc]));
  C("base", "plaster", sweep(rectPath(cx - hs, zc - hs, cx + hs, zc + hs), [[0, b1 - 0.02], [0.08, b1], [0.08, b1 + 0.08], [0, b1 + 0.08]]));
  const [lw, lh] = ch.lattice, ly = b0 + (b1 - b0 - lh) / 2;
  C("lattice", "dark", box(lw, lh, 0.02, [cx, ly, zc + hs - 0.05]));
  C("lattice", "dotLattice", panel(lw, lh, [cx, ly, zc + hs + 0.004], 0.1));
  // slender columns at the four corners
  const cs = ch.columnSpacing / 2, cTop = ch.columnsTop;
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const c = column({ x: cx + dx * cs, z: zc + dz * cs, y0: b1 + 0.08, y1: cTop, r: ch.columnRadius, plinthH: 0.12, capH: 0.16 });
    C("columns", "plaster", c.shaft, c.capital);
    // two cusped brackets under the eave, pointing outwards
    C("brackets", "plaster", bracket(cx + dx * cs, cTop, zc + dz * cs, dx, 0), bracket(cx + dx * cs, cTop, zc + dz * cs, 0, dz));
  }
  // wide overhanging roof (chhajja), sloping up to the dome
  const ro = (ch.eaveWidth / 2) - 1.3;
  C("roof", "plaster", sweep(rectPath(cx - 1.3, zc - 1.3, cx + 1.3, zc + 1.3),
    [[-0.15, cTop], [ro, cTop - 0.06], [ro, cTop + 0.06], [0.05, ch.roofTop - 0.03], [0, ch.roofTop]], { capBottom: true }));
  // small dome on a short drum
  const dr = ch.domeRadius, prof = [[dr * 0.94, ch.roofTop - 0.02], [dr * 0.94, ch.domeSpring - 0.2], ...cushion(dr + 0.05, ch.domeSpring - 0.2, ch.domeSpring - 0.08, dr * 0.94, 4), [dr, ch.domeSpring]];
  for (let i = 1; i <= 14; i++) { const a = (Math.PI / 2) * (i / 14); prof.push([dr * Math.cos(a), ch.domeSpring + (ch.domeTop - ch.domeSpring) * Math.sin(a)]); }
  C("dome", "dome", lathe(prof, 40, [cx, 0, zc]));
  // finial: collar, knob and spike
  const ft = ch.finialTop, fb = ch.domeTop;
  C("finial", "dome", lathe([[0.12, fb - 0.04], [0.12, fb + 0.06], [0.05, fb + 0.1], ...cushion(0.1, fb + 0.12, fb + 0.32, 0.04, 6), [0.04, fb + 0.36], [0, ft]], 14, [cx, 0, zc]));
}

/* cusped bracket: a flat scalloped support under the eave. (dx, dz) = direction it points */
function bracket(x, yTop, z, dx, dz) {
  const L = 0.62, H = 0.5;
  const pts = [[0, 0], [L, 0], [L, -0.06]];
  for (let i = 1; i <= 10; i++) {                         // concave underside with a small cusp
    const a = (Math.PI / 2) * (i / 10);
    pts.push([L - (L - 0.1) * Math.sin(a) + (i === 5 ? 0.05 : 0), -0.06 - (H - 0.06) * (1 - Math.cos(a))]);
  }
  pts.push([0, -H]);
  const g = extrude(shape(pts), 0.06, -0.03);
  if (dz) g.rotateY(dz > 0 ? -Math.PI / 2 : Math.PI / 2);
  else if (dx < 0) g.rotateY(Math.PI);
  return g.translate(x, yTop, z);
}
