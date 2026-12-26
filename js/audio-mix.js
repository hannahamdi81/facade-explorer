/* =========================================================
   AUDIO MIX (G2): the sound of ONE Snap video.
   It listens to `sound.record` (app sounds + music + microphone) and keeps the samples.
   stop(from, to) gives back exactly the piece between two moments of performance.now(), the
   same clock as the video frames. So sound and picture start and end together, whatever happens:
   where the phone gave no sound (a stop, a phone call), there is silence, never a shift.
   ========================================================= */
import { sound } from "./sound.js";

let ready = null;
/* load the small recorder part early (when Snap opens) */
export function prepareMix() {
  const c = sound.context;
  if (!c || !c.audioWorklet) return Promise.resolve(false);
  if (!ready) ready = c.audioWorklet.addModule(new URL("./tap-worklet.js", import.meta.url).href).then(() => true, (e) => { console.warn("Sound recorder not available", e); ready = null; return false; });
  return ready;
}

/* for phones without the main way (MediaRecorder): the same mix as a live track. null = no sound possible */
export async function startMixTrack() {
  const c = sound.context;
  if (!c || !c.createMediaStreamDestination || !(await awake(c))) return null;
  const out = c.createMediaStreamDestination(); out.channelCount = 1;
  sound.record.connect(out);
  return { track: out.stream.getAudioTracks()[0], stop() { try { sound.record.disconnect(out); } catch (e) { /* gone */ } } };
}

/* the phone may have paused all sound: wake it up, but never wait long */
async function awake(c) {
  if (c.state !== "running") await Promise.race([c.resume().catch(() => {}), new Promise((r) => setTimeout(r, 400))]);
  return c.state === "running";
}

/* → { sampleRate, stop(from, to) → Float32Array, cancel() } or null (no sound possible) */
export async function startMix() {
  const c = sound.context;
  if (!c || !(await awake(c)) || !(await prepareMix())) return null;
  const node = new AudioWorkletNode(c, "fe-tap", { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1] });   // its output is silent: it only keeps the node running
  const parts = [], rate = c.sampleRate;
  let last = 0, wake = null;
  /* performance.now() of the sound clock's zero, measured with every piece. The sound clock runs in little jumps and a busy
     phone answers late, so the SMALLEST value of each second is the true one. */
  const zero = [];
  const measure = () => { const z = performance.now() - c.currentTime * 1000, i = Math.floor(c.currentTime); zero[i] = Math.min(zero[i] ?? Infinity, z); };
  node.port.onmessage = ({ data }) => { measure(); parts.push(data); last = data.at + data.pcm.length; if (wake) wake(); };
  sound.record.connect(node); node.connect(c.destination);
  measure();
  const end = () => { try { sound.record.disconnect(node); } catch (e) { /* gone */ } node.port.postMessage("stop"); node.disconnect(); };
  return {
    sampleRate: rate,
    async stop(from, to) {
      measure();
      const base = Math.min(...zero.filter((z) => z !== undefined).slice(0, 3));      // the clock at the start
      const frameOf = (ms) => Math.round((ms - base) / 1000 * rate);
      const until = performance.now() + 400;
      while (last < frameOf(to) && performance.now() < until) await new Promise((r) => { wake = r; setTimeout(r, 60); });   // the last piece is still on its way
      end();
      const out = new Float32Array(Math.max(0, Math.round((to - from) / 1000 * rate)));
      for (const { at, pcm } of parts) {
        const z = zero[Math.floor(at / rate)], late = z !== undefined && z - base > 60 ? (z - base) / 1000 * rate : 0;    // all sound was paused for a while: go on at the right moment
        const start = Math.round((base - from) / 1000 * rate + at + late);
        for (let i = Math.max(0, -start); i < pcm.length && start + i < out.length; i++) out[start + i] = pcm[i];
      }
      for (let i = 0; i < out.length; i++) { const v = out[i], a = Math.abs(v); if (a > 0.8) out[i] = Math.sign(v) * (0.8 + 0.19 * Math.tanh((a - 0.8) / 0.19)); }   // very loud: rounded off, never crackling
      return out;
    },
    cancel() { end(); },
  };
}
