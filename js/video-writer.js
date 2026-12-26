/* =========================================================
   VIDEO WRITER (Snap videos)
   Main way: WebCodecs. Each copied frame (a 2D canvas) is encoded with its REAL time,
   then packed into a normal MP4 (mp4-muxer, "in-memory" = the full length is written in
   the header), so WhatsApp / the gallery see the whole video.
   Fallback (no WebCodecs or no H.264 encoder): MediaRecorder on the canvas, one frame
   pushed per copy (requestFrame), no small pieces.
   Sound (G2): pass `audio` = { mix } (js/audio-mix.js) for the main way or { track } for the fallback.
   The sound is made into AAC after the last frame, cut to exactly the length of the picture. If anything
   goes wrong with the sound, the video is still saved, without it (result.sound = "none").
   ========================================================= */
import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import { encodeAac } from "./audio-encoder.js";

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

/* best MediaRecorder type: MP4 first, else WebM */
export function pickVideoType(withSound = false) {
  if (typeof MediaRecorder === "undefined") return null;
  for (const t of [...(withSound ? ["video/mp4;codecs=avc1,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus"] : []), "video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"])
    if (MediaRecorder.isTypeSupported(t)) return t;
  return null;
}

/* ---------- WebCodecs: find an H.264 setup this phone really supports ---------- */
// High → Main → Constrained Baseline, level 4.0 (enough for 720 × 1600), then 5.1; hardware first, then any
const CODECS = ["avc1.640028", "avc1.4d0028", "avc1.42e028", "avc1.640033", "avc1.4d0033", "avc1.42e033"];
const configCache = new Map();
export const hasWebCodecs = () => typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined";
export function pickEncoderConfig(width, height, fps, bitrate = 4_000_000) {
  const key = `${width}x${height}@${fps}`;
  if (!configCache.has(key)) configCache.set(key, (async () => {
    if (!hasWebCodecs()) return null;
    for (const hardwareAcceleration of ["prefer-hardware", "no-preference"]) {
      for (const codec of CODECS) {
        const config = { codec, width, height, bitrate, framerate: fps, hardwareAcceleration, avc: { format: "avc" } };
        try {
          const r = await VideoEncoder.isConfigSupported(config);
          if (r && r.supported) return { ...config, ...(r.config || {}), avc: { format: "avc" } };
        } catch (e) { /* try the next one */ }
      }
    }
    return null;
  })());
  return configCache.get(key);
}

/* force = "mr" → always MediaRecorder (tests / ?rec=mr) */
export async function createVideoWriter({ canvas, width, height, fps = 30, bitrate = 4_000_000, audio = null, force = null }) {
  const config = force === "mr" ? null : await pickEncoderConfig(width, height, fps, bitrate);
  return config ? webCodecsWriter({ canvas, width, height, fps, config, audio }) : mediaRecorderWriter({ canvas, fps, audio });
}

