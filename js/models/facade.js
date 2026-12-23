/* =========================================================
   FULL FACADE: the whole front of the building, from the left corner
   tower to the right one, built from the element models (Tower, Dome,
   Pilaster, Horseshoe / Pointed / Rounded arches) plus simple parts
   made only here (pinnacle bays, walls, verandah corridors, cornice,
   balustrade parapet, hip roof, plain side and back walls, base board).
   Measurements: front + side elevations (numbers in reference/measurements.txt).

   LIGHT VERSION (LOD): the element models are built with fewer curve
   segments and simpler iron work (see withDetail in common.js), and all
   pieces are merged into ONE mesh per material, so the phone draws only a
   few pieces. The 5 tappable elements ("heroes") stay separate so they can
   lift out of the facade. The element view builds the FULL models.

   Coordinates: metres, x = 0 on the entrance centre line (+x = right as
   seen from the street), y = 0 at the street, +z = towards the street.
   ========================================================= */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import {
  COLORS, makeMaterials, ModelBuilder, shape, extrude, box, rect, archCurve, archOpening, archRingOutline,
  sweep, rectPath, lathe, cushion, balustrade, panel, cylinder, withDetail, plasterTexture, mirrorX,
} from "./common.js";
import * as Tower from "./tower.js";
import * as Dome from "./dome.js";
import * as Pilaster from "./pilaster.js";
import * as Horseshoe from "./arch-horseshoe.js";
import * as Pointed from "./arch-pointed.js";
import * as Rounded from "./arch-rounded.js";

export const VERSION = "v1";

/* ====== EDIT HERE: sizes in metres (heights from the street), colours ====== */
export const PARAMS = {
  detail: 0.3,                 // light version: share of the curve segments kept (1 = full detail)
  floor: 0.4,                  // ground floor level
  firstFloor: 5.41,
  stringCourse: [5.19, 5.41],
  cornice: [11.07, 12.03], corniceOut: 0.25,
  parapetTop: 12.9,            // top of the balustrade parapet = roof eave
  ridge: 15.2,                 // top of the hip roof
  wall: 0.5,                   // front wall thickness
  // ---- plan positions, measured from the entrance centre line (right half; the left half is a mirror copy) ----
  pilasterEdge: 5.98,          // outer edge of each pier block
  towerX: 35.3,                // tower centre
  // ESTIMATE (not in the drawings): how far the tower's front face stands in front of the wings.
  // The verandah corridor is centred on the tower, so the tower doors always sit at the corridor end.
  towerForward: 1.3,
  centralEnd: 15.88,           // central arcade: pilasterEdge → here (6 pointed arches above, 3 horseshoe arches below)
  outerStart: 21.275,          // outer wing: 3 bays (horseshoe below, rounded above), 3.65 m each
  outerBays: 3,
  depth: 12,                   // front range depth (front wall → back wall)
  sideWall: 38.0,              // plain side walls at x = ±sideWall
  // ---- arch variants used in the facade ----
  centralHorseshoe: { arch: { span: 2.2, centreY: 3.3, point: 0.05, curl: 17.6 } },   // narrower, same apex height
  // ---- pinnacle bay (between the central arcade and the outer wing) ----
  pinnacle: {
    pierW: 0.9, turret: 0.8, turretFrom: 9.6, pendant: 0.6, capY: 13.0, turretTop: 14.0,
    finialTop: 17.6, panelTop: 14.2, holes: 5,
    twin: { span: 1.0, gap: 0.3, centreY: 3.45, point: 0.3 },          // ground floor twin arches (apex ≈ 4.25)
    upper: { span: 2.4, centreY: 8.2 },                                // first floor round arch (apex 9.4)
  },
  base: { margin: 1.2, front: 4.5, back: 1.0, thickness: 0.5 },        // stone base board
  // the same red / white bands as the element models (street heights)
  bands: [
    [0.90, 1.35], [1.78, 2.16], [2.60, 2.97], [3.45, 3.86], [4.31, 4.71],
    [5.41, 5.83], [6.31, 6.72], [7.09, 7.58], [8.01, 8.45], [8.86, 9.30], [9.72, 10.16], [10.57, 10.99],
    [12.36, 12.74], [13.75, 14.14], [14.45, 14.85], [15.25, 15.54],
  ],
  colors: { ...COLORS, roof: "#8f5a45", stone: "#d9d1c0" },
  brickSample: { at: [28.58, 9.0, 0.2], scale: 0.6 },   // where the Brick sample peels out of the wall
};
/* ================================================= */

