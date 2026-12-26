"""The fleet. Each car is a table of sizes plus its own extras. Run: python3 cars.py OUT [name ...] [--pic DIR]"""
import sys, os, math, random; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from carlib import *
def body(s):
    L0, L1 = s['y']; ys = sorted(set([L0 + d for d in (0, .012, .035, .07, .12, .2, .3)] + [L1 - d for d in (0, .012, .035, .07, .12, .2, .3)] + list(np.arange(L0 + .4, L1 - .35, .09)))); g = {k: smooth(ys, v) for k, v in s['lines'].items()}; rings = []; rf, rr = s.get('round', (.13, .1))
    for i, y in enumerate(ys):
        df, dr = y - L0, L1 - y; sh = (rf * .9 * (1 - math.sqrt(max(0, 1 - (1 - min(df / rf, 1)) ** 2))) if df < rf else 0) + (rr * .9 * (1 - math.sqrt(max(0, 1 - (1 - min(dr / rr, 1)) ** 2))) if dr < rr else 0); drop = (.03 * (1 - min(df / .06, 1)) ** 2 if df < .06 else 0) + (.03 * (1 - min(dr / .06, 1)) ** 2 if dr < .06 else 0)
        zb, ws, wm, zc, wt, zt, cr = (g[k][i] for k in ('zb', 'ws', 'wm', 'zc', 'wt', 'zt', 'cr')); ws -= sh; wm -= sh; wt -= sh; zt -= drop; zb += drop
        half = rounded([(0, zb), (ws, zb), (wm, zc), (wt, zt), (0, zt + cr)], [0, .05, s.get('crease', .12), s.get('edge', .05), 0], 5); a = half[1:-1]; pts = []  # finer along the flats
        for p, q in zip(half, half[1:]): n = 5 if math.dist(p, q) > .25 else 2 if math.dist(p, q) > .1 else 1; pts += [(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n) for k in range(n)]
        pts.append(half[-1]); top = zt + cr; pts = [(x, z if z < zt or x > wt * .97 else zt + cr * (1 - (x / wt) ** 2)) for x, z in pts]; ring = pts + [(-x, z) for x, z in pts[-2:0:-1]]
        wf, wr = max(0, 1 - df / .5), max(0, 1 - dr / .5); rings.append([(x, y + s.get('rakef', 0) * (z - .6) * wf + s.get('raker', 0) * (z - .6) * wr + s.get('bowf', .05) * (x / .9) ** 2 * wf ** 2 - s.get('bowr', .03) * (x / .9) ** 2 * wr ** 2, z) for x, z in ring])
    if len({len(r) for r in rings}) > 1: m = min(map(len, rings)); rings = [resample(r, 56) for r in rings]
    return loft('body', rings, 'paint')
