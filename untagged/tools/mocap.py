"""Reads motion capture from any source (BVH, glTF, Rocketbox FBX) onto one standard skeleton.

Standard skeleton: 22 joints in a T-pose, Y up, facing +Z, character's left is +X. A clip holds, per frame, each joint's
rotation away from the T-pose in character space (G) and the hip position with leg length = 1. Nothing depends on
how the source's bones were set up, so clips mix freely, can be mirrored, and fit any humanoid."""
import json, os, re, struct
import numpy as np
from scipy.spatial.transform import Rotation as R, Slerp

J = ['Hips','Spine','Chest','Upper','Neck','Head','LClav','LArm','LFore','LHand','RClav','RArm','RFore','RHand','LThigh','LCalf','LFoot','LToe','RThigh','RCalf','RFoot','RToe']
PAR = [-1,0,1,2,3,4,3,6,7,8,3,10,11,12,0,14,15,16,0,18,19,20]
IX = {n:i for i,n in enumerate(J)}
MIR = [IX[('R'+n[1:]) if n[0]=='L' and n[1].isupper() else ('L'+n[1:]) if n[0]=='R' and n[1].isupper() else n] for n in J]
X,Y,Z = np.eye(3)
TDIR = {**{s+k:(X if s=='L' else -X) for s in 'LR' for k in('Clav','Arm','Fore','Hand')}, **{s+k:-Y for s in 'LR' for k in('Thigh','Calf')}}
NEXT = {'LArm':'LFore','LFore':'LHand','RArm':'RFore','RFore':'RHand','LThigh':'LCalf','LCalf':'LFoot','RThigh':'RCalf','RCalf':'RFoot'}

def between(a,b):
    a=a/np.linalg.norm(a); b=b/np.linalg.norm(b); c=np.cross(a,b); s=np.linalg.norm(c); d=a@b
    return R.identity() if s<1e-8 else R.from_rotvec(c/s*np.arctan2(s,d))

def standardise(S, P, S0, P0, fps):
    """S,P: per frame world rotation (n,22,quat xyzw) and joint positions (n,22,3) in standard axes. S0,P0: the same at rest."""
    n=len(S); G=np.zeros((n,22,4)); D={}
    for j,nm in enumerate(J):
        if nm in NEXT: D[j]=between(P0[IX[NEXT[nm]]]-P0[j], TDIR[nm])
        elif nm.endswith('Hand'): D[j]=D[j-1]
        elif nm.endswith('Foot') and True:
            d=P0[j+1]-P0[j]; d=np.array([d[0],0,d[2]]); D[j]=between(d,Z)
        elif nm.endswith('Toe'): D[j]=D[j-1]
        else: D[j]=R.identity()
        G[:,j]=(R.from_quat(S[:,j])*R.from_quat(S0[j]).inv()*D[j].inv()).as_quat()
    leg=sum(np.linalg.norm(P0[IX[a]]-P0[IX[b]]) for a,b in(('LThigh','LCalf'),('LCalf','LFoot')))
    hip=P[:,0]/leg; 
    return dict(G=fix(G), hip=hip, fps=fps, ankle=P0[IX['LFoot']][1]/leg)

def fix(G):
    for i in range(1,len(G)):
        f=(G[i]*G[i-1]).sum(-1)<0; G[i][f]*=-1
    return G

BVH = dict(Hips='Hips',LowerBack='Spine',Spine='Chest',Spine1='Upper',Neck1='Neck',Head='Head',LeftShoulder='LClav',LeftArm='LArm',LeftForeArm='LFore',LeftHand='LHand',RightShoulder='RClav',RightArm='RArm',RightForeArm='RFore',RightHand='RHand',LeftUpLeg='LThigh',LeftLeg='LCalf',LeftFoot='LFoot',LeftToeBase='LToe',RightUpLeg='RThigh',RightLeg='RCalf',RightFoot='RFoot',RightToeBase='RToe')
def bvh(path):
    t=open(path,encoding='latin1').read().replace('\r',''); head,mot=t.split('MOTION')
    names,par,off,ch,st=[],[],[],[],[]
    end=False
    for l in head.split('\n'):
        w=l.split()
        if not w: continue
        if w[0] in('ROOT','JOINT'): names.append(w[1]); par.append(st[-1] if st else -1); off.append(None); ch.append([]); cur=len(names)-1; end=False
        elif w[0]=='End': end=True
        elif w[0]=='{': st.append(-2 if end else cur)
        elif w[0]=='}':
            st.pop(); end=False
        elif w[0]=='OFFSET' and not end: off[cur]=np.array([float(x) for x in w[1:4]])
        elif w[0]=='CHANNELS': ch[cur]=w[2:]
    lines=mot.strip().split('\n'); ft=float(lines[1].split()[-1]); M=np.array([[float(x) for x in l.split()] for l in lines[2:] if l.strip()])
    n=len(M); W=[None]*len(names); Pw=[None]*len(names); P0=[None]*len(names); c=0
    for i,nm in enumerate(names):
        T=np.tile(off[i],(n,1)); r=R.identity(n)
        for k in ch[i]:
            v=M[:,c]; c+=1
            if k.endswith('position'): T[:,'XYZ'.index(k[0])]=v if par[i]<0 else T[:,'XYZ'.index(k[0])]+v
            else: r=r*R.from_euler(k[0].lower(),v[:,None],degrees=True)
        p=par[i]
        if p<0: W[i]=r; Pw[i]=T; P0[i]=np.zeros(3)
        else: W[i]=W[p]*r; Pw[i]=Pw[p]+W[p].apply(T); P0[i]=P0[p]+off[i]
    S=np.zeros((n,22,4)); P=np.zeros((n,22,3)); S0=np.tile([0,0,0,1.],(22,1)); PP=np.zeros((22,3))
    for i,nm in enumerate(names):
        if nm in BVH: j=IX[BVH[nm]]; S[:,j]=W[i].as_quat(); P[:,j]=Pw[i]; PP[j]=P0[i]
    PP-=np.array([0,PP[:,1].min(),0])
    c=standardise(S,P,S0,PP,1/ft)
    return c

