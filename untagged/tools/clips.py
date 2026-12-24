"""clips.py SRC_DIR : cuts every move out of the recordings and writes public/a/moves.bin + moves.json.
loop  = one full stride, phase 0 left foot lands, 0.5 right foot lands, always 48 frames.
floor = hip height kept. air = hip height left to the game's own jump arc. climb = hips stored relative to the game's climb path."""
import sys, os, json, numpy as np
import mocap as M
from scipy.spatial.transform import Rotation as R, Slerp
from scipy.ndimage import gaussian_filter1d as gf
SRC=sys.argv[1]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','a')
sm=lambda t:(lambda t:t*t*(3-2*t))(np.clip(t,0,1))
def src(f):
    c=M.bvh(f'{SRC}/cmu/{f}.bvh') if f[0].isdigit() else M.glb(f'{SRC}/m2mx/{f}.glb')
    if f[0].isdigit(): c=M.cut(c,1/c['fps'],9e9)
    return M.resample(c,60)
def norm(c,yaw=None,settle=.25):
    """Face +Z, take the travel out, keep the small sway."""
    d=c['hip'][-1]-c['hip'][0]; h=M.heading(c); y=np.median(h) if yaw is None else yaw if yaw!='travel' else np.arctan2(d[0],d[2]); c=M.turn(c,-y); s=max(1,settle*c['fps']); p=c['hip'].copy()
    path=np.stack([gf(p[:,k],s,mode='nearest') for k in(0,2)],1) if len(p)>8 else p[:,[0,2]]; c=dict(c); c['hip']=p.copy(); c['hip'][:,[0,2]]-=path; return c
def loop(f,a,b,mir=0):
    c=M.mirror(src(f)) if mir else src(f); p=M.fk(c); h=gf(M.heading(c),12); L=M.IX['LFoot']; Rr=M.IX['RFoot']
    fw=lambda j:gf(((p[:,j]-p[:,0])*np.stack([np.sin(h),0*h,np.cos(h)],1)).sum(1),1.5); l,r=fw(L),fw(Rr); mx=lambda v:[i for i in range(1,len(v)-1) if v[i]==max(v[max(0,i-12):i+13]) and v[i]>.05]
    ls=[i for i in mx(l) if a*60<=i<=b*60]; rs=mx(r); best=None
    if len(ls)<2: print('   maxima',f,[x/60 for x in ls],[x/60 for x in rs],len(l)/60)
    for i in range(len(ls)-1):
        s,e=ls[i],ls[i+1]; mid=[x for x in rs if s<x<e]
        if not mid: continue
        cost=np.abs(p[s]-p[s,0]-(p[e]-p[e,0])).sum()
        if best is None or cost<best[0]: best=(cost,s,e,mid[0])
    if best is None: return loop(f,a,b,1) if not mir else sys.exit('no stride in '+f)
    cost,s,e,m=best; off=int(round((e-s)*.05)); s+=off; e+=off; m+=off; dur=(e-s)/60; path=c['hip'][e]-c['hip'][s]; sp=np.hypot(path[0],path[2])/dur; yaw=np.arctan2(path[0],path[2])
    c=M.turn(c,-yaw); hip=c['hip']; d=(hip[e]-hip[s])/(e-s); K=48; u=np.arange(K)/K; t=np.where(u<.5,s+(m-s)*u*2,m+(e-m)*(u-.5)*2)
    n=len(hip); ix=np.arange(n); q=[Slerp(ix,R.from_quat(c['G'][:,j])) for j in range(22)]
    def at(t): t=np.clip(t,0,n-1); return np.stack([x(t).as_quat() for x in q],1), np.stack([np.interp(t,ix,hip[:,k]-d[k]*(ix-s)) for k in range(3)],1)
    G,H=at(t); G2,H2=at(t-(e-s)); w=sm((u-.7)/.3)[:,None]; G2=np.where((G*G2).sum(-1,keepdims=True)<0,-G2,G2); G=G*(1-w[:,:,None])+G2*w[:,:,None]; G/=np.linalg.norm(G,axis=-1,keepdims=True); H=H*(1-w)+H2*w; H[:,[0,2]]-=H[:,[0,2]].mean(0)
    # face straight: take out the average pelvis twist
    y=R.from_quat(G[:,0]).as_euler('YXZ')[:,0].mean(); fixy=R.from_euler('y',-y); 
    print(f'   loop {f} {s/60:.2f}-{e/60:.2f} {dur:.2f}s speed {sp*.9:.2f} m/s, stride {sp*dur*.9:.2f} m, seam {cost:.2f}, twist {np.degrees(y):.0f}')
    G=np.stack([(fixy*R.from_quat(G[:,j])).as_quat() for j in range(22)],1); return dict(G=M.fix(G),hip=H,fps=60,dur=dur,speed=sp,loop=1)
def shot(f,a,b,mode='floor',yaw=None,settle=.25,mir=0,rise=0,x=1.):
    c=M.cut(src(f),a,b); c=norm(c,yaw,settle); c['hip']=c['hip'].copy()
    if mode=='air': c['hip'][:,1]=.985
    if mode=='climb': n=len(c['hip']); u=np.arange(n)/(n-1); y=c['hip'][:,1]; H=y[-1]-y[0] if not rise else rise; c['hip'][:,1]=y-y[-1]+.98-H*(sm(u/.8)-1); c['hip'][:,[0,2]]=0
    if mir: c=M.mirror(c)
    c['dur']=(len(c['G'])-1)/60/x; c['loop']=0; return c
