"""mapkit: builds a map from patches + scanned props, bakes its light in Cycles, writes files the game loads.
Authoring space: x east, y north, z up, metres. Exported as three.js space (x, z, -y).
Light is split so the phone can relight detail: indirect RGB (sky, bounce, lamps) and a sun-visibility mask."""
import bpy, sys, os, math, json, hashlib, time
import numpy as np
from mathutils import Vector, Matrix
from PIL import Image
CACHE = os.environ.get('CB_CACHE', '/tmp/claude-0/s/315556621083/scratchpad'); PH = CACHE + '/ph'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a')
T0 = time.time()
def log(*a): print(f'[{time.time()-T0:6.1f}s]', *a, flush=True)
V = lambda *a: np.array(a, float)

class Map:
    def __init__(s, name, **meta):
        s.name = name; s.meta = meta; s.patches = []; s.solids = []; s.col = []; s.props = []; s.cards = []; s.ladders = []; s.mats = {}; s.lamps = []; s.spawns = {'a': [], 'b': [], 'f': []}; s.marks = {}; s.rng = np.random.default_rng(meta.get('seed', 1)); s.xf = [np.eye(4)]
    # ---- materials: tex = Poly Haven id, m = metres per tile
    def mat(s, key, tex, m=2.0, tint=(1, 1, 1), rough=1.0, metal=0.0, spec=1.0, bump=1.0, emit=None, water=0, res=1024, var=1.0, collide=True, snow=0.0, wet=0.0): s.mats[key] = dict(tex=tex, m=m, tint=list(tint), rough=rough, metal=metal, spec=spec, bump=bump, emit=emit, res=res, var=var, snow=snow, wet=wet, water=water); return key
    # ---- transform stack, for rotated buildings
    def push(s, x=0, y=0, z=0, rot=0): c, n = math.cos(math.radians(rot)), math.sin(math.radians(rot)); s.xf.append(s.xf[-1] @ np.array([[c, -n, 0, x], [n, c, 0, y], [0, 0, 1, z], [0, 0, 0, 1]])); return s
    def pop(s): s.xf.pop()
    def P(s, p): return (s.xf[-1] @ np.array([*p, 1.0]))[:3]
    # ---- a patch is a grid of points; everything solid is made of them
    def patch(s, pts, mat, nrm=None, uvs=None, solid=True, dens=1.0, size=None, bake=True):
        """pts: (nv, nu, 3) already in world space, counter-clockwise seen from the lit side."""
        pts = np.asarray(pts, float); du = np.linalg.norm(np.diff(pts, axis=1), axis=2).sum(1).max(); dv = np.linalg.norm(np.diff(pts, axis=0), axis=2).sum(0).max()
        if du < 1e-4 or dv < 1e-4: return
        s.patches.append(dict(p=pts, m=mat, n=nrm, uv=uvs, w=du, h=dv, solid=solid, d=dens, bake=bake))
        if solid: s.col.append(pts)
    def quad(s, a, b, c, d, mat, solid=True, dens=1.0, uvs=None): a, b, c, d = (s.P(q) for q in (a, b, c, d)); s.patch([[a, b], [d, c]], mat, solid=solid, dens=dens, uvs=uvs)
    def box(s, x0, y0, z0, x1, y1, z1, mat, top=None, skip='', solid=True, dens=1.0, hide=True):
        """skip: any of n s e w t b"""
        if x1 < x0: x0, x1 = x1, x0
        if y1 < y0: y0, y1 = y1, y0
        q = lambda f, *a, m=mat: None if f in skip else s.quad(*a, m, solid=solid, dens=dens)
        q('s', (x0, y0, z0), (x1, y0, z0), (x1, y0, z1), (x0, y0, z1)); q('n', (x1, y1, z0), (x0, y1, z0), (x0, y1, z1), (x1, y1, z1)); q('w', (x0, y1, z0), (x0, y0, z0), (x0, y0, z1), (x0, y1, z1)); q('e', (x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1))
        q('t', (x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1), m=top or mat); q('b', (x0, y1, z0), (x1, y1, z0), (x1, y0, z0), (x0, y0, z0))
        if hide: s.solids.append((np.linalg.inv(s.xf[-1]), x0, y0, z0, x1, y1, z1))
    def cyl(s, x, y, z0, z1, r, mat, r1=None, n=12, cap=True, solid=True, capmat=None, dens=1.0, a0=0, a1=360):
        r1 = r if r1 is None else r1; an = np.radians(np.linspace(a0, a1, n + 1)); P = [[s.P((x + R * math.cos(a), y + R * math.sin(a), z)) for a in an] for R, z in ((r, z0), (r1, z1))]; k = s.xf[-1][:3, :3]; sl = (r - r1) / max(z1 - z0, 1e-3); N = [[k @ V(math.cos(a), math.sin(a), sl) for a in an]] * 2
        s.patch(P, mat, nrm=N, solid=solid, dens=dens)
        if cap: c = [s.P((x, y, z1))] * (n + 1); s.patch([P[1], c], capmat or mat, solid=solid, dens=dens, nrm=[[k @ V(0, 0, 1)] * (n + 1)] * 2, uvs='xy')
    def tube(s, pts, r, mat, n=8, solid=False, dens=.5):
        """pipe through points"""
        pts = [V(*p) for p in pts]
        for a, b in zip(pts, pts[1:]):
            d = b - a; L = np.linalg.norm(d); d = d / L; u = np.cross(d, V(0, 0, 1)) if abs(d[2]) < .9 else np.cross(d, V(1, 0, 0)); u /= np.linalg.norm(u); w = np.cross(d, u); an = np.linspace(0, 2 * math.pi, n + 1); k = s.xf[-1][:3, :3]
            s.patch([[s.P(q + r * (u * math.cos(t) + w * math.sin(t))) for t in an] for q in (a, b)], mat, nrm=[[k @ (u * math.cos(t) + w * math.sin(t)) for t in an]] * 2, solid=solid, dens=dens)
    def beam(s, a, b, w, h, mat, solid=False, dens=.6):
        a, b = V(*a), V(*b); d = b - a; d = d / np.linalg.norm(d); u = np.cross(d, V(0, 0, 1)); u = V(1, 0, 0) if np.linalg.norm(u) < .01 else u / np.linalg.norm(u); v = np.cross(u, d); u = u * w / 2; v = v * h / 2; C = [-u - v, u - v, u + v, -u + v]
        for i in range(4): j = (i + 1) % 4; s.quad(a + C[j], a + C[i], b + C[i], b + C[j], mat, solid=solid, dens=dens)
        s.quad(a + C[0], a + C[1], a + C[2], a + C[3], mat, solid=solid, dens=dens); s.quad(b + C[3], b + C[2], b + C[1], b + C[0], mat, solid=solid, dens=dens)
    def ibeam(s, a, b, w, h, mat, solid=False):
        a, b = V(*a), V(*b); vert = abs((b - a)[2]) > .9 * np.linalg.norm(b - a); up = V(0, 1, 0) if vert else V(0, 0, 1); t = .05
        s.beam(a + up * (h / 2 - t / 2), b + up * (h / 2 - t / 2), w, t, mat, solid) if not vert else s.box(a[0] - w / 2, a[1] + h / 2 - t, a[2], a[0] + w / 2, a[1] + h / 2, b[2], mat, solid=solid)
        s.beam(a - up * (h / 2 - t / 2), b - up * (h / 2 - t / 2), w, t, mat, solid) if not vert else s.box(a[0] - w / 2, a[1] - h / 2, a[2], a[0] + w / 2, a[1] - h / 2 + t, b[2], mat, solid=solid)
        s.beam(a, b, t, h - 2 * t, mat, solid) if not vert else s.box(a[0] - t / 2, a[1] - h / 2 + t, a[2], a[0] + t / 2, a[1] + h / 2 - t, b[2], mat, solid=solid)
    def wall(s, a, b, z0, z1, th, mat, holes=(), inner=None, reveal=None, cap=None, ends=True):
        """wall from a to b (2D); outside is on the right-hand side of a->b. holes: (along0, along1, z0, z1)"""
        a, b = V(*a), V(*b); L = np.linalg.norm(b - a); ang = math.degrees(math.atan2(*(b - a)[::-1])); s.push(a[0], a[1], 0, ang); inner = inner or mat; reveal = reveal or mat
        xs = sorted({0, L, *[h[0] for h in holes], *[h[1] for h in holes]}); 
        for x0, x1 in zip(xs, xs[1:]):
            if x1 - x0 < 1e-4: continue
            hs = sorted([h for h in holes if h[0] <= x0 + 1e-4 and h[1] >= x1 - 1e-4], key=lambda h: h[2]); z = z0
            for h in [*hs, (0, 0, z1, z1)]:
                if h[2] - z > 1e-3:
                    s.quad((x0, 0, z), (x1, 0, z), (x1, 0, h[2]), (x0, 0, h[2]), mat); s.quad((x1, th, z), (x0, th, z), (x0, th, h[2]), (x1, th, h[2]), inner)
                    s.solids.append((np.linalg.inv(s.xf[-1]), x0, 0, z, x1, th, h[2]))
                z = h[3]
        for h0, h1, q0, q1 in holes:
            s.quad((h0, 0, q0), (h1, 0, q0), (h1, th, q0), (h0, th, q0), reveal); s.quad((h0, th, q1), (h1, th, q1), (h1, 0, q1), (h0, 0, q1), reveal); s.quad((h0, th, q0), (h0, th, q1), (h0, 0, q1), (h0, 0, q0), reveal); s.quad((h1, 0, q0), (h1, 0, q1), (h1, th, q1), (h1, th, q0), reveal)
        s.quad((0, 0, z1), (L, 0, z1), (L, th, z1), (0, th, z1), cap or reveal)
        e = .012; ends and (s.quad((e, th, z0), (e, 0, z0), (e, 0, z1), (e, th, z1), reveal), s.quad((L - e, 0, z0), (L - e, th, z0), (L - e, th, z1), (L - e, 0, z1), reveal))
        s.pop()
    def slab(s, x0, y0, x1, y1, z0, z1, mat, holes=(), top=None, bot=None):
        """floor slab with rectangular holes (x0,y0,x1,y1)"""
        xs = sorted({x0, x1, *[h[0] for h in holes], *[h[2] for h in holes]}); ys = sorted({y0, y1, *[h[1] for h in holes], *[h[3] for h in holes]})
        inh = lambda x, y: any(h[0] < x < h[2] and h[1] < y < h[3] for h in holes)
        for a, b in zip(xs, xs[1:]):
            run = None
            for c, d in [*zip(ys, ys[1:]), (None, None)]:
                hole = c is None or inh((a + b) / 2, (c + d) / 2)
                if not hole: run = [run[0] if run else c, d]
                if hole and run: s.quad((a, run[0], z1), (b, run[0], z1), (b, run[1], z1), (a, run[1], z1), top or mat); s.quad((a, run[1], z0), (b, run[1], z0), (b, run[0], z0), (a, run[0], z0), bot or mat); s.solids.append((np.linalg.inv(s.xf[-1]), a, run[0], z0, b, run[1], z1)); run = None
        for q in [(x0, y0, x1, y1, 1), *[(*h, 0) for h in holes]]:
            a, b, c, d, o = q; c4 = [(a, b), (c, b), (c, d), (a, d)]
            for i in range(4): p, r = c4[i], c4[(i + 1) % 4]; p, r = (p, r) if o else (r, p); s.quad((*p, z0), (*r, z0), (*r, z1), (*p, z1), mat)
    def stairs(s, x, y, z0, z1, w, run, rot, mat, side=None, rail=None):
        """climbs along +y (before rot) from (x,y,z0); w = width, run = length. Smooth ramp collider."""
        n = max(2, round((z1 - z0) / .19)); s.push(x, y, 0, rot); side = side or mat; dy, dz = run / n, (z1 - z0) / n
        for i in range(n):
            y0, z = i * dy, z0 + i * dz; s.quad((-w / 2, y0, z), (w / 2, y0, z), (w / 2, y0, z + dz), (-w / 2, y0, z + dz), mat, solid=False, dens=.7); s.quad((-w / 2, y0, z + dz), (w / 2, y0, z + dz), (w / 2, y0 + dy, z + dz), (-w / 2, y0 + dy, z + dz), mat, solid=False, dens=.7)
            for sx in (-1, 1): X = sx * w / 2; q = [(X, y0, max(z0, z - .45)), (X, y0 + dy, max(z0, z + dz - .45)), (X, y0 + dy, z + dz), (X, y0, z + dz)]; s.quad(*(q if sx > 0 else q[::-1]), side, solid=False, dens=.5)
        s.quad((w / 2, 0, z0 - .0), (-w / 2, 0, z0 - .0), (-w / 2, run, z1 - .45), (w / 2, run, z1 - .45), side, solid=False)
        a = [s.P(p) for p in ((-w / 2, -.12, z0), (w / 2, -.12, z0), (w / 2, run, z1), (-w / 2, run, z1))]; s.col.append(np.array([[a[0], a[1]], [a[3], a[2]]])); s.col.append(np.array([[a[1], a[0]], [a[2], a[3]]]) - V(0, 0, .3))
        for sx in (-1, 1): p, q = s.P((sx * w / 2, 0, z0 - .3)), s.P((sx * w / 2, run, z1 - .3)); u = V(0, 0, .3); s.col.append(np.array([[p, q], [p + u, q + u]]))
        if rail:
            for sx in (-1, 1):
                X = sx * (w / 2 - .04); s.tube([(X, .1, z0 + 1), (X, run, z1 + 1)], .025, rail, n=6); s.tube([(X, .1, z0 + .55), (X, run, z1 + .55)], .018, rail, n=5)
                for k in np.linspace(.1, run, max(2, int(run / 1.3) + 1)): z = z0 + (z1 - z0) * k / run; s.tube([(X, k, z), (X, k, z + 1)], .022, rail, n=5)
        s.pop()
    def rail(s, pts, z, mat, h=1.05, post=1.6, solid=True):
        for a, b in zip(pts, pts[1:]):
            A, B = V(*a, z), V(*b, z); L = np.linalg.norm(B - A); u = V(0, 0, 1)
            for k, r in ((h, .025), (h * .52, .018)): s.tube([A + u * k, B + u * k], r, mat, n=6)
            for t in np.linspace(0, 1, max(2, int(L / post) + 1)): p = A + (B - A) * t; s.tube([p, p + u * h], .022, mat, n=5)
            s.beam(A + u * .06, B + u * .06, .02, .12, mat)
            if solid: p, q = s.P(A), s.P(B); s.col.append(np.array([[p, q], [p + u * h, q + u * h]]))
    def ladder(s, x, y, z0, z1, rot, mat, cage=False):
        """rot: direction you face when climbing (0 = facing +y). Stand-off built in; top step-off is forward."""
        s.push(x, y, 0, rot)
        for sx in (-.24, .24): s.beam((sx, 0, z0), (sx, 0, z1 + 1.0), .05, .05, mat)
        for z in np.arange(z0 + .3, z1 + .02, .3): s.tube([(-.24, 0, z), (.24, 0, z)], .016, mat, n=5)
        if cage:
            an = np.radians(np.linspace(200, 340, 6))
            for z in np.arange(z0 + 2.4, z1 + 1, 1.0): c = [(-.24, 0), *[(.4 * math.cos(a), -.18 + .5 * math.sin(a)) for a in an], (.24, 0)]; [s.beam((*p, z), (*q, z), .012, .05, mat) for p, q in zip(c, c[1:])]
            for a in an: s.beam((.4 * math.cos(a), -.18 + .5 * math.sin(a), z0 + 2.4), (.4 * math.cos(a), -.18 + .5 * math.sin(a), z1 + .9), .03, .012, mat)
        f = s.P((0, 1, 0)) - s.P((0, 0, 0)); p = s.P((0, 0, 0)); b = s.meta['bounds']; (b[0] - 3 < p[0] < b[3] + 3 and b[1] - 3 < p[1] < b[4] + 3) and s.ladders.append(dict(x=p[0], y=p[1], z0=s.P((0, 0, z0))[2], z1=s.P((0, 0, z1))[2], fx=f[0], fy=f[1])); s.pop()
    def terrain(s, x0, y0, x1, y1, step, fn, mat, dens=1.0, solid=True):
        nx, ny = max(1, round((x1 - x0) / step)), max(1, round((y1 - y0) / step)); g = np.array([[[x, y, fn(x, y)] for x in np.linspace(x0, x1, nx + 1)] for y in np.linspace(y0, y1, ny + 1)]); e = .25
        n = np.array([[V(fn(p[0] - e, p[1]) - fn(p[0] + e, p[1]), fn(p[0], p[1] - e) - fn(p[0], p[1] + e), 2 * e) for p in r] for r in g]); n /= np.linalg.norm(n, axis=2, keepdims=True); s.patch(g, mat, nrm=n, dens=dens, solid=solid)
    # ---- scanned props. col: 'box' | 'hull' (box shrunk a touch) | None
    def prop(s, pid, x, y, z=0, rot=0, sc=1.0, col='box', tris=700, tex=512, tilt=(0, 0), pick='', tint=(1, 1, 1), origin='base'):
        q = s.P((x, y, z)); b = s.meta['bounds']
        if pid.startswith('g_') and not (b[0] - 9 < q[0] < b[3] + 9 and b[1] - 9 < q[1] < b[4] + 9): pid += ':lo'
        s.props.append(dict(id=pid, m=s.xf[-1] @ np.array(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(rot), 4, 'Z') @ Matrix.Rotation(math.radians(tilt[0]), 4, 'X') @ Matrix.Rotation(math.radians(tilt[1]), 4, 'Y') @ Matrix.Scale(sc, 4)), col=col, tris=tris, tex=tex, pick=pick, tint=tint, origin=origin))
    def lamp(s, x, y, z, color, power, r=.15, spot=None, aim=None): s.lamps.append((s.P((x, y, z)), color, power, r, spot, aim))
    def spawn(s, team, x, y, z=0, yaw=0): p = s.P((x, y, z)); s.spawns[team].append([p[0], p[2], -p[1], math.radians(yaw)])
    def seat(s, x, y, z=0, yaw=0): p = s.P((x, y, z)); a = math.degrees(math.atan2(s.xf[-1][1, 0], s.xf[-1][0, 0])); s.marks.setdefault('sit', []).append([float(p[0]), float(p[2]), float(-p[1]), math.radians(yaw + a)])
    def mark(s, k, *pts): s.marks.setdefault(k, []).extend([[float(q[0]), float(q[2]), float(-q[1])] for q in (s.P(p) for p in pts)])

    # =================================================================== build
    def _prep(s):
        inv = np.array([q[0] for q in s.solids]); lo = np.array([q[1:4] for q in s.solids]) - .001; hi = np.array([q[4:7] for q in s.solids]) + .001; fw = np.linalg.inv(inv); C = np.array([[x, y, z] for x in (0, 1) for y in (0, 1) for z in (0, 1)]); c = lo[:, None] * (1 - C) + hi[:, None] * C; w = np.einsum('nij,nkj->nki', fw[:, :3, :3], c) + fw[:, None, :3, 3]; s._s = (inv, lo, hi, w.min(1), w.max(1))
    def _allinside(s, Q):
        inv, lo, hi, a, b = s._s; m = np.nonzero(((a <= Q.max(0)) & (b >= Q.min(0))).all(1))[0]
        if not len(m): return False
        q = np.einsum('nij,kj->nki', inv[m][:, :3, :3], Q) + inv[m][:, None, :3, 3]; return bool(((q > lo[m][:, None]) & (q < hi[m][:, None])).all(2).any(0).all())
    def cull(s):
        keep = []; s._prep()
        for q in s.patches:
            p = q['p']
            if p.shape[:2] == (2, 2) and q['bake']:
                a, b, d, c = p[0, 0], p[0, 1], p[1, 0], p[1, 1]; n = np.cross(b - a, d - a); n = n / (np.linalg.norm(n) + 1e-9)
                if s._allinside(np.array([(a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + c * u) * v + n * .012 for u in (.04, .5, .96) for v in (.04, .5, .96)])): continue
            keep.append(q)
        log('patches', len(s.patches), '->', len(keep)); s.patches = keep
        s.stack()
    def stack(s):
        """Two level faces at the same height shade each other black and flicker: lift the smaller one a hair above the larger."""
        F = []
        for k in s.patches:
            p = k['p']
            if p.shape[:2] != (2, 2) or not k['bake'] or np.ptp(p[..., 2]) > .002: continue
            e, f = p[0, 1] - p[0, 0], p[1, 0] - p[0, 0]; n = np.cross(e, f)
            if n[2] <= 1e-6 or min(abs(e[0]), abs(e[1])) > .01: continue
            P = p.reshape(-1, 3); F.append((float(n[2]), P.min(0), P.max(0), k))
        F.sort(key=lambda q: -q[0]); up = 0
        lv = []
        for i, (_, lo, hi, k) in enumerate(F):
            l = 0
            for j in range(i):
                if abs(F[j][1][2] - lo[2]) < .004 and (np.minimum(F[j][2][:2], hi[:2]) - np.maximum(F[j][1][:2], lo[:2]) > .03).all(): l = max(l, lv[j] + 1)
            lv.append(l)
        for l, (_, lo, hi, k) in zip(lv, F):
            if l: k['p'] = k['p'] + np.array([0, 0, .007 * l]); up += 1
        log('level faces lifted', up, 'deepest', max(lv, default=0))
    def pack(s, size, pad):
        R = [q for q in s.patches if q['bake']]; area = sum(q['w'] * q['h'] * q['d'] ** 2 for q in R); lo, hi = .5, 60.0
        def tr(k):
            it = sorted(((max(2, math.ceil(min(q['h'] * q['d'] * k, size * .98 - 2 * pad))) + 2 * pad, max(2, math.ceil(min(q['w'] * q['d'] * k, size * .98 - 2 * pad))) + 2 * pad, i) for i, q in enumerate(R)), key=lambda t: -t[0] if t[0] <= t[1] else -t[1]); x = y = row = 0; pos = {}
            for h, w, i in it:
                rot = h > w and h <= size; a, b = (h, w) if rot else (w, h)   # lay long side flat
                if x + a > size: y += row; x = row = 0
                row = max(row, b)
                if y + b > size: return None
                pos[i] = (x, y, a, b, rot); x += a
            return pos
        best = None
        for _ in range(18):
            k = (lo + hi) / 2; r = tr(k)
            if r: best, lo, bk = r, k, k
            else: hi = k
        for i, q in enumerate(R): q['r'] = best[i]
        log(f'lightmap {size}: {bk:.1f} texels/m over {area:.0f} m2'); return bk
    def mesh(s, size, pad):
        """merge patches into arrays: pos, nrm, uv0, uv1, tri, mat"""
        P, N, U, L, Tr, M = [], [], [], [], [], []; o = 0; keys = list(s.mats)
        for q in s.patches:
            p = q['p']; nv, nu = p.shape[:2]; mt = s.mats[q['m']]; k = 1 / mt['m']
            if q['n'] is not None: n = np.asarray(q['n'], float)
            else: a = p[0, -1] - p[0, 0]; b = p[-1, 0] - p[0, 0]; g = np.cross(a, b); g = g / (np.linalg.norm(g) + 1e-9); n = np.broadcast_to(g, p.shape)
            g = np.abs(n.reshape(-1, 3).mean(0)); xy = isinstance(q['uv'], str); cu = np.concatenate([np.zeros((nv, 1)), np.cumsum(np.linalg.norm(np.diff(p, axis=1), axis=2), 1)], 1); 
            if isinstance(q['uv'], (list, np.ndarray)): u = np.asarray(q['uv'], float).reshape(nv, nu, 2)
            elif g.max() < .8 and not xy and nu > 2: u = np.stack([cu.max(0)[None].repeat(nv, 0) * k, p[..., 2] * k], 2)      # tubes and cylinders: wrap round
            elif g[2] > .9 or xy: u = p[..., [0, 1]] * k
            else:
                gn = n.reshape(-1, 3).mean(0); h = V(-gn[1], gn[0], 0); h = h / (np.linalg.norm(h) + 1e-9); vv = np.cross(gn, h); u = np.stack([p @ h * k, p @ vv * k], 2)
            x, y, w, h, rot = q.get('r', (0, 0, 4, 4, False)); a = (np.arange(nu) / (nu - 1)) if q['n'] is None or nu == 2 else cu.max(0) / cu.max(); b = np.arange(nv) / (nv - 1); A, B = np.meshgrid(a, b)
            if rot: A, B = B, A
            e = pad - .5 + .5; lx = (x + e + A * (w - 2 * e)) / size; ly = 1 - (y + e + B * (h - 2 * e)) / size
            P.append(p.reshape(-1, 3)); N.append(n.reshape(-1, 3)); U.append(u.reshape(-1, 2)); L.append(np.stack([lx, ly], 2).reshape(-1, 2))
            i = np.arange(nv * nu).reshape(nv, nu) + o; a, b, c, d = i[:-1, :-1].ravel(), i[:-1, 1:].ravel(), i[1:, 1:].ravel(), i[1:, :-1].ravel(); t = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); Tr.append(t); M.append(np.full(len(t), keys.index(q['m']))); o += nv * nu
        return [np.concatenate(z) for z in (P, N, U, L, Tr, M)]