UE = dict(pelvis='Hips',spine_01='Spine',spine_02='Chest',spine_03='Upper',neck_01='Neck',head='Head',clavicle_l='LClav',upperarm_l='LArm',lowerarm_l='LFore',hand_l='LHand',thigh_l='LThigh',calf_l='LCalf',foot_l='LFoot',ball_l='LToe',clavicle_r='RClav',upperarm_r='RArm',lowerarm_r='RFore',hand_r='RHand',thigh_r='RThigh',calf_r='RCalf',foot_r='RFoot',ball_r='RToe')
def glb(path, names=UE, clip=0, fps=60, fix_axes=None):
    d=open(path,'rb').read(); n=struct.unpack('<I',d[12:16])[0]; g=json.loads(d[20:20+n]); b=d[28+n:]
    def acc(i):
        a=g['accessors'][i]; v=g['bufferViews'][a['bufferView']]; k={'SCALAR':1,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
        o=v.get('byteOffset',0)+a.get('byteOffset',0); t={5126:'<f4',5122:'<i2',5120:'i1',5123:'<u2',5121:'u1'}[a['componentType']]; z=np.dtype(t).itemsize; st=v.get('byteStride') or z*k
        r=np.ndarray((a['count'],k),t,b,o,(st,z)).astype(float); return r/{5122:32767,5120:127,5123:65535,5121:255}[a['componentType']] if a['componentType']!=5126 else r
    N=g['nodes']; par=[-1]*len(N)
    for i,x in enumerate(N):
        for c in x.get('children',[]): par[c]=i
    order=[]; 
    def walk(i): order.append(i); [walk(c) for c in N[i].get('children',[])]
    [walk(i) for i in range(len(N)) if par[i]<0]
    a=g['animations'][clip] if isinstance(clip,int) else next(x for x in g['animations'] if x['name']==clip); tr={}; T1=0
    for c in a['channels']:
        s=a['samplers'][c['sampler']]; t=acc(s['input'])[:,0]; tr[(c['target']['node'],c['target']['path'])]=(t,acc(s['output'])); T1=max(T1,t[-1])
    m=max(2,int(round(T1*fps))+1); ts=np.arange(m)/fps
    def world(sample):
        W={};P={}; L=len(ts) if sample else 1
        for i in order:
            x=N[i]; q=np.tile(x.get('rotation',[0,0,0,1]),(L,1)).astype(float); p=np.tile(x.get('translation',[0,0,0]),(L,1)).astype(float)
            if sample:
                if (i,'rotation') in tr:
                    t,v=tr[(i,'rotation')]; q=Slerp(t,R.from_quat(v))(np.clip(ts,t[0],t[-1])).as_quat() if len(t)>1 else np.tile(v[0],(L,1))
                if (i,'translation') in tr:
                    t,v=tr[(i,'translation')]; p=np.stack([np.interp(ts,t,v[:,k]) for k in range(3)],1)
            r=R.from_quat(q)
            if par[i]<0: W[i]=r; P[i]=p
            else: W[i]=W[par[i]]*r; P[i]=P[par[i]]+W[par[i]].apply(p)
        return W,P
    # the rest pose of these files is the glTF node transforms when un-animated
    W0,P0=world(False); W1,P1=world(True)
    S=np.zeros((m,22,4)); P=np.zeros((m,22,3)); S0=np.zeros((22,4)); PP=np.zeros((22,3))
    for i,x in enumerate(N):
        if x.get('name') in names:
            j=IX[names[x['name']]]; S[:,j]=W1[i].as_quat(); P[:,j]=P1[i]; S0[j]=W0[i].as_quat()[0]; PP[j]=P0[i][0]
    c=standardise(S,P,S0,PP,fps); c['name']=a['name']; return c

BIP={'Pelvis':'Hips','Spine':'Spine','Spine1':'Chest','Spine2':'Upper','Neck':'Neck','Head':'Head',**{f'{s} {a}':s+b for s in 'LR' for a,b in(('Clavicle','Clav'),('UpperArm','Arm'),('Forearm','Fore'),('Hand','Hand'),('Thigh','Thigh'),('Calf','Calf'),('Foot','Foot'),('Toe0','Toe'))}}
def to_std(m):  # Blender world (Z up, facing -Y) -> Y up, facing +Z
    return np.array([[1,0,0],[0,0,1],[0,-1,0]])@m
def fbx(path, avatar):
    """Rocketbox: rest pose from an avatar file, motion from an animation file (same Biped)."""
    import bpy
    def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); return [o for o in bpy.data.objects if o.type=='ARMATURE'][0]
    A=to_std(np.eye(3))
    def grab(arm):
        S=np.zeros((22,4)); P=np.zeros((22,3)); W=np.array(arm.matrix_world)
        for k,v in BIP.items():
            b=arm.pose.bones['Bip01 '+k]; m=W@np.array(b.matrix); r=m[:3,:3]/np.linalg.norm(m[:3,:3],axis=0); S[IX[v]]=R.from_matrix(A@r).as_quat(); P[IX[v]]=A@m[:3,3]
        return S,P
    arm=load(avatar)
    for b in arm.pose.bones: b.matrix_basis.identity()
    bpy.context.view_layer.update(); S0,P0=grab(arm)
    arm=load(path); sc=bpy.context.scene; s,e=[int(x) for x in arm.animation_data.action.frame_range]; Ss=[];Ps=[]
    for f in range(s,e+1): sc.frame_set(f); a,b=grab(arm); Ss.append(a); Ps.append(b)
    return standardise(np.array(Ss),np.array(Ps),S0,P0,30)

