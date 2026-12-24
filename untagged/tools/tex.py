"""tex.py SRCDIR FONTDIR PLANDIR : scanned textures, prints, advert boards and court floors -> public/a/tex and public/a/arena/<id>_f.webp"""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
from scipy.ndimage import gaussian_filter as gf
S,FD,PL=sys.argv[1:4]; H=os.path.dirname(os.path.abspath(__file__)); O=H+'/../public/a/tex/'; AR=H+'/../public/a/arena/'; os.makedirs(O,exist_ok=True); os.makedirs(AR,exist_ok=True); rng=np.random.default_rng(3); font=lambda w,s: ImageFont.truetype(f'{FD}/{w}.ttf',s)
lin=lambda c: np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
PH=lambda i:(f'{S}/ph/tex/{i}/d.jpg',f'{S}/ph/tex/{i}/n.jpg',f'{S}/ph/tex/{i}/r.jpg'); AC=lambda i:tuple(f'{S}/acg/{i}/{i}_1K-JPG_{k}.jpg' for k in('Color','NormalGL','Roughness'))
#        source, size, mode (keep colour or neutral), target brightness, contrast, roughness shift, bump
T=dict(ply=(PH('plywood'),1024,'birch',.62,1.0,.0,1),plyp=(PH('plywood'),512,'grey',.97,.35,-.12,.7),concrete=(PH('concrete_floor_worn_001'),1024,'grey',.5,1.5,-.18,1),brick=(PH('brick_wall_006'),1024,'keep',.4,1,0,1),shutter=(PH('painted_metal_shutter'),512,'grey',.85,1,-.1,1),foam=(PH('leather_white'),512,'grey',.97,.5,-.12,.8),rubber=(AC('Rubber004'),512,'grey',.6,1,0,1),wood=(AC('WoodFloor051'),1024,'keep',.62,1,-.15,1),planks=(PH('wood_planks'),512,'keep',.5,1,0,1),grate=(PH('metal_plate'),512,'grey',.45,.8,-.2,1),plaster=(PH('painted_plaster_wall'),512,'grey',.86,.6,0,1),fabric=(AC('Fabric026'),512,'grey',.75,.7,.1,1),steel=(PH('leather_white'),256,'flat',1,0,-.35,.25),plain=(PH('leather_white'),256,'flat',1,0,-.1,.15))
mean={}
for k,((c,n,r),sz,mode,lv,con,rs,bump) in T.items():
    a=np.asarray(Image.open(c).convert('RGB').resize((sz,sz),Image.LANCZOS)).astype(float)/255; l=a@[.3,.59,.11]; m=l.mean()
    if mode=='flat': a=np.ones_like(a)
    elif mode=='grey': g=np.clip(lv*(1+(l/m-1)*con),0,1); a=np.stack([g]*3,-1)
    elif mode=='birch': g=1+(l/m-1)*1.0; a=np.clip(np.stack([.80*g,.655*g**1.15,.465*g**1.35],-1),0,1)
    else: a=np.clip(a*(lv/m),0,1)
    N=np.asarray(Image.open(n).convert('RGB').resize((sz,sz),Image.LANCZOS)).astype(float)/255; q=np.asarray(Image.open(r).convert('L').resize((sz,sz),Image.LANCZOS)).astype(float)/255; o=np.stack([(N[...,0]-.5)*bump+.5,(N[...,1]-.5)*bump+.5,np.clip(q+rs,.12,1)],-1)
    Image.fromarray((a*255).astype('uint8')).save(O+k+'_c.webp','WEBP',quality=86,method=6); Image.fromarray((o*255).astype('uint8')).save(O+k+'_n.webp','WEBP',quality=88,method=6); mean[k]=[round(float(x),3) for x in lin(a).mean((0,1))]
