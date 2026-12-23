# =========================================================
# TITLE SHAPES (E3): the 3D title of the pop-up, in the museum's sign font (Berlin Sans FB Demi).
# The font is commercial: NEVER put the font file or the PDF in this project. This script reads a
# Word PDF kept somewhere else and writes only the OUTLINES of the finished title words
# (points, no letters / no spacing table), so the result cannot be used as a font.
# Usage: python3 -I tools/make-title-shapes.py /path/outside/the/project/title.pdf
#   In Word: type the words in the font, one per line, Save as / Print to PDF.
# Writes: assets/intro/title-shapes.json
#   { "space": width of a space, "words": { "MUZIUM": { "w": width, "shapes": [{ "o": [x,y,…], "h": [[x,y,…]] }] } } }
#   Units: 1 = the height of a capital letter; y = 0 is the baseline.
# Needs: pypdf + fonttools (pip)
# =========================================================
import sys, io, os, re, json, argparse
from pypdf import PdfReader
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.basePen import decomposeQuadraticSegment

ROOT = os.path.realpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
ap = argparse.ArgumentParser()
ap.add_argument("pdf")
ap.add_argument("--words", default="MUZIUM TEKSTIL NEGARA")
ap.add_argument("--family", default="Berlin Sans FB Demi", help="the font the PDF must contain")
ap.add_argument("--steps", type=int, default=5, help="straight pieces per curve")
ap.add_argument("--out", default=os.path.join(ROOT, "assets", "intro", "title-shapes.json"))
a = ap.parse_args()
if os.path.realpath(a.pdf).startswith(ROOT + os.sep):
    sys.exit("STOP: the PDF is inside the project. Move it somewhere else first (it holds a commercial font).")

def find_font():
    for page in PdfReader(a.pdf).pages:
        for f in page["/Resources"]["/Font"].values():
            f = f.get_object()
            d = f["/DescendantFonts"][0].get_object() if "/DescendantFonts" in f else f
            fd = d["/FontDescriptor"].get_object()
            if "/FontFile2" not in fd: continue
            tt = TTFont(io.BytesIO(fd["/FontFile2"].get_object().get_data()))
            names = {str(n) for n in tt["name"].names if n.nameID in (1, 4)} if "name" in tt else {str(f.get("/BaseFont"))}
            if not any(a.family.lower().replace(" ", "") in n.lower().replace(" ", "") for n in names): continue
            uni = {}
            for src, dst in re.findall(r"<([0-9A-Fa-f]{4})>\s*<([0-9A-Fa-f]{4})>", re.sub(r"(?s).*?beginbfchar", "", f["/ToUnicode"].get_object().get_data().decode("latin1"), count=1)):
                uni[chr(int(dst, 16))] = int(src, 16)
            return tt, uni
    sys.exit(f"STOP: {a.family} is not in this PDF.")

tt, uni = find_font()
order, gs, hmtx = tt.getGlyphOrder(), tt.getGlyphSet(), tt["hmtx"]
missing = [c for c in set(a.words) if c not in uni]
if missing: sys.exit(f"STOP: letters missing in the PDF: {missing}")

def contours(ch):
    pen = DecomposingRecordingPen(gs); gs[order[uni[ch]]].draw(pen)
    out, cur = [], []
    for op, args in pen.value:
        if op == "moveTo": cur = [args[0]]
        elif op == "lineTo": cur.append(args[0])
        elif op == "qCurveTo":
            for c, p in decomposeQuadraticSegment(args):
                x0, y0 = cur[-1]
                for i in range(1, a.steps + 1):
                    t = i / a.steps; u = 1 - t
                    cur.append((u * u * x0 + 2 * u * t * c[0] + t * t * p[0], u * u * y0 + 2 * u * t * c[1] + t * t * p[1]))
        elif op in ("closePath", "endPath"):
            if len(cur) > 1 and cur[0] == cur[-1]: cur.pop()
            out.append(cur)
    return out

area = lambda c: sum(c[i][0] * c[(i + 1) % len(c)][1] - c[(i + 1) % len(c)][0] * c[i][1] for i in range(len(c))) / 2
def inside(p, c):
    hit = False
    for i in range(len(c)):
        (x1, y1), (x2, y2) = c[i], c[i - 1]
        if (y1 > p[1]) != (y2 > p[1]) and p[0] < (x2 - x1) * (p[1] - y1) / (y2 - y1) + x1: hit = not hit
    return hit

cap = max(y for c in contours("I") for _, y in c)
words, npts = {}, 0
for w in a.words.split():
    x, shapes, lo, hi = 0, [], 1e9, -1e9
    for ch in w:
        cs = sorted(contours(ch), key=lambda c: -abs(area(c)))
        outers = []
        for c in cs:
            moved = [((px + x) / cap, py / cap) for px, py in c]
            lo, hi = min(lo, min(p[0] for p in moved)), max(hi, max(p[0] for p in moved))
            host = next((s for s in outers if inside(moved[0], s["o"])), None)
            if host: host["h"].append(moved)
            else: outers.append({"o": moved, "h": []})
        shapes += outers; x += hmtx[order[uni[ch]]][0]
    flat = lambda c: [round(v, 4) for px, py in c for v in (px - lo, py)]
    words[w] = {"w": round(hi - lo, 4), "shapes": [{"o": flat(s["o"]), "h": [flat(h) for h in s["h"]]} for s in shapes]}
    npts += sum(len(s["o"]) + sum(map(len, s["h"])) for s in shapes)
space = hmtx[order[uni[" "]]][0] / cap if " " in uni else 0.35
json.dump({"space": round(space, 4), "words": words}, open(a.out, "w"), separators=(",", ":"))
print(f"{a.out}: {', '.join(f'{k} ({v['w']:.2f} wide)' for k, v in words.items())}, {npts} points, {os.path.getsize(a.out)} bytes")
