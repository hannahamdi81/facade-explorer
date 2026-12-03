/* =========================================================
   ELEMENTS DATA: the file you will edit the most.
   ---------------------------------------------------------
   For each of the 5 facade elements:
   - id      : short name (don't change it)
   - name    : title shown on the info card
   - model   : path to the .glb 3D model
   - hotspot : where the pulsing dot sits on the facade photo,
               in % from the LEFT (x) and from the TOP (y).
               Tip: open the site with  ?edit  at the end of the
               address and tap the photo to read off x / y values.
   - style / material / func : info card text
   - color   : accent colour of the hotspot
   ========================================================= */

/* ##########################################################
   ##  ⚠⚠  DRAFT INFO TEXT: NOT YET CHECKED  ⚠⚠             ##
   ##  All style / material / func text and BUILDING_INTRO  ##
   ##  are DRAFTS written by Claude. Check them against the ##
   ##  Measured Drawing Report before the exhibition, then  ##
   ##  delete each "DRAFT" comment once that text is right. ##
   ########################################################## */

/* Facade photo. To swap it, replace assets/images/facade.jpg with a new
   photo using the SAME file name. If facade.jpg is missing, the cartoon
   placeholder drawing is shown instead. */
const FACADE_IMAGE = "assets/images/facade.jpg";
const FACADE_FALLBACK = "assets/images/facade-placeholder.svg";

const ELEMENTS = [
  {
    id: "arch",
    name: "Arches",
    model: "assets/models/arch.glb",
    hotspot: { x: 50, y: 80 },
    color: "#FFC93C",
    // DRAFT: check style / material / func against the Measured Drawing Report
    style: "Indo-Saracenic (Mughal-inspired), a colonial-era blend of Islamic and British design.",
    material: "Brick with lime plaster. Red brick and white bands outline the curve.",
    func: "The arcade forms a shaded verandah. It keeps out the tropical sun and rain and lets the breeze through.",
  },
  {
    id: "tower",
    name: "Octagonal Corner Tower",
    model: "assets/models/tower.glb",
    hotspot: { x: 12.5, y: 55 },
    color: "#8FD3F4",
    // DRAFT: check style / material / func against the Measured Drawing Report
    style: "Mughal-inspired eight-sided tower, a key feature of Indo-Saracenic buildings.",
    material: "Load-bearing brick, banded in red brick and white plaster.",
    func: "It marks and strengthens the corner of the building, and makes it a landmark that can be seen from the street.",
  },
  {
    id: "dome",
    name: "Dome",
    model: "assets/models/dome.glb",
    hotspot: { x: 87.5, y: 18 },
    color: "#9B7BEA",
    // DRAFT: check style / material / func against the Measured Drawing Report
    style: "Onion-shaped Mughal-style dome (cupola) above the towers.",
    material: "Rendered brick masonry. (Please check: possibly with a metal finial.)",
    func: "Mostly symbolic and decorative. It gives the skyline its distinctive Moorish silhouette.",
  },
  {
    id: "pilaster",
    name: "Pilaster",
    model: "assets/models/pilaster.glb",
    hotspot: { x: 39, y: 45 },
    color: "#FF7A6B",
    // DRAFT: check style / material / func against the Measured Drawing Report
    style: "Classical (European) influence: a flat column set into the wall.",
    material: "Brick, finished with plaster mouldings at the base and capital.",
    func: "Divides the facade into rhythmic bays and adds a little stiffness to the wall.",
  },
  {
    id: "brick",
    name: "Red & White Brick",
    model: "assets/models/brick.glb",
    hotspot: { x: 66, y: 66 },
    color: "#FFA94D",
    // DRAFT: check style / material / func against the Measured Drawing Report
    style: "'Blood and bandage' style, typical of architect A.B. Hubback's buildings in Kuala Lumpur.",
    material: "Exposed red clay brick alternating with white plastered bands.",
    func: "Decorative striping that makes the facade lively and ties it to neighbouring buildings around Dataran Merdeka.",
  },
];

/* DRAFT: short intro shown above the facade. Please check. */
const BUILDING_INTRO =
  "Built in 1905 and designed by A.B. Hubback, this building first served the Federated Malay States Railways. Today it is the National Textile Museum.";