/* ---------- small helpers ---------- */
function roofTexture(color) {
  const c = document.createElement("canvas"); c.width = 128; c.height = 128;
  const g = c.getContext("2d");
  g.fillStyle = color; g.fillRect(0, 0, 128, 128);
  for (let row = 0; row < 4; row++) {
    const y = row * 32;
    g.fillStyle = "rgba(0,0,0,0.25)"; g.fillRect(0, y + 28, 128, 4);              // shadow under each course
    g.fillStyle = "rgba(255,240,220,0.10)"; g.fillRect(0, y, 128, 6);
    for (let k = 0; k < 8; k++) { g.fillStyle = "rgba(0,0,0,0.16)"; g.fillRect(k * 16 + (row % 2) * 8, y, 2, 30); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/* a hip roof: footprint x0..x1 × z0..z1 (z0 = front), eave at yE, ridge at yR. UVs in metres (tiles). */
function hipRoof(x0, x1, zF, zB, yE, yR) {
  const run = (zF - zB) / 2, zm = (zF + zB) / 2, rx0 = x0 + run, rx1 = x1 - run;
  const A = [x0, yE, zF], B = [x1, yE, zF], C = [x1, yE, zB], D = [x0, yE, zB], R0 = [rx0, yR, zm], R1 = [rx1, yR, zm];
  const slope = Math.hypot(run, yR - yE);
  const pos = [], uv = [];
  const tri = (p, q, r, uvs) => { pos.push(...p, ...q, ...r); uv.push(...uvs.flat()); };
  // front + back (u along the eave, v up the slope)
  tri(A, B, R1, [[x0, 0], [x1, 0], [rx1, slope]]); tri(A, R1, R0, [[x0, 0], [rx1, slope], [rx0, slope]]);
  tri(C, D, R0, [[x1, 0], [x0, 0], [rx0, slope]]); tri(C, R0, R1, [[x1, 0], [rx0, slope], [rx1, slope]]);
  // hip ends
  tri(D, A, R0, [[zB, 0], [zF, 0], [zm, slope]]); tri(B, C, R1, [[zF, 0], [zB, 0], [zm, slope]]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv.map((v) => v / 1.0), 2));
  g.computeVertexNormals();
  return g;
}

/* see-through balustrade slots, painted on (a few triangles instead of cutting every slot) */
export function slotTexture() {
  const c = document.createElement("canvas"); c.width = 32; c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 32, 64);
  g.clearRect(9, 10, 14, 44);                                   // the slot (round top drawn as a half circle)
  g.globalCompositeOperation = "destination-out"; g.beginPath(); g.arc(16, 10, 7, Math.PI, 0); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping;
  return t;
}
/* a balustrade panel from x0 to x1, y0 to y1, depth d around z: front + back faces with slots, solid ends */
export function slotPanel(x0, x1, y0, y1, z, d, spacing = 0.24) {
  const n = Math.max(1, Math.round((x1 - x0) / spacing)), geos = [];
  for (const side of [1, -1]) {
    const g = new THREE.PlaneGeometry(x1 - x0, y1 - y0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n);
    if (side < 0) g.rotateY(Math.PI);
    g.translate((x0 + x1) / 2, (y0 + y1) / 2, z + side * d / 2);
    geos.push(g);
  }
  return geos;
}

export const footOf = (a) => Math.abs(archCurve(a)[0][0]);     // half width of an arch at its feet

/* ---------- the pinnacle bay (only in the facade) ---------- */
export function buildPinnacle(M, P, cx, width) {
  const Q = P.pinnacle, h = width / 2, T = P.wall, add = (part, mat, ...g) => M.add(part, mat, ...g);
  const move = (g) => g.translate(cx, 0, 0);
  // wall with the ground-floor twin arches and the first-floor round arch cut out
  const tw = Q.twin, tx = tw.span / 2 + tw.gap / 2;
  const twinA = (s) => ({ span: tw.span, centreY: tw.centreY, point: tw.point });
  const holeTwin = (s) => archOpening(twinA(s), P.floor).map(([x, y]) => [x + s * tx, y]);
  const up = { span: Q.upper.span, centreY: Q.upper.centreY, point: 0 };
  const holeUp = archOpening(up, P.firstFloor);
  add("wall", "banded", move(extrude(shape(rect(-h, 0, h, P.cornice[0]), [holeTwin(-1), holeTwin(1), holeUp]), T, -T)));
  for (const s of [-1, 1]) {
    add("arches", "plaster", move(extrude(shape(archRingOutline(twinA(s), 0.16).map(([x, y]) => [x + s * tx, y])), 0.05, 0)));
  }
  add("arches", "plaster", move(cylinder(0.08, 0.08, tw.centreY - P.floor, [0, P.floor, -T / 2], 8)));       // column between the twins
  add("arches", "plaster", move(extrude(shape(archRingOutline(up, 0.22)), 0.06, 0)));
  // first floor: a screen with twin pointed openings inside the round arch, balustrade
  const sub = { span: 0.95, centreY: 7.6, point: 0.3 };
  const subHole = (s) => archOpening(sub, P.firstFloor + 0.8).map(([x, y]) => [x + s * 0.56, y]);
  add("arches", "plaster", move(extrude(shape(archOpening(up, P.firstFloor), [subHole(-1), subHole(1)]), 0.12, -0.3)));
  add("arches", "plaster", move(cylinder(0.07, 0.07, sub.centreY - P.firstFloor - 0.8, [0, P.firstFloor + 0.8, -0.24], 8)));
  add("arches", "plaster", ...balustrade(-up.span / 2 + 0.05, up.span / 2 - 0.05, { y0: P.firstFloor, h: 0.8, depth: 0.14, z: -0.24 }).map(move));
  // corbelled turrets with pendants, caps and finials (one on each side)
  for (const s of [-1, 1]) {
    const x = s * (h - Q.pierW / 2), t = Q.turret, z = 0.1;
    add("turrets", "banded", move(box(t, Q.turretTop - Q.turretFrom, t, [x, Q.turretFrom, z])));
    add("turrets", "plaster", move(new THREE.ConeGeometry(t * 0.7, Q.pendant, 4).rotateY(Math.PI / 4).rotateX(Math.PI).translate(x, Q.turretFrom - Q.pendant / 2, z)));
    add("turrets", "plaster", move(box(t + 0.16, 0.18, t + 0.16, [x, Q.capY, z])), move(box(t + 0.2, 0.2, t + 0.2, [x, Q.turretTop - 0.2, z])));
    add("turrets", "plaster", move(box(t + 0.08, 0.25, t + 0.08, [x, Q.turretTop, z])), move(box(t - 0.1, 0.3, t - 0.1, [x, Q.turretTop + 0.25, z])));
    const y0 = Q.turretTop + 0.55;
    add("finials", "plaster", move(lathe([[0.18, y0], [0.22, y0 + 0.3], ...cushion(0.24, y0 + 0.3, y0 + 0.75, 0.08), [0.06, y0 + 0.8], [0.09, y0 + 0.85], [0.01, Q.finialTop]], 8, [x, 0, z])));
  }
  // parapet panel between the turrets, with small round-headed holes
  const pw = h - Q.pierW, n = Q.holes, hs = [];
  for (let i = 0; i < n; i++) {
    const hx = -pw + (2 * pw) * (i + 0.5) / n;
    hs.push(archOpening({ span: 0.36, centreY: 13.55 }, 12.55).map(([x, y]) => [x + hx, y]));
  }
  add("parapet", "banded", move(extrude(shape(rect(-pw, P.cornice[1], pw, Q.panelTop), hs), 0.3, -0.35)));
  add("parapet", "plaster", move(box(2 * pw + 0.2, 0.15, 0.45, [0, Q.panelTop, -0.2])));
}

/* ---------- harvesting built models into material buckets ---------- */
function makeBucket() { return new Map(); }
function harvest(model, at, bucket, { skip = [] } = {}) {
  model.updateMatrixWorld(true);
  const m = new THREE.Matrix4().makeTranslation(...at), box3 = new THREE.Box3();
  box3.tris = 0;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const part = (o.parent && o.parent.userData.part) || "";
    if (skip.some((s) => part === s || part.startsWith(s + "/"))) return;
    const mat = o.name.split(":").pop();
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(m, o.matrixWorld));
    if (!bucket.has(mat)) bucket.set(mat, []);
    bucket.get(mat).push(g);
    g.computeBoundingBox(); box3.union(g.boundingBox);
    box3.tris += g.attributes.position.count / 3;
  });
  return box3;
}
function bucketToGroup(bucket, mats, name) {
  const grp = new THREE.Group(); grp.name = name; grp.userData.part = name;
  for (const [mat, list] of bucket) {
    const merged = list.length === 1 ? list[0] : mergeGeometries(list, false);
    merged.computeBoundingBox(); merged.computeBoundingSphere();
    const mesh = new THREE.Mesh(merged, mats[mat]);
    mesh.name = `${name}:${mat}`;
    grp.add(mesh);
  }
  return grp;
}

