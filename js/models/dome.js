/* =========================================================
   DOME: the onion dome that crowns each corner tower.
   Serrated parapet · ring of 8 small domes with finials · drum ·
   onion dome · stepped finial rings · spire. Clean white finish.
   References: reference/dome_1…4.jpg, measured drawing
   (numbers in reference/measurements.txt).
   Heights below are from the STREET (as in the drawing); the model
   starts at `base` (the top of the tower cornice).
   ========================================================= */
import {
  COLORS, makeMaterials, ModelBuilder, octPath, sweep, lathe, smoothProfile, cushion, shape, extrude, archOpening,
} from "./common.js";

export const VERSION = "v1";

/* ====== EDIT HERE: sizes in metres, colours ====== */
export const PARAMS = {
  base: 16.92,                // top of the tower cornice = bottom of this model
  deckAcrossFlats: 7.05,      // octagonal deck the dome stands on
  deckHeight: 0.12,
  parapet: { height: 0.35, petalWidth: 0.44, perSide: 6, thickness: 0.1 },  // serrated (petal) parapet
  smallDomes: {
    count: 8, radius: 2.8,    // distance from the centre (they sit at the corners of the octagon)
    bulbBottom: 17.3, bulbTop: 18.3, bulbRadius: 0.7, capTop: 18.5, knob: 18.65, tip: 19.5,
  },
  drum: { radius: 2.45, top: 19.2, rings: [19.0, 19.12] },
  // onion dome outline: [radius, height] measured on the drawing, bottom → top
  onion: [[2.45, 19.2], [2.51, 19.7], [2.65, 20.2], [2.71, 20.6], [2.68, 21.1], [2.58, 21.5], [2.30, 22.15],
          [1.94, 22.6], [1.32, 23.06], [0.98, 23.45], [0.9, 23.75]],
  // stepped finial: rings [radius, bottom, top] with thinner necks between them
  finialRings: [[1.08, 23.75, 23.95], [1.10, 24.2, 24.9], [0.75, 25.0, 25.4], [0.48, 25.97, 26.3], [0.25, 26.4, 26.6]],
  necks: [0.72, 0.55, 0.38, 0.2],
  spire: { bottom: 26.6, top: 29.43, radius: 0.12 },
  colors: { ...COLORS },
};
/* ================================================= */

export function build(P = PARAMS) {
  const M = new ModelBuilder(makeMaterials(P.colors));
  const y = (h) => h - P.base;                 // street height → model height
  const rDeck = P.deckAcrossFlats / 2;

  // ---------- base deck ----------
  M.add("base", "plaster", sweep(octPath(rDeck), [[0, 0], [0, P.deckHeight]], { capBottom: true }));

  // ---------- serrated parapet: pointed petals along the deck edge ----------
  const pp = P.parapet, side = P.deckAcrossFlats * Math.tan(Math.PI / 8);
  const outline = archOpening({ span: pp.petalWidth, centreY: 0.02, point: pp.petalWidth * 0.34, segs: 8 }, 0);
  const tallest = Math.max(...outline.map((q) => q[1]));
  const petal = shape(outline.map(([px, py]) => [px, (py * pp.height) / tallest]));     // stretched to the parapet height
  for (let k = 0; k < 8; k++) {
    for (let i = 0; i < pp.perSide; i++) {
      const x = -side / 2 + (side / pp.perSide) * (i + 0.5);
      const g = extrude(petal, pp.thickness, -pp.thickness);
      g.translate(x, P.deckHeight, rDeck - 0.02);
      M.add("serratedParapet", "dome", g.rotateY(-k * Math.PI / 4));
    }
  }

  // ---------- ring of small domes with finials ----------
  const sd = P.smallDomes;
  const bulbH = sd.bulbTop - sd.bulbBottom, r = sd.bulbRadius;
  const small = [
    [0.3, P.deckHeight], [0.3, y(sd.bulbBottom)],      // pedestal
    ...smoothProfile([[0.32, y(sd.bulbBottom)], [r * 0.9, y(sd.bulbBottom) + bulbH * 0.22], [r, y(sd.bulbBottom) + bulbH * 0.45],
      [r * 0.86, y(sd.bulbBottom) + bulbH * 0.75], [r * 0.45, y(sd.bulbTop)]], 14),
    [r * 0.78, y(sd.bulbTop)], [r * 0.78, y(sd.bulbTop) + 0.04], [0.1, y(sd.capTop)],           // conical cap
    [0.04, y(sd.capTop) + 0.03], ...cushion(0.09, y(sd.knob) - 0.08, y(sd.knob) + 0.08, 0.04, 6),
    [0.05, y(sd.knob) + 0.1], [0.0, y(sd.tip)],                                                   // spike
  ];
  for (let k = 0; k < sd.count; k++) {
    const a = Math.PI / 8 + (k * 2 * Math.PI) / sd.count;   // at the corners, like the drawing
    M.add(`smallDomes/smallDome${k + 1}`, "dome", lathe(small, 18, [sd.radius * Math.sin(a), 0, sd.radius * Math.cos(a)]));
  }

  // ---------- drum with ring mouldings ----------
  const dr = P.drum.radius;
  M.add("drum", "dome", lathe([[dr, P.deckHeight], [dr, y(P.drum.top)]], 48));
  for (const ry of P.drum.rings) M.add("drum", "dome", lathe(cushion(dr + 0.07, y(ry), y(ry) + 0.08, dr - 0.01, 4), 48));

  // ---------- onion dome ----------
  M.add("onionDome", "dome", lathe(smoothProfile(P.onion.map(([rr, h]) => [rr, y(h)]), 40), 48));

  // ---------- stepped finial rings ----------
  const prof = [];
  const rings = P.finialRings;
  rings.forEach(([rr, b, t], i) => {
    prof.push(...cushion(rr, y(b), y(t), i === 0 ? 0.9 : P.necks[i - 1], 8));
    if (i < rings.length - 1) { prof.push([P.necks[i], y(t) + 0.02], [P.necks[i], y(rings[i + 1][1]) - 0.02]); }
  });
  prof.push([0.15, y(rings[rings.length - 1][2])], [0, y(rings[rings.length - 1][2]) + 0.01]);
  M.add("finial", "dome", lathe(prof, 32));

  // ---------- spire ----------
  const sp = P.spire;
  M.add("spire", "dome", lathe([[sp.radius * 1.4, y(sp.bottom)], [sp.radius * 1.4, y(sp.bottom) + 0.06], [sp.radius, y(sp.bottom) + 0.1],
    [sp.radius * 0.55, y(sp.bottom) + (sp.top - sp.bottom) * 0.5], [0, y(sp.top)]], 16));

  const m = M.build("Dome");
  m.userData.height = y(sp.top);
  return m;
}
