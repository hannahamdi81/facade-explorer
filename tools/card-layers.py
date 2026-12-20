# =========================================================
# CARD LAYERS (E2): splits the card's sky + border into pop-up layers for the
# lively intro. Run AFTER tools/card-cutout.py (it reads popup.json and adds to it).
# Writes into <outdir>:
#   cloud-1.png … cloud-N.png  each drawn cloud, cut out (transparent around it)
#   border.png                 the songket band under the facade
#   card-base.png              the card with paper-coloured cut-out shapes where the sun and
#                              the clouds were (like a real pop-up book) and the thin rays /
#                              dashed arc blended away, so no copy stays behind on the card
#   popup.json                 + "sun" (centre, radius), "clouds" (boxes), "border" (box)
#   layers-check.png           what was found, drawn in, to check by eye (--check PATH)
# The sun and its rays are redrawn in code (js/intro.js) from the measured circle, so they
# can turn; only the clouds and the border are picture cut-outs.
# Usage: python3 tools/card-layers.py <card.png> <outdir> [--check PATH]
# Needs: numpy, pillow, opencv-python-headless
# =========================================================
import sys, json, argparse, os
import numpy as np
from PIL import Image, ImageDraw
import cv2

ap = argparse.ArgumentParser()
ap.add_argument("card"); ap.add_argument("outdir")
ap.add_argument("--check", default="")
a = ap.parse_args()

im = Image.open(a.card).convert("RGB")
W, H = im.size
px = np.asarray(im).astype(np.int32)
pop = json.load(open(os.path.join(a.outdir, "popup.json")))
base = pop["px"]["base"]
fx0, fx1, fy0 = pop["px"]["x0"], pop["px"]["x1"], pop["px"]["y0"]

def near(col, tol):
    return np.abs(px - np.array(col)).sum(2) < tol

# ---------- 1. the sun: the big light-red disc above the base line ----------
sunm = near((237, 187, 169), 30).astype(np.uint8)
sunm[base:] = 0
sunm = cv2.morphologyEx(sunm, cv2.MORPH_OPEN, np.ones((9, 9), np.uint8))       # drop the thin pattern lines
n, lab_sun, st_sun, _ = cv2.connectedComponentsWithStats(sunm)
k = 1 + int(np.argmax(st_sun[1:, cv2.CC_STAT_AREA]))
ys, xs = np.nonzero(lab_sun == k)
# circle: the disc is cut off at the bottom by the facade, so fit from its top + sides
top = ys.min(); left = xs.min(); right = xs.max()
r = (right - left) / 2
cx = (left + right) / 2
cy = top + r
sun = {"cx": cx / W, "cy": cy / H, "r": r / W}

# ---------- 2. clouds: navy outline drawings in the sky (some filled light navy) ----------
dark = (px.max(2) < 110).astype(np.uint8)
facade = np.zeros((H, W), np.uint8)
fm = np.asarray(Image.open(os.path.join(a.outdir, "facade-mask.png")).convert("L")) > 127
fm = cv2.resize(fm.astype(np.uint8), (fx1 - fx0, base - fy0 + 1), interpolation=cv2.INTER_NEAREST)
facade[fy0:fy0 + fm.shape[0], fx0:fx0 + fm.shape[1]] = fm
facade_raw = facade.copy()
facade = cv2.dilate(facade, np.ones((9, 9), np.uint8))
# where the title / QR box are: big dark blobs; the sky band is between the title and the base line
sky = np.zeros((H, W), np.uint8)
sky[int(H * 0.26):base] = 1
sky[:, :int(W * 0.04)] = 0; sky[:, int(W * 0.96):] = 0
n, lab, st, _ = cv2.connectedComponentsWithStats(cv2.dilate(dark, np.ones((3, 3), np.uint8)) & sky & (1 - facade))
clouds = []
for i in range(1, n):
    x, y, w, h, area = st[i]
    if not (50 <= w <= 260 and 18 <= h <= 90 and w > 1.6 * h): continue   # cloud-shaped (wide, low): not stars, dashes, rays or the QR
    m = (lab == i).astype(np.uint8)
    # fill the inside of the outline (flood the outside from the box corner, the rest is the cloud)
    box = np.pad(m[y:y + h, x:x + w], 2)
    flood = box.copy() * 255
    ff = np.zeros((box.shape[0] + 2, box.shape[1] + 2), np.uint8)
    cv2.floodFill(flood, ff, (0, 0), 128)
    inside = ((flood != 128)).astype(np.uint8)[2:-2, 2:-2]
    if inside.sum() < 0.25 * w * h * 0.5: continue
    shape = np.zeros((H, W), np.uint8); shape[y:y + h, x:x + w] = inside
    shape = cv2.dilate(shape, np.ones((7, 7), np.uint8))       # a little paper edge
    clouds.append((max(0, x - 4), max(0, y - 4), min(W, x + w + 4), min(H, y + h + 4), shape))
