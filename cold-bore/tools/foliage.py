"""Plants assembled from cut-out cards (foliage_tex.py) plus bark. make(id) returns the same arrays load_prop does. ids: g_fir:<height>:<seed> etc."""
import math, json, numpy as np
V = lambda *a: np.array(a, float); U = lambda v: v / (np.linalg.norm(v) + 1e-9)
class B:
    def __init__(s, seed, lo=False): s.lo = lo; s.R = np.random.default_rng(seed); s.p, s.n, s.u, s.m = [], [], [], []; s.names = []; s.imgs = {}; s.bk = -1
    def mat(s, nm, col, nrm=None, rough=None, cut=True):
        if nm not in s.names: s.names.append(nm); s.imgs[nm] = [col, nrm, rough, 'MASK' if cut else 'OPAQUE']
        return s.names.index(nm)
    def card(s, nm): return s.mat(nm, f'../g_tex/{nm}.png')
    def bark(s, t): s.bk = s.mat('bark_' + t, f'../../tex/{t}/d.jpg', f'../../tex/{t}/n.jpg', f'../../tex/{t}/r.jpg', False); return s.bk
    def tri(s, P, N, T, m): s.p += P; s.n += N; s.u += [(min(.996, max(.004, a)), min(.996, max(.004, b))) for a, b in T] if m != s.bk else T; s.m.append(m)
    def quad(s, a, b, c, d, m, uv=((0, 1), (1, 1), (1, 0), (0, 0)), n=None):
        """corners bottom-left, bottom-right, top-right, top-left; image v runs down"""
        g = U(np.cross(b - a, d - a)); N = [g] * 4 if n is None else (n if isinstance(n, list) else [n] * 4); s.tri([a, b, c], [N[0], N[1], N[2]], [uv[0], uv[1], uv[2]], m); s.tri([a, c, d], [N[0], N[2], N[3]], [uv[0], uv[2], uv[3]], m)
    def limb(s, pts, r, m, k=6, rep=1.5):
        L = 0; ring = None
        for i, p in enumerate(pts):
            d = U(pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]); a = U(np.cross(d, V(0, 1, 0) if abs(d[1]) < .9 else V(1, 0, 0))); b = np.cross(d, a); th = np.linspace(0, 2 * math.pi, k + 1); rr = r[i]; N = [a * math.cos(t) + b * math.sin(t) for t in th]; Q = [p + n * rr for n in N]; L += np.linalg.norm(p - pts[i - 1]) if i else 0
            if ring:
                P0, N0, L0 = ring
                for j in range(k): v0, v1 = L0 / rep, L / rep; u0, u1 = j / k * max(1, round(6.28 * r[0] / rep)), (j + 1) / k * max(1, round(6.28 * r[0] / rep)); s.tri([P0[j], P0[j + 1], Q[j + 1]], [N0[j], N0[j + 1], N[j + 1]], [(u0, v0), (u1, v0), (u1, v1)], m); s.tri([P0[j], Q[j + 1], Q[j]], [N0[j], N[j + 1], N[j]], [(u0, v0), (u1, v1), (u0, v1)], m)
            ring = (Q, N, L)
    def frond(s, a, d, L, W, droop, m, seg=3, fold=.25, up=V(0, 0, 1), roll=0):
        """a strip along d whose image runs stem -> tip left to right; folded down the middle"""
        d = U(d); sd = U(np.cross(d, up)); z = np.cross(sd, d); sd, z = sd * math.cos(roll) + z * math.sin(roll), z * math.cos(roll) - sd * math.sin(roll); pr = None
        for i in range(seg + 1):
            t = i / seg; c = a + d * L * t * (1 - .18 * droop * t * t) + V(0, 0, -1) * droop * L * t * t; l, r = c + sd * W / 2 + z * W * fold * .5, c - sd * W / 2 + z * W * fold * .5
            if pr: n0 = U(z + V(0, 0, .6) + d * .35 * t); s.quad(pr[1], c, l, pr[0], m, ((pr[3], .5), (t, .5), (t, 0), (pr[3], 0)), n0); s.quad(pr[2], r, c, pr[1], m, ((pr[3], 1), (t, 1), (t, .5), (pr[3], .5)), n0)
            pr = (l, c, r, t)
    def out(s): return dict(pos=np.array(s.p), nrm=np.array(s.n), uv=np.array(s.u) * [1, -1] + [0, 1], mi=np.array(s.m), names=np.array(s.names), imgs=np.array(json.dumps(s.imgs)))
