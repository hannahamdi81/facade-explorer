/* =========================================================
   ANIMATE (Phase D): the model's parts get flat poster colours,
   pop apart with a playful bounce (an "exploded view"), and fly
   back together again (Assemble).
   - Each element separates in its own way (RECIPES below).
   - Some parts are cut into pieces ONCE, the first time (arch ring →
     wedges, piers → left/right, brick → layers). Assembled, they look
     exactly the same (the same triangles), and the cut pieces are cached.
   - Every frame only moves pieces: no new geometry, nothing created.
   Units: model metres (the parts move in the model's own space).
   ========================================================= */
import * as THREE from "three";

/* ---------- poster colours (the palette in css/style.css) ---------- */
const PAL = { orange: "#FF6F3C", cream: "#F2EBD7", teal: "#5D8A8A", lavender: "#B39ACD", yellow: "#F2B705", navy: "#0D1B2A" };
const CYCLE = ["orange", "teal", "yellow", "lavender", "cream"];
// part name → colour (first match wins; the part's own name is checked first, then its full path)
const RULES = [
  [/grille|gate|door|jali|shutter|lattice|backWindow/i, "navy"],
  [/column|pier|shaft|core/i, "teal"],
  [/capital|impost|finial|spire|onion|smallDome|dome|roof|bracket|tracery/i, "lavender"],
  [/whiteBand|stringCourse|cornice|plinth|balustrade|balcon|parapet|^base$|floor|stairBand|serrated|railing/i, "cream"],
  [/ring|arch|opening|window|crown|niche/i, "yellow"],
  [/wall|brick|spandrel|drum|tier/i, "orange"],
];
function colourFor(path, prev) {
  const leaf = path.split("/").pop().split("#")[0];
  for (const src of [leaf, path]) for (const [re, c] of RULES) if (re.test(src)) return c;
  return CYCLE.find((c) => c !== prev) || "orange";
}

/* ---------- easing ---------- */
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeOutBack = (x) => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };   // overshoot, then settle
const easeInCubic = (x) => x * x * x;

/* box in MODEL space (the parts inside a model have no transforms of their own, so the geometry boxes are enough) */
function localBox(obj) {
  const b = new THREE.Box3();
  obj.traverse((m) => { if (m.isMesh) { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox); } });
  return b;
}

/* ---------- cutting a part into pieces (once, cached by geometry) ---------- */
const cutCache = new Map();   // `${geometry.uuid}|${op}` → Map(key → BufferGeometry)

function triCentroids(group) {
  const out = [];
  for (const m of group.children) {
    if (!m.isMesh) continue;
    const a = m.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i += 9) out.push([(a[i] + a[i + 3] + a[i + 6]) / 3, (a[i + 1] + a[i + 4] + a[i + 7]) / 3, (a[i + 2] + a[i + 5] + a[i + 8]) / 3]);
  }
  return out;
}

