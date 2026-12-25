"""icon.py CUTOUT.png FONT.ttf : puts the icon and splash together from dev/icon.cjs's picture -> assets/"""
import math, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
cut = Image.open(sys.argv[1]).convert('RGBA'); font = sys.argv[2]
def bg(n):
    o = Image.new('RGB', (n * 2, n * 2), '#0d7a52'); d = ImageDraw.Draw(o)  # a corner of the table: green, with its white lines
    d.polygon([(0, 0), (n * 2, 0), (n * 2, n * .52), (0, n * 1.02)], fill='#0a6644'); d.line([(0, n * 1.02), (n * 2, n * .52)], fill='#ffffff', width=int(n * .05)); d.line([(n * .92, n * .78), (n * 1.5, n * 2)], fill='#6fc3a0', width=int(n * .022))
    return o.resize((n, n), Image.LANCZOS)
def put(o, k):
    n = o.width; m = cut.resize((int(n * k),) * 2, Image.LANCZOS); a = m.split()[3]; at = ((n - m.width) // 2,) * 2; s = Image.new('RGBA', o.size); s.paste((0, 30, 18, 150), (at[0] + n // 40, at[1] + n // 26), a); o.alpha_composite(s.filter(ImageFilter.GaussianBlur(n * .02))); l = Image.new('RGBA', o.size); l.paste(m, at, m); o.alpha_composite(l); return o
bg(1024).save('assets/icon-background.png'); put(Image.new('RGBA', (1024, 1024)), .72).save('assets/icon-foreground.png'); put(bg(1024).convert('RGBA'), 1).convert('RGB').save('assets/icon-only.png')
for n in ('splash', 'splash-dark'):
    o = Image.new('RGB', (2732, 2732), '#0a0c12'); d = ImageDraw.Draw(o); f = ImageFont.truetype(font, 300); q = d.textbbox((0, 0), 'BACKSPIN', font=f); d.text((1366 - (q[0] + q[2]) / 2, 1366 - (q[1] + q[3]) / 2), 'BACKSPIN', font=f, fill='#fff'); o.save(f'assets/{n}.png')
