"""kit: reusable level pieces built on mapkit"""
import math, numpy as np
from mapkit import Map
def std(M):
    M.mat('steel', 'metal_plate', 1.6, (.55, .57, .6), metal=.6, spec=1.2); M.mat('rust', 'rusty_metal_02', 2.2, (.9, .85, .8), metal=.3); M.mat('paint', 'rusty_painted_metal', 2.4, (.8, .8, .8), metal=.2); M.mat('grate', 'metal_grate_rusty', 1.0, (.7, .7, .7), metal=.4)
    M.mat('black', 'metal_plate', 1.6, (.1, .1, .11), metal=.4); M.mat('glass', '', 1, (.03, .04, .05), rough=.12, spec=2.2); M.mat('glow', '', 1, (1, .8, .5), emit=(1, .72, .38, 14)); M.mat('sand', 'hessian_230', .8, (.95, .85, .68)); M.mat('wood', 'wood_planks_dirt', 2.0, (.9, .85, .8)); M.mat('conc', 'concrete_wall_008', 3.0, (.85, .84, .82)); M.mat('roof', 'bitumen', 3.0, (.8, .8, .8))
def container(M, x, y, z=0, rot=0, col='ct_red', open=False, L=6.06, W=2.44, H=2.59):
    M.push(x, y, z, rot); a, b = L / 2, W / 2; f = 'ct_frame'
    if not open: M.box(-a + .04, -b + .04, .14, a - .04, b - .04, H - .05, col)
    else:
        M.wall((-a + .04, -b + .04), (a - .04, -b + .04), .14, H - .05, .05, col); M.wall((a - .04, b - .04), (-a + .04, b - .04), .14, H - .05, .05, col); M.box(-a, -b + .05, H - .1, a, b - .05, H - .05, col); M.box(-a, -b + .05, .08, a, b - .05, .16, 'wood'); M.wall((-a + .04, b - .05), (-a + .04, -b + .05), .14, H - .05, .05, col)
        for s in (-1, 1): M.push(a - .02, s * (b - .04), 0, s * 105); M.box(0, -.03, .16, W / 2 - .06, .03, H - .1, col); M.pop()
    for sx in (-1, 1):
        for sy in (-1, 1): M.box(sx * a - (.16 if sx > 0 else 0), sy * b - (.16 if sy > 0 else 0), 0, sx * a + (.16 if sx < 0 else 0), sy * b + (.16 if sy < 0 else 0), H, f, solid=False, dens=.7)
        for zz in (0, H - .12): 
            M.box(-a, sx * b - (.1 if sx > 0 else 0), zz, a, sx * b + (.1 if sx < 0 else 0), zz + .12, f, solid=False, dens=.6)
            if not open or zz or sx < 0: M.box(sx * a - (.1 if sx > 0 else 0), -b, zz, sx * a + (.1 if sx < 0 else 0), b, zz + .12, f, solid=False, dens=.6)
    if not open:
        for k in (-.75, -.35, .35, .75): M.tube([(a + .01, k, .2), (a + .01, k, H - .15)], .018, 'steel', n=5)
    M.pop()
def containers(M): M.mat('ct_red', 'container_grey', 2.6, (0.5, 0.115, 0.07), metal=.1); M.mat('ct_blue', 'container_grey', 2.6, (0.085, 0.23, 0.44), metal=.1); M.mat('ct_green', 'container_grey', 2.6, (0.16, 0.33, 0.23), metal=.1); M.mat('ct_yel', 'container_grey', 2.6, (0.8, 0.47, 0.09), metal=.1); M.mat('ct_grey', 'container_grey', 2.6, (0.55, 0.57, 0.57), metal=.1); M.mat('ct_frame', 'rusty_metal_02', 2.0, (.6, .5, .45), metal=.2)
def window(M, L0, L1, z0, z1, depth, frame, nx=3, nz=3, glass=.6, t=.045, rng=None):
    """in wall-local space (x along wall, y = depth). glass = share of panes still in"""
    y = depth; w, h = L1 - L0, z1 - z0
    for i in range(nx + 1): X = L0 + w * i / nx; k = t * (1.4 if i in (0, nx) else .8); M.box(X - k / 2, y, z0, X + k / 2, y + .05, z1, frame, solid=False, dens=.5, hide=False)
    for j in range(nz + 1): Z = z0 + h * j / nz; k = t * (1.4 if j in (0, nz) else .8); M.box(L0, y + .004, Z - k / 2, L1, y + .046, Z + k / 2, frame, solid=False, dens=.5, hide=False)
    r = rng or M.rng
    for i in range(nx):
        for j in range(nz):
            if r.random() < glass: a, b, c, d = L0 + w * i / nx, L0 + w * (i + 1) / nx, z0 + h * j / nz, z0 + h * (j + 1) / nz; M.quad((a, y + .02, c), (b, y + .02, c), (b, y + .02, d), (a, y + .02, d), 'glass', solid=False, dens=.25)
