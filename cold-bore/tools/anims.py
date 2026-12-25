# anims.py out.glb file.fbx[:name] ... -> one armature with every clip, kept bones only
import bpy,sys,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
B='/home/user/microsoft/microsoft-rocketbox/Assets/Animations/all_animations_max_motextr_'
KEEP=['Pelvis','Spine','Spine1','Spine2','Neck','Head']+[f'{s} {b}' for s in 'LR' for b in('Clavicle','UpperArm','Forearm','Hand','Finger0','Finger1','Finger11','Thigh','Calf','Foot','Toe0')]
KEEP={'Bip01 '+k for k in KEEP}
import json, numpy as np, math
ORDER=[k for k in (['Pelvis','Spine','Spine1','Spine2','Neck','Head']+[f'{s} {b}' for s in 'LR' for b in('Clavicle','UpperArm','Forearm','Hand','Finger0','Finger1','Finger11','Thigh','Calf','Foot','Toe0')])]
OUTD=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','a','people'); part=sys.argv[1]; clips={}; blob=[]; off=0
for a in sys.argv[2:]:
    f,n,*lim=a.split(':'); lim=float(lim[0]) if lim else 10; sub='xy/' if ('walk' in f or 'run' in f or 'cheer_02' in f) else 'static/'; p=B+sub+f+'.max.fbx'
    if not os.path.exists(p): p=B+'xyz/'+f+'.max.fbx'
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=p)
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; sc=bpy.context.scene; s,e=[int(x) for x in arm.animation_data.action.frame_range]; loco=sub=='xy/'; e=min(e,s+int(lim*30)); fr=list(range(s,e+1,2)); names={b.name for b in arm.pose.bones}; Q=np.zeros((len(fr),len(ORDER),4)); P=np.zeros((len(fr),3))
    for i,x in enumerate(fr):
        sc.frame_set(x); bpy.context.view_layer.update()
        for k,b in enumerate(ORDER):
            nm='Bip01 '+b
            if nm not in names: Q[i,k]=(1,0,0,0); continue
            pb=arm.pose.bones[nm]; q=pb.parent
            while q and q.name not in KEEP: q=q.parent
            m=(q.matrix.inverted()@pb.matrix) if q else (arm.matrix_world@pb.matrix); r=m.to_quaternion(); Q[i,k]=r
            if not q: P[i]=m.to_translation()
    for i in range(1,len(fr)): fl=(Q[i]*Q[i-1]).sum(1)<0; Q[i][fl]*=-1
    T=(e-s)/30; v=0
    if loco: d=P[-1]-P[0]; v=float(np.linalg.norm(d[:2])/T); P-=np.linspace(0,1,len(fr))[:,None]*np.array([d[0],d[1],0]); P[:,:2]-=P[:,:2].mean(0)
    else:  # close the loop
        k=min(8,len(fr)//4); w=np.linspace(0,1,k)[:,None]; P[-k:]=P[-k:]*(1-w)+P[:1]*w; q0=Q[:1]*np.where((Q[:1]*Q[-1:]).sum(2,keepdims=True)<0,-1,1); Q[-k:]=Q[-k:]*(1-w[:,:,None])+q0*w[:,:,None]; Q/=np.linalg.norm(Q,axis=2,keepdims=True); P[:,:2]-=P[0,:2]
    r=np.round(Q[...,[1,2,3,0]]*32767).astype('<i2').tobytes()+np.round(P*8000).astype('<i2').tobytes(); clips[n]=dict(o=off,n=len(fr),v=round(v,3)); blob.append(r); off+=len(r); print(n,len(fr),round(v,2),P[0].round(2),flush=True)
open(f'{OUTD}/anim_{part}.bin','wb').write(b''.join(blob)); json.dump(dict(bones=ORDER,fps=15,clips=clips),open(f'{OUTD}/anim_{part}.json','w'))
