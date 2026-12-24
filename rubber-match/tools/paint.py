"""paint.py SRCDIR FONTDIR PLANDIR : logos and scuffs, advert boards and court floors.
-> public/a/tex/decal.webp, led.webp, tools/decals.json and public/a/arena/<id>_f.webp. The tiled surfaces in public/a/tex came from Untagged's tools/tex.py."""
import sys, os, json, math, numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import gaussian_filter as gf
S,FD,PL=sys.argv[1:4]; H=os.path.dirname(os.path.abspath(__file__)); O=H+'/../public/a/tex/'; AR=H+'/../public/a/arena/'; os.makedirs(AR,exist_ok=True); rng=np.random.default_rng(5); font=lambda w,s: ImageFont.truetype(f'{FD}/{w}.ttf',int(s))
rgb=lambda h: tuple(int(h[i:i+2],16) for i in(1,3,5))
def prints():
    W=2048; D=Image.new('RGBA',(W,1024),(255,255,255,0)); d=ImageDraw.Draw(D); loc={}
    def text(t,x,y,h,w='BlackItalic',nm=None):
        f=font(w,h); q=d.textbbox((x,y),t,font=f); d.text((x-(q[0]-x),y-(q[1]-y)),t,font=f,fill=(255,)*4); q=(x,y,x+q[2]-q[0],y+q[3]-q[1])
        if nm: loc[nm]=[(q[0]-3)/W,(q[1]-3)/1024,(q[2]+3)/W,(q[3]+3)/1024]
        return q
    text('RUBBER MATCH',20,20,200,nm='big'); q=text('RUBBER MATCH',1180,20,140,nm='logo'); d.rectangle((1180,q[3]+12,q[2],q[3]+22),fill=(255,)*4); loc['logo'][3]=(q[3]+25)/1024
    x,y=1180,230; d.ellipse((x,y,x+100,y+100),fill=(255,)*4)
    for a in(-.5,.5): d.arc((x+50+a*110-55,y-5,x+50+a*110+55,y+105),-90 if a<0 else 90,90 if a<0 else 270,fill=(0,0,0,0),width=9)
    text('RM',x+118,y+4,120); loc['mark']=[(x-3)/W,(y-3)/1024,(x+290)/W,(y+108)/1024]
    x0,y0=1600,240
    for i in range(-1,9): d.polygon([(x0+i*50,y0+70),(x0+i*50+25,y0+70),(x0+i*50+60,y0),(x0+i*50+35,y0)],fill=(225,170,25,255))
    D.paste((255,255,255,0),(1560,230,1600,320)); D.paste((255,255,255,0),(1990,230,2048,320)); loc['chev']=[1602/W,241/1024,1988/W,309/1024]
    A=np.asarray(D).copy()
    for i in range(3): # shoe rubber
        w,h=520,300; m=np.zeros((h,w))
        for _ in range(9+i*5):
            im=Image.new('L',(w,h)); e=ImageDraw.Draw(im); a=rng.normal(0,.35); cx,cy=rng.uniform(.25,.75)*w,rng.uniform(.25,.75)*h; L=rng.uniform(40,170); pts=[(cx+math.cos(a)*t*L-math.sin(a)*rng.normal(0,.6)+math.sin(a*2)*t*t*30,cy+math.sin(a)*t*L+t*t*rng.uniform(-14,14)) for t in np.linspace(-1,1,14)]
            e.line(pts,fill=255,width=int(rng.integers(2,15))); m=np.maximum(m,gf(np.asarray(im).astype(float)/255,rng.uniform(.8,2.2))*rng.uniform(.2,.75))
        n=gf(rng.random((h,w)),1.3); n=(n-n.min())/np.ptp(n); m*=np.clip((n-.3)*2.6,0,1); yy,xx=np.mgrid[0:h,0:w]; m*=np.clip(np.minimum(np.minimum(xx,w-xx)/40,np.minimum(yy,h-yy)/30),0,1); X=20+i*560; A[620:620+h,X:X+w,:3]=24; A[620:620+h,X:X+w,3]=(m*190).astype('uint8'); loc[f'scuff{i+1}']=[X/W,620/1024,(X+w)/W,(620+h)/1024]
    al=A[...,3]==0; blk=np.zeros(al.shape,bool); blk[600:940]=True; A[al&blk,:3]=24
    Image.fromarray(A).save(O+'decal.webp','WEBP',quality=90,method=6,exact=True); json.dump(loc,open(H+'/decals.json','w'))