def facade(M, a, b, z0, z1, th, mat, wins, frame, inner=None, trim=None, glass=.6, nx=3, nz=3, sill=True, solid_glass=False, doors=()):
    """wall with real windows: wins = [(along0, along1, z0, z1)]"""
    M.wall(a, b, z0, z1, th, mat, [*wins, *doors], inner=inner, reveal=trim or mat); L = math.hypot(b[0] - a[0], b[1] - a[1]); M.push(a[0], a[1], 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0])))
    for w in wins:
        window(M, *w, th * .45, frame, nx=nx, nz=nz, glass=1 if solid_glass else glass)
        if sill and trim: M.box(w[0] - .12, -.09, w[2] - .12, w[1] + .12, .02, w[2], trim, solid=False, dens=.7, hide=False); M.box(w[0] - .1, -.05, w[3], w[1] + .1, .02, w[3] + .2, trim, solid=False, dens=.7, hide=False)
        if solid_glass: p = [M.P(q) for q in ((w[0], th * .5, w[2]), (w[1], th * .5, w[2]), (w[1], th * .5, w[3]), (w[0], th * .5, w[3]))]; M.col.append(np.array([[p[0], p[1]], [p[3], p[2]]]))
    M.pop()
def spread(L, n, w, z0, z1, margin=1.0): g = (L - 2 * margin - n * w) / max(1, n - 1) if n > 1 else 0; s = margin if n > 1 else (L - w) / 2; return [(s + i * (w + g), s + i * (w + g) + w, z0, z1) for i in range(n)]
def sandbags(M, x, y, z=0, rot=0, n=4, rows=3, curve=0):
    M.push(x, y, z, rot); W, H, D = .62, .2, .36
    for j in range(rows):
        for i in range(n - (j % 2)):
            X = (i - (n - 1) / 2 + (.5 if j % 2 else 0)) * W * .95; r = M.rng.normal(0, 3); a = curve * X; M.push(X, -abs(X) * abs(X) * curve * .02, j * H * .92, r + a); u = np.linspace(-1, 1, 6); v = np.linspace(0, 2 * math.pi, 9)
            k = lambda s: (1 - abs(s) ** 3.2) ** .5 if abs(s) < 1 else 0
            P = [[M.P((s * W * .52, math.cos(t) * D * .5 * (.55 + .45 * k(s)) * k(s) ** .3, H * .5 + math.sin(t) * H * .52 * k(s) ** .5)) for s in u] for t in v]; R = M.xf[-1][:3, :3]; N = [[R @ (lambda q: q / np.linalg.norm(q))(np.array([s ** 5 * 1.2, math.cos(t) * .7, math.sin(t)])) for s in u] for t in v]; M.patch(np.array(P), 'sand', nrm=np.array(N), solid=False, dens=.8, uvs=np.array([[[s * .4 + i * .37, t / 6.28 * 1.1] for s in u] for t in v])); M.pop()
    w = n * W / 2; q = [M.P(p) for p in ((-w, -D / 2, 0), (w, -D / 2, 0), (w, D / 2, 0), (-w, D / 2, 0))]; h = np.array([0, 0, rows * H * .95])
    for i in range(4): a, b = q[i], q[(i + 1) % 4]; M.col.append(np.array([[a, b], [a + h, b + h]]))
    M.col.append(np.array([[q[0] + h, q[1] + h], [q[3] + h, q[2] + h]])); M.pop()
