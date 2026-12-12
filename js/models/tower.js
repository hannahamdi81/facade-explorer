/* =========================================================
   OCTAGONAL CORNER TOWER: street level → top cornice (no dome).
   v3: openings face by face, as on the real RIGHT-hand tower (from the measured drawings
   + photos tower_8…11). Only 5 faces are free; the other 3 are joined to the building.

   FACE NAMES (seen from above, street to the north). In the model: +z = N (street),
   +x = E (outer side), −x = W (front wing).
     N  front face (street)              → ground: blind arch · middle: big round arch · top: jali
     NW front diagonal (to the front wing) → blind arch · round arch · jali
     NE outer corner diagonal (sign face)  → blind arch · round arch · jali
     E  right side face                    → blind arch · spiral-stair opening (highest) · jali
     SE back-right diagonal                → blind arch · spiral-stair opening (medium) · jali
     S  joined to the side wing            → plain wall · plain wall · jali
     SW inner corner (inside the building) → plain wall · plain wall · jali
     W  joined to the front wing           → white plaster: ground verandah gate +
                                             first-floor verandah door · jali (brick bands)
   The sloping white band runs level across the top of NE, turns at the NE/E corner and
   slopes down across E and SE; each stair opening sits just above it.
   MIRROR: build(PARAMS, { mirror: true }) gives the LEFT tower (stair on its west side).
   Numbers: reference/measurements.txt.
   ========================================================= */
import * as THREE from "three";
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, rect, archOpening, archRingOutline, archCurve,
  cuspedOutline, octPath, sweep, panel, box, slot, grow, mirrorX,
} from "./common.js";

export const VERSION = "v3";

/* face name → face index k (k = 0 faces +z; going round towards −x) */
export const FACES = { N: 0, NW: 1, W: 2, SW: 3, S: 4, SE: 5, E: 6, NE: 7 };
const NAMES = Object.keys(FACES);

/* ====== EDIT HERE: sizes in metres (heights from the street), colours ====== */
export const PARAMS = {
  acrossFlats: 6.25,          // octagon width, face to face (each face is 2.59 wide)
  wall: 0.35,                 // thickness of the outer wall layer (window reveals)
  plinthTop: 0.9,             // white plinth with base mouldings
  groundFloor: 0.40,          // ground floor level (the verandah floor)
  // red brick bands (measured); between them is white plaster
  bands: [
    [0.90, 1.35], [1.78, 2.16], [2.60, 2.97], [3.45, 3.86], [4.31, 4.71],                              // tier 1
    [5.41, 5.83], [6.31, 6.72], [7.09, 7.58], [8.01, 8.45], [8.86, 9.30], [9.72, 10.16], [10.57, 10.99], // tier 2
    [12.36, 12.74], [13.75, 14.14], [14.45, 14.85], [15.25, 15.54],                                    // tier 3
  ],
  // which faces have what
  blindArchFaces: ["NW", "N", "NE", "E", "SE"],
  verandahFace: "W",
  tier1: { top: 5.19, arch: { span: 1.0, centreY: 3.45, point: 0.32, curl: 22 }, ring: 0.24, sill: 2.95, recess: 0.12 },
  stringCourse: [5.19, 5.41],
  tier2: {
    top: 11.07, sill: 5.41, balustrade: 0.84, ring: 0.2, springing: 7.67,
    // the 3 round arches at the same level (deep recesses), N is the largest
    levelArches: { N: { span: 1.05 }, NW: { span: 0.85 }, NE: { span: 0.85 } },
    // small round-arched window with a diamond lattice at the back of each recess
    backWindow: { span: 0.42, sill: 6.3, top: 7.0 },
  },
  // spiral stair: openings step up with the stair, just above the sloping band
  stair: {
    openings: { E: { span: 0.93, height: 1.72 }, SE: { span: 0.82, height: 1.5 } },
    balustrade: 0.6,
    // band: level across NE at `level`, then down across E and SE to `end` at the SE/S corner
    band: { level: 9.4, end: 5.6, height: 0.3, out: 0.08 },
  },
  // verandah doors on face W (plain white plaster wall)
  gate: { arch: { span: 1.1, centreY: 2.7, point: 0.28, curl: 18 }, ring: 0.18 },                 // ground floor
  door: { recessSpan: 1.25, recessTop: 8.41, recessDepth: 0.12, w: 0.85, h: 2.05,                  // first floor
    fanlight: { r: 0.3, centreY: 7.9, stemBottom: 7.54 } },
  roofCornice: [11.07, 12.03],
  tier3: { top: 15.94, shutterW: 1.6, shutterBottom: 12.06, shutterTop: 13.46, headTop: 15.09, headTopW: 0.45 },
  topCornice: [15.94, 16.92], topCorniceOut: 0.4,
  colors: { ...COLORS },
};
/* ========================================================================== */

