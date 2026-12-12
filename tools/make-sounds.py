"""Makes the placeholder sounds for ANIMATE (Phase D): a cheerful "pop" and a soft "click".
Run: python3 tools/make-sounds.py   (needs numpy + ffmpeg). Swap the files any time (js/config.js → SOUNDS)."""
import numpy as np, subprocess, wave, os, tempfile
SR = 44100
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, "..", "assets", "sounds")

def write(name, x):
    x = np.clip(x / max(1e-9, np.abs(x).max()) * 0.85, -1, 1)
    tmp = tempfile.mktemp(suffix=".wav")
    with wave.open(tmp, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-b:a", "64k", os.path.join(out, name)], check=True)
    os.remove(tmp)

# POP: a quick upward pitch sweep (like a cork) + a bright little sparkle
t = np.arange(int(SR * 0.32)) / SR
f = 320 + 900 * (1 - np.exp(-t * 30))
pop = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 14) * (1 - np.exp(-t * 900))
for k, (fr, d) in enumerate([(1568, 0.05), (2093, 0.11)]):
    m = t >= d; tt = t[m] - d
    pop[m] += 0.35 * np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 22)
write("pop.mp3", pop)

# CLICK: two short wooden knocks (parts snapping back together)
t = np.arange(int(SR * 0.18)) / SR
click = np.zeros_like(t)
for d, fr in [(0.0, 1800), (0.055, 2400)]:
    m = t >= d; tt = t[m] - d
    click[m] += np.sin(2 * np.pi * fr * tt) * np.exp(-tt * 120) + 0.3 * np.random.default_rng(1).normal(size=tt.size) * np.exp(-tt * 300)
write("click.mp3", click)
print("ok")