def resample(r, n):
    P = [Vector(p) for p in r]; P.append(P[0]); d = [0]
    for a, b in zip(P, P[1:]): d.append(d[-1] + (b - a).length)
    # keep the bottom centre and the top centre fixed so the rings line up
    out = []; h = len(r) // 2
    for lo, hi, k in ((0, h, n // 2), (h, len(r), n // 2)):
        for i in range(k):
            t = d[lo] + (d[hi] - d[lo]) * i / k; j = max(j for j in range(len(d)) if d[j] <= t + 1e-9); j = min(j, len(P) - 2); q = (t - d[j]) / max(1e-9, d[j + 1] - d[j]); out.append(tuple(P[j].lerp(P[j + 1], q)))
    return out
def roof(s, inset=0, top=True, m='paint'):
    c = s['cab']; zb, zr = c['z']; rings = []; T = [0, .2, .4, .6, .8, .92]
    def ring(yf, yr, w, z, bow, r):
        n = 6; P = [(w * (1 - 2 * i / 12), yf + bow * ((1 - 2 * i / 12) ** 2) ) for i in range(1, 12)]; side = [(-w, yf + bow + (yr - .04 - yf - bow) * i / 10) for i in range(0, 11)]; back = [(-w + 2 * w * i / 12, yr - .04 * ((1 - 2 * i / 12) ** 2)) for i in range(1, 12)]; o = [(w, yr - .04 + (yf + bow - yr + .04) * i / 10) for i in range(0, 11)]; Q = P + side + back + o; return [(x, y, z) for x, y in soft(Q, r)]
    def soft(Q, r):  # soften the four corners
        for _ in range(r): Q = [((Q[i - 1][0] + 2 * Q[i][0] + Q[(i + 1) % len(Q)][0]) / 4, (Q[i - 1][1] + 2 * Q[i][1] + Q[(i + 1) % len(Q)][1]) / 4) for i in range(len(Q))]
        return Q
    at = lambda t: (c['f'][0] + (c['f'][1] - c['f'][0]) * t + inset, c['r'][0] + (c['r'][1] - c['r'][0]) * t - inset, c['w'][0] + (c['w'][1] - c['w'][0]) * (t ** 1.25) - inset, zb + (zr - zb) * t)
    for t in T: yf, yr, w, z = at(t); rings.append(ring(yf, yr, w, z, c.get('bow', .1), 2))
    yf, yr, w, z = at(1)
    if top:
        h = (yr - yf) / 2
        for d, dz in ((.0, -.012), (.03, .0), (.08, .012), (.17, .024)): rings.append(ring(yf + d, yr - d, w - d, z + dz - inset, c.get('bow', .1) * (1 - d), 2))
        for k, dz in ((.62, .034), (.3, .04), (.08, .042)): rings.append(ring(yf + h - (h - .17) * k, yr - h + (h - .17) * k, (w - .17) * k, z + dz - inset, c.get('bow', .1) * k * .8, 2))
    return loft('roof', rings, m, cap=top)
def seats(s):
    c = s['cab']; f = s.get('floor', .36)
    for y in s['seats']:
        for x in ((-.37, .37) if s.get('bucket', True) else (0,)):
            w = .25 if s.get('bucket', True) else .68; box('cushion', x - w, x + w, y - .28, y + .25, f + .12, f + .3, 'seat', .05); b = box('back', x - w, x + w, -.07, .07, 0, .56, 'seat', .05); b.matrix_world = Matrix.Translation((0, y + .27, f + .24)) @ Matrix.Rotation(-.22, 4, 'X'); h = box('rest', x - .13, x + .13, y + .37, y + .45, f + .82, f + .98, 'seat', .04)
    y = c['f'][0] + .32; box('dash', -c['w'][0] + .1, c['w'][0] - .1, y - .25, y + .12, s['cab']['z'][0] - .26, s['cab']['z'][0] - .02, 'inside', .05); box('console', -.12, .12, y, y + .9, f, f + .22, 'inside', .03)
    bpy.ops.mesh.primitive_torus_add(major_radius=.185, minor_radius=.014, major_segments=20, minor_segments=5, location=(-.37 * s.get('drive', -1) * -1, y + .3, s['cab']['z'][0] - .06), rotation=(math.radians(68), 0, 0)); o = bpy.context.object; o.data.materials.append(mat('inside'))
    b = box('spoke', -.17, .17, -.02, .02, -.03, .0, 'inside', .008); b.matrix_world = Matrix.Translation((.37 * s.get('drive', -1) , y + .3, s['cab']['z'][0] - .06)) @ Matrix.Rotation(math.radians(68), 4, 'X')
def bumper(y, side, z, h, w, m, d=.1, bow=.06, r=.03, ret=.35, name='bumper'):
    """A bar that wraps round the corner. side -1 is the nose, 1 the tail."""
    P = [(-w, y - side * ret)] + [(-w * math.cos(a) * 1 + 0 if False else -w + .1 * (1 - math.cos(a)), y - side * (.1 * (1 - math.sin(a)) + bow)) for a in (0, .5, 1.1, 1.57)] + [(-w + .1 + (2 * w - .2) * i / 10, y - side * bow * ((1 - 2 * (.05 + .9 * i / 10)) ** 2)) for i in range(1, 10)]; P += [(-x, q) for x, q in P[4::-1]]; rings = []; sec = rounded([(-d / 2, -h / 2), (d / 2, -h / 2), (d / 2, h / 2), (-d / 2, h / 2)], r, 3)
    for i, p in enumerate(P):
        t = Vector(P[min(i + 1, len(P) - 1)]) - Vector(P[max(i - 1, 0)]); t.normalize(); nrm = Vector((t.y, -t.x)) if side < 0 else Vector((-t.y, t.x)); rings.append([(p[0] + nrm.x * a, p[1] + nrm.y * a, z + b) for a, b in sec])
    return loft(name, rings, m)
def rrect(x0, x1, z0, z1, r=.02): return rounded([(x0, z0), (x1, z0), (x1, z1), (x0, z1)], r, 3)
def arches(s, b):
    for y, R in ((s['axles'][0], s['R']), (s['axles'][1], s['R'])):
        r = R + s.get('gap', .07); w = s['lines']['wm'][0] if 0 in s['lines']['wm'] else max(s['lines']['wm'].values())
        for sd in (1, -1): cut(b, cyl('arch', r, sd * (w - .36), sd * (w + .2), y, s.get('archz', R + .02), 'under', 48))
def letters(text, size, skin, x, z, side=1, m='chrome', depth=.006, space=1.0, ax='y'):
    bpy.ops.object.text_add(); o = bpy.context.object; o.data.body = text; o.data.size = size; o.data.extrude = depth; o.data.align_x = 'CENTER'; o.data.align_y = 'CENTER'; o.data.space_character = space; o.data.resolution_u = 2; f = s_font()
    if f: o.data.font = f
    bpy.ops.object.convert(target='MESH'); o = bpy.context.object; o.data.materials.clear(); o.data.materials.append(mat(m)); h, n = skin.hit(x, z, ax, side); d = {'y': Vector((0, side, 0)), 'x': Vector((side, 0, 0))}[ax]; R = Matrix.Rotation(math.pi / 2, 4, 'X'); R = Matrix.Rotation(math.pi if (ax == 'y' and side > 0) else (math.pi / 2 * side if ax == 'x' else 0), 4, 'Z') @ R; o.matrix_world = Matrix.Translation(h + d * .004) @ R; return o
_f = [None]
def s_font(): return _f[0]
FONT = os.environ.get('FONT')
def mirror(z, y, w, m='paint', big=1):
    for sd in (1, -1):
        o = box('mirror', -.09 * big, .09 * big, -.045, .045, -.065 * big, .065 * big, m, .025, 3); o.matrix_world = Matrix.Translation((sd * (w + .13 * big), y, z)) @ Matrix.Rotation(sd * .12, 4, 'Z'); g = box('mg', -.075 * big, .075 * big, .046, .05, -.05 * big, .05 * big, 'chrome', 0); g.matrix_world = o.matrix_world.copy(); box('arm', min(sd * (w - .02), sd * (w + .06)), max(sd * (w - .02), sd * (w + .06)), y - .02, y + .02, z - .05, z - .02, 'black', .006, 1)
def plate(skin, side, z, uv): patch(skin, rrect(-.16, .16, z - .055, z + .055, .01), 'decal', 'y', side, .012, .08, 'plate', uv)
def glasshouse(s):
    c = s['cab']; sh = roof(s); inn = roof(s, .045, m='inside'); cut(sh, inn); w = 2.0
    for poly in s['windows']: cut(sh, prism('w', rounded(poly, s.get('wr', .045), 4), -w, w, 'x', 'black'))
    ym = (c['f'][1] + c['r'][1]) / 2
    for poly, lo, hi in ((s.get('screen'), -9, ym), (s.get('back'), ym, 9)):
        if poly: cut(sh, prism('w', rounded(poly, .05, 4), lo, hi, 'y', 'black'))
    g = roof(s, .014, False, 'glass'); sk = Skin(roof_tmp := roof(s)); 
    for poly in s['windows']: strip(sk, rounded(poly, s.get('wr', .045), 4), .022, s.get('trim', 'black'), closed=True, up=.002, thick=.006, step=.08)
    for poly, sd in ((s.get('screen'), -1), (s.get('back'), 1)):
        if poly: strip(sk, rounded(poly, .05, 4), .028, s.get('trim2', 'black'), 'y', (sd,), closed=True, up=.002, thick=.006, step=.1)
    bpy.data.objects.remove(roof_tmp)
    return sh, g
def lamps(s, b, side, polys, depth=.05, inner='head', lens='lens'):
    """Lights are real holes with a reflector inside and a lens over them."""
    y = s['y'][0] if side < 0 else s['y'][1]; sk = Skin(b); holes = []
    for p in polys:
        for sx in (1, -1): q = [(sx * a, z) for a, z in p]; holes.append(prism('l', q, min(y - side * depth, y + side * .3), max(y - side * depth, y + side * .3), 'y', inner)); patch(sk, q, lens, 'y', side, -.004, .05, 'lens'); strip(sk, q, .014, s.get('lamptrim', 'chrome'), 'y', (side,), closed=True, up=.001, thick=.008, step=.06)
    cut(b, *holes)
def finish_old(s, name, out, lod=None):
    """Joins the parts, darkens the corners, and writes the car and its wheel."""
    obs = [o for o in bpy.data.objects if o.type == 'MESH']; 
    for o in obs:
        bpy.context.view_layer.objects.active = o
    return obs
def car(name):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    if FONT: _f[0] = bpy.data.fonts.load(FONT)
    s = FLEET[name](); return s
FLEET = {}
def ute():
    s = dict(y=(-2.6, 2.6), axles=(-1.68, 1.42), R=.35, floor=.34, bucket=False, seats=[.28], drive=1, crease=.1, edge=.035, rakef=-.12, raker=.08, trim='chrome', trim2='chrome',
        lines=dict(zb={-2.6: .3, -2: .22, 2: .24, 2.6: .32}, ws={-2.6: .86, -1.8: .92, 1.8: .92, 2.6: .87}, wm={-2.6: .93, -1.7: .985, 0: .99, 1.6: .985, 2.6: .93}, zc={-2.6: .68, 2.6: .66}, wt={-2.6: .87, -1.7: .92, 0: .915, 1.6: .91, 2.6: .87}, zt={-2.6: .84, -1.2: .93, -.5: .95, .8: .945, 2.6: .9}, cr={-2.6: .03, -.7: .045, .7: .0, 2.6: .0}),
        cab=dict(f=(-.78, -.12), r=(.86, .66), w=(.9, .7), z=(.93, 1.405), bow=.1), windows=[[(-.50, .985), (.60, .985), (.52, 1.335), (-.06, 1.335)]], screen=[(-.76, .99), (.76, .99), (.625, 1.345), (-.625, 1.345)], back=[(-.76, 1.0), (.76, 1.0), (.63, 1.34), (-.63, 1.34)])
    b = body(s); whole = Skin(b); arches(s, b); cut(b, box('cab', -.84, .84, -.62, .78, .32, 1.3, 'inside', .04), box('bed', -.72, .72, .92, 2.47, .5, 1.3, 'bed', .03)); lamps(s, b, -1, [rrect(.55, .83, .60, .76, .02)], .07); lamps(s, b, 1, [rrect(.765, .885, .47, .80, .02)], .035, 'tail', 'redlens')
    glasshouse(s); seats(s)
    # bed: ribs on the floor, folded lining at the sides, bright rails
    for i in range(9): x = -.6 + .15 * i; box('rib', x - .025, x + .025, .95, 2.45, .5, .515, 'bed', .006, 1)
    for i in range(14): y = .98 + i * .105; [box('fold', sd * .72 - .012, sd * .72 + .012, y, y + .05, .52, .86, 'bed', .008, 1) for sd in (1, -1)]
    for i in range(12): x = -.66 + i * .115; box('fold', x, x + .055, .915, .935, .52, .86, 'bed', .008, 1)
    strip(whole, [(sd := .845, .9), (.845, 2.5)], .06, 'chrome', 'z', (1,), thick=.008); strip(whole, [(-.845, .9), (-.845, 2.5)], .06, 'chrome', 'z', (1,), thick=.008); strip(whole, [(-.84, 2.52), (.84, 2.52)], .05, 'chrome', 'z', (1,), thick=.008)
    box('case', -.55, -.1, 1.25, 1.62, .515, .66, 'white', .02); box('caselid', -.56, -.09, 1.24, 1.63, .66, .69, 'metal', .008)
    # gaps, mouldings, handles
    strip(whole, [(-.66, .93), (-.70, .30), (.60, .27), (.66, .60), (.66, .94)], .009, 'gap'); strip(whole, [(-1.02, .56), (-.72, .56)], .0, 'gap'); strip(whole, [(-1.2, .605), (.98, .60)], .045, 'chrome', thick=.01); strip(whole, [(1.86, .60), (2.45, .6)], .045, 'chrome', thick=.01); strip(whole, [(-2.42, .605), (-2.12, .605)], .045, 'chrome', thick=.01); strip(whole, [(-1.22, .30), (.97, .28)], .06, 'chrome', thick=.006)
    strip(whole, [(-.80, -2.52), (-.80, -.86)], .008, 'gap', 'z', (1,)); strip(whole, [(.80, -2.52), (.80, -.86)], .008, 'gap', 'z', (1,)); strip(whole, [(-.80, -.86), (.80, -.86)], .008, 'gap', 'z', (1,)); 
    for sd in (1, -1): h = box('handle', -.012, .012, -.09, .09, -.012, .012, 'chrome', .008); h.matrix_world = Matrix.Translation((sd * .985, .48, .80))
    strip(whole, [(-.735, .44), (-.735, .88)], .009, 'gap', 'y', (1,)); strip(whole, [(.735, .44), (.735, .88)], .009, 'gap', 'y', (1,)); strip(whole, [(-.735, .44), (.735, .44)], .009, 'gap', 'y', (1,)); strip(whole, [(-.72, .855), (.72, .855)], .022, 'chrome', 'y', (1,), thick=.006); strip(whole, [(-.72, .475), (.72, .475)], .018, 'chrome', 'y', (1,), thick=.006)
    for z in (.55, .63, .71): strip(whole, [(.775, z), (.875, z)], .008, 'chrome', 'y', (1,), up=.004, thick=.004); strip(whole, [(-.875, z), (-.775, z)], .008, 'chrome', 'y', (1,), up=.004, thick=.004)
    letters('HALCYON', .13, whole, 0, .665, 1, space=1.75)
    # nose: egg-crate grille, bumpers
    cut(b, box('g', -.5, .5, -2.9, -2.5, .56, .77, 'black')); 
    for i in range(19): x = -.48 + i * .0533; box('gb', x - .005, x + .005, -2.56, -2.52, .565, .765, 'chrome')
    for i in range(5): z = .585 + i * .04; box('gb', -.495, .495, -2.565, -2.525, z - .005, z + .005, 'chrome')
    strip(whole, rrect(-.51, .51, .55, .78, .01), .02, 'chrome', 'y', (-1,), closed=True, thick=.012); 
    bumper(-2.66, -1, .43, .17, .95, 'chrome', .1, .07, .035, .4); bumper(2.67, 1, .36, .17, .95, 'chrome', .1, .05, .035, .4); box('tuck', -.8, .8, -2.5, -2.3, .2, .34, 'black', .03); box('tuck', -.8, .8, 2.3, 2.52, .24, .4, 'black', .03)
    box('pl', -.17, .17, 2.70, 2.722, .30, .42, 'decal'); box('pipe', .5, .56, 2.3, 2.66, .22, .27, 'metal', .02); mirror(1.02, -.44, .9, 'paint'); box('under', -.8, .8, -2.3, 2.3, .22, .3, 'under')
    for sd in (1, -1): w = box('wiper', -.24, .24, -.006, .006, -.004, .004, 'black'); w.matrix_world = Matrix.Translation((sd * .32 - .05, -.745, 1.01)) @ Matrix.Rotation(.5, 4, 'X') @ Matrix.Rotation(-.06, 4, 'Y')
    s['wheel'] = (.35, .235, 10, 'steel'); return s
FLEET['ute'] = ute
def std(s):
    """What most cars share: shell, arches, cabin, lights, glass, seats, door gaps, handles, mirrors, bumpers and plates."""
    b = body(s); k = s['skin'] = Skin(b); arches(s, b); c = s['cab']; y0, y1 = s['y']
    cut(b, box('cab', -s['well'][0], s['well'][0], s['well'][1], s['well'][2], s.get('floor', .36), c['z'][0] + .6, 'inside', .04), *[box('hole', *h[0], h[1], .02) for h in s.get('holes', [])])
    lamps(s, b, -1, s['headlamps'], .06); lamps(s, b, 1, s['taillamps'], .035, 'tail', 'redlens'); glasshouse(s); seats(s); belt = c['z'][0]
    for d in s['doors']: strip(k, d, .009, 'gap')
    for y, z in s['handles']:
        for sd in (1, -1): h, n = k.hit(y, z, 'x', sd); o = box('handle', -.012, .012, -.085, .085, -.013, .013, s.get('handle', 'chrome'), .008); o.matrix_world = Matrix.Translation(h + Vector((sd * .014, 0, 0)))
    for a in s.get('lid', []): strip(k, a, .009, 'gap', 'y', (1,))
    for a in s.get('hood', []): [strip(k, [(sx * x, y) for x, y in a], .009, 'gap', 'z', (1,)) for sx in (1, -1)]
    for z, w, m, r in s.get('mould', []): [strip(k, [(a, z), (e, z)], w, m, thick=.008) for a, e in r]
    fb, rb = s['bumpers']; bumper(y0 - .05, -1, *fb); bumper(y1 + .06, 1, *rb); mirror(belt + s.get('mz', .08), c['f'][0] + s.get('my', .34), c['w'][0] - .02, s.get('mm', 'paint'), s.get('mb', 1)); box('under', -.78, .78, y0 + .3, y1 - .3, s.get('uz', .22), s.get('uz', .22) + .08, 'under')
    py, pz = s.get('plate', (y1 + .06 + .055, rb[0])); box('pl', -.16, .16, py, py + .015, pz - .055, pz + .055, 'plate')
    for sd in (1, -1): w = box('wiper', -.25, .25, -.006, .006, -.004, .004, 'black'); w.matrix_world = Matrix.Translation((sd * .33 - .05, c['f'][0] + c.get('bow', .1) * .15 + .02, belt + .035)) @ Matrix.Rotation(.45, 4, 'X') @ Matrix.Rotation(-.05, 4, 'Y')
    return b, k
def grille(s, b, x, z0, z1, bars=7, up=0, m='chrome', back='black', y=None):
    y = s['y'][0] if y is None else y; cut(b, box('g', -x, x, y - .3, y + .1, z0, z1, back)); strip(s['skin'], rrect(-x - .01, x + .01, z0 - .01, z1 + .01, .012), .02, m, 'y', (-1,), closed=True, thick=.01)
    for i in range(bars): z = z0 + (z1 - z0) * (i + .5) / bars; box('gb', -x, x, y + .035, y + .07, z - .007, z + .007, m)
    for i in range(up): xx = -x + 2 * x * (i + .5) / up; box('gb', xx - .006, xx + .006, y + .03, y + .07, z0, z1, m)
L = lambda **k: k
def lines(y0, y1, W, belt, hood, tail, zb=.24, sill=.93, crease=.68, belt_w=.92, cr=.035, cowl=-.7, deck=None, ends=.95):
    """The usual shape of a car's side, from a few numbers. W is half the width."""
    deck = tail if deck is None else deck
    return dict(zb={y0: zb + .06, y0 + .5: zb, y1 - .5: zb, y1: zb + .08}, ws={y0: W * sill * ends, 0: W * sill, y1: W * sill * ends}, wm={y0: W * ends, y0 + .9: W * .995, 0: W, y1 - .9: W * .995, y1: W * ends}, zc={y0: crease, y1: crease - .01}, wt={y0: W * belt_w * ends, y0 + .9: W * belt_w, y1 - .9: W * belt_w, y1: W * belt_w * ends}, zt={y0: hood - .09, y0 + .7: hood - .03, cowl: belt, deck_y(y1): deck, y1: tail}, cr={y0: cr, cowl: cr, cowl + .25: 0, deck_y(y1): cr * .4, y1: cr * .6})
deck_y = lambda y1: y1 - 1.1
def door(a, b, z0, z1, lean=.0, arch=None): return [(a + lean, z1), (a, z0), (b, z0)] + ([(b, z1)] if not arch else [(arch[0], arch[1]), (b if len(arch) < 3 else arch[2], z1)])
def sedan(police=False):
    s = L(y=(-2.62, 2.58), axles=(-1.62, 1.32), R=.335, seats=[-.05, .98], drive=1, crease=.13, edge=.05, rakef=-.18, raker=.12, trim='black', well=(.8, -.72, 1.42), trim2='black', lamptrim='black', lines=lines(-2.62, 2.58, .97, .93, .93, .95, cowl=-.85, deck=1.0),
        cab=dict(f=(-.98, -.22), r=(1.78, 1.12), w=(.89, .66), z=(.935, 1.455), bow=.13), windows=[[(-.62, .985), (.30, .985), (.30, 1.385), (-.12, 1.385)], [(.38, .985), (1.22, .985), (1.16, 1.20), (.98, 1.385), (.38, 1.385)]], screen=[(-.75, .99), (.75, .99), (.585, 1.395), (-.585, 1.395)], back=[(-.70, 1.02), (.70, 1.02), (.56, 1.38), (-.56, 1.38)],
        headlamps=[rrect(.50, .88, .60, .73, .03)], taillamps=[rrect(.50, .885, .66, .80, .02)], doors=[door(-.82, .34, .30, .93), [(.34, .30), (.98, .30), (1.04, .55), (1.24, .74), (1.24, .93)]], handles=[(.18, .80), (1.08, .80)], handle='black', lid=[[(-.86, .60), (-.86, .64), (-.47, .64), (-.47, .56), (.47, .56), (.47, .64), (.86, .64), (.86, .60)]], hood=[[(.78, -2.5), (.80, -.95), (0, -1.02)]], mould=[(.52, .05, 'black', [(-1.18, .33), (.35, .94), (1.74, 2.2), (-2.3, -2.02)])],
        bumpers=((.45, .22, .955, 'paint', .13, .1, .05, .45), (.47, .22, .955, 'paint', .13, .06, .05, .45)), plate=(2.56, .70), mm='black')
    b, k = std(s); grille(s, b, .44, .58, .72, 5, 0, 'chrome'); box('low', -.6, .6, -2.76, -2.70, .36, .41, 'black', .01); box('pipe', .52, .58, 2.4, 2.64, .22, .27, 'metal', .02); letters('MERIDIAN', .07, k, -.62, .85, 1, space=1.3); s['wheel'] = (.335, .225, 7, 'spoke') if not police else (.335, .23, 8, 'steel')
    if police: lightbar(1.50, .42); [box('push', sd * .3 - .03, sd * .3 + .03, -2.86, -2.76, .34, .78, 'black', .015) for sd in (1, -1)]; box('push', -.42, .42, -2.87, -2.82, .70, .75, 'black', .015); box('push', -.42, .42, -2.87, -2.82, .45, .50, 'black', .015); spot(-.62, 1.02, .93)
    return s
def lightbar(z, y, w=.58):
    box('bar', -w, w, y - .13, y + .13, z, z + .035, 'black', .01)
    for i in range(6): x0 = -w + .02 + i * (2 * w - .04) / 6; box('lb', x0 + .01, x0 + (2 * w - .04) / 6 - .01, y - .12, y + .12, z + .035, z + .115, 'red' if i < 3 else 'blue', .02)
def spot(y, z, x): cyl('spot', .06, x + .03, x + .06, y, z, 'chrome', 16)
def coupe():
    s = L(y=(-2.5, 2.42), axles=(-1.55, 1.30), R=.345, seats=[.22], drive=1, crease=.09, edge=.045, rakef=.12, raker=.14, trim='chrome', trim2='black', lamptrim='black', well=(.78, -.5, 1.05), lines=dict(zb={-2.5: .3, -2: .2, 2: .22, 2.42: .34}, ws={-2.5: .86, 0: .88, 2.42: .86}, wm={-2.5: .92, -1.5: .965, 0: .94, 1.35: .99, 2.42: .93}, zc={-2.5: .66, 0: .62, 1.4: .70, 2.42: .72}, wt={-2.5: .86, -1.5: .88, 0: .86, 1.4: .89, 2.42: .85}, zt={-2.5: .82, -.7: .90, .2: .90, 1.3: .965, 2.42: .93}, cr={-2.5: .04, -.6: .05, -.3: 0, 1.2: 0, 1.7: .02, 2.42: .02}),
        cab=dict(f=(-.72, .02), r=(1.92, .86), w=(.84, .62), z=(.905, 1.345), bow=.13), windows=[[(-.36, .955), (.78, .985), (.66, 1.275), (.14, 1.285)]], screen=[(-.70, .96), (.70, .96), (.545, 1.29), (-.545, 1.29)], back=[(-.62, 1.02), (.62, 1.02), (.50, 1.285), (-.50, 1.285)], headlamps=[rrect(.60, .83, .57, .74, .08)], taillamps=[rrect(.34, .46, .62, .80, .015), rrect(.50, .62, .62, .80, .015), rrect(.66, .78, .62, .80, .015)],
        doors=[door(-.56, .72, .28, .90, 0)], handles=[(.58, .79)], lid=[[(-.80, .92), (-.80, .58), (.80, .58), (.80, .92)]], hood=[[(.76, -2.42), (.78, -.72), (0, -.80)]], mould=[(.27, .05, 'chrome', [(-1.08, .82)])], bumpers=((.42, .13, .92, 'chrome', .09, .07, .035, .35), (.46, .13, .92, 'chrome', .09, .05, .035, .35)), plate=(2.50, .46), mb=.85)
    b, k = std(s); grille(s, b, .52, .56, .74, 9, 0, 'black'); box('scoop', -.24, .24, -1.75, -1.05, .90, .985, 'paint', .035); box('mouth', -.2, .2, -1.765, -1.74, .925, .97, 'black', .01); box('spoil', -.80, .80, 2.22, 2.44, .955, .985, 'paint', .014); box('chin', -.75, .75, -2.5, -2.4, .2, .27, 'black', .02)
    for x in (-.48, .48): box('pipe', x - .04, x + .04, 2.2, 2.5, .24, .31, 'chrome', .03)
    for x in (-.27, .27): strip(k, [(x, -2.44), (x, -.85)], .17, 'white', 'z', (1,), up=.0015)
    letters('BANSHEE' if False else 'KESTREL', .075, k, 0, .70, 1, space=1.4); s['wheel'] = (.345, .26, 5, 'spoke'); return s
def pickup():
    s = L(y=(-2.9, 2.95), axles=(-1.95, 1.75), R=.41, archz=.43, gap=.09, seats=[-.02, .92], floor=.55, drive=1, crease=.12, edge=.05, rakef=-.06, raker=.02, well=(.84, -.72, 1.32), trim='black', trim2='black', lamptrim='black', lines=dict(zb={-2.9: .5, -2.4: .42, 2.4: .44, 2.95: .5}, ws={-2.9: .94, 0: .97, 2.95: .95}, wm={-2.9: .97, -2: 1.02, 0: 1.02, 2.95: .99}, zc={-2.9: .92, 2.95: .92}, wt={-2.9: .92, -2: .97, 0: .965, 2.95: .95}, zt={-2.9: 1.17, -2.2: 1.24, -.9: 1.27, 1.3: 1.27, 2.95: 1.27}, cr={-2.9: .05, -1: .05, -.7: 0, 2.95: 0}),
        cab=dict(f=(-1.0, -.3), r=(1.42, 1.28), w=(.945, .72), z=(1.255, 1.86), bow=.12), windows=[[(-.62, 1.31), (.36, 1.31), (.36, 1.79), (-.16, 1.79)], [(.44, 1.31), (1.26, 1.31), (1.2, 1.79), (.44, 1.79)]], screen=[(-.80, 1.32), (.80, 1.32), (.64, 1.80), (-.64, 1.80)], back=[(-.74, 1.36), (.74, 1.36), (.64, 1.76), (-.64, 1.76)], holes=[((-.78, .78, 1.52, 2.86, .72, 1.6), 'black')],
        headlamps=[rrect(.62, .90, .82, 1.10, .03)], taillamps=[rrect(.80, .925, .78, 1.20, .02)], doors=[door(-.82, .40, .50, 1.26), door(.40, 1.36, .50, 1.26, 0), [(1.46, .5), (1.46, 1.26)]], handles=[(.22, 1.10), (1.18, 1.10)], handle='black', lid=[[(-.77, 1.26), (-.77, .66), (.77, .66), (.77, 1.26)]], hood=[[(.80, -2.8), (.84, -1.05), (0, -1.12)]], bumpers=((.60, .24, .98, 'chrome', .14, .07, .04, .45), (.56, .2, .96, 'chrome', .14, .04, .03, .4)), plate=(3.09, .56), mz=.2, mb=1.35, mm='black', uz=.42)
    b, k = std(s); grille(s, b, .56, .80, 1.12, 4, 0, 'chrome'); box('gc', -.57, .57, -2.90, -2.84, .93, .99, 'chrome', .015); [box('step', sd * .94, sd * 1.05, -.75, 1.3, .42, .47, 'black', .015) if sd > 0 else box('step', -1.05, -.94, -.75, 1.3, .42, .47, 'black', .015) for sd in (1, -1)]
    for i in range(12): x = -.7 + i * .127; box('rib', x - .03, x + .03, 1.56, 2.82, .72, .735, 'black', .006, 1)
    letters('RANGELINE', .12, k, 0, .98, 1, 'black', space=1.35); box('hd', -.17, .17, 2.935, 2.965, 1.12, 1.18, 'black', .012); box('pipe', .62, .69, 2.5, 2.98, .36, .42, 'metal', .02); s['wheel'] = (.41, .28, 8, 'steel'); s['track'] = .84; return s
def suv(police=False):
    s = L(y=(-2.5, 2.5), axles=(-1.52, 1.45), R=.385, archz=.40, gap=.08, seats=[.02, 1.0], floor=.46, drive=1, crease=.12, edge=.055, rakef=-.05, raker=-.02, well=(.83, -.62, 2.3), trim='black', trim2='black', lamptrim='black', lines=lines(-2.5, 2.5, 1.0, 1.13, 1.12, 1.13, zb=.34, crease=.80, belt_w=.94, cowl=-.8, deck=1.13, cr=.04),
        cab=dict(f=(-.95, -.22), r=(2.49, 2.30), w=(.93, .73), z=(1.115, 1.80), bow=.13), windows=[[(-.58, 1.17), (.36, 1.17), (.36, 1.72), (-.08, 1.72)], [(.44, 1.17), (1.28, 1.17), (1.28, 1.72), (.44, 1.72)], [(1.38, 1.17), (2.30, 1.17), (2.18, 1.72), (1.38, 1.72)]], screen=[(-.79, 1.18), (.79, 1.18), (.65, 1.74), (-.65, 1.74)], back=[(-.74, 1.22), (.74, 1.22), (.64, 1.70), (-.64, 1.70)],
        headlamps=[rrect(.56, .90, .78, .98, .03)], taillamps=[rrect(.80, .915, .72, 1.08, .02)], doors=[door(-.72, .40, .42, 1.12), [(.40, .42), (1.0, .42), (1.1, .68), (1.34, .84), (1.34, 1.12)]], handles=[(.22, .97), (1.16, .97)], handle='black', lid=[[(-.77, 1.1), (-.77, .62), (.77, .62), (.77, 1.1)]], hood=[[(.80, -2.4), (.84, -.95), (0, -1.02)]], mould=[(.46, .09, 'black', [(-1.02, .92)])], bumpers=((.55, .26, .98, 'black', .13, .1, .05, .45), (.55, .24, .98, 'black', .13, .05, .05, .45)), plate=(2.505, .80), mz=.12, mb=1.15, mm='black', uz=.33)
    b, k = std(s); grille(s, b, .52, .76, .98, 3, 0, 'chrome'); [box('rail', sd * .60 - .02, sd * .60 + .02, .1, 2.1, 1.845, 1.875, 'black', .01) for sd in (1, -1)]; letters('PORTAGE', .085, k, 0, 1.04, 1, space=1.4); s['wheel'] = (.385, .265, 6, 'spoke') if not police else (.385, .265, 8, 'steel'); s['track'] = .83
    if police: lightbar(1.875, .35, .62); [box('push', sd * .32 - .035, sd * .32 + .035, -2.76, -2.64, .42, 1.02, 'black', .015) for sd in (1, -1)]; box('push', -.46, .46, -2.77, -2.71, .93, .99, 'black', .015); box('push', -.46, .46, -2.77, -2.71, .55, .61, 'black', .015); spot(-.58, 1.22, .97)
    return s
def hatch():
    s = L(y=(-2.02, 2.0), axles=(-1.25, 1.27), R=.305, seats=[.0, .82], drive=1, crease=.2, edge=.09, round=(.2, .16), rakef=-.25, raker=-.1, well=(.72, -.58, 1.85), trim='black', trim2='black', lamptrim='black', lines=lines(-2.02, 2.0, .87, .93, .90, .96, crease=.66, cowl=-.75, deck=.96, belt_w=.91, cr=.05), 
        cab=dict(f=(-1.02, -.18), r=(1.96, 1.62), w=(.80, .60), z=(.935, 1.47), bow=.16), windows=[[(-.55, .985), (.34, .985), (.34, 1.40), (-.05, 1.40)], [(.42, .985), (1.26, .985), (1.46, 1.12), (1.36, 1.40), (.42, 1.40)]], screen=[(-.68, .99), (.68, .99), (.52, 1.41), (-.52, 1.41)], back=[(-.62, 1.05), (.62, 1.05), (.52, 1.38), (-.52, 1.38)], headlamps=[[(.42, .62), (.76, .64), (.78, .78), (.50, .74)]], taillamps=[[(.62, .72), (.78, .70), (.77, 1.0), (.68, 1.0)]],
        doors=[door(-.72, .38, .30, .93), [(.38, .30), (.86, .30), (.96, .55), (1.16, .70), (1.20, .95)]], handles=[(.22, .81), (1.04, .82)], handle='paint', lid=[[(-.64, 1.0), (-.60, .58), (.60, .58), (.64, 1.0)]], hood=[[(.66, -1.9), (.70, -.95), (0, -1.05)]], bumpers=((.45, .24, .84, 'paint', .13, .12, .06, .4), (.44, .24, .84, 'paint', .13, .08, .06, .4)), plate=(1.985, .70), mb=.95)
    b, k = std(s); box('low', -.45, .45, -2.17, -2.10, .38, .49, 'black', .02); box('gr', -.32, .32, -2.05, -1.98, .64, .69, 'black', .01); letters('PIP', .07, k, .4, .88, 1, space=1.3); box('spoil', -.52, .52, 1.55, 1.78, 1.475, 1.50, 'paint', .012); s['wheel'] = (.305, .2, 9, 'spoke'); s['track'] = .72; return s
def sports():
    s = L(y=(-2.28, 2.24), axles=(-1.33, 1.30), R=.34, seats=[.12], drive=1, crease=.1, edge=.06, round=(.22, .16), rakef=-.5, raker=.1, bowf=.12, well=(.70, -.55, .62), floor=.22, trim='black', trim2='black', lamptrim='black', lines=dict(zb={-2.28: .16, 2.24: .24}, ws={-2.28: .84, 0: .93, 2.24: .88}, wm={-2.28: .88, -1.33: .985, 0: .95, 1.3: 1.02, 2.24: .93}, zc={-2.28: .46, 0: .52, 1.3: .62, 2.24: .64}, wt={-2.28: .74, -1.33: .84, 0: .80, 1.3: .88, 2.24: .82}, zt={-2.28: .56, -1.4: .74, -.6: .80, .3: .82, 1.2: .90, 2.24: .88}, cr={-2.28: .04, -.9: .03, -.4: 0, .8: 0, 1.4: .02, 2.24: .01}),
        cab=dict(f=(-1.02, .02), r=(1.62, .55), w=(.78, .52), z=(.80, 1.155), bow=.18), windows=[[(-.36, .855), (.52, .885), (.44, 1.08), (.14, 1.095)]], screen=[(-.62, .85), (.62, .85), (.44, 1.115), (-.44, 1.115)], back=[(-.50, .95), (.50, .95), (.42, 1.10), (-.42, 1.10)], headlamps=[[(.52, .50), (.82, .55), (.80, .62), (.56, .57)]], taillamps=[rrect(.36, .84, .70, .765, .02)], doors=[[(-.52, .80), (-.66, .30), (.48, .24), (.72, .60), (.62, .84)]], handles=[], lid=[[(-.86, .66), (.86, .66)]], hood=[[(.50, -1.95), (.62, -1.0), (0, -1.08)]], gap=.045, bumpers=((.22, .07, .84, 'black', .05, .14, .02, .12), (.36, .2, .92, 'paint', .12, .06, .04, .25)), plate=(2.30, .52), mz=.06, my=.45, mb=.85)
    b, k = std(s); box('mid', -.5, .5, -2.32, -2.1, .24, .38, 'black', .03); [cut(b, box('duct', min(sd * .84, sd * 1.2), max(sd * .84, sd * 1.2), .62, .98, .50, .72, 'black', .02)) for sd in (1, -1)]
    for i in range(5): box('lou', -.42, .42, 1.42 + i * .13, 1.50 + i * .13, .925 - i * .006, .94 - i * .006, 'black', .005)
    for x in (-.1, .1): cyl_y('pipe', .05, 2.18, 2.34, x, .40, 'metal')
    box('wing', -.84, .84, 2.02, 2.24, 1.06, 1.085, 'black', .01); [box('ws', sd * .6 - .015, sd * .6 + .015, 2.05, 2.18, .88, 1.07, 'black', .005) for sd in (1, -1)]; letters('SCIMITAR', .06, k, 0, .81, 1, space=1.6); s['wheel'] = (.34, .29, 10, 'spoke'); s['track'] = .84; return s
def cyl_y(n, r, y0, y1, x, z, m): a = [(x + math.cos(t) * r, z + math.sin(t) * r) for t in (math.pi * 2 * i / 16 for i in range(16))]; return loft(n, [[(p, y0, q) for p, q in a], [(p, y1, q) for p, q in a]], m)
def van(kind='van'):
    s = L(y=(-2.75, 2.85), axles=(-1.78, 1.60), R=.36, archz=.37, seats=[-.55], floor=.5, drive=1, crease=.12, edge=.05, round=(.14, .08), rakef=-.25, raker=0, well=(.86, -1.15, .1), trim='black', trim2='black', lamptrim='black', lines=dict(zb={-2.75: .36, 2.85: .36}, ws={-2.75: .92, 0: .96, 2.85: .95}, wm={-2.75: .95, -1.7: 1.0, 2.85: .99}, zc={-2.75: .8, 2.85: .8}, wt={-2.75: .88, -1.6: .955, 2.85: .955}, zt={-2.75: 1.02, -1.9: 1.14, -1.35: 1.2, 2.85: 1.2}, cr={-2.75: .06, -1.5: .05, -1.2: 0, 2.85: 0}),
        cab=dict(f=(-1.62, -.82), r=(2.84, 2.80), w=(.945, .83), z=(1.19, 2.15), bow=.12), windows=[[(-1.18, 1.25), (-.22, 1.25), (-.22, 1.80), (-.76, 1.80)]], screen=[(-.80, 1.26), (.80, 1.26), (.70, 1.86), (-.70, 1.86)], back=[(-.70, 1.32), (.70, 1.32), (.66, 1.82), (-.66, 1.82)], headlamps=[rrect(.58, .87, .74, .96, .03)], taillamps=[rrect(.86, .945, .80, 1.18, .015)], doors=[door(-1.32, -.16, .44, 1.2), [(.02, 1.2), (.02, .46), (1.08, .46), (1.08, 1.2)]], handles=[(-.32, 1.04), (.14, 1.04)], handle='black', lid=[[(-.84, 1.2), (-.84, .52), (.84, .52), (.84, 1.2)], [(0, .52), (0, 1.2)]], hood=[[(.76, -2.6), (.82, -1.66), (0, -1.72)]], bumpers=((.52, .24, .955, 'black', .13, .1, .05, .4), (.46, .16, .94, 'black', .13, .03, .03, .3)), plate=(2.86, .66), mz=.2, mb=1.35, mm='black', uz=.34)
    b, k = std(s); box('cargo', -.78, .78, .0, 2.65, .55, 1.95, 'inside'); grille(s, b, .5, .74, .93, 4, 0, 'black'); letters('HAULWAY', .08, k, -.45, 1.08, 1, 'black', space=1.2)
    r = Skin(*[o for o in bpy.data.objects if o.name == 'roof']); strip(r, [(.02, 1.24), (.02, 2.04), (1.08, 2.04), (1.08, 1.24)], .009, 'gap'); s['wheel'] = (.36, .235, 8, 'steel'); s['track'] = .83; return s
def boxtruck():
    s = L(y=(-3.6, 1.0), axles=(-2.6, 2.35), R=.48, archz=.5, gap=.1, seats=[-1.55], floor=.8, drive=1, crease=.12, edge=.06, round=(.16, .06), rakef=-.08, raker=0, well=(.9, -2.1, -.85), trim='black', trim2='black', lamptrim='chrome', lines=dict(zb={-3.6: .56, 1: .6}, ws={-3.6: 1.0, -.6: 1.02, -.45: .45, 1: .45}, wm={-3.6: 1.03, -.6: 1.07, -.45: .5, 1: .5}, zc={-3.6: 1.05, 1: .75}, wt={-3.6: .94, -.6: 1.0, -.45: .45, 1: .45}, zt={-3.6: 1.42, -2.7: 1.52, -2.2: 1.56, -.6: 1.56, -.45: .85, 1: .85}, cr={-3.6: .08, -2.3: .06, -2.05: 0, 1: 0}),
        cab=dict(f=(-2.42, -1.86), r=(-.62, -.66), w=(.985, .84), z=(1.54, 2.32), bow=.12), windows=[[(-2.0, 1.62), (-.86, 1.62), (-.86, 2.20), (-1.74, 2.20)]], screen=[(-.84, 1.62), (.84, 1.62), (.74, 2.24), (-.74, 2.24)], back=None, headlamps=[rrect(.66, .93, .92, 1.18, .04)], taillamps=[], doors=[door(-2.18, -.74, .62, 1.55)], handles=[(-.94, 1.38)], handle='black', hood=[[(.84, -3.5), (.92, -2.46), (0, -2.52)]], bumpers=((.68, .28, 1.04, 'chrome', .16, .08, .03, .4), (.7, .1, .4, 'black', .1, 0, .02, .1)), plate=(3.76, .82), mz=.35, mb=1.9, mm='black', uz=.6)
    b, k = std(s); grille(s, b, .56, .90, 1.32, 9, 0, 'chrome'); box('cargo', -1.17, 1.17, -.50, 3.68, 1.02, 3.35, 'paint2', .035); box('frame', -.42, .42, -.6, 3.65, .72, .92, 'black', .02); box('sill', -1.17, 1.17, -.5, 3.68, .92, 1.03, 'metal', .01)
    for sd in (1, -1):
        for i in range(17): y = -.3 + i * .24; box('rib', min(sd * 1.165, sd * 1.18), max(sd * 1.165, sd * 1.18), y - .02, y + .02, 1.08, 3.28, 'paint2', .004, 1)
        box('step', min(sd * .9, sd * 1.08), max(sd * .9, sd * 1.08), -2.0, -.8, .45, .56, 'metal', .02); box('tank', min(sd * .55, sd * 1.05), max(sd * .55, sd * 1.05), -.4, .9, .50, .90, 'metal', .06); box('guard', min(sd * .5, sd * 1.12), max(sd * .5, sd * 1.12), 3.0, 3.03, .3, .95, 'black'); box('tl', min(sd * .82, sd * 1.12), max(sd * .82, sd * 1.12), 3.69, 3.71, .93, 1.01, 'redlens', .008)
    for i in range(9): z = 1.16 + i * .235; box('roll', -1.02, 1.02, 3.675, 3.695, z, z + .22, 'metal', .008, 1)
    box('rb', -1.05, 1.05, 3.66, 3.76, .50, .60, 'black', .02); letters('GRANGER', .09, k, 0, 1.40, -1, 'chrome', space=1.3); s['wheel'] = (.48, .3, 8, 'truck'); s['track'] = .92; return s
def armoured():
    s = L(y=(-3.0, 3.0), axles=(-1.95, 1.75), R=.52, archz=.55, gap=.1, seats=[-.75], floor=.8, drive=1, crease=.02, edge=.02, round=(.05, .04), rakef=-.15, raker=0, bowf=0, bowr=0, well=(1.0, -1.35, 2.8), trim='black', trim2='black', lamptrim='black', lines=dict(zb={-3: .62, 3: .62}, ws={-3: 1.0, 3: 1.04}, wm={-3: 1.12, 3: 1.16}, zc={-3: 1.1, 3: 1.1}, wt={-3: 1.02, 3: 1.10}, zt={-3: 1.38, -2.2: 1.52, -1.5: 1.62, 3: 1.62}, cr={-3: .02, 3: 0}),
        cab=dict(f=(-1.72, -1.22), r=(2.98, 2.9), w=(1.10, .92), z=(1.60, 2.42), bow=.0), windows=[[(-1.22, 1.74), (-.50, 1.74), (-.50, 2.14), (-1.02, 2.14)], [(.1, 1.86), (.5, 1.86), (.5, 2.1), (.1, 2.1)], [(1.0, 1.86), (1.4, 1.86), (1.4, 2.1), (1.0, 2.1)], [(1.9, 1.86), (2.3, 1.86), (2.3, 2.1), (1.9, 2.1)]], wr=.015, screen=[(-.88, 1.74), (.88, 1.74), (.80, 2.18), (-.80, 2.18)], back=[(-.4, 1.86), (.4, 1.86), (.4, 2.12), (-.4, 2.12)], headlamps=[rrect(.74, .94, .98, 1.16, .03)], taillamps=[rrect(.92, 1.03, .9, 1.2, .015)], doors=[door(-1.38, -.36, .74, 1.6), door(.9, 1.9, .74, 1.6)], handles=[(-.52, 1.44)], handle='black', lid=[[(-.75, 1.6), (-.75, .74), (.75, .74), (.75, 1.6)]], bumpers=((.76, .3, 1.08, 'black', .2, 0, .02, .3), (.72, .2, 1.05, 'black', .16, 0, .02, .3)), plate=(3.02, .84), mz=.34, mb=1.6, mm='black', uz=.6)
    b, k = std(s); grille(s, b, .56, .92, 1.26, 8, 0, 'black'); [box('ram', sd * .5 - .05, sd * .5 + .05, -3.35, -3.1, .55, 1.3, 'black', .02) for sd in (1, -1)]; box('ram', -.7, .7, -3.38, -3.28, 1.15, 1.25, 'black', .02); box('ram', -.7, .7, -3.38, -3.28, .72, .82, 'black', .02); lightbar(2.46, -.9, .7); cyl_z = loft('hatch', [[(math.cos(a) * .42, .6 + math.sin(a) * .42, z) for a in (math.pi * 2 * i / 24 for i in range(24))] for z in (2.4, 2.58)], 'paint'); [box('step', min(sd * 1.0, sd * 1.24), max(sd * 1.0, sd * 1.24), -1.1, 1.0, .55, .62, 'black', .01) for sd in (1, -1)]
    s['wheel'] = (.52, .34, 8, 'truck'); s['track'] = .96; return s
def bus():
    s = L(y=(-5.4, 5.6), axles=(-2.9, 3.0), R=.48, archz=.5, gap=.08, seats=[-4.2] + [-2.4 + i * 1.05 for i in range(7)], floor=.6, drive=1, crease=.03, edge=.03, round=(.16, .12), rakef=0, raker=0, bowf=.1, well=(1.12, -5.1, 5.2), trim='black', trim2='black', lamptrim='black', lines=dict(zb={-5.4: .32, 5.6: .36}, ws={-5.4: 1.2, 5.6: 1.22}, wm={-5.4: 1.25, 5.6: 1.25}, zc={-5.4: .8, 5.6: .8}, wt={-5.4: 1.24, 5.6: 1.24}, zt={-5.4: 1.14, 5.6: 1.14}, cr={-5.4: 0, 5.6: 0}),
        cab=dict(f=(-5.36, -5.16), r=(5.58, 5.5), w=(1.24, 1.16), z=(1.13, 2.95), bow=.1), windows=[[(-5.0 + i * 1.3 + .05, 1.25 if i not in (0, 4) else 1.22), (-5.0 + i * 1.3 + 1.2, 1.25), (-5.0 + i * 1.3 + 1.2, 2.45), (-5.0 + i * 1.3 + .05, 2.45)] for i in range(8)], screen=[(-1.12, 1.2), (1.12, 1.2), (1.06, 2.55), (-1.06, 2.55)], back=[(-.95, 1.6), (.95, 1.6), (.92, 2.4), (-.92, 2.4)], headlamps=[rrect(.82, 1.1, .62, .82, .04)], taillamps=[rrect(1.02, 1.17, .7, 1.05, .03)], doors=[[(-5.02, 1.1), (-5.02, .4), (-3.75, .4), (-3.75, 1.1)], [(.2, 1.1), (.2, .4), (1.5, .4), (1.5, 1.1)]], handles=[], lid=[[(-.9, 1.1), (-.9, .5), (.9, .5), (.9, 1.1)]], bumpers=((.44, .24, 1.24, 'black', .12, .1, .05, .4), (.46, .22, 1.22, 'black', .12, .04, .04, .4)), plate=(5.64, .74), mz=.95, my=.1, mb=1.7, mm='black', uz=.34)
    b, k = std(s); r = Skin(*[o for o in bpy.data.objects if o.name == 'roof']); patch(r, rrect(-.9, .9, 2.62, 2.84, .03), 'black', 'y', -1, .006, .2); letters('12 HARBOUR', .15, r, 0, 2.73, -1, 'amber', space=1.1); strip(k, [(-5.2, 1.02), (5.3, 1.02)], .14, 'paint2'); box('ac', -.8, .8, 1.5, 4.2, 2.95, 3.2, 'white', .06); s['wheel'] = (.48, .3, 8, 'truck'); s['track'] = 1.06; return s
FLEET.update(sedan=sedan, coupe=coupe, pickup=pickup, suv=suv, hatch=hatch, sports=sports, van=van, boxtruck=boxtruck, armoured=armoured, bus=bus, police=lambda: sedan(True), policesuv=lambda: suv(True))
def wheels(s):
    before = set(bpy.data.objects); wheel(*s['wheel']); W = [o for o in bpy.data.objects if o not in before]; track = s.get('track', .815)
    for y in s['axles']:
        for sd in (1, -1):
            M = Matrix.Translation((sd * track, y, s['R'])) @ (Matrix() if sd > 0 else Matrix.Rotation(math.pi, 4, 'Z'))
            for o in W: k = o.copy(); bpy.context.collection.objects.link(k); k.matrix_world = M @ o.matrix_world
    for o in W: bpy.data.objects.remove(o)
def twotone(b, y0, y1, x):  # white doors on a black police car
    for q, n in (((0, y0, 0), (0, 1, 0)), ((0, y1, 0), (0, 1, 0))): bm = bmesh.new(); bm.from_mesh(b.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=q, plane_no=n); bm.to_mesh(b.data); bm.free()
    if 'paint2' not in b.data.materials: b.data.materials.append(mat('paint2'))
    names = [m.name for m in b.data.materials]
    for p in b.data.polygons:
        if names[p.material_index] == 'paint' and y0 < p.center.y < y1 and abs(p.center.x) > x: p.material_index = names.index('paint2')
def police(s, words, z, y, size, y0, y1):
    b = bpy.data.objects['body']; twotone(b, y0, y1, .5); r = next(o for o in bpy.data.objects if o.name.startswith('roof') and o.data.materials[0].name == 'paint')
    r.data.materials.append(mat('paint2')); n = len(r.data.materials) - 1
    for p in r.data.polygons:
        if r.data.materials[p.material_index].name == 'paint': p.material_index = n
    for sd in (1, -1): letters(words, size, s['skin'], y, z, sd, 'black', .001, 1.05, 'x')
    return s
def heli():
    """Police helicopter. The rotors are their own parts so they can spin."""
    ys = [-2.3, -2.2, -2.0, -1.6, -1.0, -.4, .3, 1.0, 1.7, 2.3, 3.2, 4.4, 5.6]; w = smooth(ys, {-2.3: .08, -2.0: .45, -1.4: .78, -.4: .92, .6: .9, 1.6: .6, 2.4: .24, 5.6: .13}); lo = smooth(ys, {-2.3: .95, -2: .7, -1.2: .46, 0: .42, .9: .5, 1.8: .95, 2.4: 1.28, 5.6: 1.62}); hi = smooth(ys, {-2.3: 1.1, -2: 1.32, -1.2: 1.86, -.4: 2.1, .8: 2.12, 1.7: 1.98, 2.4: 1.86, 5.6: 1.9}); rings = [[(w[i] * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), y, (lo[i] + hi[i]) / 2 + (hi[i] - lo[i]) / 2 * math.copysign(abs(math.sin(a)) ** .8, math.sin(a))) for a in (math.pi * 2 * k / 32 for k in range(32))] for i, y in enumerate(ys)]
    b = loft('body', rings, 'paint'); sk = Skin(b); small = lambda r, k: [(x * k, y, c + (z - c) * k) for c in (sum(p[2] for p in r) / len(r),) for x, y, z in r]; inn = loft('in', [small(r, .92) for r in rings[2:8]], 'inside'); cut(b, inn)
    for q in ([(-1.35, 1.0), (-.5, .95), (-.5, 1.85), (-.9, 1.82)], [(-.38, .95), (.62, .95), (.62, 1.85), (-.38, 1.85)]): cut(b, prism('w', rounded(q, .08), -2, 2, 'x', 'black')); strip(sk, rounded(q, .08), .03, 'black', closed=True, thick=.01)
    for q in ([(-.62, .85), (-.05, .8), (-.05, 1.75), (-.45, 1.65)], [(.62, .85), (.05, .8), (.05, 1.75), (.45, 1.65)]): cut(b, prism('w', rounded(q, .08), -9, -.9, 'y', 'black')); strip(sk, rounded(q, .08), .03, 'black', 'y', (-1,), closed=True, thick=.01)
    loft('glass', [small(r, .975) for r in rings[:8]], 'glass', cap=False); box('cowl', -.42, .42, -.5, 1.5, 2.02, 2.4, 'paint', .12, 3); cyl2('mast', .07, 2.3, 2.75, 0, .2, 'metal'); box('fin', -.05, .05, 5.0, 5.8, 1.5, 2.9, 'paint', .03); box('stab', -.75, .75, 4.3, 4.65, 1.72, 1.77, 'paint', .02)
    for sd in (1, -1):
        loft('skid', [[(sd * 1.05 + math.cos(a) * .045, y, z + math.sin(a) * .045) for a in (math.pi * 2 * k / 8 for k in range(8))] for y, z in ((-1.9, .22), (-1.7, .08), (-1.3, .05), (1.5, .05), (1.8, .07))], 'metal')
        for y in (-.8, .9): loft('leg', [[(sd * x + math.cos(a) * .03, y + math.sin(a) * .035, z) for a in (math.pi * 2 * k / 8 for k in range(8))] for x, z in ((.55, .62), (.85, .4), (1.05, .06))], 'metal')
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=.19, location=(0, -1.75, .52)); o = bpy.context.object; o.data.materials.append(mat('black')); box('lamp', -.16, .16, -1.0, -.7, .14, .42, 'black', .05); seats(dict(seats=[-.45], floor=.42, cab=dict(z=(1.35, 2), f=(-1.55, -1), w=(.75, .6)))); [letters('POLICE', .25, sk, 3.3, 1.58, sd, 'white', .002, 1.05, 'x') for sd in (1, -1)]
    return dict(y=(-2.3, 5.8), axles=(), R=0, lines=dict(wm={0: 1}), cab=dict(z=(1, 2.75)))