def track(M, x0, x1, y, z=.0, ballast='ballast', curve=None):
    """railway along x"""
    M.quad((x0, y - 1.9, z), (x1, y - 1.9, z), (x1, y - 1.35, z + .16), (x0, y - 1.35, z + .16), ballast); M.quad((x0, y - 1.35, z + .16), (x1, y - 1.35, z + .16), (x1, y + 1.35, z + .16), (x0, y + 1.35, z + .16), ballast); M.quad((x0, y + 1.35, z + .16), (x1, y + 1.35, z + .16), (x1, y + 1.9, z), (x0, y + 1.9, z), ballast)
    for x in np.arange(x0 + .3, x1, .75): M.box(x - .12, y - 1.25, z + .1, x + .12, y + 1.25, z + .22, 'sleeper', skip='b', solid=False, dens=.5, hide=False)
    for s in (-.72, .72): M.box(x0, y + s - .035, z + .22, x1, y + s + .035, z + .36, 'rail', skip='b', solid=False, dens=.5, hide=False)
def wagon(M, x, y, kind='box', col='ct_red', L=12.0, rot=0):
    M.push(x, y, .36, rot); a = L / 2; z = .95
    M.box(-a, -1.4, z, a, 1.4, z + .22, 'rust', top='wood')
    for s in (-1, 1):
        M.box(s * (a - .9) - .06, -1.1, .55, s * (a - .9) + .06, 1.1, z, 'black', solid=False); c = s * (a - 2.4)
        for w in (-.9, .9):
            for r in (-.74, .74): M.push(c + w, r, .46); th = np.radians(np.linspace(0, 360, 15)); [M.patch([[M.P((.46 * math.cos(t), -.06, .46 * math.sin(t))) for t in th], [M.P((.46 * math.cos(t), .06, .46 * math.sin(t))) for t in th]][::-1], 'rust', nrm=[[M.xf[-1][:3, :3] @ np.array([math.cos(t), 0, math.sin(t)]) for t in th]] * 2, solid=False, dens=.5)]; [M.patch([[M.P((.46 * math.cos(t), e * .06, .46 * math.sin(t))) for t in (th if e < 0 else th[::-1])], [M.P((0, e * .06, 0))] * 15], 'rust', nrm=[[M.xf[-1][:3, :3] @ np.array([0, e, 0])] * 15] * 2, solid=False, dens=.5) for e in (-1, 1)]; M.pop()
        for r in (-.86, .86): M.box(c - 1.3, r - .05, .4, c + 1.3, r + .05, .75, 'black', solid=False)
        for r in (-.8, .8): M.tube([(s * a, r, z + .05), (s * (a + .45), r, z + .05)], .09, 'black'); M.tube([(s * (a + .42), r, z + .05), (s * (a + .48), r, z + .05)], .2, 'black')
    p = [M.P(q) for q in ((-a, -1.2, -.3), (a, -1.2, -.3), (a, 1.2, -.3), (-a, 1.2, -.3))]
    if kind != 'flat':
        h = 2.9 if kind == 'box' else 1.5
        if kind == 'box':
            dr = [(L / 2 - 1.3, L / 2 + 1.3, z + .22, z + 2.6)]; M.wall((-a, -1.4), (a, -1.4), z + .22, z + h, .08, col, dr); M.wall((a, 1.4), (-a, 1.4), z + .22, z + h, .08, col, dr); M.wall((a, -1.4), (a, 1.4), z + .22, z + h, .08, col); M.wall((-a, 1.4), (-a, -1.4), z + .22, z + h, .08, col); M.box(-a - .08, -1.5, z + h, a + .08, 1.5, z + h + .1, 'roof')
            for s in (-1, 1): M.box(1.4 if s > 0 else -3.9, s * 1.5 - .04, z + .25, 3.9 if s > 0 else -1.4, s * 1.5 + .04, z + 2.65, col); M.beam((-a, s * 1.52, z + 2.72), (a, s * 1.52, z + 2.72), .06, .08, 'black')
            for X in np.linspace(-a, a, 9):
                for s in (-1, 1):
                    if abs(X) > 1.35: M.box(X - .05, s * 1.4 - .05, z + .2, X + .05, s * 1.4 + .05, z + h, 'rust', solid=False, dens=.5, hide=False)
        else:
            for q, r in (((-a, -1.4), (a, -1.4)), ((a, 1.4), (-a, 1.4)), ((a, -1.4), (a, 1.4)), ((-a, 1.4), (-a, -1.4))): M.wall(q, r, z + .22, z + h, .07, col)
            for X in np.linspace(-a, a, 9):
                for s in (-1, 1): M.box(X - .06, s * 1.4 - .07, z + .2, X + .06, s * 1.4 + .07, z + h, 'rust', solid=False, dens=.5, hide=False)
            M.terrain(-a + .1, -1.3, a - .1, 1.3, .65, lambda X, Y: z + .9 + .35 * math.sin(X * 1.1) * math.cos(Y * .9) + .1 * math.sin(X * 3.1 + Y), 'ballast') if abs(rot) < 1 and x == 0 else M.box(-a + .1, -1.3, z + .3, a - .1, 1.3, z + 1.0, 'ballast')
    M.pop()
