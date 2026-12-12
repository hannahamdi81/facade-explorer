/* =========================================================
   MODEL LIST: every 3D model built in code.
   id → which file builds it + its reference photos (for ?models).
   Each model file has VERSION and a PARAMS box at the top.
   ========================================================= */
const R = "reference/";
export const MODELS = {
  horseshoe: { name: "Horseshoe Arch", file: "./arch-horseshoe.js", refs: ["horseshoe_arch.jpg", "pilaster_6.jpg", "pilaster_5.jpg"] },
  pointed: { name: "Pointed Arch", file: "./arch-pointed.js", refs: ["pointed_arches.jpg", "tower_5.jpg"] },
  rounded: { name: "Rounded Arch", file: "./arch-rounded.js", refs: ["rounded_arch.jpg"] },
  tower: { name: "Octagonal Corner Tower", file: "./tower.js", refs: ["tower_10.jpg", "tower_6.jpg", "tower_9.jpg", "tower_8.jpg", "tower_5.jpg", "tower_3.jpg", "tower_1.jpg", "tower_2.jpg", "tower_7.jpg"] },
  dome: { name: "Dome", file: "./dome.js", refs: ["dome_4.jpg", "dome_3.jpg", "dome_1.jpg", "dome_2.jpg"] },
  pilaster: { name: "Pilaster", file: "./pilaster.js", refs: ["pilaster_4.jpg", "pilaster_7.jpg", "pilaster_5.jpg", "pilaster_1.jpg", "pilaster_2.jpg", "pilaster_3.jpg"] },
  brick: { name: "Red & White Brick", file: "./brick.js", refs: ["red_brick_and_white_band.jpg"] },
};
for (const m of Object.values(MODELS)) m.refs = m.refs.map((f) => R + f);

const built = new Map();
/* builds a model once (the first time it is needed) and remembers it.
   opts are passed to the model's build(), e.g. buildModel("tower", { mirror: true }) = the left tower */
export function buildModel(id, opts = {}) {
  if (!MODELS[id]) return Promise.reject(new Error("Unknown model: " + id));
  const key = id + JSON.stringify(opts);
  if (!built.has(key)) {
    built.set(key, import(MODELS[id].file).then((mod) => {
      const g = mod.build(mod.PARAMS, opts);
      g.userData.version = mod.VERSION;
      g.userData.modelId = id;
      return g;
    }));
  }
  return built.get(key);
}
export async function modelVersion(id) { return (await import(MODELS[id].file)).VERSION; }
