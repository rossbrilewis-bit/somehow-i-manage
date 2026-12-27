"""Makes assets/surf/leaves.webp: sixteen twigs, fronds and flowers put together from scans of real leaves (ambientCG, CC0).
Usage: python3 -I tools/leaves.py <folder with the unpacked LeafSet..., FlowerSet001 and Foliage... folders> <out.webp>
Each square keeps the grain of the real leaf, with its average colour taken out: the game gives every plant its own colour."""
import sys, glob, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage as nd
src, out = sys.argv[1], sys.argv[2]; T = 512; random.seed(4)

def leaves(name, least=0.004, hue=0.35):
    c = np.asarray(Image.open(glob.glob(f"{src}/{name}/*_Color.jpg")[0]).convert("RGB")).astype(np.float32); a = np.asarray(Image.open(glob.glob(f"{src}/{name}/*_Opacity.jpg")[0]).convert("L"))
    lab, n = nd.label(a > 100); o = []
    for i, s in enumerate(nd.find_objects(lab)):
        m = lab[s] == i + 1
        if m.sum() < least * a.size: continue
        rgb = c[s]; mean = rgb[m].mean(0); y = (rgb @ np.array([0.3, 0.6, 0.1]))[..., None]; g = y / y[m].mean() * 150; q = np.clip(g * (1 - hue) + hue * rgb / mean * 150, 0, 255); q[~m] = 150
        o.append(Image.fromarray(np.dstack([q, np.where(m, a[s], 0)]).astype(np.uint8), "RGBA"))
    return o
