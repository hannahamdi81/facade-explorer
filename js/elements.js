/* =========================================================
   ELEMENTS DATA: the file you will edit the most.
   ---------------------------------------------------------
   For each of the 5 facade elements:
   - id      : short name (don't change it)
   - name    : title shown in AR
   - model   : path to the .glb 3D model (Arches use `types` instead)
   - hotspot : where the pulsing dot sits on the facade picture,
               in % from the LEFT (x) and from the TOP (y).
               Tip: open the site with ?edit&skip and tap the facade.
   - color   : accent colour of the dot and labels
   - labels  : the 3D INFOGRAPHIC: 3–4 floating labels with arrows
       title  : short bold title
       text   : ONE short sentence (about 60 characters max)
       point  : [x, y, z] where the arrow touches the model, in METRES
                on the model (0,0,0 = bottom centre; y = up; z = towards you)
       offset : [x, y, z] where the label floats, measured FROM the point
                (e.g. [-2, 0.5, 0] = 2 m to the left and 0.5 m up)
   ========================================================= */

/* ##########################################################
   ##  ⚠⚠  DRAFT LABEL TEXT: NOT YET CHECKED  ⚠⚠            ##
   ##  All label titles/texts and BUILDING_INTRO are DRAFTS ##
   ##  written by Claude. Check them against the Measured   ##
   ##  Drawing Report, then delete each "DRAFT" comment.    ##
   ##  Arrow points match the PLACEHOLDER models; adjust    ##
   ##  them when the real SketchUp models arrive.           ##
   ########################################################## */

/* The facade picture is set in js/config.js → EXPLORE.facadeImage */