# ------------------------------------------------------------------ props library: gltf -> decimated arrays, cached
def load_prop(pid, tris, tex, pick, origin):
    if pid.startswith('g_'): import foliage; return foliage.make(pid)
    key = hashlib.md5(f'{pid}|{tris}|{pick}|{origin}|v5'.encode()).hexdigest()[:10]; f = f'{CACHE}/cache/{pid}_{key}.npz'; os.makedirs(CACHE + '/cache', exist_ok=True)
    if os.path.exists(f): return dict(np.load(f, allow_pickle=True))
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/models/{pid}/{pid}.gltf'); new = [o for o in bpy.data.objects if o not in before]; me = [o for o in new if o.type == 'MESH' and pick in o.name and not any(f'LOD{k}' in o.name for k in (1, 2, 3))]; 
    if not me: raise SystemExit(f'prop {pid}/{pick}: nothing matches')
    tot = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in me); pos, nrm, uv, mi, names = [], [], [], [], []
    for o in me:
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); r = tris / tot
        if r < 1 and n > 30: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(r, 12 / n); d.use_collapse_triangulate = True
        if r < 1 and n > 30 and len(o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.polygons) > 1.5 * max(12, n * r): o.modifiers.clear(); o.modifiers.new('w', 'WELD').merge_threshold = 2e-4 * max(o.dimensions); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = max(r, 12 / n); d.use_collapse_triangulate = True
        e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m = e.to_mesh(); m.calc_loop_triangles(); W = np.array(o.matrix_world); NW = np.linalg.inv(W[:3, :3]).T
        li = np.array([t.loops[:] for t in m.loop_triangles]).ravel(); vi = np.array([t.vertices[:] for t in m.loop_triangles]).ravel(); co = np.array([v.co[:] for v in m.vertices]); cn = np.array([c.vector[:] for c in m.corner_normals]); u = np.array([x.uv[:] for x in m.uv_layers[0].data])
        pos.append(co[vi] @ W[:3, :3].T + W[:3, 3]); q = cn[li] @ NW.T; nrm.append(q / np.linalg.norm(q, axis=1, keepdims=True)); uv.append(u[li]); 
        for t in m.loop_triangles:
            nm = o.material_slots[t.material_index].material.name.split('.')[0] if o.material_slots else 'none'
            if nm not in names: names.append(nm)
            mi.append(names.index(nm))
    pos, nrm, uv, mi = np.concatenate(pos), np.concatenate(nrm), np.concatenate(uv), np.array(mi); lo, hi = pos.min(0), pos.max(0)
    if origin == 'base': pos = pos - V((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2])
    imgs = {}; g = json.load(open(f'{PH}/models/{pid}/{pid}.gltf'))
    for m in g['materials']:
        gi = lambda t: g['images'][g['textures'][t['index']]['source']]['uri'] if t else None; p = m.get('pbrMetallicRoughness', {}); imgs[m['name'].split('.')[0]] = [gi(p.get('baseColorTexture')), gi(m.get('normalTexture')), gi(p.get('metallicRoughnessTexture')), m.get('alphaMode', 'OPAQUE')]
    for o in new: bpy.data.objects.remove(o)
    d = dict(pos=pos, nrm=nrm, uv=uv, mi=mi, names=np.array(names), imgs=np.array(json.dumps(imgs))); np.savez_compressed(f, **d); return d

