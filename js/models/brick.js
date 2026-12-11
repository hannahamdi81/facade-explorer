/* =========================================================
   RED & WHITE BRICK: a wall section showing the banding.
   Reference photo: reference/red_brick_and_white_band.jpg
   ========================================================= */
import { COLORS, makeMaterials, ModelBuilder, box, sweep, rectPath, BRICK } from "./common.js";

export const VERSION = "v1";

/* ====== EDIT HERE: sizes in metres, colours ====== */
export const PARAMS = {
  width: 2.25,           // wall length (10 bricks, so the bricks end neatly)
  thickness: 0.34,       // 1½ bricks thick
  plinth: 0.3,           // white base at the bottom
  brickCourses: 6,       // brick rows in each red band (6 × 75 mm = 0.45 m; measured 0.40–0.45)
  whiteBand: 0.44,       // height of each white plaster band (measured: 0.43–0.45)
  bandCount: 3,          // how many red bands
  bandProjection: 0.025, // the white bands stand out from the brick face a little
  toothing: true,        // right end left "unfinished" to show how the bricks overlap
  colors: { ...COLORS },
};
/* ================================================= */

export function build(P = PARAMS) {
  const course = BRICK.height + BRICK.joint, half = (BRICK.length + BRICK.joint) / 2;
  const W = P.width, T = P.thickness, bh = P.brickCourses * course;
  // where the red bands are (the material paints bricks only there)
  const bands = [];
  for (let i = 0, y = P.plinth; i < P.bandCount; i++, y += bh + P.whiteBand) bands.push([y, y + bh]);
  const M = new ModelBuilder(makeMaterials(P.colors, bands));

  // plinth: white base with a small moulded foot
  M.add("plinth", "plaster", sweep(rectPath(-W / 2, -T / 2, W / 2, T / 2),
    [[0.06, 0], [0.06, 0.12], [0.03, 0.16], [0.03, P.plinth - 0.02], [P.bandProjection, P.plinth]], { capBottom: true }));

  let top = P.plinth;
  bands.forEach(([y0, y1], i) => {
    // red brick band: the wall core, with a toothed right end (every other row sticks out half a brick)
    const coreW = P.toothing ? W - half : W;
    M.add("redBrick", "banded", box(coreW, bh, T, [-(W - coreW) / 2, y0, 0]));
    if (P.toothing) for (let c = 1; c < P.brickCourses; c += 2)
      M.add("redBrick", "banded", box(half, course, T, [W / 2 - half / 2, y0 + c * course, 0]));
    // white plaster band, standing out a little
    const wh = i === bands.length - 1 ? P.whiteBand * 0.6 : P.whiteBand;
    const ww = (P.toothing ? W - half : W) + 2 * P.bandProjection;
    M.add("whiteBand", "plaster", box(ww, wh, T + 2 * P.bandProjection, [-(W + 2 * P.bandProjection - ww) / 2, y1, 0]));
    top = y1 + wh;
  });
  const m = M.build("Red & White Brick");
  m.userData.height = top;
  return m;
}
