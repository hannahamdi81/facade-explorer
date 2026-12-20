/* =========================================================
   UI PAINT: the A+ "Sunburst" decorations for things drawn on a canvas
   (dots, dot names, the arch frame, arch name tags). Same look as css/style.css:
   hard navy offset shadows (no blur), half-suns, diagonal stripes, 4-point sparkles,
   coloured titles with a navy print edge.
   ========================================================= */
/* E2: the CARD palette (same as css/style.css). The old A+ names point at the card colours. */
const RED = "#B23B2C", NAVY = "#1E2A4A", CREAM = "#FBF6EC", BLUSH = "#EDBBA9", MIST = "#CBD3E4", NAVY2 = "#34497A";
export const C = { red: RED, navy: NAVY, cream: CREAM, blush: BLUSH, mist: MIST, navy2: NAVY2,
  orange: RED, yellow: BLUSH, teal: NAVY2, lavender: MIST };
/* the readable ink on a colour: cream on dark colours, navy on light ones */
export function inkOn(hex) {
  const n = parseInt(String(hex).slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.42 ? CREAM : NAVY;
}

/* 4-point sparkle star centred at x, y */
export function sparkle(g, x, y, r, fill) {
  const k = r * 0.14;
  g.beginPath();
  g.moveTo(x, y - r);
  g.quadraticCurveTo(x + k, y - k, x + r, y);
  g.quadraticCurveTo(x + k, y + k, x, y + r);
  g.quadraticCurveTo(x - k, y + k, x - r, y);
  g.quadraticCurveTo(x - k, y - k, x, y - r);
  g.closePath(); g.fillStyle = fill; g.fill();
}

/* rounded box with a hard navy offset shadow, filled and outlined */
export function shadowBox(g, x, y, w, h, r, { fill = C.cream, line = 5, off = 7 } = {}) {
  g.fillStyle = C.navy; g.beginPath(); g.roundRect(x + off, y + off, w, h, r); g.fill();
  g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill();
  return () => { g.lineWidth = line; g.strokeStyle = C.navy; g.beginPath(); g.roundRect(x, y, w, h, r); g.stroke(); };
}

/* sun: a filled disc, a gap and a thin ring (draw inside a clip to make half / quarter suns) */
export function sun(g, cx, cy, r, disc, ring) {
  g.beginPath(); g.arc(cx, cy, r * 0.45, 0, Math.PI * 2); g.fillStyle = disc; g.fill();
  g.beginPath(); g.arc(cx, cy, r * 0.82, 0, Math.PI * 2); g.lineWidth = r * 0.16; g.strokeStyle = ring; g.stroke();
}

/* diagonal stripes filling a rectangle */
export function stripes(g, x, y, w, h, a, b, step) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = b; g.fillRect(x, y, w, h);
  g.strokeStyle = a; g.lineWidth = step / 2;
  for (let s = -h; s < w + h; s += step) { g.beginPath(); g.moveTo(x + s, y + h); g.lineTo(x + s + h, y); g.stroke(); }
  g.restore();
}

/* text in a colour with a hard navy offset copy behind it (the "print edge") */
export function printText(g, text, x, y, color, off) {
  g.fillStyle = C.navy; g.fillText(text, x + off, y + off);
  g.fillStyle = color; g.fillText(text, x, y);
}

/* name tag: cream box + navy shadow, half-sun in the bottom-left corner,
   coloured title with a navy print edge, sparkle at the right end */
export function nameTag(g, W, H, text, color, font) {
  g.font = font;
  const T = text.toUpperCase();
  const pad = 0.16 * H, bh = H - 2 * pad - 7, boxMax = W - 2 * pad - 7, textMax = boxMax - bh * 1.28;
  const w0 = g.measureText(T).width;
  if (w0 > textMax) {                                    // a long name shrinks to fit the tag
    const m = font.match(/(\d+(?:\.\d+)?)px/);
    if (m) g.font = font.replace(m[0], Math.floor(+m[1] * textMax / w0) + "px");
  }
  const tw = Math.min(boxMax, g.measureText(T).width + bh * 2.1);
  const x0 = (W - tw - 7) / 2, y0 = pad;
  const stroke = shadowBox(g, x0, y0, tw, bh, 10, { line: 5, off: 7 });
  g.save(); g.beginPath(); g.roundRect(x0, y0, tw, bh, 10); g.clip();
  sun(g, x0 + bh * 0.08, y0 + bh * 1.02, bh * 0.62, C.yellow, color === C.orange ? C.navy : C.orange);
  g.restore();
  stroke();
  g.textAlign = "left"; g.textBaseline = "middle";
  printText(g, T, x0 + bh * 0.78, y0 + bh / 2 + 3, color, 3);
  const sx = x0 + tw - bh * 0.42;
  sparkle(g, sx - bh * 0.06, y0 + bh * 0.56, bh * 0.26, C.navy);
  sparkle(g, sx + bh * 0.14, y0 + bh * 0.28, bh * 0.13, C.orange);
}