def webp(im, path, q): os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, 'WEBP', quality=q, method=5)
def pack_tex(key, col, nrm, rough, ao, res, metal=None, alpha=None):
    """colour+roughness-in-alpha would lose colour in lossy webp, so: _c = colour (alpha kept only for cut-outs), _n = normal xy + roughness in blue"""
    d = f'{OUT}/../../art/tex'
    if os.path.exists(f'{d}/{key}_n.webp') and os.path.exists(f'{d}/{key}_c.webp'): return
    I = lambda p, m='RGB': Image.open(p).convert(m).resize((res, res), Image.LANCZOS)
    c = I(col)
    if ao: a = np.asarray(I(ao, 'L'), float)[..., None] / 255; c = Image.fromarray((np.asarray(c, float) * (.35 + .65 * a)).clip(0, 255).astype('uint8'))
    if alpha: c = c.convert('RGBA'); c.putalpha(I(alpha, 'RGBA').split()[3])
    webp(c, f'{d}/{key}_c.webp', 82)
    n = np.asarray(I(nrm) if nrm else Image.new('RGB', (res, res), (128, 128, 255))).copy(); r = np.asarray(I(rough)) if rough else None; n[..., 2] = 170 if r is None else r[..., 1] if metal else r[..., 0]; webp(Image.fromarray(n), f'{d}/{key}_n.webp', 84)

