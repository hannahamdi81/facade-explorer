/* =========================================================
   POP-UP BUILDING (E3): the part of the museum that stands in the pop-up box after the card scan.
   Real 3D geometry, made from the SAME models as the facade (tower, dome, pilaster, arches), light version,
   in the pop-up colours: maroon + cream bands, dark blue domes, details and thin outlines.
     section "A" = entrance bay → right tower (all bays, like the card)
     section "B" = right tower + dome with the nearest bays only (outer wing + pinnacle bay)
   Nothing is stretched or squeezed: x and y are real metres. Only the DEPTH is staged for the pop-up:
   the tower and the entrance bay are moved forward as whole blocks (towerOut / entranceOut) and
   plain banded side walls join them to the wing behind. This is NOT the real plan.
   Everything is merged: 1 solid mesh + 3 small see-through meshes + the outlines.
   Explore and Animate do not use this file.
   ========================================================= */
import * as THREE from "three";
import {
  ModelBuilder, makeMaterials, box, sweep, rectPath, panel, withDetail, latticeTexture, dotLatticeTexture,
} from "./common.js";
import * as Facade from "./facade.js";
import * as Tower from "./tower.js";
import * as Dome from "./dome.js";
import * as Pilaster from "./pilaster.js";
import * as Horseshoe from "./arch-horseshoe.js";
import * as Pointed from "./arch-pointed.js";
import * as Rounded from "./arch-rounded.js";

export const VERSION = "v1";

export const COLOURS = { maroon: "#7B1E1E", cream: "#FBF6EC", blue: "#1B2A52" };

/* the building's colours: brick + band = the stripes, dome, tip = finials + spires, roof, open = openings in shadow,
   iron = gates + shutters, door, line = thin outlines */
export const PALETTES = {
  1: { name: "Maroon + dark blue", brick: "#7B1E1E", band: "#FBF6EC", dome: "#1B2A52", tip: "#1B2A52", roof: "#1B2A52", open: "#1B2A52", iron: "#1B2A52", door: "#7B1E1E", line: "#1B2A52" },
  2: { name: "Like your card", brick: "#7E2A26", band: "#FBF6EC", dome: "#FBF6EC", tip: "#FBF6EC", roof: "#CBD3E4", open: "#1E2A4A", iron: "#1E2A4A", door: "#7E2A26", line: "#1E2A4A" },
  3: { name: "Brick red + soft blue", brick: "#B23B2C", band: "#FBF6EC", dome: "#4A6298", tip: "#34497A", roof: "#7F92BC", open: "#26355F", iron: "#34497A", door: "#B23B2C", line: "#26355F" },
  4: { name: "Maroon + songket gold", brick: "#7B1E1E", band: "#FBF1DC", dome: "#D9A23F", tip: "#B9822A", roof: "#1B2A52", open: "#1B2A52", iron: "#1B2A52", door: "#B9822A", line: "#3A2130" },
};

/* ====== EDIT HERE (metres) ====== */
export const SECTIONS = {
  A: { from: "entrance", x0: -6.75, x1: 38.83, towerOut: 9.8, entranceOut: 7.2, detail: 0.28, towerDetail: 0.3 },
  B: { from: "pinnacle", x0: 15.8, x1: 38.83, towerOut: 5.4, entranceOut: 0, detail: 0.34, towerDetail: 0.42 },
};
const ROOF_BACK = -6;           // the roof is only built up to its ridge (the back is never seen)

/* which colour each part gets. "striped" = brick / band by height */
function paint(part, mat) {
  if (mat === "banded") return "striped";
  if (mat === "brick") return "brick";
  if (mat === "door") return "door";
  if (mat === "roof") return "roof";
  if (/serratedParapet|drum|^base$/.test(part)) return "band";
  if (mat === "plaster" || /lattice|slots|Lattice/.test(mat)) return /finial/i.test(part) ? "tip" : "band";
  if (mat === "dome") return /finial|spire/i.test(part) ? "tip" : "dome";
  return /iron|shutter/.test(mat) ? "iron" : "open";
}
const NO_LINES = /^(iron|lattice|dotLattice|slots|shade)$/;