def tank(M, x, y, r, h, mat, z=0, legs=0, ladder=None, rails=True, n=24):
    if legs:
        for t in range(6): a = math.radians(t * 60 + 30); M.box(x + (r - .25) * math.cos(a) - .12, y + (r - .25) * math.sin(a) - .12, z, x + (r - .25) * math.cos(a) + .12, y + (r - .25) * math.sin(a) + .12, z + legs, 'rust')
    M.cyl(x, y, z + legs, z + legs + h, r, mat, n=n, capmat='steel')
    if legs: M.patch([[M.P((x + r * math.cos(t), y + r * math.sin(t), z + legs)) for t in -np.radians(np.linspace(0, 360, n + 1))], [M.P((x, y, z + legs))] * (n + 1)], mat, nrm=[[(0, 0, -1)] * (n + 1)] * 2, uvs='xy')
    for k in np.arange(z + legs + .1, z + legs + h, 2.2): M.cyl(x, y, k, k + .12, r + .05, 'rust', n=n, cap=False, solid=False, dens=.4)
    if rails: A = np.radians(np.linspace(0, 360, 17)); skip = ladder; pts = [(x + (r - .08) * math.cos(a), y + (r - .08) * math.sin(a)) for a in A]; [M.rail([p, q], z + legs + h, 'paint', post=3) for i, (p, q) in enumerate(zip(pts, pts[1:])) if skip is None or abs(((math.degrees((A[i] + A[i + 1]) / 2) - skip + 180) % 360) - 180) > 12]
    if ladder is not None: a = math.radians(ladder); M.ladder(x + (r + .32) * math.cos(a), y + (r + .32) * math.sin(a), z, z + legs + h, ladder + 90, 'paint', cage=True)
def lamppost(M, x, y, h=7, rot=0, on=None, power=900): 
    M.push(x, y, 0, rot); M.cyl(0, 0, 0, h, .1, 'steel', r1=.06, n=8, cap=False); M.box(-.2, -.2, 0, .2, .2, .3, 'conc'); M.tube([(0, 0, h - .1), (1.3, 0, h + .15)], .045, 'steel'); M.box(1.0, -.14, h + .06, 1.7, .14, h + .2, 'steel', solid=False)
    if on: M.quad((1.05, .1, h + .055), (1.65, .1, h + .055), (1.65, -.1, h + .055), (1.05, -.1, h + .055), 'glow', solid=False); M.lamp(1.35, 0, h - .05, on, power, .2, 140, M.P((1.35, 0, 0)))
    M.pop()
def pallet(M, x, y, z=0, rot=0):
    M.push(x, y, z, rot)
    for k in np.linspace(-.52, .52, 7): M.box(-.6, k - .05, .11, .6, k + .05, .135, 'wood', solid=False, dens=.6, hide=False)
    for k in (-.52, 0, .52): M.box(k - .05, -.55, 0, k + .05, .55, .11, 'wood', solid=False, dens=.6, hide=False)
    M.pop()
