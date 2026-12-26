// G2: the SOUND of Snap videos. Records real videos in the app, takes the finished files out and measures them with ffmpeg.
//   A camera mode: hands-free + Animate + Assemble while recording: AAC, sound length = picture length, the sounds at the right moment,
//     music inside and much quieter; the preview plays with sound and the app music waits
//   B microphone ON: voice inside, music quieter, app sounds inside, speaker silent while recording; Snap closed = mic off
//   C microphone refused: message, the video still has the app sounds
//   D mute ON: no sound at all and no message; mute + microphone: only the voice
//   E no sound possible (?aac=none, or no sound system): the video is saved, the note is shown
//   F simple recorder (?rec=mr): sound inside, full length      G room AR (?fakeroom=cam)
//   H hands-free stops by itself after 30 s, full length        I page hidden: music stops, the recording ends and is kept; comes back
//   J the buttons: ≥ 44 px, nothing overlaps, messages fit     K files: music only after Explore, AAC maker only when Snap opens
//   L hold to record                                            M a phone whose own AAC fails: the app's AAC is used
// Serve on :8080 first.  S=<folder with card.y4m> node tools/test-video-sound.js "Pixel 7" [A,B,...]
const { chromium, devices } = require("playwright");
const { execFileSync, spawnSync } = require("child_process");
const fs = require("fs"), path = require("path");
const S = process.env.S || "/tmp", DEV = process.argv[2] || "Pixel 7", ONLY = (process.argv[3] || "A,B,C,D,E,F,G,H,I,J,K,L,M").split(",");
const URL = process.env.URL || "http://localhost:8080/", PRE = `${S}/sound-${DEV.replace(/ /g, "")}`, ROOT = path.join(__dirname, "..");
let bad = 0; const ok = (c, t, x = "") => { if (!c) bad++; console.log(`${c ? "PASS" : "FAIL"}  ${t} ${x}`); };
const SR = 48000;
const pcm = (f, low = false) => { const b = execFileSync("ffmpeg", ["-loglevel", "error", "-i", f, "-vn", ...(low ? ["-af", "lowpass=f=1300,lowpass=f=1300,lowpass=f=1300"] : []), "-ac", "1", "-ar", String(SR), "-f", "f32le", "-"], { maxBuffer: 1e9 }); return new Float32Array(b.buffer, b.byteOffset, b.length >> 2); };
const probe = (f) => JSON.parse(execFileSync("ffprobe", ["-loglevel", "error", "-show_streams", "-show_format", "-of", "json", f])).streams.reduce((o, s) => ({ ...o, [s.codec_type]: { codec: s.codec_name, dur: +s.duration, start: +s.start_time, rate: +s.sample_rate } }), {});
const rms = (x, a, b) => { a = Math.max(0, Math.round(a * SR)); b = Math.min(x.length, Math.round(b * SR)); let s = 0; for (let i = a; i < b; i++) s += x[i] * x[i]; return Math.sqrt(s / Math.max(1, b - a)); };
const db = (v) => +(20 * Math.log10(v + 1e-9)).toFixed(1);
/* where is this sound in the video? Compared below 1300 Hz, so the pretend voice (3000 Hz) does not cover it. (best match of the first 150 ms of the sound file, searched ± 0.6 s round the expected moment) → { at, match } */
function find(x, name, around) {
  const ref = pcm(path.join(ROOT, "assets/sounds", name), true).subarray(0, SR * 0.2 | 0), n = ref.length; let best = -1, at = 0, er = 0; for (const v of ref) er += v * v;
  for (let o = Math.max(0, Math.round((around - 0.6) * SR)); o < Math.min(x.length - n, (around + 0.6) * SR); o += 4) { let d = 0, e = 0; for (let i = 0; i < n; i += 4) { d += ref[i] * x[o + i]; e += x[o + i] * x[o + i]; } const m = Math.abs(d) * 2 / Math.sqrt(er * e + 1e-9); if (m > best) { best = m; at = o / SR; } }
  return { at, match: +best.toFixed(2) };
}
/* a pretend voice: short beeps of 3 kHz with a little noise */
const VOICE = `${S}/voice-${process.pid}.wav`;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "aevalsrc='0.4*sin(2*PI*3000*t)*lt(mod(t,0.5),0.18)+0.002*random(0)':s=48000:d=20", "-ac", "1", VOICE]);
/* how strong is 3 kHz in this piece */
const tone = (x, f, a, b) => { let c = 0, s = 0, i0 = Math.round(a * SR), i1 = Math.min(x.length, Math.round(b * SR)); for (let i = i0; i < i1; i++) { c += x[i] * Math.cos(2 * Math.PI * f * i / SR); s += x[i] * Math.sin(2 * Math.PI * f * i / SR); } return 2 * Math.hypot(c, s) / Math.max(1, i1 - i0); };
const loudestTone = (x, a, b) => { let m = 0; for (let t = a; t < b - 0.05; t += 0.02) m = Math.max(m, tone(x, 3000, t, t + 0.05)); return m; };

