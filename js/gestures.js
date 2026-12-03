/* =========================================================
   GESTURES on a full-screen transparent layer (element view only):
   - 1 finger drag  → onRotate(dx, dy)          (pixels)
   - pinch          → onPinch(ratio)            (>1 = bigger)
   - 2 finger drag  → onPan(dx, dy)             (pixels)
   - 2 finger twist → onTwist(radians)
   - short tap      → onTap(x, y)               (screen pixels)
   ========================================================= */
export function attachGestures(layer, cb) {
  const pts = new Map();          // pointerId → {x, y}
  let tapStart = null, prev2 = null;

  const two = () => {
    const [a, b] = [...pts.values()];
    return { cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, dist: Math.hypot(b.x - a.x, b.y - a.y), ang: Math.atan2(b.y - a.y, b.x - a.x) };
  };

  const down = (e) => {
    layer.setPointerCapture && layer.setPointerCapture(e.pointerId);
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.size === 1) tapStart = { x: e.clientX, y: e.clientY, t: performance.now() };
    else { tapStart = null; prev2 = two(); }
    e.preventDefault();
  };

  const move = (e) => {
    const p = pts.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (pts.size === 1) {
      if (tapStart && Math.hypot(e.clientX - tapStart.x, e.clientY - tapStart.y) > 10) tapStart = null;
      if (!tapStart) cb.onRotate && cb.onRotate(dx, dy);
    } else if (pts.size === 2) {
      const now = two();
      if (prev2) {
        if (prev2.dist > 10) cb.onPinch && cb.onPinch(now.dist / prev2.dist);
        cb.onPan && cb.onPan(now.cx - prev2.cx, now.cy - prev2.cy);
        let da = now.ang - prev2.ang;
        if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
        cb.onTwist && cb.onTwist(da);
      }
      prev2 = now;
    }
    e.preventDefault();
  };

  const up = (e) => {
    if (!pts.has(e.pointerId)) return;
    pts.delete(e.pointerId);
    if (tapStart && pts.size === 0 && performance.now() - tapStart.t < 400) cb.onTap && cb.onTap(e.clientX, e.clientY);
    if (pts.size < 2) prev2 = null;
    if (pts.size === 1) tapStart = null;   // lifting one finger of two is not a tap
  };

  layer.addEventListener("pointerdown", down);
  layer.addEventListener("pointermove", move);
  layer.addEventListener("pointerup", up);
  layer.addEventListener("pointercancel", up);
  return () => {
    layer.removeEventListener("pointerdown", down);
    layer.removeEventListener("pointermove", move);
    layer.removeEventListener("pointerup", up);
    layer.removeEventListener("pointercancel", up);
  };
}
