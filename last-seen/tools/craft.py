"""A motorbike, boats, army vehicles and a helicopter to fly, made with the same parts as the cars.
Run: python3 craft.py OUT [name…] [--pic DIR]   (HDR=… for pictures)"""
import sys, os, json, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cars
from cars import *
from carlib import *
TAU = math.pi * 2
def ring(cx, cy, cz, rx, rz, n=16, p=1.0): return [(cx + rx * math.copysign(abs(math.cos(a)) ** p, math.cos(a)), cy, cz + rz * math.copysign(abs(math.sin(a)) ** p, math.sin(a))) for a in (TAU * i / n for i in range(n))]
def tube(name, pts, r, m, k=8):
    """a pipe through points; r is one radius or one for each point"""
    P = [Vector(p) for p in pts]; rs = r if isinstance(r, (list, tuple)) else [r] * len(P); R = []; up = Vector((0.13, .2, 1)).normalized()
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(0, i - 1)]).normalized(); u = t.cross(up)
        if u.length < .1: u = t.cross(Vector((1, 0, 0)))
        u.normalize(); v = u.cross(t).normalized(); R.append([tuple(p + u * math.cos(TAU * j / k) * rs[i] + v * math.sin(TAU * j / k) * rs[i]) for j in range(k)])
    return loft(name, R, m)
def body_of(name, keys, m, n=20, p=.8):
    """a smooth body through rings: y: (half width, low, high)"""
    ys = [a + (b - a) * j / 4 for a, b in zip(sorted(keys), sorted(keys)[1:]) for j in range(4)] + [max(keys)]; w, lo, hi = (smooth(ys, {y: k[i] for y, k in keys.items()}) for i in range(3)); return loft(name, [ring(0, y, (l + h) / 2, a, (h - l) / 2, n, p) for y, a, l, h in zip(ys, w, lo, hi)], m)
# ---- the motorbike
def bikewheel(R, w):
    n = 40; prof = [(-w * .32, R * .72), (-w * .46, R * .8), (-w * .5, R * .88), (-w * .36, R * .965), (-w * .16, R * .995), (0, R), (w * .16, R * .995), (w * .36, R * .965), (w * .5, R * .88), (w * .46, R * .8), (w * .32, R * .72)]
    turn = lambda p, m, nm: loft(nm, [[(x, r * math.cos(TAU * i / n), r * math.sin(TAU * i / n)) for x, r in p] for i in range(n)] + [[(x, r, 0) for x, r in p]], m, cap=False, closed=False)
    turn(prof, 'rubber', 'tyre'); turn([(-w * .34, R * .74), (-w * .3, R * .68), (0, R * .655), (w * .3, R * .68), (w * .34, R * .74)], 'rim', 'rimring'); turn([(-w * .34, R * .74), (0, R * .71), (w * .34, R * .74)], 'black', 'rimout'); cyl('hub', R * .16, -w * .42, w * .42, 0, 0, 'rim', 18)
    for i in range(6): a = TAU * i / 6; M = Matrix.Rotation(a, 4, 'X'); o = box('sp', -.012, .012, -.022, .022, R * .13, R * .68, 'rim', .006, 1); o.matrix_world = M @ Matrix.Rotation(.12, 4, 'X')
    for sd in (1, -1): cyl('disc', R * .48, sd * w * .48, sd * (w * .48 + .006), 0, 0, 'disc', 30); cyl('discin', R * .24, sd * (w * .48 - .001), sd * (w * .48 + .012), 0, 0, 'black', 18)
