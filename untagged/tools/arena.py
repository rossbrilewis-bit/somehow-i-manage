"""arena.py PLANDIR SRCDIR id [size] [spp] : course plan -> public/a/arena/<id>.bin (mesh), _l.webp (light), _e.hdr (what shiny things reflect).
SRCDIR holds the scanned textures (dl/). Works in game space: x right, y up, z forward."""
import bpy, sys, os, json, math, struct, time, numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.join(HERE,'..','public','a','arena'); os.makedirs(OUT,exist_ok=True); T0=time.time()
log=lambda *a: print(f'[{time.time()-T0:5.1f}s]',*a,flush=True); V=lambda *a: np.array(a,float)
hexc=lambda h: V((h>>16&255)/255,(h>>8&255)/255,(h&255)/255); lin=lambda c: np.where(np.asarray(c)<=.04045,np.asarray(c)/12.92,((np.asarray(c)+.055)/1.055)**2.4)
# metres per tile, colour for the light bounce when the tint is white, bake density
MATS=dict(ply=(1.6,(.66,.5,.33)),plyp=(1.6,(.9,.9,.9)),steel=(1,(.9,.9,.9)),concrete=(3,(.33,.33,.33)),brick=(2.4,(.42,.24,.17)),shutter=(2,(.6,.6,.6)),foam=(1,(.85,.85,.85)),rubber=(1.2,(.5,.5,.5)),wood=(2.4,(.55,.4,.27)),planks=(1.5,(.4,.28,.17)),grate=(1,(.35,.35,.35)),plaster=(3,(.8,.79,.77)),fabric=(.6,(.4,.4,.4)),plain=(1,(1,1,1)),floor=(1,(1,1,1)),glow=(1,(1,1,1)),led=(1,(1,1,1)),glass=(1,(1,1,1)),decal=(1,(1,1,1)),screen=(1,(0,0,0)),crowd=(1,(.2,.2,.2)))
KEYS=list(MATS)
class Build:
    def __init__(s,seed): s.F=[]; s.rng=np.random.default_rng(seed); s.lights=[]; s.people=[]
    def face(s,p,mat,tint=(1,1,1),dens=1.,uv=None,n=None,bake=True,emit=0,uo=None):
        """p: grid (rows, cols, 3), counter-clockwise from the front"""
        p=np.asarray(p,float); w=np.linalg.norm(np.diff(p,axis=1),axis=2).sum(1).max(); h=np.linalg.norm(np.diff(p,axis=0),axis=2).sum(0).max()
        if w<1e-4 or h<1e-4: return
        if n is None: g=np.cross(p[0,-1]-p[0,0],p[-1,0]-p[0,0]); n=np.broadcast_to(g/np.linalg.norm(g),p.shape)
        if uv is None:
            cu=np.concatenate([np.zeros((p.shape[0],1)),np.cumsum(np.linalg.norm(np.diff(p,axis=1),axis=2),1)],1); cv=np.concatenate([np.zeros((1,p.shape[1])),np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=2),0)],0); uv=np.stack([cu,cv],2)/MATS[mat][0]+(s.rng.random(2) if uo is None else uo)
        s.F.append(dict(p=p,n=np.asarray(n,float),uv=np.asarray(uv,float),m=mat,t=np.asarray(tint,float),w=w,h=h,d=dens,bake=bake and dens>0,emit=emit))
    def quad(s,a,b,c,d,mat,**k): s.face([[a,b],[d,c]],mat,**k)
    def box(s,x,y,z,w,h,d,mat,tint=(1,1,1),yaw=0,pitch=0,r=.012,dens=1.,skip='',edge=None,emit=0,ends=None):
        """y is the underside. Corners are rounded by r. edge: tint of the rounding (bare wood showing through paint)"""
        cy,sy,cp,sp=math.cos(yaw),math.sin(yaw),math.cos(pitch),math.sin(pitch); M=np.array([[cy,0,-sy],[sy*sp,cp,cy*sp],[sy*cp,-sp,cy*cp]]); c=V(x,y+h/2,z); H=V(w,h,d)/2; r=min(r,H.min()*.45); P=lambda q: c+np.asarray(q)@M
        ax={'e':(0,1),'w':(0,-1),'t':(1,1),'b':(1,-1),'n':(2,1),'s':(2,-1)}; uo=s.rng.random(2)
        for f,(a,g) in ax.items():
            if f in skip: continue
            u,v=((2,1) if a==0 else (0,2) if a==1 else (0,1)); su=-g if a==0 else g if a==2 else 1; sv=-g if a==1 else 1; U=np.zeros(3); U[u]=su; W=np.zeros(3); W[v]=sv; N=np.zeros(3); N[a]=g; hu,hv=H[u]-r,H[v]-r; q=[N*H[a]+U*i*hu+W*j*hv for j in(-1,1) for i in(-1,1)]; mt=mat; tt=tint
            if ends and f in 'ewns' and min(H[u],H[v])<.08: mt,tt=ends
            s.face([[P(q[0]),P(q[1])],[P(q[2]),P(q[3])]],mt,tint=tt,dens=dens,uo=uo,emit=emit)
        if r<=0: return
        for a,b,k in((0,1,2),(0,2,1),(1,2,0)): # rounded edges, light taken from the face beside them
            for ga in(-1,1):
                for gb in(-1,1):
                    fa=[f for f,q in ax.items() if q==(a,ga)][0]; fb=[f for f,q in ax.items() if q==(b,gb)][0]
                    if fa in skip or fb in skip: continue
                    A=np.zeros(3); A[a]=ga; B=np.zeros(3); B[b]=gb; K=np.zeros(3); K[k]=1; e=H[k]-r; p=[[A*H[a]+B*(H[b]-r)-K*e,A*H[a]+B*(H[b]-r)+K*e],[A*(H[a]-r)+B*H[b]-K*e,A*(H[a]-r)+B*H[b]+K*e]]; n=[[A,A],[B,B]]
                    if np.dot(np.cross(p[0][1]-p[0][0],p[1][0]-p[0][0]),A+B)<0: p=[q[::-1] for q in p]
                    s.F.append(dict(p=np.array([[P(q) for q in g] for g in p]),n=np.array([[q@M for q in g] for g in n]),uv=np.array([[[0,0],[2*e,0]],[[0,.02],[2*e,.02]]])/MATS[mat][0]+uo,m=mat,t=np.asarray(edge if edge is not None else np.asarray(tint)*1.04).clip(0,1),w=1,h=1,d=0,bake=False,emit=emit,host=(len(s.F),P(A*H[a]+B*(H[b]-r)))))
        if r>.015: # and the little triangle where three roundings meet
            for gx in(-1,1):
                for gy in(-1,1):
                    for gz in(-1,1):
                        G=(gx,gy,gz)
                        if any(f in skip for f,(a,g) in ax.items() if G[a]==g): continue
                        q=[np.array([G[i]*(H[i]-(0 if i==j else r)) for i in range(3)]) for j in range(3)]
                        if gx*gy*gz<0: q=[q[0],q[2],q[1]]
                        n=np.array(G)/3**.5@M; s.F.append(dict(p=np.array([[P(q[0]),P(q[1])],[P(q[2]),P(q[2])]]),n=np.broadcast_to(n,(2,2,3)).copy(),uv=np.zeros((2,2,2))+uo,m=mat,t=np.asarray(edge if edge is not None else np.asarray(tint)*1.04).clip(0,1),w=1,h=1,d=0,bake=False,emit=emit,host=(len(s.F),P(q[0]))))
    def tube(s,a,b,r,mat='steel',tint=(1,1,1),n=10,dens=.35,cap=True,emit=0,r1=None):
        a,b=V(*a),V(*b); d=b-a; L=np.linalg.norm(d); d/=L; u=np.cross(d,V(0,1,0)) if abs(d[1])<.9 else np.cross(d,V(1,0,0)); u/=np.linalg.norm(u); w=np.cross(d,u); t=np.linspace(0,2*math.pi,n+1); N=np.stack([u*math.cos(k)+w*math.sin(k) for k in t]); r1=r if r1 is None else r1
        s.face([a+N*r,b+N*r1],mat,tint=tint,n=[N,N],dens=dens,emit=emit)
        if cap:
            for q,k,rr in((a,-1,r),(b,1,r1)): R=(q+N*rr)[::k]; s.F.append(dict(p=np.array([R,np.broadcast_to(q+d*k*rr*.25,R.shape)]),n=np.broadcast_to(d*k,(2,n+1,3)),uv=np.zeros((2,n+1,2)),m=mat,t=np.asarray(tint,float),w=.05,h=.05,d=0,bake=False,emit=emit,host=(-1,q)))
    def disc(s,x,y,z,r,mat,tint=(1,1,1),h=.012,n=16): s.tube((x,y,z),(x,y+h,z),r,mat,tint,n=n,dens=.5)
    def decal(s,name,x,y,z,w,yaw=0,flat=False,rot=0,tint=(1,1,1)):
        """printed or scuffed onto a surface. yaw = way it faces; flat = lying on the floor"""
        u0,v0,u1,v1=DEC[name]; h=w*(v1-v0)/(u1-u0); c,q=math.cos(yaw),math.sin(yaw)
        if flat: R,U=V(c,0,-q),V(q,0,c)
        else: R,U=V(c,0,-q),V(0,1,0)
        if flat: R=-R
        N=np.cross(R,U); 
        if N[1]<0 and flat: R=-R
        if rot: cr,sr=math.cos(rot),math.sin(rot); R,U=R*cr+U*sr,U*cr-R*sr
        o=V(x,y,z); s.quad(o-R*w/2-U*h/2,o+R*w/2-U*h/2,o+R*w/2+U*h/2,o-R*w/2+U*h/2,'decal',tint=tint,uv=[[(u0,v1),(u1,v1)],[(u0,v0),(u1,v0)]],bake=False)
    def light(s,x,y,z,w,h,power,col=(1,1,1),aim=(0,-1,0)): s.lights.append((V(x,y,z),w,h,power,col,V(*aim)))
