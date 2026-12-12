/* =========================================================
   OCTAGONAL CORNER TOWER: street level → top cornice (no dome).
   3 tiers: pointed horseshoe blind arches · round-headed openings ·
   cusped windows with lattice (jali) heads and louvred shutters.
   v2: the spiral staircase inside shows on the middle tier: on the
   faces away from the main wing two short openings step up with the
   stair, and a sloping white band runs diagonally below them.
   References: reference/tower_1/2/3/5.jpg, measured drawing (numbers in
   reference/measurements.txt).
   ========================================================= */
import * as THREE from "three";
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, rect, archOpening, archRingOutline, archCurve,
  cuspedOutline, octPath, sweep, panel, box, slot, grow,
} from "./common.js";

export const VERSION = "v2";

/* ====== EDIT HERE: sizes in metres (heights from the street), colours ====== */
export const PARAMS = {
  acrossFlats: 6.25,          // octagon width, face to face (each face is 2.58 wide)
  wall: 0.35,                 // thickness of the outer wall layer (window reveals)
  plinthTop: 0.9,             // white plinth with base mouldings
  // red brick bands (measured); between them is white plaster
  bands: [
    [0.90, 1.35], [1.78, 2.16], [2.60, 2.97], [3.45, 3.86], [4.31, 4.71],                              // tier 1
    [5.41, 5.83], [6.31, 6.72], [7.09, 7.58], [8.01, 8.45], [8.86, 9.30], [9.72, 10.16], [10.57, 10.99], // tier 2
    [12.36, 12.74], [13.75, 14.14], [14.45, 14.85], [15.25, 15.54],                                    // tier 3
  ],
  tier1: { top: 5.19, arch: { span: 1.0, centreY: 3.45, point: 0.32, curl: 22 }, ring: 0.24, sill: 2.95, recess: 0.12 },
  stringCourse: [5.19, 5.41],
  tier2: { top: 11.07, arch: { span: 0.93, centreY: 7.67, point: 0, curl: 0 }, ring: 0.2, sill: 5.41, balustrade: 0.84 },
  // spiral stair (v2). Faces: 0 = front, 1 = front-left, 2 = left, 3 = back-left (going round to the left)
  stair: {
    openings: { 2: 7.6, 1: 9.25 },          // face → sill height of its short stepped opening
    openingHeight: 1.6, balustrade: 0.6,     // short openings: sill → top of the arch
    // sloping band, measured along the faces unfolded flat from the left edge of face 3 (back-left)
    band: { faces: [3, 2, 1], from: [1.82, 6.0], to: [7.35, 9.55], height: 0.3, out: 0.08 },
  },
  roofCornice: [11.07, 12.03],
  tier3: { top: 15.94, shutterW: 1.6, shutterBottom: 12.06, shutterTop: 13.46, headTop: 15.09, headTopW: 0.45 },
  topCornice: [15.94, 16.92], topCorniceOut: 0.4,
  colors: { ...COLORS },
};
/* ========================================================================== */