def cyl2(n, r, z0, z1, x, y, m, k=16): a = [(x + math.cos(t) * r, y + math.sin(t) * r) for t in (math.pi * 2 * i / k for i in range(k))]; return loft(n, [[(p, q, z0) for p, q in a], [(p, q, z1) for p, q in a]], m)
def rotor(R, w, n):
    cyl2('hub', .16, -.07, .09, 0, 0, 'metal')
    for i in range(n): o = box('blade', .1, R, -w / 2, w / 2, -.012, .012, 'black', .006, 1); o.matrix_world = Matrix.Rotation(math.pi * 2 * i / n, 4, 'Z') @ Matrix.Rotation(.08, 4, 'X')
def taxi():
    s = sedan(); box('sign', -.36, .36, .30, .46, 1.51, 1.70, 'white', .03); k = Skin(*[o for o in bpy.data.objects if o.name.startswith('sign')]); [letters('TAXI', .13, k, 0, 1.605, sd, 'black', .002, 1.2) for sd in (1, -1)]; [letters('BAY CAB', .19, s['skin'], .5, .70, sd, 'black', .001, 1.1, 'x') for sd in (1, -1)]; return s
FLEET.update(taxi=taxi, heli=heli, police=lambda: police(sedan(True), 'POLICE', .72, .22, .24, -.82, 1.02), policesuv=lambda: police(suv(True), 'POLICE', .86, .32, .27, -.72, 1.05), armoured=lambda: (lambda s: ([letters('POLICE', .42, s['skin'], .75, 1.2, sd, 'white', .002, 1.05, 'x') for sd in (1, -1)], s)[1])(armoured()))
# ---- writing the files
import struct, json
CLEAR = {'glass', 'lens', 'redlens'}
def gather(obs, tris=None, skip=()):
    """All parts as one list of corners: place, direction, darkness and which material."""
    bpy.ops.object.select_all(action='DESELECT'); cp = []
    for o in obs:
        if not o.data.materials or o.data.materials[0] is None or (o.data.materials[0].name in skip and len(o.data.materials) == 1): continue
        k = o.copy(); k.data = o.data.copy(); bpy.context.collection.objects.link(k); cp.append(k); k.select_set(True)
    bpy.context.view_layer.objects.active = cp[0]; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); bpy.ops.object.join(); j = bpy.context.object
    d = j.modifiers.new('t', 'TRIANGULATE'); apply(j)
    if tris and len(j.data.polygons) > tris: d = j.modifiers.new('d', 'DECIMATE'); d.ratio = tris / len(j.data.polygons); apply(j)
    j.data.set_sharp_from_angle(angle=math.radians(38)); m = j.modifiers.new('w', 'WEIGHTED_NORMAL'); m.keep_sharp = True; m.weight = 80; apply(j); return j
