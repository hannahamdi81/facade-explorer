import trimesh, numpy as np, sys
from trimesh.creation import box, cylinder, icosphere
out = sys.argv[1]
RED=[196,72,52,255]; WHITE=[245,238,225,255]; CREAM=[236,224,200,255]; GREY=[120,120,125,255]; GOLD=[222,180,60,255]
def col(m,c): m.metadata['c']=tuple(c); return m
def at(m,x,y,z): m.apply_translation([x,y,z]); return m
def save(parts,name):
    from trimesh.visual.material import PBRMaterial
    from trimesh.visual import TextureVisuals
    groups={}
    for m in parts: groups.setdefault(m.metadata['c'],[]).append(m)
    sc=trimesh.Scene()
    for i,(c,ms) in enumerate(groups.items()):
        g=trimesh.util.concatenate(ms)
        g.visual=TextureVisuals(material=PBRMaterial(baseColorFactor=list(c),metallicFactor=0.0,roughnessFactor=0.85))
        sc.add_geometry(g,geom_name=f"{name}_{i}")
    sc.export(f"{out}/{name}.glb"); print(name, sum(len(g.faces) for g in sc.geometry.values()))
# ARCH (Y up). 3m wide opening, piers, semicircle of voussoirs, alternating red/white
p=[]
for x in (-1.85,1.85):
    for i in range(5):
        p.append(col(at(box([0.7,0.5,0.6]),x,0.25+i*0.5,0), RED if i%2==0 else WHITE))
n=13; r=1.5
for i in range(n):
    a=np.pi*(i+0.5)/n
    b=box([0.7,0.36,0.6]); b.apply_transform(trimesh.transformations.rotation_matrix(a-np.pi/2,[0,0,1]))
    p.append(col(at(b,(r+0.35)*np.cos(a),2.5+(r+0.35)*np.sin(a),0), RED if i%2==0 else WHITE))
p.append(col(at(box([4.6,0.4,0.7]),0,4.6,0),CREAM))
save(p,"arch")
# OCTAGONAL TOWER
p=[]
for i in range(6):
    c=cylinder(radius=1.4,height=1.2,sections=8); c.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2,[1,0,0]))
    p.append(col(at(c,0,0.6+i*1.2,0), RED if i%2==0 else WHITE))
c=cylinder(radius=1.6,height=0.3,sections=8); c.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2,[1,0,0])); p.append(col(at(c,0,7.35,0),CREAM))
k=trimesh.creation.cone(radius=1.3,height=1.6,sections=8); k.apply_transform(trimesh.transformations.rotation_matrix(-np.pi/2,[1,0,0])); p.append(col(at(k,0,7.5,0),GOLD))
save(p,"tower")
# DOME (onion-ish) on drum
p=[]
d=cylinder(radius=1.3,height=1.0,sections=16); d.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2,[1,0,0])); p.append(col(at(d,0,0.5,0),WHITE))
s=icosphere(subdivisions=2,radius=1.0); s.apply_scale([1.45,1.6,1.45]); p.append(col(at(s,0,1.9,0),GOLD))
k=trimesh.creation.cone(radius=0.35,height=1.0,sections=12); k.apply_transform(trimesh.transformations.rotation_matrix(-np.pi/2,[1,0,0])); p.append(col(at(k,0,3.3,0),GOLD))
p.append(col(at(icosphere(subdivisions=1,radius=0.12),0,4.35,0),RED))
save(p,"dome")
# PILASTER
p=[col(at(box([0.8,0.3,0.4]),0,0.15,0),CREAM)]
for i in range(8): p.append(col(at(box([0.6,0.45,0.25]),0,0.3+0.225+i*0.45,0), RED if i%2==0 else WHITE))
p+= [col(at(box([0.8,0.3,0.4]),0,4.05,0),CREAM), col(at(box([0.95,0.15,0.45]),0,4.27,0),CREAM)]
save(p,"pilaster")
# RED & WHITE BRICK wall panel (bands: 4 red courses, 1 white)
p=[]; bw,bh=0.23,0.075
for row in range(25):
    c = WHITE if row%5==4 else RED
    off = bw/2 if row%2 else 0
    for j in range(9):
        x=-1.0+off+j*(bw+0.01)
        if x>1.0: continue
        p.append(col(at(box([bw,bh,0.11]),x,row*(bh+0.01)+bh/2,0),c))
save(p,"brick")
