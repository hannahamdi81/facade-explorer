/* =========================================================
   PILASTER (pair) + ENTRANCE BAY: the two banded, stepped piers on
   each side of the main entrance, each crowned by a small domed
   pavilion (CHHATRI), with the whole entrance bay between them.
   Each pier block: two stepped pier strips with a narrow bay between
   them: a small pointed arched opening on the ground floor, a narrow
   cusped window with slender columns and a small balcony above.
   Entrance bay (v2): main horseshoe entrance arch with fan grille and
   gate · large pointed-horseshoe window with 3 casements, columns,
   balustrade and tracery in its head · semicircular crown arch with a
   scalloped (petal) edge above the cornice.
   Chhatri: base with lattice panel · slender columns · brackets ·
   wide overhanging roof · small dome · finial.
   References: reference/pilaster_1…7.jpg, measured drawing
   (numbers in reference/measurements.txt). Heights from the street.
   ========================================================= */
import * as THREE from "three";
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, box, rect, archCurve, archOpening, archRingOutline,
  wallOutline, sweep, rectPath, lathe, column, balustrade, panel, cushion, cylinder, detail, segsFor,
} from "./common.js";

export const VERSION = "v2";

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
  niche: { span: 0.95, sill: 2.95, centreY: 3.88, point: 0.3, curl: 18, depth: 0.4 },       // GF opening, apex ≈ 4.6
  window: { span: 1.0, sill: 5.41, centreY: 8.55, point: 0.35, curl: 20, depth: 0.3 },       // apex ≈ 9.4
  balcony: { out: 0.3, slab: 0.11, rail: 0.7 },                                            // small balcony on each FF window
  stringCourse: [5.15, 5.41],
  cornice: [11.05, 12.03], corniceOut: 0.33,
  parapet: { top: 13.2, ventRadius: 0.78, ventRing: 0.22 },
  chhatri: {
    size: 3.07, base: [13.3, 13.78], lattice: [1.3, 0.3],
    columnsTop: 14.8, columnSpacing: 2.44, columnRadius: 0.085,
    eaveWidth: 4.75, roofTop: 15.33,
    domeRadius: 1.22, domeSpring: 15.73, domeTop: 16.95, finialTop: 17.56,
  },
  // ---- entrance bay (between the pier blocks) ----
  entrance: {
    floor: 0.4,                                                  // threshold (top of the street plinth)
    arch: { span: 3.5, centreY: 2.5, point: 0.05, curl: 10 },    // main horseshoe arch: inner apex ≈ 4.3
    ring: 0.42,                                                  // outer ring → outer apex ≈ 4.7, ≈ 4.4 wide
    fanHub: 2.92, gateBays: 6,                                   // fan grille centre = top of the gate
  },
  bayWallTop: 11.3, bayCornice: [11.05, 11.3],
  archWindow: {
    arch: { span: 3.53, centreY: 8.1, point: 1.08, curl: 12 },   // pointed horseshoe: inner apex ≈ 10.73
    ring: 0.4,                                                   // outer apex ≈ 11.15, 4.3 wide
    sill: 5.41, transom: [8.0, 8.1],
    casements: { centres: [-0.8, 0, 0.8], width: 0.57, bottom: 6.1 },
    columns: [-1.22, -0.42, 0.42, 1.22], columnRadius: 0.06,
    balcony: { width: 3.9, out: 0.3, slab: [5.27, 5.41] },
  },
  crownArch: {
    centreY: 11.9, base: 11.3,                                   // semicircle centre, legs stand on the bay cornice
    rings: [[1.8, 1.99, 0.14], [1.2, 1.8, 0.08], [0.98, 1.2, 0.12]],   // [inner r, outer r, how far it stands out]
    petals: { count: 17, radius: 2.13, size: 0.15, from: 12, to: 168 },  // the scalloped edge (degrees)
  },
  colors: { ...COLORS },
};
/* ================================================= */

