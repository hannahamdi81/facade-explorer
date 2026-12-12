/* =========================================================
   COMMON MODEL TOOLKIT: shared by every model in js/models/.
   - Painted textures (bricks, plaster, lattice, louvres), made by code
   - Materials (red/white banded wall, plaster, white dome, dark recess…)
   - Shape helpers: boxes, arches, cusped heads, mouldings, lathes
   - ModelBuilder: collects geometry per NAMED PART, merges it so the
     phone draws only a few pieces, and returns a three.js Group.
   Units: METRES. y = up, z = towards the viewer, x = to the right.
   ========================================================= */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/* ---------------- DETAIL LEVEL (LOD) ----------------
   1 = full detail (element view). The full facade builds its pieces with a lower level:
   fewer segments in every curve (arches, domes, columns, mouldings), so the phone draws less.
   Use withDetail(0.4, () => build(...)) to build something lighter. */
let DETAIL = 1;
export const detail = () => DETAIL;
export function withDetail(d, fn) { const old = DETAIL; DETAIL = d; try { return fn(); } finally { DETAIL = old; } }
export const segsFor = (n, min = 3) => (DETAIL >= 1 ? n : Math.max(min, Math.round(n * DETAIL)));

/* ---------------- default colours (from the photos) ---------------- */
export const COLORS = {
  brick: ["#a4563d", "#b0603f", "#9a4c37", "#b86b4a", "#8e4633", "#a85a44", "#c07a5a"],  // a mix, like real bricks
  mortar: "#d8cdbf",
  plaster: "#efebe2",      // warm off-white plaster bands and mouldings
  dome: "#f7f6f2",         // clean white dome finish
  dark: "#2e2925",         // deep shadow inside openings
  iron: "#262626",         // iron grilles
  shutter: "#e6e3dc",      // louvred timber shutters (painted)
  glass: "#3c4650",
  shade: "#8a847b",        // the verandah / corridor wall seen through the arches (in shadow)
  door: "#9c9474",         // painted timber doors (khaki / olive)
};

/* ---------------- painted textures ---------------- */
function canvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
function tex(c, { repeat = true, srgb = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
/* tiny repeatable random numbers, so every build looks the same */
function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

export const BRICK = { length: 0.215, height: 0.065, joint: 0.01 };
/* one tile = 4 bricks wide × 8 courses high = 0.9 m × 0.6 m (running bond) */
export const BRICK_TILE = [4 * (BRICK.length + BRICK.joint), 8 * (BRICK.height + BRICK.joint)];

const texCache = new Map();
function cached(key, make) { if (!texCache.has(key)) texCache.set(key, make()); return texCache.get(key); }

export function brickTexture(colors = COLORS) {
  return cached("brick" + colors.brick.join(), () => {
    const W = 768, H = 512, c = canvas(W, H), g = c.getContext("2d"), r = rng(7);
    const bw = W / 4, ch = H / 8, j = Math.max(2, Math.round(W * BRICK.joint / BRICK_TILE[0]));
    g.fillStyle = colors.mortar; g.fillRect(0, 0, W, H);
    for (let row = 0; row < 8; row++) {
      const off = (row % 2) * bw / 2;
      for (let k = -1; k < 5; k++) {
        const x = k * bw + off, y = row * ch;
        g.fillStyle = colors.brick[Math.floor(r() * colors.brick.length)];
        g.fillRect(x + j / 2, y + j / 2, bw - j, ch - j);
        // soft speckles + a darker lower edge, so bricks read as solid
        for (let s = 0; s < 14; s++) {
          g.fillStyle = `rgba(${r() < 0.5 ? "40,20,10" : "255,230,200"},${0.05 + r() * 0.08})`;
          g.fillRect(x + j / 2 + r() * (bw - j - 6), y + j / 2 + r() * (ch - j - 4), 3 + r() * 6, 2 + r() * 3);
        }
        g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(x + j / 2, y + ch - j / 2 - 3, bw - j, 3);
      }
    }
    return tex(c);
  });
}

/* very soft plaster grain (keeps white surfaces from looking like plastic) */
export function plasterTexture() {
  return cached("plaster", () => {
    const S = 256, c = canvas(S, S), g = c.getContext("2d"), r = rng(3);
    g.fillStyle = "#ffffff"; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 1400; i++) {
      const v = 238 + Math.floor(r() * 17);
      g.fillStyle = `rgba(${v},${v - 2},${v - 5},0.22)`; g.fillRect(r() * S, r() * S, 2 + r() * 4, 2 + r() * 4);
    }
    return tex(c);
  });
}

/* diamond lattice (jali): white bars, see-through holes. `cells` = holes across one tile */
export function latticeTexture(cells = 6) {
  return cached("lattice" + cells, () => {
    const S = 256, c = canvas(S, S), g = c.getContext("2d"), step = S / cells;
    g.clearRect(0, 0, S, S);
    g.strokeStyle = "#ffffff"; g.lineWidth = step * 0.28; g.lineCap = "square";
    for (let k = -cells; k <= cells * 2; k++) {
      g.beginPath(); g.moveTo(k * step, 0); g.lineTo(k * step + S, S); g.stroke();
      g.beginPath(); g.moveTo(k * step, S); g.lineTo(k * step + S, 0); g.stroke();
    }
    return tex(c);
  });
}

/* square lattice with round holes (chhatri base panel) */
export function dotLatticeTexture() {
  return cached("dotlattice", () => {
    const S = 128, c = canvas(S, S), g = c.getContext("2d");
    g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
    g.globalCompositeOperation = "destination-out";
    g.beginPath(); g.arc(S / 2, S / 2, S * 0.33, 0, Math.PI * 2); g.fill();
    return tex(c);
  });
}

/* louvred shutter: horizontal slats with shadow lines */
export function louvreTexture(colors = COLORS) {
  return cached("louvre" + colors.shutter, () => {
    const W = 64, H = 256, c = canvas(W, H), g = c.getContext("2d");
    g.fillStyle = colors.shutter; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 16) {
      g.fillStyle = "rgba(0,0,0,0.28)"; g.fillRect(0, y + 11, W, 5);
      g.fillStyle = "rgba(255,255,255,0.5)"; g.fillRect(0, y, W, 2);
    }
    return tex(c);
  });
}

