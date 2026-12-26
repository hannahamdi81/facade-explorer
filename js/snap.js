/* =========================================================
   SNAP (Phase D2): photo + video "like a filter".
   Snap mode = the A+ frame on the screen, every other UI piece hidden.
   - tap the shutter = photo · press and hold = video (max SNAP.maxVideo s, ring fills)
   - Hands-free: tap = start, tap = stop (max SNAP.maxHandsFree s)
   - 3 s timer toggle · Animate / Assemble toggle (element view) · microphone toggle (OFF each time Snap opens)
   - G2: a video has the app sounds, the music and (mic ON) the voices. Mute = no app sounds, no music.
   - capture = ONLY the camera picture + the 3D model + the frame (made by the world's capture())
   - preview: Save (download) · Share (Web Share with the file) · Retake
   Room AR without camera-access: (a) screenshot hint, (b) "Switch to camera mode for the photo".
   ========================================================= */
import { drawFrame, loadFrameFonts } from "./snap-frame.js";
import { createVideoWriter, pickEncoderConfig, hasWebCodecs } from "./video-writer.js";
import { sound } from "./sound.js";
import { startMix, startMixTrack, prepareMix } from "./audio-mix.js";
import { pickAac } from "./audio-encoder.js";
import { openMic, closeMic, micOn } from "./mic.js";

const HOLD_MS = 350;

export { fixWebmDuration, pickVideoType } from "./video-writer.js";

