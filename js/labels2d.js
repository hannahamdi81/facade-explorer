/* =========================================================
   LABELS 2D: flat labels drawn ON THE SCREEN over the AR view.
   They follow a 3D model every frame and never overlap anything.

   Each frame (cheap, only ~4 labels):
   1. Project the arrow points and the model's parts onto the screen.
   2. "No-go" zones: the model, plus the UI pieces passed in `avoid`
      (title, hint, buttons…). Labels stay between the top pieces
      and the bottom pieces.
   3. Each label goes in a LEFT or RIGHT column, beside the model.
      Points left of the others go left, the rest go right, so the
      two sets of leader lines can never cross. In each column labels
      are sorted by the height of their points and spread apart.
      Any two lines that would still cross swap places.
   4. If there is no room (narrow screen / big model) → numbered
      markers on the model + a numbered list above the buttons.

   Calm movement (walking around the model in room AR):
   - a label only changes side when its point is clearly past the
     model's middle (a "dead zone" around the middle) AND it has wanted
     to change for a short moment → no flicker near the middle;
   - changing side = a short fade + slide out, then fade + slide in;
   - positions glide smoothly instead of jumping.
   ========================================================= */
import * as THREE from "three";

const MARGIN = 8;        // px from the screen edge
const GAP = 8;           // px between labels / between a label and the model
const MIN_W = 100;       // narrowest label we allow, otherwise → list mode
const MAX_W = 132;
const DEAD = 0.18;       // dead zone: ±18 % of the model's half-width around its middle
const SWITCH_DELAY = 0.28;   // s a side change must be wanted before it happens
const FADE = 0.16;       // s for a fade out (and again for the fade in)
const SLIDE = 14;        // px slide during a side change
const GLIDE = 0.09;
const MARK_R = 10;       // numbered marker radius (px), see .l2-marker
const MARK_GAP = 26;     // markers at least this far apart in x OR y (box gap) → they never touch      // s smoothing time for positions

const v = new THREE.Vector3();
const SVGNS = "http://www.w3.org/2000/svg";

function el(tag, cls, parent, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* do two line segments cross? (touching ends don't count) */
function segCross(a, b, c, d) {
  const o = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const d1 = o(c, d, a), d2 = o(c, d, b), d3 = o(a, b, c), d4 = o(a, b, d);
  return d1 * d2 < -1e-6 && d3 * d4 < -1e-6;
}

/* Sample a model as boxes (one per mesh), in the model's own coordinates. */
function modelBoxes(model) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  const boxes = [];
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    boxes.push(o.geometry.boundingBox.clone().applyMatrix4(m));
  });
  return boxes;
}

/**
 * createLabels2D({ layer, labels, color })
 *   layer  : a DOM element covering the screen (pointer-events: none)
 *   labels : [{ title, text, point: [x,y,z] in the model's coordinates }]
 * returns { setModel(model), update(camera, dt, avoid), setVisible(bool), destroy(), state() }
 */