# ------------------------------------------------------------------ towns
def gable(M, x0, y0, x1, y1, z, h, mat, wall=None, over=.4, axis='x', th=.14, dens=1.0):
    """pitched roof, ridge along axis"""
    w = (y1 - y0) / 2 if axis == 'x' else (x1 - x0) / 2; k = h / w; o = over
    f = (lambda a, b, c: (a, b, c)) if axis == 'x' else (lambda a, b, c: (x0 + x1 - 0 - (b - y0) if False else x0 + (b - y0), a, c)); L0, L1, W0 = (x0, x1, y0) if axis == 'x' else (y0, y1, y0); m = W0 + w
    def q(*p, mt=mat, **kw): p = [f(*c) for c in p]; M.quad(*(p if axis == 'x' else p[::-1]), mt, dens=dens, **kw)
    q((L0 - o, W0 - o, z - o * k), (L1 + o, W0 - o, z - o * k), (L1 + o, m, z + h), (L0 - o, m, z + h)); q((L1 + o, W0 + 2 * w + o, z - o * k), (L0 - o, W0 + 2 * w + o, z - o * k), (L0 - o, m, z + h), (L1 + o, m, z + h))
    q((L1 + o, W0 - o, z - o * k - th), (L0 - o, W0 - o, z - o * k - th), (L0 - o, m, z + h - th), (L1 + o, m, z + h - th), solid=False); q((L0 - o, W0 + 2 * w + o, z - o * k - th), (L1 + o, W0 + 2 * w + o, z - o * k - th), (L1 + o, m, z + h - th), (L0 - o, m, z + h - th), solid=False)
    q((L0 - o, W0 - o, z - o * k - th), (L1 + o, W0 - o, z - o * k - th), (L1 + o, W0 - o, z - o * k), (L0 - o, W0 - o, z - o * k), solid=False); q((L1 + o, W0 + 2 * w + o, z - o * k - th), (L0 - o, W0 + 2 * w + o, z - o * k - th), (L0 - o, W0 + 2 * w + o, z - o * k), (L1 + o, W0 + 2 * w + o, z - o * k), solid=False)
    for a, s in ((L0, 1), (L1, -1)):
        e = a - o if s > 0 else a + o
        for c0, c1 in (((W0 - o, z - o * k), (m, z + h)), ((m, z + h), (W0 + 2 * w + o, z - o * k))): p = [(e, c0[0], c0[1] - th), (e, c1[0], c1[1] - th), (e, c1[0], c1[1]), (e, c0[0], c0[1])]; q(*(p[::-1] if s > 0 else p), solid=False)
        if wall: p = [(a, W0, z), (a, W0 + 2 * w, z), (a, m + .01, z + h), (a, m - .01, z + h)]; q(*(p[::-1] if s > 0 else p), mt=wall)
def hip(M, x0, y0, x1, y1, z, h, mat, over=.4, dens=1.0):
    k = min(x1 - x0, y1 - y0) / 2; x0 -= over; y0 -= over; x1 += over; y1 += over; z -= .05; r = min(x1 - x0, y1 - y0) / 2; a, b = ((x0 + r, (y0 + y1) / 2), (x1 - r, (y0 + y1) / 2)) if x1 - x0 >= y1 - y0 else (((x0 + x1) / 2, y0 + r), ((x0 + x1) / 2, y1 - r)); T = z + h; X = x1 - x0 >= y1 - y0
    A, B = (*a, T), (*b, T); c = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)]; e = .02
    if X: M.quad(c[0], c[1], B, A, mat, dens=dens); M.quad(c[2], c[3], A, B, mat, dens=dens); M.quad(c[1], c[2], (B[0], B[1] + e, T), (B[0], B[1] - e, T), mat, dens=dens); M.quad(c[3], c[0], (A[0], A[1] - e, T), (A[0], A[1] + e, T), mat, dens=dens)
    else: M.quad(c[1], c[2], B, A, mat, dens=dens); M.quad(c[3], c[0], A, B, mat, dens=dens); M.quad(c[0], c[1], (A[0] + e, A[1], T), (A[0] - e, A[1], T), mat, dens=dens); M.quad(c[2], c[3], (B[0] - e, B[1], T), (B[0] + e, B[1], T), mat, dens=dens)
    M.quad(c[3], c[2], c[1], c[0], mat, dens=dens * .5)
def pane(M, x, z, w, h, trim, glass='glass', shutter=None, bars=1, sill=True, rng=None, dens=.6):
    """stuck-on window for solid walls (wall-local; outside is -y)"""
    k = dict(solid=False, hide=False); t = .11; M.box(x - t, -.07, z - t, x + w + t, 0, z + h + t, trim, skip='n', dens=dens, **k); M.quad((x, -.075, z), (x + w, -.075, z), (x + w, -.075, z + h), (x, -.075, z + h), glass, solid=False, dens=.3)
    for i in range(bars): X = x + w * (i + 1) / (bars + 1); M.box(X - .025, -.1, z, X + .025, -.07, z + h, trim, skip='nb', dens=.4, **k)
    M.box(x, -.1, z + h * .62, x + w, -.07, z + h * .62 + .05, trim, skip='nb', dens=.4, **k)
    if sill: M.box(x - .18, -.2, z - .16, x + w + .18, 0, z - .06, trim, skip='n', dens=dens, **k)
    if shutter: [M.box(X, -.11, z - .02, X + w * .5, -.02, z + h + .02, shutter, skip='n', dens=dens, **k) for X in (x - w * .5 - .05, x + w + .05)]
