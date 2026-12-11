/* =========================================================
   ELEMENTS DATA: the file you will edit the most.
   ---------------------------------------------------------
   For each of the 5 facade elements:
   - id      : short name (don't change it)
   - name    : title shown in AR
   - model   : which 3D model to show (built in code, see js/models/index.js;
               Arches use `types` instead)
   - hotspot : where the pulsing dot sits on the facade picture,
               in % from the LEFT (x) and from the TOP (y).
               Tip: open the site with ?edit&skip and tap the facade.
   - color   : accent colour of the dot and labels
   - labels  : the 3D INFOGRAPHIC: 3–4 floating labels with arrows
       title  : short bold title
       text   : ONE short sentence (about 60 characters max)
       point  : [x, y, z] where the arrow touches the model, in METRES
                on the model (x = 0 on the centre line; y = height above the
                model's floor: the street, the verandah floor for the Pointed and
                Rounded arches, the top of the tower cornice for the Dome;
                z = towards you, 0 = the wall face). Tip: ?models&labels shows them.
       offset : only its sign matters: [-1, 0, 0] = label leans left, [1, 0, 0] = right
   ========================================================= */

/* ##########################################################
   ##  ⚠⚠  DRAFT LABEL TEXT: NOT YET CHECKED  ⚠⚠            ##
   ##  All label titles/texts and BUILDING_INTRO are DRAFTS ##
   ##  written by Claude. Check them against the Measured   ##
   ##  Drawing Report, then delete each "DRAFT" comment.    ##
   ##  Arrow points match the code-built models (Phase C2). ##
   ##  If a model's sizes change, check its points here.    ##
   ########################################################## */

/* The facade picture is set in js/config.js → EXPLORE.facadeImage */

