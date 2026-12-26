"""Draws the wallpapers: original designs, made for this game. Red: the first ink, green: the second. The paper's own colour, and both inks, are chosen in the game.
python tools/papers.py [name ...]   writes assets/surf/p_<name>_a.webp"""
import math, os, random, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
N, S = 1024, 3; W = N * S; OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../assets/surf")
class Sheet:
    def __init__(s, seed=1): s.im = [Image.new("L", (W, W), 0) for _ in range(2)]; s.d = [ImageDraw.Draw(i) for i in s.im]; random.seed(seed); s.wrap = True
    def poly(s, p, ink=0, v=255, over=True):
        """points in 0..1, wrapped round every edge. over: hides the other ink underneath"""
        xs, ys = [a for a, _ in p], [b for _, b in p]
        for ox in range(-math.floor(max(xs)), 1 - math.floor(min(xs))):
            for oy in range(-math.floor(max(ys)), 1 - math.floor(min(ys))) if s.wrap else (0,):
                q = [((x + ox) * W, (y + oy) * W) for x, y in p]; s.d[ink].polygon(q, fill=v)
                if over: s.d[1 - ink].polygon(q, fill=0)
    def line(s, p, w, ink=0, v=255, w1=None, over=True):
        """a stroke of width w (to w1 at its end), as one outline"""
        n = len(p); a, b = [], []; w1 = w if w1 is None else w1
        for i, (x, y) in enumerate(p):
            x0, y0 = p[max(0, i - 1)]; x1, y1 = p[min(n - 1, i + 1)]; l = math.hypot(x1 - x0, y1 - y0) or 1; nx, ny = -(y1 - y0) / l, (x1 - x0) / l; h = (w + (w1 - w) * i / max(1, n - 1)) / 2; a.append((x + nx * h, y + ny * h)); b.append((x - nx * h, y - ny * h))
        s.poly(a + b[::-1], ink, v, over)
    def dot(s, x, y, r, ink=0, v=255, ry=None, turn=0, over=True): ry = ry or r; c, k = math.cos(turn), math.sin(turn); s.poly([(x + math.cos(t) * r * c - math.sin(t) * ry * k, y + math.cos(t) * r * k + math.sin(t) * ry * c) for t in np.linspace(0, 2 * math.pi, 48, endpoint=False)], ink, v, over)
    def leaf(s, x, y, a, L, w, ink=0, v=255, bend=.0, vein=True, tip=.45):
        """a leaf from its foot at x, y, pointing along a"""
        m = []; n = 22
        for i in range(n + 1): t = i / n; an = a + bend * t; m.append((x + math.cos(an) * L * t, y + math.sin(an) * L * t))
        l, r = [], []
        for i, (px, py) in enumerate(m): t = i / n; an = a + bend * 2 * t; h = w * math.sin(math.pi * t ** (tip * 1.6)) ** .9 * .5 if 0 < t < 1 else 0; l.append((px - math.sin(an) * h, py + math.cos(an) * h)); r.append((px + math.sin(an) * h, py - math.cos(an) * h))
        s.poly(l + r[::-1], ink, v)
        if vein: s.line(m[:-2], .0022, ink, 0, .0008, over=False)
        return m[-1]
    def save(s, name, soft=0, grain=0):
        c = [i.resize((N, N), Image.LANCZOS) for i in s.im]
        if soft: c = [i.filter(ImageFilter.GaussianBlur(soft)) for i in c]
        a = np.stack([np.asarray(c[0], np.float32), np.asarray(c[1], np.float32), np.zeros((N, N), np.float32)], -1)
        if grain: g = np.random.default_rng(3).normal(0, 1, (N, N)); g = np.real(np.fft.ifft2(np.fft.fft2(g) * np.exp(-((np.fft.fftfreq(N)[:, None] * 6) ** 2 + (np.fft.fftfreq(N)[None] * 60) ** 2) * 9))); g = (g - g.min()) / (g.max() - g.min()); a *= np.clip(1.15 - grain * g[..., None], 0, 1)
        Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f"{OUT}/p_{name}_a.webp", quality=90, method=5); print(name, [round(float(x), 3) for x in a.mean((0, 1)) / 255])
T = 2 * math.pi
def arc(x, y, r, a, b, n=40): return [(x + math.cos(t) * r, y + math.sin(t) * r) for t in np.linspace(a, b, n)]
def fans():
    s = Sheet(); s.wrap = False; nx, ny = 4, 8; r = 1 / nx / 2
    for j in range(-3, ny + 4):
        for i in range(-1, nx + 1): x, y = (i + (.5 if j % 2 else 0)) / nx, j / ny + 1 / ny; s.poly(arc(x, y, r, math.pi, T) + [(x + r, y + .0), (x, y + r), (x - r, y)], 0, 0); [s.line(arc(x, y, r * k, math.pi, T), w, 0) for k, w in ((.97, .006), (.80, .0025), (.40, .0035))]; [s.line([(x + math.cos(t) * r * .40, y + math.sin(t) * r * .40), (x + math.cos(t) * r * .78, y + math.sin(t) * r * .78)], .0012, 0, 255, .005) for t in np.linspace(math.pi * 1.05, math.pi * 1.95, 9)]; s.poly(arc(x, y, r * .30, math.pi, T), 1)
    s.save("fans")