def shade(j, others, rays=20):
    V = [v.co.copy() for v in j.data.vertices]; T = [tuple(p.vertices) for p in j.data.polygons if j.data.materials[p.material_index].name not in CLEAR]; t = BVHTree.FromPolygons(V, T); N = [v.normal.copy() for v in j.data.vertices]; rnd = random.Random(4); D = []
    for i in range(rays): z = (i + .5) / rays; a = i * 2.399963; r = math.sqrt(1 - z * z); D.append(Vector((r * math.cos(a), r * math.sin(a), z)))
    out = []
    for p, n in zip(V, N):
        if n.length < .1: out.append(.6); continue
        q = n.to_track_quat('Z', 'Y'); s = 0; o = p + n * .006
        for d in D:
            e = q @ d; h = t.ray_cast(o, e, 1.4)[3]
            if h is None: s += 1 if e.z > -.05 or p.z > 1.6 else max(.15, 1 + e.z * 1.1) # the ground shades from below
            else: s += min(.8, (h / 1.4) ** .7)
        out.append(s / rays)
    return out
def arrays(j, ao, clear):
    me = j.data; me.calc_loop_triangles(); names = [m.name for m in me.materials]; seen, P, N, C, I = {}, [], [], [], []; cn = me.corner_normals
    for t in me.loop_triangles:
        n = names[t.material_index]
        if (n in CLEAR) != clear: continue
        for l, v in zip(t.loops, t.vertices):
            q = cn[l].vector; k = (v, round(q.x, 2), round(q.y, 2), round(q.z, 2), n)
            if k not in seen: seen[k] = len(P); c = me.vertices[v].co; P.append((c.x, c.z, -c.y)); N.append((q.x, q.z, -q.y)); C.append((int(255 * min(1, ao[v])), MATS.index(n) * 8, 0, 255))
            I.append(seen[k])
    return P, N, C, I
