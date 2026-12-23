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