def arches():
    s = Sheet(); nx = 3; ny = 4
    for j in range(ny):
        for i in range(nx):
            x, y = (i + (.5 if j % 2 else 0) + .5) / nx, (j + .5) / ny; r = .15; b = y + .118
            for k, ink in ((1, 0), (.78, None), (.70, 1), (.48, None), (.40, 0), (.18, None)): s.poly(arc(x, y, r * k * .78, math.pi, T) + [(x + r * k * .78, b), (x - r * k * .78, b)], ink or 0, 255 if ink is not None else 0)
    s.save("arches")
def botanic():
    s = Sheet(4)
    for c in range(4): # vines that climb without an end, each a little out of step with the next
        ph = c * 1.9; wave = lambda t: c / 4 + .11 + .055 * math.sin(2 * math.pi * t + ph) + .018 * math.sin(4 * math.pi * t + ph * 2.3)
        s.line([(wave(t), -t) for t in np.linspace(0, 1, 120)], .0042, 0, 190); n = 15
        for i in range(n):
            t = (i + .5 + random.uniform(-.18, .18)) / n; x, y = wave(t), -t; up = math.atan2(-.01, wave(t + .01) - wave(t)); side = 1 if i % 2 else -1
            if i % 5 == 2: # a small side shoot
                a = up + side * .8; q = [(x + math.cos(a - side * .5 * u) * .13 * u, y + math.sin(a - side * .5 * u) * .13 * u) for u in np.linspace(0, 1, 10)]; s.line(q, .0028, 0, 190, .001)
                for k in range(2, 10): an = a - side * .05 * k; s.leaf(*q[k], an + (.75 if k % 2 else -.75), .046 - .002 * k, .019, 1, random.randint(180, 250), 0)
                s.leaf(*q[-1], a - side * .5, .045, .017, 1, 230)
            else: L = random.uniform(.095, .145); s.leaf(x, y, up + side * random.uniform(.55, 1.0), L, L * random.uniform(.36, .44), 0, random.randint(165, 255), side * -.35)
    s.save("botanic", 0, .25)
def fern():
    s = Sheet(7)
    for x0, y0, a0, L0 in ((.22, 1.0, -1.45, .74), (.72, .52, -1.70, .74), (.98, .96, -1.3, .42), (.47, .45, -1.85, .40), (.04, .46, -1.65, .50), (.50, 1.02, -1.35, .50), (.86, .30, -1.2, .34), (.36, .62, -1.75, .34)):
        x, y, a = x0, y0, a0; n = 44; st = L0 / n; bend = random.choice((-1, 1)) * .011; pts = [(x, y)]
        for i in range(n): a += bend; x += math.cos(a) * st; y += math.sin(a) * st; pts.append((x, y))
        s.line(pts, .004, 0, 255, .001)
        for i in range(3, n): t = i / n; L = L0 * .27 * math.sin(math.pi * min(1, t * .86 + .14)) ** .8 * (1 - t * .55); an = a0 + bend * i; [s.leaf(*pts[i], an + sd * (1.12 - .35 * t), L, max(.006, st * .82), 0, 255 if sd > 0 else 205, sd * -.22, False, .3) for sd in (-1, 1)]
    s.save("fern", 0, .2)
def atomic():
    s = Sheet(3); ps = [(.16, .18, .15), (.62, .10, .10), (.86, .40, .15), (.40, .46, .13), (.12, .72, .11), (.62, .76, .16), (.93, .88, .08), (.33, .92, .08)]
    for x, y, r in ps:
        for i in range(8): t = i * T / 16 + .2; k = 1 if i % 2 == 0 else .62; s.line([(x - math.cos(t) * r * k, y - math.sin(t) * r * k), (x + math.cos(t) * r * k, y + math.sin(t) * r * k)], .0022, 0)
        for i in range(16): t = i * T / 16 + .2; k = 1 if i % 2 == 0 else .62; s.dot(x + math.cos(t) * r * k, y + math.sin(t) * r * k, .0085 if i % 2 == 0 else .005, 1 if i % 4 == 0 else 0)
        s.dot(x, y, .012, 1)
    for x, y in ((.38, .14), (.60, .38), (.14, .46), (.84, .63), (.36, .70), (.88, .12)): s.poly([(x, y - .035), (x + .012, y), (x, y + .035), (x - .012, y)], 1)
    s.save("atomic")