export function build(P = PARAMS) {
  const M = new ModelBuilder(makeMaterials(P.colors, P.bands));
  const rF = P.acrossFlats / 2, face = P.acrossFlats * Math.tan(Math.PI / 8);
  const path = octPath(rF);

  /* one octagon face: a wall slab with holes, turned to face k */
  const faceAngle = (k) => -k * Math.PI / 4;              // k = 0 faces the viewer (+z)
  const onFace = (geo, k, out = 0) => { geo.translate(0, 0, rF - out); geo.rotateY(faceAngle(k)); return geo; };
  const faceSlab = (y0, y1, holes, depth) => extrude(shape(rect(-face / 2, y0, face / 2, y1), holes), depth, -depth);

  // ---------- core (inside of the tower) ----------
  M.add("core", "banded", sweep(octPath(rF - P.tier1.recess), [[0, P.plinthTop], [0, P.tier1.top]], { capTop: false }));
  M.add("core", "dark", sweep(octPath(rF - P.wall + 0.01), [[0, P.tier1.top], [0, P.tier3.top]], { capTop: false }));

  // ---------- plinth (white base mouldings) ----------
  M.add("plinth", "plaster", sweep(path, [
    [0.16, 0], [0.16, 0.32], [0.1, 0.38], [0.1, 0.62], [0.04, 0.7], [0.04, 0.82], [0, P.plinthTop],
  ], { capBottom: true, capTop: false }));

  // ---------- TIER 1: pointed horseshoe blind arches ----------
  const t1 = P.tier1, a1 = t1.arch;
  for (let k = 0; k < 8; k++) {
    const hole = archOpening(a1, t1.sill);
    M.add("tier1/wall", "banded", onFace(faceSlab(P.plinthTop, t1.top, [hole], t1.recess), k));
    M.add("tier1/blindArches", "plaster", onFace(extrude(shape(archRingOutline(a1, t1.ring)), 0.05, 0), k));
    // little impost blocks + sill where the arch springs
    const c = archCurve(a1), fx = Math.abs(c[0][0]), fy = c[0][1];
    for (const s of [-1, 1]) M.add("tier1/blindArches", "plaster", onFace(box(0.22, 0.08, 0.06, [s * (fx + 0.11), fy - 0.08, 0.03]), k));
    M.add("tier1/blindArches", "plaster", onFace(box(a1.span + 0.12, 0.08, t1.recess + 0.04, [0, t1.sill - 0.08, -t1.recess / 2 + 0.02]), k));
  }
  M.add("stringCourse", "plaster", sweep(path, [
    [0, P.stringCourse[0]], [0.06, P.stringCourse[0] + 0.04], [0.06, P.stringCourse[0] + 0.12], [0.12, P.stringCourse[1] - 0.04],
    [0.12, P.stringCourse[1]], [0, P.stringCourse[1]],
  ]));

  // ---------- TIER 2: round-headed openings with small balustrades ----------
  const t2 = P.tier2, st = P.stair;
  for (let k = 0; k < 8; k++) {
    // a normal opening, or a short one stepped up with the stair (same width, same details)
    const stepSill = st.openings[k];
    const sill = stepSill ?? t2.sill, balH = stepSill ? st.balustrade : t2.balustrade;
    const a2 = stepSill ? { ...t2.arch, centreY: stepSill + st.openingHeight - t2.arch.span / 2 } : t2.arch;
    const part = stepSill ? "tier2/stairOpenings" : "tier2/openings";
    const hole = archOpening(a2, sill);
    M.add("tier2/wall", "banded", onFace(faceSlab(P.stringCourse[1], t2.top, [hole], P.wall), k));
    M.add(part, "plaster", onFace(extrude(shape(archRingOutline(a2, t2.ring)), 0.06, 0), k));
    // balustrade: a low panel with round-topped slots
    const slots = [0, 1, 2, 3].map((i) => slot(-0.27 + i * 0.18, sill + 0.16, sill + balH - 0.14, 0.09));
    const bw = a2.span;
    M.add(stepSill ? part : "tier2/balustrades", "plaster", onFace(extrude(shape(rect(-bw / 2, sill, bw / 2, sill + balH), slots), 0.08, -0.14), k));
    M.add(stepSill ? part : "tier2/balustrades", "plaster", onFace(box(bw + 0.16, 0.07, 0.24, [0, sill + balH, -0.1]), k));
    if (stepSill) M.add(part, "plaster", onFace(box(bw + 0.2, 0.08, P.wall + 0.06, [0, sill - 0.08, -P.wall / 2 + 0.04]), k));   // sill
  }
  // the sloping white band that follows the stair, face by face
  const b = st.band, slope = (b.to[1] - b.from[1]) / (b.to[0] - b.from[0]);
  b.faces.forEach((k, i) => {
    const u0 = Math.max(b.from[0], i * face), u1 = Math.min(b.to[0], (i + 1) * face);
    if (u1 <= u0) return;
    const yAt = (u) => b.from[1] + (u - b.from[0]) * slope, x = (u) => u - i * face - face / 2;
    const strip = [[x(u0), yAt(u0) - b.height / 2], [x(u1), yAt(u1) - b.height / 2], [x(u1), yAt(u1) + b.height / 2], [x(u0), yAt(u0) + b.height / 2]];
    M.add("tier2/stairBand", "plaster", onFace(extrude(shape(strip), b.out, 0), k));
  });
  const rc = P.roofCornice;
  M.add("roofCornice", "plaster", sweep(path, [
    [0, rc[0]], [0.05, rc[0] + 0.05], [0.05, rc[0] + 0.2], [0.1, rc[0] + 0.24], [0.1, rc[0] + 0.42], [0.16, rc[0] + 0.48],
    [0.16, rc[0] + 0.62], [0.24, rc[0] + 0.7], [0.24, rc[1] - 0.1], [0.28, rc[1] - 0.06], [0.28, rc[1]], [0, rc[1]],
  ]));

  // ---------- TIER 3: cusped jali windows with louvred shutters ----------
  const t3 = P.tier3, sw = t3.shutterW, headH = t3.headTop - t3.shutterTop;
  const head = cuspedOutline(sw, headH, { lobes: 3, top: t3.headTopW }).map(([x, y]) => [x, y + t3.shutterTop]);
  const winOutline = [[-sw / 2, t3.shutterBottom], [sw / 2, t3.shutterBottom], ...head.slice(0)];
  for (let k = 0; k < 8; k++) {
    M.add("tier3/wall", "banded", onFace(faceSlab(rc[1], t3.top, [winOutline], P.wall), k));
    // white frame around the whole window
    const frameOuter = grow(head, [0, t3.shutterTop], (sw + 0.18) / sw, (headH + 0.1) / headH);
    const frame = shape([[-sw / 2 - 0.09, t3.shutterBottom - 0.06], [sw / 2 + 0.09, t3.shutterBottom - 0.06], ...frameOuter], [winOutline]);
    M.add("tier3/windows", "plaster", onFace(extrude(frame, 0.05, 0), k));
    // three louvred shutter leaves + mullions
    const leaf = (sw - 0.12) / 3;
    for (let i = 0; i < 3; i++) M.add("tier3/shutters", "shutter", onFace(panel(leaf - 0.04, t3.shutterTop - t3.shutterBottom - 0.06,
      [-sw / 2 + 0.06 + leaf * (i + 0.5), t3.shutterBottom + 0.03, -0.12], 0.5), k));
    for (let i = 0; i <= 3; i++) M.add("tier3/windows", "plaster", onFace(box(0.05, t3.shutterTop - t3.shutterBottom, 0.08, [-sw / 2 + 0.06 + leaf * i, t3.shutterBottom, -0.1]), k));
    M.add("tier3/windows", "plaster", onFace(box(sw, 0.06, 0.12, [0, t3.shutterTop - 0.03, -0.1]), k));
    // the jali (lattice) head, set back in the opening
    const jali = new THREE.ShapeGeometry(shape(head), 1);
    jali.translate(0, 0, -0.16);
    M.add("tier3/jali", "lattice", onFace(jali, k));
  }

  // ---------- top cornice + roof slab ----------
  const tc = P.topCornice, o = P.topCorniceOut;
  M.add("topCornice", "plaster", sweep(path, [
    [0, tc[0]], [0.06, tc[0] + 0.05], [0.06, tc[0] + 0.16], [0.14, tc[0] + 0.22], [0.14, tc[0] + 0.4], [0.24, tc[0] + 0.48],
    [0.24, tc[0] + 0.6], [o - 0.04, tc[0] + 0.7], [o - 0.04, tc[1] - 0.12], [o, tc[1] - 0.08], [o, tc[1]], [0, tc[1]],
  ]));

  const m = M.build("Octagonal Corner Tower");
  m.userData.height = tc[1];
  return m;
}

