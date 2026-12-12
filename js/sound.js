/* =========================================================
   SOUNDS: short effects (js/config.js → SOUNDS) + a mute switch
   that is remembered on the phone (localStorage).
   Phones only play sound after a tap: every play() here happens inside one.
   ========================================================= */
const KEY = "fe-muted";
let muted = false;
try { muted = localStorage.getItem(KEY) === "1"; } catch (e) { /* private mode: not remembered */ }
const cache = new Map();
const listeners = new Set();

function audio(name) {
  if (!cache.has(name)) {
    const a = new Audio(SOUNDS[name]); a.preload = "auto"; a.volume = SOUNDS.volume ?? 1;
    cache.set(name, a);
  }
  return cache.get(name);
}

export const sound = {
  /* load the effects early (they are tiny) */
  preload(...names) { names.forEach(audio); },
  play(name) {
    if (window.FE_SOUND_LOG) window.FE_SOUND_LOG.push({ name, muted });   // ?debug tests
    if (muted || !SOUNDS[name]) return;
    const a = audio(name);
    try { a.currentTime = 0; } catch (e) { /* not loaded yet */ }
    a.play().catch(() => {});
  },
  get muted() { return muted; },
  setMuted(on) {
    muted = !!on;
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) { /* ignore */ }
    if (muted) cache.forEach((a) => a.pause());
    listeners.forEach((f) => f(muted));
  },
  toggle() { sound.setMuted(!muted); return muted; },
  onChange(f) { listeners.add(f); f(muted); },
};