def ogee():
    s = Sheet(); nx, ny = 3, 2
    def shape(x, y, k): t = np.linspace(0, 1, 40); w, h = .5 / nx * k, .5 / ny * k; f = lambda u: (1 - math.cos(math.pi * u)) / 2; return [(x + w * f(u), y - h * (1 - u)) for u in t] + [(x + w * f(1 - u), y + h * u) for u in t] + [(x - w * f(u), y + h * (1 - u)) for u in t] + [(x - w * f(1 - u), y - h * u) for u in t]
    for j in range(ny * 2):
        for i in range(nx): x, y = (i + (.5 if j % 2 else 0)) / nx, j / ny / 2; s.poly(shape(x, y, .97), 0); s.poly(shape(x, y, .80), 0, 0); s.poly(shape(x, y, .66), 1); s.poly(shape(x, y, .44), 0, 0); s.poly(shape(x, y, .24), 0)
    s.save("ogee")
def sprig():
    s = Sheet(5)
    for j in range(5):
        for i in range(4):
            x, y = (i + (.5 if j % 2 else 0) + .25) / 4, (j + .82) / 5; a = -math.pi / 2 + random.uniform(-.45, .45); tip = (x + math.cos(a) * .115, y + math.sin(a) * .115); s.line([(x, y), tip], .0028)
            for k in range(1, 5): px, py = x + (tip[0] - x) * k / 5, y + (tip[1] - y) * k / 5; [s.leaf(px, py, a + sd * .8, .036, .015, 0, 255, 0, False) for sd in (-1, 1)]
            s.dot(*tip, .009, 1); s.dot(tip[0] - .014, tip[1] + .012, .006, 1); s.dot(tip[0] + .014, tip[1] + .010, .006, 1)
    s.save("sprig")
def stripe():
    s = Sheet()
    for i in range(4): x = (i + .5) / 4; s.poly([(x - .0625, 0), (x + .0625, 0), (x + .0625, 1), (x - .0625, 1)], 0); [s.poly([(q - .0025, 0), (q + .0025, 0), (q + .0025, 1), (q - .0025, 1)], 1) for q in (x + .125 - .012, x + .125 + .012)]
    s.save("stripe")
def damask():
    s = Sheet()
    for ox, oy in ((.25, .25), (.75, .75)):
        for sd in (-1, 1):
            m = lambda p: [(ox + sd * a * 1.32, oy + b) for a, b in p]
            s.line(m([(.012 + .16 * math.sin(math.pi * u) ** 1.2 * (1 - .25 * u), -.235 + .47 * u) for u in np.linspace(0, 1, 60)]), .012, 0, 255, .006)
            for y, a, L, w in ((.17, -.5, .17, .060), (.10, -.85, .19, .070), (.02, -1.05, .19, .066), (-.06, -1.2, .16, .054), (-.13, -1.35, .11, .040)):
                an = a if sd > 0 else math.pi - a; s.leaf(ox + sd * .008, oy + y, an, L, w, 0, 255, -.45 * sd); s.leaf(ox + sd * .012, oy + y - .012, an - .1 * sd, L * .55, w * .34, 0, 0, -.4 * sd, False)
            for q in range(5): t = q / 4; s.dot(ox + sd * (.055 + .035 * math.sin(t * 3)), oy + .185 + t * .045, .007 - t * .003)
        for sd in (-1, 1):
            for q in range(6): s.leaf(ox + sd * (.02 + .012 * q), oy + .13 - .04 * q, -math.pi / 2 + sd * (1.35 - .1 * q), .085, .022, 0, 255, -.6 * sd, False)
            for q in range(4): t = q * T / 8 + T / 16; s.leaf(ox + .5, oy, t + (sd < 0) * math.pi, .070, .026, 0, 255, 0, False)
        s.dot(ox + .5, oy, .016, 1); s.leaf(ox, oy + .06, -math.pi / 2, .24, .075, 0); s.leaf(ox, oy + .03, -math.pi / 2, .16, .034, 0, 0, 0, False); s.leaf(ox, oy + .02, -math.pi / 2, .12, .016, 1, 255, 0, False); s.dot(ox, oy + .215, .016); s.dot(ox, oy - .215, .010)
    s.save("damask")
def brush():
    s = Sheet(12)
    for i in range(70):
        x, y, a = random.random(), random.random(), random.uniform(-.5, .5) + (math.pi / 2 if random.random() < .35 else 0); L = random.uniform(.16, .36); w = random.uniform(.03, .075); ink = 0 if random.random() < .62 else 1; b = random.uniform(-1.2, 1.2); v = random.randint(130, 255); n = 18
        for h in range(n):
            o = (h / (n - 1) - .5) * w; st, en = random.uniform(0, .12), random.uniform(.80, 1); s.line([(x + math.cos(a + b * u) * L * u - math.sin(a + b * u) * o, y + math.sin(a + b * u) * L * u + math.cos(a + b * u) * o) for u in np.linspace(st, en, 16)], w / n * random.uniform(.7, 1.5), ink, int(v * random.uniform(.75, 1)), w / n * .5)
    s.save("brush", .6)
