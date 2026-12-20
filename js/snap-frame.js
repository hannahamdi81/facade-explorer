/* =========================================================
   SNAP FRAME (Phase D2): the A+ Sunburst photo frame.
   Cream border with a navy inner line and a hard navy shadow line, striped bands
   at the top, half-suns in the corners, sparkles, and a caption band at the bottom:
   the element name (in its colour, navy print edge), "Muzium Tekstil Negara", the date.
   The middle is left TRANSPARENT: the camera picture + 3D model show through.
   Drawn the same way on the screen (Snap mode) and into every photo / video frame.
   ========================================================= */
import { C, sun, stripes, sparkle, printText } from "./ui-paint.js";

const FONTS = ['700 60px "Barlow Condensed"', '400 30px "Space Mono"', '700 30px "Space Mono"'];
export const loadFrameFonts = () => Promise.all(FONTS.map((f) => document.fonts.load(f))).catch(() => {});

/* the picture area inside the frame (for tests and for placing the Snap buttons) */
export function frameLayout(W, H) {
  const u = Math.min(W, H) / 100;                      // 1 unit = 1 % of the short side
  const side = 3.6 * u, top = 5.2 * u, cap = Math.max(15 * u, H * 0.105);
  return { u, x: side, y: top, w: W - 2 * side, h: H - top - cap, cap };
}

const fmtDate = (d) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }).toUpperCase();

/* draw the frame on a 2D context of size W × H. title = "The Facade" or the element name; color = element colour */
export function drawFrame(g, W, H, { title, color = C.orange, date = new Date() }) {
  const L = frameLayout(W, H), u = L.u;
  g.save();
  // cream border = everything except the picture hole
  g.fillStyle = C.cream;
  g.beginPath(); g.rect(0, 0, W, H); g.roundRect(L.x, L.y, L.w, L.h, 1.2 * u); g.fill("evenodd");
  // striped band along the top border
  stripes(g, L.x + 10 * u, 1.3 * u, L.w - 20 * u, 2.4 * u, C.orange, C.cream, 2.2 * u);
  g.lineWidth = 0.35 * u; g.strokeStyle = C.navy; g.strokeRect(L.x + 10 * u, 1.3 * u, L.w - 20 * u, 2.4 * u);
  // half-suns in the corners (inside the border only)
  g.save(); g.beginPath(); g.rect(0, 0, W, H); g.roundRect(L.x, L.y, L.w, L.h, 1.2 * u); g.clip("evenodd");
  sun(g, 0, 0, 7 * u, C.yellow, C.orange);
  sun(g, W, 0, 7 * u, C.yellow, C.orange);
  sun(g, 0, H, 9 * u, C.orange, C.yellow);
  sun(g, W, H, 9 * u, C.orange, C.yellow);
  g.restore();
  // the picture edge: a hard navy shadow line on the inner bottom/right, then a navy line all round
  g.lineWidth = 0.9 * u; g.strokeStyle = C.navy;
  g.beginPath(); g.moveTo(L.x + 1.2 * u, L.y + L.h + 0.45 * u); g.lineTo(L.x + L.w + 0.45 * u, L.y + L.h + 0.45 * u); g.lineTo(L.x + L.w + 0.45 * u, L.y + 1.2 * u); g.stroke();
  g.lineWidth = 0.45 * u; g.beginPath(); g.roundRect(L.x, L.y, L.w, L.h, 1.2 * u); g.stroke();
  // outer navy edge
  g.lineWidth = 0.6 * u; g.strokeRect(0.3 * u, 0.3 * u, W - 0.6 * u, H - 0.6 * u);
  // caption band
  const cy = L.y + L.h, ch = H - cy;
  g.textBaseline = "alphabetic"; g.textAlign = "left";
  let fs = Math.min(ch * 0.36, 9.5 * u);
  g.font = `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`;
  const T = String(title).toUpperCase(), maxW = W - L.x * 2 - 12 * u;
  while (g.measureText(T).width > maxW && fs > 4 * u) { fs *= 0.92; g.font = `700 ${fs}px "Barlow Condensed", "Arial Narrow", sans-serif`; }
  const ty = cy + ch * 0.47;
  printText(g, T, L.x + 1.5 * u, ty, color, Math.max(1, 0.45 * u));
  // sparkles after the name
  const tw = g.measureText(T).width;
  sparkle(g, L.x + 1.5 * u + tw + 3.2 * u, ty - fs * 0.38, 2.1 * u, C.navy);
  sparkle(g, L.x + 1.5 * u + tw + 5.6 * u, ty - fs * 0.74, 1.1 * u, C.orange);
  // museum name + date (Space Mono)
  const ms = Math.min(ch * 0.15, 3.3 * u);
  g.font = `400 ${ms}px "Space Mono", ui-monospace, monospace`; g.fillStyle = C.navy;
  const y2 = cy + ch * 0.78;
  g.fillText((typeof T === "function" ? T("museum") : "Muzium Tekstil Negara").toUpperCase(), L.x + 1.5 * u, y2);
  g.textAlign = "right"; g.font = `700 ${ms}px "Space Mono", ui-monospace, monospace`;
  g.fillText(fmtDate(date), W - L.x - 1.5 * u, y2);
  // small teal rule between the name and the museum line
  g.fillStyle = C.teal; g.fillRect(L.x + 1.5 * u, cy + ch * 0.58, 14 * u, 0.6 * u);
  g.restore();
  return L;
}
