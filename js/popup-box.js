/* =========================================================
   POP-UP BOX (E3): a deep, portrait picture box with the shape of the card, full of REAL 3D pieces.
   Units: 1 = the width of the card. x right, y up, z out of the box. Origin = middle of the card,
   z = 0 = front of the frame. Back to front:
     songket wall · rays · sun · clouds · building · stage with the songket border · title
   LIGHT: fixed in the box, from the upper left (calculated in the material, no three.js lights).
   SHADOWS: ONE shadow picture, taken once from the light when the box is finished (bakeShadow), then only
   looked up. Each piece remembers its final place, so its shadow never swims while it moves.
   Nothing here is cut out of the card picture: a new card with the same art only changes CARD.aspect.
   ========================================================= */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { buildSection, COLOURS, PALETTES } from "./models/popup-building.js";

const { cream: CREAM, blue: BLUE } = COLOURS;
const RED = INTRO.colors[0], BLUSH = INTRO.colors[3], MIST = INTRO.colors[4], TAN = "#EBE0C9";
const V2 = (x, y) => new THREE.Vector2(x, y);
export const LIGHT = new THREE.Vector3(-0.62, 0.95, 1.25).normalize();        // direction TO the light, in box space

/* where things stand in the box, for each building section (box units) */
export const LAYOUT = {
  A: { scale: 0.0205, wingZ: -0.075, depth: 0.36, sun: { x: -0.04, y: 0.36, r: 0.275 }, stageFront: 0.185,
       title: { align: "right", y: 0.625, z: 0.05 }, clouds: [[-0.31, 0.93, -0.16, 0.20, MIST], [0.02, 0.77, -0.11, 0.17, CREAM], [0.33, 0.80, -0.05, 0.19, CREAM], [-0.36, 0.60, 0.02, 0.17, MIST]] },
  B: { scale: 0.0385, wingZ: -0.075, depth: 0.38, sun: { x: -0.1, y: 0.56, r: 0.25 }, stageFront: 0.245,
       title: { align: "left", y: 0.64, z: 0.05 }, clouds: [[-0.35, 0.99, -0.15, 0.17, MIST], [-0.02, 0.91, -0.10, 0.17, CREAM], [0.39, 0.74, -0.06, 0.15, CREAM], [-0.37, 0.70, 0.02, 0.16, MIST]] },
};
const NO_CAST = /^(frame|wall|title|rim)$/;      // these would throw big hard shadows on the songket wall: it has a painted soft shade instead
const STAGE_H = 0.085, RIM = 0.05;       // songket step height, frame width

