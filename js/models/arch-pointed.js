/* =========================================================
   POINTED ARCH: the first-floor central verandah arcade.
   Two curves meet at a point; like the horseshoe arch, the curve also
   turns INWARD at the springing (above the capitals). Slender columns,
   white arch rings, banded spandrels, balustrade with round-topped slots.
   References: reference/pointed_arches.jpg, measured drawing
   (numbers in reference/measurements.txt).
   Heights are from the first-floor level (0 = verandah floor, 5.41 m above the street).
   ========================================================= */
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, box, archCurve, archRingOutline, wallOutline, column, balustrade,
} from "./common.js";

export const VERSION = "v1";

/* ====== EDIT HERE: sizes in metres, colours ====== */
export const PARAMS = {
  bays: 3,                      // how many arches side by side
  bayWidth: 1.65,               // column centre to column centre
  arch: { span: 1.44, centreY: 2.58, point: 1.0, curl: 17 },     // apex ≈ 3.99 (9.40 above the street)
  ring: 0.18, ringProjection: 0.05,
  column: { radius: 0.08, top: 2.0 },                            // capital top
  impost: 0.08,                 // small block between capital and arch
  endPier: 0.45,                // wall at both ends
  wallTop: 4.75,
  wallThickness: 0.45,
  bands: [[-0.04, 0.42], [0.90, 1.31], [1.68, 2.17], [2.60, 3.04], [3.45, 3.89], [4.31, 4.75]],  // first-floor bands
  balustrade: { height: 0.8, depth: 0.14 },
  colors: { ...COLORS },
};
/* ================================================= */

export function build(P = PARAMS) {
  const M = new ModelBuilder(makeMaterials(P.colors, P.bands));
  const a = P.arch, n = P.bays, bw = P.bayWidth, T = P.wallThickness;
  const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * bw);       // arch centres
  const footY = P.column.top + P.impost;
  const c0 = archCurve(a), footX = Math.abs(c0[0][0]);
  const centreY = a.centreY + (footY - c0[0][1]);                                  // curl foot sits on the impost
  const arch = { ...a, centreY };
  const x1 = xs[n - 1] + bw / 2 + P.endPier;

  // ---------- spandrel wall + end piers, arches cut out, open between the columns ----------
  const open = [[xs[0] - bw / 2, 0], [xs[0] - bw / 2, footY]];
  xs.forEach((cx) => open.push(...archCurve(arch).map(([x, y]) => [x + cx, y])));
  open.push([xs[n - 1] + bw / 2, footY], [xs[n - 1] + bw / 2, 0]);
  M.add("spandrels", "banded", extrude(shape(wallOutline(-x1, x1, 0, P.wallTop, open)), T, -T));

  // ---------- white arch rings ----------
  for (const cx of xs) {
    const ring = archRingOutline(arch, P.ring).map(([x, y]) => [x + cx, y]);
    M.add("archRing", "plaster", extrude(shape(ring), P.ringProjection, 0));
    const soffit = archRingOutline({ ...arch, grow: -0.012 }, 0.02).map(([x, y]) => [x + cx, y]);
    M.add("archRing", "plaster", extrude(shape(soffit), T - 0.01, -T + 0.005));
  }

  // ---------- columns + capitals + impost blocks ----------
  const colXs = [...xs.map((cx) => cx - bw / 2), xs[n - 1] + bw / 2];
  for (const x of colXs) {
    const c = column({ x, z: -T / 2, y0: 0, y1: P.column.top, r: P.column.radius });
    M.add("columns", "plaster", c.shaft);
    M.add("capitals", "plaster", c.capital, box(0.36, P.impost, T * 0.8, [x, P.column.top, -T / 2]));
  }
  // half-columns against the end piers are hidden in the wall; keep the floor slab
  M.add("floor", "plaster", box(2 * x1, 0.12, T + 0.2, [0, -0.12, -T / 2 + 0.1]));

  // ---------- balustrade between the columns ----------
  for (const cx of xs) M.add("balustrade", "plaster",
    balustrade(cx - bw / 2 + 0.14, cx + bw / 2 - 0.14, { h: P.balustrade.height, depth: P.balustrade.depth, z: -T / 2, spacing: 0.2 }));

  // ---------- the verandah behind, in shadow ----------
  M.add("interior", "shade", box(2 * x1 - 0.4, P.wallTop, 0.05, [0, -0.12, -2.4]));
  M.add("interior", "shade", box(2 * x1 - 0.4, 0.05, 2.4, [0, -0.05, -1.2]));

  const m = M.build("Pointed Arch");
  m.userData.height = P.wallTop;
  return m;
}