function subset(geo, tris) {
  const g = new THREE.BufferGeometry();
  for (const [name, attr] of Object.entries(geo.attributes)) {
    const n = attr.itemSize, src = attr.array, dst = new src.constructor(tris.length * 3 * n);
    tris.forEach((t, j) => dst.set(src.subarray(t * 3 * n, (t + 1) * 3 * n), j * 3 * n));
    g.setAttribute(name, new THREE.BufferAttribute(dst, n));
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

/* split the meshes directly inside `group` by keyOf(centroid) → one sub-group per key (all materials of that key) */
function cut(group, op, keyOf) {
  const meshes = group.children.filter((o) => o.isMesh);
  const subs = new Map();
  for (const m of meshes) {
    const ck = `${m.geometry.uuid}|${op}`;
    if (!cutCache.has(ck)) {
      const a = m.geometry.attributes.position.array, per = new Map();
      for (let i = 0, t = 0; i < a.length; i += 9, t++) {
        const k = keyOf([(a[i] + a[i + 3] + a[i + 6]) / 3, (a[i + 1] + a[i + 4] + a[i + 7]) / 3, (a[i + 2] + a[i + 5] + a[i + 8]) / 3],
          Math.min(a[i + 1], a[i + 4], a[i + 7]));                 // (centroid, lowest y of the triangle)
        if (!per.has(k)) per.set(k, []);
        per.get(k).push(t);
      }
      const geos = new Map();
      for (const [k, tris] of per) geos.set(k, subset(m.geometry, tris));
      cutCache.set(ck, geos);
    }
    for (const [k, geo] of cutCache.get(ck)) {
      if (!subs.has(k)) {
        const s = new THREE.Group(); s.name = `${group.name}#${k}`;
        s.userData.part = `${group.userData.part}#${k}`; s.userData.key = k;
        subs.set(k, s); group.add(s);
      }
      const piece = new THREE.Mesh(geo, m.material);
      piece.name = m.name; piece.userData = { ...m.userData };
      subs.get(k).add(piece);
    }
    group.remove(m);
  }
  const list = [...subs.values()];
  for (const s of list) s.userData.centre = localBox(s).getCenter(new THREE.Vector3());
  return list;
}
/* keys: clusters along an axis (pieces separated by a gap), equal bins, sides, wedges round a centre */
function clusterKey(group, axis, gap) {
  const i = "xyz".indexOf(axis), vals = triCentroids(group).map((c) => c[i]).sort((a, b) => a - b), cuts = [];
  for (let j = 1; j < vals.length; j++) if (vals[j] - vals[j - 1] > gap) cuts.push((vals[j] + vals[j - 1]) / 2);
  return (c) => { let k = 0; while (k < cuts.length && c[i] > cuts[k]) k++; return k; };
}
/* the same along y, but by each triangle's LOWEST point (so the two halves of a tall face stay together) */
function clusterLowKey(group, gap) {
  const vals = [];
  for (const m of group.children) if (m.isMesh) { const a = m.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 9) vals.push(Math.min(a[i + 1], a[i + 4], a[i + 7])); }
  vals.sort((a, b) => a - b);
  const cuts = [];
  for (let j = 1; j < vals.length; j++) if (vals[j] - vals[j - 1] > gap) cuts.push((vals[j] + vals[j - 1]) / 2);
  return (c, low) => { let k = 0; while (k < cuts.length && low > cuts[k]) k++; return k; };
}
function binKey(group, axis, n) {
  const i = "xyz".indexOf(axis), v = triCentroids(group).map((c) => c[i]);
  const lo = Math.min(...v), w = (Math.max(...v) - lo) / n || 1;
  return (c) => Math.min(n - 1, Math.floor((c[i] - lo) / w));
}
function wedgeKey(group, cx, cy, n, filter = () => true) {
  const ang = triCentroids(group).filter(filter).map((c) => Math.atan2(c[1] - cy, c[0] - cx));
  const lo = Math.min(...ang), w = (Math.max(...ang) - lo) / n || 1;
  return (c) => Math.min(n - 1, Math.max(0, Math.floor((Math.atan2(c[1] - cy, c[0] - cx) - lo) / w)));
}

/* ---------- how each model separates ---------- */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const radial = (c, cx, cy, d, z = 0) => { const v = V(c.x - cx, c.y - cy, 0); if (v.lengthSq() < 1e-6) v.set(0, 1, 0); return v.normalize().multiplyScalar(d).setZ(z); };
const midX = (g) => localBox(g).getCenter(new THREE.Vector3()).x;

const RECIPES = {
  horseshoe(R) {
    const ring = R.part("archRing"), cx = midX(ring), cy = R.P("horseshoe").arch.centreY;
    R.cut(ring, "w7", wedgeKey(ring, cx, cy, 7)).sort((a, b) => a.userData.key - b.userData.key)
      .forEach((s, i) => R.add(s, { offset: radial(s.userData.centre, cx, cy, 0.95, 0.25), colour: i % 2 ? "orange" : "yellow" }));
    for (const s of R.cutSides("piers", cx)) R.add(s, { offset: V(s.userData.key === "L" ? -1.1 : 1.1, 0, 0) });
    for (const s of R.cutSides("impost", cx)) R.add(s, { offset: V(s.userData.key === "L" ? -1.4 : 1.4, 0.4, 0.2) });
    R.add("grille", { offset: V(0, 0, 1.4) });
    R.add("stringCourse", { offset: V(0, 0.5, 0) });
  },
  pointed(R) {
    const ring = R.part("archRing"), P = R.P("pointed"), bay = binKey(ring, "x", P.bays), bw = P.bayWidth;
    const x0 = -(P.bays - 1) * bw / 2;
    const pieces = R.cut(ring, "b3w5", (c) => { const b = bay(c); const bx = x0 + b * bw; return `${b}_${Math.min(4, Math.max(0, Math.floor((Math.atan2(c[1] - P.arch.centreY, c[0] - bx) + 0.3) / ((Math.PI + 0.6) / 5))))}`; });
    pieces.sort((a, b) => (a.userData.key < b.userData.key ? -1 : 1)).forEach((s) => {
      const [b, w] = s.userData.key.split("_").map(Number), bx = x0 + b * bw;
      R.add(s, { offset: radial(s.userData.centre, bx, P.arch.centreY, 0.5, 0.2).add(V(0, 0.5, 0)), colour: w % 2 ? "orange" : "yellow" });
    });
    R.cutClusters("columns", "x", 0.15).forEach((s, i) => R.add(s, { offset: V(0, 0, i % 2 ? 0.7 : 1.1) }));
    R.cutClusters("capitals", "x", 0.15).forEach((s) => R.add(s, { offset: V(0, 0.6, 0.9) }));
    R.add("spandrels", { offset: V(0, 0.25, -0.45) });
    R.add("balustrade", { offset: V(0, 0, 1.3) });
  },
  rounded(R) {
    const ring = R.part("archRing"), cx = midX(ring), cy = R.P("rounded").arch.centreY;
    R.cut(ring, "w7", wedgeKey(ring, cx, cy, 7)).sort((a, b) => a.userData.key - b.userData.key)
      .forEach((s, i) => R.add(s, { offset: radial(s.userData.centre, cx, cy, 0.85, 0.25), colour: i % 2 ? "orange" : "yellow" }));
    for (const s of R.cutSides("piers", cx)) R.add(s, { offset: V(s.userData.key === "L" ? -1.0 : 1.0, 0, 0) });
    for (const s of R.cutSides("columns", cx)) R.add(s, { offset: V(s.userData.key === "L" ? -0.4 : 0.4, 0, 0.8) });
    for (const s of R.cutSides("capitals", cx)) R.add(s, { offset: V(s.userData.key === "L" ? -0.4 : 0.4, 0.5, 0.8) });
    for (const s of R.cutSides("impost", cx)) R.add(s, { offset: V(s.userData.key === "L" ? -0.6 : 0.6, 0.8, 0.4) });
    R.add("balustrade", { offset: V(0, 0, 1.3) });
  },
  tower(R) {
    const w = R.opts.mirror ? 1 : -1;                                   // the verandah side (W): −x, or +x on the mirrored left tower
    R.add("core", { hide: true });                                       // the dark inside: hidden while the tiers stack apart
    [["tier1", 0.7], ["stringCourse", 1.3], ["tier2", 2.0], ["roofCornice", 2.9], ["tier3", 3.7], ["topCornice", 4.5]]
      .forEach(([p, y]) => R.add(p, { offset: V(0, y, 0) }));
    R.add("doors/groundGate", { offset: V(w * 1.5, 0.7, 0) });
    R.add("doors/firstFloorDoor", { offset: V(w * 1.5, 2.0, 0) });
  },
  dome(R) {
    R.add("serratedParapet", { offset: V(0, 0.5, 0) });
    for (const d of R.part("smallDomes").children) {
      const c = localBox(d).getCenter(new THREE.Vector3());
      const v = V(c.x, 0, c.z); if (v.lengthSq() < 1e-6) v.set(1, 0, 0);
      R.add(d, { offset: v.normalize().multiplyScalar(1.2).setY(0.7) });
    }
    [["drum", 1.2], ["onionDome", 2.2], ["finial", 3.1], ["spire", 3.9]].forEach(([p, y]) => R.add(p, { offset: V(0, y, 0) }));
  },
  pilaster(R) {
    R.add("pierLeft", { offset: V(-1.6, 0, 0) });
    R.add("pierRight", { offset: V(1.6, 0, 0) });
    for (const s of ["pierLeft", "pierRight"]) {
      R.add(`${s}/chhatri`, { offset: V(0, 1.7, 0) });
      R.add(`${s}/balcony`, { offset: V(0, 0, 0.7) });
    }
    [["entranceBay/crownArch", V(0, 1.0, 0.6)], ["entranceBay/archWindow", V(0, 0, 1.1)], ["entranceBay/tracery", V(0, 0.2, 1.8)],
     ["entranceBay/mainArch", V(0, 0, 1.5)], ["entranceBay/fanGrille", V(0, 0, 2.2)], ["entranceBay/gate", V(0, 0, 2.8)]]
      .forEach(([p, v]) => R.add(p, { offset: v }));
  },
  brick(R) {
    // red bands: grouped by each triangle's lowest point; each white band belongs to the red band right under it
    const red = R.part("redBrick"), white = R.part("whiteBand");
    const reds = R.cut(red, "low0.2", clusterLowKey(red, 0.2)).sort((a, b) => a.userData.key - b.userData.key);
    const tops = reds.map((s) => localBox(s).max.y);
    const whites = R.cut(white, "onred" + tops.map((t) => t.toFixed(3)).join(","), (c) => { let k = 0; while (k + 1 < tops.length && c[1] - 0.01 >= tops[k + 1]) k++; return k; });
    const layers = [...reds, ...whites].sort((a, b) => a.userData.centre.y - b.userData.centre.y);
    const box = localBox(R.model), pivot = V(box.min.x, 0, box.max.z);
    // fan out like a deck of cards opening round the left end; red layers orange/yellow, white layers cream/lavender
    layers.forEach((s, i) => {
      const red = s.userData.part.startsWith("redBrick");
      R.add(s, { offset: V(0, 0.07 * (i + 1), 0), rot: -0.28 * (i + 1), pivot, colour: red ? (i % 4 < 2 ? "orange" : "yellow") : (i % 4 < 2 ? "cream" : "lavender") });
    });
  },
};

/* ---------- the animator for one model ---------- */
const _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);