def row(M, a, b, z0, floors, fh, n, w, h, sill, trim, shutter=None, glass='glass', bars=1, lit=None, p=.0, skip=(), doors=(), door='wood', dens=.6):
    """rows of windows along a wall a->b"""
    L = math.hypot(b[0] - a[0], b[1] - a[1]); M.push(a[0], a[1], 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))); g = (L - n * w) / (n + 1)
    for f in range(floors):
        for i in range(n):
            x = g + i * (w + g)
            if (f, i) in skip: continue
            if f == 0 and i in doors: M.box(x - .15, -.09, z0, x + w + .15, 0, z0 + 2.5, trim, skip='nb', solid=False, hide=False, dens=dens); M.quad((x, -.095, z0), (x + w, -.095, z0), (x + w, -.095, z0 + 2.35), (x, -.095, z0 + 2.35), door, solid=False); continue
            pane(M, x, z0 + f * fh + sill, w, h, trim, lit if lit and M.rng.random() < p else glass, shutter, bars, dens=dens)
    M.pop()
def block(M, x0, y0, x1, y1, floors, fh, mat, trim, roof='roof', kind='gable', rh=2.2, axis=None, w=1.0, h=1.6, sill=.9, gap=3.0, shutter=None, sides='nsew', z0=0, band=True, lit=None, p=0, doors=1, door='wood', dens=1.0, glass='glass', bars=1, base=None):
    """a solid building dressed on the chosen sides"""
    H = z0 + floors * fh; M.box(x0, y0, z0 - .3, x1, y1, H, mat, top=roof, skip='b', dens=dens); e = dict(s=((x0, y0), (x1, y0)), e=((x1, y0), (x1, y1)), n=((x1, y1), (x0, y1)), w=((x0, y1), (x0, y0)))
    for s in sides: a, b = e[s]; L = abs(b[0] - a[0]) + abs(b[1] - a[1]); n = max(1, int((L - 1) / gap)); row(M, a, b, z0, floors, fh, n, w, h, sill, trim, shutter, lit=lit, p=p, doors=(n // 2,) if doors else (), door=door, glass=glass, bars=bars, dens=.6 * dens)
    if band:
        for z in ([z0 + fh - .15] if floors > 1 else []) + [H - .25]: M.box(x0 - .1, y0 - .1, z, x1 + .1, y1 + .1, z + .22, trim, solid=False, dens=.5 * dens)
    if base: M.box(x0 - .06, y0 - .06, z0 - .3, x1 + .06, y1 + .06, z0 + .7, base, solid=False, skip='b', dens=.6 * dens)
    if kind == 'gable': gable(M, x0, y0, x1, y1, H, rh, roof, mat, axis=axis or ('x' if x1 - x0 > y1 - y0 else 'y'), dens=dens)
    elif kind == 'hip': hip(M, x0, y0, x1, y1, H, rh, roof, dens=dens)
    elif kind == 'flat': [M.wall(a, b, H, H + .9, .25, mat, cap=trim) for a, b in e.values()]
    return H
def house(M, x0, y0, x1, y1, floors, fh, mat, inner, trim, floor, doors, wins=2, ww=1.1, wh=1.4, sill=1.0, frame='wood', th=.35, roof='flat', top='roof', stair=None, rail='black', shutter=None, glass=.35, z0=0, parapet=1.0, over=None):
    """an enterable building. doors = {(side, floor): [(along0, along1)]}; stair = side corner 'sw' 'se' 'nw' 'ne'; stairs run along y"""
    H = z0 + floors * fh; e = dict(s=((x0, y0), (x1, y0)), e=((x1, y0), (x1, y1)), n=((x1, y1), (x0, y1)), w=((x0, y1), (x0, y0)))
    for s, (a, b) in e.items():
        L = abs(b[0] - a[0]) + abs(b[1] - a[1]); W = []; D = []
        for f in range(floors):
            d = [(p, q, z0 + f * fh + (0 if f == 0 else .02), z0 + f * fh + 2.3) for p, q in doors.get((s, f), [])]; D += d; n = max(1, int(L / 3.4)) if wins is None else wins; g = (L - n * ww) / (n + 1)
            for i in range(n):
                u = g + i * (ww + g)
                if not any(q[0] - .3 < u + ww and q[1] + .3 > u for q in d): W.append((u, u + ww, z0 + f * fh + sill, z0 + f * fh + sill + wh))
        facade(M, a, b, z0 - (.3 if not z0 else 0), H + (parapet if roof == 'flat' else 0), th, mat, W, frame, inner, trim, glass=glass, nx=2, nz=2, doors=[(p, q, r, t) for p, q, r, t in D])
        if shutter: M.push(a[0], a[1], 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))); [M.box(X, -.08, w[2], X + ww * .48, 0, w[3], shutter, skip='n', solid=False, hide=False, dens=.6) for w in W for X in (w[0] - ww * .5, w[1] + .02)]; M.pop()
    M.quad((x0, y0, z0 + .03), (x1, y0, z0 + .03), (x1, y1, z0 + .03), (x0, y1, z0 + .03), floor); run = fh * 1.35; sw = 1.25
    n = floors if roof == 'flat' else floors - 1
    for f in range(1, floors + 1):
        ho = []
        if stair and f <= n:
            west = ('w' in stair) != (f % 2 == 0 and floors > 1); sx = x0 + th + .02 if west else x1 - th - sw - .02; sy = y0 + th + 1.2; ho = [(sx - .02, sy, sx + sw + .02, sy + run)]; M.stairs(sx + sw / 2, sy, z0 + (f - 1) * fh + (.03 if f == 1 else 0), z0 + f * fh, sw, run, 0, floor); M.rail([(sx + (sw if west else 0), sy + run), (sx + (sw if west else 0), sy), (sx + (0 if west else sw), sy)], z0 + f * fh, rail)
        M.slab(x0 + th, y0 + th, x1 - th, y1 - th, z0 + f * fh - .25, z0 + f * fh, inner, ho, top=floor if f < floors else top)
    if roof != 'flat': gable(M, x0, y0, x1, y1, H, over or 2.0, top, mat)
    return H
