"""Makes the soft background music (G2): a slow gamelan loop, all in code: original, no recordings, no copyright.
Run: python3 tools/make-music.py [folder for a listening copy]   (needs numpy + ffmpeg)

No gap when it repeats: every note that rings past the end is added to the START of the loop (as if it had been
playing before), and the echo is made "in a circle" too. MP3 files get a little silence at both ends, so the file has
0.5 s more music before and after the loop; the app repeats only the middle (js/config.js -> MUSIC.start, MUSIC.length)."""
import numpy as np, subprocess, wave, os, sys, tempfile

SR = 48000
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, "..", "assets", "sounds", "music.mp3")
BEAT, BEATS, PAD = 2.25, 16, 0.5                       # 16 slow beats = 36 s
L = int(SR * BEAT * BEATS)
SCALE = [2 ** (c / 1200) for c in [0, 120, 270, 670, 785]]   # the same pelog-like steps as the app sounds
ROOT = 277.0                                          # one octave below the bonang of the app sounds
rng = np.random.default_rng(11)
def note(i): return ROOT * SCALE[i % 5] * 2 ** (i // 5)

def tone(f, ratios, amps, decays, sec, shimmer, attack):
    """soft ringing metal: odd overtones + a slightly detuned twin (slow shimmer), a soft start and a smooth end"""
    t = np.arange(int(SR * sec)) / SR; x = np.zeros_like(t)
    for r, a, d in zip(ratios, amps, decays):
        x += a * (np.sin(2 * np.pi * f * r * t) + 0.3 * np.sin(2 * np.pi * (f * r + shimmer) * t)) * np.exp(-t * d)
    x *= np.sin(np.pi / 2 * np.minimum(1, t / attack)) ** 2
    n = int(SR * 0.4); x[-n:] *= np.linspace(1, 0, n) ** 2
    return x
def gender(f): return tone(f, [1, 2.01, 2.76], [1, .16, .07], [0.6, 1.6, 4.0], 7.0, 0.7, 0.018)      # soft bars with tubes: the slow tune
def bonang(f): return tone(f, [1, 1.52, 2.01], [1, .10, .16], [1.9, 3.5, 4.0], 2.6, 1.1, 0.010)      # small kettle gongs: answers between the beats
def kenong(f): return tone(f, [1, 2.0, 2.92], [1, .22, .08], [1.1, 2.0, 3.5], 4.5, 0.6, 0.014)
def gong():    return tone(ROOT / 2, [1, 2.0, 2.97, 4.1], [.8, .55, .22, .08], [.45, .6, .9, 1.6], 8.5, 1.1, 0.05)   # its slow wave = "ombak"

mix = np.zeros(L)
def place(x, beat, amp):
    a = int(SR * BEAT * beat); idx = (a + np.arange(len(x))) % L        # past the end → goes on at the start
    np.add.at(mix, idx, x * amp)

# the slow tune: 4 lines of 4 beats (None = let the last note ring)
TUNE = [2, 1, 0, None,   2, 3, 2, None,   4, 3, 2, 1,   2, 1, 0, None]
for b, i in enumerate(TUNE):
    if i is not None: place(gender(note(i)), b + rng.uniform(-.008, .008), .50)
    else: place(gender(note(3 if b % 8 == 3 else 4) / 2), b, .34)      # the end of a line: a soft low note, so it breathes but never stops
# quiet answers one octave higher, between the beats
for b, i, a in [(1.5, 7, .16), (3, 5, .20), (3.5, 6, .15), (5.5, 8, .15), (7, 7, .20), (7.5, 8, .14), (9.5, 8, .14), (10.5, 7, .15), (13.5, 6, .15), (15, 5, .19), (15.5, 7, .13)]:
    place(bonang(note(i)), b, a)
for b, i in [(4, 0), (8, 4), (12, 0)]: place(kenong(note(i)), b, .22)
place(gong(), 0, .46); place(gong(), 8, .20)

# a very soft bed under everything (3 pure low notes that swell slowly; whole waves per loop, so no start or end): never quite silent
tt = np.arange(L) / SR; T = L / SR
for f0, swells, ph, a in [(note(0), 4, 0.0, .075), (note(3), 3, 2.1, .055), (note(5), 5, 4.0, .030)]:
    f0 = round(f0 * T) / T
    mix += a * np.sin(2 * np.pi * f0 * tt) * (0.62 + 0.38 * np.sin(2 * np.pi * swells * tt / T + ph))

# a soft room echo, made in a circle (so it has no start or end either)
t = np.arange(int(SR * 2.6)) / SR; ir = rng.normal(size=len(t)) * np.exp(-t * 2.6) * np.minimum(1, t / .03)
f = np.fft.rfftfreq(L, 1 / SR); IR = np.fft.rfft(ir, L) / (1 + (f / 2200) ** 2)
wet = np.fft.irfft(np.fft.rfft(mix) * IR, L); wet *= np.sqrt(np.mean(mix ** 2) / np.mean(wet ** 2))
mix = mix * .80 + wet * .40
mix = np.fft.irfft(np.fft.rfft(mix) / (1 + (f / 5200) ** 4), L)          # nothing sharp on top
mix *= 0.5 / np.abs(mix).max()
print(f"loop {L / SR:.2f} s · average {20 * np.log10(np.sqrt(np.mean(mix ** 2))):.1f} dB · step at the seam {abs(mix[0] - mix[-1]):.5f}")

def mp3(x, path):
    tmp = tempfile.mktemp(suffix=".wav")
    with wave.open(tmp, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(x, -1, 1) * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ar", "48000", "-b:a", "48k", path], check=True); os.remove(tmp)
    print(os.path.basename(path), f"{len(x) / SR:.1f} s · {os.path.getsize(path) / 1024:.0f} KB")
P = int(SR * PAD)
mp3(np.concatenate([mix[-P:], mix, mix[:P]]), out)
if len(sys.argv) > 1: mp3(np.concatenate([mix, mix]), os.path.join(sys.argv[1], "gamelan-music-2x.mp3"))
