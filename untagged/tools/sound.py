"""sound.py SRCDIR : crowd, wood and steel recordings (CC0) cut down and layered into public/a/snd/*.ogg. SRC=list prints lengths."""
import sys,os,subprocess,numpy as np
from scipy.signal import butter,sosfilt,resample
S=sys.argv[1]; O=os.path.dirname(os.path.abspath(__file__))+'/../public/a/snd/'; os.makedirs(O,exist_ok=True); R=44100; rng=np.random.default_rng(5)
def rd(f,ch=1): return np.frombuffer(subprocess.run(['ffmpeg','-v','error','-i',f'{S}/{f}','-f','f32le','-ac',str(ch),'-ar',str(R),'-'],capture_output=True,check=True).stdout,np.float32).reshape(-1,ch).astype(float)
def wr(n,a,q=4,br=None,pk=.89): a=np.asarray(a); a=a/np.abs(a).max()*pk; subprocess.run(['ffmpeg','-v','error','-y','-f','f32le','-ac',str(a.shape[1]),'-ar',str(R),'-i','-','-c:a','libvorbis','-q:a',str(q),O+n+'.ogg'],input=a.astype('f').tobytes(),check=True)
def flt(a,k,f): return sosfilt(butter(2,f,k,fs=R,output='sos'),a,axis=0)
def rate(a,r): return resample(a,int(len(a)/r),axis=0)
def trim(a,th=.02): e=np.abs(a).max(1); i=np.argmax(e>th*e.max()); j=len(e)-np.argmax(e[::-1]>th*e.max()); return a[max(0,i-40):j]
if len(sys.argv)>2:
    for f in sys.argv[2:]: a=trim(rd(f)); F=np.abs(np.fft.rfft(a[:,0])); fr=np.fft.rfftfreq(len(a),1/R); e=np.abs(a[:,0]); print(f,round(len(a)/R,2),'s centroid',int((F*fr).sum()/F.sum()),'peaks',int((np.diff((np.convolve(e,np.ones(900)/900,'same')>.2*e.max()*.4).astype(int))==1).sum()))
    sys.exit()
sh=rd('crowd_shouting_0.ogg',2); cl=rd('applause-clapping-church-crowd-immersive.wav',2)
def layers(n,secs,lo,hi,src):
    out=np.zeros((int(secs*R),2))
    for i in range(n): r=rng.uniform(lo,hi); a=rate(src,r); 
    # each layer is the same crowd from another seat: other pitch, other moment, other side
    for i in range(n):
        r=rng.uniform(lo,hi); a=rate(src,r); k=int(rng.uniform(0,len(a))); a=np.roll(a,k,0); a=np.concatenate([a]*(len(out)//len(a)+1))[:len(out)]; p=rng.uniform(.25,.75); out+=np.stack([a[:,0]*(1-p),a[:,1]*p],1)*rng.uniform(.6,1)
    return out
X=int(1.5*R); b=layers(7,15.5,.78,1.08,sh); b=flt(flt(b,'low',2600),'high',140); w=np.linspace(0,1,X)[:,None]; b[:X]=b[:X]*np.sqrt(w)+b[-X:]*np.sqrt(1-w); wr('crowd',b[:-X],3)
t=np.arange(int(4.6*R))/R; env=(1-np.exp(-t/.16))*np.exp(-np.maximum(0,t-1.1)/1.15); r=layers(12,4.6,.9,1.35,sh); r=flt(r,'high',220); c=layers(3,4.6,.95,1.1,cl); r=r/np.abs(r).max()+c/np.abs(c).max()*.45*np.minimum(1,t/1.2)[:,None]; r=np.tanh(r*1.6); wr('roar',r*env[:,None],4)
t=np.arange(int(2.2*R))/R; g=layers(9,2.2,.62,.85,sh); g=flt(g,'low',1500); env=(1-np.exp(-t/.12))*np.exp(-np.maximum(0,t-.5)/.5); wr('ooh',g*env[:,None],3)
c=layers(3,6,.96,1.06,cl); t=np.arange(len(c))/R; wr('clap',c*(np.minimum(1,t/.4)*np.minimum(1,(6-t)/2.5))[:,None],3)
def hit(n,f,secs,k=None,fr=0,r=1):
    a=trim(rd(f)); a=rate(a,r); i=int(np.argmax(np.abs(a[:,0])>.3*np.abs(a).max())); a=a[max(0,i-60):][:int(secs*R)]; a=a*np.minimum(1,np.linspace(len(a)/R/.05,0,len(a)))[:,None]; a=flt(a,k,fr) if k else a; wr(n,a,4)
for i,f in enumerate(['wm/wood_hit_01.ogg','wm/wood_hit_03.ogg','wm/wood_hit_05.ogg','wm/wood_hit_07.ogg']): hit(f'wood{i}',f,.35,'low',3200,.8)
for i,f in enumerate(['wm/metal_hit_01.ogg','wm/metal_hit_03.ogg','wm/metal_hit_05.ogg']): hit(f'steel{i}',f,.5,'low',5200)
for i,f in enumerate(['wm/wood_slam_01.ogg','wm/wood_slam_03.ogg']): hit(f'slam{i}',f,.5,'low',2600,.85)
print(sum(os.path.getsize(O+f) for f in os.listdir(O))//1024,'KB')