def moto(police=False):
    Rr = .315; fy, ry = -.735, .705
    # frame and engine
    box('engine', -.17, .17, -.30, .20, .24, .52, 'metal', .05, 3); box('head', -.15, .15, -.36, -.06, .48, .68, 'metal', .04, 3); [box('fin', -.165, .165, -.365, -.07, .50 + i * .035, .512 + i * .035, 'black', .003, 1) for i in range(5)]
    for sd in (1, -1):
        cyl('case', .105, sd * .16, sd * .205, .06, .38, 'black', 24); cyl('case2', .07, sd * .16, sd * .2, -.17, .36, 'metal', 24); tube('frame', [(sd * .05, -.47, .84), (sd * .16, -.22, .74), (sd * .17, .1, .62), (sd * .14, .2, .40)], [.03, .036, .036, .034], 'paint2', 10)
        tube('arm', [(sd * .13, .2, .37), (sd * .125, .45, .34), (sd * .115, ry, Rr)], [.034, .03, .026], 'metal', 10); tube('fork', [(sd * .1, fy + .005, Rr), (sd * .1, -.60, .66), (sd * .1, -.50, .93)], [.026, .026, .021], 'chrome', 12); tube('forklow', [(sd * .1, fy, Rr - .02), (sd * .1, -.648, .55)], .032, 'black', 12)
        tube('bar', [(sd * .02, -.485, .965), (sd * .16, -.48, .99), (sd * .3, -.42, 1.0), (sd * .37, -.375, .985)], .012, 'black', 8); tube('grip', [(sd * .27, -.435, 1.0), (sd * .385, -.366, .983)], .018, 'rubber', 10); tube('lever', [(sd * .25, -.47, .985), (sd * .37, -.44, .97)], .006, 'metal', 6); tube('mirrorarm', [(sd * .22, -.46, 1.0), (sd * .29, -.52, 1.14)], .007, 'black', 6); box('mirror', sd * .29 - .055, sd * .29 + .055, -.535, -.515, 1.12, 1.18, 'black', .012); box('peg', min(sd * .17, sd * .27), max(sd * .17, sd * .27), .17, .20, .345, .37, 'rubber', .006)
        # side panels: a swept piece from the lamp down past the engine
        side = [(-.62, .84), (-.50, .92), (-.12, .74), (.06, .52), (-.06, .47), (-.30, .52), (-.48, .62)]; o = prism('fair', rounded(side, .05), sd * .165, sd * .2, 'x', 'paint'); bevel(o, .012, 2); tube('pan', [(sd * .10, -.33, .56), (sd * .12, -.42, .40), (sd * .10, -.30, .20), (sd * .08, .1, .17)], .021, 'chrome', 10)
    tube('exh', [(-.08, .1, .17), (-.17, .32, .25), (-.2, .46, .36)], .026, 'chrome', 12); tube('can', [(-.2, .44, .345), (-.215, .52, .40), (-.23, .84, .56)], [.036, .052, .05], 'black', 16); cyl_o = tube('tip', [(-.229, .83, .555), (-.2325, .87, .575)], [.04, .036], 'chrome', 14)
    body_of('tank', {-.44: (.06, .78, .90), -.34: (.155, .74, .99), -.14: (.185, .70, 1.03), .06: (.15, .69, .97), .18: (.085, .70, .86)}, 'paint', 22, .85); cyl_c = loft('cap', [[(math.cos(a) * .04, -.2 + math.sin(a) * .04, z) for a in (TAU * i / 16 for i in range(16))] for z in (1.0, 1.04)], 'chrome')
    body_of('seat', {.10: (.09, .74, .84), .26: (.145, .73, .835), .48: (.15, .74, .845), .60: (.10, .77, .875), .84: (.095, .83, .93), .92: (.05, .86, .92)}, 'seat', 18, .7); body_of('tail', {.12: (.10, .60, .76), .40: (.135, .64, .78), .70: (.115, .72, .87), .96: (.055, .83, .90)}, 'paint', 18, .75)
    box('taillamp', -.075, .075, .93, .985, .84, .885, 'tail', .012); box('plateb', -.09, .09, .985, 1.0, .60, .74, 'plate', .006); tube('platearm', [(0, .8, .74), (0, .98, .68)], .014, 'black', 6); [box('ind', sd * .13 - .02, sd * .13 + .02, .9, .94, .79, .815, 'amber', .006) for sd in (1, -1)]
    # the nose, its lamp and a small screen
    nose = body_of('nose', {-.80: (.055, .74, .84), -.74: (.115, .70, .92), -.62: (.165, .70, 1.0), -.50: (.15, .74, 1.0), -.42: (.09, .80, .94)}, 'paint', 20, .8); k = Skin(nose); patch(k, rounded([(-.085, .745), (.085, .745), (.105, .85), (0, .872), (-.105, .85)], .02), 'head', 'y', -1, .004, .02); patch(k, rounded([(-.088, .742), (.088, .742), (.108, .853), (0, .876), (-.108, .853)], .02), 'lens', 'y', -1, .012, .02)
    ws = [(-.13, -.665, .95), (-.09, -.70, .97), (0, -.715, .98), (.09, -.70, .97), (.13, -.665, .95)]; wt = [(-.10, -.50, 1.14), (-.07, -.53, 1.18), (0, -.54, 1.195), (.07, -.53, 1.18), (.10, -.50, 1.14)]; new('screen', ws + wt, [(i, i + 1, i + 6, i + 5) for i in range(4)], 'glass'); box('dash', -.07, .07, -.55, -.50, 1.0, 1.05, 'black', .012)
    for (a0, a1, y, r, w, m) in ((.35, 2.45, fy, .345, .075, 'paint'), (.55, 1.9, ry, .35, .09, 'black')):
        N = 14; V = []; F = []
        for i in range(N + 1):
            a = a0 + (a1 - a0) * i / N; c, s = math.cos(a), math.sin(a)
            for x, q in ((-w, -.02), (-w * .7, .008), (0, .014), (w * .7, .008), (w, -.02)): V.append((x, y + c * (r + q), Rr + s * (r + q)))
        for i in range(N):
            for j in range(4): F.append((i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5))
        o = new('guard', V, F, m); mm = o.modifiers.new('s', 'SOLIDIFY'); mm.thickness = .008; apply(o); fix(o)
    if police:
        for sd in (1, -1): box('case', min(sd * .16, sd * .36), max(sd * .16, sd * .36), .42, .86, .52, .82, 'white', .04, 3); box('cl', min(sd * .355, sd * .365), max(sd * .355, sd * .365), .5, .78, .62, .72, 'blue', .003); tube('lp', [(sd * .15, .8, .8), (sd * .15, .84, 1.02)], .01, 'black', 6)
        box('r', -.18, -.11, .81, .87, 1.02, 1.08, 'red', .015); box('b', .11, .18, .81, .87, 1.02, 1.08, 'blue', .015)
    return dict(y=(-1.05, 1.02), axles=(fy, ry), R=Rr, track=.3, lines=dict(wm={0: 1}), cab=dict(z=(1, 1)), headlamps=[[(-.01, .75), (.01, .86)]], floor=.4, seats=[.22], bikewheel=(Rr, .15), seat=[0, .80, -.20])
