/* =========================================================
   ELEMENTS DATA: the file you will edit the most.
   ---------------------------------------------------------
   For each of the 5 facade elements:
   - id      : short name (don't change it)
   - name    : title shown in AR
   - model   : which 3D model to show (built in code, see js/models/index.js;
               Arches use `types` instead)
   - anchor  : where the pulsing dot sits on the 3D facade, in METRES:
               [x, y, z] with x = 0 on the entrance centre line (+ = right),
               y = height above the street, z = towards the street (0 = wing front wall).
               Tip: open the site with ?edit&skip and tap the facade.
   - color   : accent colour of the dot and labels
   - labels  : the INFOGRAPHIC: 3–4 labels with leader lines
       title  : short bold title
       text   : ONE short line (about 35 characters max)
       point  : [x, y, z] where the arrow touches the model, in METRES
                on the model (x = 0 on the centre line; y = height above the
                model's floor: the street, the verandah floor for the Pointed and
                Rounded arches, the top of the tower cornice for the Dome;
                z = towards you, 0 = the wall face). Tip: ?models&labels shows them.
       (Left / right is chosen automatically so labels never overlap.)
   ========================================================= */

/* ##########################################################
   ##  ⚠⚠  DRAFT LABEL TEXT: NOT YET CHECKED  ⚠⚠            ##
   ##  All label titles/texts and BUILDING_INTRO are DRAFTS ##
   ##  written by Claude. Check them against the Measured   ##
   ##  Drawing Report, then delete each "DRAFT" comment.    ##
   ##  Arrow points match the code-built models (Phase C2). ##
   ##  If a model's sizes change, check its points here.    ##
   ########################################################## */

/* The facade is the 3D model built in code: js/models/facade.js */

const ELEMENTS = [
  {
    id: "arch",
    name: "Arches",
    anchor: [-26.72, 7.6, 0.25],      // left wing, rounded arch bay
    color: "#F2B705",
    // 3 arch types in a frame: [top-left, top-right, bottom-centre]
    types: [
      {
        id: "horseshoe", name: "Horseshoe Arch", model: "horseshoe",
        // DRAFT labels
        labels: [
          { title: "Horseshoe curve", text: "Goes past a half-circle at the base.", point: [-1.41, 3.0, 0.05] },
          { title: "Arch ring", text: "White ring, a slight point on top.", point: [0, 4.58, 0.05] },
          { title: "Impost block", text: "Moulded block where the arch rises.", point: [1.4, 2.66, 0.08] },
          { title: "Fan-light grille", text: "Iron bars fan out above the gate.", point: [0.5, 3.6, -0.18] },
        ],
      },
      {
        id: "pointed", name: "Pointed Arch", model: "pointed",
        // DRAFT labels
        labels: [
          { title: "Pointed apex", text: "Two curves meet at a point.", point: [0, 4.1, 0.05] },
          { title: "Inward curve", text: "Turns inward where it springs.", point: [-0.66, 2.2, 0.05] },
          { title: "Slender column", text: "Thin columns carry the arcade.", point: [-0.825, 1.2, -0.14] },
          { title: "Balustrade", text: "Low pierced wall on the verandah.", point: [1.65, 0.5, -0.155] },
        ],
      },
      {
        id: "rounded", name: "Rounded Arch", model: "rounded",
        // DRAFT labels
        labels: [
          { title: "Round arch", text: "A half-circle over the wide bays.", point: [0, 4.3, 0.05] },
          { title: "Inward curve", text: "Turns inward below its centre.", point: [-1.37, 2.73, 0.05] },
          { title: "Column + capital", text: "A tall block above each column.", point: [1.34, 2.2, 0.03] },
          { title: "Banded pier", text: "Brick with white plaster bands.", point: [-1.83, 1.1, 0] },
        ],
      },
    ],
  },
  {
    id: "tower",
    name: "Octagonal Corner Tower",
    model: "tower",
    mirror: true,                     // the LEFT tower (mirror copy of the right one; label points follow)
    anchor: [-35.3, 13.6, 1.62],      // left tower body (top tier, above the Arches dot)
    color: "#5D8A8A",
    // DRAFT labels
    labels: [
      // Tower v3 faces: N = +z (street), E = +x (outer side), W = −x (front wing / verandah)
      { title: "Jali windows", text: "Lattice crowns on all 8 faces.", point: [0, 14.2, 2.97] },
      { title: "Front arches", text: "3 round arches at one level.", point: [0, 7.7, 2.9] },
      { title: "Stair openings", text: "Two step up with the spiral stair.", point: [3.05, 9.6, 0] },
      { title: "Verandah doors", text: "Ground + first floor.", point: [-3.0, 6.6, 0] },
      { title: "Blind arches", text: "5 pointed arches on the outer faces.", point: [2.22, 4.2, 2.22] },
    ],
  },
  {
    id: "dome",
    name: "Dome",
    model: "dome",
    anchor: [35.3, 21.0, 1.0],        // dome of the right tower
    color: "#B39ACD",
    // DRAFT labels (check the dome material in the Measured Drawing Report)
    labels: [
      { title: "Stepped finial", text: "Stacked rings and a tall spire.", point: [0, 7.6, 1.1] },
      { title: "Onion dome", text: "Mughal bulb shape on a round drum.", point: [-1.5, 3.68, 2.26] },
      { title: "Small domes", text: "8 little domes, each with a finial.", point: [1.07, 0.85, 3.2] },
      { title: "Serrated parapet", text: "Pointed petals around the base.", point: [-0.24, 0.3, 3.5] },
    ],
  },
  {
    id: "pilaster",
    name: "Pilaster",
    model: "pilaster",
    anchor: [0, 8.4, 0.35],           // central entrance bay
    color: "#FF6F3C",
    // DRAFT labels
    labels: [
      { title: "Chhatri", text: "Domed pavilion with a wide eave.", point: [4.34, 16.2, 0.24] },
      { title: "Crown arch", text: "Half-circle crown, petal edge.", point: [-0.95, 13.55, 0.14] },
      { title: "Stepped pier", text: "Banded layers step out from the wall.", point: [-5.55, 7.0, 0.65] },
      { title: "Entrance arch", text: "Horseshoe arch with a fan grille.", point: [1.35, 4.0, 0.07] },
    ],
  },
  {
    id: "brick",
    name: "Red & White Brick",
    model: "brick",
    anchor: [28.58, 9.9, 0.3],        // brick wall, right wing
    color: "#FF6F3C",
    // DRAFT labels
    labels: [
      { title: "Brick bond", text: "Bricks overlap row by row.", point: [1.1, 2.19, 0.17] },
      { title: "White band", text: "'Blood and bandage' plaster stripes.", point: [0.3, 1.9, 0.195] },
      { title: "Red brick", text: "Exposed clay gives the warm red.", point: [-0.5, 1.42, 0.17] },
      { title: "Plinth", text: "Protects the wall from rain splash.", point: [-0.6, 0.15, 0.2] },
    ],
  },
];

/* DRAFT: short building intro (for later use). Please check. */
const BUILDING_INTRO =
  "Built in 1905 and designed by A.B. Hubback, this building first served the Federated Malay States Railways. Today it is the National Textile Museum.";