/* hooks: getWorld(), getContext() → { title, color, view }, onOpen(), onClose(), switchToCamera(), backToRoom(), beforeShare(), onAnimate(), log() */
export function createSnap(hooks) {
  const $ = (id) => document.getElementById(id);
  const show = (id, yes = true) => ($(id).hidden = !yes);
  const cap = document.createElement("canvas"), g = cap.getContext("2d");
  const frameCv = document.createElement("canvas");
  let frameKey = "";
  let open = false, timerOn = false, busy = false, countdown = false;
  let photoPending = null, rec = null, starting = false, stopAsked = false, recStart = 0, lastComp = 0, held = false, holdT = null, recTapStop = false, recMax = 15;
  let handsFree = false, micAsking = false, mixTrack = null;
  const FORCE = new URLSearchParams(location.search).get("rec");   // ?rec=mr → MediaRecorder (tests)
  let preview = null, sessionLost = false;
  let failedWorld = null, compMs = 0;   // room AR capture failed in THIS world → fallback panel
  const ring = $("shutter-ring"), RING = 2 * Math.PI * 34;

  /* capture size: the screen's shape, W pixels wide (even numbers for video) */
  const sizeFor = (W) => { const H = Math.round(W * window.innerHeight / window.innerWidth / 2) * 2; return [W, H]; };
  function frameFor(W, H) {
    const c = hooks.getContext(), key = `${W}x${H}|${c.title}|${c.color}`;
    if (key !== frameKey) {
      frameCv.width = W; frameCv.height = H;
      const fg = frameCv.getContext("2d"); fg.clearRect(0, 0, W, H);
      drawFrame(fg, W, H, { title: c.title, color: c.color });
      frameKey = key;
    }
    return frameCv;
  }
  /* the frame on the screen (same drawing, screen size) */
  function drawScreenFrame() {
    const w = hooks.getWorld();
    document.body.classList.toggle("snap-xr", !!w && w.mode === "room");   // room AR: the phone's status bar sits over the page
    const cv = $("snap-frame"), dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round((cv.clientWidth || window.innerWidth) * dpr); cv.height = Math.round((cv.clientHeight || window.innerHeight) * dpr);
    const c = hooks.getContext(), fg = cv.getContext("2d");
    fg.clearRect(0, 0, cv.width, cv.height);
    drawFrame(fg, cv.width, cv.height, { title: c.title, color: c.color });
  }
  /* one composed picture: camera + 3D (from the world) + frame. false = the world can't give the camera picture */
  const pathOf = (w) => (!w ? "none" : w.mode === "room" ? `room offscreen (camera-access ${w.cameraAccess && w.cameraAccess() ? "yes" : "no"})` : w.fake ? "fake room" : "camera mode (video + 3D)");
  function compose(W, H, what) {
    const w = hooks.getWorld();
    if (!w || !w.capture) return false;
    if (cap.width !== W || cap.height !== H) { cap.width = W; cap.height = H; }
    const t = performance.now();
    try {
      if (!w.capture(g, W, H)) throw new Error("capture returned false");
    } catch (err) {
      const msg = `${err && err.name || "Error"}: ${err && err.message || err}`;
      hooks.log && hooks.log(`${what} failed · ${pathOf(w)} · ${msg}`);
      if (window.FE_SNAP_LOG) window.FE_SNAP_LOG.push({ fail: what, path: pathOf(w), msg });
      if (w.mode === "room") { failedWorld = w; updateUI(); }
      return false;
    }
    g.drawImage(frameFor(W, H), 0, 0);
    const ms = performance.now() - t; compMs = compMs ? compMs * 0.8 + ms * 0.2 : ms;
    return true;
  }

  /* room AR: no camera picture, or a capture already failed → offer "Switch to camera mode" + screenshot tip */
  function roomNeedsFallback() {
    const w = hooks.getWorld();
    if (!w || w.mode !== "room") return false;
    return failedWorld === w || !(w.hasCameraPicture && w.hasCameraPicture());
  }
  function updateUI() {
    if (!open) return;
    const xr = !!hooks.getWorld() && hooks.getWorld().mode === "room";
    if (xr !== document.body.classList.contains("snap-xr")) drawScreenFrame();
    const fb = roomNeedsFallback() && !sessionLost, w = hooks.getWorld();
    show("snap-room", fb);
    show("btn-shutter", !fb && !sessionLost);
    show("btn-snap-timer", !fb && !sessionLost);
    show("btn-snap-handsfree", !fb && !sessionLost);
    const recBusy = !!rec || starting || countdown;          // while recording: only Animate can change
    $("btn-snap-timer").disabled = recBusy; $("btn-snap-handsfree").disabled = recBusy;
    show("btn-snap-mic", !fb && !sessionLost);
    $("btn-snap-mic").disabled = recBusy || micAsking;
    $("btn-snap-mic").classList.toggle("active", micOn()); $("btn-snap-mic").setAttribute("aria-pressed", String(micOn()));
    show("snap-hint", !fb && !rec && !countdown && !sessionLost);
    setText($("snap-hint"), handsFree ? "snapHintHandsFree" : "snapHint");
    const c = hooks.getContext();
    show("btn-snap-animate", !!(c.view && c.view.canAnimate));
    $("btn-snap-animate").classList.toggle("active", !!(c.view && ["exploding", "exploded"].includes(c.view.animState)));
    show("btn-back-room", !!(w && w.switchedFromRoom) || sessionLost);
    $("btn-snap-timer").classList.toggle("active", timerOn);
    $("btn-snap-handsfree").classList.toggle("active", handsFree);
  }

  function flash() { const f = $("snap-flash"); f.hidden = false; f.classList.remove("go"); void f.offsetWidth; f.classList.add("go"); setTimeout(() => (f.hidden = true), 450); }
  function toastMsg(key, sec = 3) { const x = $("snap-msg"); setText(x, key); x.hidden = false; clearTimeout(toastMsg.t); toastMsg.t = setTimeout(() => (x.hidden = true), sec * 1000); }

  /* ---------- photo ---------- */
  function takePhoto() {
    return new Promise((res) => { photoPending = res; });
  }
  async function photoNow() {
    busy = true;
    const blob = await takePhoto();
    busy = false;
    if (!blob) { if (!roomNeedsFallback()) toastMsg("photoFailed"); return; }
    sound.play("shutter");
    flash();
    showPreview(blob, "photo");
  }

  /* ---------- the sound of a video (G2) ---------- */
  const wantSound = () => !sound.muted || micOn();
  /* → { mix } for the main way, { track } for MediaRecorder, null = a video without sound */
  async function soundForVideo(W, H) {
    if (!wantSound()) return null;
    try {
      if (FORCE !== "mr" && (await pickEncoderConfig(W, H, SNAP.fps))) { const mix = await startMix(); return mix && { mix }; }
      mixTrack = await startMixTrack(); return mixTrack && { track: mixTrack.track };
    } catch (e) { hooks.log && hooks.log(`no sound · ${e.name}: ${e.message}`); return null; }
  }
  function endSound(audio) { if (audio && audio.mix) audio.mix.cancel(); if (mixTrack) { mixTrack.stop(); mixTrack = null; } }

  /* ---------- microphone ---------- */
  async function toggleMic() {
    if (rec || starting || countdown || micAsking) return;
    if (micOn()) { closeMic(); updateUI(); return; }
    micAsking = true; updateUI();
    const ok = await openMic(() => updateUI());
    micAsking = false; updateUI();
    hooks.log && hooks.log(`microphone: ${ok ? "on" : "no"}`);
    if (!ok && open) toastMsg("micRefused", 5);
  }

  /* ---------- video ---------- */
  async function startRecording(tapStop) {
    const w = hooks.getWorld();
    const [W, H] = sizeFor(SNAP.videoWidth);
    starting = true; stopAsked = false; compMs = 0; updateUI();
    let writer = null, audio = null;
    try {
      if (!compose(W, H, "video")) { starting = false; updateUI(); if (!roomNeedsFallback()) toastMsg("videoFailed"); return; }
      audio = await soundForVideo(W, H);
      writer = await createVideoWriter({ canvas: cap, width: W, height: H, fps: SNAP.fps, force: FORCE, audio });
    } catch (e) {
      endSound(audio);
      starting = false;
      hooks.log && hooks.log(`video could not start · ${pathOf(w)} · ${e.name}: ${e.message}`);
      if (w && w.mode === "room") { failedWorld = w; updateUI(); } else { updateUI(); toastMsg("videoFailed"); }
      return;
    }
    starting = false;
    if (!open || hooks.getWorld() !== w) { writer.cancel(); endSound(); updateUI(); return; }
    rec = writer; rec.wantSound = wantSound(); rec.mic = micOn(); recTapStop = tapStop; recMax = handsFree ? SNAP.maxHandsFree : SNAP.maxVideo;
    sound.recording(true, rec.mic);                           // mic ON: from now on the speaker is silent (no echo)
    recStart = rec.t0 = performance.now(); lastComp = recStart;
    rec.addFrame(recStart);                                   // the first frame (already composed)
    $("btn-shutter").classList.add("recording");
    sound.play("recStart");
    hooks.log && hooks.log(`recording · ${rec.method} · ${rec.config} · ${pathOf(w)}`);
    updateUI();
    if (stopAsked) stopRecording();                          // the finger was lifted while the recorder started
  }
  function stopRecording() {
    if (starting) { stopAsked = true; return; }
    if (!rec) return;
    const r = rec, end = performance.now(); rec = null;
    const saving = r.finish(end);                              // first: the last frame and the end of the sound are "now"
    sound.recording(false);
    $("btn-shutter").classList.remove("recording");
    sound.play("recStop");
    ring.style.strokeDashoffset = RING;
    updateUI();
    saving.finally(() => endSound()).then(({ blob, frames, dropped, ms, sound: how }) => {
      const fps = Math.round(frames / Math.max(0.001, ms / 1000) * 10) / 10;
      const info = { video: true, method: r.method, config: r.config, ms, frames, dropped, fps, type: blob.type, size: blob.size, W: cap.width, H: cap.height, sound: how, mic: r.mic, wantSound: r.wantSound, t0: r.t0 };
      hooks.log && hooks.log(`video: ${r.method} · ${(ms / 1000).toFixed(1)} s · ${frames} frames (${dropped} skipped) · ${fps} fps · ${Math.round(blob.size / 1024)} KB · ${Math.round(compMs)} ms per copy · sound: ${r.wantSound ? how : "muted"}${r.mic ? " + mic" : ""}`);
      if (window.FE_SNAP_LOG) window.FE_SNAP_LOG.push(info);
      showPreview(blob, "video", info);
    }).catch((e) => {
      hooks.log && hooks.log(`video failed while saving · ${r.method} · ${e.name}: ${e.message}`);
      toastMsg("videoFailed");
    });
  }

  /* ---------- 3-2-1 ---------- */
  function runCountdown() {
    countdown = true; updateUI();
    const el = $("snap-count");
    return new Promise((res) => {
      let n = SNAP.timer;
      const tick = () => {
        if (!open) { el.hidden = true; countdown = false; res(false); return; }
        if (n === 0) { el.hidden = true; countdown = false; updateUI(); res(true); return; }
        el.textContent = n; el.hidden = false; el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
        n--; setTimeout(tick, 1000);
      };
      tick();
    });
  }
  async function begin(kind) {
    if (busy || rec || countdown) return;
    if (timerOn && !(await runCountdown())) return;
    if (kind === "photo") photoNow(); else startRecording(timerOn || handsFree);
  }

  /* ---------- shutter: tap = photo, hold = video ---------- */
  const sh = $("btn-shutter");
  sh.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (rec || starting) { if (recTapStop || (starting && handsFree)) stopRecording(); return; }   // hands-free / timer video: tap to stop
    if (busy || countdown) return;
    if (handsFree) { begin("video"); return; }                          // hands-free: one tap starts the video
    held = false;
    clearTimeout(holdT);
    holdT = setTimeout(() => { held = true; begin("video"); }, HOLD_MS);
  });
  const release = () => {
    if (holdT) { clearTimeout(holdT); holdT = null; if (!held && !rec && !countdown && !busy) begin("photo"); }
    if (held && (rec || starting) && !recTapStop) stopRecording();
    held = false;
  };
  sh.addEventListener("pointerup", release);
  sh.addEventListener("pointercancel", release);
  sh.addEventListener("contextmenu", (e) => e.preventDefault());

  $("btn-snap-timer").addEventListener("click", () => { if (!rec && !starting) { timerOn = !timerOn; updateUI(); } });
  $("btn-snap-handsfree").addEventListener("click", () => { if (!rec && !starting) { handsFree = !handsFree; updateUI(); } });
  $("btn-snap-animate").addEventListener("click", () => {
    const c = hooks.getContext(); if (!c.view || !c.view.canAnimate) return;
    c.view.toggleAnimate(); hooks.onAnimate && hooks.onAnimate(); updateUI();
  });
  $("btn-snap-mic").addEventListener("click", toggleMic);
  /* the page is hidden (another app, screen off): no more frames come, so the video ends here and is kept */
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) return;
    if (rec || starting) stopRecording();
    const v = document.querySelector("#snap-media video"); if (v) v.pause();
  });
  $("btn-snap-close").addEventListener("click", () => api.close());
  $("btn-snap-switch").addEventListener("click", async () => { show("snap-room", false); await hooks.switchToCamera(); updateUI(); });
  $("btn-back-room").addEventListener("click", async () => { hidePreview(); sessionLost = false; await hooks.backToRoom(); updateUI(); });

  /* ---------- preview ---------- */
  function showPreview(blob, kind, info = null) {
    preview = { blob, kind, url: URL.createObjectURL(blob) };
    const box = $("snap-media"); box.innerHTML = "";
    let m;
    if (kind === "photo") { m = document.createElement("img"); m.alt = T("yourPhoto"); }
    else { m = document.createElement("video"); m.muted = true; m.loop = true; m.autoplay = true; m.playsInline = true; m.setAttribute("playsinline", ""); m.controls = true; }
    m.src = preview.url; box.append(m);
    const hasSound = kind === "video" && !!info && info.sound !== "none";
    if (kind === "video") sound.holdMusic(true);             // only the video plays now
    if (hasSound && !sound.muted) { m.muted = false; const p = m.play(); if (p) p.catch(() => { m.muted = true; m.play().catch(() => {}); }); }   // some phones only start a video silently: the player's own sound button still works
    show("snap-note", kind === "video" && !!info && info.wantSound && !hasSound);
    if (kind === "video") {                                // ?debug: the file's real length, as a player reads it
      m.addEventListener("loadedmetadata", () => {
        const d = m.duration;
        if (info) info.fileDuration = d;
        hooks.log && hooks.log(`file length: ${isFinite(d) ? d.toFixed(2) + " s" : d} · ${Math.round(blob.size / 1024)} KB · ${blob.type}`);
      }, { once: true });
    }
    const file = fileOf(preview);
    show("btn-snap-share", !!(navigator.canShare && navigator.canShare({ files: [file] })));
    show("snap-preview"); show("snap-bar", false); show("snap-hint", false);
    if (window.FE_SNAP_LOG) window.FE_SNAP_LOG.push({ preview: kind, type: blob.type, size: blob.size });
  }
  function hidePreview() {
    if (preview) URL.revokeObjectURL(preview.url);
    const v = document.querySelector("#snap-media video"); if (v) { v.pause(); v.removeAttribute("src"); v.load(); }
    preview = null; $("snap-media").innerHTML = ""; sound.holdMusic(false);
    show("snap-preview", false); show("snap-bar", open);
    updateUI();
  }
  function fileName(p) {
    const c = hooks.getContext(), d = new Date();
    const slug = String(c.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const ext = p.kind === "photo" ? "jpg" : p.blob.type.includes("mp4") ? "mp4" : "webm";
    return `muzium-tekstil-${slug}-${d.toISOString().slice(0, 10)}.${ext}`;
  }
  const fileOf = (p) => new File([p.blob], fileName(p), { type: p.blob.type });
  $("btn-snap-save").addEventListener("click", () => {
    if (!preview) return;
    const a = document.createElement("a"); a.href = preview.url; a.download = fileName(preview);
    document.body.append(a); a.click(); a.remove();
  });
  $("btn-snap-share").addEventListener("click", async () => {
    if (!preview) return;
    hooks.beforeShare && hooks.beforeShare();          // room AR: remember where things are, in case the share sheet ends AR
    try { await navigator.share({ files: [fileOf(preview)], title: T("museum") }); }
    catch (e) { /* cancelled */ }
  });
  $("btn-snap-retake").addEventListener("click", hidePreview);

  const api = {
    get isOpen() { return open; },
    /* while Snap mode or its preview is open, a lost AR session must NOT restart the intro */
    get keepAlive() { return open || !!preview; },
    get recording() { return !!rec; },
    update() { updateUI(); },
    async open() {
      if (open) return;
      await loadFrameFonts();
      open = true; sessionLost = false; frameKey = "";
      if (hasWebCodecs() && FORCE !== "mr") { const [W, H] = sizeFor(SNAP.videoWidth); pickEncoderConfig(W, H, SNAP.fps).then((c) => hooks.log && hooks.log(`video encoder: ${c ? `${c.codec} ${W}×${H} ${c.hardwareAcceleration === "prefer-hardware" ? "hardware" : "any"}` : "none → MediaRecorder"}`)); }
      prepareMix().then(async () => { const c = sound.context; if (c && FORCE !== "mr") { const way = await pickAac(c.sampleRate); hooks.log && hooks.log(`sound encoder: ${{ phone: "AAC by the phone", app: "AAC by the app", none: "none" }[way]} · ${c.sampleRate} Hz`); } });
      document.body.classList.add("snapping");
      hooks.onOpen && hooks.onOpen();
      show("snap-ui"); show("snap-bar");
      drawScreenFrame();
      updateUI();
    },
    close() {
      if (!open) return;
      stopRecording(); hidePreview();
      closeMic(); micAsking = false;
      open = false; countdown = false;
      document.body.classList.remove("snapping");
      show("snap-ui", false); show("snap-count", false);
      const w = hooks.getWorld();
      if (w && w.switchedFromRoom) hooks.backToRoom();      // the close tap also brings room AR back
      hooks.onClose && hooks.onClose();
    },
    /* room AR ended while the preview was open (e.g. by the share sheet) */
    sessionLost() { if (rec || starting) stopRecording(); sessionLost = true; updateUI(); },
    refresh() { if (open) { frameKey = ""; drawScreenFrame(); updateUI(); } },
    /* call right AFTER each frame is drawn */
    afterFrame() {
      if (!open) return;
      if (photoPending) {
        const done = photoPending; photoPending = null;
        const [W, H] = sizeFor(SNAP.photoWidth);
        if (!compose(W, H, "photo")) { done(null); return; }
        hooks.log && hooks.log(`photo ${W}×${H} · ${pathOf(hooks.getWorld())} · ${Math.round(compMs)} ms`);
        cap.toBlob((b) => { if (window.FE_SNAP_LOG) window.FE_SNAP_LOG.push({ photo: true, W, H, size: b && b.size }); done(b); }, "image/jpeg", 0.92);
        return;
      }
      if (rec) {
        const now = performance.now(), el = (now - recStart) / 1000;
        // slow phone: copy frames less often (down to about 12 fps) so the AR view stays smooth
        const gap = Math.min(1000 / 12, Math.max(1000 / SNAP.fps, compMs * 1.6));
        if (now - lastComp >= gap - 4) {
          lastComp = now;
          if (!compose(cap.width, cap.height, "video frame")) { stopRecording(); return; }
          try { rec.addFrame(now); }
          catch (e) { hooks.log && hooks.log(`video frame failed · ${rec.method} · ${e.name}: ${e.message}`); stopRecording(); return; }
        }
        ring.style.strokeDashoffset = RING * (1 - Math.min(1, el / recMax));
        if (el >= recMax) stopRecording();
      }
    },
    /* for tests */
    state() { return { open, timerOn, handsFree, recording: !!rec, starting, countdown, preview: preview && preview.kind, sessionLost, method: rec && rec.method, mic: micOn() }; },
  };
  ring.style.strokeDasharray = RING; ring.style.strokeDashoffset = RING;
  window.addEventListener("resize", () => api.refresh());
  return api;
}