# ---- boats
def hull(L0, L1, W, zk, zs, zd, m='paint', stripe='paint2'):
    """a sharp bow at L0, a flat stern at L1; zk keel, zs chine, zd deck edge"""
    ys = [L0 + (L1 - L0) * t for t in (0, .04, .1, .18, .28, .4, .55, .7, .85, 1)]; f = [0.03, .22, .44, .66, .85, .97, 1, 1, .985, .96]; rings = []; edge = []
    for y, k in zip(ys, f):
        t = (y - L0) / (L1 - L0); w = W * k; keel = zk + (zd - zk) * .72 * max(0, 1 - t / .16) ** 1.6; ch = zs + (zd - zs) * .55 * max(0, 1 - t / .3) ** 1.5; top = zd + .22 * max(0, 1 - t / .55) ** 1.4; cw = w * (.62 + .22 * min(1, t / .5)); pts = [(0, keel), (cw * .5, keel + (ch - keel) * .5), (cw, ch), (cw + .03, ch + .02), (w * .97, (ch + top) / 2), (w, top - .06), (w + .025, top - .03), (w + .02, top), (w - .07, top)]; rings.append([(x, y, z) for x, z in reversed(pts)] + [(-x, y, z) for x, z in pts[1:]]); edge.append((w, y, top))
    b = loft('hull', rings, m, cap=False, closed=False); n = len(rings[0]); end = rings[-1]; s = new('stern', end, [tuple(range(n))], m, False)
    if s.data.polygons[0].normal.y < 0: s.data.flip_normals()
    if sum(p.normal.x * p.center.x for p in b.data.polygons) < 0: b.data.flip_normals()
    return edge, rings
