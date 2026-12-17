/* =========================================================
   HORSESHOE ARCH: one bay of the ground-floor arcade (the main
   entrance uses the same arch, bigger). The curve continues past a
   half-circle, so the opening is narrower at its base; the top has a
   very slight point. Iron fan-light grille + gate.
   References: reference/horseshoe_arch.jpg, pilaster_6.jpg,
   measured drawing (numbers in reference/measurements.txt).
   Heights are from the street.
   ========================================================= */
import * as THREE from "three";
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, box, rect, archCurve, archOpening, archRingOutline,
  wallOutline, sweep, rectPath, cylinder, detail, segsFor,
} from "./common.js";

export const VERSION = "v3";

/* ====== EDIT HERE: sizes in metres, colours ====== */
export const PARAMS = {
  floor: 0.4,                   // ground floor level (top of the street plinth)
  arch: { span: 2.56, centreY: 3.12, point: 0.05, curl: 17.6 },  // widest opening 2.56, centre 3.12 (fan hub)
  ring: 0.27,                   // white arch ring width
  ringProjection: 0.05,         // how far the ring stands out of the wall
  pierWidth: 1.25,              // banded piers each side
  wallTop: 5.19,                // up to the first-floor string course
  stringCourse: [5.19, 5.41],
  wallThickness: 0.5,
  bands: [[0.90, 1.35], [1.78, 2.16], [2.60, 2.97], [3.45, 3.86], [4.31, 4.71]],
  impost: { height: 0.16, projection: 0.08 },
  grille: { radialBars: 15, gateBarSpacing: 0.12 },
  colors: { ...COLORS },
};
/* ================================================= */

export function build(P = PARAMS) {
  const M = new ModelBuilder(makeMaterials(P.colors, P.bands));
  const a = P.arch, curve = archCurve(a);
  const footX = Math.abs(curve[0][0]), footY = curve[0][1];        // where the horseshoe curve ends (jamb)
  const x1 = footX + P.pierWidth, T = P.wallThickness;

  // ---------- banded piers + spandrel wall, with the opening cut out ----------
  const opening = archOpening(a, 0);
  M.add("piers", "banded", extrude(shape(wallOutline(-x1, x1, 0, P.wallTop, opening)), T, -T));

  // ---------- plinth (white base) on the piers ----------
  for (const s of [-1, 1]) {
    const cx = s * (footX + P.pierWidth / 2);
    M.add("plinth", "plaster", sweep(rectPath(cx - P.pierWidth / 2, -T, cx + P.pierWidth / 2, 0),
      [[0.08, 0], [0.08, 0.22], [0.05, 0.28], [0.05, P.floor + 0.3], [0.02, P.floor + 0.36], [0, P.floor + 0.4]], { capBottom: true }));
  }
  M.add("plinth", "plaster", box(2 * footX, P.floor, T, [0, 0, -T / 2]));   // threshold step

  // ---------- impost blocks where the arch springs ----------
  const im = P.impost;
  for (const s of [-1, 1]) {
    M.add("impost", "plaster", sweep(rectPath(s * footX - (s < 0 ? 0.45 : 0), -T - 0.02, s * footX + (s > 0 ? 0.45 : 0), 0),
      [[0, footY - im.height], [im.projection * 0.4, footY - im.height + 0.04], [im.projection, footY - 0.04], [im.projection, footY], [0, footY]]));
  }

  // ---------- the white arch ring (voussoirs): one SOLID block through the whole wall (v3) ----------
  // its inside face (intrados) sits 1.5 cm inside the opening, so it shows white; the rest is hidden in the wall
  M.add("archRing", "plaster", extrude(shape(archRingOutline({ ...a, grow: -0.015 }, P.ring + 0.015)), T - 0.005 + P.ringProjection, -T + 0.005));

  // ---------- string course on top ----------
  const sc = P.stringCourse;
  M.add("stringCourse", "plaster", sweep(rectPath(-x1, -T, x1, 0), [[0, sc[0]], [0.06, sc[0] + 0.05], [0.06, sc[0] + 0.12], [0.12, sc[1] - 0.04], [0.12, sc[1]], [0, sc[1]]]));
  M.add("stringCourse", "banded", box(2 * x1, 0.01, T, [0, P.wallTop - 0.01, -T / 2]));

  // ---------- iron fan-light grille in the arch head ----------
  const gz = -0.18, hub = 0.16, g = P.grille, lod = detail() < 1;   // lod: lighter grille for the full facade
  const radialBars = lod ? 7 : g.radialBars;
  const R = a.span / 2 + a.point;                                  // inner radius of the curve
  M.add("grille", "iron", new THREE.CylinderGeometry(hub, hub, 0.04, segsFor(16, 6), 1, false, -Math.PI / 2, Math.PI)
    .rotateX(-Math.PI / 2).translate(0, a.centreY, gz));
  for (let i = 0; i < radialBars; i++) {
    const ang = Math.PI * (i + 0.5) / radialBars, len = R * 0.98 - hub;
    const bar = new THREE.BoxGeometry(0.03, len, 0.03).translate(0, hub + len / 2, 0).rotateZ(ang - Math.PI / 2);
    M.add("grille", "iron", bar.translate(0, a.centreY, gz));
  }
  for (const rr of [R * 0.55, R * 0.97]) M.add("grille", "iron", new THREE.TorusGeometry(rr, 0.018, lod ? 3 : 4, segsFor(32, 8), Math.PI).translate(0, a.centreY, gz));
  // gate below: vertical bars with small pointed-arch tops, and rails
  const gw = footX * 2 - 0.06, n = Math.round(gw / (g.gateBarSpacing * (lod ? 2 : 1)));
  for (let i = 0; i <= n; i++) {
    const x = -gw / 2 + (gw * i) / n;
    M.add("grille", "iron", cylinder(0.013, 0.013, a.centreY - P.floor, [x, P.floor, gz], 6));
  }
  for (const yy of [P.floor + 0.1, P.floor + 1.0, a.centreY - 0.02]) M.add("grille", "iron", box(gw, 0.04, 0.03, [0, yy, gz]));
  for (let i = 0; i < (lod ? 0 : 6); i++) {                        // the little arch shapes in the gate (not in the light version)
    const x = -gw / 2 + gw * (i + 0.5) / 6;
    const ac = archCurve({ span: gw / 6 * 0.7, centreY: P.floor + 1.65, point: 0.06, segs: 8 }).map(([px, py]) => [px + x, py]);
    for (let k = 0; k < ac.length - 1; k++) {
      const [ax, ay] = ac[k], [bx, by] = ac[k + 1], L = Math.hypot(bx - ax, by - ay);
      M.add("grille", "iron", new THREE.BoxGeometry(0.022, L, 0.022).rotateZ(-Math.atan2(bx - ax, by - ay)).translate((ax + bx) / 2, (ay + by) / 2, gz));
    }
    M.add("grille", "iron", box(0.022, 1.65 - 0.1, 0.022, [x - gw / 6 * 0.35, P.floor + 0.1, gz]), box(0.022, 1.65 - 0.1, 0.022, [x + gw / 6 * 0.35, P.floor + 0.1, gz]));
  }


  const m = M.build("Horseshoe Arch");
  m.userData.height = sc[1];
  m.userData.archCentres = [[0, a.centreY]];      // for Animate: the voussoirs are cut round this point
  return m;
}