DEC=json.load(open(os.path.join(HERE,'decals.json'))) if os.path.exists(os.path.join(HERE,'decals.json')) else {}
WOOD=(1,1,1); BARE=(1.0,.94,.82)
# ------------------------------------------------------------------ the obstacles
def props(b,c):
    neon=c['hall']=='neon'; ac=hexc(int(c['accent'][1:],16)); rng=b.rng
    for q in c['boxes']:
        lk=q.get('look','ply'); x,y,z,w,h,d=(q[k] for k in 'xyzwhd'); yaw=q.get('yaw',0); pit=q.get('pitch',0); t=hexc(q['tint']) if 'tint' in q else None; a=dict(yaw=yaw,pitch=pit)
        if lk in('edge',) or y==-1: continue
        cy,sy=math.cos(yaw),math.sin(yaw); at=lambda lx,ly,lz: (x+cy*lx+sy*lz,y+ly,z-sy*lx+cy*lz)
        if lk=='ply':
            mt,tn=('plyp',t) if t is not None else ('ply',WOOD); thin=min(w,h,d)<.17
            b.box(x,y,z,w,h,d,mt,tn,r=.014,edge=BARE if t is not None else None,skip='' if y>0 or pit else 'b',ends=('ply',(1.05,.98,.86)) if thin else None,**a)
            if not thin and h>.7 and not pit:
                for f in range(4): # logo and hand-worn scuffs
                    ly=yaw+f*math.pi/2; hw,hd=((w,d) if f%2==0 else (d,w)); ox,oz=math.sin(ly)*(hd/2+.004),math.cos(ly)*(hd/2+.004)
                    if hw>1.1: b.decal('logo' if f%2==0 else 'mark',x+ox,y+h*.55,z+oz,min(.85,hw*.5),yaw=ly,tint=(.1,.1,.11) if t is None else (.95,.95,.93))
                    if rng.random()<.8: k=rng.uniform(-.3,.3)*hw; b.decal(rng.choice(['scuff1','scuff2','scuff3']),x+ox*1.002+math.cos(ly)*k,y+h-.26-rng.random()*.1,z+oz*1.002-math.sin(ly)*k,.42,yaw=ly,rot=rng.uniform(-.4,.4))
            elif thin and h>2 and w>1.4: 
                for f in(0,1): ly=yaw+f*math.pi; b.decal(['big','logo'][f],x+math.sin(ly)*(d/2+.004),y+1.5,z+math.cos(ly)*(d/2+.004),min(1.15,w*.6),yaw=ly,tint=(.95,.95,.93) if t is not None else (.1,.1,.11))
            if y>0 and not pit and not thin or (h<.1 and y>.5 and not pit): # frame under a deck
                for sx in(-1,1): b.box(*at(sx*(w/2-.08),-.09,0),.045,.09,d-.2,'steel',(.12,.12,.13),yaw=yaw,r=.004,dens=.4)
                for sz in(-1,1): b.box(*at(0,-.09,sz*(d/2-.08)),w-.2,.09,.045,'steel',(.12,.12,.13),yaw=yaw,r=.004,dens=.4)
        elif lk=='foam':
            t=WOOD if t is None else t; b.box(x,y,z,w,h,d,'foam',t,r=.045,skip='' if y>0 or pit else 'b',edge=t*.96,**a)
            if not pit and h>.5:
                for f in range(4): ly=yaw+f*math.pi/2; hw,hd=((w,d) if f%2==0 else (d,w)); 
                if hw>1: b.decal('mark',x+math.sin(ly)*(hd/2+.004),y+h*.5,z+math.cos(ly)*(hd/2+.004),min(.7,hw*.45),yaw=ly,tint=(1,1,1) if t.mean()<.7 else (.12,.3,.32))
        elif lk=='panel': # dark composite with light set into the edges
            b.box(x,y,z,w,h,d,'plyp',(.085,.09,.105),r=.012,skip='' if y>0 or pit else 'b',**a); col=ac if (len(b.F)//7)%3 else V(1,.24,.54); g=.012; H=h-.03
            for sx in(-1,1):
                for sz in(-1,1): 
                    if h>.5: b.box(*at(sx*(w/2-.012),.02,sz*(d/2-.012)),.028,h-.04,.028,'glow',col,yaw=yaw,r=0,dens=0,emit=7)
            for sz in(-1,1): b.box(*at(0,h-.026,sz*(d/2-.012)),w-.03,.028,.028,'glow',col,yaw=yaw,r=0,dens=0,emit=7)
            for sx in(-1,1): b.box(*at(sx*(w/2-.012),h-.026,0),.028,.028,d-.03,'glow',col,yaw=yaw,r=0,dens=0,emit=7)
            if h>.7 and max(w,d)>1:
                for f in range(4): ly=yaw+f*math.pi/2; hw,hd=((w,d) if f%2==0 else (d,w)); hw>1 and b.decal('logo',x+math.sin(ly)*(hd/2+.004),y+min(1.4,h*.5),z+math.cos(ly)*(hd/2+.004),min(1.1,hw*.55),yaw=ly,tint=(.5,.55,.62))
        elif lk=='container':
            cw=t; b.box(x,h-.12,z,w,.12,d,'steel',cw*.8,yaw=yaw,r=.01); b.box(x,0,z,w,.14,d,'steel',cw*.7,yaw=yaw,r=.01,skip='b')
            for sx in(-1,1):
                for sz in(-1,1): b.box(*at(sx*(w/2-.08),.1,sz*(d/2-.08)),.16,h-.2,.16,'steel',cw*.8,yaw=yaw,r=.01)
            for f in(0,1,2,3): # corrugated sides
                L,D=((w,d) if f%2==0 else (d,w)); ly=yaw+f*math.pi/2; R=V(math.cos(ly),0,-math.sin(ly)); N=V(math.sin(ly),0,math.cos(ly)); n=int((L-.3)/.07); xs=np.linspace(-L/2+.15,L/2-.15,n+1); dp=np.array([(.0,.0,.035,.035)[i%4] for i in range(n+1)]); o=V(x,0,z)+N*(D/2-.012); row=np.stack([o+R*q-N*e for q,e in zip(xs,dp)]); nn=np.stack([N+R*((0,-.6,0,.6)[i%4]) for i in range(n+1)]); nn/=np.linalg.norm(nn,axis=1)[:,None]
                b.face([row+V(0,.13,0),row+V(0,h-.11,0)],'steel',tint=cw,n=[nn,nn],dens=.8); f%2==0 and b.decal('big',*(V(x,1.35,z)+N*(D/2+.004)),1.9,yaw=ly,tint=(.92,.92,.9))
        elif lk=='crate':
            b.box(x,y,z,w,h,d,'planks',(1.15,1.1,1.0),r=.01,skip='b',**a); e=.09
            for f in range(4): ly=yaw+f*math.pi/2; hw,hd=((w,d) if f%2==0 else (d,w)); R=V(math.cos(ly),0,-math.sin(ly)); N=V(math.sin(ly),0,math.cos(ly)); o=V(x,y,z)+N*(hd/2+.008); [b.box(*(o+R*q),e,h,.022,'planks',(1.3,1.22,1.08),yaw=ly,r=.004,dens=.6) for q in(-hw/2+e/2,hw/2-e/2)]; [b.box(*(o+V(0,q,0)),hw-2*e,e,.022,'planks',(1.3,1.22,1.08),yaw=ly,r=.004,dens=.6) for q in(.0,h-e)]; b.decal('mark',*(V(x,y+h*.5,z)+N*(hd/2+.004)),.55,yaw=ly,tint=(.1,.08,.07))
        elif lk=='pallet':
            n=max(1,round(h/.15)); g=h/n
            for i in range(n):
                y0=i*g
                for sz in(-1,0,1): b.box(*at(0,y0,sz*(d/2-.06)),w-.02,g-.024,.1,'planks',(1.1,1.02,.9),yaw=yaw,r=0,dens=.35)
                m=max(4,int(w/.17)); 
                for k in range(m): b.box(*at(-w/2+(k+.5)*w/m,y0+g-.022,0),w/m-.022,.022,d,'planks',(1.25,1.16,1.0)+rng.uniform(-.1,.1,3)*0+rng.uniform(-.09,.06),yaw=yaw,r=.003 if i==n-1 else 0,dens=1 if i==n-1 else .4)
        elif lk=='barrier': # concrete road barrier, squared off to match what they can vault
            L=max(w,d); ly=yaw if w>=d else yaw+math.pi/2; D=min(w,d); prof=[(-D/2,0),(-D/2,.18),(-D/2+.1,.36),(-D/2+.14,h-.02),(-D/2+.16,h),(D/2-.16,h),(D/2-.14,h-.02),(D/2-.1,.36),(D/2,.18),(D/2,0)]; R=V(math.cos(ly),0,-math.sin(ly)); N=V(math.sin(ly),0,math.cos(ly)); o=V(x,0,z)
            for (p0,h0),(p1,h1) in zip(prof,prof[1:]): b.quad(o+R*L/2+N*p1+V(0,h1,0),o+R*L/2+N*p0+V(0,h0,0),o-R*L/2+N*p0+V(0,h0,0),o-R*L/2+N*p1+V(0,h1,0),'concrete',tint=(1.7,1.66,1.58))
            for g in(-1,1): pts=[o+R*g*L/2+N*p+V(0,q,0) for p,q in prof]; m=len(pts)//2; [b.quad(*( (pts[i],pts[i+1],pts[-2-i],pts[-1-i]) if g>0 else (pts[-1-i],pts[-2-i],pts[i+1],pts[i]) ),'concrete',tint=(1.7,1.66,1.58),dens=.6) for i in range(m)]
            for g in(-1,1): b.decal('chev',*(o+N*g*(D/2-.118)+V(0,h*.7,0)),min(1.5,L*.7),yaw=ly+(0 if g>0 else math.pi))
        elif lk=='grate': b.box(x,y,z,w,h,d,'grate',(1.5,1.5,1.55),r=.006,**a); [b.box(*at(sx*(w/2-.03),h-.16 if not pit else 0,0),.06,.16 if not pit else h,d,'steel',hexc(0xe6a91a),yaw=yaw,pitch=pit,r=.006,dens=.5) for sx in(-1,1)]
    seen=set()
    for q in c['pipes']:
        a,e=V(*q['a']),V(*q['b']); t=hexc(q['tint']) if 'tint' in q else V(.75,.76,.78); r=q.get('r',.024); up=abs(a[1]-e[1])>.3; gl=neon and 'tint' in q
        if gl: b.tube(a,e,r,'steel',V(.12,.12,.14)); d=(e-a)/np.linalg.norm(e-a); b.tube(a+d*.1,e-d*.1,r+.0015,'glow',t,n=8,dens=0,emit=3.2,cap=False)
        else: b.tube(a,e,r,'steel',t,n=12)
        if up and min(a[1],e[1])<.02:
            k=(round(a[0],2),round(a[2],2)); 
            if k not in seen: seen.add(k); b.disc(a[0],0,a[2],.085,'steel',(.16,.16,.17)); b.tube((a[0],.01,a[2]),(a[0],.11,a[2]),r+.012,'steel',(.16,.16,.17),cap=False,n=10)
        if not up:
            for p in(a,e): d=(e-a)/np.linalg.norm(e-a); o=1 if p is a else -1; b.tube(p-d*o*.03,p+d*o*.05,r+.011,'steel',(.16,.16,.17),n=10); 
# ------------------------------------------------------------------ the halls
def ring(w,d,o=0): return [((-w/2-o,-d/2-o),(w/2+o,-d/2-o)),((w/2+o,-d/2-o),(w/2+o,d/2+o)),((w/2+o,d/2+o),(-w/2-o,d/2+o)),((-w/2-o,d/2+o),(-w/2-o,-d/2-o))]
def floor(b,c,kind):
    w,d=c['w'],c['d']; o=.8; m=1.; W,D=w+2*o,d+2*o; uv=lambda x,z:((x+W/2)/W,(z+D/2)/D); P=lambda x,z:(x,0,z); n=max(1,int(max(w,d)//12))
    b.quad(P(-W/2,D/2),P(W/2,D/2),P(W/2,-D/2),P(-W/2,-D/2),'floor',uv=[[uv(-W/2,D/2),uv(W/2,D/2)],[uv(-W/2,-D/2),uv(W/2,-D/2)]],dens=.95)
    for _ in range(int(w*d*.16)): b.decal(b.rng.choice(['scuff1','scuff2','scuff3']),b.rng.uniform(-w/2+.5,w/2-.5),.004,b.rng.uniform(-d/2+.5,d/2-.5),b.rng.uniform(.4,.95),flat=True,rot=b.rng.uniform(0,6.28),tint=(.8,.8,.8) if kind=='court' else (1,1,1))
def boards(b,c,neon):
    """advert boards and clear panels round a show court"""
    w,d=c['w'],c['d']; ac=hexc(int(c['accent'][1:],16)); k=0
    for (x0,z0),(x1,z1) in ring(w,d):
        A,B=V(x0,0,z0),V(x1,0,z1); L=np.linalg.norm(B-A); R=(B-A)/L; N=V(-R[2],0,R[0]); N=N if np.dot(N,-(A+B)/2)>0 else -N; n=max(1,round(L/4)); Y=V(0,1,0) # N points inward
        ly=math.atan2(N[0],N[2])
        for i in range(n):
            p,q=A+R*(L*i/n+.03),A+R*(L*(i+1)/n-.03); f=k%6; k+=1; u0,u1=0,1; v0,v1=f/6+.004,(f+1)/6-.004; a_,b_=(q,p) if np.dot(np.cross(q-p,Y),N)<0 else (p,q); b.quad(a_+Y*.12,b_+Y*.12,b_+Y*.98,a_+Y*.98,'led',uv=[[(u0,v1),(u1,v1)],[(u0,v0),(u1,v0)]],emit=1.1,dens=0)
        mid=(A+B)/2-N*.05; yw=math.atan2(-R[2],R[0]); T=(.05,.05,.06)
        b.box(*(mid+Y*0),L+.1,.13,.12,'plain',T,yaw=yw,r=.01,dens=.4,skip='b'); b.box(*(mid+Y*.97),L+.1,.07,.13,'plain',ac*.9 if not neon else (.03,.03,.035),yaw=yw,r=.02,dens=.6); b.box(*(mid-N*.03+Y*.1),L,.9,.04,'plain',T,yaw=yw,r=0,dens=.3)
        a_,b_=(B,A) if np.dot(np.cross(B-A,Y),N)<0 else (A,B); o=-N*.05; b.quad(a_+Y*1.04+o,b_+Y*1.04+o,b_+Y*2.5+o,a_+Y*2.5+o,'glass',uv=[[(0,0),(L/3,0)],[(0,1),(L/3,1)]],dens=0,bake=False)
        for i in range(n+1): p=A+R*(L*i/n)-N*.07; b.box(p[0],1.03,p[2],.05,1.5,.05,'steel',(.1,.1,.11),yaw=yw,r=.006,dens=.3)
        b.box(*(mid+Y*2.49),L+.1,.04,.05,'steel',(.1,.1,.11),yaw=yw,r=.006,dens=.3)
def truss(b,a,e,s=.28,t=(.55,.56,.58),dens=.12):
    a,e=V(*a),V(*e); d=e-a; L=np.linalg.norm(d); d/=L; u=np.cross(d,V(0,1,0)) if abs(d[1])<.9 else V(1,0,0); u/=np.linalg.norm(u); w=np.cross(d,u); C=[(u*i+w*j)*s/2 for i,j in((-1,-1),(1,-1),(1,1),(-1,1))]
    for q in C: b.tube(a+q,e+q,.02,'steel',t,n=5,dens=dens,cap=False)
    n=max(2,int(L/.7))
    for i in range(n):
        for k in range(4): p,q=C[k],C[(k+1)%4]; b.tube(a+d*L*i/n+p,a+d*L*(i+1)/n+q,.009,'steel',t,n=4,dens=0,cap=False)
def lamp(b,x,y,z,w,h,power,col,body=(.05,.05,.055),k=14): b.box(x,y,z,w+.08,.12,h+.08,'plain',body,r=.01,dens=.2,skip='b'); b.quad((x-w/2,y-.003,z-h/2),(x+w/2,y-.003,z-h/2),(x+w/2,y-.003,z+h/2),(x-w/2,y-.003,z+h/2),'glow',tint=col,dens=0,emit=k); b.light(x,y-.02,z,w,h,power,col)
def show(b,c,neon):
    w,d=c['w'],c['d']; ac=hexc(int(c['accent'][1:],16)); floor(b,c,'court'); boards(b,c,neon); W,D=w/2+13,d/2+13; H=12.5; k=(.2,.2,.23); far=.1
    P=lambda x,z:V(x,-.02,z); xs=[-W,-w/2-.8,w/2+.8,W]; zs=[-D,-d/2-.8,d/2+.8,D]
    for i in range(3):
        for j in range(3):
            if (i,j)!=(1,1): b.quad(P(xs[i],zs[j+1]),P(xs[i+1],zs[j+1]),P(xs[i+1],zs[j]),P(xs[i],zs[j]),'fabric',tint=(.16,.16,.19),dens=.3 if 1 in(i,j) else .12)
    for (x0,z0),(x1,z1) in ring(2*W,2*D): A,B=V(x0,0,z0),V(x1,0,z1); A,B=((A,B) if np.dot(np.cross(B-A,V(0,1,0)),-(A+B)/2)>0 else (B,A)); b.quad(A,B,B+V(0,H,0),A+V(0,H,0),'fabric',tint=k,dens=.1)
    b.quad(V(-W,H,-D),V(W,H,-D),V(W,H,D),V(-W,H,D),'plain',tint=(.03,.03,.035),dens=.06)
    # stands on every side, people in them
    cnt=0
    for si,((x0,z0),(x1,z1)) in enumerate(ring(w,d)):
        A,B=V(x0,0,z0),V(x1,0,z1); L=np.linalg.norm(B-A); R=(B-A)/L; N=V(-R[2],0,R[0]); N=N if np.dot(N,(A+B)/2)>0 else -N; mid=(A+B)/2; yw=math.atan2(-R[2],R[0]); rows=7; LL=L+3.5
        for r in range(rows):
            o=mid+N*(2.7+r*.86); y=.35+r*.42; b.box(o[0],0 if r==0 else y-.42,o[2],LL+r*1.0,y if r==0 else .42,.86,'plain',(.11,.11,.125),yaw=yw,r=0,dens=.28,skip='b'); b.box(*(o+N*.12+V(0,y,0)),LL+r*1.0-.4,.4,.34,'fabric',ac*.45+.03,yaw=yw,r=0,dens=.2,skip='b')
            for s_ in np.arange(-LL/2-r*.5+.5,LL/2+r*.5-.4,.56):
                if b.rng.random()<.86: p=o+R*(s_+b.rng.uniform(-.06,.06))-N*.05; b.people.append((p[0],y+(.28 if b.rng.random()<.72 else .0),p[2],math.atan2(-N[0],-N[2]),int(b.rng.integers(0,40)),float(b.rng.uniform(.94,1.06)))); cnt+=1
        for g in np.linspace(-LL/2,LL/2,7): p=mid+N*1.9+R*g; b.tube(p,p+V(0,.95,0),.02,'steel',(.3,.3,.32),n=6)
        b.tube(mid+N*1.9-R*LL/2+V(0,.95,0),mid+N*1.9+R*LL/2+V(0,.95,0),.022,'steel',(.3,.3,.32),n=6)
    log('people',cnt)
    # lighting rig
    y=7.6; X,Z=w/2+.6,d/2+.6; nz=max(2,round(d/6)); 
    for sx in(-1,1): truss(b,(sx*X,y,-Z),(sx*X,y,Z)); [truss(b,(sx*X,y,z),(sx*X,H,z)) for z in(-Z,Z)]
    for z in np.linspace(-Z,Z,nz+1): truss(b,(-X,y,z),(X,y,z))
    lc=(1,.97,.92) if not neon else (.72,.82,1); pw=(150 if not neon else 46)
    for z in np.linspace(-Z,Z,nz*2+1)[1::2]:
        for x in np.linspace(-X,X,max(3,round(w/3.6))+1)[:-1]+X/max(3,round(w/3.6)): lamp(b,x,y-.3,z,1.1,.7,pw,lc)
    for z in np.linspace(-Z,Z,5): 
        for sx in(-1,1): b.tube((sx*X,y-.2,z),(sx*(X-.18),y-.62,z*.96),.11,'plain',(.04,.04,.045),n=10,dens=.2,r1=.14); b.tube((sx*(X-.18),y-.62,z*.96),(sx*(X-.183),y-.63,z*.96),.13,'glow',lc,n=10,dens=0,emit=30)
    # hanging screen and banners
    for g in(-1,1):
        z=g*(d/2+9.2); b.box(0,5.4,z,6.6,3.9,.25,'plain',(.02,.02,.022),r=.02,dens=.2); q=z-g*.128; a_=V(3.15*(-1 if g<0 else 1),5.55,q); e_=V(-a_[0],5.55,q); b.quad(a_,e_,e_+V(0,3.6,0),a_+V(0,3.6,0),'screen',uv=[[(0,1),(1,1)],[(0,0),(1,0)]],emit=.8,dens=0)
        for x in(-w/2-4,w/2+4): b.box(x,4.6,z-g*.5,1.7,5.4,.02,'fabric',ac if not neon else (.1,.12,.2),r=0,dens=.3); b.decal('big',x,8.2,z-g*.515,1.35,yaw=0 if g<0 else math.pi)
    for (x,z) in((-w/2-7,-d/2-7),(w/2+7,d/2+7),(-w/2-7,d/2+7),(w/2+7,-d/2-7)): b.light(x,9,z,2,2,120 if not neon else 90,tuple(ac*.8+.2) if not neon else ((.2,.7,1) if x*z>0 else (1,.2,.55)),(-x*.2,-1,-z*.2))
def factory(b,c):
    w,d=c['w'],c['d']; H=7.2; floor(b,c,'concrete'); Y=V(0,1,0); T=(.2,.22,.24)
    for i,((x0,z0),(x1,z1)) in enumerate(ring(w,d)):
        A,B=V(x0,0,z0),V(x1,0,z1); L=np.linalg.norm(B-A); R=(B-A)/L; N=V(-R[2],0,R[0]); N=N if np.dot(N,-(A+B)/2)>0 else -N; a_,b_=(A,B) if np.dot(np.cross(B-A,Y),N)>0 else (B,A); R=(b_-a_)/L; n=max(3,round(L/3)); yw=math.atan2(-R[2],R[0])
        b.quad(a_,b_,b_+Y*1.3,a_+Y*1.3,'plaster',tint=(.16,.27,.29),dens=.7); b.quad(a_+Y*1.3+N*.002,b_+Y*1.3+N*.002,b_+Y*1.36+N*.002,a_+Y*1.36+N*.002,'plain',tint=(.75,.72,.62),dens=.4); b.quad(a_+Y*1.36,b_+Y*1.36,b_+Y*3.4,a_+Y*3.4,'brick',dens=.6)
        for k in range(n): # tall steel windows with daylight behind
            p,q=a_+R*L*k/n,a_+R*L*(k+1)/n; g=.55; pi,qi=p+R*g,q-R*g; b.quad(p+Y*3.4,pi+Y*3.4,pi+Y*6.2,p+Y*6.2,'brick',dens=.35); b.quad(qi+Y*3.4,q+Y*3.4,q+Y*6.2,qi+Y*6.2,'brick',dens=.35); o=-N*.18; b.quad(pi+Y*3.4+o,qi+Y*3.4+o,qi+Y*6.2+o,pi+Y*6.2+o,'glow',tint=(.78,.88,1),dens=0,emit=3.2 if i in(1,2) else 2); ww=np.linalg.norm(qi-pi); m=(pi+qi)/2
            b.quad(pi+Y*3.4,qi+Y*3.4,qi+Y*3.4+o,pi+Y*3.4+o,'concrete',dens=.3); b.quad(pi+Y*3.4+o,pi+Y*6.2+o,pi+Y*6.2,pi+Y*3.4,'brick',dens=.2); b.quad(qi+Y*3.4,qi+Y*6.2,qi+Y*6.2+o,qi+Y*3.4+o,'brick',dens=.2)
            for u in np.linspace(0,1,6): b.box(*(pi+R*ww*u+o*.8+Y*3.4),.035,2.8,.03,'steel',T,yaw=yw,r=0,dens=.15)
            for v in np.linspace(0,2.8,6): b.box(*(m+o*.8+Y*(3.4+v)),ww,.035,.03,'steel',T,yaw=yw,r=0,dens=.15)
            b.light(*(m+N*.02+Y*4.8),ww*.9,2.6,{0:55,1:200,2:200,3:55}[i],(.86,.93,1),tuple(N*1-Y*.55))
            if k: b.box(*(p+N*-.02),.3,H,.12,'steel',(.26,.3,.31),yaw=yw,r=.01,dens=.4,skip='b')
        b.quad(a_+Y*6.2,b_+Y*6.2,b_+Y*H,a_+Y*H,'brick',dens=.25)
        k=.35*L; b.decal('big',*(a_+R*k+N*.006+Y*2.4),2.8,yaw=math.atan2(N[0],N[2]),tint=(.85,.83,.78))
    b.quad((-w/2,H+1.2,-d/2),(w/2,H+1.2,-d/2),(w/2,H+1.2,d/2),(-w/2,H+1.2,d/2),'shutter',tint=(.42,.44,.46),dens=.2)
    for (x0,z0),(x1,z1) in ring(w,d): A,B=V(x0,H,z0),V(x1,H,z1); A,B=((A,B) if np.dot(np.cross(B-A,Y),-(A+B)/2*V(1,0,1))>0 else (B,A)); b.quad(A,B,B+Y*1.2,A+Y*1.2,'shutter',tint=(.4,.42,.44),dens=.15)
    for x in np.linspace(-w/2,w/2,6)[1:-1]: truss(b,(x,H-.3,-d/2),(x,H-.3,d/2),.5,(.3,.33,.34))
    for x in np.linspace(-w/2,w/2,4)[:-1]+w/6:
        for z in(-d/4,d/4): b.tube((x,H,z),(x,5.75,z),.012,'steel',(.1,.1,.1),n=5,dens=0,cap=False); b.tube((x,5.75,z),(x,5.45,z),.09,'steel',(.12,.13,.13),n=14,dens=.2,r1=.34,cap=False); b.tube((x,5.5,z),(x,5.48,z),.2,'glow',(1,.8,.55),n=14,dens=0,emit=16); b.light(x,5.4,z,.5,.5,115,(1,.8,.56))
    for z,r in((-d/2+.35,.13),(-d/2+.75,.08)): b.tube((-w/2,5.95,z),(w/2,5.95,z),r,'steel',(.5,.27,.16) if r>.1 else (.5,.52,.5),n=10,dens=.25)
    b.box(-w/2+.05,0,-1.5,.1,3.1,3.2,'shutter',(.3,.42,.44),r=.01,dens=.6,skip='b')
def gym(b,c,blue):
    w,d=c['w'],c['d']; H=7.4; floor(b,c,'gym'); Y=V(0,1,0); ac=hexc(int(c['accent'][1:],16))
    for i,((x0,z0),(x1,z1)) in enumerate(ring(w,d)):
        A,B=V(x0,0,z0),V(x1,0,z1); L=np.linalg.norm(B-A); R=(B-A)/L; N=V(-R[2],0,R[0]); N=N if np.dot(N,-(A+B)/2)>0 else -N; a_,b_=(A,B) if np.dot(np.cross(B-A,Y),N)>0 else (B,A); R=(b_-a_)/L; yw=math.atan2(-R[2],R[0]); n=round(L/2)
        for k in range(n): m=a_+R*L*(k+.5)/n+N*-.03; b.box(*(m+Y*.04),L/n-.02,1.9,.09,'foam',(ac if (k+i)%4 else V(.92,.92,.9)),yaw=yw,r=.035,dens=.75,skip='b') # wall pads
        b.quad(a_,b_,b_+Y*2,a_+Y*2,'plain',tint=(.2,.2,.2),dens=.1); b.quad(a_+Y*1.97,b_+Y*1.97,b_+Y*3.3,a_+Y*3.3,'wood',tint=(1.12,1.08,1.0),dens=.5); b.quad(a_+Y*3.3,b_+Y*3.3,b_+Y*H,a_+Y*H,'plaster',tint=(1.12,1.12,1.12),dens=.4); b.box(*((a_+b_)/2+Y*3.27),L,.06,.06,'plain',(.92,.92,.92),yaw=yw,r=.005,dens=.3)
        for u in np.linspace(0,1,max(2,round(L/5))+1): b.box(*(a_+R*L*u+Y*3.3),.24,H-3.3,.22,'plain',(.9,.9,.89),yaw=yw,r=.01,dens=.3)
        b.decal('big',*((a_+b_)/2+N*.006+Y*5.1),3.4,yaw=math.atan2(N[0],N[2]),tint=tuple(ac*.9))
        if i in(1,3): # wall bars
            for u in(.2,.8): p=a_+R*L*u; [b.tube(p+R*-.9+N*.12+Y*q,p+R*.9+N*.12+Y*q,.02,'wood',(1.1,1,.9),n=6,dens=.2) for q in np.arange(2.3,3.25,.17)]; [b.box(*(p+R*g+N*.08+Y*2.1),.05,1.2,.12,'wood',(1,.95,.85),yaw=yw,r=0,dens=.2) for g in(-.92,0,.92)]
    # roof with long skylights
    nb=max(3,round(w/4)); xs=np.linspace(-w/2,w/2,nb*2+2); 
    for k,(x0,x1) in enumerate(zip(xs,xs[1:])):
        if k%2: b.quad((x0,H+.5,-d/2+.6),(x1,H+.5,-d/2+.6),(x1,H+.5,d/2-.6),(x0,H+.5,d/2-.6),'glow',tint=(.93,.97,1) if not blue else (1,.97,.93),dens=0,emit=4.2); [b.quad((x,H,z0),(x,H,z1),(x,H+.5,z1),(x,H+.5,z0),'plain',tint=(.9,.9,.9),dens=.15) for x,z0,z1 in((x0,d/2-.6,-d/2+.6),(x1,-d/2+.6,d/2-.6))]; b.light((x0+x1)/2,H+.45,0,x1-x0,d-1.4,30*(x1-x0)*(d-1.4)*(1 if not blue else .8),(.95,.98,1) if not blue else (1,.97,.93)); [b.quad((x0,H,z),(x1,H,z),(x1,H,z+.6),(x0,H,z+.6),'plaster',dens=.2) for z in(-d/2,d/2-.6)]
        else: b.quad((x0,H,-d/2),(x1,H,-d/2),(x1,H,d/2),(x0,H,d/2),'plaster',tint=(1.1,1.1,1.1),dens=.25)
    for z in np.linspace(-d/2,d/2,max(3,round(d/4))+1)[1:-1]: b.box(0,H-.42,z,w,.42,.2,'wood',(1.05,1.0,.92),r=.01,dens=.35)
    for g in c['signs']: 
        y=math.radians(g['yaw']); b.box(g['x'],g['y']-.32,g['z']-.0,g['w'],.64,.05,'plain',tuple(ac*.5),yaw=y,r=.01,dens=.5); b.decal('sign_'+g['text'],g['x']+math.sin(y)*.03,g['y'],g['z']+math.cos(y)*.03,min(g['w']*.8,.44*(DEC['sign_'+g['text']][2]-DEC['sign_'+g['text']][0])/(DEC['sign_'+g['text']][3]-DEC['sign_'+g['text']][1])),yaw=y)
# ------------------------------------------------------------------ baking and writing
def pack(F,size,pad=3):
    R=[f for f in F if f['bake']]; lo,hi=1.,400.; best=None
    def tr(k):
        it=sorted(((max(2,math.ceil(min(f['h']*f['d']*k,size*.96)))+2*pad,max(2,math.ceil(min(f['w']*f['d']*k,size*.96)))+2*pad,i) for i,f in enumerate(R)),key=lambda t:-min(t[0],t[1])); x=y=row=0; pos=[None]*len(R)
        for h,w,i in it:
            rot=h>w; a,bb=(h,w) if rot else (w,h)
            if x+a>size: y+=row; x=row=0
            row=max(row,bb)
            if y+bb>size: return None
            pos[i]=(x,y,a,bb,rot); x+=a
        return pos
    for _ in range(20):
        k=(lo+hi)/2; r=tr(k)
        if r: best,lo=r,k
        else: hi=k
    for f,q in zip(R,best):
        x,y,a,bb,rot=q; nv,nu=f['p'].shape[:2]; A,B=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv)); A,B=(B,A) if rot else (A,B); f['uv1']=np.stack([(x+pad+.5+A*(a-2*pad-1))/size,(y+pad+.5+B*(bb-2*pad-1))/size],2)
    Q=[f for f in R if f['p'].shape[:2]==(2,2)]; q0=np.array([f['p'][0,0] for f in Q]); qu=np.array([f['p'][0,1]-f['p'][0,0] for f in Q]); qv=np.array([f['p'][1,0]-f['p'][0,0] for f in Q]); qn=np.array([f['n'][0,0] for f in Q]); uu=(qu**2).sum(1); vv=(qv**2).sum(1)
    for f in F: # prints take the light of the surface they are on
        if f['m']!='decal': continue
        o=f['p'].reshape(-1,3).mean(0); r=o-q0; a=(r*qu).sum(1)/uu; e=(r*qv).sum(1)/vv; dist=np.abs((r*qn).sum(1)); ok=(a>-.02)&(a<1.02)&(e>-.02)&(e<1.02)&(qn@f['n'][0,0]>.8); g=int(np.argmin(np.where(ok,dist,9))); H=Q[g]; w=H['uv1']; r=f['p']-H['p'][0,0]; a=np.clip(r@qu[g]/uu[g],0,1)[...,None]; e=np.clip(r@qv[g]/vv[g],0,1)[...,None]; f['uv1']=(w[0,0]*(1-a)+w[0,1]*a)*(1-e)+(w[1,0]*(1-a)+w[1,1]*a)*e
    for i,f in enumerate(F): # roundings and caps borrow light from the nearest corner of a neighbour
        if 'uv1' in f: continue
        f['uv1']=np.zeros((*f['p'].shape[:2],2))
        if 'host' in f:
            near=[g for g in F[max(0,i-22):i] if g['bake']]
            if near:
                Z=f['p'].reshape(-1,3); g=min(near,key=lambda g:sum(np.linalg.norm(g['p']-q,axis=2).min() for q in Z)+(1e-4 if g['n'][0,0][1]<-.5 else 0)) # one neighbour for the whole strip, or it would be stretched across the map
                for ix in np.ndindex(f['p'].shape[:2]): q=f['p'][ix]; j=np.unravel_index(np.linalg.norm(g['p']-q,axis=2).argmin(),g['p'].shape[:2]); f['uv1'][ix]=g['uv1'][j]
    log(f'{len(R)} charts, {lo:.0f} texels a metre')
def mesh(F):
    P,N,U,L,C,E,T,M=[],[],[],[],[],[],[],[]; o=0
    for f in F:
        nv,nu=f['p'].shape[:2]; n=nv*nu; i=np.arange(n).reshape(nv,nu); a,bb,c,d=i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]; t=np.stack([np.stack([a,bb,c],-1),np.stack([a,c,d],-1)],-2).reshape(-1,3); P.append(f['p'].reshape(-1,3)); N.append(f['n'].reshape(-1,3)); U.append(f['uv'].reshape(-1,2)); L.append(f['uv1'].reshape(-1,2)); C.append(np.broadcast_to(f['t'],(n,3))); E.append(np.full(n,f['emit'])); T.append(t+o); M.append(np.full(len(t),KEYS.index(f['m']))); o+=n
    return [np.concatenate(q) for q in(P,N,U,L,C,E,T,M)]
