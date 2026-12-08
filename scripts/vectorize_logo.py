import re, sys, numpy as np, vtracer
from PIL import Image
SRC=r"C:\Users\Pablo Enrique Mora C\.gemini\antigravity\brain\0cbaabce-e095-419a-80a3-7246e350cdb5\.user_uploaded\media_1796682748609_76c4b50f.jpg"
OUT=r"C:\Users\Pablo Enrique Mora C\.gemini\antigravity\scratch\tlatocan\public\brand"
TMP=r"C:\Users\Pablo Enrique Mora C\.gemini\antigravity\scratch\tlatocan\_work"
K=2
im=Image.open(SRC).convert("RGB")
W,H=im.size
big=im.resize((W*K,H*K),Image.LANCZOS)
a=np.asarray(big).astype(float)
bg=np.array([247,245,240.]); navy=np.array([17,34,66.]); gold=np.array([197,160,89.])
d=lambda c: np.linalg.norm(a-c,axis=2)
dn,dg,db=d(navy),d(gold),d(bg)
# soft ink coverage via distance projection for anti-aliased edges
def cover(dc, dother):
    # pixel belongs to colour c if closer to c than to bg, threshold at mid-distance
    full=np.linalg.norm(bg-(navy if dc is dn else gold))
    return (dc < 0.5*full) | ((dc<dother)&(db>0.5*full))
isnavy=(dn<dg)&(dn<db*1.0)
# classify: pixel is ink if farther from bg than half of colour distance
ink_n=(dn<db)&(dn<dg)
ink_g=(dg<db)&(dg<dn)
Y=np.arange(H*K)[:,None]*np.ones((1,W*K))
Yo=Y/K
symbol=ink_n&(Yo<650)
club=ink_n&(Yo>=650)&(Yo<740)
gold_m=ink_g&(Yo>=740)
def trace(mask,name):
    img=Image.fromarray(np.where(mask,0,255).astype('uint8'),'L').convert('RGB')
    p=f"{TMP}\\{name}.png"; img.save(p)
    o=f"{TMP}\\{name}.svg"
    vtracer.convert_file(p,o,vtracer.Config(clustering="binary",mode="spline",filter_speckle=16,corner_threshold=60,length_threshold=4.0,splice_threshold=45,path_precision=1))
    t=open(o).read()
    paths=re.findall(r'<path[^>]*?d="([^"]+)"[^>]*?(?:transform="([^"]*)")?[^>]*/>',t)
    # keep only the dark (black) shapes, drop the white background path
    full=re.findall(r'<path\b[^>]*>',t)
    keep=[x for x in full if not re.search(r'fill="#(?:fff|ffffff|FFFFFF)"',x)]
    return keep
def to_group(tags,fill,scale):
    out=[]
    for tag in tags:
        tag=re.sub(r'fill="[^"]*"','',tag)
        out.append(tag.replace('<path','<path fill="%s"'%fill,1))
    return '<g transform="scale(%g)">%s</g>'%(scale,"".join(out))
S=1/K
all_ink=(ink_n|ink_g)
ys,xs=np.where(all_ink.any(axis=1))[0],np.where(all_ink.any(axis=0))[0]
pad=12
x0,x1,y0,y1=xs[0]/K-pad,xs[-1]/K+pad,ys[0]/K-pad,ys[-1]/K+pad
VB='%.0f %.0f %.0f %.0f'%(x0,y0,x1-x0,y1-y0)
print('viewBox',VB)
parts={}
for n,m in (("symbol",symbol),("club",club),("tlatocan",gold_m)):
    parts[n]=trace(m,n); print(n,len(parts[n]))
def build(club_fill,sym_fill,gold_fill,kind):
    g=to_group(parts["symbol"],sym_fill,S)+to_group(parts["club"],club_fill,S)+to_group(parts["tlatocan"],gold_fill,S)
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}" role="img" aria-label="Club de Debate Tlatocan">{g}</svg>'
# crop viewBox tight later; first full canvas
open(OUT+r"\logo-positive.svg","w").write(build("#112242","#112242","#C5A059","pos"))
open(OUT+r"\logo-reverse.svg","w").write(build("#F7F5F0","#F7F5F0","#C5A059","rev"))
sym=f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{VB}">{to_group(parts["symbol"],"currentColor",S)}</svg>'
open(OUT+r"\symbol.svg","w").write(sym)
# previews
import subprocess
print("ok")