export function build(P = PARAMS) {
  const M = new ModelBuilder(makeMaterials(P.colors, P.bands));
  const T = P.wallThickness, gap = P.pierCentre - P.blockWidth / 2;

  // ---------- the entrance bay between the piers ----------
  buildEntranceBay(M, P, gap, T);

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
  // the small ground-floor opening (dark inside) and the back of the window (dark)
  add("niche", "dark", box(n.span + 0.1, 1.8, 0.05, [cx, n.sill, P.bayFront - n.depth]));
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
  // small balcony: a slab standing out on two brackets, with a low pierced railing
  const bc = P.balcony, bw2 = wfx + 0.18, bz0 = P.bayFront - 0.05, bz1 = P.bayFront + bc.out;
  add("balcony", "plaster", box(bw2 * 2, bc.slab, bz1 - bz0, [cx, w.sill - bc.slab, (bz0 + bz1) / 2]));
  for (const s of [-1, 1]) add("balcony", "plaster", bracket(cx + s * (bw2 - 0.12), w.sill - bc.slab, P.bayFront, 0, 1));
  add("balcony", "plaster", balustrade(cx - bw2 + 0.04, cx + bw2 - 0.04, { y0: w.sill, h: bc.rail, depth: 0.08, z: bz1 - 0.06, spacing: 0.17, slotW: 0.075 }));
  for (const s of [-1, 1]) add("balcony", "plaster", box(0.08, bc.rail, bc.out + 0.05, [cx + s * (bw2 - 0.04), w.sill, (bz0 + bz1) / 2 - 0.02]));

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

/* ========== ENTRANCE BAY ========== */
function buildEntranceBay(M, P, gap, T) {
  const E = P.entrance, A = E.arch, add = (part, mat, ...g) => M.add(`entranceBay/${part}`, mat, ...g);
  const ac = archCurve(A), footX = Math.abs(ac[0][0]), footY = ac[0][1];
  const W = P.archWindow, wa = W.arch, wc = archCurve(wa), wFootX = Math.abs(wc[0][0]);

  // ---------- banded wall with the entrance arch and the big window cut out ----------
  const winHole = archOpening(wa, W.sill);
  add("wall", "banded", extrude(shape(wallOutline(-gap, gap, 0, P.bayWallTop, archOpening(A, 0)), [winHole]), T, -T));
  // plinth on both sides of the entrance + threshold step
  for (const s of [-1, 1]) {
    const x0 = s < 0 ? -gap : footX, x1 = s < 0 ? -footX : gap;
    add("wall", "plaster", sweep(rectPath(x0, -T, x1, 0), [[0.1, 0], [0.1, 0.25], [0.05, 0.32], [0.05, P.plinthTop - 0.05], [0, P.plinthTop]], { capBottom: true }));
  }
  add("wall", "plaster", box(footX * 2, E.floor, T + 0.3, [0, 0, -T / 2 + 0.15]));
  // first-floor string course and the cornice band at the top
  const sc = P.stringCourse;
  add("wall", "plaster", sweep(rectPath(-gap, -T, gap, 0), [[0, sc[0]], [0.05, sc[0] + 0.05], [0.05, sc[0] + 0.12], [0.1, sc[1] - 0.04], [0.1, sc[1]], [0, sc[1]]]));
  const [k0, k1] = P.bayCornice;
  add("wall", "plaster", sweep(rectPath(-gap, -T, gap, 0), [[0, k0], [0.06, k0 + 0.05], [0.06, k0 + 0.12], [0.14, k1 - 0.05], [0.14, k1], [0, k1]]));

  // ---------- MAIN ENTRANCE ARCH: white ring, impost blocks, inner face ----------
  add("mainArch", "plaster", extrude(shape(archRingOutline(A, E.ring)), 0.07, 0));
  add("mainArch", "plaster", extrude(shape(archRingOutline({ ...A, grow: -0.015 }, 0.02)), T - 0.01, -T + 0.005));
  for (const s of [-1, 1]) {
    add("mainArch", "plaster", sweep(rectPath(s * footX - (s < 0 ? 0.5 : 0), -T - 0.02, s * footX + (s > 0 ? 0.5 : 0), 0),
      [[0, footY - 0.18], [0.04, footY - 0.14], [0.1, footY - 0.04], [0.1, footY], [0, footY]]));
  }
  // dark hall behind
  add("mainArch", "shade", box(footX * 2 + 0.6, P.stringCourse[0], 0.05, [0, 0, -2.2]));

  // ---------- FAN GRILLE in the arch head (bars stop at the arch curve) ----------
  const gz = -0.2, hubY = E.fanHub, hub = 0.25;
  const R = A.span / 2 + A.point;
  const toArch = (ang) => {                         // distance from the hub to the arch curve along a ray
    for (let r = hub; r < 3; r += 0.01) {
      const x = Math.abs(Math.cos(ang) * r), y = hubY + Math.sin(ang) * r;
      if (Math.hypot(x + A.point, y - A.centreY) > R - 0.03 && (y > A.centreY || x > R - 0.1)) return r;
    }
    return 1;
  };
  add("fanGrille", "iron", new THREE.CylinderGeometry(hub, hub, 0.04, segsFor(16, 6), 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, hubY, gz));
  const lod = detail() < 1, fanBars = lod ? 8 : 17;            // lod: lighter iron work for the full facade
  for (let i = 0; i < fanBars; i++) {
    const ang = Math.PI * (i + 0.5) / fanBars, len = toArch(ang) - hub;
    add("fanGrille", "iron", new THREE.BoxGeometry(0.03, len, 0.03).translate(0, hub + len / 2, 0).rotateZ(ang - Math.PI / 2).translate(0, hubY, gz));
  }
  for (const rr of [0.55, 0.9]) add("fanGrille", "iron", new THREE.TorusGeometry(rr, 0.018, lod ? 3 : 4, segsFor(32, 8), Math.PI).translate(0, hubY, gz));
  add("fanGrille", "iron", box(footX * 2 - 0.04, 0.06, 0.04, [0, hubY - 0.06, gz]));      // transom bar

  // ---------- GATE: bars with little pointed arches, rails ----------
  const gw = footX * 2 - 0.08, nb = E.gateBays, gTop = hubY - 0.06, aY = gTop - 0.65;
  const nBars = nb * (lod ? 2 : 4);
  for (let i = 0; i <= nBars; i++) add("gate", "iron", cylinder(0.014, 0.014, gTop - E.floor, [-gw / 2 + gw * i / nBars, E.floor, gz], 6));
  for (const yy of [E.floor + 0.12, E.floor + 1.0, aY - 0.35]) add("gate", "iron", box(gw, 0.05, 0.035, [0, yy, gz]));
  add("gate", "iron", box(0.06, gTop - E.floor, 0.05, [0, E.floor, gz]));                   // the two leaves meet here
  for (let i = 0; i < (lod ? 0 : nb); i++) {
    const x = -gw / 2 + gw * (i + 0.5) / nb, aw = gw / nb * 0.62;
    const c = archCurve({ span: aw, centreY: aY, point: 0.08, segs: 8 }).map(([px, py]) => [px + x, py]);
    for (let k = 0; k < c.length - 1; k++) {
      const [ax, ay] = c[k], [bx, by] = c[k + 1], L = Math.hypot(bx - ax, by - ay);
      add("gate", "iron", new THREE.BoxGeometry(0.024, L, 0.024).rotateZ(-Math.atan2(bx - ax, by - ay)).translate((ax + bx) / 2, (ay + by) / 2, gz));
    }
    for (const s of [-1, 1]) add("gate", "iron", box(0.024, aY - 0.35 - E.floor, 0.024, [x + s * aw / 2, E.floor + 0.12, gz]));
  }

  // ---------- BIG ARCH WINDOW (first floor) ----------
  add("archWindow", "plaster", extrude(shape(archRingOutline(wa, W.ring)), 0.08, 0));
  add("archWindow", "plaster", extrude(shape(archRingOutline({ ...wa, grow: -0.015 }, 0.02)), T - 0.01, -T + 0.005));
  for (const s of [-1, 1]) add("archWindow", "plaster", box(0.06, wc[0][1] - W.sill, T - 0.01, [s * (wFootX - 0.03), W.sill, -T / 2]));   // jambs
  add("archWindow", "dark", box(wFootX * 2 + 0.4, 6, 0.05, [0, W.sill, -0.9]));             // dark room behind
  const [t0, t1] = W.transom;
  add("archWindow", "plaster", box(wFootX * 2, t1 - t0, 0.22, [0, t0, -0.2]));               // transom (lintel)
  // 3 casements with louvred shutters, framed
  const cw = W.casements.width, cb = W.casements.bottom;
  for (const x of W.casements.centres) {
    add("archWindow", "glass", box(cw, t0 - cb, 0.03, [x, cb, -0.32]));
    add("archWindow", "shutter", box(cw * 0.42, t0 - cb - 0.12, 0.03, [x - cw * 0.23, cb + 0.06, -0.29]), box(cw * 0.42, t0 - cb - 0.12, 0.03, [x + cw * 0.23, cb + 0.06, -0.29]));
    for (let k = 1; k <= 4; k++) add("archWindow", "plaster", box(cw * 0.9, 0.025, 0.03, [x, cb + (t0 - cb) * k / 5, -0.27]));
    add("archWindow", "plaster", box(cw + 0.08, 0.06, 0.08, [x, cb - 0.06, -0.3]));
  }
  // panels between the casements and beside them (wall inside the window)
  const edges = [-wFootX, -1.08, -0.52, -0.28, 0.28, 0.52, 1.08, wFootX];
  for (let k = 0; k < edges.length; k += 2) add("archWindow", "plaster", box(edges[k + 1] - edges[k], t0 - W.sill, 0.06, [(edges[k] + edges[k + 1]) / 2, W.sill, -0.36]));
  // slender columns in front of the casements
  for (const x of W.columns) {
    const c = column({ x, z: -0.12, y0: W.sill, y1: t0, r: W.columnRadius, plinthH: 0.1, capH: 0.16 });
    add("archWindow", "plaster", c.shaft, c.capital);
  }
  // balustrade + balcony slab along the bottom
  add("archWindow", "plaster", balustrade(-wFootX + 0.06, wFootX - 0.06, { y0: W.sill, h: cb - W.sill - 0.06, depth: 0.08, z: -0.05, spacing: 0.17, slotW: 0.075 }));
  const bl = W.balcony;
  add("archWindow", "plaster", box(bl.width, bl.slab[1] - bl.slab[0], bl.out + 0.1, [0, bl.slab[0], bl.out / 2 - 0.05]));
  add("archWindow", "dark", box(bl.width - 0.1, 0.03, bl.out, [0, bl.slab[0] - 0.03, bl.out / 2 - 0.05]));

  // ---------- TRACERY: a plaster screen in the window head, pierced with panes ----------
  const head = archCurve(wa).filter(([, y]) => y >= t1);
  const outline = [[-wFootX, t1], ...head, [wFootX, t1]];
  const panes = [];
  const m = 0.035;                                   // white rib between the panes
  const rr = (x0, y0, x1, y1, round = 0) => {        // rectangle; round = -1 / 1 → that side is a half-circle
    x0 += m; y0 += m; x1 -= m; y1 -= m;
    const r = (y1 - y0) / 2, cy = (y0 + y1) / 2, pts = [];
    if (round < 0) { for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + Math.PI * i / 8; pts.push([x0 + r + r * Math.cos(a), cy + r * Math.sin(a)]); } pts.push([x1, y0], [x1, y1]); return pts.reverse(); }
    if (round > 0) { pts.push([x0, y0]); for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + Math.PI * i / 8; pts.push([x1 - r + r * Math.cos(a), cy + r * Math.sin(a)]); } pts.push([x0, y1]); return pts; }
    return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  };
  const top = [];                                                                        // round pane at the top
  for (let i = 0; i < 20; i++) { const a = Math.PI * 2 * i / 20; top.push([0.17 * Math.cos(a), 10.07 + 0.17 * Math.sin(a)]); }
  panes.push(top);
  panes.push(rr(-0.68, 9.46, -0.28, 9.9, -1), rr(-0.18, 9.46, 0.18, 9.9), rr(0.28, 9.46, 0.68, 9.9, 1));
  panes.push(rr(-1.05, 8.9, -0.65, 9.38, -1), rr(-0.55, 8.9, -0.3, 9.38), rr(-0.18, 8.9, 0.18, 9.38), rr(0.3, 8.9, 0.55, 9.38), rr(0.65, 8.9, 1.05, 9.38, 1));
  panes.push(rr(-1.26, 8.46, -0.9, 8.84, -1), rr(-0.8, 8.46, -0.62, 8.84), rr(-0.5, 8.46, -0.3, 8.84), rr(-0.18, 8.46, 0.18, 8.84), rr(0.3, 8.46, 0.5, 8.84), rr(0.62, 8.46, 0.8, 8.84), rr(0.9, 8.46, 1.26, 8.84, 1));
  for (let i = 0; i < 6; i++) { const x = -1.3 + i * 0.45; panes.push(rr(x + 0.04, 8.2, x + 0.4, 8.34)); }
  add("tracery", "plaster", extrude(shape(outline, panes), 0.1, -0.2));
  add("tracery", "glass", extrude(shape(outline), 0.02, -0.26));

  // ---------- CROWN ARCH above the cornice, with the scalloped edge ----------
  const C = P.crownArch, cy = C.centreY, add2 = (mat, g) => add("crownArch", mat, g);
  const semi = (r, y0) => {                                  // semicircle with straight legs down to y0
    const pts = [[r, y0]];
    for (let i = 0; i <= 32; i++) { const a = Math.PI * i / 32; pts.push([r * Math.cos(a), cy + r * Math.sin(a)]); }
    pts.push([-r, y0]); return pts;
  };
  const ringShape = (r0, r1) => shape(semi(r1, C.base), [semi(r0, C.base + 0.001).reverse()]);
  const rOut = C.rings[0][1];
  add2("plaster", extrude(shape(semi(rOut, C.base)), 0.35, -0.35));                       // the screen wall
  for (const [r0, r1, out] of C.rings) add2("plaster", extrude(ringShape(r0, r1), out, 0));
  // brick fill inside, with a white band
  const rIn = C.rings[2][0];
  add2("brick", extrude(shape(semi(rIn, C.base)), 0.02, 0.002));
  add2("plaster", box(rIn * 2, 0.26, 0.03, [0, 12.2, 0.01]));
  add2("plaster", box(rIn * 2, 0.2, 0.03, [0, 11.55, 0.01]));
  // petals: small pointed lobes all round the outside
  const pe = C.petals;
  const petal = [];
  const ps = segsFor(12, 4);
  for (let i = 0; i <= ps; i++) { const a = -Math.PI * 0.75 + Math.PI * 1.5 * i / ps; petal.push([Math.cos(a) * pe.size * 0.7, Math.sin(a) * pe.size * 0.7]); }
  petal.push([0, pe.size * 1.35]);                                                       // the point, outwards
  for (let i = 0; i < pe.count; i++) {
    const a = THREE.MathUtils.degToRad(pe.from + (pe.to - pe.from) * i / (pe.count - 1));
    const g = extrude(shape(petal.map(([x, y]) => [x, y])), 0.08, -0.04);
    g.rotateZ(a - Math.PI / 2).translate(Math.cos(a) * pe.radius, cy + Math.sin(a) * pe.radius, -0.1);
    add2("plaster", g);
  }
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
