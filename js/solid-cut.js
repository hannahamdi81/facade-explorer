/* =========================================================
   SOLID CUTS for Animate (F2): pieces that look like real blocks.
   - clipTriangles: every triangle is cut EXACTLY at flat planes
     (positions, normals and UVs are interpolated), so a cut edge is
     a clean straight line instead of a jagged "torn paper" edge.
   - components: which triangles belong to the same separate solid.
   - capPiece: finds every open outline of a piece (a cut, or an open
     end of a lathe / moulding) and closes it with a flat "lid" (cap),
     with the right holes (a cut through a tube → a ring-shaped lid).
     Lids face outwards. They are only shown while the parts are apart.
   Everything here runs ONCE per model (the results are cached).
   Units: model metres.
   ========================================================= */
import * as THREE from "three";

const ATTRS = ["position", "normal", "uv"];
const WELD = 1e4;                                  // weld points closer than 0.1 mm
const keyOf = (x, y, z) => `${Math.round(x * WELD)},${Math.round(y * WELD)},${Math.round(z * WELD)}`;

/* a vertex = { position: [x,y,z], normal: [...], uv: [...] } (only the attributes the geometry has) */
function vertexOf(geo, i) {
  const v = {};
  for (const n of ATTRS) {
    const a = geo.attributes[n]; if (!a) continue;
    v[n] = Array.from(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize));
  }
  return v;
}
/* the point on edge a–b at the plane. The two ends are always taken in the same (sorted) order,
   so the two triangles sharing an edge get exactly the same new point (no cracks). */
function lerpVertex(a, b, da, db) {
  const swap = keyOf(...a.position) > keyOf(...b.position);
  if (swap) { [a, b] = [b, a]; [da, db] = [db, da]; }
  const t = da / (da - db), v = {};
  for (const n of Object.keys(a)) v[n] = a[n].map((x, k) => x + (b[n][k] - x) * t);
  if (v.normal) { const L = Math.hypot(...v.normal) || 1; v.normal = v.normal.map((x) => x / L); }
  return v;
}
const dist = (pl, p) => pl.normal.x * p[0] + pl.normal.y * p[1] + pl.normal.z * p[2] + pl.constant;

/* split one convex polygon (list of vertices) by a plane → [front, back] polygons (either may be empty) */
function splitPolygon(poly, pl) {
  const EPS = 1e-7, d = poly.map((v) => dist(pl, v.position));
  if (d.every((x) => x >= -EPS)) return [poly, []];
  if (d.every((x) => x <= EPS)) return [[], poly];
  const f = [], b = [];
  for (let i = 0; i < poly.length; i++) {
    const j = (i + 1) % poly.length, vi = poly[i], vj = poly[j], di = d[i], dj = d[j];
    if (di >= -EPS) f.push(vi);
    if (di <= EPS) b.push(vi);
    if ((di > EPS && dj < -EPS) || (di < -EPS && dj > EPS)) { const v = lerpVertex(vi, vj, di, dj); f.push(v); b.push(v); }
  }
  return [f.length >= 3 ? f : [], b.length >= 3 ? b : []];
}

/* cut the triangles `tris` (indices) of a non-indexed geometry by all `planes`;
   returns the fragments as triangles: [{ verts: [v0, v1, v2], centroid: [x,y,z] }] */
export function clipTriangles(geo, tris, planes) {
  const out = [];
  for (const t of tris) {
    let polys = [[vertexOf(geo, t * 3), vertexOf(geo, t * 3 + 1), vertexOf(geo, t * 3 + 2)]];
    for (const pl of planes) {
      const next = [];
      for (const p of polys) for (const q of splitPolygon(p, pl)) if (q.length) next.push(q);
      polys = next;
    }
    for (const p of polys) for (let k = 1; k < p.length - 1; k++) {
      const verts = [p[0], p[k], p[k + 1]];
      const c = [0, 1, 2].map((i) => (verts[0].position[i] + verts[1].position[i] + verts[2].position[i]) / 3);
      out.push({ verts, centroid: c });
    }
  }
  return out;
}