const ELEMENTS = [
  {
    id: "arch",
    name: "Arches",
    hotspot: { x: 50, y: 82 },
    color: "#FFC93C",
    // 4 arch types, shown as a 2 × 2 grid: [top-left, top-right, bottom-left, bottom-right]
    types: [
      {
        id: "horseshoe", name: "Horseshoe Arch", model: "assets/models/arch-horseshoe.glb",
        // DRAFT labels
        labels: [
          { title: "Keystone", text: "The top stone locks the whole arch in place.", point: [0, 4.43, 0.35], offset: [0, 0.9, 0] },
          { title: "Horseshoe curve", text: "The curve continues past a half-circle.", point: [-1.6, 2.6, 0.3], offset: [-1.9, 0.6, 0] },
          { title: "Narrow springing", text: "The base of the opening is narrower than its widest point.", point: [1.45, 1.92, 0.3], offset: [1.9, 0.3, 0] },
          { title: "Pier", text: "Solid masonry posts carry the arch to the ground.", point: [-1.8, 0.9, 0.3], offset: [-1.5, -0.4, 0] },
        ],
      },
      {
        id: "pointed", name: "Pointed Arch", model: "assets/models/arch-pointed.glb",
        // DRAFT labels
        labels: [
          { title: "Pointed apex", text: "Two curves meet at a point, common in Islamic design.", point: [0, 5.05, 0.35], offset: [0, 0.9, 0] },
          { title: "Two centres", text: "Each side is drawn from a centre on the opposite side.", point: [-1.1, 3.7, 0.3], offset: [-1.9, 0.5, 0] },
          { title: "Springing line", text: "Where the curve starts to rise from the pier.", point: [1.5, 2.2, 0.3], offset: [1.9, 0.3, 0] },
          { title: "Pier", text: "Banded brick posts carry the weight down.", point: [-1.85, 0.9, 0.3], offset: [-1.4, -0.4, 0] },
        ],
      },
      {
        id: "tudor", name: "Tudor Arch", model: "assets/models/arch-tudor.glb",
        // DRAFT labels
        labels: [
          { title: "Flat point", text: "A low, four-centred arch with a gentle point.", point: [0, 3.57, 0.35], offset: [0, 0.9, 0] },
          { title: "Haunch", text: "Tight side curves turn into long, flat ones.", point: [-1.23, 2.78, 0.3], offset: [-1.8, 0.6, 0] },
          { title: "Low, wide opening", text: "A small rise gives a wide, calm doorway shape.", point: [1.5, 2.2, 0.3], offset: [1.9, 0.2, 0] },
          { title: "Pier", text: "Solid posts carry the arch to the ground.", point: [-1.85, 0.9, 0.3], offset: [-1.4, -0.4, 0] },
        ],
      },
      {
        id: "elliptical", name: "Elliptical Arch", model: "assets/models/arch-elliptical.glb",
        // DRAFT labels
        labels: [
          { title: "Crown", text: "The highest point of the smooth oval curve.", point: [0, 3.32, 0.35], offset: [0, 0.9, 0] },
          { title: "Elliptical curve", text: "Half an ellipse: wider than it is tall.", point: [-1.06, 2.84, 0.3], offset: [-1.8, 0.6, 0] },
          { title: "Springing line", text: "Where the curve starts to rise from the pier.", point: [1.5, 2.2, 0.3], offset: [1.9, 0.2, 0] },
          { title: "Pier", text: "Solid posts carry the arch to the ground.", point: [-1.85, 0.9, 0.3], offset: [-1.4, -0.4, 0] },
        ],
      },
    ],
  },
  {
    id: "tower",
    name: "Octagonal Corner Tower",
    model: "assets/models/tower.glb",
    hotspot: { x: 33, y: 12 },
    color: "#8FD3F4",
    // DRAFT labels
    labels: [
      { title: "Eight sides", text: "An octagon turns the corner and catches the light.", point: [-0.9, 4.0, 0.9], offset: [-2.4, 0.8, 0] },
      { title: "Banded walls", text: "Load-bearing brick with white plaster bands.", point: [1.0, 1.8, 0.85], offset: [2.4, -0.4, 0] },
      { title: "Cornice", text: "A projecting ledge marks the top of the tower.", point: [1.2, 7.35, 0.9], offset: [2.2, 0.6, 0] },
      { title: "Cupola roof", text: "A small roof crowns the corner, seen from the street.", point: [-0.5, 8.0, 0.5], offset: [-2.2, 0.8, 0] },
    ],
  },
  {
    id: "dome",
    name: "Dome",
    model: "assets/models/dome.glb",
    hotspot: { x: 50, y: 12 },
    color: "#9B7BEA",
    // DRAFT labels (check the dome material in the Measured Drawing Report)
    labels: [
      { title: "Drum", text: "The round base that lifts the dome up high.", point: [-1.0, 0.5, 0.85], offset: [-2.0, -0.3, 0] },
      { title: "Onion dome", text: "A bulb shape inspired by Mughal architecture.", point: [1.1, 2.2, 0.9], offset: [2.0, 0.2, 0] },
      { title: "Finial", text: "The pointed tip that finishes the skyline.", point: [0, 3.8, 0.1], offset: [-1.6, 0.7, 0] },
    ],
  },
  {
    id: "pilaster",
    name: "Pilaster",
    model: "assets/models/pilaster.glb",
    hotspot: { x: 28.5, y: 45 },
    color: "#FF7A6B",
    // DRAFT labels
    labels: [
      { title: "Base", text: "A wider foot spreads the load onto the plinth.", point: [0.3, 0.15, 0.2], offset: [1.1, -0.1, 0] },
      { title: "Shaft", text: "A flat column set into the wall, not free-standing.", point: [-0.2, 2.0, 0.13], offset: [-1.1, 0.2, 0] },
      { title: "Capital", text: "Plaster mouldings finish the top of the pilaster.", point: [0.3, 4.15, 0.22], offset: [1.1, 0.4, 0] },
    ],
  },
  {
    id: "brick",
    name: "Red & White Brick",
    model: "assets/models/brick.glb",
    hotspot: { x: 71.5, y: 47 },
    color: "#FFA94D",
    // DRAFT labels
    labels: [
      { title: "Red brick", text: "Exposed clay bricks give the warm red colour.", point: [-0.5, 1.2, 0.06], offset: [-1.2, 0.5, 0] },
      { title: "White band", text: "Plaster bands create the 'blood and bandage' look.", point: [0.5, 0.8, 0.06], offset: [1.3, -0.3, 0] },
      { title: "Brick bond", text: "Bricks overlap row by row to keep the wall strong.", point: [0.3, 1.65, 0.06], offset: [1.2, 0.6, 0] },
    ],
  },
];

/* DRAFT: short building intro (for later use). Please check. */
const BUILDING_INTRO =
  "Built in 1905 and designed by A.B. Hubback, this building first served the Federated Malay States Railways. Today it is the National Textile Museum.";
