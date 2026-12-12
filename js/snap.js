/* =========================================================
   SNAP (Phase D2): photo + video "like a filter".
   Snap mode = the A+ frame on the screen, every other UI piece hidden.
   - tap the shutter = photo · press and hold = video (max SNAP.maxVideo s, ring fills)
   - 3 s timer toggle · Animate / Assemble toggle (element view)
   - capture = ONLY the camera picture + the 3D model + the frame (made by the world's capture())
   - preview: Save (download) · Share (Web Share with the file) · Retake
   Room AR without camera-access: (a) screenshot hint, (b) "Switch to camera mode for the photo".
   ========================================================= */
import { drawFrame, loadFrameFonts } from "./snap-frame.js";

const HOLD_MS = 350;

/* ---------- WebM from MediaRecorder has no length: add it, so galleries can play and seek ---------- */
function readId(d, p) { let len = 1, m = 0x80; while (len <= 4 && !(d[p] & m)) { len++; m >>= 1; } let v = 0; for (let i = 0; i < len; i++) v = v * 256 + d[p + i]; return { len, id: v }; }
function readSize(d, p) {
  let len = 1, m = 0x80; while (len <= 8 && !(d[p] & m)) { len++; m >>= 1; }
  let v = d[p] & (m - 1), all = v === m - 1;
  for (let i = 1; i < len; i++) { v = v * 256 + d[p + i]; if (d[p + i] !== 255) all = false; }
  return { len, value: v, unknown: all };
}
function writeSize(arr, at, len, value) { for (let i = len - 1; i >= 0; i--) { arr[at + i] = value % 256; value = Math.floor(value / 256); } arr[at] |= 0x80 >> (len - 1); }
export async function fixWebmDuration(blob, ms) {
  try {
    const d = new Uint8Array(await blob.arrayBuffer());
    let e = readId(d, 0); if (e.id !== 0x1A45DFA3) return blob;
    let s = readSize(d, e.len); let p = e.len + s.len + s.value;
    e = readId(d, p); if (e.id !== 0x18538067) return blob;                      // Segment
    const segSizeAt = p + e.len, seg = readSize(d, segSizeAt);
    p = segSizeAt + seg.len;
    while (p < d.length) {
      e = readId(d, p); const sz = readSize(d, p + e.len), start = p + e.len + sz.len;
      if (e.id === 0x1549A966) {                                                 // Info
        const end = start + sz.value;
        for (let q = start; q < end;) { const c = readId(d, q), cs = readSize(d, q + c.len); if (c.id === 0x4489) return blob; q += c.len + cs.len + cs.value; }
        const dur = new Uint8Array(11); dur.set([0x44, 0x89, 0x88]); new DataView(dur.buffer).setFloat64(3, ms);   // Duration, ms (default timecode scale)
        const head = new Uint8Array(12); head.set([0x15, 0x49, 0xA9, 0x66]); writeSize(head, 4, 8, sz.value + 11);
        const before = d.slice(0, p);
        if (!seg.unknown) writeSize(before, segSizeAt, seg.len, seg.value + (12 + sz.value + 11) - (end - p));
        return new Blob([before, head, d.subarray(start, end), dur, d.subarray(end)], { type: blob.type });
      }
      if (sz.unknown) break;
      p = start + sz.value;
    }
  } catch (err) { /* keep the original file */ }
  return blob;
}

/* best video type this phone can record: MP4 first, else WebM */
export function pickVideoType() {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"])
    if (MediaRecorder.isTypeSupported(t)) return t;
  return null;
}

