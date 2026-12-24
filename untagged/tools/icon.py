# Puts the icon together from dev/icon.cjs's cut-out player: python3 tools/icon.py (paths point at the scratch folder it was made in)
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import glob
S='/tmp/claude-0/s/598543041417/scratchpad/'; m=Image.open(S+'icon/0.png'); m=m.crop(m.getbbox()); print(m.size)
def bg(n):
    o=Image.new('RGB',(n,n),'#ff4b2b'); d=ImageDraw.Draw(o); u=n/1024
    for x,c in ((250,'#ffffff'),(560,'#ffffff')): d.polygon([((x+230)*u,-10),((x+430)*u,-10),((x+90)*u,n+10),((x-110)*u,n+10)],fill=c)
    return o
def man(n,h,x,y):
    o=Image.new('RGBA',(n,n)); k=m.resize((int(m.width*h/m.height),int(h)),Image.LANCZOS); s=Image.new('RGBA',(n,n)); a=k.split()[3]; s.paste((0,0,0,110),(int(x+n*.02),int(y+n*.02)),a); s=s.filter(ImageFilter.GaussianBlur(n*.018)); o.alpha_composite(s); o.paste(k,(int(x),int(y)),k); return o
b=bg(1024); b.save('assets/icon-background.png'); w=m.width*1/m.height
f=man(1024,600,545-600*w/2,212); f.save('assets/icon-foreground.png')
i=bg(1024).convert('RGBA'); i.alpha_composite(man(1024,900,512-900*w/2,64)); i.convert('RGB').save('assets/icon-only.png')
for n in ('splash','splash-dark'):
    o=Image.new('RGB',(2732,2732),'#0a0c12'); d=ImageDraw.Draw(o); fn=ImageFont.truetype(glob.glob(S+'font/**/*.ttf',recursive=True)[0],10); 
    ff=[x for x in glob.glob(S+'font/**/*.ttf',recursive=True)]; ff=sorted(ff,key=lambda x:('900' in x or 'Black' in x)+('talic' in x),reverse=True)[0]; fn=ImageFont.truetype(ff,300); t='UNTAGGED'; q=d.textbbox((0,0),t,font=fn); d.text((1366-(q[0]+q[2])/2,1366-(q[1]+q[3])/2),t,font=fn,fill='#fff'); o.save('assets/%s.png'%n)
p=Image.new('RGB',(1536,512)); 
a=bg(1024).convert('RGBA'); a.alpha_composite(f); r=Image.new('L',(1024,1024)); ImageDraw.Draw(r).ellipse((170,170,854,854),fill=255); a.putalpha(r)
p.paste(i.convert('RGB').resize((512,512)),(0,0)); q=a.resize((512,512)); p.paste(q,(512,0),q); p.paste(Image.open('assets/splash.png').resize((512,512)),(1024,0)); p.save(S+'a.png')
