"""strip.py out.png file[:a:b] ... : stick-figure film strips, side view (in the direction of travel) and speed/heading, to pick clips by eye."""
import sys, numpy as np
from PIL import Image, ImageDraw
import mocap as M
def load(f):
    p,*r=f.split(':'); c=M.bvh(p) if p.endswith('.bvh') else M.glb(p)
    if r: c=M.cut(c,float(r[0]),float(r[1]))
    return p.split('/')[-1],c
import os
FRONT=os.environ.get('FRONT')
def draw(cs,out,k=16,H=150,W=112):
    im=Image.new('RGB',(k*W+10,len(cs)*(H+16)),'white'); d=ImageDraw.Draw(im)
    for r,(nm,c) in enumerate(cs):
        P=M.fk(c); n=len(P); T=n/c['fps']; h=M.heading(c); v=np.gradient(c['hip'],1/c['fps'],axis=0)*.88; sp=np.hypot(v[:,0],v[:,2]); y0=r*(H+16); d.text((4,y0),f"{nm} {T:.2f}s",fill='red')
        tr=c['hip'][-1]-c['hip'][0]; a=h[0]-1.5708 if FRONT else np.arctan2(tr[0],tr[2]) if np.hypot(tr[0],tr[2])>.8 else h[0]
        for q in range(k):
            i=int(q*(n-1)/(k-1)); p=P[i]-P[i,0]*[1,0,1]; sx=p@np.array([np.sin(a),0,np.cos(a)])*.92+p@np.array([np.cos(a),0,-np.sin(a)])*.38; S=62
            q2=[(q*W+W/2+x*S,y0+H+4-y*S) for x,y in zip(sx,p[:,1])]
            for j in range(1,22): d.line([q2[M.PAR[j]],q2[j]],fill='#d33' if M.J[j][0]=='L' and M.J[j][1].isupper() else '#33c' if M.J[j][0]=='R' and M.J[j][1].isupper() else '#222',width=2)
            d.text((q*W+3,y0+12),f"{i/c['fps']:.2f} {sp[i]:.1f} {np.degrees(h[i]-h[0]):.0f}",fill='#777')
        d.line([(0,y0+H+4),(k*W,y0+H+4)],fill='#ccc')
    im.save(out)
if __name__=='__main__': draw([load(f) for f in sys.argv[2:]],sys.argv[1])
