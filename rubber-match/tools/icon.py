"""icon.py CUTOUT.png FONT.ttf : puts the icon and splash together from dev/icon.cjs's picture -> assets/"""
import math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
cut = Image.open(sys.argv[1]).convert('RGBA'); font = sys.argv[2]
def bg(n):
    o = Image.new('RGB', (n * 2, n * 2), '#1c56d6'); d = ImageDraw.Draw(o); cx, cy = n * .98, n * 1.05   # rays out from the ball
    for k in range(18):
        a = k / 18 * 2 * math.pi; w = .075; r = n * 3
        d.polygon([(cx, cy), (cx + r * math.cos(a - w), cy + r * math.sin(a - w)), (cx + r * math.cos(a + w), cy + r * math.sin(a + w))], fill='#2f6cf0')
    return o.resize((n, n), Image.LANCZOS)
def put(o, k):
    n = o.width; m = cut.resize((int(n * k),) * 2, Image.LANCZOS); a = m.split()[3]; at = ((n - m.width) // 2,) * 2; s = Image.new('RGBA', o.size); s.paste((0, 8, 40, 130), (at[0] + n // 60, at[1] + n // 45), a); o.alpha_composite(s.filter(ImageFilter.GaussianBlur(n * .02))); l = Image.new('RGBA', o.size); l.paste(m, at, m); o.alpha_composite(l); return o
bg(1024).save('assets/icon-background.png'); put(Image.new('RGBA', (1024, 1024)), .68).save('assets/icon-foreground.png'); put(bg(1024).convert('RGBA'), 1).convert('RGB').save('assets/icon-only.png')
for n in ('splash', 'splash-dark'):
    o = Image.new('RGB', (2732, 2732), '#0a0c12'); d = ImageDraw.Draw(o); f = ImageFont.truetype(font, 260); q = d.textbbox((0, 0), 'RUBBER MATCH', font=f); d.text((1366 - (q[0] + q[2]) / 2, 1366 - (q[1] + q[3]) / 2), 'RUBBER MATCH', font=f, fill='#fff'); o.save(f'assets/{n}.png')
