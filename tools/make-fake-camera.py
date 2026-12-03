# Makes a fake camera video of the card lying on a table (for automated tests).
# Usage: python3 tools/make-fake-camera.py <card.png> <outdir>  →  <outdir>/card.y4m
import sys, os, math, subprocess, numpy as np
from PIL import Image, ImageFilter
card = Image.open(sys.argv[1]).convert('RGB'); out = sys.argv[2]; os.makedirs(out + '/frames', exist_ok=True)
rng = np.random.default_rng(1)
bg = Image.fromarray((rng.normal(0, 14, (640, 480, 3)) + [150, 120, 90]).clip(0, 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2))
W = 300; c = card.resize((W, int(W * card.height / card.width)))
for i in range(90):
    f = bg.copy(); cc = c.rotate(math.sin(i / 90 * 2 * math.pi) * 4, expand=True, fillcolor=(150, 120, 90))
    f.paste(cc, (240 - cc.width // 2 + int(8 * math.sin(i / 15)), 320 - cc.height // 2 + int(6 * math.cos(i / 20))))
    f.save(f'{out}/frames/f{i:03d}.png')
subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-framerate', '30', '-i', f'{out}/frames/f%03d.png', '-pix_fmt', 'yuv420p', f'{out}/card.y4m'], check=True)