def fir(b, h):
    R = b.R; bk = b.bark('pine_bark'); m = b.card('fir'); lean = V(*R.normal(0, .015, 2), 0); b.limb([V(0, 0, -.3), V(0, 0, h * .35) + lean * h * .35, V(0, 0, h * .97) + lean * h], [h * .021 + .06, h * .015 + .03, .01], bk, 7); z = h * R.uniform(.09, .16); a = R.uniform(0, 6)
    while z < h * .985:
        t = z / h; r = h * .235 * (1 - t) ** .82 + .12; n = 4 if b.lo or t >= .7 else 5
        for k in range(n): an = a + k * 6.283 / n + R.normal(0, .14); el = .12 + t * .75 + R.normal(0, .06); L = r * R.uniform(.85, 1.12); b.frond(V(0, 0, z + R.uniform(-.08, .08)) + lean * z, V(math.cos(an) * math.cos(el), math.sin(an) * math.cos(el), math.sin(el)), L, L * (1.05 if b.lo else .86), R.uniform(.18, .42) * (1 - t) + .03, m, 1 if b.lo else 2, -.25)
        a += .55; z += max(.16, r * .19) * (1.9 if b.lo else 1)
    b.frond(V(0, 0, h * .93) + lean * h, V(0, .02, 1), h * .08, h * .05, 0, m, 1, up=V(0, 1, 0))
def tree(b, h, card, bark, crown=.62, spread=.36, n=60, size=.25, trunk=.024):
    if b.lo: n = int(n * .45); size *= 1.42
    R = b.R; bk = b.bark(bark); m = b.card(card); th = h * (1 - crown); top = V(*(R.normal(0, .03, 2) * h), th); b.limb([V(0, 0, -.3), V(0, 0, .25), top * .55 + V(0, 0, 0), top], [h * trunk * 1.8, h * trunk * 1.2, h * trunk, h * trunk * .85], bk, 8); C = V(top[0], top[1], th + h * crown * .48); ex = V(h * spread, h * spread, h * crown * .52)
    for k in range(5): an = k * 1.257 + R.uniform(-.3, .3); e = C + ex * V(math.cos(an) * .72, math.sin(an) * .72, R.uniform(-.25, .45)); mid = (top + e) / 2 + V(0, 0, -.04 * h); b.limb([top - V(0, 0, .1), mid, e], [h * trunk * .6, h * trunk * .38, .02], bk, 5)
    for i in range(n):
        q = i + .5; ph = math.acos(1 - 2 * q / n); an = math.pi * (1 + 5 ** .5) * q; d = V(math.cos(an) * math.sin(ph), math.sin(an) * math.sin(ph), math.cos(ph)); rr = R.uniform(.55, .95) * (1 + .18 * math.sin(an * 3 + ph * 4))
        if d[2] < -.55: continue
        c = C + ex * d * rr; w = h * size * R.uniform(.8, 1.2); f = U(d + V(*R.normal(0, .45, 3))); x = U(np.cross(V(0, 0, 1), f) + V(1e-3, 0, 0)); y = np.cross(f, x); t = R.uniform(-.7, .7); x, y = x * math.cos(t) + y * math.sin(t), y * math.cos(t) - x * math.sin(t); A = c - x * w / 2 - y * w * .4; nn = [U(d * .8 + V(0, 0, .35) + v * .35) for v in (-x - y, x - y, x + y, y - x)]; b.quad(A, A + x * w, A + x * w + y * w * .8, A + y * w * .8, m, n=nn)
def palm(b, h):
    R = b.R; bk = b.bark('palm_tree_bark'); m = b.card('palm'); an = R.uniform(0, 6.28); k = h * R.uniform(.06, .2); D = V(math.cos(an), math.sin(an), 0); f = lambda t: D * k * t * t + V(0, 0, h * t - .3 * (1 - t)); b.limb([f(t) for t in np.linspace(0, 1, 6)], [.24, .17, .15, .14, .135, .15], bk, 8, 1.0); T = f(1.0)
    for i in range(11 if b.lo else 20): a = i * 2.4; el = 1.25 - i / (10 if b.lo else 19) * 1.75; L = R.uniform(2.6, 3.4) * (h / 8) ** .3; b.frond(T, V(math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)), L, L * .42, R.uniform(.35, .6), m, 2 if b.lo else 4, -.35)