def glb(path, parts):
    bufs, acc, views, meshes, nodes, off = [], [], [], [], [], 0
    def add(a, ct, ty, target, norm=False):
        nonlocal off; b = a.tobytes(); b += bytes(-len(b) % 4); views.append(dict(buffer=0, byteOffset=off, byteLength=len(b), target=target)); off += len(b); bufs.append(b); d = dict(bufferView=len(views) - 1, componentType=ct, count=len(a), type=ty)
        if norm: d['normalized'] = True
        if ty == 'VEC3' and len(acc) % 4 == 0: d.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(d); return len(acc) - 1
    for name, (P, N, C, I) in parts.items():
        if not I: continue
        p, n, c, i = add(np.array(P, 'f4'), 5126, 'VEC3', 34962), add(np.array(N, 'f4'), 5126, 'VEC3', 34962), add(np.array(C, 'u1'), 5121, 'VEC4', 34962, True), add(np.array(I, 'u4'), 5125, 'SCALAR', 34963); meshes.append(dict(name=name, primitives=[dict(attributes=dict(POSITION=p, NORMAL=n, COLOR_0=c), indices=i)])); nodes.append(dict(name=name, mesh=len(meshes) - 1))
    j = json.dumps(dict(asset=dict(version='2.0'), scene=0, scenes=[dict(nodes=list(range(len(nodes))))], nodes=nodes, meshes=meshes, accessors=acc, bufferViews=views, buffers=[dict(byteLength=off)])).encode(); j += b' ' * (-len(j) % 4); b = b''.join(bufs); open(path, 'wb').write(struct.pack('<III', 0x46546C67, 2, 12 + 8 + len(j) + 8 + len(b)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(b), 0x004E4942) + b)
