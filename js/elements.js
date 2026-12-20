/* =========================================================
   ELEMENTS DATA: the TECHNICAL part of the 5 facade elements.
   ---------------------------------------------------------
   ALL THE WORDS (names, label titles + texts) are in js/content.js.
   Each label here has a `key` that matches a label in content.js.
   For each of the 5 facade elements:
   - id      : short name (don't change it)
   - model   : which 3D model to show (built in code, see js/models/index.js;
               Arches use `types` instead)
   - anchor  : where the pulsing dot sits on the 3D facade, in METRES:
               [x, y, z] with x = 0 on the entrance centre line (+ = right),
               y = height above the street, z = towards the street (0 = wing front wall).
               Tip: open the site with ?edit&skip and tap the facade.
   - color   : accent colour of the dot and labels
   - labels  : the INFOGRAPHIC: 3–5 labels with leader lines
       key    : matches the text in js/content.js
       point  : [x, y, z] where the arrow touches the model, in METRES
                on the model (x = 0 on the centre line; y = height above the
                model's floor: the street, the verandah floor for the Pointed and
                Rounded arches, the top of the tower cornice for the Dome;
                z = towards you, 0 = the wall face). Tip: ?models&labels shows them.
       (Left / right is chosen automatically so labels never overlap.)
   ========================================================= */

/* Arrow points match the code-built models (Phase C2).
   If a model's sizes change, check its points here. */

/* The facade is the 3D model built in code: js/models/facade.js */

const ELEMENTS = [
  {
    id: "arch",
    anchor: [-26.72, 7.6, 0.25],      // left wing, rounded arch bay
    color: "#F2B705",
    // 3 arch types in a frame: [top-left, top-right, bottom-centre]
    types: [
      {
        id: "horseshoe", model: "horseshoe",
        labels: [
          { key: "curve", point: [-1.41, 3.0, 0.05] },
          { key: "ring", point: [0, 4.58, 0.05] },
          { key: "impost", point: [1.4, 2.66, 0.08] },
          { key: "grille", point: [0.5, 3.6, -0.18] },
        ],
      },
      {
        id: "pointed", model: "pointed",
        labels: [
          { key: "apex", point: [0, 4.1, 0.05] },
          { key: "curve", point: [-0.66, 2.2, 0.05] },
          { key: "column", point: [-0.825, 1.2, -0.14] },
          { key: "balustrade", point: [1.65, 0.5, -0.155] },
        ],
      },
      {
        id: "rounded", model: "rounded",
        labels: [
          { key: "round", point: [0, 4.3, 0.05] },
          { key: "curve", point: [-1.37, 2.73, 0.05] },
          { key: "capital", point: [1.34, 2.2, 0.03] },
          { key: "pier", point: [-1.83, 1.1, 0] },
        ],
      },
    ],
  },
  {
    id: "tower",
    model: "tower",
    mirror: true,                     // the LEFT tower (mirror copy of the right one; label points follow)
    anchor: [-35.3, 13.6, 1.62],      // left tower body (top tier, above the Arches dot)
    color: "#5D8A8A",
    labels: [
      // Tower v3 faces: N = +z (street), E = +x (outer side), W = −x (front wing / verandah)
      { key: "jali", point: [0, 14.2, 2.97] },
      { key: "front", point: [0, 7.7, 2.9] },
      { key: "stair", point: [3.05, 9.6, 0] },
      { key: "doors", point: [-3.0, 6.6, 0] },
      { key: "blind", point: [2.22, 4.2, 2.22] },
    ],
  },
  {
    id: "dome",
    model: "dome",
    anchor: [35.3, 21.0, 1.0],        // dome of the right tower
    color: "#B39ACD",
    labels: [
      { key: "finial", point: [0, 7.6, 1.1] },
      { key: "onion", point: [-1.5, 3.68, 2.26] },
      { key: "small", point: [1.07, 0.85, 3.2] },
      { key: "parapet", point: [-0.24, 0.3, 3.5] },
    ],
  },
  {
    id: "pilaster",
    model: "pilaster",
    anchor: [0, 8.4, 0.35],           // central entrance bay
    color: "#FF6F3C",
    labels: [
      { key: "chhatri", point: [4.34, 16.2, 0.24] },
      { key: "crown", point: [-0.95, 13.55, 0.14] },
      { key: "pier", point: [-5.55, 7.0, 0.65] },
      { key: "entrance", point: [1.35, 4.0, 0.07] },
    ],
  },
  {
    id: "brick",
    model: "brick",
    anchor: [28.58, 9.9, 0.3],        // brick wall, right wing
    color: "#FF6F3C",
    labels: [
      { key: "bond", point: [1.1, 2.19, 0.17] },
      { key: "band", point: [0.3, 1.9, 0.195] },
      { key: "red", point: [-0.5, 1.42, 0.17] },
      { key: "plinth", point: [-0.6, 0.15, 0.2] },
    ],
  },
];

/* ---- fill in the words from js/content.js (names, label titles + texts) ---- */
(function mergeContent() {
  const fill = (target, src) => {
    target.name = src.name;
    if (target.labels) target.labels = target.labels.map((l) => {
      const t = src.labels[l.key];
      if (!t) console.warn("content.js has no label", l.key);
      return { ...l, title: t ? t.title : l.key, text: t ? t.text : "" };
    });
  };
  for (const el of ELEMENTS) {
    const src = CONTENT.elements[el.id];
    fill(el, src);
    if (el.types) for (const ty of el.types) fill(ty, src.types[ty.id]);
  }
})();

const BUILDING_INTRO = CONTENT.buildingIntro.text;
