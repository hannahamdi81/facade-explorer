/* =========================================================
   SOUNDS (F2 follow-up): the gamelan / bonang set (js/config.js → SOUNDS) + a mute switch
   that is remembered on the phone (localStorage).
   Web Audio: every sound is decoded once and played through ONE volume control ("master"),
   so the same mix can also go into Snap videos.
   Rules: a sound never plays twice on top of itself (the old copy fades out quickly);
   muted = nothing plays (and anything playing stops).
   Phones only allow sound after a tap: the "Explore the Facade" tap unlocks it.

   G2: the paths of the sound
     app sounds (master) ─┬────────────────→ speaker → the phone's speaker
     music (musicGain) ───┼─┬──────────────→ speaker
                          │ └→ musicInVideo ┐
                          └────────────────→ record → Snap video (js/audio-mix.js)
     microphone (js/mic.js) ───────────────→ record     (NEVER to the speaker)
   While a video is recorded with the mic ON, "speaker" is silent, so the mic can't hear the app (no echo).
   ========================================================= */
const KEY = "fe-muted";
let muted = false;
try { muted = localStorage.getItem(KEY) === "1"; } catch (e) { /* private mode: not remembered */ }
const listeners = new Set();

let ctx = null, master = null, speaker = null, record = null, musicGain = null, musicInVideo = null;
const buffers = new Map();     // name → AudioBuffer (decoded)
const loading = new Map();     // name → Promise<AudioBuffer|null>
const playing = new Map();     // name → { src, gain } (the copy that is playing now)
const live = {};             // name → copies still sounding (tests: never more than 1)
const FADE = 0.03;             // s: an old copy fades out this fast when the same sound starts again

function context() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  // iPhone: Web Audio would follow the silent switch; "playback" keeps the old behaviour (like <audio>)
  try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* not supported */ }
  ctx = new AC({ latencyHint: "interactive" });
  master = ctx.createGain(); master.gain.value = SOUNDS.volume ?? 1;
  speaker = ctx.createGain(); speaker.connect(ctx.destination);
  record = ctx.createGain();                              // goes nowhere until a video is recorded
  musicGain = ctx.createGain(); musicGain.gain.value = 0;
  musicInVideo = ctx.createGain();
  master.connect(speaker); master.connect(record);
  musicGain.connect(speaker); musicGain.connect(musicInVideo); musicInVideo.connect(record);
  return ctx;
}

function load(name) {
  if (buffers.has(name)) return Promise.resolve(buffers.get(name));
  if (loading.has(name)) return loading.get(name);
  const url = SOUNDS[name], c = context();
  if (typeof url !== "string" || !c) return Promise.resolve(null);
  const p = fetch(url).then((r) => r.arrayBuffer())
    .then((data) => new Promise((res, rej) => c.decodeAudioData(data, res, rej)))   // callback form: old Safari
    .then((b) => { buffers.set(name, b); return b; })
    .catch(() => null);
  loading.set(name, p);
  return p;
}

function stopCopy(name, at) {
  const old = playing.get(name); if (!old) return;
  playing.delete(name);
  try {
    old.gain.gain.cancelScheduledValues(at);
    old.gain.gain.setValueAtTime(old.gain.gain.value, at);
    old.gain.gain.linearRampToValueAtTime(0, at + FADE);
    old.src.stop(at + FADE + 0.01);
  } catch (e) { /* already stopped */ }
}

function start(name, buf, rate = 1, vol = 1) {
  const c = ctx, now = c.currentTime;
  stopCopy(name, now);                                  // never twice on top of itself
  const src = c.createBufferSource(), gain = c.createGain();
  src.buffer = buf; src.playbackRate.value = rate; gain.gain.value = vol;
  src.connect(gain); gain.connect(master);
  const entry = { src, gain };
  live[name] = (live[name] || 0) + 1;
  src.onended = () => { live[name]--; if (playing.get(name) === entry) playing.delete(name); };
  playing.set(name, entry);
  src.start(now);
  if (window.FE_SOUND_LOG) window.FE_SOUND_LOG.push({ name, start: true, rate, t: performance.now() });   // really sounding
}

/* LANDING notes (Assemble): one note per landing piece, stepping up the pelog-like scale.
   Throttled: at least SOUNDS.landGap s apart, at most SOUNDS.landMax per Assemble (a new series starts after a quiet gap). */
const land = { last: -1e9, count: 0 };