def dinghy_seat(x, y, z, w=.5, m='seat'): box('seat', x - w / 2, x + w / 2, y - .25, y + .22, z, z + .16, m, .05, 3); box('back', x - w / 2, x + w / 2, y + .16, y + .3, z + .1, z + .62, m, .05, 3)
def outboard(x, y, z, m='black'):
    body_of('cowl', {y + .02: (.15, z + .12, z + .5), y + .16: (.19, z + .08, z + .62), y + .42: (.17, z + .1, z + .6), y + .54: (.1, z + .16, z + .5)}, m, 18, .7).matrix_world = Matrix.Translation((x, 0, 0)); box('leg', x - .05, x + .05, y + .14, y + .34, z - .62, z + .14, m, .03); box('cav', x - .12, x + .12, y + .1, y + .46, z - .44, z - .42, m, .008); tube('gear', [(x, y + .06, z - .62), (x, y + .2, z - .62), (x, y + .42, z - .62)], [.03, .055, .035], m, 12); [setattr(o, 'matrix_world', Matrix.Translation((x, y + .45, z - .62)) @ Matrix.Rotation(TAU * i / 3, 4, 'Y') @ Matrix.Rotation(.5, 4, 'Z')) for i in range(3) for o in [box('blade', -.03, .03, -.006, .006, .02, .15, 'metal', .003, 1)]]; box('mount', x - .1, x + .1, y - .06, y + .1, z - .1, z + .2, 'metal', .02)