B2=lambda p: np.stack([p[...,0],-p[...,2],p[...,1]],-1)
def bake(b,c,size,spp,name,src):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=spp; sc.cycles.use_denoising=False; sc.cycles.max_bounces=6; sc.cycles.diffuse_bounces=5; sc.cycles.caustics_reflective=sc.cycles.caustics_refractive=False; sc.cycles.sample_clamp_indirect=6; sc.world=bpy.data.worlds.new('w'); sc.world.color=(0,0,0)
    img=bpy.data.images.new('l',size,size,float_buffer=True,alpha=False); P,N,U,L,C,E,T,M=mesh([f for f in b.F if f['m'] not in('glass','decal')]); avg=json.load(open(f'{OUT}/../tex/mean.json')); mats=[]
    FT=Image.open(f'{OUT}/{name}_f.webp').convert('RGB') if os.path.exists(f'{OUT}/{name}_f.webp') else None
    def obj(sel,nm,target):
        me=bpy.data.meshes.new(nm); t=T[sel]; u,inv=np.unique(t,return_inverse=True); t=inv.reshape(-1,3); me.from_pydata(B2(P[u]).tolist(),[],t.tolist()); lp=t.reshape(-1); uv=me.uv_layers.new(name='l'); q=L[u][lp].copy(); q[:,1]=1-q[:,1]; uv.data.foreach_set('uv',q.astype('f').ravel()); uv0=me.uv_layers.new(name='m'); q=U[u][lp].copy(); q[:,1]=1-q[:,1]; uv0.data.foreach_set('uv',q.astype('f').ravel()); col=me.color_attributes.new('c','FLOAT_COLOR','CORNER'); mm=np.array([avg.get(KEYS[k],(1,1,1)) if KEYS[k] not in('floor','screen') else (1,1,1) for k in M[sel]]); base=lin(C[u][lp].clip(0,1.6).clip(0,1))*np.repeat(mm,3,0); e=E[u][lp]; cc=np.concatenate([np.where(e[:,None]>0,lin(C[u][lp].clip(0,1))*e[:,None],base),np.ones((len(lp),1))],1); col.data.foreach_set('color',cc.astype('f').ravel()); me.shade_smooth(); me.normals_split_custom_set(B2(N[u][lp]).tolist()); o=bpy.data.objects.new(nm,me); sc.collection.objects.link(o); m=bpy.data.materials.new(nm); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); out=nt.nodes.new('ShaderNodeOutputMaterial'); at=nt.nodes.new('ShaderNodeAttribute'); at.attribute_name='c'; src_=at.outputs[0]
        if nm in('floor','led'):
            im=nt.nodes.new('ShaderNodeTexImage'); im.image=bpy.data.images.load(f'{OUT}/{name}_f.webp' if nm=='floor' else f'{OUT}/../tex/led.webp'); uvn=nt.nodes.new('ShaderNodeUVMap'); uvn.uv_map='m'; nt.links.new(uvn.outputs[0],im.inputs[0]); mx=nt.nodes.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; nt.links.new(im.outputs[0],mx.inputs[6]); nt.links.new(at.outputs[0],mx.inputs[7]); src_=mx.outputs[2]
        if target=='emit': e=nt.nodes.new('ShaderNodeEmission'); nt.links.new(src_,e.inputs[0]); nt.links.new(e.outputs[0],out.inputs[0])
        else:
            s=nt.nodes.new('ShaderNodeBsdfDiffuse'); nt.links.new(src_,s.inputs[0]); nt.links.new(s.outputs[0],out.inputs[0]); tn=nt.nodes.new('ShaderNodeTexImage'); tn.image=img; un=nt.nodes.new('ShaderNodeUVMap'); un.uv_map='l'; nt.links.new(un.outputs[0],tn.inputs[0]); nt.nodes.active=tn
        me.materials.append(m); me.uv_layers.active=me.uv_layers['l']; return o
    em=E[T[:,0]]>0; fl=M==KEYS.index('floor'); baked=np.concatenate([np.full(sum((np.array(f['p'].shape[:2])-1).prod(keepdims=True))*2,f['bake']) for f in b.F if f['m'] not in('glass','decal')]); obs=[]
    w_=(~em)&(~fl)&baked; o1=obj(w_,'world','lit'); o2=obj(fl,'floor','lit'); [obj(em&(M==KEYS.index(k)),k,'emit') for k in('glow','led','screen') if (em&(M==KEYS.index(k))).any()]
    # decal light: bake them as a thin copy of the wall behind
    for i,(p,w,h,pw,col,aim) in enumerate(b.lights):
        d=bpy.data.lights.new('a','AREA'); d.shape='RECTANGLE'; d.size=w; d.size_y=h; d.energy=pw; d.color=lin(np.array(col)); o=bpy.data.objects.new('a',d); o.location=B2(p); from mathutils import Vector; o.rotation_euler=Vector(-B2(aim)).to_track_quat('Z','Y').to_euler(); sc.collection.objects.link(o); d.cycles.is_portal=False; o.visible_camera=False
    bk=sc.render.bake; bk.use_pass_color=False; bk.use_pass_direct=bk.use_pass_indirect=True; bk.margin=2; bk.use_clear=True
    for o in bpy.data.objects: o.select_set(o in(o1,o2))
    bpy.context.view_layer.objects.active=o1; log('baking',size,spp); bpy.ops.object.bake(type='DIFFUSE'); a=np.empty(size*size*4,'f'); img.pixels.foreach_get(a); A=a.reshape(size,size,4)[::-1,:,:3].copy(); log('baked, mean',A.mean(),'99%',np.percentile(A,99))
    A=clean(A,b.F,size)
    # what shiny things see
    cam=bpy.data.cameras.new('c'); cam.type='PANO'; cam.panorama_type='EQUIRECTANGULAR'; co=bpy.data.objects.new('c',cam); sp=c.get('eye') or [c['spawn'][0][0]*.55,1.9,c['spawn'][0][1]*.55]; co.location=B2(V(*sp)); co.rotation_euler=(math.pi/2,0,0); sc.collection.objects.link(co); sc.camera=co; sc.render.resolution_x,sc.render.resolution_y=256,128; sc.render.resolution_percentage=100; sc.cycles.samples=192; sc.cycles.use_denoising=True; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='HDR'; sc.render.filepath=os.path.abspath(f'{OUT}/{name}_e.hdr'); bpy.ops.render.render(write_still=True); log('reflections done')
    return A
