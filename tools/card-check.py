# =========================================================
# CARD CHECK: picture checks for the scan report (no browser needed).
#   - QR: reads the QR code on the card (text + where it is)
#   - flat areas: share of the card with almost no detail (the scanner finds no points there)
#   - repeats: share of detail points that look almost the same as another point elsewhere
#     (repeating arches / patterns can confuse the scanner about WHERE it is looking)
#   - optional --noqr OUT.png: writes a copy with the QR area blanked (for the with / without QR test)
# Usage: python3 tools/card-check.py <card.png> [--noqr out.png]   → JSON on stdout
# Needs: numpy, pillow, opencv-python-headless
# =========================================================
import sys, json, argparse
import numpy as np
from PIL import Image, ImageDraw
import cv2

ap = argparse.ArgumentParser(); ap.add_argument("card"); ap.add_argument("--noqr", default="")
a = ap.parse_args()
im = cv2.imread(a.card); H, W = im.shape[:2]
out = {"size": [W, H]}

# QR
txt, pts, _ = cv2.QRCodeDetector().detectAndDecode(im)
if not txt:
    try: txt, pts, _ = cv2.QRCodeDetectorAruco().detectAndDecode(im)
    except Exception: pass
if txt and pts is not None:
    p = pts.reshape(-1, 2); x0, y0 = p.min(0); x1, y1 = p.max(0)
    out["qr"] = {"text": txt, "box": [int(x0), int(y0), int(x1), int(y1)], "sizeMm": round(float(x1 - x0) / W * 102, 1)}
else:
    out["qr"] = None

# flat areas: 24 px blocks with very little contrast
g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY).astype(float)
B = 24; flat = 0; total = 0; rows = []
for y in range(0, H - B + 1, B):
    row = []
    for x in range(0, W - B + 1, B):
        s = g[y:y + B, x:x + B].std(); total += 1
        f = s < 6; flat += f; row.append(f)
    rows.append(row)
out["flatPct"] = round(100 * flat / total, 1)
r = np.array(rows); t = len(r) // 3
out["flatByThird"] = [round(float(100 * r[i * t:(i + 1) * t].mean()), 1) for i in range(3)]

# repeats: ORB points matched against the card's own points (not themselves, not their neighbours)
orb = cv2.ORB_create(nfeatures=1500)
kp, des = orb.detectAndCompute(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), None)
bf = cv2.BFMatcher(cv2.NORM_HAMMING)
rep = 0; repY = [0, 0, 0]; allY = [0, 0, 0]
for i, ms in enumerate(bf.knnMatch(des, des, k=6)):
    pi = np.array(kp[i].pt); third = min(2, int(pi[1] / H * 3)); allY[third] += 1
    for m in ms:
        if m.trainIdx == i: continue
        if np.linalg.norm(np.array(kp[m.trainIdx].pt) - pi) < 30: continue
        if m.distance < 40: rep += 1; repY[third] += 1
        break
out["points"] = len(kp)
out["repeatPct"] = round(100 * rep / max(1, len(kp)), 1)
out["repeatByThird"] = [round(100 * repY[i] / max(1, allY[i]), 1) for i in range(3)]

if a.noqr and out["qr"]:
    pil = Image.open(a.card).convert("RGB"); x0, y0, x1, y1 = out["qr"]["box"]
    m = 30                                                    # also the QR's frame + caption
    bg = pil.getpixel((max(0, x0 - m - 20), max(0, y0 - m - 20)))
    ImageDraw.Draw(pil).rectangle([x0 - m, y0 - m - 70, x1 + m, y1 + m], fill=bg)
    pil.save(a.noqr); out["noqr"] = a.noqr
print(json.dumps(out, default=float))