/* triangles → a BufferGeometry with the same attributes as `like` */
export function geometryFromTris(tris, like) {
  const g = new THREE.BufferGeometry();
  for (const n of ATTRS) {
    const a = like.attributes[n]; if (!a) continue;
    const arr = new Float32Array(tris.length * 3 * a.itemSize);
    let o = 0;
    for (const t of tris) for (const v of t.verts) { arr.set(v[n], o); o += a.itemSize; }
    g.setAttribute(n, new THREE.BufferAttribute(arr, a.itemSize));
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/* separate solids: label every triangle of every mesh with its connected-component number
   (triangles sharing a point belong together). meshes = [{ geometry }] → [Int32Array per mesh] */
export function components(meshes) {
  const ids = new Map(), parent = [];
  const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const vid = (k) => { if (!ids.has(k)) { ids.set(k, parent.length); parent.push(parent.length); } return ids.get(k); };
  const triV = meshes.map((m) => {
    const a = m.geometry.attributes.position.array, n = a.length / 9, out = new Int32Array(n * 3);
    for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) { const i = t * 9 + k * 3; out[t * 3 + k] = vid(keyOf(a[i], a[i + 1], a[i + 2])); }
    for (let t = 0; t < n; t++) { const r = find(out[t * 3]); parent[find(out[t * 3 + 1])] = r; parent[find(out[t * 3 + 2])] = find(out[t * 3]); }
    return out;
  });
  return triV.map((tv) => { const c = new Int32Array(tv.length / 3); for (let t = 0; t < c.length; t++) c[t] = find(tv[t * 3]); return c; });
}

/* ---------- lids ---------- */
function newell(pts) {
  const n = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const L = Math.hypot(...n);
  return { n: L > 0 ? n.map((x) => x / L) : [0, 0, 1], area: L / 2 };
}
function inside2(pt, poly) {
  let inn = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) inn = !inn;
  }
  return inn;
}

/* meshes = [{ geometry, matrix (to piece space) }]. Returns { caps: [{ geometry, mesh: index }], loops, skipped }
   skipped = open outlines that are not flat (left open: a lid there would look wrong). */
