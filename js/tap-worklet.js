/* G2: runs in the phone's sound thread and hands the recorded mix to js/audio-mix.js in small pieces (one channel). */
const SIZE = 2048;
class Tap extends AudioWorkletProcessor {
  constructor() { super(); this.buf = new Float32Array(SIZE); this.n = 0; this.at = 0; this.on = true; this.port.onmessage = () => { this.on = false; }; }
  process(inputs) {
    const ch = inputs[0], len = 128;
    for (let i = 0; i < len; i++) {
      if (!this.n) this.at = currentFrame + i;
      let v = 0; for (let c = 0; c < ch.length; c++) v += ch[c][i];
      this.buf[this.n++] = ch.length > 1 ? v / ch.length : v;
      if (this.n === SIZE) { this.port.postMessage({ at: this.at, pcm: this.buf }, [this.buf.buffer]); this.buf = new Float32Array(SIZE); this.n = 0; }
    }
    return this.on;
  }
}
registerProcessor("fe-tap", Tap);