const ELEMENTS = [
  {
    id: "arch",
    name: "Arches",
    hotspot: { x: 50, y: 82 },
    color: "#FFC93C",
    // 3 arch types in a frame: [top-left, top-right, bottom-centre]
    types: [
      {
        id: "horseshoe", name: "Horseshoe Arch", model: "horseshoe",
        // DRAFT labels
        labels: [
          { title: "Horseshoe curve", text: "The curve goes past a half-circle, so the base is narrower.", point: [-1.41, 3.0, 0.05], offset: [-1, 0, 0] },
          { title: "Arch ring", text: "White plaster ring with a very slight point at the top.", point: [0, 4.58, 0.05], offset: [1, 0, 0] },
          { title: "Impost block", text: "A moulded block where the arch starts to rise.", point: [1.4, 2.66, 0.08], offset: [1, 0, 0] },
          { title: "Fan-light grille", text: "Iron bars spread out like a fan above the gate.", point: [0.5, 3.6, -0.18], offset: [-1, 0, 0] },
        ],
      },
      {
        id: "pointed", name: "Pointed Arch", model: "pointed",
        // DRAFT labels
        labels: [
          { title: "Pointed apex", text: "Two curves meet at a point at the top.", point: [0, 4.1, 0.05], offset: [1, 0, 0] },
          { title: "Inward curve", text: "Like a horseshoe arch, it curves inward at the springing.", point: [-0.66, 2.2, 0.05], offset: [-1, 0, 0] },
          { title: "Slender column", text: "Thin columns with capitals carry the arcade.", point: [-0.825, 1.2, -0.14], offset: [-1, 0, 0] },
          { title: "Balustrade", text: "A low wall with round-topped slots along the verandah.", point: [1.65, 0.5, -0.155], offset: [1, 0, 0] },
        ],
      },
      {
        id: "rounded", name: "Rounded Arch", model: "rounded",
        // DRAFT labels
        labels: [
          { title: "Round arch", text: "A smooth half-circle crowns the wide side bays.", point: [0, 4.3, 0.05], offset: [1, 0, 0] },
          { title: "Inward curve", text: "It also turns inward below its centre, a horseshoe feature.", point: [-1.37, 2.73, 0.05], offset: [-1, 0, 0] },
          { title: "Column + capital", text: "Each side springs from a column with a tall block above.", point: [1.34, 2.2, 0.03], offset: [1, 0, 0] },
          { title: "Banded pier", text: "Brick piers with white bands sit between the arches.", point: [-1.83, 1.1, 0], offset: [-1, 0, 0] },
        ],
      },
    ],
  },
  {
    id: "tower",
    name: "Octagonal Corner Tower",
    model: "tower",
    hotspot: { x: 33, y: 12 },
    color: "#8FD3F4",
    // DRAFT labels
    labels: [
      { title: "Top cornice", text: "A deep projecting cornice carries the dome above.", point: [0, 16.6, 3.53], offset: [1, 0, 0] },
      { title: "Jali windows", text: "Cusped heads filled with lattice, over louvred shutters.", point: [0, 14.2, 2.97], offset: [-1, 0, 0] },
      { title: "Round-headed openings", text: "Each of the 8 sides has an arched opening.", point: [0, 8.2, 3.18], offset: [1, 0, 0] },
      { title: "Blind arches", text: "Pointed horseshoe arches, set into the wall at the base.", point: [0, 4.3, 3.18], offset: [-1, 0, 0] },
    ],
  },
  {
    id: "dome",
    name: "Dome",
    model: "dome",
    hotspot: { x: 50, y: 12 },
    color: "#9B7BEA",
    // DRAFT labels (check the dome material in the Measured Drawing Report)
    labels: [
      { title: "Stepped finial", text: "Stacked rings and a tall spire finish the skyline.", point: [0, 7.6, 1.1], offset: [1, 0, 0] },
      { title: "Onion dome", text: "A bulb shape on a round drum, inspired by Mughal design.", point: [-1.5, 3.68, 2.26], offset: [-1, 0, 0] },
      { title: "Small domes", text: "A ring of 8 little domes, each with its own finial.", point: [1.07, 0.85, 3.2], offset: [1, 0, 0] },
      { title: "Serrated parapet", text: "A crown of pointed petals around the base.", point: [-0.24, 0.3, 3.5], offset: [-1, 0, 0] },
    ],
  },
  {
    id: "pilaster",
    name: "Pilaster",
    model: "pilaster",
    hotspot: { x: 28.5, y: 45 },
    color: "#FF7A6B",
    // DRAFT labels
    labels: [
      { title: "Chhatri", text: "A small domed pavilion on slender columns.", point: [4.34, 16.2, 0.24], offset: [1, 0, 0] },
      { title: "Wide eave", text: "The roof overhangs far, held by curved brackets.", point: [-4.34, 14.78, 1.49], offset: [-1, 0, 0] },
      { title: "Stepped pier", text: "Banded piers step forward in layers from the wall.", point: [-5.55, 7.0, 0.65], offset: [-1, 0, 0] },
      { title: "Plinth", text: "A white moulded base runs along the bottom.", point: [5.5, 0.6, 0.75], offset: [1, 0, 0] },
    ],
  },
  {
    id: "brick",
    name: "Red & White Brick",
    model: "brick",
    hotspot: { x: 71.5, y: 47 },
    color: "#FFA94D",
    // DRAFT labels
    labels: [
      { title: "Brick bond", text: "Bricks overlap row by row to keep the wall strong.", point: [1.1, 2.19, 0.17], offset: [1, 0, 0] },
      { title: "White band", text: "Plaster bands stand out a little: 'blood and bandage'.", point: [0.3, 1.9, 0.195], offset: [-1, 0, 0] },
      { title: "Red brick", text: "Exposed clay bricks give the warm red colour.", point: [-0.5, 1.42, 0.17], offset: [-1, 0, 0] },
      { title: "Plinth", text: "A white base protects the wall from rain splash.", point: [-0.6, 0.15, 0.2], offset: [1, 0, 0] },
    ],
  },
];

/* DRAFT: short building intro (for later use). Please check. */
const BUILDING_INTRO =
  "Built in 1905 and designed by A.B. Hubback, this building first served the Federated Malay States Railways. Today it is the National Textile Museum.";