def bake(M, size=4096, spp=96, sunspp=12, quick=False):
    """everything from here on is Cycles"""
    if quick: size, spp, sunspp = size // 2, max(16, spp // 6), 6
    pad = 4 if size >= 4096 else 2; name = M.name; mt = M.meta
    if 'skylum' in mt: mt['skypower'] = mt['skylum'] / (sum(json.load(open(f"{OUT}/sky/{mt['sky']}.json"))['avg']) / 3)
    bpy.ops.wm.read_factory_settings(use_empty=True); M.cull(); dens = M.pack(size, pad); P, N, U, L, Tr, Mi = M.mesh(size, pad); keys = list(M.mats); log('static tris', len(Tr))
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 6; sc.cycles.diffuse_bounces = 5; sc.cycles.caustics_reflective = sc.cycles.caustics_refractive = False; sc.cycles.sample_clamp_indirect = 8; sc.cycles.use_adaptive_sampling = False
    # ---- props
    PR = []; pm = {}; o = 0
    for p in M.props:
        d = load_prop(p['id'], p['tris'], p['tex'], p['pick'], p['origin']); m = p['m']; pos = d['pos'] @ m[:3, :3].T + m[:3, 3]; nn = d['nrm'] @ np.linalg.inv(m[:3, :3]); nn /= np.linalg.norm(nn, axis=1, keepdims=True); im = json.loads(str(d['imgs']))
        for k, nm in enumerate(d['names']):
            if str(nm) not in im: nm = next(iter(im))
            sel = np.repeat(d['mi'] == k, 3); mk = (p['id'], str(nm), tuple(p['tint'])); 
            c, n, r, al = im[str(nm)]; key = f"p_g_{nm}" if p['id'].startswith('g_') else f"p_{p['id']}_{nm}"[:60]; mk = ('g', str(nm), tuple(p['tint'])) if p['id'].startswith('g_') else mk
            if mk not in pm:
                if c is None: continue
                q = f"{PH}/models/{p['id']}/"; q = f'{PH}/models/g_tex/' if p['id'].startswith('g_') else q; pack_tex(key, q + c, n and q + n, r and q + r, None, p['tex'], metal=not (r or '').endswith('r.jpg'), alpha=(q + c) if al != 'OPAQUE' else None); av = np.asarray(Image.open(q + c).convert('RGB').resize((1, 1), Image.BOX), float)[0, 0] / 255; pm[mk] = dict(key=key, avg=(av ** 2.2) * np.array(p['tint']), a=al != 'OPAQUE', tint=list(p['tint']), parts=[], img=(q + c) if al != 'OPAQUE' else None)
            pm[mk]['parts'].append((pos[sel], nn[sel], d['uv'][sel]))
        lo, hi = d['pos'].min(0), d['pos'].max(0)
        if p['col']:
            if p['col'] == 'mesh': t = pos.reshape(-1, 3, 3); M.col += [np.array([[a, b], [c, c]]) for a, b, c in t]
            else:
                C = np.array([[x, y, z, 1] for z in (lo[2], hi[2]) for x, y in ((lo[0], lo[1]), (hi[0], lo[1]), (hi[0], hi[1]), (lo[0], hi[1]))]) @ m.T; C = C[:, :3]
                for a, b, c, e in ((0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)): M.col.append(np.array([[C[a], C[b]], [C[e], C[c]]]))
    # where the leaves are: a coarse grid of bits, so that foliage hides people from bots as well as from you
    B0 = mt['bounds']; o3 = V(B0[0] - 14, -B0[4] - 14, B0[2] - 1); C3 = .7; dim = [int(math.ceil((B0[3] - B0[0] + 28) / C3)), int(math.ceil((B0[4] - B0[1] + 28) / C3)), int(math.ceil((B0[5] - B0[2] + 14) / C3))]; area = np.zeros(dim[0] * dim[1] * dim[2])
    for k, q in pm.items():
        if not q['a']: continue
        for ps, _, _ in q['parts']:
            t = ps.reshape(-1, 3, 3); ar = np.linalg.norm(np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]), axis=1) / 2 * .5
            for w3 in ((.6, .2, .2), (.2, .6, .2), (.2, .2, .6), (.34, .33, .33)):
                c = (t * V(*w3)[None, :, None]).sum(1); g = np.stack([c[:, 0], -c[:, 1], c[:, 2]], 1); i = np.floor((g - o3) / C3).astype(int); ok = ((i >= 0) & (i < V(*dim))).all(1); i = i[ok]; np.add.at(area, i[:, 0] + dim[0] * (i[:, 1] + dim[1] * i[:, 2]), ar[ok] / 4)
    leaf = area > .10 * C3 * C3 * 2; log('leaf cells', int(leaf.sum())); os.makedirs(f'{OUT}/maps/{name}', exist_ok=True); open(f'{OUT}/maps/{name}/leaf.bin', 'wb').write(np.array(dim, '<i4').tobytes() + np.array([o3[0], o3[1], o3[2], C3], '<f4').tobytes() + np.packbits(leaf, bitorder='little').tobytes())
    if '-g' in sys.argv: # geometry only, for the reachability check
        c = np.concatenate([np.stack([q[:-1, :-1], q[:-1, 1:], q[1:, 1:], q[:-1, :-1], q[1:, 1:], q[1:, :-1]], 2).reshape(-1, 3) for q in map(np.asarray, M.col)]); os.makedirs(f'{CACHE}/geo', exist_ok=True); np.stack([c[:, 0], c[:, 2], -c[:, 1]], 1).astype('<f4').tofile(f'{CACHE}/geo/{name}.bin'); json.dump(dict(meta=mt, spawns=M.spawns, ladders=[dict(x=l['x'], z=-l['y'], y0=l['z0'], y1=l['z1'], fx=l['fx'], fz=-l['fy']) for l in M.ladders]), open(f'{CACHE}/geo/{name}.json', 'w'), default=float); return
    # ---- blender objects
    def mkobj(nm, P, Tr, N=None, uv=None, mats=(), mi=None):
        me = bpy.data.meshes.new(nm); me.vertices.add(len(P)); me.vertices.foreach_set('co', P.astype('f').ravel()); me.loops.add(len(Tr) * 3); me.loops.foreach_set('vertex_index', Tr.astype('i').ravel()); me.polygons.add(len(Tr)); me.polygons.foreach_set('loop_start', np.arange(len(Tr), dtype='i') * 3); me.polygons.foreach_set('loop_total', np.full(len(Tr), 3, 'i'))
        for m in mats: me.materials.append(m)
        if mi is not None: me.polygons.foreach_set('material_index', mi.astype('i'))
        for k, u in (uv or {}).items(): la = me.uv_layers.new(name=k); la.data.foreach_set('uv', u[Tr.ravel()].astype('f').ravel())
        me.update(); me.validate(clean_customdata=False)
        if N is not None: me.normals_split_custom_set(N[Tr.ravel()].astype('f').tolist())
        ob = bpy.data.objects.new(nm, me); sc.collection.objects.link(ob); return ob
    img = bpy.data.images.new('lm', size // 2, size // 2, float_buffer=True, alpha=False); sun_img = bpy.data.images.new('sm', size, size, float_buffer=True, alpha=False); bm = []
    for k in keys:
        q = M.mats[k]; m = bpy.data.materials.new(k); m.use_nodes = True; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0; tx = f"{PH}/tex/{q['tex']}/"
        if q['tex']:
            av = np.asarray(Image.open(tx + 'd.jpg').convert('RGB').resize((1, 1), Image.BOX), float)[0, 0] / 255; c = av ** 2.2 * np.array(q['tint']); c = c * (1 - q['snow']) + .8 * q['snow']; q['avg'] = [float(x) for x in c]
        else: c = np.array(q['tint'])
        bs.inputs['Base Color'].default_value = (*np.clip(c, 0, .9), 1)
        if q['emit']: bs.inputs['Emission Color'].default_value = (*q['emit'][:3], 1); bs.inputs['Emission Strength'].default_value = q['emit'][3]
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.nodes.active = t; bm.append((m, t))
    st = mkobj('static', P, Tr, N, {'uv1': L}, [m for m, _ in bm], Mi); st.data.uv_layers['uv1'].active_render = True
    prs = []
    for mk, q in pm.items():
        p, n, u = (np.concatenate([x[i] for x in q['parts']]) for i in range(3)); r, inv = np.unique(np.round(np.concatenate([p, n, u], 1), 4), axis=0, return_inverse=True); inv = inv.ravel(); q['P'], q['N'], q['U'], q['T'] = r[:, :3], r[:, 3:6], r[:, 6:], inv.reshape(-1, 3); m = bpy.data.materials.new('p'); m.use_nodes = True; bs = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); bs.inputs['Base Color'].default_value = (*np.clip(q['avg'], 0, .9), 1); bs.inputs['Roughness'].default_value = 1; bs.inputs['Specular IOR Level'].default_value = 0
        ob = mkobj('prop', q['P'], q['T'], q['N'], {'uv0': q['U']}, [m]); q['ob'] = ob; prs.append(ob)
        if q['img']: nt = m.node_tree; ti = nt.nodes.new('ShaderNodeTexImage'); ti.image = bpy.data.images.load(q['img']); nt.links.new(ti.outputs['Alpha'], bs.inputs['Alpha'])
        if q['img']:  # cards are see-through at their corners, so light is read by tiny tiles floating at each vertex
            n = q['N'] / (np.linalg.norm(q['N'], axis=1, keepdims=True) + 1e-9); a = np.cross(n, np.where(np.abs(n[:, 2:]) < .9, [[0, 0, 1.]], [[1., 0, 0]])); a /= np.linalg.norm(a, axis=1, keepdims=True); bb = np.cross(n, a); c = q['P'] + n * .06; w3 = .01; k = np.arange(len(c) * 3).reshape(-1, 3); px3 = np.stack([c + a * w3, c - a * w3 * .5 + bb * w3, c - a * w3 * .5 - bb * w3], 1).reshape(-1, 3); q['prox'] = mkobj('prox', px3, k, np.repeat(n, 3, 0), {}, [bm[0][0].copy()])
            for at in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission'): setattr(q['prox'], at, False)
    # ---- card foliage: only casts light and shadow in the bake
    for c in M.cards: c['bake'](sc, mkobj)
    # ---- probe grid: tiny tetra-like stars nobody else sees
    x0, y0, z0, x1, y1, z1 = mt['bounds']; g = mt.get('probe', 3.0); gz = 2.2; nx, ny, nz = int((x1 - x0) / g) + 1, int((y1 - y0) / g) + 1, max(2, int((z1 - z0) / gz) + 1); D = np.array([[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], float); G = np.array([[x0 + i * g, y0 + j * g, z0 + .9 + k * gz] for k in range(nz) for j in range(ny) for i in range(nx)]); e = .02
    pp, tt = [], []
    for i, d in enumerate(D): a = np.roll(d, 1); b = np.cross(d, a); pp.append(np.stack([G + d * e + a * e, G + d * e - a * e * .5 + b * e, G + d * e - a * e * .5 - b * e], 1).reshape(-1, 3)); q = np.arange(len(G) * 3).reshape(-1, 3) + i * len(G) * 3; tt.append(q)
    probe = mkobj('probe', np.concatenate(pp), np.concatenate(tt), np.repeat(D, len(G) * 3, 0), {}, [bm[0][0].copy()]); 
    for a in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_shadow', 'visible_transmission'): setattr(probe, a, False)
    # ---- light
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; nt = wd.node_tree; bg = nt.nodes['Background']; et = nt.nodes.new('ShaderNodeTexEnvironment'); hdr = f"{PH}/hdri/{mt['sky']}.hdr"; et.image = cap_sky(hdr, mt); mp = nt.nodes.new('ShaderNodeMapping'); tc = nt.nodes.new('ShaderNodeTexCoord'); mp.inputs['Rotation'].default_value[2] = math.radians(mt['_rot']); nt.links.new(tc.outputs['Generated'], mp.inputs[0]); nt.links.new(mp.outputs[0], et.inputs[0])
    hs = nt.nodes.new('ShaderNodeMix'); hs.data_type = 'RGBA'; hs.blend_type = 'MULTIPLY'; hs.inputs[0].default_value = 1; nt.links.new(et.outputs[0], hs.inputs[6]); hs.inputs[7].default_value = (*mt.get('skytint', (1, 1, 1)), 1); nt.links.new(hs.outputs[2], bg.inputs[0]); bg.inputs[1].default_value = mt.get('skypower', 1.0)
    sl = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); az, el = map(math.radians, mt['sun']); sd = Vector((math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el))); sl.rotation_euler = sd.to_track_quat('Z', 'Y').to_euler(); sl.data.energy = mt['sunpower'] * math.pi; sl.data.color = mt['suncolor']; sl.data.angle = math.radians(mt.get('sunsize', 1.0)); sc.collection.objects.link(sl)
    lamps = []
    for (p, c, pw, r, spot, aim) in M.lamps:
        if pw < 700: pw *= mt.get('lampk', 3.2)
        d = bpy.data.lights.new('l', 'SPOT' if spot else 'POINT'); d.energy = pw; d.color = c; d.shadow_soft_size = r; ob = bpy.data.objects.new('l', d); ob.location = p; sc.collection.objects.link(ob); lamps.append(ob)
        if spot: d.spot_size = math.radians(spot); d.spot_blend = .6; ob.rotation_euler = (Vector(p) - Vector(aim)).to_track_quat('Z', 'Y').to_euler()
    b = sc.render.bake; b.margin = pad; b.use_clear = True; b.use_pass_color = False
    def go(obs, direct, indirect, target, ns, sun, sky):
        sl.hide_render = not sun; bg.inputs[1].default_value = mt.get('skypower', 1.0) if sky else 0
        for l in lamps: l.hide_render = not sky
        sc.cycles.samples = ns; b.use_pass_direct = direct; b.use_pass_indirect = indirect; b.target = target; bpy.ops.object.select_all(action='DESELECT')
        for o in obs: o.select_set(True)
        bpy.context.view_layer.objects.active = obs[0]; bpy.ops.object.bake(type='DIFFUSE')
    def px(im): a = np.empty(im.size[0] * im.size[1] * 4, 'f'); im.pixels.foreach_get(a); return a.reshape(im.size[1], im.size[0], 4)[..., :3][::-1].copy()
    probe.hide_render = False; [setattr(o, 'hide_render', False) for o in prs]
    go([st], True, False, 'IMAGE_TEXTURES', spp, False, True); A = px(img); log('sky baked'); go([st], False, True, 'IMAGE_TEXTURES', spp, True, True); A += px(img); log('bounce baked')
    for _, t in bm: t.image = sun_img
    go([st], True, False, 'IMAGE_TEXTURES', sunspp, True, False); Sx = px(sun_img); log('sun baked')
    # N.L per texel to turn sun light into visibility
    sc.cycles.samples = 1; b.normal_space = 'OBJECT'; bpy.ops.object.bake(type='NORMAL'); Nm = px(sun_img) * 2 - 1; nl = (Nm * np.array(sd)).sum(2); e = np.array(mt['suncolor']) * mt['sunpower']; vis = np.where(nl > .06, Sx[..., 1] / (np.maximum(nl, .06) * e[1]), 0).clip(0, 1); log('sun mask', round(float(vis.mean()), 3))
    # ---- vertices of props and probes
    vo = [*[q.get('prox') or q['ob'] for q in pm.values()], probe]
    for ob in vo: ca = ob.data.color_attributes.new('l', 'FLOAT_COLOR', 'POINT'); ob.data.color_attributes.active_color = ca; ob.data.color_attributes.render_color_index = 0
    def vc(ob): a = np.empty(len(ob.data.vertices) * 4, 'f'); ob.data.color_attributes[0].data.foreach_get('color', a); return a.reshape(-1, 4)[:, :3].copy()
    go(vo, True, False, 'VERTEX_COLORS', spp, False, True); V1 = [vc(o) for o in vo]; go(vo, False, True, 'VERTEX_COLORS', spp, True, True); V1 = [a + vc(o) for a, o in zip(V1, vo)]; go(vo, True, False, 'VERTEX_COLORS', max(16, sunspp), True, False); V2 = [vc(o) for o in vo]; fx = lambda L: [v.reshape(-1, 3, 3).mean(1) if q.get('prox') else v for q, v in zip(pm.values(), L)] + [L[-1]]; V1, V2 = fx(V1), fx(V2); log('props and probes baked')
    # ---- smooth the noise out of the soft light without blurring across patches
    A = denoise(A)
    top = float(np.percentile(A.max(2), 99.7)) * 1.15; mt['lmscale'] = top; enc = lambda a: (np.sqrt((a / top).clip(0, 1)) * 255 + .5).astype('uint8')
    d = f'{OUT}/maps/{name}'; os.makedirs(d, exist_ok=True); webp(Image.fromarray(enc(A)), f'{d}/light.webp', 90); webp(Image.fromarray((vis * 255).astype('uint8')).convert('RGB'), f'{d}/sun.webp', 80)
    # ---- write geometry, chunked so the scope view can cull
    blobs, groups, off = [], [], 0
    def w(a):
        nonlocal off; a = np.ascontiguousarray(a); r = a.tobytes(); r += b'\0' * (-len(r) % 4); q = [off, int(a.size)]; blobs.append(r); off += len(r); return q
    sw = lambda p: np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1); CH = mt.get('chunk', 48.0)
    def emit(kind, mat, P, N, U, T, extra):
        ce = P[T].mean(1); ck = np.floor(ce[:, 0] / CH).astype(int) * 1000 + np.floor(ce[:, 1] / CH).astype(int)
        for c in np.unique(ck):
            t = T[ck == c]; u, inv = np.unique(t.ravel(), return_inverse=True); q = dict(k=kind, m=mat, v=len(u), pos=w(sw(P[u]).astype('<f4')), nrm=w(np.concatenate([sw(N[u]) * 127, np.zeros((len(u), 1))], 1).round().astype('i1')), uv=w(U[u].astype('<f4')), idx=w(inv.reshape(-1).astype('<u4' if len(u) > 65535 else '<u2')), big=len(u) > 65535); q.update({k: w(a[u]) for k, a in extra.items()}); groups.append(q)
    for i, k in enumerate(keys):
        t = Tr[Mi == i]
        if len(t): emit('s', k, P, N, U, t, dict(uv1=(L * 65535).round().astype('<u2')))
    e1 = e[1]
    for q, a, sv in zip(pm.values(), V1, V2):
        nl = q['N'] @ np.array(sd); v = np.where(nl > .08, sv[:, 1] / (np.maximum(nl, .08) * e1), 0).clip(0, 1); emit('p', q['key'], q['P'], q['N'], q['U'], q['T'], dict(col=np.concatenate([enc(a), (v * 255).astype('u1')[:, None]], 1).astype('u1')))
    pv = V1[-1].reshape(6, len(G), 3, 3).mean(2); blocked = pv.sum((0, 2)) < 1e-4; up, dn, side = pv[4], pv[5], pv[:4].mean(0); probes = np.concatenate([enc(up * .6 + side * .4), enc(dn * .6 + side * .4)], 1).astype('u1'); probes[blocked] = 0
    ct = []
    for p in M.col:
        for j in range(p.shape[0] - 1):
            for i in range(p.shape[1] - 1):
                a, bq, c, dd = p[j, i], p[j, i + 1], p[j + 1, i + 1], p[j + 1, i]
                for t in ((a, bq, c), (a, c, dd)):
                    if np.linalg.norm(np.cross(t[1] - t[0], t[2] - t[0])) > 1e-6: ct.append(t)
    ct = sw(np.array(ct).reshape(-1, 3)).astype('<f4'); used = {q['m'] for q in groups if q['k'] == 's'}
    for k in used:
        q = M.mats[k]
        if q['tex']: tx = f"{PH}/tex/{q['tex']}/"; pack_tex(q['tex'], tx + 'd.jpg', tx + 'n.jpg', tx + 'r.jpg', tx + 'a.jpg' if os.path.exists(tx + 'a.jpg') else None, q['res'])
    hd = dict(name=name, meta=mt, sun=[sd[0], sd[2], -sd[1]], mats={k: M.mats[k] for k in used}, pmats={q['key']: dict(a=q['a'], tint=q['tint']) for q in pm.values()}, groups=groups, col=w(ct), probe=dict(o=[x0, z0 + .9, -y0], n=[nx, ny, nz], g=g, gz=gz, d=w(probes)), ladders=[dict(x=l['x'], z=-l['y'], y0=l['z0'], y1=l['z1'], fx=l['fx'], fz=-l['fy']) for l in M.ladders], spawns=M.spawns, marks=M.marks, cards=[c['out'] for c in M.cards if c.get('out')])
    open(f'{d}/map.bin', 'wb').write(b''.join(blobs)); json.dump(hd, open(f'{d}/map.json', 'w'), separators=(',', ':'), default=lambda o: o.tolist() if hasattr(o, 'tolist') else float(o))
    tris = sum(q['idx'][1] for q in groups) // 3; log(f'{name}: {tris} tris, {len(groups)} draws, collider {len(ct)//3}, files', {f: os.path.getsize(f'{d}/{f}') // 1024 for f in os.listdir(d)}); 