def arches(M, a, b, z0, z1, th, mat, n, w, spring, inner=None, trim=None, side=None, seg=10):
    """wall pierced by n round arches; feet reach z0"""
    L = math.hypot(b[0] - a[0], b[1] - a[1]); g = (L - n * w) / (n + 1); top = spring + w / 2 + .02; M.wall(a, b, z0, z1, th, mat, [(g + i * (w + g), g + i * (w + g) + w, z0, top) for i in range(n)], inner=inner, reveal=trim or mat); M.push(a[0], a[1], 0, math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))); inner = inner or mat
    for i in range(n):
        c = g + i * (w + g) + w / 2; an = np.linspace(math.pi, 0, seg + 1); q = [(c + w / 2 * math.cos(t), spring + w / 2 * math.sin(t)) for t in an]
        M.patch([[M.P((x, 0, z)) for x, z in q], [M.P((x, 0, top)) for x, z in q]], mat); M.patch([[M.P((x, th, z)) for x, z in q[::-1]], [M.P((x, th, top)) for x, z in q[::-1]]], inner); k = M.xf[-1][:3, :3]; N = [k @ np.array([-math.cos(t), 0, -math.sin(t)]) for t in an]; M.patch([[M.P((x, th, z)) for x, z in q], [M.P((x, 0, z)) for x, z in q]], trim or mat, nrm=[N, N])
        if trim:
            for y, s in ((-.05, 1), (th + .05, -1)): 
                R = [(c + (w / 2 + .22) * math.cos(t), spring + (w / 2 + .22) * math.sin(t)) for t in an]; P = [[M.P((x, y, z)) for x, z in q], [M.P((x, y, z)) for x, z in R]]; M.patch(P if s > 0 else P[::-1], trim, solid=False, dens=.6)
    M.pop()