def giant(b, h):
    R = b.R; bk = b.bark('bark_brown_02'); b.limb([V(0, 0, -.4), V(0, 0, 1.0), V(.1, .1, h * .4), V(.3, .1, h * .78)], [1.05, .72, .55, .38], bk, 10, 2.5)
    for k in range(6): a = k * 1.05 + R.uniform(-.2, .2); d = V(math.cos(a), math.sin(a), 0); b.limb([d * .3 + V(0, 0, 2.6), d * 1.0 + V(0, 0, .9), d * 2.3 + V(0, 0, -.25)], [.22, .24, .12], bk, 6, 2.5)
    m = b.card('jung'); vm = b.card('vine')
    for k in range(7):
        a = k * .9 + R.uniform(-.2, .2); e = V(math.cos(a) * h * .33, math.sin(a) * h * .33, h * R.uniform(.82, 1.0)); b.limb([V(.3, .1, h * .72), e * V(.5, .5, 1) - V(0, 0, h * .05), e], [.2, .13, .04], bk, 5, 2.5)
        for i in range(11): c = e * V(R.uniform(.3, 1.15), R.uniform(.3, 1.15), 1) + V(*R.normal(0, h * .045, 2), R.uniform(-.06, .06) * h); w = h * R.uniform(.16, .23); f = U(V(*R.normal(0, .5, 2), 1)); x = U(np.cross(V(math.cos(i), math.sin(i), 0), f)); y = np.cross(f, x); A = c - x * w / 2 - y * w / 2; b.quad(A, A + x * w, A + x * w + y * w, A + y * w, m, n=U(V(0, 0, 1) + U(c - V(0, 0, h * .7)) * .6))
        if k % 2: q = e * V(.8, .8, 1); x = V(-math.sin(a), math.cos(a), 0) * 1.4; L = h * .42; b.quad(q - x - V(0, 0, L), q + x - V(0, 0, L), q + x, q - x, vm, n=V(0, 0, 1))
def bush(b, h, card='leaf', n=16):
    R = b.R; m = b.card(card)
    for i in range(n): a = i * 2.4; el = R.uniform(.15, 1.25); d = V(math.cos(a) * math.cos(el), math.sin(a) * math.cos(el), math.sin(el)); w = h * R.uniform(.85, 1.15); c = d * h * .30; x = U(np.cross(V(0, 0, 1), d)); y = U(np.cross(d, x) + d * .8); A = c - x * w / 2 - y * w * .15 + V(0, 0, 0); b.quad(A, A + x * w, A + x * w + y * w * .8, A + y * w * .8, m, n=[U(d + V(0, 0, .4) + v * .4) for v in (-x, x, x + y, y - x)])
def rosette(b, h, card, n, w=.4, el=(.3, 1.1), droop=.45):
    m = b.card(card); R = b.R
    for i in range(n): a = i * 2.4 + R.normal(0, .2); e = R.uniform(*el); b.frond(V(0, 0, .02), V(math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e)), h * R.uniform(.8, 1.2), h * w, droop, m, 3, -.25)
def tuft(b, h, card, n=3):
    m = b.card(card); R = b.R
    for i in range(n): a = i * math.pi / n + R.uniform(0, .5); x = V(math.cos(a), math.sin(a), 0) * h * .62; o = V(*R.normal(0, h * .08, 2), -.03); b.quad(o - x, o + x, o + x + V(0, 0, h), o - x + V(0, 0, h), m, n=V(0, 0, 1))
def sheet(b, w, card):
    """creeper hung on a wall: faces -y, foot at z=0 (vine: hangs down from z=0)"""
    m = b.card(card); R = b.R; z0 = -1 if card == 'vine' else 0
    for k in range(3 if card == 'ivy' else 2): q = w * R.uniform(.75, 1.05); x = R.uniform(-.25, .25) * w; z = (z0 + R.uniform(0, .12)) * w; y = -.05 - k * .07; t = R.uniform(-.06, .06) * w; b.quad(V(x - q / 2, y - t, z), V(x + q / 2, y + t, z), V(x + q / 2, y + t, z + q), V(x - q / 2, y - t, z + q), m, n=V(0, -1, .25))
K = dict(ivy=lambda b, h: sheet(b, h, 'ivy'), vine=lambda b, h: sheet(b, h, 'vine'), fir=fir, leaf=lambda b, h: tree(b, h, 'leaf', 'bark_brown_02'), plane=lambda b, h: tree(b, h, 'plane', 'bark_brown_02', .7, .33, 64), olive=lambda b, h: tree(b, h, 'olive', 'bark_brown_02', .72, .46, 44, .32, .045), jung=lambda b, h: tree(b, h, 'jung', 'bark_brown_02', .5, .42, 52, .27), palm=palm, giant=giant, bush=bush, jbush=lambda b, h: bush(b, h, 'jung'), hedge=lambda b, h: bush(b, h, 'leaf', 22), fern=lambda b, h: rosette(b, h, 'fern', 11, .55), broad=lambda b, h: rosette(b, h, 'broad', 9, .5, (.5, 1.3), .5), grass=lambda b, h: tuft(b, h, 'grass'), dry=lambda b, h: tuft(b, h, 'dry'), reed=lambda b, h: tuft(b, h, 'reed', 4))
def make(pid): lo = pid.endswith(':lo'); k, h, sd = (pid.removesuffix(':lo')[2:].split(':') + ['1'])[:3]; b = B(int(sd) * 7 + 3, lo); K[k](b, float(h)); return b.out()
