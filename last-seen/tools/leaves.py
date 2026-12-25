"""Draws the leaf sheet and the road-mark sheet: python3 -I leaves.py DOWNLOADS OUT"""
import sys, math, glob
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
D, OUT = sys.argv[1], sys.argv[2]; rng = np.random.default_rng(11)
def cutouts(n, boxes=None):
    d = f'{D}/acg/{n}/{n}_'; c = Image.open(d + 'Color.jpg').convert('RGB'); a = Image.open(d + 'Opacity.jpg').convert('L'); c.putalpha(a); m = np.asarray(a.resize((a.width // 8, a.height // 8))) > 90; seen = np.zeros_like(m); out = []
    for y in range(m.shape[0]):
        for x in range(m.shape[1]):
            if m[y, x] and not seen[y, x]:
                st, xs, ys = [(y, x)], [], []; seen[y, x] = 1
                while st:
                    p, q = st.pop(); ys.append(p); xs.append(q)
                    for e, f in ((p + 1, q), (p - 1, q), (p, q + 1), (p, q - 1)):
                        if 0 <= e < m.shape[0] and 0 <= f < m.shape[1] and m[e, f] and not seen[e, f]: seen[e, f] = 1; st.append((e, f))
                if len(xs) > 60: out.append(c.crop((min(xs) * 8 - 8, min(ys) * 8 - 8, max(xs) * 8 + 16, max(ys) * 8 + 16)))
    return out
def dim(im, k, tint=(1, 1, 1)): r, g, b, a = im.split(); return Image.merge('RGBA', [c.point(lambda v, q=k * t: min(255, int(v * q))) for c, t in zip((r, g, b), tint)] + [a])
def bleed(im):
    c = np.asarray(im, 'f4').copy(); a = c[..., 3:] / 255; acc, w = c[..., :3] * a, a.copy(); rgb = c[..., :3].copy(); s = 2
    base = (acc.sum((0, 1)) / max(1, w.sum()))
    b = Image.fromarray(np.clip(acc, 0, 255).astype('u1')); wa = Image.fromarray((w[..., 0] * 255).astype('u1')); out = np.where(a > .02, rgb, base)
    for s in (24, 8, 3): B = np.asarray(b.filter(ImageFilter.GaussianBlur(s)), 'f4'); W = np.asarray(wa.filter(ImageFilter.GaussianBlur(s)), 'f4')[..., None] / 255; out = np.where((a < .5) & (W > .02), B / np.maximum(W, .02), out)
    c[..., :3] = out; return Image.fromarray(np.clip(c, 0, 255).astype('u1'), 'RGBA')
def cluster(leaves, n, size, spread=.46, ls=(58, 92), tint=(1, 1, 1), full=False):
    T = Image.new('RGBA', (size, size)); d = ImageDraw.Draw(T); twigs = []
    if not full:
        for i in range(17):
            a = rng.random() * 6.28; L = size * spread * rng.uniform(.45, 1); d.line([(size / 2, size / 2), (size / 2 + math.cos(a) * L, size / 2 + math.sin(a) * L)], fill=(62, 48, 34, 255), width=3); twigs.append((a, L))
    for i in range(n):
        q = i / n; lf = leaves[rng.integers(len(leaves))]; s = rng.uniform(*ls) * (1.1 - .2 * q) / max(lf.size); k = (.42 + .62 * q) * rng.uniform(.85, 1.12); l = dim(lf.resize((max(2, int(lf.width * s)), max(2, int(lf.height * s))), Image.LANCZOS), k, tint).rotate(rng.random() * 360, expand=True, resample=Image.BICUBIC)
        if full: x, y = rng.random(2) * size
        else: a, L = twigs[rng.integers(17)]; r = L * rng.uniform(.12, 1.04); x, y = size / 2 + math.cos(a) * r + rng.normal(0, size * .04), size / 2 + math.sin(a) * r + rng.normal(0, size * .04); x = min(max(x, 22), size - 22); y = min(max(y, 22), size - 22)
        for ox in ((0, -size, size) if full else (0,)):
            for oy in ((0, -size, size) if full else (0,)):
                X, Y = int(x + ox - l.width / 2), int(y + oy - l.height / 2)
                if -l.width < X < size and -l.height < Y < size: T.alpha_composite(l, (max(0, X), max(0, Y)), (max(0, -X), max(0, -Y)))
    return T
def frond(w, h, seed, dead=0):
    r = np.random.default_rng(seed); k = 2; im = Image.new('RGBA', (w * k, h * k)); d = ImageDraw.Draw(im); W, H = w * k, h * k; mid = lambda t: (t * W * .985, H * .5 + H * .03 * math.sin(t * 3))
    for ps in (0, 1):
        for i in range(150):
            t = .12 + .88 * (i + r.random()) / 150; sd = 1 if (i + ps) % 2 else -1; x, y = mid(t); L = H * .5 * (math.sin(min(1, t * 1.25) * math.pi) ** .5 * .55 + .45 * (1 - t) + .12) * r.uniform(.8, 1.0); a = (1.05 - .55 * t) + r.normal(0, .06); ex, ey = x + math.cos(a) * L * .9, y + sd * math.sin(a) * L * .92; wd = H * .017 * (1.2 - .5 * t); nx, ny = -math.sin(a) * wd, sd * math.cos(a) * wd; g = r.uniform(.72, 1.15) * (.78 if ps == 0 else 1)
            c = (int(92 * g), int(112 * g), int(46 * g)) if not dead and r.random() > .06 else (int(150 * g), int(124 * g), int(76 * g)); m1 = (x + (ex - x) * .45, y + (ey - y) * .45 - 0); d.polygon([(x - nx * .5, y - ny * .5), (m1[0] - nx, m1[1] - ny), (ex, ey), (m1[0] + nx, m1[1] + ny), (x + nx * .5, y + ny * .5)], fill=(*c, 255)); d.line([(x, y), (ex, ey)], fill=(int(c[0] * 1.35), int(c[1] * 1.3), int(c[2] * 1.3), 255), width=2)
    for i in range(60): t = i / 60; x, y = mid(t); x2, y2 = mid(t + 1 / 58); d.line([(x, y), (x2, y2)], fill=(146, 142, 84, 255), width=int(H * .03 * (1.05 - t)) + 2)
    return im.resize((w, h), Image.LANCZOS)
def grass(w, h, seed):
    r = np.random.default_rng(seed); im = Image.new('RGBA', (w * 2, h * 2)); d = ImageDraw.Draw(im)
    for i in range(230): x = r.normal(w, w * .36); L = r.uniform(.35, .98) * h * 2 * math.exp(-((x - w) / w) ** 2); b = r.normal(0, 60); g = r.uniform(.55, 1.15); d.polygon([(x - 5, h * 2), (x + 5, h * 2), (x + b * .4 + 3, h * 2 - L * .6), (x + b, h * 2 - L), (x + b * .4 - 3, h * 2 - L * .6)], fill=(int(96 * g), int(116 * g), int(44 * g), 255))
    return im.resize((w, h), Image.LANCZOS)
A = Image.new('RGBA', (2048, 2048)); l1, l5, l24 = cutouts('LeafSet001'), cutouts('LeafSet005'), cutouts('LeafSet024'); print(len(l1), len(l5), len(l24))
def paste(im, x, y): A.paste(bleed(im), (x, y))
oak = (.62, .72, .5); paste(cluster(l1, 1250, 512, ls=(24, 42), tint=oak), 0, 0); paste(cluster(l5, 1150, 512, ls=(24, 40), tint=(.78, .82, .74)), 512, 0); paste(cluster(l24, 1150, 512, ls=(22, 36), tint=(.5, .6, .42)), 1024, 0); paste(cluster(l5, 2600, 512, ls=(26, 42), tint=(.7, .78, .66), full=True), 1536, 0)
paste(frond(1024, 384, 1), 0, 512); paste(frond(1024, 384, 2), 1024, 512); paste(frond(1024, 384, 3, 1), 0, 896); paste(grass(512, 256, 1), 1024, 896); paste(grass(512, 256, 2), 1536, 896)
for i, (f, k) in enumerate((('ph/bark_brown_02', 1.05), ('ph/palm_tree_bark', 1.1))): # bark, for trunks: goes round along x
    b = Image.open(f'{D}/{f}/Diffuse.jpg').convert('RGB'); b = b.crop((0, 0, b.width, b.width)).resize((512, 512), Image.LANCZOS).crop((0, 0, 512, 128)).point(lambda v, k=k: int(v * k)).convert('RGBA'); A.paste(b, (1024 + i * 512, 1152))
A.crop((0, 0, 2048, 1280)).save(f'{OUT}/leaf.png', compress_level=1)
# ---- road marks: white is paint, dark is tar
B = Image.new('RGBA', (1024, 1024), (255, 255, 255, 0)); K = 4
def tile(x, y, w, h, f, bg=(255, 255, 255, 0)): im = Image.new('RGBA', (w * K, h * K), bg); f(ImageDraw.Draw(im), w * K, h * K); B.paste(im.resize((w, h), Image.LANCZOS), (x, y))
P = (255, 255, 255, 255)
def up(d, W, H): d.rectangle((W * .44, H * .3, W * .56, H * .97), P); d.polygon([(W * .5, H * .03), (W * .76, H * .34), (W * .24, H * .34)], P)
def left(d, W, H): d.rectangle((W * .56, H * .42, W * .68, H * .97), P); d.arc((W * .3, H * .18, W * .68, H * .62), 270, 360, P, int(W * .12)); d.polygon([(W * .16, H * .24), (W * .5, H * .08), (W * .5, H * .4)], P)
def right(d, W, H): d.rectangle((W * .32, H * .42, W * .44, H * .97), P); d.arc((W * .32, H * .18, W * .7, H * .62), 180, 270, P, int(W * .12)); d.polygon([(W * .84, H * .24), (W * .5, H * .08), (W * .5, H * .4)], P)
tile(0, 0, 128, 256, up); tile(128, 0, 128, 256, left); tile(256, 0, 128, 256, right)
def drain(d, W, H):
    d.rectangle((W * .04, H * .04, W * .96, H * .96), (70, 66, 62, 255))
    for i in range(9): d.rectangle((W * (.1 + i * .092), H * .12, W * (.145 + i * .092), H * .88), (12, 12, 12, 255))
tile(384, 128, 128, 128, drain)
def hole(d, W, H):
    d.ellipse((W * .02, H * .02, W * .98, H * .98), (48, 46, 44, 255)); d.ellipse((W * .07, H * .07, W * .93, H * .93), (104, 98, 92, 255)); d.ellipse((W * .1, H * .1, W * .9, H * .9), (72, 68, 64, 255))
    for i in range(-6, 7):
        for j in range(-6, 7):
            if i * i + j * j < 33: x, y = W * (.5 + i * .062), H * (.5 + j * .062); s = W * .022; d.rectangle((x - s, y - s, x + s, y + s), (112, 106, 98, 255))
tile(384, 0, 128, 128, hole)
r = np.random.default_rng(8)
def snake(im, n, step, wd, col, x=None, spread=.35):
    d = ImageDraw.Draw(im); W, H = im.size
    for _ in range(n):
        px, py, a = (r.random() * W if x is None else x), 0 if x is None else 0, 1.57 + r.normal(0, .2)
        if x is None: py = r.random() * H; a = r.random() * 6.28
        for i in range(int(H / step) + 40): a += r.normal(0, spread); a = a * .9 + (1.57 if x is not None else a) * .1; qx, qy = px + math.cos(a) * step, py + math.sin(a) * step; d.line([(px, py), (qx, qy)], fill=col, width=max(1, int(wd * r.uniform(.6, 1.3)))); d.ellipse((qx - wd / 2, qy - wd / 2, qx + wd / 2, qy + wd / 2), fill=col); px, py = qx, qy
im = Image.new('RGBA', (512, 1024), (22, 21, 20, 0)); snake(im, 1, 14, 13, (24, 23, 22, 235), 150, .22); snake(im, 1, 14, 11, (24, 23, 22, 235), 380, .3); B.paste(im.resize((256, 512), Image.LANCZOS), (512, 0))   # filled cracks
im = Image.new('RGBA', (1024, 1024), (18, 17, 16, 0)); snake(im, 16, 7, 3, (18, 17, 16, 210), None, .32); m = Image.new('L', (1024, 1024)); ImageDraw.Draw(m).ellipse((90, 90, 934, 934), 255); m = m.filter(ImageFilter.GaussianBlur(70)); a = ImageChops.multiply(im.getchannel('A'), m); im.putalpha(a); B.paste(im.resize((256, 512), Image.LANCZOS), (768, 0))   # fine cracks
n = np.asarray(Image.fromarray((r.random((24, 24)) * 255).astype('u1')).resize((256, 256), Image.BICUBIC), 'f4') / 255; yy, xx = np.mgrid[0:256, 0:256] / 255. - .5; e = np.clip(1 - np.hypot(xx, yy) * 2.1 + (n - .5) * .7, 0, 1) ** 1.2; q = np.dstack([np.full_like(e, 16)] * 3 + [e * 190]); B.paste(Image.fromarray(q.astype('u1'), 'RGBA'), (0, 256))   # oil
def patch(d, W, H): d.rounded_rectangle((W * .05, H * .05, W * .95, H * .95), W * .03, (38, 37, 36, 225), (20, 20, 19, 245), int(W * .025))
tile(256, 256, 256, 256, patch)
sk = np.zeros((512, 128, 4), 'f4'); sk[..., :3] = 14; xs = np.arange(128) / 127.; pr = np.clip(1 - np.abs(xs - .5) * 2.3, 0, 1) ** .5 * (.75 + .25 * np.sin(xs * 60)); sk[..., 3] = 165 * pr[None] * (.8 + .2 * r.random((512, 1))); B.paste(Image.fromarray(sk.astype('u1'), 'RGBA'), (0, 512))   # tyre marks
g = np.clip(1 - np.hypot(xx, yy) * 2, 0, 1); q = np.dstack([np.full_like(g, 255)] * 3 + [g ** 2 * 255]); B.paste(Image.fromarray(q.astype('u1'), 'RGBA'), (128, 512)); s = np.clip(1.25 - (np.abs(xx * 2.05) ** 4 + np.abs(yy * 2.05) ** 4) ** .25 * 1.25, 0, 1); q = np.dstack([np.zeros_like(s)] * 3 + [np.minimum(1, s * 1.6) ** 1.1 * 225]); B.paste(Image.fromarray(q.astype('u1'), 'RGBA'), (384, 512))   # soft round glow; shade under a car
B.save(f'{OUT}/marks.png', compress_level=1)