def boat(police=False):
    L0, L1, W = -3.5, 2.9, 1.18; edge, R = hull(L0, L1, W, -.42, -.06, .62); z = .12
    # floor, inner walls, foredeck
    inner = [(w - .09, y, t) for w, y, t in edge]; V = []; F = []
    for w, y, t in inner[3:]: V += [(-w * .86, y, z), (w * .86, y, z), (w, y, t), (-w, y, t)]
    n = len(V) // 4
    for i in range(n - 1): a, b = i * 4, i * 4 + 4; F += [(a, a + 1, b + 1, b), (a + 1, a + 2, b + 2, b + 1), (a + 3, a, b, b + 3)]
    fl = new('floor', V, F, 'white', False); fl.data.materials.append(mat('inside')); [setattr(p, 'material_index', 1) for p in fl.data.polygons if abs(p.normal.z) > .9]; tr = new('transom', V[-4:], [(0, 1, 2, 3)], 'white', False); (tr.data.polygons[0].normal.y > 0 and tr.data.flip_normals()); [setattr(p, 'vertices', p.vertices) for p in ()]; bm = bmesh.new(); bm.from_mesh(fl.data); [f.normal_flip() for f in bm.faces if (f.normal.z < -.5 or (abs(f.normal.z) < .5 and f.normal.x * f.calc_center_median().x > 0))]; bm.to_mesh(fl.data); bm.free()
    fore = [(w, y, t) for w, y, t in inner if y < -.95]; dk = []; 
    for w, y, t in fore: dk.append([(-w, y, t), (-w * .5, y, t + .07 * min(1, w)), (0, y, t + .1 * min(1, w)), (w * .5, y, t + .07 * min(1, w)), (w, y, t)])
    loft('fore', dk, 'white', cap=False, closed=False); w, y, t = fore[-1]; new('bulk', [(-w, y, z), (w, y, z), (w, y, t), (w * .5, y, t + .07), (0, y, t + .1), (-w * .5, y, t + .07), (-w, y, t)], [(0, 1, 2, 3, 4, 5, 6)], 'white', False)
    # screen, console, wheel, seats
    Y = fore[-1][1]; tz = fore[-1][2]; a = [(-.98, Y - .02, tz), (-.86, Y - .34, tz + .03), (0, Y - .5, tz + .08), (.86, Y - .34, tz + .03), (.98, Y - .02, tz)]; b = [(-.9, Y + .2, tz + .44), (-.78, Y - .1, tz + .5), (0, Y - .22, tz + .54), (.78, Y - .1, tz + .5), (.9, Y + .2, tz + .44)]; new('glass', a + b, [(i, i + 1, i + 6, i + 5) for i in range(4)], 'glass'); tube('rail', b, .016, 'chrome', 8); [tube('post', [p, q], .013, 'chrome', 6) for p, q in zip(a, b)]
    box('console', .1, .86, Y + .02, Y + .34, z, tz + .02, 'black', .05, 3); box('con2', -.86, -.1, Y + .02, Y + .24, z, tz, 'white', .05, 3); loft('wheel', [[(.48 + math.cos(p) * (.17 + math.cos(q) * .016), Y + .40 + math.sin(q) * .016 + math.sin(p) * .06, tz + .02 + math.sin(p) * .16) for q in (TAU * j / 8 for j in range(8))] for p in (TAU * i / 24 for i in range(25))], 'black', cap=False); tube('col', [(.48, Y + .3, tz - .02), (.48, Y + .41, tz + .02)], .02, 'metal', 8)
    [dinghy_seat(x, Y + .95, z + .22) for x in (.48, -.48)]; [box('ped', x - .06, x + .06, Y + .88, Y + 1.0, z, z + .24, 'metal', .01) for x in (.48, -.48)]
    if not police: box('bench', -.86, .86, 1.95, 2.42, z, z + .38, 'seat', .06, 3); box('benchb', -.86, .86, 2.38, 2.54, z + .2, z + .72, 'seat', .06, 3)
    for sd in (1, -1):
        tube('bow', [(sd * .1, L0 + .12, .98), (sd * .5, L0 + .55, 1.12), (sd * .82, L0 + 1.2, 1.08), (sd * .98, L0 + 1.95, .84)], .014, 'chrome', 8); [tube('st', [(sd * x, y, zz), (sd * x2, y, zt)], .011, 'chrome', 6) for x, x2, y, zz, zt in ((.5, .5, L0 + .55, .82, 1.12), (.8, .82, L0 + 1.2, .74, 1.08))]; box('cleat', sd * 1.06 - .03, sd * 1.06 + .03, 1.3, 1.46, .62, .67, 'chrome', .012); box('nav', sd * .3 - .05, sd * .3 + .05, L0 + .36, L0 + .46, .86, .92, 'red' if sd > 0 else 'amber', .012)
    if police:
        outboard(.36, L1, .42); outboard(-.36, L1, .42)
        for sd in (1, -1): tube('arch', [(sd * .98, 1.5, .62), (sd * .95, 1.5, 1.7), (sd * .8, 1.5, 2.02), (0, 1.5, 2.08)], .035, 'metal', 10); tube('arch2', [(sd * .98, 1.95, .62), (sd * .95, 1.8, 1.7), (sd * .8, 1.7, 2.02), (0, 1.7, 2.08)], .03, 'metal', 10)
        lightbar(2.1, 1.6, .55); box('radar', -.22, .22, 1.52, 1.68, 2.24, 2.34, 'white', .03); tube('mastp', [(0, 1.6, 2.1), (0, 1.6, 2.3)], .03, 'metal', 8); hsk = Skin(next(o for o in bpy.data.objects if o.name == 'hull')); [letters('POLICE', .3, hsk, .75, .36, sd, 'white', .004, 1.05, 'x') for sd in (1, -1)]
    else:
        outboard(0, L1, .42); hsk = Skin(next(o for o in bpy.data.objects if o.name == 'hull')); strip(hsk, [(-2.4, .5), (-1.4, .42), (2.8, .4)], .07, 'paint2', 'x', (1, -1), .004)
    return dict(y=(-3.5, 2.9), axles=(), R=0, lines=dict(wm={0: 1}), cab=dict(z=(1, 1)), floor=.12, seats=[Y + .85], seat=[.48, .72, -(Y + .92)])
