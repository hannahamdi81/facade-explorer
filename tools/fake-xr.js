// A stand-in for the phone's AR system (WebXR), so the REAL js/world-room.js can run in the test browser.
// Used as an init script (Playwright addInitScript). window.PHONE = the pretend phone: { p: [x, y, z], q: [x, y, z, w] }.
// Touches on the page also give selectstart / select / selectend, like Chrome does in AR: `select` comes just BEFORE the page's pointerup.
module.exports = () => {
  const PHONE = (window.PHONE = { p: [0, 0, 0], q: [0, 0, 0, 1], sessions: 0 });
  const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
  const mat = ([x, y, z, w], p) => new Float32Array([1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, ...p, 1]);
  const FOV = 62 * Math.PI / 180, OFF = [0.01, -0.02];               // a real phone camera is never perfectly centred
  const proj = () => { const f = 1 / Math.tan(FOV / 2), a = innerWidth / innerHeight, n = 0.05, r = 50; return new Float32Array([f / a, 0, 0, 0, 0, f, 0, 0, ...OFF, (r + n) / (n - r), -1, 0, 0, 2 * r * n / (n - r), 0]); };
  const xf = (q, p) => ({ matrix: mat(q, p), position: { x: p[0], y: p[1], z: p[2], w: 1 }, orientation: { x: q[0], y: q[1], z: q[2], w: q[3] } });
  const ray = (e) => {                                                // finger on the screen → direction, seen from the phone
    const m = proj(), x = ((e.clientX / innerWidth) * 2 - 1 + m[8]) / m[0], y = (1 - (e.clientY / innerHeight) * 2 + m[9]) / m[5];
    const l = Math.hypot(x, y, 1), d = [x / l, y / l, -1 / l], q = [d[1], -d[0], 0, 1 - d[2]], k = Math.hypot(...q); return q.map((v) => v / k);   // turns (0,0,−1) to d
  };
  window.XRWebGLLayer = class { constructor() { this.framebuffer = null; this.framebufferWidth = innerWidth; this.framebufferHeight = innerHeight; this.ignoreDepthValues = false; } getViewport() { return { x: 0, y: 0, width: innerWidth, height: innerHeight }; } };
  WebGL2RenderingContext.prototype.makeXRCompatible = async () => {};
  class Session extends EventTarget {
    constructor() {
      super(); PHONE.sessions++; this.domOverlayState = { type: 'screen' }; this.renderState = {}; this.inputSources = []; this.enabledFeatures = []; this.environmentBlendMode = 'alpha-blend'; this.ended = false;
      const session = this, src = new Map();
      this.frame = { session, getViewerPose: () => ({ transform: xf(PHONE.q, PHONE.p), views: [{ eye: 'none', projectionMatrix: proj(), transform: xf(PHONE.q, PHONE.p) }] }),
        getPose: (space, base) => ({ transform: base.type === 'viewer' ? xf(space.ray, [0, 0, 0]) : xf(mul(PHONE.q, space.ray), PHONE.p) }) };
      const fire = (type, s) => { const ev = new Event(type); ev.frame = session.frame; ev.inputSource = s; session.dispatchEvent(ev); };
      window.LOSE_FINGER = () => fire('selectstart', { targetRaySpace: { ray: [0, 0, 0, 1] } });      // a finger that never ends
      const blocked = (e) => { const b = new Event('beforexrselect', { bubbles: true, cancelable: true }); e.target.dispatchEvent(b); return b.defaultPrevented; };
      this.on = { down: (e) => { if (blocked(e)) return; const s = { targetRaySpace: { ray: ray(e) } }; src.set(e.pointerId, s); fire('selectstart', s); },
        move: (e) => { const s = src.get(e.pointerId); if (s) s.targetRaySpace.ray = ray(e); },
        up: (e) => { const s = src.get(e.pointerId); if (!s) return; src.delete(e.pointerId); s.targetRaySpace.ray = ray(e); fire('select', s); fire('selectend', s); } };
      for (const [k, f] of Object.entries(this.on)) window.addEventListener('pointer' + k, f, true);      // true = before the page's own listeners
    }
    updateRenderState(s) { Object.assign(this.renderState, s); }
    async requestReferenceSpace(type) { return Object.assign(new EventTarget(), { type }); }
    requestAnimationFrame(cb) { return window.requestAnimationFrame((t) => !this.ended && cb(t, this.frame)); }
    cancelAnimationFrame(id) { window.cancelAnimationFrame(id); }
    async end() { if (this.ended) return; this.ended = true; for (const [k, f] of Object.entries(this.on)) window.removeEventListener('pointer' + k, f, true); this.dispatchEvent(new Event('end')); }
  }
  Object.defineProperty(Navigator.prototype, 'xr', { configurable: true, get: () => ({ isSessionSupported: async () => true, requestSession: async () => new Session(), addEventListener() {}, removeEventListener() {} }) });
};