(async () => {
  const b = await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream",
    `--use-file-for-fake-video-capture=${S}/card.y4m`, `--use-file-for-fake-audio-capture=${VOICE}`] });
  const errs = [];
  const open = async (q = "", init = null) => {
    const ctx = await b.newContext({ ...devices[DEV], deviceScaleFactor: 1, permissions: ["camera", "microphone"] }), p = await ctx.newPage();
    p.on("pageerror", (e) => errs.push(e.message)); p.reqs = []; p.on("request", (r) => p.reqs.push(r.url()));
    await p.addInitScript(() => { window.FE_SOUND_LOG = []; window.FE_SNAP_LOG = []; addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = "#debug-log { display: none !important; }"; document.head.append(s); }); });
    if (init) await p.addInitScript(init);
    await p.goto(`${URL}?debug&skip${q}`); await p.waitForFunction(() => window.FE && FE.world && !document.getElementById("btn-snap").hidden, null, { timeout: 60000 });
    await p.waitForTimeout(600); await p.mouse.click(5, 300);              // a first tap: phones allow sound after it
    await p.evaluate(() => { FE.sound.preloadAll(); FE.sound.context.resume(); });
    await p.waitForFunction(() => FE.sound.mixInfo().state === "running" && FE.sound.mixInfo().loaded, null, { timeout: 20000 });
    p.done = () => ctx.close(); return p;
  };
  const element = async (p) => { await p.evaluate(() => FE.openElement(ELEMENTS.find((e) => e.id === "tower"))); await p.waitForFunction(() => FE.view && FE.view.phase === "open", null, { timeout: 30000 }); await p.waitForTimeout(300); };
  const snap = async (p) => { await p.click("#btn-snap"); await p.waitForFunction(() => FE.snap.isOpen); await p.waitForTimeout(500); };
  const recording = (p, on = true) => p.waitForFunction((on) => FE.snap.recording === on, on, { timeout: 45000, polling: 20 });
  const handsFree = async (p) => { if (!(await p.evaluate(() => FE.snap.state().handsFree))) await p.click("#btn-snap-handsfree"); await p.click("#btn-shutter"); await recording(p); };
  const stop = async (p) => { await p.click("#btn-shutter"); };
  /* the finished file → { x (samples), v, a (streams), info, shown } */
  const result = async (p, name) => {
    await p.waitForFunction(() => FE.snap.state().preview === "video", null, { timeout: 60000 }); await p.waitForTimeout(400);
    const r = await p.evaluate(async () => {
      const v = document.querySelector("#snap-media video"), d = new Uint8Array(await (await fetch(v.src)).arrayBuffer()); let s = ""; for (let i = 0; i < d.length; i += 30000) s += String.fromCharCode(...d.subarray(i, i + 30000));
      return { b64: btoa(s), info: FE_SNAP_LOG.filter((x) => x.video).pop(), muted: v.muted, note: !document.getElementById("snap-note").hidden && document.getElementById("snap-note").textContent, mix: FE.sound.mixInfo(), log: FE_SOUND_LOG.filter((x) => x.start) };
    });
    const f = `${PRE}-${name}.${r.info.type.includes("mp4") ? "mp4" : "webm"}`; fs.writeFileSync(f, Buffer.from(r.b64, "base64")); delete r.b64;
    const s = probe(f); return { ...r, f, v: s.video, a: s.audio, x: s.audio ? pcm(f) : null, low: s.audio ? pcm(f, true) : null, rec: r.info.ms / 1000, started: (n) => r.log.filter((e) => e.name === n && e.t >= r.info.t0 - 5).map((e) => (e.t - r.info.t0) / 1000) };
  };
  const lengths = (r, t) => ok(Math.abs(r.v.dur - r.rec) < 0.15 && Math.abs(r.a.dur - r.rec) < 0.1 && Math.abs(r.x.length / SR - r.rec) < 0.12, `${t}: full length`, `recorded ${r.rec.toFixed(2)} s · picture ${r.v.dur.toFixed(2)} s · sound ${r.a.dur.toFixed(2)} s`);
  const inTime = (r, name, file, t) => { const [when] = r.started(name); if (when === undefined) return ok(false, `${t}: ${name} was played while recording`); const m = find(r.low, file, when); ok(m.match > 0.6 && Math.abs(m.at - when) < 0.06, `${t}: "${name}" is in the video at the right moment`, `${Math.round((m.at - when) * 1000)} ms off, match ${m.match}`); return m; };
  const run = { };

  run.A = async () => {
    const p = await open(); await element(p); await snap(p); await p.waitForTimeout(3000); await handsFree(p);
    await p.waitForTimeout(1500); await p.click("#btn-snap-animate"); await p.waitForTimeout(2500); await p.click("#btn-snap-animate"); await p.waitForTimeout(2500); await stop(p);
    const r = await result(p, "A"); ok(r.a && r.a.codec === "aac" && r.v.codec === "h264", "A: H.264 picture + AAC sound in an MP4", `${r.info.sound} · ${r.a && r.a.rate} Hz · ${Math.round(r.info.size / 1024)} KB`); lengths(r, "A");
    inTime(r, "recStart", "rec-start.mp3", "A"); const pop = inTime(r, "pop", "pop.mp3", "A"); inTime(r, "click", "click.mp3", "A"); ok(r.started("land").length > 1, "A: landing notes played while recording", r.started("land").length);
    const quiet = rms(r.x, pop.at - 0.7, pop.at - 0.1), loud = rms(r.x, pop.at, pop.at + 0.15);
    ok(db(quiet) > -60 && db(loud) - db(quiet) > 8, "A: music is inside, much quieter than the app sounds", `music ${db(quiet)} dB, Animate ${db(loud)} dB`);
    ok(!r.muted && !r.mix.music, "A: the preview plays with sound, the app music waits"); ok(!r.note, "A: no message");
    await p.click("#btn-snap-retake"); await p.waitForTimeout(300); ok((await p.evaluate(() => FE.sound.mixInfo().music)), "A: Retake: the music plays again"); await p.done();
  };
  run.B = async () => {
    const p = await open(); await element(p); await snap(p); await p.click("#btn-snap-mic"); await p.waitForFunction(() => FE.snap.state().mic, null, { timeout: 10000 }); await p.waitForTimeout(2500);
    const before = await p.evaluate(() => FE.sound.mixInfo()); await handsFree(p); await p.waitForTimeout(1500); const during = await p.evaluate(() => FE.sound.mixInfo()); await p.click("#btn-snap-animate"); await p.waitForTimeout(1800); await stop(p);
    const r = await result(p, "B"); ok(before.speaker === 1 && during.speaker === 0, "B: speaker silent while the mic records", `${before.speaker} → ${during.speaker} → ${r.mix.speaker}`); ok(r.mix.speaker === 1, "B: speaker back after the recording");
    ok(during.inVideo < 0.4 && before.inVideo === 1, "B: music quieter in the video", `× ${during.inVideo.toFixed(2)}`); lengths(r, "B"); inTime(r, "pop", "pop.mp3", "B");
    const v = loudestTone(r.x, 0.6, r.rec); ok(v > 0.03, "B: the voice is in the video", `${db(v)} dB`); ok(r.info.mic, "B: recorded with the mic");
    await p.click("#btn-snap-retake"); const live = () => p.evaluate(() => window.MICS.map((t) => t.readyState)); const on = await live(); await p.click("#btn-snap-close"); await p.waitForTimeout(200); const off = await live();
    ok(on.includes("live") && !off.includes("live"), "B: Snap closed: the mic is really off", `${on} → ${off}`); await snap(p); ok(!(await p.evaluate(() => FE.snap.state().mic)), "B: Snap opened again: the mic is OFF"); await p.done();
  };
  const oldOpen = open;
  run.C = async () => {
    const p = await oldOpen("", () => { const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = (c) => (c.audio ? Promise.reject(new DOMException("no", "NotAllowedError")) : g(c)); });
    await snap(p); await p.click("#btn-snap-mic"); await p.waitForSelector("#snap-msg:not([hidden])"); const t = await p.textContent("#snap-msg"); ok(t === "The mic is off. Your video still records, without your voice", "C: refused: friendly message", t); await p.screenshot({ path: `${PRE}-C-refused.png` });
    ok(!(await p.evaluate(() => FE.snap.state().mic)), "C: the button stays OFF"); await handsFree(p); await p.waitForTimeout(2000); await stop(p); const r = await result(p, "C"); ok(r.a && r.a.codec === "aac", "C: the video still has the app sounds"); lengths(r, "C"); inTime(r, "recStart", "rec-start.mp3", "C"); await p.done();
  };
  run.D = async () => {
    const p = await open(); await p.click("#btn-mute"); await p.waitForTimeout(600); ok(!(await p.evaluate(() => FE.sound.mixInfo().music)), "D: mute stops the music"); await snap(p); await handsFree(p); await p.waitForTimeout(1500); await stop(p);
    let r = await result(p, "D1"); ok((!r.a || rms(r.x, 0, r.rec) < 1e-4) && !r.note, "D: muted: a silent video, no message", r.info.sound); ok(Math.abs(r.v.dur - r.rec) < 0.15, "D: full length", `${r.rec.toFixed(2)} / ${r.v.dur.toFixed(2)} s`);
    await p.click("#btn-snap-retake"); await p.click("#btn-snap-mic"); await p.waitForFunction(() => FE.snap.state().mic); await p.waitForTimeout(1500); await handsFree(p); await p.waitForTimeout(2500); await stop(p); r = await result(p, "D2"); lengths(r, "D");
    const v = loudestTone(r.x, 0.6, r.rec), rs = find(r.low, "rec-start.mp3", 0.1); ok(v > 0.03, "D: muted + mic: the voice is there", `${db(v)} dB`); ok(rs.match < 0.5 && !r.log.some((e) => e.t > r.info.t0), "D: muted + mic: no app sounds", `match ${rs.match}`); await p.done();
  };
  run.E = async () => {
    for (const [q, init, t] of [["&aac=none", null, "no AAC possible"], ["", () => { const A = window.AudioContext; Object.defineProperty(A.prototype, "audioWorklet", { value: undefined }); }, "no sound recorder"]]) {
      const p = await open(q, init); await snap(p); await handsFree(p); await p.waitForTimeout(1500); await stop(p); const r = await result(p, "E");
      ok(!r.a && Math.abs(r.v.dur - r.rec) < 0.15, `E: ${t}: the video is still saved`, `${r.v.dur.toFixed(2)} s`); ok(r.note === "This video has no sound. Your phone can't record it", `E: ${t}: the visitor is told`, r.note);
      const fit = await p.evaluate(() => { const q = document.getElementById("snap-preview").getBoundingClientRect(); return [...document.querySelectorAll("#snap-preview video, #snap-note, #snap-preview button")].filter((e) => e.offsetParent).every((e) => { const r = e.getBoundingClientRect(); return r.top >= q.top && r.bottom <= q.bottom + 1 && r.left >= q.left && r.right <= q.right + 1 && r.bottom <= innerHeight; }); });
      ok(fit, "E: the note fits in the preview"); await p.screenshot({ path: `${PRE}-E-note.png` }); await p.done();
    }
  };
  run.F = async () => { const p = await open("&rec=mr"); await snap(p); await p.waitForTimeout(1500); await handsFree(p); await p.waitForTimeout(4000); await stop(p); const r = await result(p, "F"); ok(!!r.a && r.info.method === "MediaRecorder", "F: simple recorder: sound inside", `${r.a && r.a.codec} · ${r.info.type}`); ok(Math.abs(r.x.length / SR - r.rec) < 0.35 && db(rms(r.x, 1.5, 3)) > -60, "F: the sound has the full length", `recorded ${r.rec.toFixed(2)} s · sound ${(r.x.length / SR).toFixed(2)} s · file ${r.info.fileDuration}`); await p.done(); };
  run.G = async () => {
    const p = await open("&fakeroom=cam"); await element(p); await snap(p); await p.waitForTimeout(1500); await handsFree(p); await p.waitForTimeout(1500); await p.click("#btn-snap-animate"); await p.waitForTimeout(2000); await stop(p); const r = await result(p, "G"); ok(r.a && r.a.codec === "aac", "G: room AR: AAC sound"); lengths(r, "G"); inTime(r, "pop", "pop.mp3", "G");
    await p.click("#btn-snap-retake"); await p.click("#btn-snap-mic"); await p.waitForFunction(() => FE.snap.state().mic); await handsFree(p); await p.waitForTimeout(1500); await p.evaluate(() => FE.world.simulateEnd()); const q = await result(p, "G2"); ok(q.a && q.mix.speaker === 1 && Math.abs(q.v.dur - q.rec) < 0.15, "G: AR closes while recording: the video is kept, the speaker comes back", `${q.v.dur.toFixed(2)} s`); await p.done();
  };
  run.H = async () => { const p = await open(); await snap(p); await handsFree(p); await recording(p, false); const r = await result(p, "H"); ok(Math.abs(r.rec - 30) < 0.6, "H: hands-free stops after 30 s", `${r.rec.toFixed(2)} s`); lengths(r, "H"); const m = [2, 8, 14, 20, 26].map((t) => db(rms(r.x, t, t + 3))); ok(Math.min(...m) > -60, "H: music from start to end", m.join(" / ") + " dB"); await p.done(); };
  run.I = async () => {
    const p = await open(); await snap(p); await handsFree(p); await p.waitForTimeout(2000);
    const hide = (on) => p.evaluate((on) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => on }); document.dispatchEvent(new Event("visibilitychange")); }, on);
    await hide(true); await p.waitForTimeout(700); ok(!(await p.evaluate(() => FE.sound.mixInfo().music)), "I: page hidden: the music stops"); const r = await result(p, "I"); ok(r.a, "I: page hidden while recording: the video is kept"); lengths(r, "I");
    await p.click("#btn-snap-retake"); ok(!(await p.evaluate(() => FE.sound.mixInfo().music)), "I: still hidden: no music"); await hide(false); await p.waitForTimeout(300); ok(await p.evaluate(() => FE.sound.mixInfo().music), "I: page back: the music plays again"); await p.done();
  };
  run.J = async () => {
    const p = await open(); await element(p); await snap(p); const look = () => p.evaluate(() => {
      const bs = [...document.querySelectorAll("#snap-bar button, #btn-snap-close, #snap-hint, #snap-msg")].filter((e) => e.offsetParent && !e.hidden).map((e) => { const r = e.getBoundingClientRect(); return { id: e.id, w: r.width, h: r.height, l: r.left, r: r.right, t: r.top, b: r.bottom }; }), out = [];
      bs.forEach((a, i) => { if (a.id.startsWith("btn") && a.id !== "btn-snap-close" && (a.w < 44 || a.h < 44)) out.push(`${a.id} is too small`); if (a.l < 8 || a.r > innerWidth - 8) out.push(`${a.id} is too near the edge (${a.l.toFixed(0)}–${a.r.toFixed(0)})`); bs.slice(i + 1).forEach((c) => { if (a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b) out.push(`${a.id} overlaps ${c.id}`); }); }); return { out, bar: bs.filter((x) => x.t > innerHeight / 2 && x.id.startsWith("btn")).map((x) => `${x.id.replace("btn-snap-", "").replace("btn-", "")} ${Math.round(x.w)}px`).join(" · ") }; });
    let l = await look(); ok(!l.out.length && l.bar.split(" · ").length === 5, "J: 5 buttons, ≥ 44 px, nothing overlaps", l.bar + " " + l.out.join("; ")); await p.screenshot({ path: `${PRE}-J-off.png` });
    await p.click("#btn-snap-mic"); await p.waitForFunction(() => FE.snap.state().mic); await p.screenshot({ path: `${PRE}-J-on.png` }); await p.evaluate(() => { const m = document.getElementById("snap-msg"); setText(m, "micRefused"); m.hidden = false; }); l = await look(); ok(!l.out.length, "J: the mic message overlaps nothing", l.out.join("; ")); await p.screenshot({ path: `${PRE}-J-msg.png` });
    await handsFree(p); ok(await p.evaluate(() => document.getElementById("btn-snap-mic").disabled), "J: the mic button is locked while recording"); await stop(p); await result(p, "J"); await p.done();
  };
  run.K = async () => {
    const ctx = await b.newContext({ ...devices[DEV], permissions: ["camera", "microphone"] }), p = await ctx.newPage(), reqs = []; p.on("request", (r) => reqs.push(r.url())); const has = (n) => reqs.some((u) => u.includes(n));
    await p.goto(`${URL}?debug&keepscan`); await p.waitForFunction(() => !document.getElementById("btn-start").disabled, null, { timeout: 60000 }); const a = has("music.mp3"); await p.click("#btn-start"); await p.waitForSelector("#btn-explore:not([hidden])", { timeout: 60000 }); const c = has("music.mp3"); await p.click("#btn-explore"); await p.waitForSelector("#btn-snap:not([hidden])", { timeout: 60000 }); await p.waitForTimeout(3500);
    ok(!a && !c && has("music.mp3"), "K: the music loads only after Explore has opened", `before Start ${a} · scan ${c}`); const g = await p.evaluate(() => FE.sound.mixInfo()); ok(g.music && g.state === "running" && g.musicGain > 0.05, "K: the music fades in by itself", JSON.stringify(g)); const w = has("aac-encoder"); await p.click("#btn-snap"); await p.waitForTimeout(1500); ok(!w && has("aac-encoder"), "K: the AAC maker loads only when Snap opens"); ok(await p.evaluate(() => !FE.snap.state().mic), "K: the mic is OFF"); await ctx.close();
  };
  run.L = async () => { const p = await open(); await snap(p); await p.waitForTimeout(800); const q = await p.locator("#btn-shutter").boundingBox(); await p.mouse.move(q.x + 36, q.y + 36); await p.mouse.down(); await recording(p); await p.waitForTimeout(3000); await p.mouse.up(); const r = await result(p, "L"); ok(r.a && r.rec > 2.5 && r.rec < 5, "L: hold to record: sound inside", `${r.rec.toFixed(2)} s`); lengths(r, "L"); inTime(r, "recStart", "rec-start.mp3", "L"); await p.done(); };
  run.M = async () => { const p = await open("", () => { if (window.AudioEncoder) { AudioEncoder.isConfigSupported = async () => ({ supported: true }); AudioEncoder.prototype.configure = () => { throw new DOMException("no", "NotSupportedError"); }; } }); await snap(p); await handsFree(p); await p.waitForTimeout(1500); await stop(p); const r = await result(p, "M"); ok(r.a && r.a.codec === "aac" && /app/.test(r.info.sound), "M: the phone's AAC fails: the app's AAC is used", r.info.sound); lengths(r, "M"); await p.done(); };

  const remember = () => { window.MICS = []; const g = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); navigator.mediaDevices.getUserMedia = async (c) => { const s = await g(c); if (c.audio) MICS.push(...s.getAudioTracks()); return s; }; };
  for (const k of ONLY) {
    try { if (k === "B") { const o = b.newContext.bind(b); b.newContext = async (x) => { const c = await o(x); await c.addInitScript(remember); return c; }; await run.B(); b.newContext = o; } else await run[k](); }
    catch (e) { ok(false, `${k}: stopped`, e.message.split("\n")[0]); }
  }
  ok(!errs.length, "no errors", errs.join(" | ")); await b.close(); fs.unlinkSync(VOICE);
  console.log(bad ? `\n${bad} FAILED` : "\nALL PASS"); process.exitCode = bad ? 1 : 0;
})();