def cyc(f,a,b,k=8,mode='floor'):  # a hold that repeats
    c=M.cut(src(f),a,b); c=norm(c,None,.4); G,H=c['G'],c['hip'].copy(); n=len(G)-k; w=sm(np.arange(k)/k)[:,None]
    g0=G[n:n+k]; g1=G[:k]; g0=np.where((g0*g1).sum(-1,keepdims=True)<0,-g0,g0); G=G[:n].copy(); G[:k]=g0*(1-w[:,:,None])+g1*w[:,:,None]; G/=np.linalg.norm(G,axis=-1,keepdims=True); h=H[:n].copy(); h[:k]=H[n:n+k]*(1-w)+H[:k]*w
    if mode=='air': h[:,1]=.985; h[:,[0,2]]=0
    return dict(G=M.fix(G),hip=h,fps=60,dur=n/60,loop=1)
def pong(f,a,b):  # breathe in and out
    c=M.cut(src(f),a,b); c=norm(c,None,.5); c=M.smooth(c,.05); i=np.concatenate([np.arange(len(c['G'])),np.arange(len(c['G'])-2,0,-1)]); return dict(G=M.fix(c['G'][i].copy()),hip=c['hip'][i],fps=60,dur=len(i)/60*1.3,loop=1)
C={}; FLAT='ready walk jog run sprint duck stand start stop plant shuffle split roll dive slideIn slide slideOut dodge win cheer pump taunt'.split()
def ground(c):  # the lowest a toe or ankle gets is the floor
    f=M.fk(c); lo=min(f[:,M.IX['LToe'],1].min(),f[:,M.IX['RToe'],1].min(),f[:,M.IX['LFoot'],1].min()-.09,f[:,M.IX['RFoot'],1].min()-.09); c['hip']=c['hip'].copy(); c['hip'][:,1]-=lo; return c
def add(n,c,flat=1):
    if flat and n in FLAT: ground(c)
    C[n]=c; print(f"{n:10s} {len(c['G']):4d} {c['dur']:.2f}s hipy {c['hip'][:,1].min():.2f}..{c['hip'][:,1].max():.2f}")
add('ready',pong('102_24',1.75,2.55)); add('walk',loop('35_01',.4,2.9)); add('jog',loop('09_01',0,1.24)); add('run',loop('16_55',.6,1.52)); add('sprint',loop('143_01',0,.84)); add('duck',loop('127_29',.3,1.3))
add('stand',cyc('idle-a',0,3)); add('start',shot('102_30',.34,1.0,yaw='travel')); add('stop',shot('127_05',.2,1.45,yaw=0.0)); add('plant',shot('127_05',.44,1.0,yaw=0.0)); add('shuffle',shot('102_24',.36,1.05)); add('split',shot('102_24',1.05,1.75))
add('leap',shot('127_21',.42,1.28,'air',yaw='travel')); add('bound',shot('49_04',1.13,1.92,'air',yaw='travel')); add('hop',shot('118_05',2.0,3.2,'air')); add('over',shot('127_25',.42,1.2,'air',yaw='travel')); add('hurdle',shot('127_27',.42,1.15,'air',yaw='travel'))
add('roll',shot('roll-rm',.58,1.3,yaw=0.0,x=1.25)); add('dive',shot('127_23',.3,1.95,yaw='travel'))
add('slideIn',shot('slide-start',0,.45,yaw=0.0,settle=9)); add('slide',cyc('slide',0,1.9,20)); add('slideOut',shot('slide-exit',.05,.5,yaw=0.0,settle=9))
add('step',shot('climbup-1m-rm',0,.65,'climb',yaw=0.0)); add('hang',cyc('ledge-hang',0,.55,10,'air')); add('pull',shot('ledge-climb-up',.1,2.9,'climb',yaw=0.0)); add('pole',cyc('climb-pipe',0,1.85,3,'air')); add('wallrun',cyc('wall-run',0,.72,3,'air'))
add('swing',cyc('rope-swing',0,2.02,3,'air')); add('dodge',shot('dodge-left-rm',0,.66,yaw=0.0)); add('win',shot('victory',.3,1.8,yaw=0.0)); add('cheer',cyc('cheer-two-arms',0,1.55,6)); add('pump',shot('victory-fist-pump',.5,2.3,yaw=0.0)); add('taunt',shot('insult',0,2.6,yaw=0.0)); add('fly',cyc('jump-air',.8,2.6,10,'air'))
meta={}; blob=b''
for n,c in C.items():
    Rj=[R.from_quat(c['G'][:,j]) for j in range(22)]; L=np.stack([Rj[j].as_quat() if M.PAR[j]<0 else (Rj[M.PAR[j]].inv()*Rj[j]).as_quat() for j in range(22)],1); L=M.fix(L.copy())
    meta[n]=dict(o=len(blob),n=len(L),dur=round(c['dur'],4),loop=c['loop'],v=round(float(c.get('speed',0)),3)); blob+=np.round(L*32767).astype('<i2').tobytes()+np.round(c['hip']*8192).astype('<i2').tobytes()
    while len(blob)%4: blob+=b'\0'
os.makedirs(OUT,exist_ok=True); open(OUT+'/moves.bin','wb').write(blob); json.dump(dict(joints=M.J,parent=M.PAR,clips=meta),open(OUT+'/moves.json','w')); print(len(blob)//1024,'KB')
import strip; strip.draw([(n,dict(c,hip=c['hip'])) for n,c in C.items()],sys.argv[2]) if len(sys.argv)>2 else None
