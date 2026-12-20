# =========================================================
# CARD CUT-OUT: cuts the drawn facade out of the card picture
# along its skyline (domes, chhatris, pinnacles, spire), for the
# pop-up intro. Writes into <outdir>:
#   facade-cutout.png  the facade piece (transparent around it, a thin paper edge)
#   facade-mask.png    the same shape, white on black (for the hole + the paper back)
#   facade-shadow.png  a soft blurred copy of the shape (the shadow on the card)
#   popup.json         where the piece sits on the card (fractions 0..1, y from the top)
#   cutout-check.png   the card with the cut line drawn in, to check by eye (--check PATH puts it elsewhere)
# How it finds the facade: the facade's navy lines (and its pale blue roof)
# are all joined to the plinth + base line at the bottom of the building; the sky drawings
# (dashed sun arc, rays, clouds, stars) are not. So: keep what is joined to
# the base line, then fill each column from its top down to the base line.
# Usage: python3 tools/card-cutout.py <card.png> <outdir> [--base Y] [--top Y]
# Needs: numpy, pillow, opencv-python-headless
# =========================================================
import sys, json, argparse
import numpy as np
from PIL import Image, ImageFilter
import cv2

ap = argparse.ArgumentParser()
ap.add_argument("card"); ap.add_argument("outdir")
ap.add_argument("--base", type=int, default=0, help="y of the base line under the facade (0 = find it)")
ap.add_argument("--top", type=float, default=0.45, help="search for the facade below this fraction of the card height")
ap.add_argument("--edge", type=int, default=5, help="paper edge around the piece, in px")
ap.add_argument("--check", default="", help="where to write cutout-check.png (default: <outdir>)")
a = ap.parse_args()

im = Image.open(a.card).convert("RGB")
W, H = im.size
px = np.asarray(im).astype(int)
dark = px.max(2) < 110                                            # navy lines
roof = (np.abs(px - np.array([203, 211, 228])).max(2) < 20)       # pale blue roof (no outline on top)
lum = px @ np.array([0.299, 0.587, 0.114])
ink = lum < 170                                                   # lines + brick-red bands (darker than the paper, the pale
                                                                  # sun / pattern lines and the grey dots)

# 1. the base line: the lowest long dark row in the lower part (a full-width line under the building)
base = a.base
if not base:
    rows = [y for y in range(int(H * 0.6), int(H * 0.97)) if dark[y, int(W * 0.06):int(W * 0.94)].mean() > 0.9]
    # the first long line from the top of that range = the facade's base line (the next ones belong to the border)
    groups = []
    for y in rows:
        if groups and y - groups[-1][-1] <= 1: groups[-1].append(y)
        else: groups.append([y])
    if not groups: sys.exit("could not find the base line: pass --base Y")
    base = groups[0][-1]
y0 = int(H * a.top)

# 2. keep what is joined to the base line (but not the card's own frame: long vertical lines)
m = ((ink | roof)[y0:base + 1]).astype(np.uint8)
frame = np.nonzero(dark[int(H * 0.1):base - 2].mean(0) > 0.95)[0]
for x in frame: m[:, max(0, x - 1):x + 2] = 0
n, lab = cv2.connectedComponents(m, connectivity=8)
bottom = lab[-40:]                                                # everything that reaches the lowest 40 px (plinth, base line)
keep = set(np.unique(bottom[bottom > 0]).tolist())
facade = np.isin(lab, list(keep))

# 3. fill each column from its top down to the base line
cols = facade.any(0)
top = np.where(cols, facade.argmax(0), m.shape[0])
sil = np.zeros_like(facade)
for x in np.nonzero(cols)[0]: sil[top[x]:, x] = True
# smooth tiny one-pixel notches but keep thin spires
sil = cv2.morphologyEx(sil.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((3, 3), np.uint8)).astype(bool)

# 4. paper edge: grow the shape a little (not below the base line)
k = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * a.edge + 1, 2 * a.edge + 1))
outer = cv2.dilate(sil.astype(np.uint8), k).astype(bool)
outer[-1:, :] = sil[-1:, :]
ys, xs = np.nonzero(outer)
bx0, bx1, by0, by1 = xs.min(), xs.max() + 1, ys.min(), m.shape[0]

# full-card masks → crop
full = np.zeros((H, W), bool); full[y0:base + 1] = outer
inner = np.zeros((H, W), bool); inner[y0:base + 1] = sil
crop = (slice(y0 + by0, y0 + by1), slice(bx0, bx1))
rgb = np.asarray(im)[crop].copy()
paper = full[crop] & ~inner[crop]
rgb[paper] = (251, 246, 236)                                      # cream paper edge (card colour #FBF6EC)
alpha = (full[crop] * 255).astype(np.uint8)
# soft (anti-aliased) outer edge
alpha = np.asarray(Image.fromarray(alpha).filter(ImageFilter.GaussianBlur(0.8)))
Image.fromarray(np.dstack([rgb, alpha])).save(f"{a.outdir}/facade-cutout.png", optimize=True)
mask = Image.fromarray((full[crop] * 255).astype(np.uint8)).convert("RGB")
mask.save(f"{a.outdir}/facade-mask.png", optimize=True)

# shadow: the shape, blurred, on a canvas with room for the blur
pad = 40
sh = Image.new("L", (mask.width + 2 * pad, mask.height + 2 * pad), 0)
sh.paste(Image.fromarray((full[crop] * 255).astype(np.uint8)), (pad, pad))
sh = sh.filter(ImageFilter.GaussianBlur(14))
Image.merge("RGB", (sh, sh, sh)).save(f"{a.outdir}/facade-shadow.png", optimize=True)

info = {
    "x0": bx0 / W, "x1": bx1 / W, "y0": (y0 + by0) / H, "y1": (y0 + by1) / H,   # the piece's box on the card (y from the top)
    "hinge": (base + 1) / H,                                                       # fold line (bottom of the base line)
    "shadowPad": [pad / mask.width, pad / mask.height],
    "px": {"x0": int(bx0), "x1": int(bx1), "y0": int(y0 + by0), "y1": int(y0 + by1), "base": int(base), "W": W, "H": H},
}
json.dump(info, open(f"{a.outdir}/popup.json", "w"), indent=1)

# check picture: the cut line in orange on the card
chk = np.asarray(im).copy()
edge = cv2.morphologyEx(full.astype(np.uint8), cv2.MORPH_GRADIENT, np.ones((3, 3), np.uint8)).astype(bool)
chk[edge] = (255, 111, 60)
Image.fromarray(chk).save(a.check or f"{a.outdir}/cutout-check.png")
print(json.dumps(info["px"]), f"piece {bx1 - bx0}×{by1 - by0}px, {len(keep)} joined parts")
