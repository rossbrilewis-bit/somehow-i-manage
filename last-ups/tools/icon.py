"""icon.py BLACK.png WHITE.png : cuts the batter out of dev/icon.cjs's two pictures and puts the icon and splash together -> assets/"""
import sys, os, numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
b, w = (np.asarray(Image.open(p).convert('RGB')).astype(float) for p in sys.argv[1:3]); a = np.clip(1 - (w - b).mean(2) / 255, 0, 1); rgb = np.where(a[..., None] > .02, b / np.maximum(a[..., None], .02), 0)
cut = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), a * 255]).astype('uint8'), 'RGBA'); FONT = 'node_modules/@fontsource/rokkitt/files/rokkitt-latin-800-normal.woff'; os.makedirs('assets', exist_ok=True)
def bg(n):  # late sun behind a dark green wall, and the chalk line
    k = 2; N = n * k; o = Image.new('RGB', (N, N), '#f2b632'); d = ImageDraw.Draw(o); d.ellipse((N * .40, N * .02, N * 1.06, N * .68), fill='#ffd772'); d.rectangle((0, N * .60, N, N), fill='#1f5a3c'); d.rectangle((0, N * .60, N, N * .635), fill='#f3ead2'); d.polygon([(0, N), (N, N), (N, N * .84), (0, N * .93)], fill='#b9693f'); return o.resize((n, n), Image.LANCZOS)
def put(o, k, dx=0, dy=0):
    n = o.width; m = cut.resize((int(n * k),) * 2, Image.LANCZOS); at = (int((n - m.width) / 2 + n * dx), int((n - m.height) / 2 + n * dy)); s = Image.new('RGBA', o.size); s.paste((8, 24, 16, 130), (at[0] + n // 60, at[1] + n // 40), m.split()[3]); o.alpha_composite(s.filter(ImageFilter.GaussianBlur(n * .014))); l = Image.new('RGBA', o.size); l.paste(m, at, m); o.alpha_composite(l); return o
bg(1024).save('assets/icon-background.png'); put(Image.new('RGBA', (1024, 1024)), .8, 0, .06).save('assets/icon-foreground.png'); put(bg(1024).convert('RGBA'), 1.32, 0, .05).convert('RGB').save('assets/icon-only.png')
for n in ('splash', 'splash-dark'):
    o = Image.new('RGB', (2732, 2732), '#0d2018'); d = ImageDraw.Draw(o); f = ImageFont.truetype(FONT, 330); q = d.textbbox((0, 0), 'Last Ups', font=f); d.text((1366 - (q[0] + q[2]) / 2, 1366 - (q[1] + q[3]) / 2), 'Last Ups', font=f, fill='#f3ead2'); o.save(f'assets/{n}.png')