def clean(A,F,size):
    try:
        import oidn; d=oidn.NewDevice(); oidn.CommitDevice(d); f=oidn.NewFilter(d,'RTLightmap'); src=np.ascontiguousarray(A,'f'); out=np.zeros_like(src); oidn.SetSharedFilterImage(f,'color',src,oidn.FORMAT_FLOAT3,size,size); oidn.SetSharedFilterImage(f,'output',out,oidn.FORMAT_FLOAT3,size,size); oidn.CommitFilter(f); oidn.ExecuteFilter(f); log('denoised',oidn.GetDeviceError(d)); assert out.max()>0; return out
    except Exception as e: log('no denoiser',repr(e)); return A
def grow(A,F,size): # push chart colours into the gaps so nothing dark bleeds in
    from scipy.ndimage import distance_transform_edt as edt
    m=np.zeros((size,size),bool)
    for f in F:
        if f['bake']: u=f['uv1'].reshape(-1,2)*size; x0,y0=np.floor(u.min(0)-.5).astype(int); x1,y1=np.ceil(u.max(0)+.5).astype(int); m[max(0,y0):y1,max(0,x0):x1]=True
    i=edt(~m,return_distances=False,return_indices=True); return A[i[0],i[1]]
if __name__=='__main__':
    plans,src,name=sys.argv[1:4]; size=int(sys.argv[4]) if len(sys.argv)>4 else 1024; spp=int(sys.argv[5]) if len(sys.argv)>5 else 48; c=json.load(open(f'{plans}/{name}.json')); b=Build(sum(map(ord,name))); props(b,c); h=c['hall']
    show(b,c,h=='neon') if h in('arena','neon') else factory(b,c) if h=='warehouse' else gym(b,c,h=='training'); pack(b.F,size); log('faces',len(b.F)); GEO=len(sys.argv)>6; A=None if GEO else bake(b,c,size,spp,name,src)
    # decals take the light found under them: nearest baked point facing the same way
    if GEO: q=open(f'{OUT}/{name}.bin','rb').read(); k=json.loads(q[4:4+struct.unpack('<I',q[:4])[0]])['k'] # shapes only, keeping the light
    else: A=grow(A,b.F,size); k=float(np.percentile(A.max(2)[A.max(2)>0],99.6)); enc=np.sqrt(np.clip(A/k,0,1)); Image.fromarray((enc*255+.5).astype('uint8')).save(f'{OUT}/{name}_l.webp','WEBP',quality=90,method=5)
    P,N,U,L,C,E,T,M=mesh(b.F); order=np.argsort(M,kind='stable'); T=T[order]; M=M[order]; groups=[[KEYS[i],int((M<i).sum()*3),int((M==i).sum()*3)] for i in range(len(KEYS)) if (M==i).any()]; n=len(P); assert n<4e9
    col=np.zeros((n,4),'u1'); col[:,:3]=np.round((C/1.6).clip(0,1)*255); col[:,3]=np.round((E/32).clip(0,1)**.5*255); nb=np.zeros((n,4),'i1'); nb[:,:3]=np.round(N/np.linalg.norm(N,axis=1,keepdims=True)*127); L2=np.round(L.clip(0,1)*65535).astype('<u2'); head=json.dumps(dict(nv=n,ni=len(T)*3,groups=groups,k=k,people=[[round(q,2) for q in p] for p in b.people],lamps=[[round(float(q),2) for q in(*l[0],l[1],l[2],*l[4],*l[5])] for l in b.lights if l[0][1]>4])).encode(); head+=b' '*((4-len(head)%4)%4)
    blob=struct.pack('<I',len(head))+head+P.astype('<f4').tobytes()+U.astype('<f4').tobytes()+nb.tobytes()+L2.tobytes()+col.tobytes()+T.astype('<u4').tobytes(); open(f'{OUT}/{name}.bin','wb').write(blob); log(name,n,'verts',len(T),'tris',len(blob)//1024,'KB; light',os.path.getsize(f'{OUT}/{name}_l.webp')//1024,'KB','max',round(k,2))
