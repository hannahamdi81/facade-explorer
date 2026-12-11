/* =========================================================
   ROUNDED ARCH: one side bay of the first-floor verandah.
   A round arch which, like the horseshoe arch, continues a little
   BELOW its centre line and turns inward at the springing.
   Columns with capitals and tall impost blocks, banded brick piers,
   balustrade with round-topped slots.
   References: reference/rounded_arch.jpg, measured drawing
   (numbers in reference/measurements.txt).
   Heights are from the first-floor level (0 = verandah floor, 5.41 m above the street).
   ========================================================= */
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, box, archCurve, archRingOutline, wallOutline, column, balustrade,
} from "./common.js";

export const VERSION = "v1";

/* ====== EDIT HERE: sizes in metres, colours ====== */
export const PARAMS = {
  arch: { span: 2.54, centreY: 2.92, point: 0, curl: 15 },   // inner apex 4.19 (9.6 above the street)
  ring: 0.22, ringProjection: 0.05,
  column: { radius: 0.09, top: 2.34 },                       // capital top
  impostTop: 2.59,                                           // tall white block above each capital
  pierWidth: 0.76,                                           // banded brick pier each side
  wallTop: 4.75,
  wallThickness: 0.5,
  bands: [[-0.04, 0.42], [0.90, 1.31], [1.68, 2.17], [2.60, 3.04], [3.45, 3.89], [4.31, 4.75]],
  balustrade: { height: 0.8, depth: 0.14 },
  colors: { ...COLORS },
};
/* ================================================= */

export function build(P = PARAMS) {
  const M = new ModelBuilder(makeMaterials(P.colors, P.bands));
  const T = P.wallThickness, c0 = archCurve(P.arch);
  const footX = Math.abs(c0[0][0]);
  const arch = { ...P.arch, centreY: P.arch.centreY + (P.impostTop - c0[0][1]) };  // curl foot sits on the impost
  const colX = footX + P.ring / 2, edge = footX + P.ring;     // columns under the ring; piers start at the ring edge
  const x1 = edge + P.pierWidth;

  // ---------- banded piers + spandrel wall with the arch cut out ----------
  const open = [[-edge, 0], [-edge, P.impostTop], ...archCurve(arch), [edge, P.impostTop], [edge, 0]];
  M.add("piers", "banded", extrude(shape(wallOutline(-x1, x1, 0, P.wallTop, open)), T, -T));

  // ---------- white arch ring ----------
  M.add("archRing", "plaster", extrude(shape(archRingOutline(arch, P.ring)), P.ringProjection, 0));
  M.add("archRing", "plaster", extrude(shape(archRingOutline({ ...arch, grow: -0.012 }, 0.02)), T - 0.01, -T + 0.005));

  // ---------- columns, capitals, impost blocks ----------
  for (const s of [-1, 1]) {
    const c = column({ x: s * colX, z: -0.12, y0: 0, y1: P.column.top, r: P.column.radius });
    M.add("columns", "plaster", c.shaft);
    M.add("capitals", "plaster", c.capital);
    M.add("impost", "plaster", box(P.ring + 0.12, P.impostTop - P.column.top, 0.3, [s * colX, P.column.top, -0.12]));
  }
  M.add("floor", "plaster", box(2 * x1, 0.12, T + 0.2, [0, -0.12, -T / 2 + 0.1]));

  // ---------- balustrade ----------
  M.add("balustrade", "plaster", balustrade(-colX + 0.16, colX - 0.16, { h: P.balustrade.height, depth: P.balustrade.depth, z: -0.12, spacing: 0.21 }));

  // ---------- the verandah behind, in shadow ----------
  M.add("interior", "shade", box(2 * x1 - 0.4, P.wallTop, 0.05, [0, -0.12, -2.4]));
  M.add("interior", "shade", box(2 * x1 - 0.4, 0.05, 2.4, [0, -0.05, -1.2]));

  const m = M.build("Rounded Arch");
  m.userData.height = P.wallTop;
  return m;
}