# ---- a helicopter with no lettering, and the army's
def chopper():
    s = cars.heli(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith('letters') or (o.type == 'MESH' and o.data.materials and o.data.materials[0].name == 'white')]
    sk = Skin(next(o for o in bpy.data.objects if o.name == 'body')); strip(sk, [(-2.1, .98), (-1.2, .82), (.6, .84), (1.6, 1.28), (2.4, 1.52), (5.4, 1.74)], .1, 'paint2', 'x', (1, -1), .004); return s
def gunship():
    s = cars.heli(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith('letters') or (o.type == 'MESH' and o.data.materials and o.data.materials[0].name == 'white')]
    for sd in (1, -1):
        box('wing', min(sd * .7, sd * 1.65), max(sd * .7, sd * 1.65), -.35, .3, .92, 1.0, 'paint', .02)
        def pod(x, r, y0, y1, holes):
            c = cyl_y('pod', r, y0, y1, x, .74, 'black'); [cyl_y('hole', .028, y0 - .006, y0 + .02, x + math.cos(a) * rr, .74 + math.sin(a) * rr, 'gap') for rr, n in ((0, 1), (r * .6, 6)) for a in (TAU * i / n for i in range(n))]
        pod(sd * 1.1, .15, -.95, .55, 7); [tube('msl', [(x, -1.0, z), (x, -.86, z), (x, .45, z), (x, .5, z)], [.01, .05, .05, .03], 'metal', 10) for x, z in ((sd * 1.42, .84), (sd * 1.58, .84), (sd * 1.42, .68), (sd * 1.58, .68))]; box('rack', min(sd * 1.38, sd * 1.62), max(sd * 1.38, sd * 1.62), -.5, .3, .72, .8, 'black', .01)
    box('chin', -.14, .14, -1.75, -1.4, .3, .5, 'black', .05); [tube('gun', [(x, -1.6, .34), (x, -2.35, .32)], .02, 'metal', 8) for x in (-.035, .035)]; return s
def apc():
    s = cars.armoured(); [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.startswith(('bar', 'lb'))]
    for sd in (1, -1):
        for y0, y1 in ((-.3, .75), (1.35, 2.6)): box('bin', min(sd * 1.02, sd * 1.3), max(sd * 1.02, sd * 1.3), y0, y1, 1.62, 1.98, 'paint', .03); box('lid', min(sd * 1.02, sd * 1.31), max(sd * 1.02, sd * 1.31), y0 - .01, y1 + .01, 1.9, 1.93, 'black', .004)
        tube('aer', [(sd * .8, 2.7, 2.4), (sd * .84, 2.75, 3.7)], [.012, .004], 'black', 6); [box('can', min(sd * .5, sd * .7), max(sd * .5, sd * .7), 3.02, 3.2, .8 + i * .0, 1.25, 'paint', .03) for i in range(1)]
    s['turret'] = True; s['headlamps'] = [rrect(.74, .94, .98, 1.16, .03)]; return s
def turret():
    poly = [(-.62, -.55), (-.36, -.86), (.36, -.86), (.62, -.55), (.62, .6), (.4, .84), (-.4, .84), (-.62, .6)]; o = loft('tur', [[(x * k, y * k, z) for x, y in poly] for k, z in ((1, 0), (1.04, .16), (.84, .52), (.8, .54))], 'paint'); bevel(o, .02, 2); box('mant', -.2, .2, -1.05, -.7, .12, .42, 'paint', .04); tube('barrel', [(0, -.95, .27), (0, -1.2, .27), (0, -2.5, .27)], [.075, .055, .045], 'metal', 14); tube('brake', [(0, -2.45, .27), (0, -2.72, .27)], .07, 'black', 14); tube('coax', [(.13, -1.0, .27), (.13, -1.5, .27)], .018, 'black', 8); box('sight', -.52, -.3, -.5, -.2, .5, .72, 'black', .02); box('sightl', -.49, -.33, -.505, -.495, .55, .69, 'lens', 0); loft('hatch', [[(.25 + math.cos(a) * .26, .2 + math.sin(a) * .26, z) for a in (TAU * i / 20 for i in range(20))] for z in (.5, .6)], 'paint')
    for sd in (1, -1): [tube('smoke', [(sd * .6, -.3 + i * .12, .3), (sd * .78, -.42 + i * .12, .42)], .035, 'black', 8) for i in range(3)]
