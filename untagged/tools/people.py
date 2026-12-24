"""people.py SRC name[:flags] ... : Rocketbox avatar -> public/a/<id>.bin (skinned mesh on the standard joints), <id>_c.webp, <id>_n.webp, <id>_m.webp.
Clothing is turned into plain light cloth and marked in the mask (red shirt, green legs, blue shoes), so kits are painted on in the game.
flags: a number = hem height above the hip joints in cm, f flat shirt (hides prints), s has socks to whiten, t long trousers over the shoes, l long everything, c long sleeves, d dark skin"""
import bpy, sys, os, glob, json, struct, numpy as np
from PIL import Image, ImageFilter
from scipy.spatial.transform import Rotation as R
from scipy.ndimage import gaussian_filter as gf
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); import mocap as M
Image.MAX_IMAGE_PIXELS=None; SRC=sys.argv[1]; OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','public','a','people'); os.makedirs(OUT,exist_ok=True)
A=M.to_std(np.eye(3)); FJ=['LGrip','LTips','LThumb','RGrip','RTips','RThumb']; NJ=28; HIX=M.IX
def run(name,out,flags):
    bpy.ops.wm.read_factory_settings(use_empty=True); d=f'{SRC}/{name}'; bpy.ops.import_scene.fbx(filepath=f'{d}/Export/{name}.fbx')
    arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]; me=[o for o in bpy.data.objects if o.type=='MESH']
    for b in arm.pose.bones: b.matrix_basis.identity()
    bpy.context.view_layer.update(); W=np.array(arm.matrix_world); pos={b.name:A@(W@np.append(np.array(b.head_local),1))[:3] for b in arm.data.bones}
    P0=np.zeros((NJ,3)); 
    for k,v in M.BIP.items(): P0[M.IX[v]]=pos['Bip01 '+k]
    for s,o in(('L',22),('R',25)):
        g=lambda n:[pos[f'Bip01 {s} Finger{i}{n}'] for i in(1,2,3,4) if f'Bip01 {s} Finger{i}{n}' in pos]; P0[o]=np.mean(g(''),0); P0[o+1]=np.mean(g('1'),0); P0[o+2]=pos[f'Bip01 {s} Finger0']
    D=np.zeros((NJ,4)); D[:,3]=1
    for j,nm in enumerate(M.J):
        r=None
        if nm in M.NEXT: r=M.between(P0[M.IX[M.NEXT[nm]]]-P0[j],M.TDIR[nm])
        elif nm.endswith('Hand') or nm.endswith('Toe'): r=R.from_quat(D[j-1])
        elif nm.endswith('Foot'): q=P0[j+1]-P0[j]; r=M.between(np.array([q[0],0,q[2]]),M.Z)
        if r is not None: D[j]=r.as_quat()
    for k in range(3): D[22+k]=D[M.IX['LHand']]; D[25+k]=D[M.IX['RHand']]
    PAR=M.PAR+[M.IX['LHand'],22,M.IX['LHand'],M.IX['RHand'],25,M.IX['RHand']]; T=P0.copy()
    for j in range(1,NJ): p=PAR[j]; T[j]=T[p]+R.from_quat(D[p]).apply(P0[j]-P0[p])
    # weights -> standard joints
    def joint(n):
        n=n.replace('Bip01 ',''); 
        if n in M.BIP: return M.IX[M.BIP[n]]
        if 'Finger' in n:
            o=22 if n[0]=='L' else 25; f=n.split('Finger')[1]; return o+2 if f[0]=='0' else o+(1 if len(f)>1 else 0)
        return None
    tmap={}
    for b in arm.data.bones:
        q=b
        while q and joint(q.name) is None: q=q.parent
        tmap[b.name]=joint(q.name) if q else 0
    V=[];key={};I=[]; texs=glob.glob(f'{d}/Textures/*'); 
    def tex(m,k):
        m=m.split('.')[0].lower(); c=[t for t in texs if k in os.path.basename(t).lower() and m.split('_',1)[-1].split('_')[0] in os.path.basename(t).lower()]; return sorted(c,key=len)[0] if c else None
    SLOT={'body':(0,0,1024,1024),'head':(1024,0,1024,800),'opac':(1024,800,224,224)}; C=Image.new('RGBA',(2048,1024),(120,100,90,255)); N=Image.new('RGB',(2048,1024),(128,128,170)); done=set(); tris=[]
    for o in me:
        mesh=o.data; mesh.calc_loop_triangles(); mw=np.array(o.matrix_world); nm3=np.linalg.inv(mw[:3,:3]).T; names={g.index:g.name for g in o.vertex_groups}; uv=mesh.uv_layers[0].data; cn=mesh.corner_normals
        for t in mesh.loop_triangles:
            mn=o.data.materials[t.material_index].name.lower(); sl='head' if 'head' in mn else 'opac' if 'opac' in mn else 'body'
            if sl not in done:
                done.add(sl); c=tex(mn,'color'); n=tex(mn,'normal'); s=tex(mn,'specular'); x,y,w,h=SLOT[sl]; print('  ',mn,sl,[q and os.path.basename(q) for q in(c,n,s)])
                im=Image.open(c); im=im.convert('RGBA') if sl=='opac' else im.convert('RGB').convert('RGBA'); im=im.resize((w,h),Image.LANCZOS)
                if sl=='opac': q=np.asarray(im).astype(float); al=q[...,3:]/255; k=(q[...,:3]*al).sum((0,1))/max(al.sum(),1); q[...,:3]=q[...,:3]*(al>.15)+k*(al<=.15); im=Image.fromarray(q.astype('uint8'))
                C.paste(im,(x,y)); a=np.asarray(Image.open(n).convert('RGB').resize((w,h),Image.LANCZOS)).copy() if n else np.full((h,w,3),128,'uint8'); g=np.asarray(Image.open(s).convert('L').resize((w,h),Image.LANCZOS)).astype(float)/255 if s else np.full((h,w),.2); a[...,2]=((.9-.55*np.clip(g,0,1)**.8)*255).astype('uint8'); N.paste(Image.fromarray(a),(x,y))
            x,y,w,h=SLOT[sl]; idx=[]
            for li in t.loops:
                l=mesh.loops[li]; u,v=uv[li].uv; u-=np.floor(u) if u<-.001 or u>1.001 else 0; v-=np.floor(v) if v<-.001 or v>1.001 else 0; u=(x+u*w)/2048; v=(y+(1-v)*h)/1024; n=cn[li].vector; k=(o.name,l.vertex_index,round(u,4),round(v,4),round(n[0],1),round(n[1],1),round(n[2],1))
                if k not in key:
                    vt=mesh.vertices[l.vertex_index]; p=A@(mw@np.append(np.array(vt.co),1))[:3]; nn=A@(nm3@np.array(n)); nn/=np.linalg.norm(nn); ws={}
                    for g in vt.groups: j=tmap.get(names[g.group],0); ws[j]=ws.get(j,0)+g.weight
                    ws=sorted(ws.items(),key=lambda q:-q[1])[:4] or [(0,1)]; tot=sum(q[1] for q in ws); key[k]=len(V); V.append((p,nn,(u,v),[q[0] for q in ws]+[0]*(4-len(ws)),[q[1]/tot for q in ws]+[0]*(4-len(ws)),sl))
                idx.append(key[k])
            I+=idx; tris.append((sl,idx))
    # ---- which cloth is which: by the joints a triangle moves with, and by not being skin coloured
    from PIL import ImageDraw
    reg={k:Image.new('L',(2048,1024)) for k in('shirt','legs','shoes','sock','cuff')}; dr={k:ImageDraw.Draw(v) for k,v in reg.items()}
    def part(j): n=M.J[j] if j<22 else 'hand'; return 'shoes' if 'Foot' in n or 'Toe' in n else 'calf' if 'Calf' in n else 'legs' if 'Thigh' in n else 'pelvis' if n=='Hips' else 'hand' if 'Hand' in n or n=='hand' else 'fore' if 'Fore' in n else 'shirt'
    hipY=P0[0][1]; ankle=P0[M.IX['LFoot']][1]
    num=''.join(c for c in flags if c.isdigit()); hem=hipY+(int(num) if num else 2)/100; hs=np.zeros((1024,2048),bool); hl=np.zeros((1024,2048),bool)
    def hemmed(idx): # the hem is a level line round the body, drawn pixel by pixel
        P=np.array([(V[i][2][0]*2048,V[i][2][1]*1024) for i in idx]); yy=[V[i][0][1] for i in idx]; x0,y0=np.maximum(np.floor(P.min(0)).astype(int)-1,0); x1,y1=np.ceil(P.max(0)).astype(int)+2; gx,gy=np.meshgrid(np.arange(x0,min(x1,2048)),np.arange(y0,min(y1,1024))); T2=np.array([P[1]-P[0],P[2]-P[0]]).T; det=np.linalg.det(T2)
        if abs(det)<1e-6: return
        q=np.linalg.inv(T2)@np.stack([gx.ravel()-P[0][0],gy.ravel()-P[0][1]]); u,v=q; e=.8/max(abs(det)**.5,1); ins=(u>-e)&(v>-e)&(u+v<1+e); h=yy[0]+u*(yy[1]-yy[0])+v*(yy[2]-yy[0]); X=gx.ravel()[ins]; Y=gy.ravel()[ins]; up=h[ins]>hem; hs[Y[up],X[up]]=True; hl[Y[~up],X[~up]]=True
    for sl,idx in tris:
        if sl!='body': continue
        w={}; 
        for i in idx:
            for j,q in zip(V[i][3],V[i][4]): w[part(j)]=w.get(part(j),0)+q
        k=max(w,key=w.get); y=np.mean([V[i][0][1] for i in idx])
        if k=='pelvis' or (k in('shirt','legs') and abs(y-hem)<.09 and not any(M.J[j][1:] in('Fore','Hand') or j>21 for i in idx for j in V[i][3][:1])): hemmed(idx); continue
        if k=='hand': dr['cuff'].polygon([(V[i][2][0]*2048,V[i][2][1]*1024) for i in idx],fill=255,outline=255); continue
        if k=='fore': k='shirt'
        if k=='calf': k='sock' if 's' in flags else 'legs' if y>ankle+.05 or 'f' in flags and 0 else 'shoes'
        if k=='shoes' and y>ankle+(.0 if 't' in flags else .09) and 's' not in flags: k='legs'
        dr[k].polygon([(V[i][2][0]*2048,V[i][2][1]*1024) for i in idx],fill=255,outline=255)
    reg['shirt']=Image.fromarray(np.maximum(np.asarray(reg['shirt'])*~hl,hs*255).astype('uint8')); reg['legs']=Image.fromarray(np.maximum(np.asarray(reg['legs'])*~hs,hl*255).astype('uint8'))
    a=np.asarray(C)[...,:3].astype(float)/255; rgb2=lambda x:np.stack([x[...,0]-x[...,1],x[...,1]-x[...,2]],-1); lum=a@[.3,.59,.11]
    hx=a[430:560,1024+440:1024+580].reshape(-1,3); skin=np.median(hx,0); sc=rgb2(skin)/(skin@[.3,.59,.11]); ch=rgb2(a)/(lum[...,None]+.02); near=np.sqrt(((ch-sc)**2).sum(-1)); isskin=(near<(.34 if 'd' not in flags else .3))&(lum>.09 if 'd' not in flags else (lum>.05)); isskin&=np.abs(lum-skin@[.3,.59,.11])<.36
    isskin=gf(isskin.astype(float),2.2)>.5
    cuff=gf((np.asarray(reg['cuff'])>0)*(~isskin).astype(float),1.5)>.6
    if 't' in flags: isskin&=~(np.asarray(reg['legs'])>0)
    if 'l' in flags: isskin[:]=False  # long sleeves and trousers: nothing on the body is bare
    base=a.copy(); mk={}
    if 'l' in flags or 'c' in flags: reg['shirt']=Image.fromarray(np.maximum(np.asarray(reg['shirt']),cuff*255).astype('uint8'))
    for k,im in reg.items():
        m=np.asarray(im).astype(float)/255; m=np.where(isskin,0,m) if k!='shoes' else m; m=gf((gf(m,1.2)>.45).astype(float),.8); mk[k]=m
    nxy=(np.asarray(N).astype(float)/255)[...,:2]*2-1; fold=1-.34*np.clip(np.sqrt((nxy**2).sum(-1)),0,1)
    for k,lv in(('shirt',.86),('legs',.84),('sock',.9)):
        m=mk[k]; s=m>.5
        if not s.any(): continue
        if ('f' in flags and k=='shirt') or 's' in flags: sh=fold
        else:
            w=np.maximum(gf(s.astype(float),26),1e-3); med=gf(lum*s,26)/w; sh=np.clip(lum/(med+.02),.45,1.3); sh=(1+(sh-1)*(.75 if med[s].mean()>.25 else .4))*(.5+.5*fold)
        base=base*(1-m[...,None])+(lv*sh)[...,None]*m[...,None]
    m=mk['shoes']; s=m>.5; lo,hi=np.percentile(lum[s],[4,96]) if s.any() else (0,1); base=base*(1-m[...,None])+np.clip(.22+.7*(lum-lo)/(hi-lo+.01),.1,.95)[...,None]*m[...,None]
    al=np.asarray(C)[...,3:]; Image.fromarray(np.concatenate([(np.clip(base,0,1)*255).astype('uint8'),al],-1)).save(f'{OUT}/{out}_c.webp','WEBP',quality=88,method=5,exact=True); N.save(f'{OUT}/{out}_n.webp','WEBP',quality=84,method=5)
    Image.fromarray((np.stack([mk['shirt'],mk['legs'],mk['shoes']],-1)*255).astype('uint8')).resize((1024,512),Image.LANCZOS).crop((0,0,512,512)).save(f'{OUT}/{out}_m.webp','WEBP',quality=80)
    # where the middle of the back and chest sit on the texture, for the number
    nv=len(V); spots={}
    for nm,front,h in(('back',-1,.62),('chest',1,.62)):
        ty=P0[M.IX['Spine']][1]+(P0[M.IX['Neck']][1]-P0[M.IX['Spine']][1])*h; best=min((abs(v[0][0])*2+abs(v[0][1]-ty)*2+(0 if v[1][2]*front>.5 else 9),i) for i,v in enumerate(V) if v[5]=='body')[1]; b=V[best]; near=[v for v in V if v[5]=='body' and np.linalg.norm(v[0]-b[0])<.16 and v[1][2]*front>.35 and np.hypot(v[2][0]-b[2][0],(v[2][1]-b[2][1])/2)<.12]
        X=np.array([[v[0][0],v[0][1],1] for v in near]); Y=np.array([[v[2][0]*2048,v[2][1]*1024] for v in near]); m,*_=np.linalg.lstsq(X,Y,rcond=None); spots[nm]=[*(np.array([0,ty,1])@m).round(1).tolist(),*m[0].round(1).tolist(),*m[1].round(1).tolist()]
    head=dict(nv=nv,ni=len(I),bind=P0.round(5).tolist(),rest=T.round(5).tolist(),align=D.round(6).tolist(),parent=PAR,spots=spots,top=float(max(v[0][1] for v in V)))
    f=np.array([v[0] for v in V]); b=np.zeros((nv,4),'<i2'); b[:,:3]=np.round(f*10000); nb=np.zeros((nv,4),'i1'); nb[:,:3]=np.round(np.array([v[1] for v in V])*127); ub=np.round(np.clip([v[2] for v in V],0,1)*np.array(65535)).astype('<u2'); jb=np.array([v[3] for v in V],'u1'); wf=np.array([v[4] for v in V]); wb=np.round(wf*255).astype(int); wb[:,0]+=255-wb.sum(1); wb=wb.astype('u1')
    h=json.dumps(head).encode(); h+=b' '*((4-len(h)%4)%4); blob=struct.pack('<I',len(h))+h+b.tobytes()+nb.tobytes()+ub.tobytes()+jb.tobytes()+wb.tobytes()+np.array(I,'<u2').tobytes(); open(f'{OUT}/{out}.bin','wb').write(blob)
    print(out,name,nv,'verts',len(I)//3,'tris',len(blob)//1024,'KB height',round(head['top'],2),'spots',spots,'bare',[round(float(mk[k].mean()),3) for k in mk],flush=True)
for a in sys.argv[2:]: n,o,*f=a.split(':'); run(n,o,f[0] if f else '')