def lines():
    s = Sheet(8); n = 34
    for i in range(n):
        x = (i + .5) / n; p, q, k = random.random() * T, random.random() * T, random.uniform(.6, 1); s.line([(x + .0045 * math.sin(T * u + p) * k + .002 * math.sin(3 * T * u + q), u) for u in np.linspace(-.02, 1.02, 90)], .0032 * random.uniform(.6, 1.4), 1 if i % 9 == 4 else 0, 255)
    s.save("lines", .5)
def grid():
    s = Sheet()
    for i in range(4): s.poly([(i / 4 + .12, 0), (i / 4 + .126, 0), (i / 4 + .126, 1), (i / 4 + .12, 1)], 0); s.poly([(0, i / 4 + .12), (1, i / 4 + .12), (1, i / 4 + .126), (0, i / 4 + .126)], 0, over=False)
    for i in range(8): s.poly([(i / 8 + .06, 0), (i / 8 + .0612, 0), (i / 8 + .0612, 1), (i / 8 + .06, 1)], 1, 200, False); s.poly([(0, i / 8 + .06), (1, i / 8 + .06), (1, i / 8 + .0612), (0, i / 8 + .0612)], 1, 200, False)
    s.save("grid")
def facets():
    s = Sheet(21); n = 6; g = {}
    for i in range(n):
        for j in range(n): g[i, j] = ((i + random.uniform(-.34, .34)) / n, (j + random.uniform(-.34, .34)) / n)
    P = lambda i, j: (g[i % n, j % n][0] + i // n, g[i % n, j % n][1] + j // n)
    for i in range(n):
        for j in range(n):
            a, b, c, d = P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)
            for t in ((a, b, c), (a, c, d)) if random.random() < .5 else ((a, b, d), (b, c, d)): r = random.random(); s.poly(t, 0 if r < .72 else 1, int(random.choice((0, 60, 120, 180, 240)) if r < .72 else 220)); [s.line([t[k], t[(k + 1) % 3]], .0022, 0, 0) for k in range(3)]
    s.save("facets")
def flax():
    s = Sheet(31)
    for i in range(30):
        x = i / 15 % 1 + random.uniform(-.02, .02); y = 1.03 if i < 15 else .53; a = -math.pi / 2 + random.uniform(-.30, .30); L = random.uniform(.42, .72); s.leaf(x, y, a, L, .038, 0 if i % 4 else 1, random.randint(150, 255), random.uniform(-.35, .35), True, .32)
    s.save("flax", 0, .2)
def kowhai():
    s = Sheet(17)
    for x0, y0, a0, f in ((.05, .16, .35, 1), (.55, .66, .25, -1), (.52, .08, -.1, 1), (.02, .62, -.05, -1), (.30, .42, .2, -1), (.80, .92, .1, 1), (.80, .40, .3, 1), (.28, .90, .0, -1)):
        x, y, a = x0, y0, a0; pts = [(x, y)]
        for i in range(20): a += .03 * f; x += math.cos(a) * .023; y += math.sin(a) * .023; pts.append((x, y))
        s.line(pts, .0055, 0, 230, .002)
        for i in range(2, 20, 3):
            px, py = pts[i]; sd = 1 if i % 2 else -1; an = a0 + sd * 1.0; q = [(px + math.cos(an) * .10 * u, py + math.sin(an) * .10 * u) for u in np.linspace(0, 1, 8)]; s.line(q, .002)
            for k in range(1, 8): [s.leaf(*q[k], an + e * 1.2, .017, .010, 0, 215, 0, False) for e in (-1, 1)]
        for i in (4, 9, 14, 18): # hanging yellow flowers
            px, py = pts[i]; s.line([(px, py), (px + .006, py + .03)], .0022)
            for e in (-.32, 0, .3): s.leaf(px + .006, py + .026, math.pi / 2 + e, .068, .024, 1, 255 if e else 215, -e * .5, False, .55)
            s.dot(px + .006, py + .030, .009, 0, 230)
    s.save("kowhai")
ALL = dict(fans=fans, arches=arches, botanic=botanic, fern=fern, atomic=atomic, ogee=ogee, sprig=sprig, stripe=stripe, damask=damask, brush=brush, lines=lines, grid=grid, facets=facets, flax=flax, kowhai=kowhai)
if __name__ == "__main__":
    from multiprocessing import Pool
    with Pool(4) as p: [q.get() for q in [p.apply_async(ALL[k]) for k in (sys.argv[1:] or ALL)]]
