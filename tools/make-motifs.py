# Draws 6 textile-inspired motifs (transparent PNG, 256 px, 128 colours: small files, sharp enough for their size on a phone) in the card colours.
# Usage: python3 tools/make-motifs.py assets/intro
import math, sys
from PIL import Image, ImageDraw
OUT=sys.argv[1]; S=1024  # draw big, shrink for smooth edges
# card colours: light red #EDBBA9, cream #FBF6EC, navy #1E2A4A, brick red #B23B2C (outline navy)
LR,CR,NV,RD=(237,187,169),(251,246,236),(30,42,74),(178,59,44)
Y,B,P,C,G,INK,W=LR,CR,NV,RD,RD,NV,CR
def new(): im=Image.new("RGBA",(S,S),(0,0,0,0)); return im,ImageDraw.Draw(im)
def save(im,n): im.resize((256,256),Image.LANCZOS).quantize(128,method=Image.FASTOCTREE).save(f"{OUT}/{n}.png",optimize=True)
def rot(pts,a,cx=S/2,cy=S/2): return [(cx+(x-cx)*math.cos(a)-(y-cy)*math.sin(a), cy+(x-cx)*math.sin(a)+(y-cy)*math.cos(a)) for x,y in pts]
c=S/2
# 1 songket diamond (lattice of nested diamonds)
im,d=new()
for r,col in [(480,G),(400,P),(320,Y),(240,C),(160,P),(80,Y)]:
    d.polygon([(c,c-r),(c+r,c),(c,c+r),(c-r,c)],fill=col,outline=INK,width=10)
for a in range(4):
    x,y=rot([(c,c-440)],a*math.pi/2)[0]; d.ellipse([x-34,y-34,x+34,y+34],fill=W,outline=INK,width=8)
save(im,"motif-1-songket")
# 2 batik flower (8 petals)
im,d=new()
for i in range(8):
    a=i*math.pi/4; pts=[(c,c),(c-110,c-260),(c,c-470),(c+110,c-260)]
    d.polygon(rot(pts,a),fill=C if i%2 else Y,outline=INK,width=10)
d.ellipse([c-130,c-130,c+130,c+130],fill=P,outline=INK,width=10); d.ellipse([c-55,c-55,c+55,c+55],fill=W,outline=INK,width=8)
save(im,"motif-2-batik-flower")
# 3 pucuk rebung (bamboo shoot triangle)
im,d=new()
d.polygon([(c,40),(c+300,980),(c-300,980)],fill=B,outline=INK,width=12)
d.polygon([(c,240),(c+200,900),(c-200,900)],fill=P,outline=INK,width=10)
d.polygon([(c,440),(c+110,840),(c-110,840)],fill=Y,outline=INK,width=10)
for k in range(5): y=330+k*130; d.line([(c-40,y),(c,y-50),(c+40,y)],fill=W,width=14)
save(im,"motif-3-pucuk-rebung")
# 4 kawung (4 ovals around a centre)
im,d=new()
for i in range(4):
    a=i*math.pi/2+math.pi/4; x=c+250*math.cos(a); y=c+250*math.sin(a)
    o=Image.new("RGBA",(S,S),(0,0,0,0)); od=ImageDraw.Draw(o)
    od.ellipse([c-150,c-250,c+150,c+250],fill=P if i%2 else C,outline=INK,width=10); od.ellipse([c-50,c-110,c+50,c+110],fill=Y,outline=INK,width=8)
    o=o.rotate(-math.degrees(a)+90,center=(c,c)); im.alpha_composite(o,(int(x-c),int(y-c)))
d=ImageDraw.Draw(im); d.ellipse([c-70,c-70,c+70,c+70],fill=B,outline=INK,width=10)
save(im,"motif-4-kawung")
# 5 bunga cengkih (clove star)
im,d=new()
star=[]
for i in range(16): r=480 if i%2==0 else 230; a=i*math.pi/8-math.pi/2; star.append((c+r*math.cos(a),c+r*math.sin(a)))
d.polygon(star,fill=Y,outline=INK,width=12)
star2=[(c+(x-c)*.55,c+(y-c)*.55) for x,y in rot(star,math.pi/8)]; d.polygon(star2,fill=C,outline=INK,width=10)
d.ellipse([c-70,c-70,c+70,c+70],fill=W,outline=INK,width=8)
save(im,"motif-5-clove-star")
# 6 awan larat (cloud spiral)
im,d=new()
def spiral(cx,cy,r0,turns,col,w):
    pts=[(cx+(r0*(1-t/(turns*360)))*math.cos(math.radians(t)), cy+(r0*(1-t/(turns*360)))*math.sin(math.radians(t))) for t in range(0,int(turns*360),4)]
    d.line(pts,fill=INK,width=w+16,joint="curve"); d.line(pts,fill=col,width=w,joint="curve")
spiral(c-170,c+40,290,2.2,B,46); spiral(c+230,c-150,210,2.0,P,40); spiral(c+190,c+270,150,1.8,C,34)
save(im,"motif-6-awan-larat")