export function capPiece(meshes) {
  const pos = new Map(), pts = [];
  const v = new THREE.Vector3();
  const id = (x, y, z) => { const k = keyOf(x, y, z); if (!pos.has(k)) { pos.set(k, pts.length); pts.push([x, y, z]); } return pos.get(k); };
  const half = new Map();                          // "a,b" → mesh index (directed edge a→b of a triangle)
  const count = new Map();                         // undirected edge → uses
  meshes.forEach((m, mi) => {
    const a = m.geometry.attributes.position, ix = [];
    for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); if (m.matrix) v.applyMatrix4(m.matrix); ix.push(id(v.x, v.y, v.z)); }
    for (let i = 0; i < ix.length; i += 3) for (const [p, q] of [[0, 1], [1, 2], [2, 0]]) {
      const s = ix[i + p], e = ix[i + q]; if (s === e) continue;
      half.set(`${s},${e}`, mi);
      const k = s < e ? `${s},${e}` : `${e},${s}`;
      count.set(k, (count.get(k) || 0) + 1);
    }
  });
  // open edges (used once), as directed edges
  let open = [];
  for (const [k, c] of count) {
    if (c !== 1) continue;
    const [s, e] = k.split(",").map(Number);
    const fwd = half.has(`${s},${e}`) ? [s, e] : [e, s];
    open.push({ s: fwd[0], e: fwd[1], mesh: half.get(`${fwd[0]},${fwd[1]}`) });
  }
  // T-JUNCTIONS: a long open edge with other open-edge points lying on it is split at those points;
  // then pieces that run both ways (a→b and b→a) cancel out: they are not real gaps
  if (open.length && open.length < 6000) {
    const vs = [...new Set(open.flatMap((o) => [o.s, o.e]))];
    const split = [];
    for (const o of open) {
      const A = pts[o.s], B = pts[o.e], d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
      const on = [];
      for (const vi of vs) {
        if (vi === o.s || vi === o.e) continue;
        const P = pts[vi], t = ((P[0] - A[0]) * d[0] + (P[1] - A[1]) * d[1] + (P[2] - A[2]) * d[2]) / L2;
        if (t <= 1e-6 || t >= 1 - 1e-6) continue;
        if (Math.hypot(A[0] + d[0] * t - P[0], A[1] + d[1] * t - P[1], A[2] + d[2] * t - P[2]) < 2e-4) on.push([t, vi]);
      }
      on.sort((a, b) => a[0] - b[0]);
      const chain = [o.s, ...on.map((x) => x[1]), o.e];
      for (let i = 0; i < chain.length - 1; i++) split.push({ s: chain[i], e: chain[i + 1], mesh: o.mesh });
    }
    const bag = new Map();
    for (const o of split) {
      const back = `${o.e},${o.s}`;
      if (bag.get(back) && bag.get(back).length) bag.get(back).pop();
      else { const k = `${o.s},${o.e}`; if (!bag.has(k)) bag.set(k, []); bag.get(k).push(o); }
    }
    open = [...bag.values()].flat();
  }
  // → chains of directed edges
  const out = new Map();
  for (const o of open) {
    if (!out.has(o.s)) out.set(o.s, []);
    out.get(o.s).push({ to: o.e, mesh: o.mesh });
  }
  const loops = [];
  for (const start of [...out.keys()]) {
    while (out.get(start) && out.get(start).length) {
      const loop = [], votes = new Map();
      let cur = start, guard = 0;
      do {
        const list = out.get(cur); if (!list || !list.length) break;
        const ed = list.pop(); loop.push(cur); votes.set(ed.mesh, (votes.get(ed.mesh) || 0) + 1); cur = ed.to;
      } while (cur !== start && ++guard < 100000);
      if (cur === start && loop.length >= 3) loops.push({ ids: loop, mesh: [...votes].sort((a, b) => b[1] - a[1])[0][0] });
    }
  }
  // the lid runs the other way round (it continues the surface)
  const info = loops.map((l) => {
    const p = l.ids.slice().reverse().map((i) => pts[i]);
    const { n, area } = newell(p);
    const c = p.reduce((s, q) => [s[0] + q[0] / p.length, s[1] + q[1] / p.length, s[2] + q[2] / p.length], [0, 0, 0]);
    const d = n[0] * c[0] + n[1] * c[1] + n[2] * c[2];
    const size = Math.max(...p.map((q) => Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2])));
    const flat = Math.max(...p.map((q) => Math.abs(n[0] * q[0] + n[1] * q[1] + n[2] * q[2] - d)));
    return { p, n, d, area, size, flat, mesh: l.mesh };
  });
  const ok = info.filter((L) => L.area > 1e-7 && L.flat <= Math.max(0.002, 0.03 * L.size));
  const skipped = info.filter((L) => L.area > 1e-5 && !ok.includes(L)).length;
  // 2D basis per loop; group outer loops with their holes (same plane, opposite way round, inside)
  const basis = (n) => { const u = Math.abs(n[0]) < 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0); const N = new THREE.Vector3(...n); u.sub(N.clone().multiplyScalar(u.dot(N))).normalize(); return [u, N.clone().cross(u)]; };
  ok.sort((a, b) => b.area - a.area);
  const used = new Set(), caps = new Map();      // mesh index → triangles [[p, p, p], …] + normals
  for (const L of ok) {
    if (used.has(L)) continue;
    used.add(L);
    const [u, w] = basis(L.n), to2 = (q) => [u.x * q[0] + u.y * q[1] + u.z * q[2], w.x * q[0] + w.y * q[1] + w.z * q[2]];
    const outer2 = L.p.map(to2), holes = [];
    for (const H of ok) {
      if (used.has(H) || H.n[0] * L.n[0] + H.n[1] * L.n[1] + H.n[2] * L.n[2] > -0.995 || Math.abs(H.d + L.d) > 2e-3) continue;
      if (!inside2(to2(H.p[0]), outer2)) continue;
      used.add(H); holes.push(H.p);
    }
    const contour = outer2.map(([x, y]) => new THREE.Vector2(x, y));
    const hs = holes.map((h) => h.map((q) => { const [x, y] = to2(q); return new THREE.Vector2(x, y); }));
    let faces;
    try { faces = THREE.ShapeUtils.triangulateShape(contour, hs); } catch (e) { continue; }
    const all = L.p.concat(...holes);
    if (!caps.has(L.mesh)) caps.set(L.mesh, []);
    const list = caps.get(L.mesh), N = L.n;
    for (const [a, b, c] of faces) {
      let A = all[a], B = all[b], C = all[c];
      const cr = [(B[1] - A[1]) * (C[2] - A[2]) - (B[2] - A[2]) * (C[1] - A[1]), (B[2] - A[2]) * (C[0] - A[0]) - (B[0] - A[0]) * (C[2] - A[2]), (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0])];
      if (cr[0] * N[0] + cr[1] * N[1] + cr[2] * N[2] < 0) [B, C] = [C, B];      // face outwards
      list.push({ tri: [A, B, C], n: N, uv: [A, B, C].map(to2) });
    }
  }
  const result = [];
  for (const [mi, list] of caps) {
    const g = new THREE.BufferGeometry(), P = new Float32Array(list.length * 9), Nn = new Float32Array(list.length * 9), U = new Float32Array(list.length * 6);
    list.forEach((f, i) => f.tri.forEach((q, k) => { P.set(q, i * 9 + k * 3); Nn.set(f.n, i * 9 + k * 3); U.set(f.uv[k], i * 6 + k * 2); }));
    g.setAttribute("position", new THREE.BufferAttribute(P, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(Nn, 3));
    g.setAttribute("uv", new THREE.BufferAttribute(U, 2));
    g.computeBoundingBox(); g.computeBoundingSphere();
    result.push({ geometry: g, mesh: mi });
  }
  return { caps: result, loops: loops.length, skipped, outlines: info.map((L) => ({ n: L.p.length, area: +L.area.toFixed(4), flat: +L.flat.toFixed(4), size: +L.size.toFixed(3), normal: L.n.map((x) => +x.toFixed(2)), lid: ok.includes(L) })) };
}