/* MUSIC (G2): the loop. It plays when Explore is open, sound is on, the page is visible and nobody holds it (video preview). */
const music = { wanted: false, held: false, buf: null, src: null, loading: null };
function ramp(param, to, sec) {
  const t = ctx.currentTime;
  param.cancelScheduledValues(t); param.setValueAtTime(param.value, t); param.linearRampToValueAtTime(to, t + sec);
}
function updateMusic() {
  if (!music.wanted || !context()) return;
  const on = !muted && !music.held && !document.hidden;
  if (!on) {
    if (!music.src) return;
    const src = music.src; music.src = null;
    ramp(musicGain.gain, 0, MUSIC.fadeOut); src.stop(ctx.currentTime + MUSIC.fadeOut + 0.02);
    return;
  }
  if (ctx.state !== "running") ctx.resume().catch(() => {});
  if (music.src) return;
  if (!music.buf) {
    if (!music.loading) music.loading = fetch(MUSIC.file).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((d) => new Promise((res, rej) => ctx.decodeAudioData(d, res, rej)))
      .then((b) => { music.buf = b; updateMusic(); })
      .catch((e) => { console.warn("Music did not load", e); music.loading = null; });
    return;
  }
  const src = (music.src = ctx.createBufferSource());
  src.buffer = music.buf; src.loop = true; src.loopStart = MUSIC.start; src.loopEnd = MUSIC.start + MUSIC.length;
  src.connect(musicGain); src.start(ctx.currentTime, MUSIC.start);
  src.onended = () => src.disconnect();
  ramp(musicGain.gain, MUSIC.volume, MUSIC.fadeIn);
}
document.addEventListener("visibilitychange", updateMusic);
window.addEventListener("pagehide", () => { if (music.src) { music.src.stop(); music.src = null; musicGain.gain.value = 0; } });
window.addEventListener("pageshow", updateMusic);
// a phone call or another app can pause all sound: the next tap brings it back
window.addEventListener("pointerdown", () => { if (music.src && ctx.state !== "running") ctx.resume().catch(() => {}); });

export const sound = {
  /* E2: call inside the first tap (Start AR): phones only allow sound after a tap */
  unlock() {
    const c = context(); if (!c) return;
    if (c.state !== "running") c.resume().catch(() => {});
    try { const b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); } catch (e) { /* ignore */ }
    if (window.FE_SOUND_LOG) window.FE_SOUND_LOG.push({ name: "unlock", t: performance.now() });
  },
  /* decode the sounds early (they are tiny); safe before any tap (the context waits, "suspended") */
  preload(...names) { names.forEach(load); },
  preloadAll() { Object.keys(SOUNDS).forEach((k) => { if (typeof SOUNDS[k] === "string") load(k); }); },
  play(name, { rate = 1, volume = 1 } = {}) {
    if (window.FE_SOUND_LOG) window.FE_SOUND_LOG.push({ name, muted, t: performance.now() });   // ?debug tests
    if (muted || typeof SOUNDS[name] !== "string") return;
    const c = context(); if (!c) return;
    if (c.state !== "running") c.resume().catch(() => {});   // inside a tap this unlocks the sound
    const buf = buffers.get(name);
    if (buf) start(name, buf, rate, volume);
    else load(name).then((b) => { if (b && !muted) start(name, b, rate, volume); });   // first time: play when decoded
  },
  /* one piece has landed (Assemble) */
  land() {
    if (window.FE_SOUND_LOG) window.FE_SOUND_LOG.push({ name: "land-try", muted, t: performance.now() });
    const now = performance.now(), gap = (SOUNDS.landGap ?? 0.09) * 1000;
    if (now - land.last > 600) land.count = 0;          // quiet for a while: a new Assemble series
    if (now - land.last < gap || land.count >= (SOUNDS.landMax ?? 6)) return;
    const scale = SOUNDS.scale || [1];
    const i = land.count++;
    land.last = now;
    sound.play("land", { rate: scale[i % scale.length] * 2 ** Math.floor(i / scale.length) });
  },
  get muted() { return muted; },
  setMuted(on) {
    muted = !!on;
    try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) { /* ignore */ }
    if (muted && ctx) [...playing.keys()].forEach((n) => stopCopy(n, ctx.currentTime));
    updateMusic();
    listeners.forEach((f) => f(muted));
  },
  toggle() { sound.setMuted(!muted); return muted; },
  onChange(f) { listeners.add(f); f(muted); },
  /* MUSIC: call when Explore has opened (only then the file is loaded) */
  startMusic() { music.wanted = true; updateMusic(); },
  holdMusic(on) { music.held = !!on; updateMusic(); },         // the video preview plays its own sound
  /* a video starts / stops. With the mic ON: speaker silent, music in the video quieter */
  recording(on, withMic) {
    if (!context()) return;
    ramp(speaker.gain, on && withMic ? 0 : 1, 0.03);
    ramp(musicInVideo.gain, on && withMic ? MUSIC.withVoice : 1, 0.03);
  },
  /* the Web Audio pieces: Snap videos are recorded from `record`; the microphone goes in there too */
  get record() { context(); return record; },
  get context() { return context(); },
  get master() { context(); return master; },
  /* tests: how many copies of each sound are sounding right now */
  active() { return { ...live }; },
  mixInfo() { return { music: !!music.src, loaded: !!music.buf, musicGain: musicGain && musicGain.gain.value, speaker: speaker && speaker.gain.value, inVideo: musicInVideo && musicInVideo.gain.value, state: ctx && ctx.state }; },
};