/* ---------- the one material: flat colour (vertex colours / bands / picture) + light + shadow ---------- */
const VERT = `
attribute float aBand; varying vec3 vCol; varying vec2 vUv2; varying float vBand; varying float vY; varying vec3 vN; varying vec3 vBox;
uniform mat4 uFinal; uniform mat3 uFinalN;
#include <common>
void main(){ vCol = color; vUv2 = uv; vBand = aBand; vY = position.y; vN = normalize(uFinalN * normal); vBox = (uFinal * vec4(position, 1.0)).xyz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const FRAG = `
varying vec3 vCol; varying vec2 vUv2; varying float vBand; varying float vY; varying vec3 vN; varying vec3 vBox;
uniform vec3 uTint, uCream, uLight; uniform float uOpacity, uShadowOn, uSoft; uniform sampler2D uBands; uniform sampler2D uMap; uniform highp sampler2D uShadow; uniform mat4 uShadowM; uniform vec2 uTexel;
float lit(vec2 o, vec3 p){ return step(p.z, texture2D(uShadow, p.xy + o * uTexel).r); }
void main(){
  vec4 base = vec4(vCol * uTint, uOpacity);
  #ifdef USE_PICTURE
    vec4 m = texture2D(uMap, vUv2); base *= m;
    #ifdef CUT
      if (m.a < 0.5) discard; base.a = uOpacity;
    #endif
  #endif
  if (vBand > 0.5 && texture2D(uBands, vec2(vY / 20.0, 0.5)).r < 0.5) base.rgb = uCream;      // brick or plaster band at this height
  vec3 n = normalize(vN); float nl = dot(n, uLight);
  float s = 1.0;
  #ifdef SHADOWS
    vec3 p = (uShadowM * vec4(vBox + n * 0.004, 1.0)).xyz * 0.5 + 0.5;
    if (all(greaterThan(p, vec3(0.0))) && all(lessThan(p, vec3(1.0)))) {
      p.z -= 0.0016;
      if (uSoft > 0.5) s = (lit(vec2(0.0), p) + lit(vec2(-1.4, 0.5), p) + lit(vec2(1.3, -0.6), p) + lit(vec2(0.5, 1.4), p) + lit(vec2(-0.5, -1.4), p)
           + lit(vec2(-2.8, -1.6), p) + lit(vec2(2.8, 1.5), p) + lit(vec2(1.6, -2.8), p) + lit(vec2(-1.6, 2.8), p)) / 9.0;
      else s = lit(vec2(0.0), p);           // slow phones: one lookup, harder edge
    }
    s = mix(1.0, s, uShadowOn);
  #endif
  float sun = max(nl, 0.0) * s;
  // shade: cool and dark; light: warm. Sides and undersides stay clearly darker than the fronts.
  vec3 light = mix(vec3(0.70, 0.645, 0.665), vec3(1.03, 1.02, 0.99), clamp(sun * 1.28, 0.0, 1.0)) + 0.05 * n.y;
  vec3 c = base.rgb * light;
  // dark blue pieces: a soft light edge so round domes read as round
  float dark = (1.0 - smoothstep(0.02, 0.16, dot(base.rgb, vec3(0.333)))) * step(base.r, base.b);
  c += dark * vec3(0.05, 0.075, 0.15) * pow(clamp(sun, 0.0, 1.0), 4.0) * 0.9;
  gl_FragColor = vec4(c, base.a);
  #include <colorspace_fragment>
}`;

const paintGeometry = (g, hex) => {                     // gives any geometry the attributes the material needs
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count, c = new THREE.Color(hex).toArray(), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set(c, i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("aBand", new THREE.BufferAttribute(new Float32Array(n), 1));
  return g;
};
const paintSides = (g, front, side) => {                // extruded pieces: front colour + a darker side colour
  g = paintGeometry(g, front);
  const N = g.attributes.normal, C = g.attributes.color, c = new THREE.Color(side);
  for (let i = 0; i < N.count; i++) if (Math.abs(N.getZ(i)) < 0.9) C.setXYZ(i, c.r, c.g, c.b);
  return g;
};
const slab = (shape, depth, z = 0, bevel = 0, curveSegments = 10) => new THREE.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments }).translate(0, 0, z + bevel);
const block = (x0, x1, y0, y1, z0, z1) => new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => V2(x, y)));
const merge = (list) => mergeGeometries(list, false);

function songketWall(w, h) {                            // the back wall: the card's songket diamonds
  const c = document.createElement("canvas"); c.width = 768; c.height = Math.round(768 * h / w);
  const g = c.getContext("2d"), s = 52;
  g.fillStyle = "#FAEFE6"; g.fillRect(0, 0, c.width, c.height);
  for (let j = -1; j < c.height / (s / 2) + 1; j++) for (let i = -1; i < c.width / s + 1; i++) {
    const x = i * s + (j & 1 ? s / 2 : 0), y = j * s / 2, d = (r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.closePath(); };
    g.strokeStyle = "rgba(237,187,169,.75)"; g.lineWidth = 2.5; d(s / 2); g.stroke();
    g.fillStyle = (i + j) % 3 ? "rgba(237,187,169,.8)" : "rgba(178,59,44,.5)"; d(7); g.fill();
    g.fillStyle = "rgba(203,211,228,.95)"; g.beginPath(); g.arc(x + s / 2, y, 3, 0, 7); g.fill();
  }
  const shade = (x0, y0, x1, y1, a) => { const l = g.createLinearGradient(x0, y0, x1, y1); l.addColorStop(0, `rgba(96,58,66,${a})`); l.addColorStop(0.5, `rgba(96,58,66,${a * 0.3})`); l.addColorStop(1, "rgba(96,58,66,0)"); g.fillStyle = l; g.fillRect(0, 0, c.width, c.height); };
  shade(0, 0, 0, c.height * 0.3, 0.42); shade(0, 0, c.width * 0.26, 0, 0.36); shade(c.width, 0, c.width * 0.9, 0, 0.16);      // under the top edge, along the left wall, right corner
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

/* a cloud: round tops, flat bottom, a dark blue rim piece behind it */
function cloudGeometry(w, hex) {
  const lobes = [[-0.33, 0.15], [-0.02, 0.23], [0.27, 0.16], [0.42, 0.09]];
  const outline = (grow) => {                          // upper edge of the overlapping circles
    const pts = [], n = 44, x0 = -0.48 - grow, x1 = 0.51 + grow;
    for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n; let y = 0; for (const [cx, r] of lobes) { const R = r + grow, q = R * R - (x - cx) ** 2; if (q > 0) y = Math.max(y, Math.sqrt(q)); } pts.push([x, y]); }
    return poly([[x1, -grow], [x0, -grow], ...pts]);
  };
  const body = paintSides(slab(outline(0), 0.16, 0, 0.012), hex, hex), rim = paintGeometry(slab(outline(0.022), 0.09, 0.035), BLUE);
  const curl = []; for (let i = 0; i <= 16; i++) { const a = -0.3 + i / 16 * Math.PI * 2.4, r = 0.09 * (1 - i / 22); curl.push(new THREE.Vector3(-0.33 + r * Math.cos(a), 0.055 + r * Math.sin(a), 0.165)); }
  const spiral = paintGeometry(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curl), 16, 0.009, 3), BLUE);
  return merge([body, rim, spiral]).scale(w, w, w * 0.9);
}

function raysGeometry(r) {                              // red rays + a dashed dark blue ring, all solid pieces
  const list = [], N = 44, d = 0.018;
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, r0 = r * 1.17, L = r * (i % 2 ? 0.11 : 0.21); list.push(paintGeometry(new THREE.BoxGeometry(L, 0.0085, d).translate(r0 + L / 2, 0, d / 2).rotateZ(a), RED)); }
  const D = 64; for (let i = 0; i < D; i++) list.push(paintGeometry(new THREE.BoxGeometry(0.0055, r * 0.062, d * 0.7).translate(r * 1.1, 0, d / 2).rotateZ(i / D * Math.PI * 2), BLUE));
  return merge(list);
}

/* the stage: the building stands on it; its front face carries the songket border as raised triangles */
function stageGeometry(w, y0, z0, z1) {
  const h = STAGE_H, list = [paintGeometry(block(-w / 2, w / 2, y0 + 0.004, y0 + h - 0.004, z0, z1), RED)];
  list.push(paintGeometry(block(-w / 2 - 0.006, w / 2 + 0.006, y0 + h - 0.012, y0 + h, z0, z1 + 0.012), "#F1E2CE"), paintGeometry(block(-w / 2 - 0.006, w / 2 + 0.006, y0, y0 + 0.012, z0, z1 + 0.012), CREAM));
  const teeth = (len, place) => {
    const n = Math.round(len / 0.05), s = len / n, a = y0 + 0.012, b = y0 + h - 0.024;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + s * (i + 0.5);
      list.push(place(paintSides(slab(poly([[x - s * 0.36, a], [x + s * 0.36, a], [x, b]]), 0.009), CREAM, CREAM)));
      list.push(place(paintSides(slab(poly([[x - s * 0.17, a], [x + s * 0.17, a], [x, a + (b - a) * 0.52]]), 0.013), BLUE, BLUE)));
      if (i < n - 1) list.push(place(paintGeometry(new THREE.CylinderGeometry(0.0052, 0.0052, 0.008, 8).rotateX(Math.PI / 2).translate(x + s / 2, b - 0.004, 0.004), BLUE)));
    }
  };
  teeth(w, (g) => g.translate(0, 0, z1));
  for (const s of [-1, 1]) teeth(z1 - 0.005, (g) => g.rotateY(s * Math.PI / 2).translate(s * w / 2, 0, z1 / 2));   // the sides that stand out of the frame
  return merge(list);
}

/* frame: tan postage-stamp edge (like the card), cream inner frame with a thin dark blue line, deep side walls */
function frameGeometry(H, depth) {
  const list = [], pts = [], nx = 27, r = 1 / nx * 0.30;
  const edge = (x0, y0, x1, y1) => { const L = Math.hypot(x1 - x0, y1 - y0), n = Math.round(L * nx), ux = (x1 - x0) / L, uy = (y1 - y0) / L, s = L / n;
    for (let i = 0; i < n; i++) { const c = s * (i + 0.5); pts.push([x0 + ux * s * i, y0 + uy * s * i]);
      for (let k = 0; k <= 4; k++) { const a = Math.PI * (1 - k / 4), t = c + r * Math.cos(a), o = r * Math.sin(a); pts.push([x0 + ux * t - uy * o, y0 + uy * t + ux * o]); } } };
  const w = 0.5, h = H / 2;
  edge(-w, -h, w, -h); edge(w, -h, w, h); edge(w, h, -w, h); edge(-w, h, -w, -h);
  const rectPath = (x, y) => new THREE.Path([V2(-x, -y), V2(-x, y), V2(x, y), V2(x, -y)]);
  const ring = (outer, x, y) => { outer.holes.push(rectPath(x, y)); return outer; };
  const ix = w - RIM, iy = h - RIM;
  list.push(paintSides(slab(ring(poly(pts), ix + 0.004, iy + 0.004), 0.04, -0.04), TAN, "#D8C8A6"));
  list.push(paintSides(slab(ring(poly([[-ix - 0.03, -iy - 0.03], [ix + 0.03, -iy - 0.03], [ix + 0.03, iy + 0.03], [-ix - 0.03, iy + 0.03]]), ix + 0.004, iy + 0.004), 0.022, -0.006), CREAM, CREAM));
  list.push(paintSides(slab(ring(poly([[-ix - 0.008, -iy - 0.008], [ix + 0.008, -iy - 0.008], [ix + 0.008, iy + 0.008], [-ix - 0.008, iy + 0.008]]), ix, iy), 0.052, -0.032), BLUE, BLUE));
  const t = 0.02;                                       // the four side walls of the box
  for (const s of [-1, 1]) { list.push(paintGeometry(block(Math.min(s * (ix + 0.002), s * (ix + t)), Math.max(s * (ix + 0.002), s * (ix + t)), -iy - t, iy + t, -depth, -0.04), "#F3E6D6")); list.push(paintGeometry(block(-ix, ix, Math.min(s * iy, s * (iy + t)), Math.max(s * iy, s * (iy + t)), -depth, -0.04), "#F3E6D6")); }
  list.push(paintGeometry(block(-ix - t, ix + t, -iy - t, iy + t, -depth - 0.012, -depth - 0.001), TAN));
  return merge(list);
}

function titleGeometry(shapes, T, H) {                  // two lines of thick letters: dark blue + red, darker sides
  const S = shapes.words, out = [], full = 0.86, lines = [[["MUZIUM", "TEKSTIL"], BLUE, "#7F90BC", full], [["NEGARA"], RED, "#5E1710", 0.56]];
  let y = T.y; const boxes = [];
  for (const [words, front, side, width] of lines) {
    const gap = shapes.space * 1.15, w = words.reduce((a, k) => a + S[k].w, 0) + gap * (words.length - 1), k = width / w, x0 = T.align === "right" && words.length === 1 ? full / 2 - width : -full / 2;
    y -= k; let x = 0; const depth = 0.055;
    for (const word of words) {
      for (const sh of S[word].shapes) {
        const pts = (f) => { const a = []; for (let i = 0; i < f.length; i += 2) a.push(V2((f[i] + x) * k + x0, f[i + 1] * k + y)); return a; };
        const shape = new THREE.Shape(pts(sh.o)); for (const h of sh.h) shape.holes.push(new THREE.Path(pts(h)));
        out.push(paintSides(slab(shape, depth, 0), front, side));
      }
      x += S[word].w + gap;
    }
    boxes.push([x0, y, x0 + width, y + k]); y -= 0.028;
  }
  return { geometry: merge(out), boxes, depth: 0.055 };
}

/* ======================= BUILD THE BOX ======================= */
export async function buildPopupBox({ section = "A", palette = INTRO.palette || 2, shadows = 1, pause = async () => {} } = {}) {
  const [titleShapes, building] = await Promise.all([fetch(INTRO.titleShapes).then((r) => r.json()), buildSection(section, pause, PALETTES[palette])]);
  const H = CARD.aspect, L = LAYOUT[section], root = new THREE.Group(), parts = {}, disposables = [], materials = [];
  const uShadow = { value: null }, uShadowM = { value: new THREE.Matrix4() }, uTexel = { value: V2(1 / 1024, 1 / 1024) }, uShadowOn = { value: 1 }, uOpacity = { value: 1 };
  const bandPx = new Uint8Array(1000 * 4);             // the brick bands as a tiny picture (2 cm per pixel, 0 … 20 m)
  for (let i = 0; i < 1000; i++) if (building.bands.some(([a, b]) => (i + 0.5) / 50 >= a && (i + 0.5) / 50 < b)) bandPx[i * 4] = 255;
  const bands = new THREE.DataTexture(bandPx, 1000, 1); bands.needsUpdate = true; disposables.push(bands);
  const uSoft = { value: 1 };
  const own = (x) => { disposables.push(x); return x; };
  const material = ({ map = null, cut = false, side = THREE.FrontSide } = {}) => {
    const defines = {}; if (map) defines.USE_PICTURE = 1; if (cut) defines.CUT = 1; if (shadows) defines.SHADOWS = 1;
    const m = own(new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, vertexColors: true, side, defines,
      uniforms: { uTint: { value: new THREE.Color(1, 1, 1) }, uCream: { value: new THREE.Color(PALETTES[palette].band) }, uLight: { value: LIGHT }, uBands: { value: bands }, uOpacity, uShadowOn, uSoft, uMap: { value: map }, uShadow, uShadowM, uTexel, uFinal: { value: new THREE.Matrix4() }, uFinalN: { value: new THREE.Matrix3() } } }));
    m.polygonOffset = true; m.polygonOffsetFactor = 1; m.polygonOffsetUnits = 1;
    materials.push(m); return m;
  };
  const piece = (name, geometry, opts) => { own(geometry); const mesh = new THREE.Mesh(geometry, material(opts)); mesh.name = name; const g = new THREE.Group(); g.name = name; g.add(mesh); root.add(g); parts[name] = g; return g; };

  const ix = 0.5 - RIM, iy = H / 2 - RIM, floorY = -iy + STAGE_H - 0.03;
  // 0. frame + songket wall
  piece("frame", frameGeometry(H, L.depth));
  { const t = own(songketWall(ix * 2, iy * 2)); piece("wall", paintGeometry(new THREE.PlaneGeometry(ix * 2, iy * 2), "#ffffff"), { map: t }).position.z = -L.depth + 0.002; }
  // 1. rays, sun
  const sunY = floorY + L.sun.y;
  piece("rays", raysGeometry(L.sun.r)).position.set(L.sun.x, sunY, -L.depth + 0.035);
  { const s = new THREE.Shape(); s.absarc(0, 0, L.sun.r, 0, Math.PI * 2); piece("sun", paintSides(slab(s, 0.035, 0, 0.006, 40), BLUSH, "#D9937E")).position.set(L.sun.x, sunY, -L.depth + 0.07); }
  // 2. clouds
  L.clouds.forEach(([x, y, z, w, c], i) => piece(`cloud${i + 1}`, cloudGeometry(w, c)).position.set(x, floorY + y, z));
  await pause();
  // 3. the building (metres → box units, one size for x, y and z: nothing is stretched)
  const mid = (building.x0 + building.x1) / 2, B = new THREE.Group(); B.name = "building"; root.add(B); parts.building = B;
  B.scale.setScalar(L.scale); B.position.set(-mid * L.scale, floorY, L.wingZ);
  const addB = (g, opts, name) => { const m = new THREE.Mesh(own(g), material(opts)); m.name = name; B.add(m); };
  addB(building.solid, {}, "solid"); addB(building.rim, {}, "rim");
  for (const c of building.cutouts) { own(c.texture); addB(c.geometry, { map: c.texture, cut: true, side: THREE.DoubleSide }, c.name); }
  const lineMat = own(new THREE.LineBasicMaterial({ color: PALETTES[palette].line, transparent: true, opacity: 0.8 }));
  const lines = new THREE.LineSegments(own(building.lines), lineMat); lines.name = "outlines"; B.add(lines); parts.outlines = lines;
  // 4. stage + songket border
  piece("stage", stageGeometry(ix * 2 - 0.004, -iy - 0.03, -L.depth, L.stageFront));
  // 5. title
  const T = titleGeometry(titleShapes, { ...L.title, y: L.title.y }, H);
  piece("title", T.geometry).position.z = L.title.z;
  await pause();

  /* ---- final places (for the shadow lookup) + the points that must stay on screen ---- */
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  root.traverse((o) => { if (o.isMesh) { const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld); o.material.uniforms.uFinal.value.copy(m); o.material.uniforms.uFinalN.value.getNormalMatrix(m); } });
  const depths = {};                                    // z range of every layer (tests: they must stand at different depths)
  for (const [k, g] of Object.entries(parts)) { if (k === "outlines") continue; const b = new THREE.Box3().setFromObject(g); depths[k] = [+b.min.z.toFixed(3), +b.max.z.toFixed(3)]; }
  const fit = [], corners = (x0, x1, y0, y1, z0, z1) => { for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) fit.push(new THREE.Vector3(x, y, z)); };
  const bx = (x) => (x - mid) * L.scale, bz = (z) => z * L.scale + L.wingZ, by = (y) => y * L.scale + floorY;
  corners(-0.512, 0.512, -H / 2 - 0.012, H / 2 + 0.012, -0.04, 0.02); corners(-ix - 0.02, ix + 0.02, -iy - 0.02, iy + 0.02, -L.depth - 0.012, -L.depth);
  corners(-ix, ix, -iy - 0.03, floorY, 0, L.stageFront + 0.012);
  { const t = building.tower, x = bx(t.x), z = bz(t.z), r = t.r * L.scale; corners(x - r, x + r, floorY, by(17), z, z); corners(x - r * 0.45, x + r * 0.45, floorY, by(17), z - r, z + r); corners(x, x, by(building.height), by(building.height), z, z); corners(x - 2.7 * L.scale, x + 2.7 * L.scale, by(20.6), by(23), z, z); }
  if (building.entrance) { const e = building.entrance; corners(bx(e.x - e.w / 2), bx(e.x + e.w / 2), floorY, by(e.height), bz(e.z), bz(e.z)); }
  for (const [x0, y0, x1, y1] of T.boxes) corners(x0, x1, y0, y1, L.title.z, L.title.z + T.depth);

  /* ONE shadow picture, seen from the light. Call once, with everything in its final place. */
  let target = null;
  function bakeShadow(renderer, size = 1024) {
    if (!shadows) return;
    target = new THREE.WebGLRenderTarget(size, size, { depthTexture: new THREE.DepthTexture(size, size, THREE.UnsignedIntType), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 6), v = new THREE.Vector3(), b = new THREE.Box3();
    cam.position.copy(LIGHT).multiplyScalar(3); cam.lookAt(0, 0, 0); cam.updateMatrixWorld();
    for (const p of fit) b.expandByPoint(v.copy(p).applyMatrix4(cam.matrixWorldInverse));
    Object.assign(cam, { left: b.min.x - 0.03, right: b.max.x + 0.03, bottom: b.min.y - 0.03, top: b.max.y + 0.03, near: -b.max.z - 0.05, far: -b.min.z + 0.05 }); cam.updateProjectionMatrix();
    uShadowM.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); uTexel.value.set(1 / size, 1 / size);
    // a separate scene with plain copies in box space (the real pieces may already be moving)
    const sc = new THREE.Scene(), solid = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, colorWrite: false }), cuts = [];
    root.traverse((o) => { if (!o.isMesh || !o.material.uniforms || !o.material.uniforms.uFinal || NO_CAST.test(o.name)) return;      // (motifs and glitter are not part of the box)
      const U = o.material.uniforms; let m = solid;
      if (o.material.defines.CUT) { m = new THREE.MeshBasicMaterial({ map: U.uMap.value, alphaTest: 0.5, side: THREE.DoubleSide, colorWrite: false }); cuts.push(m); }
      const c = new THREE.Mesh(o.geometry, m); c.matrixAutoUpdate = false; c.matrix.copy(U.uFinal.value); c.frustumCulled = false; sc.add(c); });
    const old = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.autoClear = true;
    renderer.setRenderTarget(target); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(old); renderer.autoClear = auto;
    solid.dispose(); cuts.forEach((m) => m.dispose()); uShadow.value = target.depthTexture;
  }

  const stats = () => { let triangles = 0, draws = 0; root.traverse((o) => { if (o.isMesh) { triangles += o.geometry.attributes.position.count / 3; draws++; } else if (o.isLineSegments) draws++; }); return { triangles: Math.round(triangles), buildingTriangles: Math.round(building.pieces.reduce((a, p) => a + p.triangles, 0)), lines: lines.geometry.attributes.position.count / 2, draws, depths }; };
  /* card lost: fade everything together */
  function setFade(k) {
    uOpacity.value = k; lineMat.opacity = 0.8 * k;
    for (const m of materials) m.transparent = k < 1;
  }
  return { root, parts, layout: L, H, fit, building: { scale: L.scale, floorY }, bakeShadow, stats, setFade, uShadowOn, uSoft,
    dispose() { root.removeFromParent(); for (const d of disposables) d.dispose(); if (target) { target.depthTexture.dispose(); target.dispose(); target = null; } uShadow.value = null; } };
}

/* ======================= FIT TO THE SCREEN =======================
   Finds where the box must float (camera space) so that, turned by `quat`, all `points` fit inside `area`
   and it is as big as possible. area = { x0, x1, y0, y1 } in −1…1 screen units (y up).
   The size never changes, only the distance: nearer = bigger. Turned box too wide → it moves a little further away.
   Give it the same `state` every frame: it starts from the last answer, so a few steps are enough. */
export function createFitter(points, size = 1) {
  const n = points.length, P = new Float32Array(n * 3), v = new THREE.Vector3(), state = { d: 3 * size, x: 0, y: 0, fresh: true };
  return (quat, camera, area, out) => {
    const E = camera.projectionMatrix.elements, px = E[0], py = E[5], W = area.x1 - area.x0, H = area.y1 - area.y0, s = state;
    for (let i = 0; i < n; i++) v.copy(points[i]).applyQuaternion(quat).multiplyScalar(size).toArray(P, i * 3);
    for (let k = s.fresh ? 20 : 5; k > 0; k--) {
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
      for (let i = 0; i < n * 3; i += 3) {
        const z = Math.max(0.05 * size, s.d - P[i + 2]), sx = (P[i] + s.x) * px / z, sy = (P[i + 1] + s.y) * py / z;
        if (sx < a0) a0 = sx; if (sx > a1) a1 = sx; if (sy < b0) b0 = sy; if (sy > b1) b1 = sy;
      }
      s.x += ((area.x0 + area.x1) / 2 - (a0 + a1) / 2) * s.d / px; s.y += ((area.y0 + area.y1) / 2 - (b0 + b1) / 2) * s.d / py;
      s.d *= 1 + (Math.max((a1 - a0) / W, (b1 - b0) / H) - 1) * 0.9;
    }
    s.fresh = false;
    return out.set(s.x, s.y, -s.d);
  };
}

/* the free part of the screen: `share` of the width, between the top chip / sound button and the message above the Explore button */
export function freeArea(share = 0.87) {
  const rect = (sel) => {                               // also measures buttons that are still hidden
    const el = document.querySelector(sel); if (!el) return null;
    const was = el.hidden; el.hidden = false; const r = el.getBoundingClientRect(); el.hidden = was; return r;
  };
  const top = Math.max(rect("#btn-mute").bottom, rect(".chip-title").bottom) + 8, msg = rect("#intro-msg"), bottom = Math.min(rect("#btn-explore").top, msg ? msg.top : Infinity) - 10;
  return { x0: -share, x1: share, y0: 1 - 2 * bottom / innerHeight, y1: 1 - 2 * top / innerHeight, top, bottom };
}