def write(name, s, out):
    obs = [o for o in bpy.data.objects if o.type == 'MESH']; parts = {}
    for lod, tris, skip in ((0, 26000, ()), (1, 7000, ('gap2',)), (2, 1500, ('seat', 'inside', 'gap', 'under', 'bulb', 'bed'))):
        j = gather(obs, tris, skip); ao = shade(j, None, 24 if lod == 0 else 14); parts[f'l{lod}'] = arrays(j, ao, False); parts[f'l{lod}g'] = arrays(j, ao, True); bpy.data.objects.remove(j)
    def extra(k, f, lods=((0, 2600), (1, 500))):
        old = set(bpy.data.objects); f(); W = [o for o in bpy.data.objects if o not in old]
        for l, tr in lods: j = gather(W, tr); parts[f'{k}{l}'] = arrays(j, shade(j, None, 14), False); bpy.data.objects.remove(j)
        for o in W: bpy.data.objects.remove(o)
    if 'wheel' in s: extra('w', lambda: wheel(*s['wheel']))
    if name == 'heli': extra('r', lambda: rotor(4.6, .3, 4), ((0, 400),)); extra('t', lambda: rotor(.85, .13, 2), ((0, 300),))
    glb(f'{out}/{name}.glb', parts); lo = np.array(parts['l0'][0]).min(0).tolist(); hi = np.array(parts['l0'][0]).max(0).tolist(); json.dump(dict(axles=[-a for a in s['axles']], R=s['R'], track=s.get('track', .815), lo=[round(x, 3) for x in lo], hi=[round(x, 3) for x in hi], seat=[.37 * s.get('drive', 1) * (1 if 'bucket' not in s else 1), s.get('floor', .36) + .3, -(s['seats'][0] if 'seats' in s else 0)], lamps=[[round((min(x for x, _ in p) + max(x for x, _ in p)) / 2, 2), round((min(z for _, z in p) + max(z for _, z in p)) / 2, 2)] for p in (s.get('headlamps') or [])]), open(f'{out}/{name}.json', 'w')); print(name, {k: len(v[3]) // 3 for k, v in parts.items()}, flush=True)
def picture(path, hdr, views=('rear', 'front'), size=(640, 360)):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = int(os.environ.get("N", 8)); sc.cycles.use_denoising = False; sc.render.resolution_x, sc.render.resolution_y = size; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; e = w.node_tree.nodes.new('ShaderNodeTexEnvironment'); e.image = bpy.data.images.load(hdr); w.node_tree.links.new(e.outputs[0], w.node_tree.nodes['Background'].inputs[0]); w.node_tree.nodes['Background'].inputs[1].default_value = 1
    g = new('ground', [(-30, -30, 0), (30, -30, 0), (30, 30, 0), (-30, 30, 0)], [(0, 1, 2, 3)], 'metal'); g.data.materials.clear(); m = bpy.data.materials.new('g'); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.35, .33, .3, 1); g.data.materials.append(m); sun = bpy.data.lights.new('s', 'SUN'); sun.energy = 4; sun.angle = .01; so = bpy.data.objects.new('s', sun); so.rotation_euler = (.9, .3, .8); bpy.context.collection.objects.link(so); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); bpy.context.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 32
    P = {'rear': ((1.2, 6.3, 2.5), (0, 0, .7)), 'front': ((-3.2, -5.2, 1.7), (0, 0, .65)), 'side': ((-6.4, .6, 1.2), (0, 0, .75)), 'near': ((-2.1, -1.9, 1.25), (0, 0, .6)), 'back': ((2.2, 1.9, 1.6), (0, 0, .55)), 'top': ((3.2, 5.6, 4.6), (0, 0, .4)), 'bow': ((-4.5, -5.8, 3), (0, 0, .4))}
    for v in views: p, t = P[v]; cam.location = p; cam.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{path}_{v}.png'; bpy.ops.render.render(write_still=True)
if __name__ == '__main__':
    a = sys.argv[1:]; pic = a[a.index('--pic') + 1] if '--pic' in a else None; out = a[0]; names = [x for x in a[1:] if x in FLEET] or list(FLEET)
    for n in names:
        s = car(n)
        if not pic: write(n, s, out); continue
        if pic: ('wheel' in s and wheels(s)); picture(f'{pic}/{n}', os.environ['HDR'], os.environ.get('VIEWS', 'rear,front').split(','))
        print(n, sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons))
