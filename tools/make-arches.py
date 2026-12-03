# Makes the 4 placeholder ARCH TYPES as .glb (brick-and-plaster style, real size in metres,
# origin at the bottom centre). Parts are separate named pieces for Phase D animation:
#   pier_left_*, pier_right_*, impost_left/right, voussoirs_red, voussoirs_white, keystone
# Usage: python3 tools/make-arches.py assets/models
import sys, math
import numpy as np, trimesh
from trimesh.visual.material import PBRMaterial
from trimesh.visual import TextureVisuals

OUT = sys.argv[1]
RED, WHITE, CREAM, KEY = [196, 72, 52, 255], [245, 238, 225, 255], [236, 224, 200, 255], [222, 180, 60, 255]
D = 0.45          # depth of the arch ring (voussoir length)
T = 0.6           # wall thickness (front to back)
N = 14            # number of segments along the arch (even: apex is in the middle)
PIER_W = 0.7

def block(pts2d, z0=-T / 2, z1=T / 2):
    """prism: a flat outline (points in order around it) extruded from z0 to z1"""
    n = len(pts2d)
    v = np.array([[x, y, z1] for x, y in pts2d] + [[x, y, z0] for x, y in pts2d])
    f = []
    for i in range(1, n - 1):
        f.append([0, i, i + 1]); f.append([n, n + i + 1, n + i])          # front + back caps
    for i in range(n):
        j = (i + 1) % n
        f.append([i, n + i, n + j]); f.append([i, n + j, j])               # sides
    m = trimesh.Trimesh(vertices=v, faces=np.array(f), process=False)
    return m

def mirror(points):
    return [(-x, y) for x, y in reversed(points)]

# ---------- curve builders: return (intrados, extrados) lists of N+1 points, left → right ----------
def horseshoe():
    C, R = (0.0, 2.6), 1.6
    th = [math.radians(205 - i * 230 / N) for i in range(N + 1)]
    P = [(C[0] + R * math.cos(t), C[1] + R * math.sin(t)) for t in th]
    Q = [(C[0] + (R + D) * math.cos(t), C[1] + (R + D) * math.sin(t)) for t in th]
    return P, Q

def pointed():                       # equilateral: each side drawn from the opposite springing point
    s, yb = 3.0, 2.2
    C = (s / 2, yb)
    th = [math.radians(180 - i * 60 / (N // 2)) for i in range(N // 2 + 1)]
    P = [(C[0] + s * math.cos(t), C[1] + s * math.sin(t)) for t in th]
    Q = [(C[0] + (s + D) * math.cos(t), C[1] + (s + D) * math.sin(t)) for t in th]
    Q[-1] = (0.0, yb + math.sqrt((s + D) ** 2 - (s / 2) ** 2))      # extrados apex on the centre line
    P[-1] = (0.0, P[-1][1])
    return P + mirror(P)[1:], Q + mirror(Q)[1:]

def tudor():                         # four-centred: tight haunch arcs + large flat arcs
    yb, r1, R2, a = 2.2, 0.75, 2.6, 50
    C1 = (-1.5 + r1, yb)
    tdir = math.radians(180 - a)
    Tp = (C1[0] + r1 * math.cos(tdir), C1[1] + r1 * math.sin(tdir))
    C2 = (Tp[0] - R2 * math.cos(tdir), Tp[1] - R2 * math.sin(tdir))
    phi_end = math.degrees(math.acos((0 - C2[0]) / R2))
    P, Q = [], []
    for i in range(3 + 1):           # haunch arc
        t = math.radians(180 - i * a / 3)
        P.append((C1[0] + r1 * math.cos(t), C1[1] + r1 * math.sin(t))); Q.append((C1[0] + (r1 + D) * math.cos(t), C1[1] + (r1 + D) * math.sin(t)))
    for i in range(1, 4 + 1):        # flat upper arc
        t = math.radians((180 - a) - i * ((180 - a) - phi_end) / 4)
        P.append((C2[0] + R2 * math.cos(t), C2[1] + R2 * math.sin(t))); Q.append((C2[0] + (R2 + D) * math.cos(t), C2[1] + (R2 + D) * math.sin(t)))
    P[-1] = (0.0, P[-1][1])
    Q[-1] = (0.0, C2[1] + math.sqrt((R2 + D) ** 2 - C2[0] ** 2))
    return P + mirror(P)[1:], Q + mirror(Q)[1:]

def elliptical():
    a, b, yb = 1.5, 0.9, 2.2
    th = [math.radians(180 - i * 180 / N) for i in range(N + 1)]
    P = [(a * math.cos(t), yb + b * math.sin(t)) for t in th]
    Q = [((a + D) * math.cos(t), yb + (b + D) * math.sin(t)) for t in th]
    return P, Q

def build(name, P, Q):
    parts = {}  # part name → (mesh list, colour)
    def add(part, mesh, col): parts.setdefault(part, ([], col))[0].append(mesh)
    mid = N // 2
    for i in range(N):
        if i in (mid - 1, mid):
            continue
        add("voussoirs_red" if i % 2 == 0 else "voussoirs_white", block([P[i], P[i + 1], Q[i + 1], Q[i]]), RED if i % 2 == 0 else WHITE)
    add("keystone", block([P[mid - 1], P[mid], P[mid + 1], Q[mid + 1], Q[mid], Q[mid - 1]], -T / 2 - 0.05, T / 2 + 0.05), KEY)
    yb = P[0][1]
    for side, x_in in (("left", P[0][0]), ("right", P[-1][0])):
        sgn = -1 if side == "left" else 1
        x_out = x_in + sgn * PIER_W
        xs = sorted([x_in, x_out])
        h, k = 0.0, 0
        while h < yb - 0.16:          # banded pier: red brick / white plaster
            top = min(h + 0.4, yb - 0.15)
            col = RED if k % 2 == 0 else WHITE
            add(f"pier_{side}_{'red' if k % 2 == 0 else 'white'}", block([(xs[0], h), (xs[1], h), (xs[1], top), (xs[0], top)]), col)
            h, k = top, k + 1
        add(f"impost_{side}", block([(xs[0] - 0.06, yb - 0.15), (xs[1] + 0.06, yb - 0.15), (xs[1] + 0.06, yb), (xs[0] - 0.06, yb)], -T / 2 - 0.04, T / 2 + 0.04), CREAM)
    sc = trimesh.Scene()
    for part, (meshes, col) in parts.items():
        g = trimesh.util.concatenate(meshes)
        g.visual = TextureVisuals(material=PBRMaterial(baseColorFactor=col, metallicFactor=0.0, roughnessFactor=0.85, doubleSided=True))
        sc.add_geometry(g, geom_name=part, node_name=part)
    sc.export(f"{OUT}/arch-{name}.glb")
    ys = [p[1] for p in Q]
    print(f"arch-{name}: springing y={yb:.2f}, opening={P[-1][0] - P[0][0]:.2f} m, intrados apex={P[N // 2][1]:.2f}, extrados apex={max(ys):.2f}")

for nm, fn in (("horseshoe", horseshoe), ("pointed", pointed), ("tudor", tudor), ("elliptical", elliptical)):
    build(nm, *fn())