export function createAnimator(model, modelId, { opts = {}, params = {}, onPop, onClick } = {}) {
  const pieces = [];
  let prepared = false, state = "assembled", t = 0, swapped = false, done = null, fast = false, squashT = -1;
  const POP_AT = 0.08, MOVE = 0.75, BACK = 0.5;

  function prepare() {
    if (prepared) return;
    prepared = true;
    const byPath = new Map();
    model.traverse((o) => { if (o.userData.part) byPath.set(o.userData.part, o); });
    const R = {
      model, opts, P: (id) => params[id] || {},
      part: (p) => byPath.get(p),
      cut: (g, op, keyOf) => (g ? cut(g, op, keyOf) : []),
      cutSides(p, cx) { const g = byPath.get(p); return g ? cut(g, "sides" + cx.toFixed(3), (c) => (c[0] < cx ? "L" : "R")) : []; },
      cutClusters(p, axis, gap) { const g = byPath.get(p); return g ? cut(g, `cl${axis}${gap}`, clusterKey(g, axis, gap)).sort((a, b) => a.userData.key - b.userData.key) : []; },
      add(target, o = {}) {
        const obj = typeof target === "string" ? byPath.get(target) : target;
        if (!obj) return;
        pieces.push({ obj, pos0: obj.position.clone(), quat0: obj.quaternion.clone(), offset: o.offset || V(0, 0, 0),
          rot: o.rot || 0, pivot: o.pivot || null, hide: !!o.hide, colour: o.colour || null });
      },
    };
    (RECIPES[modelId] || (() => {}))(R);
    // poster materials: one per mesh, made once. Colour per piece (forced) or per part name.
    let prev = null;
    const forced = new Map(pieces.filter((p) => p.colour).map((p) => [p.obj, p.colour]));
    model.traverse((m) => {
      if (!m.isMesh) return;
      let c = null, o = m.parent;
      while (o && o !== model && !c) { c = forced.get(o) || null; o = o.parent; }
      const path = m.parent.userData.part || m.parent.name || "";
      c = c || colourFor(path, prev); prev = c;
      const src = m.material;
      const mat = new THREE.MeshStandardMaterial({ color: PAL[c], roughness: 0.8, metalness: 0, transparent: true, opacity: src.opacity, side: src.side });
      if (src.alphaTest > 0 && src.map) { mat.map = src.map; mat.alphaTest = src.alphaTest; mat.color.multiplyScalar(1.15); }
      m.userData.anim = { orig: src, origBase: m.userData.baseColor, poster: mat, posterBase: mat.color.clone() };
    });
    const n = pieces.length;
    const stagger = Math.min(0.06, 0.45 / Math.max(1, n));
    pieces.forEach((p, i) => { p.delay = i * stagger; p.delayBack = (n - 1 - i) * stagger * 0.6; });
  }

  function swap(poster) {
    swapped = poster;
    model.traverse((m) => {
      const a = m.userData.anim; if (!a) return;
      const next = poster ? a.poster : a.orig, prevMat = m.material;
      next.opacity = prevMat.opacity;
      m.material = next;
      m.userData.baseColor = poster ? a.posterBase : a.origBase;
    });
  }

  /* place every piece at progress k (0 = assembled, 1 = apart) */
  function place(p, k) {
    const o = p.obj;
    if (p.hide) { o.visible = k < 0.04; return; }
    o.position.copy(p.pos0).addScaledVector(p.offset, k);
    o.quaternion.copy(p.quat0);
    if (p.rot) {
      _q.setFromAxisAngle(_up, p.rot * k);
      o.quaternion.premultiply(_q);
      _v.copy(p.pos0).sub(p.pivot).applyQuaternion(_q).add(p.pivot).sub(p.pos0);   // turn round the pivot
      o.position.add(_v);
    }
  }
  function reset() { for (const p of pieces) { p.obj.position.copy(p.pos0); p.obj.quaternion.copy(p.quat0); p.obj.visible = true; } }

  return {
    get state() { return state; },
    get apart() { return state !== "assembled"; },
    get posterOn() { return swapped; },
    get pieceCount() { return pieces.length; },
    /* extra scale on the whole model: the pop pulse and the landing squash → [xz, y] */
    pulse() {
      if (state === "exploding" && t < 0.16) { const s = 1 + 0.06 * Math.sin(Math.PI * t / 0.16); return [s, s]; }
      if (squashT >= 0 && squashT < 0.2) { const s = Math.sin(Math.PI * squashT / 0.2); return [1 + 0.04 * s, 1 - 0.06 * s]; }
      return [1, 1];
    },
    explode() {
      prepare();
      if (state === "exploding" || state === "exploded") return;
      // from half-way back: continue outwards from where the pieces are (keep it simple: restart the pop)
      state = "exploding"; t = 0; squashT = -1;
    },
    /* fly back; quick = the short version (before Back). Resolves when all pieces have landed. */
    assemble(quick = false) {
      if (state === "assembled") return Promise.resolve();
      if (state !== "assembling") { state = "assembling"; t = 0; fast = quick; }
      else fast = fast || quick;
      return new Promise((res) => { const old = done; done = () => { if (old) old(); res(); }; });
    },
    toggle() { if (state === "assembled" || state === "assembling") this.explode(); else this.assemble(); return state; },
    update(dt) {
      if (squashT >= 0) { squashT += dt; if (squashT > 0.2) squashT = -1; }
      if (state === "exploding") {
        t += dt;
        if (!swapped && t >= POP_AT) { swap(true); onPop && onPop(); }
        let all = true;
        for (const p of pieces) {
          const x = clamp01((t - POP_AT - p.delay) / MOVE);
          if (x < 1) all = false;
          place(p, x <= 0 ? 0 : easeOutBack(x));
        }
        if (all) { state = "exploded"; for (const p of pieces) place(p, 1); }
      } else if (state === "assembling") {
        t += dt;
        const dur = fast ? 0.3 : BACK, sd = fast ? 0.4 : 1;
        let all = true;
        for (const p of pieces) {
          const x = clamp01((t - p.delayBack * sd) / dur);
          if (x < 1) all = false;
          place(p, 1 - easeInCubic(x));
        }
        if (all) {
          reset(); state = "assembled"; squashT = 0;
          if (swapped) swap(false);
          onClick && onClick();
          const f = done; done = null; if (f) f();
        }
      }
    },
    /* for tests: how far each piece is from its start (m) */
    maxOffset() { return pieces.reduce((m, p) => Math.max(m, p.obj.position.distanceTo(p.pos0)), 0); },
    pieceInfo() { return pieces.map((p) => ({ part: p.obj.userData.part || p.obj.name, d: +p.obj.position.distanceTo(p.pos0).toFixed(5), q: +(1 - Math.abs(p.obj.quaternion.dot(p.quat0))).toFixed(7), visible: p.obj.visible })); },
  };
}