/* ---------- build, step by step (so a slow phone can breathe between steps) ---------- */
export async function buildAsync(P = PARAMS, opts = {}, pause0 = async () => {}) {
  // timings of each step (ms, between pauses): the longest one is what could make a slow phone stutter
  const timings = []; let tStep = performance.now();
  const pause = async () => { timings.push(Math.round(performance.now() - tStep)); await pause0(); tStep = performance.now(); };
  const mats = makeMaterials(P.colors, P.bands);
  mats.roof = new THREE.MeshStandardMaterial({ color: 0xffffff, map: roofTexture(P.colors.roof), roughness: 0.9 });
  mats.slots = new THREE.MeshStandardMaterial({ color: P.colors.plaster, map: slotTexture(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.85 });
  mats.stone = new THREE.MeshStandardMaterial({ color: P.colors.stone, map: plasterTexture(), roughness: 0.95 });
  const lite = (mod, params, o = {}) => withDetail(P.detail, () => mod.build(params, o));
  const rest = makeBucket(), heroes = {}, pieces = [];
  const piece = (name, b) => pieces.push({ name, min: b.min.toArray().map((v) => +v.toFixed(3)), max: b.max.toArray().map((v) => +v.toFixed(3)), triangles: b.tris | 0 });
  const add = (name, model, at, bucket = rest, o) => { const b = harvest(model, at, bucket, o); piece(name, b); return b; };
  const heroBucket = (id) => (heroes[id] = heroes[id] || { bucket: makeBucket(), slots: [] });

  const zc = P.towerForward - Tower.PARAMS.acrossFlats / 2;          // tower centre z = corridor centre line
  const corridorBack = 2 * zc + P.wall;                               // corridor back wall face (symmetric about the tower)
  const towerWface = P.towerX - Tower.PARAMS.acrossFlats / 2;         // where each corridor ends (tower W face)
  const ff = P.firstFloor;

  // ---- 1. towers + domes ----
  const towerR = lite(Tower, Tower.PARAMS);
  await pause();
  // the left tower = a mirror copy (the same as building it with { mirror: true }, but much quicker)
  const towerL = towerR.clone(true); towerL.traverse((o) => { if (o.isMesh) o.geometry = o.geometry.clone(); }); mirrorX(towerL);
  await pause();
  add("towerRight", towerR, [P.towerX, 0, zc]);
  const tH = heroBucket("tower"); tH.slots.push({ model: "tower", opts: { mirror: true }, at: [-P.towerX, 0, zc] });
  add("towerLeft", towerL, [-P.towerX, 0, zc], tH.bucket);
  await pause();
  const dome = lite(Dome, Dome.PARAMS);
  const dH = heroBucket("dome"); dH.slots.push({ model: "dome", at: [P.towerX, Dome.PARAMS.base, zc] });
  add("domeRight", dome, [P.towerX, Dome.PARAMS.base, zc], dH.bucket);
  add("domeLeft", dome, [-P.towerX, Dome.PARAMS.base, zc]);
  await pause();

  // ---- 2. pilaster (entrance bay) ----
  const pil = lite(Pilaster, Pilaster.PARAMS);
  const pH = heroBucket("pilaster"); pH.slots.push({ model: "pilaster", at: [0, 0, 0] });
  add("pilaster", pil, [0, 0, 0], pH.bucket);
  await pause();

  // ---- 3. arch bays ----
  const outerBay = (P.towerX - Tower.PARAMS.acrossFlats / 2 - P.outerStart) / P.outerBays;    // 3.65
  const hsOuterFoot = footOf(Horseshoe.PARAMS.arch);
  const hsOuter = lite(Horseshoe, { ...Horseshoe.PARAMS, pierWidth: outerBay / 2 - hsOuterFoot });
  const centralW = P.centralEnd - P.pilasterEdge, centralBay = centralW / 3;
  const hcA = P.centralHorseshoe.arch, hcFoot = footOf(hcA);
  const hsCentral = lite(Horseshoe, { ...Horseshoe.PARAMS, arch: hcA, pierWidth: centralBay / 2 - hcFoot });
  await pause();
  const rd = Rounded.PARAMS, rdEdge = footOf(rd.arch) + rd.ring;
  const rounded = lite(Rounded, { ...rd, pierWidth: outerBay / 2 - rdEdge });
  const pointedGroupW = centralW / 2, pt = Pointed.PARAMS;
  const pointed = lite(Pointed, { ...pt, bayWidth: pointedGroupW / pt.bays, endPier: 0 });
  await pause();
  const SKIP_HS = { skip: ["plinth", "stringCourse"] };          // replaced by one continuous moulding per wing
  const openings = { 1: [], [-1]: [] };                          // ground-floor openings per side (for the plinth)
  for (const s of [-1, 1]) {
    const side = s < 0 ? "Left" : "Right";
    for (let i = 0; i < P.outerBays; i++) {
      const x = s * (P.outerStart + outerBay * (i + 0.5));
      const isHero = s < 0 && i === 1;                           // left wing, middle bay → Arches
      const aH = isHero ? heroBucket("arch") : null;
      if (isHero) aH.slots.push({ model: "horseshoe", at: [x, 0, 0], clip: outerBay / 2, bucket: makeBucket() },
        { model: "rounded", at: [x, ff, 0], clip: outerBay / 2, bucket: makeBucket() });
      add(`wing${side}/horseshoe${i + 1}`, hsOuter, [x, 0, 0], isHero ? aH.slots.at(-2).bucket : rest, SKIP_HS);
      add(`wing${side}/rounded${i + 1}`, rounded, [x, ff, 0], isHero ? aH.slots.at(-1).bucket : rest);
      openings[s].push([x - hsOuterFoot, x + hsOuterFoot]);
    }
    for (let i = 0; i < 3; i++) {
      const x = s * (P.pilasterEdge + centralBay * (i + 0.5));
      add(`central${side}/horseshoe${i + 1}`, hsCentral, [x, 0, 0], rest, SKIP_HS);
      openings[s].push([x - hcFoot, x + hcFoot]);
    }
    for (let i = 0; i < 2; i++) {
      const x = s * (P.pilasterEdge + pointedGroupW * (i + 0.5));
      const isHero = s < 0 && i === 1;                           // left, outer group → Arches
      let bucket = rest;
      if (isHero) { const aH = heroBucket("arch"); aH.slots.push({ model: "pointed", at: [x, ff, 0], clip: pointedGroupW / 2, bucket: makeBucket() }); bucket = aH.slots.at(-1).bucket; }
      add(`central${side}/pointed${i + 1}`, pointed, [x, ff, 0], bucket);
    }
  }
  await pause();

  // ---- 4. parts made only here: pinnacle bays, walls, mouldings, corridors, parapet, roof, base ----
  const M = new ModelBuilder(mats);
  const pinW = P.outerStart - P.centralEnd, pinC = (P.outerStart + P.centralEnd) / 2;
  const T = P.wall, x0 = P.pilasterEdge, xEnd = towerWface + 0.9;       // a wing runs from the pilaster into the tower
  for (const s of [-1, 1]) {
    const side = s < 0 ? "Left" : "Right", S = (x) => s * x;
    const Mp = new ModelBuilder(mats);
    buildPinnacle(Mp, P, S(pinC), pinW);
    piece(`pinnacle${side}`, harvest(Mp.build("pinnacle"), [0, 0, 0], rest));
    const ptx = P.pinnacle.twin.span / 2 + P.pinnacle.twin.gap / 2, phw = P.pinnacle.twin.span / 2;
    openings[s].push([S(pinC) - ptx - phw, S(pinC) - ptx + phw], [S(pinC) + ptx - phw, S(pinC) + ptx + phw]);
    const lo = Math.min(S(x0), S(xEnd)), hi = Math.max(S(x0), S(xEnd));
    // wall strip above the arcades (arch walls stop at 10.16), and the short return into the tower
    M.add(`wall${side}`, "banded", box(hi - lo, P.cornice[0] - (ff + Pointed.PARAMS.wallTop), T, [(lo + hi) / 2, ff + Pointed.PARAMS.wallTop, -T / 2]));
    M.add(`wall${side}`, "banded", box(0.9, P.cornice[0], T, [S(towerWface + 0.45), 0, -T / 2]));
    // continuous string course + cornice
    M.add(`mouldings${side}`, "plaster", sweep(rectPath(lo, -T, hi, 0), [[0, P.stringCourse[0]], [0.06, P.stringCourse[0] + 0.05], [0.06, P.stringCourse[0] + 0.12], [0.12, P.stringCourse[1] - 0.04], [0.12, P.stringCourse[1]], [0, P.stringCourse[1]]]));
    const [c0, c1] = P.cornice, o = P.corniceOut;
    M.add(`mouldings${side}`, "plaster", sweep(rectPath(lo, -T, hi, 0), [[0, c0], [o * 0.3, c0 + 0.08], [o * 0.3, c0 + 0.3], [o * 0.6, c0 + 0.38], [o * 0.6, c0 + 0.6], [o, c0 + 0.7], [o, c1 - 0.06], [o * 1.1, c1], [0, c1]]));
    // plinth: one moulding on each pier between the ground-floor openings, threshold steps in the openings
    const ops = openings[s].map(([a, b]) => [Math.min(a, b), Math.max(a, b)]).sort((p, q) => p[0] - q[0]);
    let cur = lo;
    for (const [a, b] of [...ops, [hi, hi]]) {
      if (a - cur > 0.05) M.add(`plinth${side}`, "plaster", sweep(rectPath(cur, -T, a, 0),
        [[0.08, 0], [0.08, 0.22], [0.05, 0.28], [0.05, P.floor + 0.3], [0.02, P.floor + 0.36], [0, P.floor + 0.4]], { capBottom: true }));
      if (b > a && b < hi) M.add(`plinth${side}`, "plaster", box(b - a, P.floor, T, [(a + b) / 2, 0, -T / 2]));
      cur = Math.max(cur, b);
    }
    // balustrade parapet on the cornice (not over the pinnacle panel), posts with caps
    const runs = s > 0 ? [[x0 + 0.33, P.centralEnd + 0.05], [P.outerStart - 0.05, towerWface]] :
      [[-P.centralEnd - 0.05, -x0 - 0.33], [-towerWface, -P.outerStart + 0.05]];
    for (const [a, b] of runs) {
      const n = Math.max(1, Math.round((b - a) / 3.3));
      for (let i = 0; i < n; i++) {
        const pa = a + (b - a) * i / n, pb = a + (b - a) * (i + 1) / n;
        M.add(`parapet${side}`, "slots", slotPanel(pa + 0.2, pb - 0.2, P.cornice[1], P.parapetTop - 0.08, -0.15, 0.2));
        M.add(`parapet${side}`, "plaster", box(pb - pa - 0.36, 0.08, 0.28, [(pa + pb) / 2, P.parapetTop - 0.08, -0.15]));
      }
      for (let i = 0; i <= n; i++) {
        const px = a + (b - a) * i / n;
        M.add(`parapet${side}`, "plaster", box(0.4, P.parapetTop - P.cornice[1] + 0.1, 0.4, [px, P.cornice[1], -0.15]), box(0.5, 0.12, 0.5, [px, P.parapetTop + 0.1, -0.15]));
      }
    }
    // verandah corridors (both floors): floors, ceiling, back wall with doors, end wall at the pilaster
    const cLo = Math.min(S(x0), S(towerWface)), cHi = Math.max(S(x0), S(towerWface)), cw = cHi - cLo, cm = (cLo + cHi) / 2;
    const cz = (corridorBack - T) / 2, cd = -T - corridorBack;          // corridor middle z, clear depth
    M.add(`corridor${side}`, "plaster", box(cw, 0.12, cd, [cm, P.floor - 0.12, cz]));
    M.add(`corridor${side}`, "shade", box(cw, 0.3, cd, [cm, ff - 0.42, cz]), box(cw, 0.25, cd, [cm, P.cornice[0] - 0.25, cz]));
    M.add(`corridor${side}`, "plaster", box(cw, 0.12, cd, [cm, ff - 0.12, cz]));
    M.add(`corridor${side}`, "shade", box(cw, P.cornice[0], 0.4, [cm, 0, corridorBack - 0.2]));
    M.add(`corridor${side}`, "shade", box(0.3, P.cornice[0], cd, [S(x0) + s * 0.15, 0, cz]));
    for (let x = x0 + 2.0; x < towerWface - 1; x += 3.3) {               // simple doors on the back wall
      for (const [y, hgt] of [[P.floor, 3.2], [ff, 3.0]])
        M.add(`corridor${side}`, "door", panel(1.3, hgt, [S(x), y, corridorBack + 0.005], 1));
    }
  }
  // the front range behind the corridors: plain side + back walls up to the parapet, with simple dark windows
  const zBack = -P.depth, sw = P.sideWall;
  M.add("frontRange", "banded", box(2 * sw, P.parapetTop, -zBack + corridorBack - 0.4, [0, 0, (corridorBack - 0.4 + zBack) / 2]));
  M.add("frontRange", "banded", box(2 * x0, P.cornice[0], -0.95 - (corridorBack - 0.4), [0, 0, (corridorBack - 0.4 - 0.95) / 2]));   // behind the entrance bay
  for (let x = -sw + 2; x <= sw - 2 + 0.01; x += 3.65)
    for (const y of [1.6, 6.6]) M.add("frontRange", "dark", panel(1.2, 2.6, [0, y, 0], 1).rotateY(Math.PI).translate(x, 0, zBack - 0.005));
  for (const s of [-1, 1]) for (let z = corridorBack - 2.5; z > zBack + 1; z -= 3.0)
    for (const y of [1.6, 6.6]) M.add("frontRange", "dark", panel(1.2, 2.6, [0, y, 0], 1).rotateY(s * Math.PI / 2).translate(s * (sw + 0.005), 0, z));
  // hip roof behind the parapet
  M.add("roof", "roof", hipRoof(-sw - 0.3, sw + 0.3, -0.4, zBack - 0.4, P.parapetTop, P.ridge));
  // stone base board
  const B = P.base, bx = P.towerX + Tower.PARAMS.acrossFlats / 2 + B.margin;
  M.add("base", "stone", box(2 * bx, B.thickness, B.front - zBack + B.back, [0, -B.thickness, (B.front + zBack - B.back) / 2]));
  const own = M.build("facade parts");
  for (const grp of own.children) piece(grp.name, harvest(grp, [0, 0, 0], rest));
  await pause();

  // ---- 5. merge: one mesh per material for the rest, separate groups for the heroes ----
  const root = new THREE.Group(); root.name = "Full Facade";
  root.add(bucketToGroup(rest, mats, "rest"));
  await pause();
  const heroInfo = {};
  for (const [id, h] of Object.entries(heroes)) {
    const grp = new THREE.Group(); grp.name = `hero:${id}`; grp.userData.part = `hero/${id}`; grp.userData.hero = id;
    if (h.bucket.size) grp.add(bucketToGroup(h.bucket, mats, `hero/${id}/all`));
    for (const sl of h.slots) if (sl.bucket) { const g = bucketToGroup(sl.bucket, mats, `hero/${id}/${sl.model}`); g.userData.slot = sl.model; grp.add(g); }
    root.add(grp);
    heroInfo[id] = h.slots.map(({ bucket, ...rest }) => rest);
  }
  timings.push(Math.round(performance.now() - tStep));
  heroInfo.brick = [{ model: "brick", at: P.brickSample.at, scale: P.brickSample.scale }];
  root.userData = {
    pieces, heroes: heroInfo, timings, materials: mats,
    towerCentreZ: zc, corridor: { front: -T, back: corridorBack, centreZ: (corridorBack - T) / 2, endX: towerWface },
    height: P.ridge,
  };
  return root;
}