export function build(P = PARAMS, { mirror = false } = {}) {
  const M = new ModelBuilder(makeMaterials(P.colors, P.bands));
  const rF = P.acrossFlats / 2, face = P.acrossFlats * Math.tan(Math.PI / 8);
  const path = octPath(rF);

  /* one octagon face: a wall slab with holes, turned to face k. Local +x on a face points
     to the next face going N → NE → E → SE (i.e. towards decreasing k). */
  const faceAngle = (k) => -k * Math.PI / 4;
  const onFace = (geo, k, out = 0) => { geo.translate(0, 0, rF - out); geo.rotateY(faceAngle(k)); return geo; };
  const faceSlab = (y0, y1, holes, depth) => extrude(shape(rect(-face / 2, y0, face / 2, y1), holes), depth, -depth);
  const W = FACES[P.verandahFace];
  // which edge of the octagon path lies on face W (for leaving the plinth out there)
  const edgeOfFace = (k) => {
    const a = faceAngle(k), nx = Math.sin(a), nz = Math.cos(a);
    let best = 0, bd = -2;
    path.forEach((p, i) => { const q = path[(i + 1) % 8], mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, d = (mx * nx + mz * nz) / Math.hypot(mx, mz); if (d > bd) { bd = d; best = i; } });
    return best;
  };
  // thin iron bar between two points on a face (front view coordinates)
  const bar = (x0, y0, x1, y1, t, z) => {
    const L = Math.hypot(x1 - x0, y1 - y0), g = new THREE.BoxGeometry(L, t, t);
    g.rotateZ(Math.atan2(y1 - y0, x1 - x0)); g.translate((x0 + x1) / 2, (y0 + y1) / 2, z); return g;
  };
  // height of an arch curve at x (for bars that stop at the arch)
  const curveY = (curve, x) => {
    for (let i = 0; i < curve.length - 1; i++) {
      const [ax, ay] = curve[i], [bx, by] = curve[i + 1];
      if ((x - ax) * (x - bx) <= 0 && ay >= curve[0][1] - 1e-6 && by >= curve[0][1] - 1e-6) return ay + (by - ay) * ((x - ax) / ((bx - ax) || 1));
    }
    return curve[0][1];
  };
  // lattice plane: ShapeGeometry UVs are in metres, scaled so the diamonds stay small
  const lattice = (outline, cell, z) => {
    const g = new THREE.ShapeGeometry(shape(outline), 1);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / cell, uv.getY(i) / cell);
    g.translate(0, 0, z); return g;
  };

  // ---------- core (inside of the tower) ----------
  M.add("core", "banded", sweep(octPath(rF - P.tier1.recess), [[0, P.plinthTop], [0, P.tier1.top]], { capTop: false }));
  M.add("core", "dark", sweep(octPath(rF - P.wall + 0.01), [[0, P.tier1.top], [0, P.tier3.top]], { capTop: false }));

  // ---------- plinth (white base mouldings; not on W, which is inside the verandah) ----------
  M.add("plinth", "plaster", sweep(path, [
    [0.16, 0], [0.16, 0.32], [0.1, 0.38], [0.1, 0.62], [0.04, 0.7], [0.04, 0.82], [0, P.plinthTop],
  ], { capBottom: true, capTop: false, skip: [edgeOfFace(W)] }));

  // ---------- TIER 1: pointed horseshoe blind arches on the 5 free faces ----------
  const t1 = P.tier1, a1 = t1.arch, blind = P.blindArchFaces.map((n) => FACES[n]);
  for (let k = 0; k < 8; k++) {
    if (k === W) continue;                                  // verandah face: see the gate below
    if (!blind.includes(k)) { M.add("tier1/wall", "banded", onFace(faceSlab(P.plinthTop, t1.top, [], t1.recess), k)); continue; }
    M.add("tier1/wall", "banded", onFace(faceSlab(P.plinthTop, t1.top, [archOpening(a1, t1.sill)], t1.recess), k));
    M.add("tier1/blindArches", "plaster", onFace(extrude(shape(archRingOutline(a1, t1.ring)), 0.05, 0), k));
    // little impost blocks + sill where the arch springs
    const c = archCurve(a1), fx = Math.abs(c[0][0]), fy = c[0][1];
    for (const s of [-1, 1]) M.add("tier1/blindArches", "plaster", onFace(box(0.22, 0.08, 0.06, [s * (fx + 0.11), fy - 0.08, 0.03]), k));
    M.add("tier1/blindArches", "plaster", onFace(box(a1.span + 0.12, 0.08, t1.recess + 0.04, [0, t1.sill - 0.08, -t1.recess / 2 + 0.02]), k));
  }

  // ---------- W, ground floor: verandah gate (pointed horseshoe arch, iron star grille) ----------
  {
    const G = P.gate, a = G.arch, gf = P.groundFloor, curve = archCurve(a), footX = Math.abs(curve[0][0]), gateTop = curve[0][1];
    M.add("tier1/wall", "plaster", onFace(faceSlab(0, t1.top, [archOpening(a, gf)], t1.recess), W));
    M.add("doors/groundGate", "plaster", onFace(extrude(shape(archRingOutline(a, G.ring)), 0.05, 0), W));
    for (const s of [-1, 1]) M.add("doors/groundGate", "plaster", onFace(box(G.ring, gateTop - gf, 0.05, [s * (footX + G.ring / 2), gf, 0.025]), W));
    M.add("doors/groundGate", "plaster", onFace(box(a.span + 0.5, 0.06, t1.recess + 0.3, [0, gf - 0.06, 0]), W));       // threshold
    M.add("doors/groundGate", "shade", onFace(extrude(shape(archOpening(a, gf)), 0.01, -t1.recess + 0.005), W));       // light behind the gate (the grille shows dark on it)
    // gate: frame, 2 star panels with a plain band between, vertical bars in the arch head
    const z = -0.05, t = 0.03, gw = footX * 2 - 0.04, x0 = -gw / 2, x1 = gw / 2, h = gateTop - gf;
    const parts = [];
    for (const y of [gf + 0.03, gf + h * 0.47, gf + h * 0.55, gateTop]) parts.push(bar(x0, y, x1, y, t, z));
    for (const x of [x0, 0, x1]) parts.push(bar(x, gf, x, gateTop, t, z));
    const star = (cx, cy, r) => {                            // 8-point star = two overlapping squares + a small centre square
      for (const rot of [0, Math.PI / 4]) for (let i = 0; i < 4; i++) {
        const p = (j) => [cx + r * Math.cos(rot + j * Math.PI / 2), cy + r * Math.sin(rot + j * Math.PI / 2)];
        const [ax, ay] = p(i), [bx, by] = p(i + 1); parts.push(bar(ax, ay, bx, by, t * 0.8, z));
      }
      for (let i = 0; i < 4; i++) { const p = (j) => [cx + r * 0.4 * Math.cos(Math.PI / 4 + j * Math.PI / 2), cy + r * 0.4 * Math.sin(Math.PI / 4 + j * Math.PI / 2)];
        const [ax, ay] = p(i), [bx, by] = p(i + 1); parts.push(bar(ax, ay, bx, by, t * 0.7, z)); }
    };
    const r = Math.min(gw / 4 - 0.03, h * 0.2);
    for (const cy of [gf + h * 0.24, gf + h * 0.78]) for (const cx of [-gw / 4, gw / 4]) star(cx, cy, r);
    for (let x = -footX + 0.1; x < footX - 0.05; x += 0.13) parts.push(bar(x, gateTop, x, curveY(curve, x) + 0.01, t * 0.8, z));
    for (const y of [gateTop + 0.35, gateTop + 0.7]) {
      const half = Math.abs(curve.find((p) => p[1] >= y && p[0] <= 0)?.[0] ?? footX);
      parts.push(bar(-half, y, half, y, t * 0.8, z));
    }
    M.add("doors/groundGate", "iron", parts.map((g) => onFace(g, W)));
  }

  M.add("stringCourse", "plaster", sweep(path, [
    [0, P.stringCourse[0]], [0.06, P.stringCourse[0] + 0.04], [0.06, P.stringCourse[0] + 0.12], [0.12, P.stringCourse[1] - 0.04],
    [0.12, P.stringCourse[1]], [0, P.stringCourse[1]],
  ]));

  // ---------- TIER 2 ----------
  const t2 = P.tier2, st = P.stair, b = st.band;
  // the sloping band, measured along the faces unfolded from the left edge of NE (u = 0 … 3 faces)
  const bandY = (u) => (u <= face ? b.level : b.level - (u - face) * (b.level - b.end) / (2 * face));
  const balustrade = (part, k, sill, span, balH) => {
    const n = Math.max(2, Math.round(span / 0.2)), sp = span / n;
    const slots = Array.from({ length: n }, (_, i) => slot(-span / 2 + sp * (i + 0.5), sill + 0.16, sill + balH - 0.14, Math.min(0.09, sp * 0.5)));
    M.add(part, "plaster", onFace(extrude(shape(rect(-span / 2, sill, span / 2, sill + balH), slots), 0.08, -0.14), k));
    M.add(part, "plaster", onFace(box(span + 0.16, 0.07, 0.24, [0, sill + balH, -0.1]), k));
  };
  const faceOrder = { NE: 0, E: 1, SE: 2 };                  // position along the unfolded band
  for (let k = 0; k < 8; k++) {
    const name = NAMES[k];
    if (k === W) continue;                                  // verandah door below
    const level = t2.levelArches[name], stair = st.openings[name];
    if (level) {
      // round arch at the common level, deep recess with a small lattice window at the back
      const a2 = { span: level.span, centreY: t2.springing + (level.span - 0.93) / 2 };
      M.add("tier2/wall", "banded", onFace(faceSlab(P.stringCourse[1], t2.top, [archOpening(a2, t2.sill)], P.wall), k));
      M.add("tier2/openings", "plaster", onFace(extrude(shape(archRingOutline(a2, t2.ring)), 0.06, 0), k));
      balustrade("tier2/balustrades", k, t2.sill, a2.span, t2.balustrade);
      const bw = t2.backWindow, wa = { span: bw.span, centreY: bw.top - bw.span / 2 }, win = archOpening(wa, bw.sill);
      M.add("tier2/openings", "shade", onFace(extrude(shape(archOpening(a2, t2.sill), [win]), 0.02, -P.wall + 0.02), k));   // back of the recess (in shadow)
      M.add("tier2/openings", "lattice", onFace(lattice(win, 0.5, -P.wall + 0.015), k));
    } else if (stair) {
      // stair opening: its sill sits just above the band where the band is highest under it
      const u = (faceOrder[name] + 0.5) * face, sill = bandY(u - stair.span / 2) + b.height / 2 + 0.03;
      const a2 = { span: stair.span, centreY: sill + stair.height - stair.span / 2 };
      M.add("tier2/wall", "banded", onFace(faceSlab(P.stringCourse[1], t2.top, [archOpening(a2, sill)], P.wall), k));
      M.add("tier2/stairOpenings", "plaster", onFace(extrude(shape(archRingOutline(a2, t2.ring)), 0.06, 0), k));
      balustrade("tier2/stairOpenings", k, sill, stair.span, st.balustrade);
      M.add("tier2/stairOpenings", "plaster", onFace(box(stair.span + 0.2, 0.08, P.wall + 0.06, [0, sill - 0.08, -P.wall / 2 + 0.04]), k));
    } else {
      M.add("tier2/wall", "banded", onFace(faceSlab(P.stringCourse[1], t2.top, [], P.wall), k));   // S, SW: joined to the building
    }
  }
  // sloping band: one strip per face (level on NE, sloping on E and SE)
  for (const name of ["NE", "E", "SE"]) {
    const i = faceOrder[name], u0 = i * face, u1 = (i + 1) * face, x = (u) => u - u0 - face / 2;
    const strip = [[x(u0), bandY(u0) - b.height / 2], [x(u1), bandY(u1) - b.height / 2], [x(u1), bandY(u1) + b.height / 2], [x(u0), bandY(u0) + b.height / 2]];
    M.add("tier2/stairBand", "plaster", onFace(extrude(shape(strip), b.out, 0), FACES[name]));
  }

  // ---------- W, first floor: verandah door (round-arched recess, panelled door, keyhole fanlight) ----------
  {
    const D = P.door, sill = t2.sill, ra = { span: D.recessSpan, centreY: D.recessTop - D.recessSpan / 2 }, recess = archOpening(ra, sill);
    const F = D.fanlight, key = archOpening({ span: 2 * F.r, centreY: F.centreY, curl: 50 }, F.stemBottom);
    const doorRect = rect(-D.w / 2, sill, D.w / 2, sill + D.h), zb = -D.recessDepth;
    M.add("tier2/wall", "plaster", onFace(faceSlab(P.stringCourse[1], t2.top, [recess], P.wall), W));
    M.add("doors/firstFloorDoor", "shade", onFace(extrude(shape(recess, [doorRect, key]), 0.03, zb - 0.03), W));         // back wall of the recess (in shadow)
    M.add("doors/firstFloorDoor", "plaster", onFace(extrude(shape(grow(key, [0, F.centreY], 1.28, 1.2), [key]), 0.05, zb - 0.01), W)); // fanlight moulding
    M.add("doors/firstFloorDoor", "plaster", onFace(box(D.w + 0.16, 0.08, 0.06, [0, sill + D.h, zb]), W));              // transom
    for (const s of [-1, 1]) M.add("doors/firstFloorDoor", "plaster", onFace(box(0.06, D.h, 0.06, [s * (D.w / 2 + 0.03), sill, zb]), W));
    M.add("doors/firstFloorDoor", "lattice", onFace(lattice(key, 0.45, zb - 0.02), W));
    M.add("doors/firstFloorDoor", "dark", onFace(extrude(shape(key), 0.01, zb - 0.06), W));
    // the door leaf: a slab with 4 raised panels
    M.add("doors/firstFloorDoor", "door", onFace(box(D.w, D.h, 0.05, [0, sill, zb - 0.06]), W));
    const ph = (D.h - 0.5) / 4;
    for (let i = 0; i < 4; i++) M.add("doors/firstFloorDoor", "door", onFace(box(D.w - 0.3, ph - 0.08, 0.03, [0, sill + 0.15 + i * (ph + 0.067), zb - 0.01]), W));
  }

  const rc = P.roofCornice;
  M.add("roofCornice", "plaster", sweep(path, [
    [0, rc[0]], [0.05, rc[0] + 0.05], [0.05, rc[0] + 0.2], [0.1, rc[0] + 0.24], [0.1, rc[0] + 0.42], [0.16, rc[0] + 0.48],
    [0.16, rc[0] + 0.62], [0.24, rc[0] + 0.7], [0.24, rc[1] - 0.1], [0.28, rc[1] - 0.06], [0.28, rc[1]], [0, rc[1]],
  ]));

  // ---------- TIER 3: cusped jali windows with louvred shutters, on ALL 8 faces ----------
  const t3 = P.tier3, sw = t3.shutterW, headH = t3.headTop - t3.shutterTop;
  const head = cuspedOutline(sw, headH, { lobes: 3, top: t3.headTopW }).map(([x, y]) => [x, y + t3.shutterTop]);
  const winOutline = [[-sw / 2, t3.shutterBottom], [sw / 2, t3.shutterBottom], ...head.slice(0)];
  for (let k = 0; k < 8; k++) {
    M.add("tier3/wall", "banded", onFace(faceSlab(rc[1], t3.top, [winOutline], P.wall), k));
    const frameOuter = grow(head, [0, t3.shutterTop], (sw + 0.18) / sw, (headH + 0.1) / headH);
    const frame = shape([[-sw / 2 - 0.09, t3.shutterBottom - 0.06], [sw / 2 + 0.09, t3.shutterBottom - 0.06], ...frameOuter], [winOutline]);
    M.add("tier3/windows", "plaster", onFace(extrude(frame, 0.05, 0), k));
    const leaf = (sw - 0.12) / 3;
    for (let i = 0; i < 3; i++) M.add("tier3/shutters", "shutter", onFace(panel(leaf - 0.04, t3.shutterTop - t3.shutterBottom - 0.06,
      [-sw / 2 + 0.06 + leaf * (i + 0.5), t3.shutterBottom + 0.03, -0.12], 0.5), k));
    for (let i = 0; i <= 3; i++) M.add("tier3/windows", "plaster", onFace(box(0.05, t3.shutterTop - t3.shutterBottom, 0.08, [-sw / 2 + 0.06 + leaf * i, t3.shutterBottom, -0.1]), k));
    M.add("tier3/windows", "plaster", onFace(box(sw, 0.06, 0.12, [0, t3.shutterTop - 0.03, -0.1]), k));
    const jali = new THREE.ShapeGeometry(shape(head), 1);
    jali.translate(0, 0, -0.16);
    M.add("tier3/jali", "lattice", onFace(jali, k));
  }

  // ---------- top cornice ----------
  const tc = P.topCornice, o = P.topCorniceOut;
  M.add("topCornice", "plaster", sweep(path, [
    [0, tc[0]], [0.06, tc[0] + 0.05], [0.06, tc[0] + 0.16], [0.14, tc[0] + 0.22], [0.14, tc[0] + 0.4], [0.24, tc[0] + 0.48],
    [0.24, tc[0] + 0.6], [o - 0.04, tc[0] + 0.7], [o - 0.04, tc[1] - 0.12], [o, tc[1] - 0.08], [o, tc[1]], [0, tc[1]],
  ]));

  const m = M.build(mirror ? "Octagonal Corner Tower (left, mirrored)" : "Octagonal Corner Tower");
  if (mirror) mirrorX(m);
  m.userData.height = tc[1];
  m.userData.mirror = mirror;
  // what is on which face (for the tests and for the full facade later)
  m.userData.faces = {
    blindArches: [...P.blindArchFaces],
    levelArches: Object.keys(t2.levelArches),
    stair: Object.keys(st.openings),
    jali: [...NAMES],
    doors: { [P.verandahFace]: ["ground", "first"] },
  };
  return m;
}
