/* =========================================================
   AUDIO ENCODER (G2): makes AAC, the sound that WhatsApp and every gallery can play.
   1. "phone": the browser's own AudioEncoder (Chrome on Android, iPhone from iOS 26)
   2. "app":   our own AAC maker (vendor/aac-encoder, about 290 KB), loaded only on phones without 1,
               for example iPhones with iOS 16.4 to 18
   One channel, 96 kbit/s. encodeAac(pcm, rate) → { chunks: [{ data, timestamp, duration }] (µs), config } or an error.
   ========================================================= */
const BITRATE = 96000;
const RATES = [96000, 88200, 64000, 48000, 44100, 32000, 24000, 22050, 16000, 12000, 11025, 8000, 7350];
const FORCE = new URLSearchParams(location.search).get("aac");           // tests: ?aac=app | none
/* the 2 bytes that describe AAC-LC, 1 channel. Made here, because some Safari versions report wrong ones. */
const describe = (rate) => { const v = (2 << 11) | (RATES.indexOf(rate) << 7) | (1 << 3); return new Uint8Array([v >> 8, v & 255]); };
const decoderConfig = (rate) => ({ codec: "mp4a.40.2", sampleRate: rate, numberOfChannels: 1, description: describe(rate) });
const usable = (rate) => RATES.includes(rate);

const phoneConfig = (rate) => ({ codec: "mp4a.40.2", sampleRate: rate, numberOfChannels: 1, bitrate: BITRATE });
async function phoneCan(rate) {
  if (FORCE || typeof AudioEncoder === "undefined" || typeof AudioData === "undefined") return false;
  try { const r = await AudioEncoder.isConfigSupported(phoneConfig(rate)); return !!(r && r.supported); } catch (e) { return false; }
}
async function encodeRaw(pcm, rate) {
  const chunks = []; let error = null;
  const enc = new AudioEncoder({
    output: (c) => { const data = new Uint8Array(c.byteLength); c.copyTo(data); chunks.push({ data, timestamp: c.timestamp, duration: c.duration || Math.round(1024e6 / rate) }); },
    error: (e) => { error = e; },
  });
  enc.configure(phoneConfig(rate));
  for (let i = 0; i < pcm.length && !error; i += 4096) {
    const part = pcm.slice(i, i + 4096);
    const a = new AudioData({ format: "f32-planar", sampleRate: rate, numberOfFrames: part.length, numberOfChannels: 1, timestamp: Math.round(i / rate * 1e6), data: part });
    enc.encode(a); a.close();
  }
  await enc.flush(); if (error) throw error;
  enc.close();
  if (!chunks.length) throw new Error("the phone made no sound data");
  return chunks;
}

/* Every AAC maker starts with a bit of silence, so its sound comes a little late (about 25 to 60 ms), different on each phone.
   Measured once: a short hiss is encoded and decoded again, and we look where it ended up. → samples (0 = could not measure) */
const FRAME = 1024, delays = new Map();
function phoneDelay(rate) {
  if (!delays.has(rate)) delays.set(rate, (async () => {
    if (typeof AudioDecoder === "undefined") return 0;
    const AT = 4096, N = 2048, MAX = 4096, test = new Float32Array(AT + N + MAX + 4096);
    for (let i = 0, v = 1; i < N; i++) { v = (v * 16807) % 2147483647; test[AT + i] = (v / 2147483647 - 0.5) * 0.6; }
    const out = []; let error = null;
    const dec = new AudioDecoder({ output: (d) => { const b = new Float32Array(d.numberOfFrames); d.copyTo(b, { planeIndex: 0, format: "f32-planar" }); out.push(b); d.close(); }, error: (e) => { error = e; } });
    dec.configure(decoderConfig(rate));
    (await encodeRaw(test, rate)).forEach((c, i) => dec.decode(new EncodedAudioChunk({ type: "key", timestamp: Math.round(i * FRAME / rate * 1e6), duration: Math.round(FRAME / rate * 1e6), data: c.data })));
    await dec.flush(); dec.close(); if (error) throw error;
    const all = new Float32Array(out.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of out) { all.set(b, at); at += b.length; }
    let best = 0, delay = 0;
    for (let d = 0; d < MAX; d++) { let sum = 0; for (let i = 0; i < N; i += 2) sum += test[AT + i] * (all[AT + d + i] || 0); if (Math.abs(sum) > best) { best = Math.abs(sum); delay = d; } }
    return delay;
  })().catch((e) => { console.warn("AAC delay not measured", e); return 0; }));
  return delays.get(rate);
}
/* the same length and the same timing as pcm: a little silence in front fills the delay up to whole packets, and those packets are left out */
async function encodePhone(pcm, rate) {
  const delay = await phoneDelay(rate), skip = Math.ceil(delay / FRAME), front = skip * FRAME - delay, count = Math.ceil(pcm.length / FRAME);
  const padded = new Float32Array(front + pcm.length + 4 * FRAME); padded.set(pcm, front);          // silence at the end pushes the last sound out
  const chunks = (await encodeRaw(padded, rate)).slice(skip, skip + count);
  return chunks.map((c, i) => ({ data: c.data, timestamp: Math.round(i * FRAME / rate * 1e6), duration: Math.round(FRAME / rate * 1e6) }));
}