/* hooks: getWorld(), getContext() → { title, color, view }, onOpen(), onClose(), switchToCamera(), backToRoom(), beforeShare(), onAnimate(), log() */
export function createSnap(hooks) {
  const $ = (id) => document.getElementById(id);
  const show = (id, yes = true) => ($(id).hidden = !yes);
  const cap = document.createElement("canvas"), g = cap.getContext("2d");
  const frameCv = document.createElement("canvas");
  let frameKey = "";
  let open = false, timerOn = false, busy = false, countdown = false;
  let photoPending = null, rec = null, recStart = 0, lastComp = 0, recFrames = 0, held = false, holdT = null, recByTimer = false;
  let preview = null, sessionLost = false;
  let failedWorld = null, compMs = 0, recType = "";   // room AR capture failed in THIS world → fallback panel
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
    if (fb) $("snap-room-text").innerHTML = failedWorld === w
      ? "<b>Photo tip:</b> the photo could not be made in room AR on this phone."
      : "<b>Photo tip:</b> in room AR this phone can't add the camera picture to a photo.";
    show("btn-shutter", !fb && !sessionLost);
    show("btn-snap-timer", !fb && !sessionLost);
    show("snap-hint", !fb && !rec && !countdown && !sessionLost);
    const c = hooks.getContext();
    show("btn-snap-animate", !!(c.view && c.view.canAnimate));
    $("btn-snap-animate").classList.toggle("active", !!(c.view && ["exploding", "exploded"].includes(c.view.animState)));
    show("btn-back-room", !!(w && w.switchedFromRoom) || sessionLost);
    $("btn-snap-timer").classList.toggle("active", timerOn);
  }

  function flash() { const f = $("snap-flash"); f.hidden = false; f.classList.remove("go"); void f.offsetWidth; f.classList.add("go"); setTimeout(() => (f.hidden = true), 450); }
  function toastMsg(t) { const x = $("snap-msg"); x.textContent = t; x.hidden = false; clearTimeout(toastMsg.t); toastMsg.t = setTimeout(() => (x.hidden = true), 3000); }

  /* ---------- photo ---------- */
  function takePhoto() {
    return new Promise((res) => { photoPending = res; });
  }
  async function photoNow() {
    busy = true;
    const blob = await takePhoto();
    busy = false;
    if (!blob) { if (!roomNeedsFallback()) toastMsg("Sorry, the photo could not be made"); return; }
    flash();
    showPreview(blob, "photo");
  }

  /* ---------- video ---------- */
  function startRecording(byTimer) {
    const type = pickVideoType(), w = hooks.getWorld();
    if (!type || !cap.captureStream) {
      hooks.log && hooks.log(`video: no recorder (MediaRecorder ${typeof MediaRecorder !== "undefined" ? "yes" : "no"}, type ${type || "none"})`);
      if (w && w.mode === "room") { failedWorld = w; updateUI(); return; }
      toastMsg("Video is not possible on this phone: here is a photo"); photoNow(); return;
    }
    const [W, H] = sizeFor(SNAP.videoWidth);
    compMs = 0;
    if (!compose(W, H, "video")) { if (!roomNeedsFallback()) toastMsg("Sorry, the video could not start"); return; }
    const stream = cap.captureStream(SNAP.fps);
    const chunks = [];
    try { rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4_000_000 }); }
    catch (e) {
      rec = null; hooks.log && hooks.log(`video recorder failed · ${type} · ${e.name}: ${e.message}`);
      if (w && w.mode === "room") { failedWorld = w; updateUI(); } else toastMsg("Sorry, the video could not start");
      return;
    }
    rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
    const size = [W, H];
    rec.onstop = async () => {
      const ms = performance.now() - recStart;
      let blob = new Blob(chunks, { type: type.split(";")[0] });
      if (blob.type === "video/webm") blob = await fixWebmDuration(blob, ms);
      stream.getTracks().forEach((t) => t.stop());
      const fps = Math.round(recFrames / (ms / 1000) * 10) / 10;
      hooks.log && hooks.log(`video: ${(ms / 1000).toFixed(1)} s · ${fps} fps · ${Math.round(compMs)} ms per frame · ${recType}`);
      if (window.FE_SNAP_LOG) window.FE_SNAP_LOG.push({ video: true, ms, fps, type: blob.type, size: blob.size, W: size[0], H: size[1] });
      showPreview(blob, "video");
    };
    recByTimer = byTimer; recStart = performance.now(); lastComp = 0; recFrames = 1;
    rec.start(250);
    $("btn-shutter").classList.add("recording");
    recType = type;
    hooks.log && hooks.log(`recording ${type} ${W}×${H} · ${pathOf(w)}`);
    updateUI();
  }
  function stopRecording() {
    if (!rec) return;
    const r = rec; rec = null;
    $("btn-shutter").classList.remove("recording");
    ring.style.strokeDashoffset = RING;
    if (r.state !== "inactive") r.stop();
    updateUI();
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
    if (kind === "photo") photoNow(); else startRecording(timerOn);
  }

  /* ---------- shutter: tap = photo, hold = video ---------- */
  const sh = $("btn-shutter");
  sh.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (rec) { if (recByTimer) stopRecording(); return; }               // (timer video: tap to stop)
    if (busy || countdown) return;
    held = false;
    clearTimeout(holdT);
    holdT = setTimeout(() => { held = true; begin("video"); }, HOLD_MS);
  });
  const release = () => {
    if (holdT) { clearTimeout(holdT); holdT = null; if (!held && !rec && !countdown && !busy) begin("photo"); }
    if (held && rec && !recByTimer) stopRecording();
    held = false;
  };
  sh.addEventListener("pointerup", release);
  sh.addEventListener("pointercancel", release);
  sh.addEventListener("contextmenu", (e) => e.preventDefault());

  $("btn-snap-timer").addEventListener("click", () => { timerOn = !timerOn; updateUI(); });
  $("btn-snap-animate").addEventListener("click", () => {
    const c = hooks.getContext(); if (!c.view || !c.view.canAnimate) return;
    c.view.toggleAnimate(); hooks.onAnimate && hooks.onAnimate(); updateUI();
  });
  $("btn-snap-close").addEventListener("click", () => api.close());
  $("btn-snap-switch").addEventListener("click", async () => { show("snap-room", false); await hooks.switchToCamera(); updateUI(); });
  $("btn-back-room").addEventListener("click", async () => { hidePreview(); sessionLost = false; await hooks.backToRoom(); updateUI(); });

  /* ---------- preview ---------- */
  function showPreview(blob, kind) {
    preview = { blob, kind, url: URL.createObjectURL(blob) };
    const box = $("snap-media"); box.innerHTML = "";
    let m;
    if (kind === "photo") { m = document.createElement("img"); m.alt = "Your photo"; }
    else { m = document.createElement("video"); m.muted = true; m.loop = true; m.autoplay = true; m.playsInline = true; m.setAttribute("playsinline", ""); m.controls = true; }
    m.src = preview.url; box.append(m);
    const file = fileOf(preview);
    show("btn-snap-share", !!(navigator.canShare && navigator.canShare({ files: [file] })));
    show("snap-preview"); show("snap-bar", false); show("snap-hint", false);
    if (window.FE_SNAP_LOG) window.FE_SNAP_LOG.push({ preview: kind, type: blob.type, size: blob.size });
  }
  function hidePreview() {
    if (preview) URL.revokeObjectURL(preview.url);
    preview = null; $("snap-media").innerHTML = "";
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
    try { await navigator.share({ files: [fileOf(preview)], title: "Muzium Tekstil Negara" }); }
    catch (e) { /* cancelled */ }
  });
  $("btn-snap-retake").addEventListener("click", hidePreview);

  const api = {
    get isOpen() { return open; },
    /* while Snap mode or its preview is open, a lost AR session must NOT restart the intro */
    get keepAlive() { return open || !!preview; },
    get recording() { return !!rec; },
    async open() {
      if (open) return;
      await loadFrameFonts();
      open = true; sessionLost = false; frameKey = "";
      document.body.classList.add("snapping");
      hooks.onOpen && hooks.onOpen();
      show("snap-ui"); show("snap-bar");
      drawScreenFrame();
      updateUI();
    },
    close() {
      if (!open) return;
      stopRecording(); hidePreview();
      open = false; countdown = false;
      document.body.classList.remove("snapping");
      show("snap-ui", false); show("snap-count", false);
      const w = hooks.getWorld();
      if (w && w.switchedFromRoom) hooks.backToRoom();      // the close tap also brings room AR back
      hooks.onClose && hooks.onClose();
    },
    /* room AR ended while the preview was open (e.g. by the share sheet) */
    sessionLost() { sessionLost = true; updateUI(); },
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
          if (compose(cap.width, cap.height, "video frame")) recFrames++;
          else { stopRecording(); return; }
        }
        ring.style.strokeDashoffset = RING * (1 - Math.min(1, el / SNAP.maxVideo));
        if (el >= SNAP.maxVideo) stopRecording();
      }
    },
    /* for tests */
    state() { return { open, timerOn, recording: !!rec, countdown, preview: preview && preview.kind, sessionLost }; },
  };
  ring.style.strokeDasharray = RING; ring.style.strokeDashoffset = RING;
  window.addEventListener("resize", () => api.refresh());
  return api;
}