def adverts():
    L=Image.new('RGB',(2048,6*256)); d=ImageDraw.Draw(L)
    ads=[('RUBBER MATCH','WORLD SERIES',(200,40,30),(255,255,255)),('UNTAGGED','TWENTY SECONDS',(18,18,22),(255,90,40)),('FLYWHEEL','ENERGY',(12,90,200),(255,255,255)),('COLD BORE','ONE SHOT. ONE STORY.',(28,38,34),(210,220,200)),('KIWI GRIP','STICKS LIKE YOU MEAN IT',(20,130,70),(255,255,255)),("REDLINE '93",'HEEL. TOE. REPEAT.',(235,235,230),(20,20,24))]
    for i,(a,b,bg,fg) in enumerate(ads):
        y=i*256; d.rectangle((0,y,2048,y+256),fill=bg); f=font('BlackItalic',190); w=d.textlength(a,font=f); g=font('SemiBold',74); w2=d.textlength(b,font=g); x=(2048-(w+60+w2))/2; d.text((x,y+128),a,font=f,fill=fg,anchor='lm'); d.text((x+w+60,y+140),b,font=g,fill=fg,anchor='lm')
        for s in(-1,1): X=1024+s*985; d.polygon([(X-30,y+256),(X+30,y),(X+60,y),(X,y+256)],fill=fg)
    a=np.asarray(L).astype(float); a*=(.9+.1*((np.arange(1536)//4%2)[:,None,None])); Image.fromarray(a.astype('uint8')).save(O+'led.webp','WEBP',quality=88,method=6)
def tile(path,metres,K,X,Y,grey=True):
    t=Image.open(path).convert('L' if grey else 'RGB').resize((int(metres*K),)*2,Image.LANCZOS); q=np.asarray(t).astype(float); r=(Y//q.shape[0]+1,X//q.shape[1]+1)+(() if grey else (1,)); return np.tile(q,r)[:Y,:X]
def cloud(X,Y,cell,s): n=gf(rng.random((Y//cell+2,X//cell+2)),s); n=(n-n.min())/np.ptp(n); return np.asarray(Image.fromarray((n*255).astype('uint8')).resize((X,Y),Image.BICUBIC)).astype(float)/255
def court(c):
    room=c['hw']>0; w,d=(c['hw'],c['hd']) if room else (c['w']+1.6,c['d']+1.6); K=2560/d; X,Y=int(w*K),int(d*K); hall=c['hall']; ac=rgb(c['accent']); P=lambda x,z:((x+w/2)*K,(z+d/2)*K)
    ink=Image.new('RGBA',(X,Y),(0,0,0,0)); e=ImageDraw.Draw(ink); cw,cd=c['cw']/2,c['cd']/2; ln={'gym':(244,242,234),'warehouse':(236,186,52),'arena':(244,244,240),'neon':(150,235,255)}[hall]
    def r(x0,z0,x1,z1,col,a=255): e.rectangle((*P(min(x0,x1),min(z0,z1)),*P(max(x0,x1),max(z0,z1))),fill=(*col,a))
    def line(x0,z0,x1,z1,t=.05,col=None,a=255): t/=2; r(x0-t,z0-t,x1+t,z1+t,col or ln,a)
    if hall=='gym':
        base=tile(f'{S}/acg/WoodFloor051/WoodFloor051_1K-JPG_Color.jpg',2.6,K,X,Y,False); base*=150/base.mean(); base*=np.array([1.12,.98,.80])
        g=(46,104,140) # a basketball court left underneath, a little worn
        line(-7.2,-12,7.2,-12,col=g,a=120); line(-7.2,12,7.2,12,col=g,a=120); line(-7.2,-12,-7.2,12,col=g,a=120); line(7.2,-12,7.2,12,col=g,a=120)
        for s in(-1,1): e.arc((*P(-6.2,s*10.6-6.2),*P(6.2,s*10.6+6.2)),0 if s<0 else 180,180 if s<0 else 360,fill=(*g,120),width=int(.05*K)); line(-2.4,s*6.4,2.4,s*6.4,col=g,a=120); line(-2.4,s*6.4,-2.4,s*12,col=g,a=120); line(2.4,s*6.4,2.4,s*12,col=g,a=120)
    elif hall=='warehouse':
        q=tile(f'{S}/ph/concrete.jpg',3.4,K,X,Y); q/=q.mean(); base=np.array(rgb(c['floor'][0]))[None,None]*(1+(q-1)*1.5)[...,None]*(.72+.5*cloud(X,Y,8,6))[...,None]
        for x in np.arange(-w/2+3,w/2,4.): i=int(P(x,0)[0]); base[:,i-1:i+2]*=.55
        for z in np.arange(-d/2+3,d/2,4.): i=int(P(0,z)[1]); base[i-1:i+2]*=.55
        r(-cw,-cd,cw,0,(150,58,44),150); r(-cw,0,cw,cd,(44,86,140),150)
    else:
        n=tile(f'{S}/acg/Rubber004/Rubber004_1K-JPG_Color.jpg',1.0,K,X,Y); n/=n.mean(); base=np.array(rgb(c['floor'][2]))[None,None]*(1+(n-1)*.55)[...,None]; r(-cw,-cd,cw,0,rgb(c['floor'][0]),225); r(-cw,0,cw,cd,rgb(c['floor'][1]),225)
    if hall=='neon':
        for q in np.arange(-4,4.1,1.): line(q,-cd,q,cd,.018,(48,64,96))
        for q in np.arange(-8,8.1,1.): line(-cw,q,cw,q,.018,(48,64,96))
    # the two attack lines are dashed: carry an opening ball back past yours before you may throw it
    at=c['attack']; col=[(255,72,96),(60,190,255)] if hall=='neon' else [ln,ln]
    for s in(-1,1):
        for x in np.arange(-cw,cw-.1,.6): line(x+.1,s*at,x+.5,s*at,.07,col[(s+1)//2])
        line(-cw,s*cd,cw,s*cd,.07,col[(s+1)//2])
        for g in(-1,1): line(g*cw,0,g*cw,s*cd,.07,col[(s+1)//2])
        f=font('BlackItalic',1.25*K); t=Image.new('L',(int(8.4*K),int(1.6*K))); ImageDraw.Draw(t).text((4.2*K,.8*K),'RUBBER MATCH',font=f,fill=235,anchor='mm'); t=t.rotate(0 if s>0 else 180); x,y=P(0,s*6.6); t=Image.fromarray((np.asarray(t)*({'gym':.55,'warehouse':.6,'arena':.85,'neon':.75}[hall])).astype('uint8')); ink.paste(Image.new('RGBA',t.size,(*(col[(s+1)//2] if hall=='neon' else ln),255)),(int(x-4.2*K),int(y-.8*K)),t)
    line(-cw,0,cw,0,.1)
    for x in c['balls']: q=.15; e.ellipse((*P(x-q,-q),*P(x+q,q)),fill=(*ac,255),outline=(*ln,255),width=max(2,int(.03*K)))
    I=np.asarray(ink).astype(float); m=I[...,3]/255
    if hall in('gym','warehouse'): m=m*np.clip((cloud(X,Y,4,3)-.22)*5,.45,1) # paint wears
    grain=base/np.maximum(1,base.mean(2,keepdims=True)*0+gf(base.mean(2),6)[...,None]); a=base*(1-m[...,None])+I[...,:3]*np.clip(grain.mean(2,keepdims=True),.8,1.2)*m[...,None]
    a*=(.93+.12*cloud(X,Y,16,5))[...,None]; im=Image.fromarray(np.clip(a,0,255).astype('uint8')); im.save(f'{AR}{c["id"]}_f.webp','WEBP',quality=84,method=5); print(c['id'],im.size,os.path.getsize(f'{AR}{c["id"]}_f.webp')//1024,'KB')
prints(); adverts()
for f in sorted(os.listdir(PL)):
    if f.endswith('.json'): court(json.load(open(PL+'/'+f)))