def cap_sky(f, mt):
    """the photo's own sun is cut out (the sun lamp replaces it) and the sky is turned so its glow sits behind the lamp"""
    im = bpy.data.images.load(f); w, h = im.size; a = np.empty(w * h * 4, 'f'); im.pixels.foreach_get(a); a = a.reshape(h, w, 4); inf = json.load(open(f"{OUT}/sky/{mt['sky']}.json")); a[..., :3] = np.minimum(a[..., :3], min(4.0, inf['scale'])); a[:h // 2, :, :3] = a[h // 2 + 6:h // 2 + 40, :, :3].mean((0, 1)) * .25
    o = bpy.data.images.new('sky', w, h, float_buffer=True); o.pixels.foreach_set(a.ravel()); o.update(); o.pack(); mt['_rot'] = (.5 - inf['u']) * 360 - (90 - mt['sun'][0]); return o

def denoise(A):
    """OpenImageDenoise through Blender's compositor if this build has it, else a small edge-aware blur."""
    from numpy.lib.stride_tricks import sliding_window_view
    pad = 2; L = np.log(A + 1e-3); out = np.zeros_like(A); wt = np.zeros(A.shape[:2]); Lp = np.pad(L, ((pad, pad), (pad, pad), (0, 0)), 'edge'); Ap = np.pad(A, ((pad, pad), (pad, pad), (0, 0)), 'edge'); g = L.mean(2)
    for dy in range(-pad, pad + 1):
        for dx in range(-pad, pad + 1):
            q = Lp[pad + dy:pad + dy + A.shape[0], pad + dx:pad + dx + A.shape[1]]; k = np.exp(-(dx * dx + dy * dy) / 5) * np.exp(-((q.mean(2) - g) / .28) ** 2); out += Ap[pad + dy:pad + dy + A.shape[0], pad + dx:pad + dx + A.shape[1]] * k[..., None]; wt += k
    return out / wt[..., None]
