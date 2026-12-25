"""icon.py CUTOUT.png FONT.woff : puts the icon and splash together from dev/icon.cjs's picture -> assets/"""
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
cut = Image.open(sys.argv[1]).convert('RGBA'); cut = cut.crop(cut.getbbox()); font = sys.argv[2]
def bg(n):  # a low sun and the ground rushing under
    k = 2; o = Image.new('RGB', (n * k, n * k), '#ff4e1c'); d = ImageDraw.Draw(o); N = n * k; h = int(N * .62)
    d.ellipse((N * .5 - N * .3, h - N * .34, N * .5 + N * .3, h + N * .26), fill='#ffb32e'); d.rectangle((0, h, N, N), fill='#0d1b2e')
    for i, y in enumerate((.655, .715, .80, .91)): t = .006 + i * .007; d.rectangle((0, N * y, N, N * (y + t)), fill='#ff4e1c')
    return o.resize((n, n), Image.LANCZOS)
def put(o, k):
    n = o.width; w = int(n * k); m = cut.resize((w, int(w * cut.height / cut.width)), Image.LANCZOS); a = m.split()[3]; at = ((n - m.width) // 2, (n - m.height) // 2); s = Image.new('RGBA', o.size); s.paste((10, 16, 30, 120), (at[0], at[1] + n // 28), a); o.alpha_composite(s.filter(ImageFilter.GaussianBlur(n * .014))); l = Image.new('RGBA', o.size); l.paste(m, at, m); o.alpha_composite(l); return o
bg(1024).save('assets/icon-background.png'); put(Image.new('RGBA', (1024, 1024)), .68).save('assets/icon-foreground.png'); put(bg(1024).convert('RGBA'), .94).convert('RGB').save('assets/icon-only.png')
for n in ('splash', 'splash-dark'):
    o = Image.new('RGB', (2732, 2732), '#0a1626'); d = ImageDraw.Draw(o); f = ImageFont.truetype(font, 380); q = d.textbbox((0, 0), 'LOW PASS', font=f); d.text((1366 - (q[0] + q[2]) / 2, 1366 - (q[1] + q[3]) / 2), 'LOW PASS', font=f, fill='#f1e9d8'); o.save(f'assets/{n}.png')