CRAFT = dict(moto=moto, policemoto=lambda: moto(True), boat=boat, policeboat=lambda: boat(True), chopper=chopper, gunship=gunship, apc=apc); cars.FLEET.update(CRAFT)
def write(name, s, out):
    obs = [o for o in bpy.data.objects if o.type == 'MESH']; parts = {}
    for lod, tris, skip in ((0, 26000 if name == 'apc' else 16000, ()), (1, 5500, ('gap2',)), (2, 1300, ('seat', 'inside', 'gap', 'under', 'bulb', 'bed'))):
        j = gather(obs, tris, skip); ao = shade(j, None, 24 if lod == 0 else 14); parts[f'l{lod}'] = arrays(j, ao, False); parts[f'l{lod}g'] = arrays(j, ao, True); bpy.data.objects.remove(j)
    def extra(k, f, lods):
        old = set(bpy.data.objects); f(); W = [o for o in bpy.data.objects if o not in old]
        for l, tr in lods: j = gather(W, tr); parts[f'{k}{l}'] = arrays(j, shade(j, None, 14), False); bpy.data.objects.remove(j)
        for o in W: bpy.data.objects.remove(o)
    if 'bikewheel' in s: extra('w', lambda: bikewheel(*s['bikewheel']), ((0, 2400), (1, 500)))
    if 'wheel' in s: extra('w', lambda: wheel(*s['wheel']), ((0, 2600), (1, 500)))
    if name in ('chopper', 'gunship'): extra('r', lambda: rotor(4.6, .3, 4), ((0, 400),)); extra('t', lambda: rotor(.85, .13, 2), ((0, 300),))
    if s.get('turret'): extra('g', turret, ((0, 2600),))
    glb(f'{out}/{name}.glb', parts); P = np.array(parts['l0'][0]); lo, hi = P.min(0).tolist(), P.max(0).tolist()
    json.dump(dict(axles=[-a for a in s['axles']], R=s['R'], track=s.get('track', .815), lo=[round(x, 3) for x in lo], hi=[round(x, 3) for x in hi], seat=s.get('seat') or [.37 * s.get('drive', 1), s.get('floor', .36) + .3, -(s['seats'][0] if 'seats' in s else 0)], lamps=[[round((min(x for x, _ in p) + max(x for x, _ in p)) / 2, 2), round((min(z for _, z in p) + max(z for _, z in p)) / 2, 2)] for p in (s.get('headlamps') or [])]), open(f'{out}/{name}.json', 'w')); print(name, {k: len(v[3]) // 3 for k, v in parts.items()}, flush=True)
if __name__ == '__main__':
    a = sys.argv[1:]; pic = a[a.index('--pic') + 1] if '--pic' in a else None; out = a[0]; names = [x for x in a[1:] if x in CRAFT] or list(CRAFT)
    for n in names:
        s = car(n)
        if not pic: write(n, s, out); continue
        if 'bikewheel' in s:
            for y in s['axles']:
                old = set(bpy.data.objects); bikewheel(*s['bikewheel'])
                for o in set(bpy.data.objects) - old: o.matrix_world = Matrix.Translation((0, y, s['R'])) @ o.matrix_world
        if 'wheel' in s: wheels(s)
        if s.get('turret'):
            old = set(bpy.data.objects); turret()
            for o in set(bpy.data.objects) - old: o.matrix_world = Matrix.Translation((0, .6, 2.42)) @ o.matrix_world
        cars.PICS = None; picture(f'{pic}/{n}', os.environ['HDR'], os.environ.get('VIEWS', 'rear,front').split(','))