# ---------- shaping
OFF=np.array([[0,1.0,0],[0,.12,-.01],[0,.15,-.01],[0,.15,0],[0,.18,0],[0,.10,.02],[.06,.12,0],[.14,0,0],[.31,0,0],[.29,0,0],[-.06,.12,0],[-.14,0,0],[-.31,0,0],[-.29,0,0],[.11,-.06,0],[0,-.5,0],[0,-.5,0],[0,-.09,.16],[-.11,-.06,0],[0,-.5,0],[0,-.5,0],[0,-.09,.16]])
def fk(c):
    n=len(c['G']); P=np.zeros((n,22,3)); P[:,0]=c['hip']
    Rj=[R.from_quat(c['G'][:,j]) for j in range(22)]
    for j in range(1,22): P[:,j]=P[:,PAR[j]]+Rj[PAR[j]].apply(OFF[j])
    return P
def resample(c,fps):
    n=len(c['G']); t=np.arange(n)/c['fps']; m=int(round(t[-1]*fps))+1; ts=np.minimum(np.arange(m)/fps,t[-1])
    return dict(c,G=fix(np.stack([Slerp(t,R.from_quat(c['G'][:,j]))(ts).as_quat() for j in range(22)],1)),hip=np.stack([np.interp(ts,t,c['hip'][:,k]) for k in range(3)],1),fps=fps)
def cut(c,a,b): f=c['fps']; i,j=int(round(a*f)),int(round(b*f))+1; return dict(c,G=c['G'][i:j].copy(),hip=c['hip'][i:j].copy())
def turn(c,yaw):
    r=R.from_euler('y',yaw); return dict(c,G=np.stack([(r*R.from_quat(c['G'][:,j])).as_quat() for j in range(22)],1),hip=r.apply(c['hip']))
def mirror(c):
    G=c['G'][:,MIR]*np.array([1,-1,-1,1]); return dict(c,G=fix(G.copy()),hip=c['hip']*np.array([-1,1,1]))
def smooth(c,s):
    from scipy.ndimage import gaussian_filter1d as g
    G=g(c['G'],s*c['fps'],axis=0,mode='nearest'); return dict(c,G=G/np.linalg.norm(G,axis=-1,keepdims=True),hip=g(c['hip'],s*c['fps'],axis=0,mode='nearest'))
def heading(c): f=R.from_quat(c['G'][:,0]).apply(Z); return np.unwrap(np.arctan2(f[:,0],f[:,2]))