clouds.sort(key=lambda c: (c[1], c[0]))

# ---------- 3. border: the songket band under the facade ----------
red = near((178, 59, 44), 60)
rows = red[:, fx0:fx1].mean(1)
band = [y for y in range(base + 5, min(H, base + 220)) if rows[y] > 0.5]
by0, by1 = band[0] - 2, band[-1] + 3
bx0, bx1 = fx0 - 4, fx1 + 4
border = {"x0": bx0 / W, "x1": bx1 / W, "y0": by0 / H, "y1": by1 / H}

# ---------- 4. card-base: like a real pop-up book, the lifted pieces leave paper-coloured
#                cut-out shapes (same colour as the facade's hole); the thin rays, dashed arc
#                and dots round the sun are blended away into the pattern ----------
k = 1 + int(np.argmax(st_sun[1:, cv2.CC_STAT_AREA]))
holes = (lab_sun == k).astype(np.uint8)
holes = cv2.morphologyEx(holes, cv2.MORPH_CLOSE, np.ones((15, 15), np.uint8))
for (x0, y0, x1, y1, shape) in clouds: holes |= shape
holes &= (1 - facade)
thin = np.zeros((H, W), np.uint8)
cv2.circle(thin, (int(cx), int(cy)), int(r * 1.5), 1, -1)
thin[base - 2:] = 0
lines = (near((178, 59, 44), 90) | (px.max(2) < 140)).astype(np.uint8)          # red rays + dots, navy dashes
thin = cv2.dilate(thin & lines & (1 - facade) & (1 - holes), np.ones((5, 5), np.uint8)) & (1 - facade)
out = cv2.inpaint(px.astype(np.uint8), thin, 6, cv2.INPAINT_TELEA).astype(np.int32)
PAPER = np.array([238, 227, 209]); EDGE = np.array([214, 200, 180])
edge = holes & (1 - cv2.erode(holes, np.ones((5, 5), np.uint8)))
out[holes > 0] = PAPER
out[edge > 0] = EDGE
# the light-red rim the sun leaves round the domes and pinnacles (between the hole and the facade's own cut line)
halo = near((237, 187, 169), 45).astype(np.uint8) & (1 - facade_raw) & cv2.dilate(holes, np.ones((31, 31), np.uint8))
out[halo > 0] = PAPER
Image.fromarray(out.astype(np.uint8)).save(os.path.join(a.outdir, "card-base.png"), optimize=True)
pyy = pxx = 0
# ---------- write the cut-outs ----------
rgba = np.dstack([px.astype(np.uint8), np.zeros((H, W), np.uint8)])
cl = []
for i, (x0, y0, x1, y1, shape) in enumerate(clouds):
    piece = rgba[y0:y1, x0:x1].copy(); piece[..., 3] = shape[y0:y1, x0:x1] * 255
    Image.fromarray(piece).save(os.path.join(a.outdir, f"cloud-{i + 1}.png"), optimize=True)
    cl.append({"file": f"cloud-{i + 1}.png", "x0": x0 / W, "x1": x1 / W, "y0": y0 / H, "y1": y1 / H})
Image.fromarray(px[by0:by1, bx0:bx1].astype(np.uint8)).save(os.path.join(a.outdir, "border.png"), optimize=True)

pop.update({"sun": sun, "clouds": cl, "border": border, "base": "card-base.png"})
json.dump(pop, open(os.path.join(a.outdir, "popup.json"), "w"), indent=1)

# ---------- check image ----------
chk = Image.fromarray(out.astype(np.uint8)).convert("RGB")
d = ImageDraw.Draw(chk)
d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(0, 160, 0), width=5)
for c in cl:
    d.rectangle([c["x0"] * W, c["y0"] * H, c["x1"] * W, c["y1"] * H], outline=(0, 120, 255), width=4)
d.rectangle([bx0, by0, bx1, by1], outline=(255, 0, 255), width=4)
chk.thumbnail((700, 1100))
chk.save(a.check or os.path.join(a.outdir, "layers-check.png"))
print(json.dumps({"sun": sun, "clouds": len(cl), "border": border}))