def upright(im):  # its longest way up, stalk at the bottom (the thinner end)
    if im.width > im.height: im = im.rotate(90, expand=True)
    a = np.asarray(im)[..., 3] > 100; h = a.shape[0]
    return im.rotate(180) if a[: h // 6].sum() < a[-h // 6:].sum() * 0.6 and False else im
class Tile:
    def __init__(s): s.im = Image.new("RGBA", (T, T), (150, 150, 150, 0))
    def put(s, leaf, x, y, long, ang, shade=1.0, tint=(1, 1, 1)):  # its stalk end at x,y; ang from straight up, clockwise
        k = long / leaf.height; l = leaf.resize((max(2, int(leaf.width * k)), max(2, int(long))), Image.LANCZOS); a = np.asarray(l).astype(np.float32).copy(); a[..., :3] = np.clip(a[..., :3] * shade * np.array(tint), 0, 255); l = Image.fromarray(a.astype(np.uint8), "RGBA")
        r = l.rotate(-ang, expand=True, resample=Image.BICUBIC); g = math.radians(ang); cx = x + math.sin(g) * long / 2; cy = y - math.cos(g) * long / 2; s.im.alpha_composite(r, (0, 0)) if False else s._paste(r, int(cx - r.width / 2), int(cy - r.height / 2))
    def _paste(s, r, x, y):
        big = Image.new("RGBA", (T, T), (0, 0, 0, 0)); big.paste(r, (x, y)); s.im = Image.alpha_composite(s.im, big)
    def line(s, pts, w, c): ImageDraw.Draw(s.im).line(pts, fill=c + (255,), width=w, joint="curve")
def twig(kind, n, long, spread, stem=(105, 88, 70), flip=False):
    t = Tile(); ls = leaves(kind)
    if flip: ls = [l.rotate(180) for l in ls]
    ls = [upright(l) for l in ls]
    for b in range(5):  # small branches out of the bottom middle
        ang = (b - 2) * 27 + random.uniform(-6, 6); g = math.radians(ang); L = random.uniform(300, 370) * (0.82 if abs(b - 2) == 2 else 1); x0, y0 = 256, 470; t.line([(x0, y0), (x0 + math.sin(g) * L, y0 - math.cos(g) * L)], 5, stem)
        for i in range(n):
            k = 0.22 + 0.78 * i / (n - 1); side = -1 if i % 2 else 1; t.put(random.choice(ls), x0 + math.sin(g) * L * k, y0 - math.cos(g) * L * k, long * random.uniform(0.75, 1.1) * (1.05 - 0.35 * k), ang + side * random.uniform(spread * 0.6, spread) * (1.15 - k * 0.8), random.uniform(0.72, 1.18))
    return t.im
def frond(leaf, n, long, w0=None, droop=0.0, narrow=1.0):
    t = Tile(); ls = [upright(l) for l in leaves(leaf)]; t.line([(256, 505), (256, 20)], 6, (120, 112, 80))
    for i in range(n):
        k = i / (n - 1); y = 480 - 455 * k; L = long * math.sin(math.pi * min(1, 0.16 + 0.80 * k)) ** 0.7
        for s in (-1, 1): l = random.choice(ls); l = l.resize((max(3, int(l.width * narrow)), l.height)); t.put(l, 256, y, max(24, L), s * (72 - 42 * k), random.uniform(0.8, 1.15))
    return t.im
def heads(n, size, dome, stem=False):
    t = Tile(); fl = leaves("FlowerSet001", 0.002, 0.0)
    if stem: t.line([(256, 510), (256, 300)], 7, (105, 135, 75))
    pts = []
    for i in range(n): r = math.sqrt((i + 0.5) / n) * dome; g = i * 2.39996; pts.append((r, g))
    for r, g in sorted(pts, reverse=True):
        x = 256 + r * math.cos(g); y = (210 if stem else 256) + r * math.sin(g)
        if stem: t.line([(256, 300), (x, y)], 2, (105, 135, 75))
    for r, g in sorted(pts, reverse=True):
        x = 256 + r * math.cos(g); y = (210 if stem else 256) + r * math.sin(g); f = random.choice(fl); t.put(f, x, y + size / 2, size * random.uniform(0.85, 1.1), 0, 0.72 + 0.5 * (1 - r / dome))
    return t.im
def spikes():
    t = Tile(); fl = leaves("FlowerSet001", 0.002, 0.0)
    for i in range(7):
        x = 60 + i * 66 + random.uniform(-14, 14); top = random.uniform(20, 120); x0 = 256 + (x - 256) * 0.35; t.line([(x0, 510), (x, top + 20)], 4, (120, 140, 95))
        for k in range(26): y = top + k * 6.4 + (14 if k > 20 else 0); w = 7 + 9 * math.sin(math.pi * min(1, k / 24)); t.put(random.choice(fl), x + random.uniform(-w, w), y + 10, random.uniform(17, 24), random.uniform(-40, 40), random.uniform(0.6, 1.25))
    return t.im
def brush():
    t = Tile(); d = ImageDraw.Draw(t.im)
    for i in range(420):
        g = random.uniform(-math.pi, 0.0) + random.uniform(-0.25, 0.25); r = random.uniform(150, 235); v = random.randint(105, 195); x = 256 + math.cos(g) * r; y = 330 + math.sin(g) * r; d.line([(256 + math.cos(g) * 24, 330), (x, y)], fill=(v, v, v, 255), width=2); d.ellipse([x - 3, y - 3, x + 3, y + 3], fill=(235, 215, 150, 255))
    return t.im
def seed():
    t = Tile(); ls = [upright(l) for l in leaves("Foliage003", 0.001) + leaves("Foliage002", 0.001)]; ls = [l for l in ls if l.height > l.width * 1.5] or ls
    for i in range(9): t.put(random.choice(ls), 256 + (i - 4) * 14, 508, random.uniform(360, 490), (i - 4) * 6 + random.uniform(-3, 3), random.uniform(0.8, 1.2))
    return t.im
def one(name, k=0): t = Tile(); l = upright(leaves(name, hue=1.0 if name == "FlowerSet001" else 0.35)[k]); t.put(l, 256, 508, 500, 0); return t.im
def rosette():
    t = Tile(); ls = [upright(l) for l in leaves("LeafSet014")]
    for ring, (n, L) in enumerate([(9, 235), (8, 185), (7, 130), (5, 80)]):
        for i in range(n): t.put(random.choice(ls), 256, 256, L, 360 * i / n + ring * 23, 0.7 + 0.17 * ring)
    return t.im
tiles = [twig("LeafSet002", 9, 96, 52), twig("LeafSet022", 8, 112, 60), twig("LeafSet013", 11, 112, 50), twig("LeafSet010", 7, 118, 64),
         twig("LeafSet024", 10, 88, 62), one("LeafSet018", 2), frond("LeafSet013", 26, 190, narrow=0.62), frond("LeafSet013", 30, 235, narrow=0.34),
         one("FlowerSet001"), heads(70, 74, 205), spikes(), brush(), seed(), heads(46, 74, 180, True), one("LeafSet023", 0), rosette()]
sheet = Image.new("RGBA", (T * 4, T * 4))
for i, t in enumerate(tiles):
    a = np.asarray(t).astype(np.float32); m = a[..., 3] > 60  # colour spreads out past the edges, so that small copies get no grey rim
    ix = nd.distance_transform_edt(~m, return_distances=False, return_indices=True); a[..., :3] = a[..., :3][tuple(ix)]; sheet.paste(Image.fromarray(a.astype(np.uint8), "RGBA"), ((i % 4) * T, (i // 4) * T))
sheet.save(out, quality=88, method=6, exact=True); bg = Image.new("RGBA", sheet.size, (60, 90, 50, 255)); bg.alpha_composite(sheet); bg.convert("RGB").resize((1000, 1000)).save("/srv/yard/leaves_look.jpg")
