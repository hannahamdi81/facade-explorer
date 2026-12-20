# Makes a fake camera video of the card lying on a table (for automated tests).
# Usage: python3 tools/make-fake-camera.py <card.png> <outdir> [options]  →  <outdir>/<name>.y4m
# Options (for the scan report):
#   --name card     output file name (without .y4m)
#   --width 300     card width on screen in px (the video is 480 × 640): smaller = card further away
#   --tilt 0        the card tipped away from the camera by this many degrees (perspective)
#   --dim 1.0       brightness (0.45 = dim room) + a little extra camera noise when dim
#   --cover 0       fraction of the card hidden by a "hand" over the bottom-right corner (0.25 = a quarter)
#   --blur 0        camera blur radius in px
#   --frames 90
import sys, os, math, argparse, shutil, subprocess, numpy as np
from PIL import Image, ImageFilter, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument("card"); ap.add_argument("outdir")
ap.add_argument("--name", default="card"); ap.add_argument("--width", type=int, default=300)
ap.add_argument("--tilt", type=float, default=0); ap.add_argument("--dim", type=float, default=1.0)
ap.add_argument("--cover", type=float, default=0); ap.add_argument("--blur", type=float, default=0)
ap.add_argument("--frames", type=int, default=90)
a = ap.parse_args()

card = Image.open(a.card).convert("RGB")
fdir = os.path.join(a.outdir, "frames-" + a.name)
shutil.rmtree(fdir, ignore_errors=True); os.makedirs(fdir)
rng = np.random.default_rng(1)
BG = (150, 120, 90)
bg = Image.fromarray((rng.normal(0, 14, (640, 480, 3)) + BG).clip(0, 255).astype("uint8")).filter(ImageFilter.GaussianBlur(1.2))
W = a.width; c = card.resize((W, int(W * card.height / card.width)), Image.LANCZOS)

def persp_coeffs(src, dst):
    # coefficients for Image.transform(PERSPECTIVE): maps output (dst) points to input (src) points
    m = []
    for (x, y), (u, v) in zip(dst, src):
        m.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); m.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    return np.linalg.solve(np.array(m, float), np.array(src, float).reshape(8)).tolist()

if a.tilt:
    # tipped away: the top edge is further away → narrower and shorter
    t = math.radians(a.tilt); w, h = c.size
    k = 0.42 * math.sin(t)                       # how much narrower the far edge gets
    nh = int(h * math.cos(t) * 0.92 + h * 0.08)
    dst = [(w * k / 2, 0), (w * (1 - k / 2), 0), (w, nh), (0, nh)]
    src = [(0, 0), (w, 0), (w, h), (0, h)]
    c = c.transform((w, nh), Image.PERSPECTIVE, persp_coeffs(src, dst), Image.BICUBIC, fillcolor=BG)
    mask = Image.new("L", c.size, 0); ImageDraw.Draw(mask).polygon(dst, fill=255)
else:
    mask = Image.new("L", c.size, 255)

for i in range(a.frames):
    f = bg.copy()
    ang = math.sin(i / 90 * 2 * math.pi) * 4
    cc = c.rotate(ang, expand=True, fillcolor=BG); mm = mask.rotate(ang, expand=True, fillcolor=0)
    x = 240 - cc.width // 2 + int(8 * math.sin(i / 15)); y = 320 - cc.height // 2 + int(6 * math.cos(i / 20))
    f.paste(cc, (x, y), mm)
    if a.cover:
        # a skin-coloured "hand" over the bottom-right corner of the card
        d = ImageDraw.Draw(f); cw, ch = cc.size; s = math.sqrt(a.cover)
        d.rounded_rectangle([x + cw * (1 - s), y + ch * (1 - s), x + cw + 40, y + ch + 60], radius=40, fill=(196, 150, 120))
    if a.blur: f = f.filter(ImageFilter.GaussianBlur(a.blur))
    if a.dim != 1.0:
        arr = np.asarray(f).astype(float) * a.dim + rng.normal(0, 6 * (1 - a.dim) + 1, (640, 480, 3))
        f = Image.fromarray(arr.clip(0, 255).astype("uint8"))
    f.save(f"{fdir}/f{i:03d}.png")
subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-framerate", "30", "-i", f"{fdir}/f%03d.png", "-pix_fmt", "yuv420p",
                f"{a.outdir}/{a.name}.y4m"], check=True)
shutil.rmtree(fdir, ignore_errors=True)
print(f"{a.outdir}/{a.name}.y4m")