def column(M, x, y, z0, z1, r, mat, cap=None, n=12): M.cyl(x, y, z0, z1, r, mat, r1=r * .88, n=n, cap=False); cap = cap or mat; M.box(x - r * 1.3, y - r * 1.3, z0, x + r * 1.3, y + r * 1.3, z0 + .25, cap, solid=False); M.box(x - r * 1.3, y - r * 1.3, z1 - .25, x + r * 1.3, y + r * 1.3, z1, cap, solid=False)
def awning(M, x, y, z, w, d, rot, c1, c2='white', drop=.7, n=None, posts=False):
    """striped cloth, hung from a wall behind it; opens toward -y"""
    M.push(x, y, 0, rot); n = n or max(4, int(w / .45)); k = w / n
    for i in range(n):
        a, b = -w / 2 + i * k, -w / 2 + (i + 1) * k; m = c1 if i % 2 else c2; M.quad((a, -d, z - drop), (b, -d, z - drop), (b, 0, z), (a, 0, z), m, solid=False, dens=.8); M.quad((b, -d, z - drop - .03), (a, -d, z - drop - .03), (a, 0, z - .03), (b, 0, z - .03), m, solid=False, dens=.8); M.quad((a, -d, z - drop - .28), (b, -d, z - drop - .28), (b, -d, z - drop), (a, -d, z - drop), m, solid=False); M.quad((b, -d + .02, z - drop - .28), (a, -d + .02, z - drop - .28), (a, -d + .02, z - drop), (b, -d + .02, z - drop), m, solid=False)
    if posts: [M.box(sx * (w / 2 - .05) - .035, sy - .035, 0, sx * (w / 2 - .05) + .035, sy + .035, z if sy else z, 'wood', solid=False) if sy == 0 else M.box(sx * (w / 2 - .05) - .035, sy - .035, 0, sx * (w / 2 - .05) + .035, sy + .035, z - drop, 'wood', solid=False) for sx in (-1, 1) for sy in (-d, 0)]
    M.pop()
def stall(M, x, y, rot, c1, goods='wicker_basket_01', w=2.6, d=1.5):
    M.push(x, y, 0, rot); M.box(-w / 2, -d + .2, .0, w / 2, -.35, .86, 'wood'); M.pop(); awning(M, x, y, 2.75, w + .5, d + .6, rot, c1, posts=True, drop=.45); M.push(x, y, 0, rot)
    for i in range(int(w / .55)): M.prop(goods if i % 3 else 'plastic_crate_01', -w / 2 + .35 + i * .55, -.85 + M.rng.uniform(-.12, .12), .86, M.rng.uniform(-20, 20), 1.15, col=None, tris=260)
    M.pop()
def fountain(M, x, y, r, mat, water='water', statue=None):
    M.cyl(x, y, 0, .5, r, mat, n=24, cap=False); M.patch([[M.P((x + (r - .35) * math.cos(t), y + (r - .35) * math.sin(t), z)) for t in -np.radians(np.linspace(0, 360, 25))] for z in (.1, .55)], mat, nrm=[[(-math.cos(t), -math.sin(t), 0) for t in -np.radians(np.linspace(0, 360, 25))]] * 2)
    A = np.radians(np.linspace(0, 360, 25)); M.patch([[M.P((x + R * math.cos(t), y + R * math.sin(t), .55)) for t in A] for R in (r + .06, r - .35)], mat, nrm=[[(0, 0, 1)] * 25] * 2, uvs='xy'); M.cyl(x, y, .5, .55, r + .06, mat, n=24, cap=False, solid=False); M.patch([[M.P((x + (r - .3) * math.cos(t), y + (r - .3) * math.sin(t), .4)) for t in A], [M.P((x, y, .4))] * 25], water, nrm=[[(0, 0, 1)] * 25] * 2, solid=False)
    M.cyl(x, y, 0, 1.5, .38, mat, r1=.28, n=12); M.cyl(x, y, 1.5, 1.75, .5, mat, r1=1.25, n=18); M.cyl(x, y, 1.75, 2.6, .24, mat, n=10)
    if statue: M.prop(statue[0], x, y, 2.5, statue[1], statue[2], col=None, tris=2200, tex=1024)
def cafe(M, x, y, rot=0): M.push(x, y, 0, rot); M.prop('outdoor_table_chair_set_01', 0, 0, 0, 0, 1.0, tris=900); M.seat(0, .62, .0, 180); M.seat(0, -.62, .0, 0); M.pop()
def bench(M, x, y, rot=0): M.push(x, y, 0, rot); M.prop('painted_wooden_bench', 0, 0, 0, 0, 1.25, tris=300); M.seat(0, .05, 0, 180); M.pop()