export function createLabels2D({ layer, labels, color = "#FF6F3C" }) {
  const root = el("div", "l2", layer);
  root.style.setProperty("--el", color);
  const svg = document.createElementNS(SVGNS, "svg");
  svg.setAttribute("class", "l2-lines");
  root.appendChild(svg);
  const list = el("div", "l2-list", root);

  const items = labels.map((L, i) => {
    const line = document.createElementNS(SVGNS, "line");
    const dot = document.createElementNS(SVGNS, "circle"); dot.setAttribute("r", "3");
    // list mode: a marker pushed away from its point gets a short line + dot to the part
    const mline = document.createElementNS(SVGNS, "line"), mdot = document.createElementNS(SVGNS, "circle");
    mdot.setAttribute("r", "2.5"); mline.setAttribute("class", "l2-mline"); mdot.setAttribute("class", "l2-mdot");
    svg.append(line, dot, mline, mdot);
    const box = el("div", "l2-label", root, `<b>${esc(L.title)}</b><span>${esc(L.text)}</span>`);
    const marker = el("div", "l2-marker", root, String(i + 1));
    const row = el("div", "l2-row", list, `<span class="l2-num">${i + 1}</span><span><b>${esc(L.title)}</b> ${esc(L.text)}</span>`);
    return {
      L, i, line, dot, box, marker, row, mline, mdot, mx: null, my: null, mtx: 0, mty: 0,
      p: new THREE.Vector3(...L.point), sx: 0, sy: 0, behind: false,
      side: null, want: null, wantSince: 0,        // committed side, wished side
      tx: 0, ty: 0, x: 0, y: 0, op: 0, shown: null, // target + current position (px), opacity
      w: 0, h: 0, wish: null, cand: null, hold: 0,
    };
  });

  let model = null, boxes = [], visible = true, time = 0;
  let mode = "cols", wantMode = "cols", wantModeSince = 0, colsOp = 0, listOp = 0;
  const heights = new Map();   // label width → heights (measuring is slow, so remember)

  function measure(w) {
    if (heights.has(w)) return heights.get(w);
    const hs = items.map((it) => { it.box.style.width = w + "px"; return it.box.offsetHeight; });
    heights.set(w, hs);
    return hs;
  }

  /* screen rect of the visible UI pieces to avoid → top limit and bottom limit */
  function limits(avoid, vh) {
    let top = MARGIN, bottom = vh - MARGIN;
    const off = layer.getBoundingClientRect().top;   // the layer may not start at the top of the page
    for (const e of avoid || []) {
      if (!e || e.hidden || !e.getClientRects().length) continue;
      const b = e.getBoundingClientRect(), r = { top: b.top - off, bottom: b.bottom - off, height: b.height, width: b.width };
      if (r.width === 0 || r.height === 0) continue;
      if (getComputedStyle(e).visibility === "hidden" || +getComputedStyle(e).opacity === 0) continue;
      if (r.top + r.height / 2 < vh / 2) top = Math.max(top, r.bottom + GAP);
      else bottom = Math.min(bottom, r.top - GAP);
    }
    return { top, bottom };
  }

  function project(camera, vw, vh) {
    // model outline = union of the screen rects of its parts
    const M = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
    let behind = false;
    for (const b of boxes) {
      for (let k = 0; k < 8; k++) {
        v.set(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z);
        model.localToWorld(v).project(camera);
        if (v.z > 1) { behind = true; continue; }
        const x = (v.x + 1) / 2 * vw, y = (1 - v.y) / 2 * vh;
        M.x0 = Math.min(M.x0, x); M.x1 = Math.max(M.x1, x); M.y0 = Math.min(M.y0, y); M.y1 = Math.max(M.y1, y);
      }
    }
    for (const it of items) {
      v.copy(it.p); model.localToWorld(v).project(camera);
      it.behind = v.z > 1;
      it.sx = (v.x + 1) / 2 * vw; it.sy = (1 - v.y) / 2 * vh;
    }
    return { M, behind };
  }

  /* spread the labels of one column (already in top-to-bottom order) between top and bottom */
  function stack(col, top, bottom) {
    const total = col.reduce((s, it) => s + it.h, 0) + GAP * (col.length - 1);
    if (total > bottom - top) return false;
    let y = top;   // down pass: each label as close to its point as allowed
    for (const it of col) { it.ty = Math.max(y, Math.min(it.sy - it.h / 2, bottom - it.h)); y = it.ty + it.h + GAP; }
    let lim = bottom;   // up pass: push back up if the last ones ran past the bottom
    for (let k = col.length - 1; k >= 0; k--) { const it = col[k]; it.ty = Math.min(it.ty, lim - it.h); lim = it.ty - GAP; }
    return true;
  }

  /* place one column: sorted by the height of the points; if two lines still cross, swap those two */
  function placeColumn(col, top, bottom, edgeX) {
    if (!col.length) return true;
    col.sort((a, b) => a.sy - b.sy);
    for (let pass = 0; pass < 8; pass++) {
      if (!stack(col, top, bottom)) return false;
      let crossed = false;
      for (let a = 0; a < col.length && !crossed; a++) for (let b = a + 1; b < col.length && !crossed; b++) {
        const A = col[a], B = col[b];
        if (segCross({ x: edgeX, y: A.ty + A.h / 2 }, { x: A.sx, y: A.sy }, { x: edgeX, y: B.ty + B.h / 2 }, { x: B.sx, y: B.sy })) {
          col[a] = B; col[b] = A; crossed = true;
        }
      }
      if (!crossed) return true;
    }
    return true;   // gave up untangling: rare, keep the last try
  }

  function layoutCols(vw, vh, lim, M) {
    const leftSpace = M.x0 - GAP - MARGIN, rightSpace = vw - MARGIN - (M.x1 + GAP);
    // same width for both columns, so both stay usable; one column only if one side has no room at all
    const both = Math.min(leftSpace, rightSpace);
    const w = Math.floor(Math.min(MAX_W, both >= MIN_W ? both : Math.max(leftSpace, rightSpace)) / 4) * 4;
    if (w < MIN_W) return null;
    const hs = measure(w);
    items.forEach((it, k) => { it.w = w; it.h = hs[k]; });
    const cx = (M.x0 + M.x1) / 2, half = Math.max(20, (M.x1 - M.x0) / 2);
    const fitsL = leftSpace >= w, fitsR = rightSpace >= w;

    // 1. wished side, with a dead zone round the middle (inside it a label keeps its side)
    for (const it of items) {
      const u = (it.sx - cx) / half;
      let s = it.side;
      if (!s) s = u < 0 ? "L" : "R";
      else if (it.hold > time) { /* was just moved across to avoid a crossing: stay there a moment */ }
      else if (s === "L" && u > DEAD) s = "R";
      else if (s === "R" && u < -DEAD) s = "L";
      if (!fitsL) s = "R"; if (!fitsR) s = "L";
      it.wish = s;
    }
    // 2. the wish must last a short moment before the label really changes side (no flicker)
    for (const it of items) {
      if (!it.side || it.wish === it.side) { it.want = null; it.cand = it.wish; continue; }
      if (it.want !== it.wish) { it.want = it.wish; it.wantSince = time; }
      it.cand = time - it.wantSince > SWITCH_DELAY ? it.wish : it.side;
    }
    // 3. place both columns; if a column overflows, move its most central label across;
    //    if a left line would cross a right line, the label nearer the middle goes across
    for (let tries = 0; tries < items.length * 2; tries++) {
      const L = items.filter((it) => it.cand === "L"), R = items.filter((it) => it.cand === "R");
      const eL = MARGIN + w, eR = vw - MARGIN - w;
      const okL = placeColumn(L, lim.top, lim.bottom, eL);
      const okR = placeColumn(R, lim.top, lim.bottom, eR);
      if (!okL && fitsR && L.length) { const m = L.sort((a, b) => b.sx - a.sx)[0]; m.cand = "R"; m.hold = time + 1.5; continue; }
      if (!okR && fitsL && R.length) { const m = R.sort((a, b) => a.sx - b.sx)[0]; m.cand = "L"; m.hold = time + 1.5; continue; }
      if (!okL || !okR) return null;
      let fix = null;
      for (const A of L) for (const B of R) {
        if (fix) break;
        if (segCross({ x: eL, y: A.ty + A.h / 2 }, { x: A.sx, y: A.sy }, { x: eR, y: B.ty + B.h / 2 }, { x: B.sx, y: B.sy }))
          fix = Math.abs(A.sx - cx) < Math.abs(B.sx - cx) ? [A, "R"] : [B, "L"];
      }
      if (fix) { fix[0].cand = fix[1]; fix[0].hold = time + 1.5; continue; }
      L.forEach((it) => (it.tx = MARGIN));
      R.forEach((it) => (it.tx = vw - MARGIN - w));
      return { w };
    }
    return null;
  }

  /* list mode: markers start on their points; any two closer than MARK_GAP are pushed apart
     (equally, along the line between them) until none touch. They stay between the top pieces
     and the list. A marker that had to move shows a short line back to its point. */
  function spreadMarkers(lim, vw, listTop) {
    const top = lim.top + MARK_R, bottom = Math.min(lim.bottom, listTop - GAP) - MARK_R;
    const P = items.map((it) => ({ it, x: it.sx, y: it.sy }));
    // keep inside the free band FIRST (points behind the list are lifted onto its edge), then push apart
    const clamp = () => { for (const Q of P) { Q.x = Math.min(vw - MARGIN - MARK_R, Math.max(MARGIN + MARK_R, Q.x)); Q.y = Math.min(bottom, Math.max(top, Q.y)); } };
    clamp();
    for (let pass = 0; pass < 80; pass++) {
      let moved = false;
      for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
        const A = P[a], B = P[b];
        // markers are boxes: they touch when BOTH the x gap and the y gap are small, so measure the larger one
        let dx = B.x - A.x, dy = B.y - A.y, g = Math.max(Math.abs(dx), Math.abs(dy)), d = Math.hypot(dx, dy);
        if (g >= MARK_GAP) continue;
        if (d < 0.01) { const ang = (a * 2.4 + b) % (2 * Math.PI); dx = Math.cos(ang); dy = Math.sin(ang); d = 1; } else { dx /= d; dy /= d; }
        // both pinned at the top or bottom edge (e.g. points hidden behind the list) → push sideways only
        const pinned = (Q) => Q.y <= top + 0.5 || Q.y >= bottom - 0.5;
        if (pinned(A) && pinned(B) && Math.abs(A.y - B.y) < MARK_GAP) {
          dx = Math.abs(dx) > 0.05 ? Math.sign(dx) : (a % 2 ? -1 : 1); dy = 0;
          g = Math.abs(B.x - A.x);
        }
        // move along (dx, dy) until the larger of the two gaps reaches MARK_GAP
        const push = (MARK_GAP - g) / 2 / Math.max(Math.abs(dx), Math.abs(dy)) + 0.5;
        A.x -= dx * push; A.y -= dy * push; B.x += dx * push; B.y += dy * push;
        moved = true;
      }
      clamp();
      if (!moved) break;
    }
    // two short lines crossing → swap those markers' places (each line still ends at its own point)
    for (let pass = 0; pass < 6; pass++) {
      let swapped = false;
      for (let a = 0; a < P.length; a++) for (let b = a + 1; b < P.length; b++) {
        const A = P[a], B = P[b];
        if (segCross({ x: A.it.sx, y: A.it.sy }, A, { x: B.it.sx, y: B.it.sy }, B)) {
          [A.x, B.x] = [B.x, A.x]; [A.y, B.y] = [B.y, A.y]; swapped = true;
        }
      }
      if (!swapped) break;
    }
    for (const Q of P) { Q.it.mtx = Q.x; Q.it.mty = Q.y; }
  }

  const api = {
    setModel(m) { model = m; boxes = m ? modelBoxes(m) : []; for (const it of items) { it.side = null; it.op = 0; } colsOp = listOp = 0; },
    setVisible(b) { visible = b; if (!b) for (const it of items) { it.side = null; it.op = 0; } },

    /* camera: the camera the scene is drawn with · dt: seconds since last frame · avoid: DOM pieces to keep clear of */
    update(camera, dt, avoid) {
      time += dt;
      const vw = layer.clientWidth || window.innerWidth, vh = layer.clientHeight || window.innerHeight;
      if (!visible || !model || !boxes.length || !camera) { root.style.display = "none"; return; }
      root.style.display = "";
      svg.setAttribute("viewBox", `0 0 ${vw} ${vh}`);
      camera.updateMatrixWorld();
      model.updateMatrixWorld(true);
      const { M, behind } = project(camera, vw, vh);
      if (behind || !isFinite(M.x0)) { root.style.display = "none"; return; }

      const lim = limits(avoid, vh);
      // list mode needs the list's own space at the bottom
      list.style.bottom = (vh - lim.bottom) + "px";
      const listH = list.offsetHeight;

      const cols = layoutCols(vw, vh, lim, M);
      // mode with a short delay before leaving the list (no flicker); entering is immediate (no overlap ever)
      const wish = cols ? "cols" : "list";
      if (wish !== wantMode) { wantMode = wish; wantModeSince = time; }
      if (wish === "list") mode = "list";
      else if (mode === "list" && time - wantModeSince > SWITCH_DELAY * 2) mode = "cols";

      const k = 1 - Math.exp(-dt / GLIDE), fade = dt / FADE;
      colsOp = Math.max(0, Math.min(1, colsOp + (mode === "cols" ? fade : -fade * 2)));
      listOp = Math.max(0, Math.min(1, listOp + (mode === "list" && colsOp === 0 ? fade : -fade * 2)));
      list.style.opacity = listOp;
      list.style.visibility = listOp > 0 ? "visible" : "hidden";

      if (listOp > 0 || mode === "list") spreadMarkers(lim, vw, list.getBoundingClientRect().top - layer.getBoundingClientRect().top);
      for (const it of items) {
        // markers (list mode): at their point, or pushed apart with a short line back to it
        if (it.mx === null) { it.mx = it.mtx; it.my = it.mty; }
        it.mx += (it.mtx - it.mx) * k; it.my += (it.mty - it.my) * k;
        it.marker.style.opacity = listOp;
        it.marker.style.transform = `translate(${it.mx}px, ${it.my}px) translate(-50%, -50%)`;
        const moved = Math.hypot(it.mx - it.sx, it.my - it.sy) > MARK_R;
        it.mline.setAttribute("x1", it.sx); it.mline.setAttribute("y1", it.sy);
        it.mline.setAttribute("x2", it.mx); it.mline.setAttribute("y2", it.my);
        it.mdot.setAttribute("cx", it.sx); it.mdot.setAttribute("cy", it.sy);
        it.mline.style.opacity = it.mdot.style.opacity = moved ? listOp : 0;

        if (mode === "cols" && cols) {
          if (it.side === null) { it.side = it.cand; it.x = it.tx + (it.side === "L" ? -SLIDE : SLIDE); it.y = it.ty; }
          if (it.cand !== it.side) {
            // changing side: fade + slide out toward the model, then jump across and fade + slide in
            it.op = Math.max(0, it.op - fade);
            it.x += (it.side === "L" ? 1 : -1) * SLIDE * fade;
            if (it.op === 0) { it.side = it.cand; it.x = it.tx + (it.side === "L" ? -SLIDE : SLIDE); it.y = it.ty; }
          } else {
            it.op = Math.min(1, it.op + fade);
            it.x += (it.tx - it.x) * k; it.y += (it.ty - it.y) * k;
          }
        } else {
          it.op = Math.max(0, it.op - fade * 2);
        }
        const op = it.op * colsOp;
        it.box.style.opacity = op;
        it.box.style.visibility = op > 0.01 ? "visible" : "hidden";
        it.box.style.width = it.w + "px";
        it.box.style.transform = `translate(${it.x}px, ${it.y}px)`;
        // leader line: from the label's inner edge to the point
        const ex = it.side === "L" ? it.x + it.w : it.x, ey = it.y + it.h / 2;
        it.line.setAttribute("x1", ex); it.line.setAttribute("y1", ey);
        it.line.setAttribute("x2", it.sx); it.line.setAttribute("y2", it.sy);
        it.line.style.opacity = op; it.dot.style.opacity = op;
        it.dot.setAttribute("cx", it.sx); it.dot.setAttribute("cy", it.sy);
      }
      api._last = { M, lim, mode, w: cols ? cols.w : 0, listH };
    },

    /* for tests: where everything is right now */
    state() {
      return {
        mode, model: api._last && api._last.M, limits: api._last && api._last.lim,
        labels: items.map((it) => ({
          title: it.L.title, side: it.side, op: +(it.op * colsOp).toFixed(2),
          box: [it.x, it.y, it.w, it.h], target: [it.tx, it.ty], point: [it.sx, it.sy],
          line: it.side ? [it.side === "L" ? it.x + it.w : it.x, it.y + it.h / 2, it.sx, it.sy] : null,
        })),
        list: listOp > 0 ? list.getBoundingClientRect().toJSON() : null,
        markers: listOp > 0 ? items.map((it) => [it.mx, it.my]) : null,
      };
    },

    destroy() { root.remove(); },
  };
  return api;
}
