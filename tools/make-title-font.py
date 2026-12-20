# =========================================================
# TITLE FONT (E2): turns the letters of the intro's 3D title into a small three.js font file
# (the "typeface" JSON that three's FontLoader reads), from Playfair Display Black
# (the card's serif; SIL Open Font License, see assets/fonts/LICENSE-playfair-display.txt).
# Only the letters the title needs are kept, so the file stays tiny.
# Usage: python3 tools/make-title-font.py [--text "MUZIUM TEKSTIL NEGARA"]
# Needs: fonttools + brotli (pip)
# =========================================================
import json, argparse, os
from fontTools.ttLib import TTFont
from fontTools.pens.basePen import BasePen

ap = argparse.ArgumentParser()
ap.add_argument("--font", default=os.path.join(os.path.dirname(__file__), "..", "assets", "fonts", "playfair-display-latin-900-normal.woff2"))
ap.add_argument("--text", default="MUZIUM TEKSTIL NEGARA")
ap.add_argument("--out", default=os.path.join(os.path.dirname(__file__), "..", "assets", "intro", "title-font.json"))
a = ap.parse_args()

font = TTFont(a.font)
gs = font.getGlyphSet()
cmap = font.getBestCmap()
upm = font["head"].unitsPerEm
f = lambda v: str(round(v))

class TypefacePen(BasePen):
    """writes the outline in typeface.js order: m x y · l x y · q x y cpx cpy · b x y c1x c1y c2x c2y"""
    def __init__(self, gs):
        super().__init__(gs); self.o = []
    def _moveTo(self, p): self.o += ["m", f(p[0]), f(p[1])]
    def _lineTo(self, p): self.o += ["l", f(p[0]), f(p[1])]
    def _qCurveToOne(self, c, p): self.o += ["q", f(p[0]), f(p[1]), f(c[0]), f(c[1])]
    def _curveToOne(self, c1, c2, p): self.o += ["b", f(p[0]), f(p[1]), f(c1[0]), f(c1[1]), f(c2[0]), f(c2[1])]
    def _closePath(self): pass

glyphs = {}
for ch in sorted(set(a.text)):
    name = cmap[ord(ch)]
    g = gs[name]
    pen = TypefacePen(gs); g.draw(pen)
    glyphs[ch] = {"ha": round(g.width), "x_min": 0, "x_max": round(g.width), "o": " ".join(pen.o)}

hhea = font["hhea"]
out = {"glyphs": glyphs, "familyName": "Playfair Display", "ascender": hhea.ascent, "descender": hhea.descent,
       "underlinePosition": -100, "underlineThickness": 50,
       "boundingBox": {"yMin": font["head"].yMin, "xMin": font["head"].xMin, "yMax": font["head"].yMax, "xMax": font["head"].xMax},
       "resolution": upm, "original_font_information": {"format": 0, "fontFamily": "Playfair Display", "license": "SIL Open Font License 1.1"},
       "cssFontWeight": "900", "cssFontStyle": "normal"}
os.makedirs(os.path.dirname(a.out), exist_ok=True)
json.dump(out, open(a.out, "w"), separators=(",", ":"))
print(a.out, len(glyphs), "letters,", os.path.getsize(a.out), "bytes")
