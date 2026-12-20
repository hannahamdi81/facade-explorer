"""Makes the app's GAMELAN / BONANG sound set (F2 follow-up), all in code: no recordings, no copyright.
Run: python3 tools/make-sounds.py   (needs numpy + ffmpeg). Swap any file later (js/config.js → SOUNDS).

Every metal sound uses ONE pelog-like 5-note scale (cents 0, 120, 270, 670, 785), so they sound like one set.
Instruments are imitated with "inharmonic" overtones (metal pots and bars ring at odd ratios, not 1:2:3),
a soft mallet strike (a short burst of filtered noise) and a ringing decay that is faded out early (short sounds).
The intro sound (intro.mp3) is NOT made here and stays as it is."""
import numpy as np, subprocess, wave, os, tempfile

SR = 48000
here = os.path.dirname(os.path.abspath(__file__)); out = os.path.join(here, "..", "assets", "sounds")
CENTS = [0, 120, 270, 670, 785]                       # pelog-like steps (same list as SOUNDS.scale in config.js)
SCALE = [2 ** (c / 1200) for c in CENTS]
ROOT = 554.0                                          # bonang root (≈ C#5)
rng = np.random.default_rng(7)

def note(i, root=ROOT):
    """frequency of scale step i (i ≥ 5 goes up an octave)"""
    return root * SCALE[i % 5] * 2 ** (i // 5)

def silence(sec): return np.zeros(int(SR * sec))

def place(buf, x, at):
    """add sound x into buf starting at `at` seconds (grows buf if needed)"""
    a = int(SR * at)
    if a + len(x) > len(buf): buf = np.concatenate([buf, np.zeros(a + len(x) - len(buf))])
    buf[a:a + len(x)] += x
    return buf

def lowpass(x, fc):
    """simple one-pole low-pass (soft, enough for mallet noise)"""
    a = np.exp(-2 * np.pi * fc / SR); y = np.zeros_like(x); s = 0.0
    for i, v in enumerate(x): s = (1 - a) * v + a * s; y[i] = s
    return y

def mallet(dur=0.012, fc=2500, amp=0.25):
    """the soft knock of a padded mallet: a few ms of filtered noise"""
    n = int(SR * dur); t = np.arange(n) / SR
    return lowpass(rng.normal(size=n), fc) * np.exp(-t * 400) * amp

def metal(f0, ratios, amps, decays, sec, shimmer=1.2, attack=0.003):
    """a ringing metal tone: inharmonic partials, each with its own decay; a slightly detuned twin gives a slow shimmer"""
    t = np.arange(int(SR * sec)) / SR
    x = np.zeros_like(t)
    for r, a, d in zip(ratios, amps, decays):
        f = f0 * r
        x += a * (np.sin(2 * np.pi * f * t) + 0.5 * np.sin(2 * np.pi * (f + shimmer) * t)) * np.exp(-t * d)
    x *= np.minimum(1, t / attack)                    # no click at the very start
    return x

def fade_end(x, sec=0.08):
    """fade the last part out (sounds are cut short, so the end must be smooth)"""
    n = min(len(x), int(SR * sec)); x = x.copy(); x[-n:] *= np.linspace(1, 0, n) ** 2
    return x

# --- instruments ---
def bonang(f, sec=0.5, soft=False):
    """bonang = small horizontal kettle gong: warm, round, rings"""
    x = metal(f, [1, 1.52, 2.01, 2.76, 3.93], [1, .18, .32, .16, .07], [7, 11, 13, 20, 30], sec)
    x += np.pad(mallet(amp=.12 if soft else .22), (0, len(x) - int(SR * 0.012)))
    return fade_end(x * (0.7 if soft else 1))

def saron(f, sec=0.35):
    """saron = metal bar: brighter, shorter"""
    x = metal(f, [1, 2.76, 5.40], [1, .38, .12], [9, 18, 32], sec, shimmer=2.0, attack=0.002)
    x += np.pad(mallet(fc=4000, amp=.3), (0, len(x) - int(SR * 0.012)))
    return fade_end(x)

def kenong(f, sec=0.5, damp=5):
    """kenong = large kettle gong: low, round 'nong'"""
    x = metal(f, [1, 2.0, 2.92, 4.2], [1, .25, .12, .05], [damp, damp * 1.8, damp * 2.5, damp * 4], sec, shimmer=0.8, attack=0.005)
    x += np.pad(mallet(fc=1200, amp=.15), (0, len(x) - int(SR * 0.012)))
    return fade_end(x, 0.12)

def gong(sec=0.6, f0=98.0):
    """gong: low, with the slow 'ombak' wave (beating) and a soft thud.
    Phone speakers hardly play below ~250 Hz, so most of the energy is in the upper partials (they carry the 'gong' feel)."""
    t = np.arange(int(SR * sec)) / SR
    x = 0.6 * (np.sin(2 * np.pi * f0 * t) + 0.6 * np.sin(2 * np.pi * (f0 + 2.6) * t)) * np.exp(-t * 2.2)
    for r, a, d in [(2.01, .9, 3.0), (2.97, .7, 4.0), (4.12, .45, 6.0), (5.3, .2, 9.0)]:
        x += a * (np.sin(2 * np.pi * f0 * r * t) + 0.5 * np.sin(2 * np.pi * (f0 * r + 2.6) * t)) * np.exp(-t * d)
    x *= np.minimum(1, t / 0.012)
    thud = lowpass(rng.normal(size=int(SR * 0.05)), 500) * np.exp(-np.arange(int(SR * 0.05)) / SR * 80) * 1.2
    x[:len(thud)] += thud
    return fade_end(x, 0.2)

def kentongan(sec=0.15):
    """kentongan = hollow wooden slit drum: a dry 'tok'"""
    t = np.arange(int(SR * sec)) / SR
    x = np.sin(2 * np.pi * 880 * t) * np.exp(-t * 55) + 0.5 * np.sin(2 * np.pi * 1520 * t) * np.exp(-t * 90)
    x += lowpass(rng.normal(size=len(t)), 3000) * np.exp(-t * 260) * 0.6
    x *= np.minimum(1, t / 0.0015)
    return fade_end(x, 0.04)

def whoosh(sec=0.45):
    """rising whoosh: noise through a band that slides up"""
    n = int(SR * sec); t = np.arange(n) / SR
    noise = rng.normal(size=n); y = np.zeros(n); lo = 0.0; lo2 = 0.0
    for i in range(n):                                # band-pass = low-pass minus a lower low-pass, both sliding up
        fc = 300 * (12 ** (t[i] / sec))
        a = np.exp(-2 * np.pi * fc / SR); b = np.exp(-2 * np.pi * fc * 0.4 / SR)
        lo = (1 - a) * noise[i] + a * lo; lo2 = (1 - b) * noise[i] + b * lo2; y[i] = lo - lo2
    env = np.sin(np.pi * np.minimum(1, t / sec)) ** 1.5
    return y * env * 2.2

# --- loudness: every sound gets the same "loudest 50 ms" level, then a soft peak limit ---
def level(x, target_db=-15.0):
    w = int(SR * 0.05)
    rms = max(np.sqrt(np.mean(x[i:i + w] ** 2)) for i in range(0, max(1, len(x) - w), w // 2))
    x = x * (10 ** (target_db / 20) / max(rms, 1e-9))
    return np.tanh(x * 1.1) / np.tanh(1.1) * 0.95 if np.abs(x).max() > 0.95 else x

def write(name, x, db=-15.0):
    x = np.clip(level(x, db), -1, 1)
    tmp = tempfile.mktemp(suffix=".wav")
    with wave.open(tmp, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes())
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmp, "-ar", "48000", "-b:a", "64k", os.path.join(out, name)], check=True)
    os.remove(tmp)
    print(f"{name:14s} {len(x) / SR:.2f} s")

# DOT: one soft bonang note
write("dot.mp3", bonang(note(2), 0.5, soft=True))

# LIFT: rising whoosh + quick saron run (4 notes up)
lift = whoosh(0.42)
for k, i in enumerate([0, 1, 2, 3]): lift = place(lift, saron(note(i + 5, ROOT / 2), 0.22) * 0.55, 0.2 + k * 0.075)
write("lift.mp3", fade_end(lift[:int(SR * 0.6)], 0.1))

# POP (Animate): bright bonang double hit
pop = bonang(note(3), 0.4)
pop = place(pop, bonang(note(5), 0.32) * 0.8, 0.07)
write("pop.mp3", fade_end(pop[:int(SR * 0.4)], 0.1))

# LAND (each piece landing during Assemble): ONE soft note; the app plays it at the 5 scale pitches (playbackRate)
write("land.mp3", bonang(note(0), 0.3, soft=True), db=-18.0)

# CLICK (Assemble done): low kenong "tok" (damped)
write("click.mp3", kenong(note(0, ROOT / 2), 0.4, damp=9), db=-13.0)

# SHUTTER (photo): wooden kentongan click
write("shutter.mp3", kentongan(0.15), db=-14.0)

# RECORD start / stop: two bonang notes, rising / falling
rs = place(bonang(note(1), 0.3), bonang(note(3), 0.32), 0.16)
write("rec-start.mp3", fade_end(rs[:int(SR * 0.5)], 0.1))
rp = place(bonang(note(3), 0.3), bonang(note(1), 0.32), 0.16)
write("rec-stop.mp3", fade_end(rp[:int(SR * 0.5)], 0.1))

# DONE (5 / 5 explored): short flourish up the scale, ending on a gong (< 2 s)
done = silence(0.05)
for k, i in enumerate([0, 1, 2, 3, 4, 5]): done = place(done, bonang(note(i), 0.35) * (0.6 + 0.07 * k), k * 0.085)
done = place(done, bonang(note(7), 0.9) * 0.8, 0.56)
done = place(done, gong(1.15) * 1.3, 0.62)
write("done.mp3", fade_end(done[:int(SR * 1.8)], 0.35), db=-14.0)
# INTRO BURST (E2): the layers open: a long rising whoosh + a saron run up two octaves
burst = whoosh(0.9)
for k, i in enumerate(range(8)): burst = place(burst, saron(note(i, ROOT / 2), 0.26) * (0.45 + 0.05 * k), 0.12 + k * 0.09)
write("burst.mp3", fade_end(burst[:int(SR * 1.3)], 0.2), db=-15.0)

# SPARKLE (E2): the motifs burst out: a quick shimmer of high bonang notes
sp = silence(0.02)
for k, i in enumerate([7, 9, 8, 10, 9, 11]): sp = place(sp, bonang(note(i), 0.3, soft=True) * (0.7 - 0.06 * k), k * 0.055)
write("sparkle.mp3", fade_end(sp[:int(SR * 0.75)], 0.2), db=-17.0)

# TITLE (E2): the 3D title lands: a bonang chord + a soft gong
tt = place(bonang(note(5), 0.6) * 0.7, bonang(note(7), 0.6) * 0.6, 0.0)
tt = place(tt, gong(1.0) * 1.2, 0.03)
write("title.mp3", fade_end(tt[:int(SR * 1.2)], 0.3), db=-15.0)
print("ok")