json.dump(mean,open(O+'mean.json','w'))
# ---- prints: white with alpha, tinted in the game (scuffs and hazard stripes keep their own colour)
W=2048; D=Image.new('RGBA',(W,1024),(255,255,255,0)); d=ImageDraw.Draw(D); loc={}
def text(t,x,y,h,w='BlackItalic',nm=None,col=(255,255,255,255)):
    f=font(w,h); q=d.textbbox((x,y),t,font=f); d.text((x-(q[0]-x),y-(q[1]-y)),t,font=f,fill=col); q=(x,y,x+q[2]-q[0],y+q[3]-q[1]); nm and loc.__setitem__(nm,[(q[0]-3)/W,(q[1]-3)/1024,(q[2]+3)/W,(q[3]+3)/1024]); return q
q=text('UNTAGGED',20,20,250,nm='big'); q=text('UNTAGGED',1180,20,170,nm='logo'); d.rectangle((1180,q[3]+12,q[2],q[3]+24),fill=(255,255,255,255)); loc['logo'][3]=(q[3]+27)/1024
x=1180;y=230
d.polygon([(x,y+100),(x+60,y),(x+120,y),(x+60,y+100)],fill=(255,)*4); d.polygon([(x+80,y+100),(x+140,y),(x+200,y),(x+140,y+100)],fill=(255,)*4); text('UT',x+215,y+4,120); loc['mark']=[(x-3)/W,(y-3)/1024,(x+330)/W,(y+108)/1024]
for i,t in enumerate(['VAULT','SLIDE','POLES','SWING','CLIMB','KICK']): text(t,20+(i%3)*380,280+(i//3)*150,150,'Bold','sign_'+t)
x0,y0=1600,240; 
for i in range(-1,9): d.polygon([(x0+i*50,y0+70),(x0+i*50+25,y0+70),(x0+i*50+60,y0),(x0+i*50+35,y0)],fill=(225,170,25,255))
D.paste((255,255,255,0),(1560,230,1600,320)); D.paste((255,255,255,0),(1990,230,2048,320)); loc['chev']=[1602/W,241/1024,1988/W,309/1024]
A=np.asarray(D).copy()
for i in range(3): # shoe rubber on wood and vinyl
    w,h=520,300; m=np.zeros((h,w))
    for _ in range(9+i*5): im=Image.new('L',(w,h)); e=ImageDraw.Draw(im); a=rng.normal(0,.35); cx,cy=rng.uniform(.25,.75)*w,rng.uniform(.25,.75)*h; L=rng.uniform(40,170); pts=[(cx+math.cos(a)*t*L-math.sin(a)*rng.normal(0,.6)+math.sin(a*2)*t*t*30,cy+math.sin(a)*t*L+t*t*rng.uniform(-14,14)) for t in np.linspace(-1,1,14)]; e.line(pts,fill=255,width=int(rng.integers(2,15))); m=np.maximum(m,gf(np.asarray(im).astype(float)/255,rng.uniform(.8,2.2))*rng.uniform(.2,.75))
    n=gf(rng.random((h,w)),1.3); n=(n-n.min())/np.ptp(n); m*=np.clip((n-.3)*2.6,0,1); yy,xx=np.mgrid[0:h,0:w]; m*=np.clip(np.minimum(np.minimum(xx,w-xx)/40,np.minimum(yy,h-yy)/30),0,1); X=20+i*560; A[620:620+h,X:X+w,:3]=24; A[620:620+h,X:X+w,3]=(m*190).astype('uint8'); loc[f'scuff{i+1}']=[X/W,620/1024,(X+w)/W,(620+h)/1024]
al=A[...,3]==0; blk=np.zeros(al.shape,bool); blk[600:940]=True; A[al&blk,:3]=24
Image.fromarray(A).save(O+'decal.webp','WEBP',quality=90,method=6,exact=True); json.dump(loc,open(H+'/decals.json','w'))
# ---- advert boards: made-up sponsors and the family of games
L=Image.new('RGB',(2048,6*256)); d=ImageDraw.Draw(L)
ads=[('UNTAGGED','PRO SERIES',(200,40,30),(255,255,255)),("REDLINE '93",'HEEL. TOE. REPEAT.',(18,18,22),(255,90,40)),('FLYWHEEL','ENERGY',(12,90,200),(255,255,255)),('COLD BORE','ONE SHOT. ONE STORY.',(28,38,34),(210,220,200)),('KIWI GRIP','STICKS LIKE YOU MEAN IT',(20,130,70),(255,255,255)),('SOMEHOW I MANAGE','THE GAMES ROOM',(235,235,230),(20,20,24))]
for i,(a,b,bg,fg) in enumerate(ads):
    y=i*256; d.rectangle((0,y,2048,y+256),fill=bg); f=font('BlackItalic',190); w=d.textlength(a,font=f); g=font('SemiBold',74); w2=d.textlength(b,font=g); tot=w+60+w2; x=(2048-tot)/2; d.text((x,y+128),a,font=f,fill=fg,anchor='lm'); d.text((x+w+60,y+140),b,font=g,fill=fg,anchor='lm')
    for s in(-1,1): X=1024+s*985; d.polygon([(X-30,y+256),(X+30,y),(X+60,y),(X,y+256)],fill=fg)
a=np.asarray(L).astype(float); a*=(.9+.1*((np.arange(1536)//4%2)[:,None,None])); Image.fromarray(a.astype('uint8')).save(O+'led.webp','WEBP',quality=88,method=6)
# ---- floors, painted to scale
def court(c):
    w,d_=c['w']+1.6,c['d']+1.6; big=max(w,d_); K=2048/big if big<30 else 2048/big; X,Y=int(w*K),int(d_*K); hall=c['hall']; ac=tuple(int(c['accent'][i:i+2],16) for i in(1,3,5)); base,dark,ln=dict(arena=((58,84,122),(37,52,78),(238,238,235)),neon=((20,22,28),(13,14,18),(52,64,84)),warehouse=((116,115,111),(98,97,94),(214,168,40)),gym=((72,142,150),(56,112,122),(240,240,236)),training=((64,104,160),(48,80,128),(240,240,236)))[hall]
    im=Image.new('RGB',(X,Y),dark); d=ImageDraw.Draw(im); P=lambda x,z:((x+w/2)*K,(z+d_/2)*K); W2,D2=c['w']/2,c['d']/2; r=lambda x0,z0,x1,z1,**k: d.rectangle((*P(x0,z0),*P(x1,z1)),**k); lw=max(2,int(.05*K))
    if hall!='warehouse':
        r(-W2,-D2,W2,D2,fill=base); r(-W2+.22,-D2+.22,W2-.22,D2-.22,outline=ln,width=lw)
        if hall=='arena' and d_<20:
            d.ellipse((*P(-3.3,-3.3),*P(3.3,3.3)),fill=tuple(int(q*.82) for q in base),outline=ln,width=lw)
            for s in(-1,1): d.polygon([P(s*W2*.985,-D2*.985),P(s*(W2-2.2),-D2*.985),P(s*W2*.985,-D2+2.2)],fill=ac); d.polygon([P(s*W2*.985,D2*.985),P(s*(W2-2.2),D2*.985),P(s*W2*.985,D2-2.2)],fill=ac)
        if hall in('arena','neon'):
            f=font('BlackItalic',int((1.5 if d_<20 else 1.7)*K)); 
            for z,rot in((D2-1.2,0),(-D2+1.2,180)): t=Image.new('L',(int(8*K),int(2*K))); ImageDraw.Draw(t).text((4*K,1*K),'UNTAGGED',font=f,fill=255 if hall=='arena' else 110,anchor='mm'); t=t.rotate(rot); im.paste(Image.new('RGB',t.size,ln if hall=='arena' else ac),tuple(int(q) for q in(P(0,z)[0]-4*K,P(0,z)[1]-1*K)),t)
        if hall=='neon':
            for q in np.arange(-6,7,2.): r(q-.012,-D2+.3,q+.012,D2-.3,fill=(34,42,56)); r(-W2+.3,q-.012,W2-.3,q+.012,fill=(34,42,56))
            r(-W2+.22,-D2+.22,W2-.22,D2-.22,outline=ac,width=lw)
        if hall in('gym','training'):
            for q in np.arange(-W2+2,W2,2.): r(q-.004,-D2,q+.004,D2,fill=tuple(int(v*.8) for v in base))
            for q in np.arange(-D2+2,D2,2.): r(-W2,q-.004,W2,q+.004,fill=tuple(int(v*.8) for v in base))
            d.ellipse((*P(-4.6,-4.6),*P(4.6,4.6)),outline=ln,width=lw); r(-lw/K/2,-D2+.25,lw/K/2,D2-.25,fill=ln)
        n=np.asarray(Image.open(AC('Rubber004')[0]).convert('L').resize((int(1.0*K*1.0)//1,)*2)).astype(float); n=n/n.mean(); q=np.tile(n,(Y//n.shape[0]+1,X//n.shape[1]+1))[:Y,:X]; a=np.asarray(im).astype(float)*(1+(q-1)*.55)[...,None]
    else:
        t=Image.open(PH('concrete_floor_worn_001')[0]).convert('L').resize((int(3.4*K),)*2,Image.LANCZOS); q=np.asarray(t).astype(float); q/=q.mean(); q=np.tile(q,(Y//q.shape[0]+1,X//q.shape[1]+1))[:Y,:X]; mk=Image.new('L',(X,Y)); e=ImageDraw.Draw(mk)
        for s in(-1,1): e.rectangle((*P(-W2+.6,s*(D2-.55)-.05),*P(W2-.6,s*(D2-.55)+.05)),fill=235); e.rectangle((*P(s*(W2-.55)-.05,-D2+.6),*P(s*(W2-.55)+.05,D2-.6)),fill=235)
        e.rectangle((*P(5.9,-3.7),*P(5.98,3.7)),fill=235); f=font('BlackItalic',int(1.5*K)); e.text(P(-3.6,-2.2),'BAY 4',font=f,fill=200,anchor='mm'); wear=gf(rng.random((Y//4,X//4)),3); wear=np.asarray(Image.fromarray(((wear-wear.min())/np.ptp(wear)*255).astype('uint8')).resize((X,Y))).astype(float)/255; m=np.asarray(mk)/255*np.clip((wear-.3)*4,.15,1)*np.clip((q-.75)*4,0,1); st=gf(rng.random((Y//8,X//8)),6); st=np.asarray(Image.fromarray(((st-st.min())/np.ptp(st)*255).astype('uint8')).resize((X,Y),Image.BICUBIC)).astype(float)/255; a=np.array(base)[None,None]*(1+(q-1)*1.5)[...,None]*(.72+.5*st)[...,None]; a=a*(1-m[...,None])+np.array(ln)*m[...,None]
        for g in np.arange(-W2+3,W2,4.): x=int(P(g,0)[0]); a[:,x-1:x+2]*=.55
        for g in np.arange(-D2+3,D2,4.): z=int(P(0,g)[1]); a[z-1:z+2]*=.55
    big=gf(rng.random((Y//16,X//16)),5); big=np.asarray(Image.fromarray(((big-big.min())/np.ptp(big)*255).astype('uint8')).resize((X,Y),Image.BICUBIC)).astype(float)/255; a*=(.93+.12*big)[...,None]; im=Image.fromarray(np.clip(a,0,255).astype('uint8')).transpose(Image.FLIP_TOP_BOTTOM).transpose(Image.FLIP_LEFT_RIGHT).transpose(Image.FLIP_LEFT_RIGHT); im.transpose(Image.FLIP_TOP_BOTTOM).save(f'{AR}{c["id"]}_f.webp','WEBP',quality=84,method=5); print(c['id'],im.size)
for f in sorted(os.listdir(PL)):
    if f.endswith('.json'): court(json.load(open(PL+'/'+f)))
print(sum(os.path.getsize(O+f) for f in os.listdir(O))//1024,'KB of textures')