/* our own AAC maker: a worker that answers numbered messages */
let maker = null;
function getMaker(rate) {
  if (maker && maker.rate === rate) return maker.ready;
  if (maker) maker.worker.terminate();
  const worker = new Worker(new URL("../vendor/aac-encoder/mediabunny-aac-encoder.worker.js", import.meta.url));
  const waiting = new Map(); let n = 0;
  const m = { rate, worker };
  const fail = (e) => { waiting.forEach((w) => w.rej(e)); waiting.clear(); if (maker === m) maker = null; };
  worker.onmessage = ({ data }) => { const w = waiting.get(data.id); if (!w) return; waiting.delete(data.id); if (data.success) w.res(data.data); else w.rej(data.error); };
  worker.onerror = (e) => fail(new Error(e.message || "the AAC maker did not load"));
  const send = (type, data, move = []) => new Promise((res, rej) => { const id = ++n; waiting.set(id, { res, rej }); worker.postMessage({ id, command: { type, data } }, move); });
  m.ready = send("init", { numberOfChannels: 1, sampleRate: rate, bitrate: BITRATE }).then(({ ctx, frameSize }) => ({ send, ctx, frameSize }));
  m.ready.catch(() => { worker.terminate(); if (maker === m) maker = null; });
  maker = m;
  return m.ready;
}
async function encodeApp(pcm, rate) {
  const { send, ctx, frameSize } = await getMaker(rate), jobs = [];
  for (let i = 0; i < pcm.length; i += frameSize) {
    const f = new Float32Array(frameSize); f.set(pcm.subarray(i, i + frameSize));
    jobs.push(send("encode", { ctx, audioData: f.buffer, timestamp: i }, [f.buffer]));
  }
  jobs.push(send("flush", { ctx }));
  const packets = (await Promise.all(jobs)).flatMap((r) => r.packets);
  // the first packet only warms the decoder up (its time is before 0): left out, so the rest is exactly in time
  return packets.filter((p) => p.pts >= 0).map((p) => ({ data: new Uint8Array(p.encodedData), timestamp: Math.round(p.pts / rate * 1e6), duration: Math.round(p.duration / rate * 1e6) }));
}

/* which way will this phone use? Also loads our AAC maker when it is needed (call when Snap opens). */
export async function pickAac(rate) {
  if (FORCE === "none" || !usable(rate)) return "none";
  if (await phoneCan(rate)) { await phoneDelay(rate); return "phone"; }
  try { await getMaker(rate); return "app"; } catch (e) { console.warn("AAC maker not available", e); return "none"; }
}
export async function encodeAac(pcm, rate) {
  if (!pcm.length) throw new Error("no sound");
  let way = await pickAac(rate), chunks = null;
  if (way === "phone") try { chunks = await encodePhone(pcm, rate); } catch (e) { console.warn("The phone's AAC failed, using our own", e); way = "app"; }
  if (way === "app") chunks = await encodeApp(pcm, rate);
  if (!chunks || !chunks.length) throw new Error("no AAC on this phone");
  return { way, chunks, config: decoderConfig(rate) };
}
