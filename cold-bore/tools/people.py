# people.py avatar_dir[:lod0tris] ... : Rocketbox avatar -> <name>.glb (28 bones, 3 LODs) + one colour and one normal/roughness atlas
import bpy,sys,os,glob,re
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
A='/home/user/microsoft/microsoft-rocketbox/Assets/Avatars/'
KEEP=['Pelvis','Spine','Spine1','Spine2','Neck','Head']+[f'{s} {b}' for s in 'LR' for b in('Clavicle','UpperArm','Forearm','Hand','Finger0','Finger1','Finger11','Thigh','Calf','Foot','Toe0')]
KEEP={'Bip01 '+k for k in KEEP}
def finger(n):
    m=re.match(r'(Bip01 [LR] Finger)(\d)(\d?)$',n)
    if not m: return None
    if m[2]=='0': return m[1]+'0'
    return m[1]+('11' if m[3] else '1')
def run(path,out,tris):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    name=os.path.basename(path); bpy.ops.import_scene.fbx(filepath=f'{path}/Export/{name}.fbx')
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; me=[o for o in bpy.data.objects if o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in me: o.select_set(True)
    bpy.context.view_layer.objects.active=me[0]
    if len(me)>1: bpy.ops.object.join()
    ob=me[0]
    for a in list(bpy.data.actions): bpy.data.actions.remove(a)
    # ---- merge weights of dropped bones
    bones=arm.data.bones; target={}
    for b in bones:
        t=finger(b.name)
        if t is None or t not in bones:
            p=b
            while p and p.name not in KEEP: p=p.parent
            t=p.name if p else 'Bip01 Pelvis'
        target[b.name]=t
    names={g.index:g.name for g in ob.vertex_groups}; W=[]
    for v in ob.data.vertices:
        w={}
        for g in v.groups:
            t=target.get(names[g.group],'Bip01 Pelvis'); w[t]=w.get(t,0)+g.weight
        W.append(w)
    ob.vertex_groups.clear(); G={k:ob.vertex_groups.new(name=k) for k in sorted(set(target.values()))}
    for i,w in enumerate(W):
        for k,x in w.items():
            if x>0: G[k].add([i],x,'REPLACE')
    bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT')
    for b in [b.name for b in arm.data.edit_bones if b.name not in KEEP]: arm.data.edit_bones.remove(arm.data.edit_bones[b])
    bpy.ops.object.mode_set(mode='OBJECT')
    # ---- atlas
    tex=[t for t in glob.glob(f'{path}/Textures/*.tga')]
    def find(mat,kind):
        k=mat.split('.')[0].lower(); part=k.split('_',1)[1] if '_' in k else k
        c=[t for t in tex if part in os.path.basename(t).lower() and kind in os.path.basename(t).lower() and 'wr' not in os.path.basename(t).lower()]
        return sorted(c,key=len)[0] if c else None
    mats=[m.name for m in ob.data.materials]; others=[m for m in mats if not re.search('body|head$|head_|opac|_head',m)]
    slots={}; W0,H0=2048,1024; many=len(mats)>3
    rest=[(1024,512,512,512),(1536,512,512,512),(1536,0,512,512),(1536,512,256,256)] if many else [(1792,0,256,256),(1024,768,256,256)]
    for i,m in enumerate(mats):
        l=m.lower(); hd=(1024,0,512,512) if many else (1024,0,768,768)
        slots[i]=(0,0,1024,1024) if 'body' in l and (0,0,1024,1024) not in slots.values() else hd if 'head' in l and hd not in slots.values() else rest.pop(0)
    wide=W0; C=Image.new('RGBA',(wide,1024),(90,90,90,255)); N=Image.new('RGB',(wide,1024),(128,128,200))
    import numpy as np
    for i,r in slots.items():
        c=find(mats[i],'color'); n=find(mats[i],'normal'); s=find(mats[i],'specular')
        if not c: print('   no colour for',name,mats[i])
        if c:
            im=Image.open(c); op='opac' in mats[i].lower(); im=im.convert('RGBA') if op else im.convert('RGB').convert('RGBA'); im=im.resize(r[2:],Image.LANCZOS)
            if op:  # bleed colour under the cut-out edge
                q=np.asarray(im).astype(float); al=q[...,3:]/255; k=(q[...,:3]*al).sum((0,1))/max(al.sum(),1); q[...,:3]=q[...,:3]*(al>.15)+k*(al<=.15); im=Image.fromarray(q.astype('uint8'))
            C.paste(im,r[:2])
        nm=np.asarray(Image.open(n).convert('RGB').resize(r[2:],Image.LANCZOS)).copy() if n else np.full((r[3],r[2],3),(128,128,255),'uint8')
        sp=np.asarray(Image.open(s).convert('L').resize(r[2:],Image.LANCZOS)).astype(float)/255 if s else np.full((r[3],r[2]),.2)
        nm[...,2]=((.92-.62*np.clip(sp,0,1)**.8)*255).astype('uint8'); N.paste(Image.fromarray(nm),r[:2])
    uv=ob.data.uv_layers[0].data; out_of=0
    for p in ob.data.polygons:
        x,y,w,h=slots[p.material_index]
        for l in p.loop_indices:
            u,v=uv[l].uv
            if u<-.01 or u>1.01 or v<-.01 or v>1.01: out_of+=1
            u-=__import__('math').floor(u) if u<-.001 or u>1.001 else 0; v-=__import__('math').floor(v) if v<-.001 or v>1.001 else 0
            uv[l].uv=((x+u*w)/wide,1-(y+(1-v)*h)/1024)
        p.material_index=0
    ob.data.materials.clear()
    art=out+'/../../../art/people'; os.makedirs(art,exist_ok=True); C.save(f'{art}/{name}_c.webp','WEBP',quality=84,method=5,exact=True); N.save(f'{art}/{name}_n.webp','WEBP',quality=80,method=5)
    full=sum(len(p.vertices)-2 for p in ob.data.polygons); ob.name=ob.data.name='lod0'
    def dec(o,t):
        r=t/full
        if r<1:
            d=o.modifiers.new('d','DECIMATE'); d.ratio=r; d.use_collapse_triangulate=True
            while o.modifiers[0]!=d: bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_move_up(modifier='d')
            bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='d')
    l1=ob.copy(); l1.data=ob.data.copy(); l1.name=l1.data.name='lod1'; bpy.context.collection.objects.link(l1)
    l2=ob.copy(); l2.data=ob.data.copy(); l2.name=l2.data.name='lod2'; bpy.context.collection.objects.link(l2)
    dec(ob,tris); dec(l1,2400); dec(l2,650)
    for o in list(bpy.data.objects):
        if o.type=='EMPTY': bpy.data.objects.remove(o)
    f=f'{out}/{name}.glb'
    bpy.ops.export_scene.gltf(filepath=f,export_format='GLB',export_materials='NONE',export_animations=False,export_skins=True,export_def_bones=False,export_all_influences=False,export_tangents=False)
    print(name,full,'->',tris,'oob',out_of,os.path.getsize(f)//1024,'KB',flush=True)
out=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','a','people'); os.makedirs(out,exist_ok=True)
for a in sys.argv[1:]:
    p,*t=a.split(':'); os.path.exists(f'{out}/{os.path.basename(p)}.glb') or run(A+p,out,int(t[0]) if t else 9000)
