# Makes a fake camera video of the card lying on a table (for automated tests).
# Usage: python3 tools/make-fake-camera.py <card.png> <outdir> [options]  →  <outdir>/<name>.y4m
# Options (for the scan report):
#   --name card     output file name (without .y4m)
#   --width 300     card width on screen in px (the video is 480 × 640): smaller = card further away
#   --tilt 0        the card tipped away from the camera by this many degrees (perspective)
#   --dim 1.0       brightness (0.45 = dim room) + a little extra camera noise when dim
#   --cover 0       fraction of the card hidden by a "hand" over the bottom-right corner (0.25 = a quarter)
#   --blur 0        camera blur radius in px
#   --stand         the card stands upright on a small stand on a table (exhibition), with true perspective; use with
#                   --lean 12 (leaning back, degrees) --side 25 (seen from the side) --above 15 (phone a little higher)
#   --empty         no card at all (for the "not found" tip)
#   --frames 90
import sys, os, math, argparse, shutil, subprocess, numpy as np
from PIL import Image, ImageFilter, ImageDraw

ap = argparse.ArgumentParser()
ap.add_argument("card"); ap.add_argument("outdir")
ap.add_argument("--name", default="card"); ap.add_argument("--width", type=int, default=300)
ap.add_argument("--tilt", type=float, default=0); ap.add_argument("--dim", type=float, default=1.0)
ap.add_argument("--cover", type=float, default=0); ap.add_argument("--blur", type=float, default=0)
ap.add_argument("--stand", action="store_true"); ap.add_argument("--lean", type=float, default=0)
ap.add_argument("--side", type=float, default=0); ap.add_argument("--above", type=float, default=0)
ap.add_argument("--empty", action="store_true"); ap.add_argument("--frames", type=int, default=90)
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

if a.stand:
    # a real 3D view: the card (width 1) turned by lean / side / above, the phone 3.2 card widths away
    h = c.height / c.width; D = 3.2; w0 = c.width
    lean, side, above = (math.radians(v) for v in (a.lean, a.side, a.above))
    def view(x, y, z=0.0):                       # card point (x right, y up from its foot, z out of the card) → screen px
        y, z = y * math.cos(lean) + z * math.sin(lean), -y * math.sin(lean) + z * math.cos(lean)
        y -= h / 2
        x, z = x * math.cos(side) + z * math.sin(side), -x * math.sin(side) + z * math.cos(side)
        y, z = y * math.cos(above) - z * math.sin(above), y * math.sin(above) + z * math.cos(above)
        k = D / (D - z) * w0; return (x * k, -y * k)
    foot = [view(-.36, .02, .12), view(.36, .02, .12), view(.42, -.06, .3), view(-.42, -.06, .3)]
    dst = [view(-.5, h), view(.5, h), view(.5, 0), view(-.5, 0)]
    pts = dst + foot; ox, oy = min(p[0] for p in pts), min(p[1] for p in pts)
    size = (int(max(p[0] for p in pts) - ox) + 2, int(max(p[1] for p in pts) - oy) + 2)
    mv = lambda ps: [(x - ox, y - oy) for x, y in ps]
    mask = Image.new("L", size, 0); ImageDraw.Draw(mask).polygon(mv(dst), fill=255)
    c = c.transform(size, Image.PERSPECTIVE, persp_coeffs([(0, 0), (c.width, 0), (c.width, c.height), (0, c.height)], mv(dst)), Image.BICUBIC, fillcolor=BG)
    c.paste(Image.new("RGB", size, (60, 45, 40)), (0, 0), Image.eval(mask, lambda v: 255 - v)); d = ImageDraw.Draw(c); d.polygon(mv(foot), fill=(60, 45, 40))
    ImageDraw.Draw(mask).polygon(mv(foot), fill=255)
    table = ImageDraw.Draw(bg); table.rectangle([0, 440, 480, 640], fill=(188, 160, 124)); bg = bg.filter(ImageFilter.GaussianBlur(1))
elif a.tilt:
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
    ang = math.sin(i / 90 * 2 * math.pi) * (1.5 if a.stand else 4)
    cc = c.rotate(ang, expand=True, fillcolor=BG); mm = mask.rotate(ang, expand=True, fillcolor=0)
    x = 240 - cc.width // 2 + int(8 * math.sin(i / 15)); y = 320 - cc.height // 2 + int(6 * math.cos(i / 20))
    if not a.empty: f.paste(cc, (x, y), mm)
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