function webCodecsWriter({ canvas, width, height, fps, config, audio }) {
  const mix = audio && audio.mix;
  const pictures = [];                    // the encoded frames; the file is packed at the end, when it is sure whether there is sound
  function pack(aac) {
    const target = new ArrayBufferTarget();
    const muxer = new Muxer({
      target,
      video: { codec: "avc", width, height, frameRate: fps },
      ...(aac ? { audio: { codec: "aac", sampleRate: aac.config.sampleRate, numberOfChannels: 1 } } : {}),
      fastStart: "in-memory",               // the full length + index go at the start of the file
      firstTimestampBehavior: "offset",
    });
    pictures.forEach(([chunk, meta]) => muxer.addVideoChunk(chunk, meta));   // the muxer works out each frame's length from the next timestamp
    if (aac) aac.chunks.forEach((c, i) => muxer.addAudioChunkRaw(c.data, "key", c.timestamp, c.duration, i ? undefined : { decoderConfig: aac.config }));
    muxer.finalize();
    return new Blob([target.buffer], { type: "video/mp4" });
  }
  let error = null, frames = 0, dropped = 0, t0 = null, lastKey = -1e12, lastTs = -1;
  const encoder = new VideoEncoder({
    output: (chunk, meta) => { pictures.push([chunk, meta]); },
    error: (e) => { error = e; },
  });
  encoder.configure(config);
  const ts = (ms) => Math.max(lastTs + 1, Math.round((ms - t0) * 1000));      // microseconds, always increasing
  function encode(ms, forceKey = false) {
    if (t0 === null) t0 = ms;
    const timestamp = ts(ms);
    const keyFrame = forceKey || timestamp - lastKey >= 1_000_000;           // a keyframe every ~1 s
    const frame = new VideoFrame(canvas, { timestamp, duration: Math.round(1e6 / fps) });  // the muxer needs a duration (used for the last frame)
    try { encoder.encode(frame, { keyFrame }); } finally { frame.close(); }
    if (keyFrame) lastKey = timestamp;
    lastTs = timestamp; frames++;
  }
  return {
    method: "WebCodecs",
    config: `${config.codec} ${width}×${height} ${(config.bitrate / 1e6).toFixed(1)} Mbps ${config.hardwareAcceleration === "prefer-hardware" ? "hardware" : "any encoder"}`,
    /* call right after the canvas has the new picture; ms = performance.now() */
    addFrame(ms) {
      if (error) throw error;
      if (encoder.encodeQueueSize > 6) { dropped++; return; }               // the encoder is behind: skip this one
      encode(ms);
    },
    async finish(endMs) {
      if (error) { if (mix) mix.cancel(); throw error; }
      if (t0 !== null && endMs - t0 > 1 && ts(endMs) > lastTs) encode(endMs);  // last frame at the stop time → file length = recording time
      const sound = mix ? mix.stop(t0, endMs).then((pcm) => encodeAac(pcm, mix.sampleRate)).catch((e) => { console.warn("Video without sound", e); return null; }) : null;
      await encoder.flush(); encoder.close();
      if (error) throw error;
      let aac = await sound, blob;
      try { blob = pack(aac); }
      catch (e) { if (!aac) throw e; console.warn("The sound did not fit into the file", e); aac = null; blob = pack(null); }
      return { blob, frames, dropped, ms: t0 === null ? 0 : endMs - t0, sound: aac ? `AAC (${aac.way})` : "none" };
    },
    cancel() { if (mix) mix.cancel(); try { encoder.close(); } catch (e) { /* already closed */ } },
  };
}

function mediaRecorderWriter({ canvas, fps, audio }) {
  const mixTrack = audio && audio.track;
  const type = pickVideoType(!!mixTrack);
  if (!type || !canvas.captureStream) throw new Error(`no video recorder (MediaRecorder ${typeof MediaRecorder !== "undefined" ? "yes" : "no"}, type ${type || "none"})`);
  const stream = canvas.captureStream(0);                 // 0 = only the frames we push with requestFrame()
  const track = stream.getVideoTracks()[0];
  if (mixTrack) stream.addTrack(mixTrack);
  const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4_000_000, ...(mixTrack ? { audioBitsPerSecond: 96000 } : {}) });
  const chunks = []; let frames = 0, t0 = null;
  rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
  rec.start();                                            // no timeslice: one piece at the end (no fragmented file)
  return {
    method: "MediaRecorder",
    config: type,
    addFrame(ms) { if (t0 === null) t0 = ms; if (track.requestFrame) track.requestFrame(); frames++; },
    finish(endMs) {
      return new Promise((res) => {
        rec.onstop = async () => {
          const ms = t0 === null ? 0 : endMs - t0;
          let blob = new Blob(chunks, { type: type.split(";")[0] });
          if (blob.type === "video/webm") blob = await fixWebmDuration(blob, ms);
          stream.getTracks().forEach((t) => t.stop());
          res({ blob, frames, dropped: 0, ms, sound: mixTrack ? "recorder" : "none" });
        };
        if (track.requestFrame) track.requestFrame();
        rec.stop();
      });
    },
    cancel() { try { rec.stop(); } catch (e) { /* stopped */ } stream.getTracks().forEach((t) => t.stop()); },
  };
}