/* collects many small geometries into one */
function makeSink() { return { pos: [], nor: [], uv: [], col: [], band: [], n: 0 }; }
function sinkGeometry(s) {
  const g = new THREE.BufferGeometry(), join = (list, k) => { const a = new Float32Array(s.n * k); let o = 0; for (const x of list) { a.set(x, o); o += x.length; } return a; };
  g.setAttribute("position", new THREE.BufferAttribute(join(s.pos, 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(join(s.nor, 3), 3));
  g.setAttribute("uv", new THREE.BufferAttribute(join(s.uv, 2), 2));
  g.setAttribute("color", new THREE.BufferAttribute(join(s.col, 3), 3));
  g.setAttribute("aBand", new THREE.BufferAttribute(join(s.band, 1), 1));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

export async function buildSection(id = "A", pause = async () => {}, colours = PALETTES[1]) {
  const S = SECTIONS[id], F = Facade.PARAMS, ff = F.firstFloor, T = F.wall;
  const rgb = Object.fromEntries(Object.entries(colours).filter(([k]) => k !== "name").map(([k, c]) => [k, new THREE.Color(c).toArray()]));
  const sinks = { solid: makeSink(), slots: makeSink(), lattice: makeSink(), dotLattice: makeSink() };
  const rim = makeSink(), rimCol = new THREE.Color(colours.line).toArray();   // thin outline round the domes (they have no hard edges to draw)
  const linePos = [], pieces = [];
  const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3();

  /* adds a built model at a place. Triangles that face straight back are left out: they can never be seen. */
  function add(name, model, [x, y, z], { skip = [] } = {}) {
    const bb = new THREE.Box3(); let tris = 0;
    model.traverse((o) => {
      if (!o.isMesh) return;
      const part = (o.parent && o.parent.userData.part) || "", mat = o.name.split(":").pop();
      if (skip.some((k) => part === k || part.startsWith(k + "/"))) return;
      const g = o.geometry, P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array;
      const s = sinks[mat] || sinks.solid, c = paint(part, mat), col = rgb[c === "striped" ? "brick" : c];
      const count = P.length / 3, p = new Float32Array(P.length), n = new Float32Array(P.length), u = new Float32Array(count * 2), cc = new Float32Array(P.length), b = new Float32Array(count);
      let k = 0;
      for (let i = 0; i < count; i += 3) {
        va.fromArray(P, i * 3); vb.fromArray(P, i * 3 + 3); vc.fromArray(P, i * 3 + 6);
        vb.sub(va); vc.sub(va); vb.cross(vc);
        const L = vb.length(); if (L < 1e-9) continue;
        if (s === sinks.solid && vb.z / L < -0.9) continue;
        for (let j = 0; j < 3; j++, k++) {
          const q = (i + j) * 3;
          p[k * 3] = P[q] + x; p[k * 3 + 1] = P[q + 1] + y; p[k * 3 + 2] = P[q + 2] + z;
          n[k * 3] = N[q]; n[k * 3 + 1] = N[q + 1]; n[k * 3 + 2] = N[q + 2];
          u[k * 2] = U[(i + j) * 2]; u[k * 2 + 1] = U[(i + j) * 2 + 1];
          cc.set(col, k * 3); b[k] = c === "striped" ? 1 : 0;
        }
      }
      s.pos.push(p.subarray(0, k * 3)); s.nor.push(n.subarray(0, k * 3)); s.uv.push(u.subarray(0, k * 2)); s.col.push(cc.subarray(0, k * 3)); s.band.push(b.subarray(0, k)); s.n += k; tris += k / 3;
      if (mat === "dome" && /onionDome|chhatri\/dome/.test(part)) {              // the dome again, a little fatter and inside out = its outline
        const o = /chhatri/.test(part) ? 0.07 : 0.1, rp = new Float32Array(P.length), rc = new Float32Array(P.length);
        for (let i = 0; i < count; i++) {
          const q = i * 3, d = (i - i % 3 + [0, 2, 1][i % 3]) * 3;
          rp[d] = P[q] + N[q] * o + x; rp[d + 1] = P[q + 1] + N[q + 1] * o + y; rp[d + 2] = P[q + 2] + N[q + 2] * o + z; rc.set(rimCol, q);
        }
        rim.pos.push(rp); rim.nor.push(new Float32Array(P.length)); rim.uv.push(new Float32Array(count * 2)); rim.col.push(rc); rim.band.push(new Float32Array(count)); rim.n += count;
      }
      g.computeBoundingBox(); bb.union(g.boundingBox.clone().translate(va.set(x, y, z)));
      if (!NO_LINES.test(mat)) {
        const e = new THREE.EdgesGeometry(g, 40), E = e.attributes.position.array, l = new Float32Array(E.length);
        for (let i = 0; i < E.length; i += 3) { l[i] = E[i] + x; l[i + 1] = E[i + 1] + y; l[i + 2] = E[i + 2] + z; }
        linePos.push(l); e.dispose();
      }
    });
    pieces.push({ name, triangles: tris, min: bb.min.toArray(), max: bb.max.toArray() });
  }
  const lite = (mod, params, d = S.detail) => withDetail(d, () => mod.build(params));

  // ---- tower + dome, moved forward as one block ----
  const zc = F.towerForward - Tower.PARAMS.acrossFlats / 2, zt = zc + S.towerOut;
  add("tower", lite(Tower, Tower.PARAMS, S.towerDetail), [F.towerX, 0, zt]);
  await pause();
  add("dome", lite(Dome, Dome.PARAMS, S.towerDetail), [F.towerX, Dome.PARAMS.base, zt]);
  await pause();

  // ---- the arcades (same bays and sizes as the facade, right half) ----
  const towerW = F.towerX - Tower.PARAMS.acrossFlats / 2, SKIP = { skip: ["plinth", "stringCourse"] }, openings = [];
  const outerBay = (towerW - F.outerStart) / F.outerBays, hsFoot = Facade.footOf(Horseshoe.PARAMS.arch);
  const hs = lite(Horseshoe, { ...Horseshoe.PARAMS, pierWidth: outerBay / 2 - hsFoot });
  const rd = Rounded.PARAMS, rounded = lite(Rounded, { ...rd, pierWidth: outerBay / 2 - Facade.footOf(rd.arch) - rd.ring });
  for (let i = 0; i < F.outerBays; i++) {
    const x = F.outerStart + outerBay * (i + 0.5);
    add(`horseshoe${i + 1}`, hs, [x, 0, 0], SKIP); add(`rounded${i + 1}`, rounded, [x, ff, 0]);
    openings.push([x - hsFoot, x + hsFoot]);
  }
  await pause();
  if (S.from === "entrance") {
    const w = F.centralEnd - F.pilasterEdge, a = F.centralHorseshoe.arch, foot = Facade.footOf(a);
    const hc = lite(Horseshoe, { ...Horseshoe.PARAMS, arch: a, pierWidth: w / 6 - foot });
    for (let i = 0; i < 3; i++) { const x = F.pilasterEdge + (w / 3) * (i + 0.5); add(`centralHorseshoe${i + 1}`, hc, [x, 0, 0], SKIP); openings.push([x - foot, x + foot]); }
    const pt = lite(Pointed, { ...Pointed.PARAMS, bayWidth: w / 2 / Pointed.PARAMS.bays, endPier: 0 });
    for (let i = 0; i < 2; i++) add(`pointed${i + 1}`, pt, [F.pilasterEdge + (w / 2) * (i + 0.5), ff, 0]);
    await pause();
    add("entrance", lite(Pilaster, Pilaster.PARAMS), [0, 0, S.entranceOut]);
    await pause();
  }

  // ---- parts made here: pinnacle bay, walls, mouldings, corridor, parapet, roof, side walls ----
  const mats = makeMaterials();                   // only their names are used (colours come from paint())
  mats.slots = mats.plaster; mats.roof = mats.dark;   // (the part keeps its own material name)
  withDetail(S.detail, () => {
    const Mp = new ModelBuilder(mats), pinC = (F.outerStart + F.centralEnd) / 2;
    Facade.buildPinnacle(Mp, F, pinC, F.outerStart - F.centralEnd);
    add("pinnacle", Mp.build("pinnacle"), [0, 0, 0]);
    const tw = F.pinnacle.twin, tx = tw.span / 2 + tw.gap / 2;
    openings.push([pinC - tx - tw.span / 2, pinC - tx + tw.span / 2], [pinC + tx - tw.span / 2, pinC + tx + tw.span / 2]);
  });
  const M = new ModelBuilder(mats);
  const lo = S.from === "entrance" ? F.pilasterEdge - 0.6 : F.centralEnd, hi = 37.2, w = hi - lo, m = (lo + hi) / 2;
  const top = ff + Pointed.PARAMS.wallTop, back = -3.4;
  M.add("wall", "banded", box(w, F.cornice[0] - top, T, [m, top, -T / 2]), box(hi - towerW, F.cornice[0], T, [(hi + towerW) / 2, 0, -T / 2]));
  M.add("mouldings", "plaster", sweep(rectPath(lo, -T, hi, 0), [[0, F.stringCourse[0]], [0.06, F.stringCourse[0] + 0.05], [0.12, F.stringCourse[1] - 0.04], [0.12, F.stringCourse[1]], [0, F.stringCourse[1]]]));
  const [c0, c1] = F.cornice, o = F.corniceOut;
  M.add("mouldings", "plaster", sweep(rectPath(lo, back, hi, 0), [[0, c0], [o * 0.3, c0 + 0.08], [o * 0.3, c0 + 0.3], [o * 0.6, c0 + 0.38], [o * 0.6, c0 + 0.6], [o, c0 + 0.7], [o, c1], [0, c1]]));
  let cur = lo;
  for (const [a, b] of [...openings.sort((p, q) => p[0] - q[0]), [hi, hi]]) {
    if (a - cur > 0.05) M.add("plinth", "plaster", sweep(rectPath(cur, -T, a, 0), [[0.08, 0], [0.08, 0.22], [0.05, 0.28], [0.05, F.floor + 0.3], [0, F.floor + 0.4]]));
    if (b > a) M.add("plinth", "plaster", box(b - a, F.floor, T, [(a + b) / 2, 0, -T / 2]));
    cur = Math.max(cur, b);
  }
  // verandah: floors, back walls (in shadow, dark blue), plain end walls
  const cz = (back - T) / 2, cd = -T - back;
  M.add("corridor", "plaster", box(w, 0.12, cd, [m, F.floor - 0.12, cz]), box(w, 0.12, cd, [m, ff - 0.12, cz]));
  M.add("corridor", "shade", box(w, F.cornice[0], 0.3, [m, 0, back - 0.15]), box(w, 0.3, cd, [m, ff - 0.42, cz]));
  M.add("ends", "banded", box(0.3, F.cornice[0], cd + T, [lo + 0.15, 0, back / 2]), box(0.3, F.cornice[0], cd + T, [hi - 0.15, 0, back / 2]));
  // balustrade parapet (not over the pinnacle bay), posts, front slope of the roof
  const runs = [[F.outerStart - 0.05, hi - 0.2]]; if (S.from === "entrance") runs.push([F.pilasterEdge + 0.3, F.centralEnd + 0.05]);
  for (const [a, b] of runs) {
    const n = Math.max(1, Math.round((b - a) / 3.3)), x = (i) => a + (b - a) * i / n;
    for (let i = 0; i < n; i++) {
      M.add("parapet", "slots", Facade.slotPanel(x(i) + 0.2, x(i + 1) - 0.2, c1, F.parapetTop - 0.08, -0.15, 0.2));
      M.add("parapet", "plaster", box(x(i + 1) - x(i) - 0.36, 0.08, 0.28, [(x(i) + x(i + 1)) / 2, F.parapetTop - 0.08, -0.15]));
    }
    for (let i = 0; i <= n; i++) M.add("parapet", "plaster", box(0.4, F.parapetTop - c1 + 0.1, 0.4, [x(i), c1, -0.15]), box(0.5, 0.12, 0.5, [x(i), F.parapetTop + 0.1, -0.15]));
  }
  {
    const y0 = c1, y1 = F.ridge, z0 = -0.6, z1 = ROOF_BACK, s = new THREE.Shape([[z0, y0], [z0, F.parapetTop - 0.3], [z1, y1], [z1, y0]].map(([a, b]) => new THREE.Vector2(-a, b)));
    M.add("roof", "roof", new THREE.ExtrudeGeometry(s, { depth: w - 0.4, bevelEnabled: false }).rotateY(Math.PI / 2).translate(lo + 0.2, 0, 0));
  }
  // plain side walls that join the forward blocks to the wing behind (pop-up staging)
  const join = (xa, xb, zFront, y1) => {
    M.add("joins", "banded", box(xb - xa, y1, zFront, [(xa + xb) / 2, 0, zFront / 2]));
    M.add("joins", "plaster", sweep(rectPath(xa, -0.1, xb, zFront), [[0, y1], [0.2, y1 + 0.3], [0.2, y1 + 0.55], [0, y1 + 0.55]]),
      sweep(rectPath(xa, -0.1, xb, zFront), [[0, F.stringCourse[0]], [0.1, F.stringCourse[0] + 0.05], [0.1, F.stringCourse[1]], [0, F.stringCourse[1]]]),
      sweep(rectPath(xa, -0.1, xb, zFront), [[0.08, 0], [0.08, 0.6], [0, 0.8]]));
  };
  if (zt > 0) join(F.towerX - 1.9, F.towerX + 1.9, zt, F.cornice[0]);
  if (S.entranceOut) join(-5.2, F.pilasterEdge - 0.05, S.entranceOut - 2.3, F.cornice[0]);
  add("wing", M.build("wing"), [0, 0, 0]);
  await pause();

  const lines = new THREE.BufferGeometry();
  { let n = 0; for (const l of linePos) n += l.length; const a = new Float32Array(n); let k = 0; for (const l of linePos) { a.set(l, k); k += l.length; } lines.setAttribute("position", new THREE.BufferAttribute(a, 3)); }
  return {
    id, x0: S.x0, x1: S.x1, height: Dome.PARAMS.spire.top, bands: F.bands, pieces,
    solid: sinkGeometry(sinks.solid), rim: sinkGeometry(rim), lines,
    cutouts: [["slots", Facade.slotTexture], ["lattice", () => latticeTexture(6)], ["dotLattice", dotLatticeTexture]].filter(([k]) => sinks[k].n).map(([k, t]) => ({ name: k, geometry: sinkGeometry(sinks[k]), texture: t() })),
    tower: { x: F.towerX, z: zt, r: Tower.PARAMS.acrossFlats / 2 + Tower.PARAMS.topCorniceOut },
    entrance: S.from === "entrance" ? { x: 0, z: S.entranceOut + 1.1, w: 13.4, height: Pilaster.PARAMS.chhatri.finialTop } : null,
  };
}