/* ---------------- materials ---------------- */

/* Red brick + white plaster BANDS, decided by height in the model.
   bands = list of [bottom, top] heights (metres) where the wall is RED BRICK;
   everywhere else it is white plaster. Brick courses start fresh at each band bottom. */
const MAXB = 32;
export class BandedMaterial extends THREE.MeshStandardMaterial {
  constructor(opts = {}) {
    super({ roughness: 0.9, metalness: 0 });
    this.band = {
      bands: (opts.bands || []).slice(0, MAXB).map(([a, b]) => new THREE.Vector2(a, b)),
      brick: opts.brickTex || null,
      plaster: new THREE.Color(opts.plaster || COLORS.plaster),
      tile: new THREE.Vector2(...BRICK_TILE),
    };
    while (this.band.bands.length < MAXB) this.band.bands.push(new THREE.Vector2(1e9, 1e9));
    this.band.count = Math.min(MAXB, (opts.bands || []).length);
  }
  copy(src) { super.copy(src); this.band = src.band; return this; }
  onBeforeCompile(shader) {
    const b = this.band;
    shader.uniforms.uBands = { value: b.bands };
    shader.uniforms.uBandCount = { value: b.count };
    shader.uniforms.uBrick = { value: b.brick };
    shader.uniforms.uPlaster = { value: b.plaster };
    shader.uniforms.uTile = { value: b.tile };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vObjPos;\nvarying vec2 vWallUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObjPos = position;\nvWallUv = uv;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
varying vec3 vObjPos; varying vec2 vWallUv;
uniform vec2 uBands[${MAXB}]; uniform int uBandCount; uniform sampler2D uBrick; uniform vec3 uPlaster; uniform vec2 uTile;`)
      .replace("#include <map_fragment>", `
float bottom = -1.0;
for (int i = 0; i < ${MAXB}; i++) {
  if (i >= uBandCount) break;
  if (vObjPos.y >= uBands[i].x && vObjPos.y < uBands[i].y) bottom = uBands[i].x;
}
vec3 wallCol = uPlaster;
if (bottom > -0.5) wallCol = texture2D(uBrick, vec2(vWallUv.x / uTile.x, (vObjPos.y - bottom) / uTile.y)).rgb;
diffuseColor.rgb *= wallCol;`);
  }
}

/* all the materials of one model; `colors` lets a model change its own colours */
export function makeMaterials(colors = COLORS, bands = []) {
  const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
  return {
    banded: new BandedMaterial({ bands, brickTex: brickTexture(colors), plaster: colors.plaster }),
    brick: std({ map: brickTexture(colors) }),                         // plain red brick (wall UVs)
    plaster: std({ color: colors.plaster, map: plasterTexture() }),
    dome: std({ color: colors.dome, roughness: 0.55, map: plasterTexture() }),
    dark: std({ color: colors.dark, roughness: 1 }),
    iron: std({ color: colors.iron, roughness: 0.5, metalness: 0.4 }),
    shutter: std({ map: louvreTexture(colors) }),
    glass: std({ color: colors.glass, roughness: 0.2, metalness: 0.3 }),
    shade: std({ color: colors.shade, roughness: 1 }),
    door: std({ color: colors.door, roughness: 0.7 }),
    lattice: std({ color: colors.plaster, map: latticeTexture(6), alphaTest: 0.5, side: THREE.DoubleSide }),
    dotLattice: std({ color: colors.plaster, map: dotLatticeTexture(), alphaTest: 0.5, side: THREE.DoubleSide }),
  };
}

/* ---------------- geometry helpers ---------------- */

/* UVs in METRES along each wall (u = along the wall, v = up), so bricks are real size on any face */
export function wallUV(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), t = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    n.subVectors(c, b).cross(t.subVectors(a, b)).normalize();
    const flat = Math.abs(n.y) > 0.7;
    t.set(n.z, 0, -n.x).normalize();
    for (let k = 0; k < 3; k++) {
      const v = [a, b, c][k];
      uv[(i + k) * 2] = flat ? v.x : v.x * t.x + v.z * t.z;
      uv[(i + k) * 2 + 1] = flat ? v.z : v.y;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/* box: width (x), height (y), depth (z); placed by its BOTTOM-CENTRE point [x, y, z] */
export function box(w, h, d, [x, y, z] = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y + h / 2, z);
  return g;
}

/* cylinder placed by its bottom centre */
export function cylinder(rTop, rBottom, h, [x, y, z] = [0, 0, 0], seg = 16) {
  const g = new THREE.CylinderGeometry(rTop, rBottom, h, segsFor(seg, 5), 1, false);
  g.translate(x, y + h / 2, z);
  return g;
}

/* a flat 2D outline (list of [x, y]) → THREE.Shape (with optional holes) */
export function shape(points, holes = []) {
  const s = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return s;
}

/* extrude a front-view outline towards the viewer: from z0 to z0 + depth */
export function extrude(shp, depth, z0 = 0, curveSegments = 12) {
  const g = new THREE.ExtrudeGeometry(shp, { depth, bevelEnabled: false, curveSegments: segsFor(curveSegments, 2) });
  g.translate(0, 0, z0);
  return g;
}

/* flat panel facing the viewer (for lattice / shutters): textures repeat every `cell` metres */
export function panel(w, h, [x, y, z] = [0, 0, 0], cell = 1) {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / cell, uv.getY(i) * h / cell);
  g.translate(x, y + h / 2, z);
  return g;
}

/* rectangle outline (front view) */
export const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/* --- ARCHES ---
   An arch curve from its left foot, over the top, to its right foot.
   span    : clear width at the widest point (metres)
   centreY : height of the arch centre(s) (the "springing line")
   point   : how far apart the two centres are (0 = round; bigger = more pointed)
   curl    : angle (degrees) that the curve continues BELOW the springing line:
             the horseshoe "inward curve" (0 = none)
   grow    : draws a curve this much bigger all round (for the outside of the arch ring) */
export function archCurve({ span, centreY, point = 0, curl = 0, grow = 0, segs = 24 }) {
  segs = segsFor(segs, 3);
  const e = point, R = span / 2 + e + grow, c = THREE.MathUtils.degToRad(curl);
  const apexA = Math.acos(Math.min(1, -e / R));         // angle where the left arc reaches the middle
  const pts = [];
  // left half: centre at (+e, centreY), from angle π + curl down to the apex angle
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI + c - (Math.PI + c - apexA) * (i / segs);
    pts.push([e + R * Math.cos(a), centreY + R * Math.sin(a)]);
  }
  pts[pts.length - 1][0] = 0;                            // exact apex on the centre line
  const right = pts.slice(0, -1).reverse().map(([x, y]) => [-x, y]);
  return pts.concat(right);
}

/* the opening of an arch: straight jambs from `bottom` up to the curve, then the curve */
export function archOpening(o, bottom = 0) {
  const c = archCurve(o);
  return [[c[0][0], bottom], ...c, [c[c.length - 1][0], bottom]];
}

/* the arch ring (archivolt / voussoirs): the band between the opening curve and a bigger curve */
export function archRingOutline(o, width) {
  const inner = archCurve(o), outer = archCurve({ ...o, grow: width });
  return outer.concat(inner.slice().reverse());
}

/* a slot with a round top (balustrade openings): centred at x, from y0 up to y1, w wide */
export function slot(x, y0, y1, w) {
  const arc = archCurve({ span: w, centreY: y1 - w / 2, segs: 6 }).map(([ax, ay]) => [x + ax, ay]);
  return [[x - w / 2, y0], [x + w / 2, y0], ...arc.reverse()];
}

/* scale an outline away from a point (to make a frame around a window) */
export function grow(points, [cx, cy], sx, sy = sx) {
  return points.map(([x, y]) => [cx + (x - cx) * sx, cy + (y - cy) * sy]);
}

/* cusped ("multi-foil") head, like the tower jali windows: a stepped stack of round lobes.
   w = width at the bottom, h = height, lobes = lobes per side, top = width of the top lobe */
export function cuspedOutline(w, h, { lobes = 3, top = 0.42, steps = 60 } = {}) {
  steps = segsFor(steps, 14);
  const circles = [];
  for (let i = 0; i < lobes; i++) {
    const k = i / lobes;
    const hw = w / 2 - (w / 2 - top / 2) * k;
    const r = (w / 2 - top / 2) / lobes * 0.85 + 0.04;
    const cy = h * (0.18 + 0.62 * k);
    circles.push([hw - r * 0.9, cy, r], [-(hw - r * 0.9), cy, r]);
  }
  const rt = top / 2;
  circles.push([0, h - rt, rt]);
  const half = (y) => {
    let m = y <= h * 0.18 ? w / 2 : 0;                    // straight base part
    const core = w / 2 * (1 - y / h) * 0.75;              // a tapering core, so the shape is solid
    m = Math.max(m, y < h - rt ? core : 0);
    for (const [cx, cy, r] of circles) {
      const dy = y - cy;
      if (Math.abs(dy) < r) m = Math.max(m, Math.abs(cx) + Math.sqrt(r * r - dy * dy));
    }
    return Math.min(m, w / 2);
  };
  const left = [], right = [];
  for (let i = 0; i <= steps; i++) {
    const y = (h * i) / steps;
    const m = half(y);
    if (m > 0.005) { right.push([m, y]); left.push([-m, y]); }
  }
  return right.concat(left.reverse());
}

/* a wall (front view) from x0 to x1, y0 to y1, with ONE opening cut up from its bottom edge.
   opening = polyline from its bottom-left (y = y0) round to its bottom-right (y = y0). */
export function wallOutline(x0, x1, y0, y1, opening) {
  return [[x0, y0], ...opening, [x1, y0], [x1, y1], [x0, y1]];
}

/* a column: square plinth, moulded base, slightly tapering shaft, bell capital + square abacus.
   Returns { shaft: [...geometries], capital: [...geometries] } so they can be separate parts. */
export function column({ x = 0, z = 0, y0 = 0, y1 = 2, r = 0.08, plinthH = 0.14, capH = 0.22 }) {
  const shaftTop = y1 - capH;
  const shaft = [
    box(r * 3.4, plinthH, r * 3.4, [x, y0, z]),
    lathe([[r * 1.55, y0 + plinthH], [r * 1.55, y0 + plinthH + 0.03], [r * 1.25, y0 + plinthH + 0.07], [r * 1.25, y0 + plinthH + 0.09],
      [r, y0 + plinthH + 0.12], [r * 0.9, shaftTop - 0.05], [r * 1.12, shaftTop - 0.04], [r * 1.12, shaftTop], [r * 0.95, shaftTop + 0.005]], 14, [x, 0, z]),
  ];
  const capital = [
    lathe([[r * 0.95, shaftTop], [r * 1.05, shaftTop + capH * 0.25], [r * 1.5, shaftTop + capH * 0.6], [r * 1.85, y1 - capH * 0.22], [r * 1.85, y1 - capH * 0.2], [0, y1 - capH * 0.2]], 14, [x, 0, z]),
    box(r * 4, capH * 0.22, r * 4, [x, y1 - capH * 0.22, z]),
  ];
  return { shaft, capital };
}

/* verandah balustrade: a solid low panel with round-topped slots + a top rail */
export function balustrade(x0, x1, { y0 = 0, h = 0.8, depth = 0.14, z = 0, slotW = 0.09, spacing = 0.2, rail = 0.07 } = {}) {
  const n = Math.max(1, Math.floor((x1 - x0 - 0.1) / spacing));
  const start = (x0 + x1) / 2 - ((n - 1) * spacing) / 2;
  const slots = [];
  for (let i = 0; i < n; i++) slots.push(slot(start + i * spacing, y0 + 0.14, y0 + h - rail - 0.1, slotW));
  return [
    extrude(shape(rect(x0, y0, x1, y0 + h - rail), slots), depth, z - depth / 2),
    box(x1 - x0 + 0.04, rail, depth + 0.08, [(x0 + x1) / 2, y0 + h - rail, z]),
  ];
}

/* --- PLAN PATHS (seen from above, [x, z]) --- */
export function octPath(rFlat, cx = 0, cz = 0) {
  const R = rFlat / Math.cos(Math.PI / 8), pts = [];
  for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + (k * Math.PI) / 4; pts.push([cx + R * Math.cos(a), cz + R * Math.sin(a)]); }
  return pts;
}
export const rectPath = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

/* MOULDING sweep: runs a profile around a closed plan path (octagon, rectangle…).
   profile = list of [out, y]: how far OUT from the path (metres) at each height, bottom → top.
   Corners are mitred, so cornices, plinths and string courses wrap neatly. */
export function sweep(path, profile, { capTop = true, capBottom = false, skip = [] } = {}) {
  const n = path.length, cxz = path.reduce((s, p) => [s[0] + p[0] / n, s[1] + p[1] / n], [0, 0]);
  // outward normal of each edge
  const en = path.map((p, i) => {
    const q = path[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
    let nx = dz / L, nz = -dx / L;
    const mx = (p[0] + q[0]) / 2 - cxz[0], mz = (p[1] + q[1]) / 2 - cxz[1];
    if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
    return [nx, nz];
  });
  // mitre vector at each corner
  const mit = path.map((_, i) => {
    const a = en[(i - 1 + n) % n], b = en[i], d = 1 + a[0] * b[0] + a[1] * b[1];
    return [(a[0] + b[0]) / d, (a[1] + b[1]) / d];
  });
  const ring = ([o, y]) => path.map((p, i) => new THREE.Vector3(p[0] + mit[i][0] * o, y, p[1] + mit[i][1] * o));
  const rings = profile.map(ring), pos = [];
  const tri = (a, b, c, want) => {
    const nrm = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a));
    if (nrm.dot(want) < 0) pos.push(a, c, b); else pos.push(a, b, c);
  };
  for (let k = 0; k < profile.length - 1; k++) {
    const [o0, y0] = profile[k], [o1, y1] = profile[k + 1];
    const no = y1 - y0, ny = -(o1 - o0);                  // outward normal of this profile step
    if (Math.abs(no) < 1e-9 && Math.abs(ny) < 1e-9) continue;
    for (let i = 0; i < n; i++) {
      if (skip.includes(i)) continue;                     // leave this side out (e.g. inside a verandah)
      const j = (i + 1) % n, want = new THREE.Vector3(en[i][0] * no, ny, en[i][1] * no);
      tri(rings[k][i], rings[k][j], rings[k + 1][j], want);
      tri(rings[k][i], rings[k + 1][j], rings[k + 1][i], want);
    }
  }
  const cap = (r, up) => {
    const flat = r.map((v) => new THREE.Vector2(v.x, v.z));
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat, []))
      tri(r[a], r[b], r[c], new THREE.Vector3(0, up ? 1 : -1, 0));
  };
  if (capTop) cap(rings[rings.length - 1], true);
  if (capBottom) cap(rings[0], false);
  const g = new THREE.BufferGeometry().setFromPoints(pos);
  g.computeVertexNormals();
  return wallUV(g);
}

/* LATHE: turns a side profile [[radius, y], …] (bottom → top) around the vertical axis */
export function lathe(profile, segs = 32, [x, y, z] = [0, 0, 0]) {
  const g = new THREE.LatheGeometry(profile.map(([r, yy]) => new THREE.Vector2(Math.max(r, 0), yy)), segsFor(segs, 6));
  g.translate(x, y, z);
  return g;
}

/* smooth curve through a few measured points (Catmull-Rom), for domes */
export function smoothProfile(points, samples = 40) {
  const curve = new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)));
  return curve.getSpacedPoints(segsFor(samples, 8)).map((v) => [v.x, v.y]);
}

/* a rounded "cushion" ring for finials: bulges from rNeck out to r and back, between y0 and y1 */
export function cushion(r, y0, y1, rNeck, segs = 10) {
  segs = segsFor(segs, 3);
  const pts = [];
  for (let i = 0; i <= segs; i++) {
    const a = -Math.PI / 2 + (Math.PI * i) / segs;
    pts.push([rNeck + (r - rNeck) * Math.cos(a), (y0 + y1) / 2 + ((y1 - y0) / 2) * Math.sin(a)]);
  }
  return pts;
}

/* rotate a geometry around the vertical axis, then move it */
export function place(geo, { rotY = 0, rotX = 0, rotZ = 0, at = [0, 0, 0], scale = null } = {}) {
  if (scale) geo.scale(...scale);
  if (rotX) geo.rotateX(rotX);
  if (rotZ) geo.rotateZ(rotZ);
  if (rotY) geo.rotateY(rotY);
  geo.translate(...at);
  return geo;
}

/* ---------------- ModelBuilder: named parts ---------------- */
/* Usage:
     const M = new ModelBuilder(mats);
     M.add("drum", "dome", someGeometry);          // part "drum", material "dome"
     M.add("pierLeft/chhatri/roof", "plaster", g); // nested parts with "/"
     return M.build("Dome");
   Each part becomes a Group (named), holding ONE merged mesh per material. */
export class ModelBuilder {
  constructor(mats) { this.mats = mats; this.parts = new Map(); this.order = []; }
  add(part, mat, ...geos) {
    if (!this.parts.has(part)) { this.parts.set(part, new Map()); this.order.push(part); }
    const m = this.parts.get(part);
    if (!m.has(mat)) m.set(mat, []);
    for (const g of geos.flat()) if (g) m.get(mat).push(g);
    return this;
  }
  build(name) {
    const root = new THREE.Group(); root.name = name;
    const groups = new Map([["", root]]);
    const groupFor = (path) => {
      if (groups.has(path)) return groups.get(path);
      const i = path.lastIndexOf("/"), parent = groupFor(i < 0 ? "" : path.slice(0, i));
      const g = new THREE.Group(); g.name = i < 0 ? path : path.slice(i + 1);
      g.userData.part = path; parent.add(g); groups.set(path, g);
      return g;
    };
    for (const part of this.order) {
      const grp = groupFor(part);
      for (const [mat, list] of this.parts.get(part)) {
        const geos = list.map((g) => {
          let q = g.index ? g.toNonIndexed() : g;
          if (!q.attributes.uv || mat === "banded" || mat === "brick") q = wallUV(q);
          if (!q.attributes.normal) q.computeVertexNormals();
          for (const k of Object.keys(q.attributes)) if (!["position", "normal", "uv"].includes(k)) q.deleteAttribute(k);
          q.morphAttributes = {};
          return q;
        });
        const merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
        merged.computeBoundingBox(); merged.computeBoundingSphere();
        const mesh = new THREE.Mesh(merged, this.mats[mat]);
        mesh.name = `${grp.name}:${mat}`;
        grp.add(mesh);
      }
    }
    return root;
  }
}

/* the walls that should get metre UVs (bricks): call on extrudes / boxes before adding */
export const W = wallUV;

/* regular red/white bands: red brick `brickH` tall every `period` metres from `start` up to `end` */
export function regularBands(start, end, period = 0.86, brickH = 0.42) {
  const out = [];
  for (let y = start; y + 0.05 < end; y += period) out.push([y, Math.min(y + brickH, end)]);
  return out;
}

/* count triangles + meshes (for the phone budget) */
export function stats(obj) {
  let tris = 0, meshes = 0;
  obj.traverse((o) => { if (o.isMesh) { meshes++; const g = o.geometry; tris += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return { triangles: Math.round(tris), meshes };
}

/* MIRROR a built model left ↔ right (x → −x), e.g. the left corner tower is a mirror copy of the
   right one. Flips every mesh's geometry and fixes the triangle order, so faces still point outwards. */
export function mirrorX(object) {
  object.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry;
    g.scale(-1, 1, 1);                                     // positions + normals
    if (g.index) {
      const a = g.index.array;
      for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
      g.index.needsUpdate = true;
    } else {
      for (const attr of Object.values(g.attributes)) {
        const a = attr.array, n = attr.itemSize;
        for (let i = 0; i < attr.count; i += 3) for (let k = 0; k < n; k++) {
          const p = (i + 1) * n + k, q = (i + 2) * n + k, t = a[p]; a[p] = a[q]; a[q] = t;
        }
        attr.needsUpdate = true;
      }
    }
    g.computeBoundingBox(); g.computeBoundingSphere();
  });
  return object;
}
