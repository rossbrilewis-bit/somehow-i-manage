"""Vehicles drawn from scratch: three karts with their drivers, three single-seaters and a van. Used by cars.py.
Everything here is in the game's frame: x left, y up, z forward, the origin on the ground midway between the axles."""
import bpy, bmesh, math, numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.spatial import Delaunay
from mathutils import Vector
from mathutils.bvhtree import BVHTree
MATS = {}  # name: (class, colour, (roughness, metal, kind of light))
def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name); return m
def look(name, cls, col=(1, 1, 1), r=.5, metal=0, kind=0): MATS[name] = (cls, col, (r, metal, kind)); return name
PAINT, GLASS = look('paint', 'paint', r=.3), look('glass', 'glass', r=.1)
CARBON, RUBBER, STEEL, CHROME = look('carbon', 'trim', (.012, .012, .014), .32), look('rubber', 'trim', (.014, .014, .014), .8), look('steel', 'trim', (.3, .3, .31), .35, 1), look('chrome', 'trim', (.7, .7, .72), .12, 1)
DARK, ALLOY, WHITE, SUIT, SUIT2, VISOR = look('dark', 'trim', (.02, .02, .022), .7), look('alloy', 'trim', (.45, .45, .47), .4, .8), look('white', 'trim', (.75, .75, .74), .35, 0, 6), look('suit', 'trim', (.5, .5, .5), .85, 0, 7), look('suit2', 'trim', (.03, .035, .05), .85, 0, 7), look('visor', 'trim', (.01, .01, .014), .06, .3, 6)
HEAD, TAIL, AMBER, GOLD, SCREEN = look('head', 'trim', (.95, .95, .92), .12, 0, 1), look('tail', 'trim', (.5, .01, .01), .2, 0, 2), look('amber', 'trim', (.6, .2, .02), .2, 0, 3), look('gold', 'trim', (.55, .33, .08), .3, 1), look('screen', 'trim', (.006, .02, .028), .3, 0, 4)
GRIP, GLOVE, ARM, LIDK, STEEL7 = look('grip', 'trim', (.014, .014, .014), .7, 0, 7), look('glove', 'trim', (.02, .02, .022), .8, 0, 7), look('arm', 'trim', (.03, .035, .05), .85, 0, 7), look('lidk', 'trim', (.02, .02, .022), .6, 0, 6), look('steel7', 'trim', (.4, .4, .42), .4, .8, 7)
YELLOW, RED, BLUE = look('yellow', 'trim', (.75, .42, .02), .4, 0, 6), look('red', 'trim', (.45, .02, .015), .4), look('blue', 'trim', (.02, .08, .3), .4)
B = lambda p: (p[0], -p[2], p[1])  # to Blender: z up, nose at -y
made = []
def obj(P, F, m, smooth=40, bevel=0, outward=True):
    """a closed shape from points and faces, turned the right way out"""
    me = bpy.data.meshes.new('f'); me.from_pydata([B(p) for p in P], [], [list(map(int, f)) for f in F]); me.validate(); o = bpy.data.objects.new('f', me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat(m))
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if outward and bm.calc_volume(signed=True) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(me); bm.free()
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 2; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
    o['smooth'] = smooth; made.append(o); return o
def apply(o):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me; return o
def gone(o): made.remove(o); bpy.data.objects.remove(o)
def cut(o, *tools, how='DIFFERENCE'):
    """take shapes out of a shape; the walls of the hole keep the tool's own material"""
    for t in tools:
        apply(o); apply(t); b = o.modifiers.new('c', 'BOOLEAN'); b.object = t; b.operation = how; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'; apply(o); gone(t)
    return o
def skin(o):
    """only the outer face of a pane: what the cutting shape left behind goes, or the glass is a solid block"""
    apply(o); g = [i for i, m in enumerate(o.data.materials) if m and m.name.startswith('glass')]; bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index not in g], context='FACES'); bm.to_mesh(o.data); bm.free(); return o
def copy(o): q = o.copy(); q.data = o.data.copy(); bpy.context.scene.collection.objects.link(q); made.append(q); return q
def paintover(o, m): o.data.materials.clear(); o.data.materials.append(mat(m)); n = len(o.data.polygons); o.data.polygons.foreach_set('material_index', np.zeros(n, 'i4')); return o
def mirror(o):
    q = copy(apply(o)); q.data.transform(__import__('mathutils').Matrix.Diagonal((-1, 1, 1, 1))); q.data.flip_normals(); return q
def both(f): a = f(); return a, mirror(a)
def loft(secs, m, rings=60, around=36, smooth=50, off=(0, 0)):
    """a smooth body from sections (z, half width, bottom, top, height of the widest place, squareness above, squareness below, x of the middle)"""
    s = np.array([list(q) + [0] * (8 - len(q)) for q in secs], float); s = s[np.argsort(s[:, 0])]; z0, z1 = s[0, 0], s[-1, 0]; u = np.linspace(0, 1, rings); zz = np.unique(np.concatenate([z0 + (z1 - z0) * (u - np.sin(2 * np.pi * u) / (2 * np.pi) * .6), s[:, 0]])); f = PchipInterpolator(s[:, 0], s[:, 1:]); P, F = [], []
    for z in zz:
        w, y0, y1, ym, n, nb, cx = f(z)
        for k in range(around):
            a = 2 * math.pi * k / around; c, sn = math.cos(a), math.sin(a); e = n if sn > 0 else nb; x = math.copysign(abs(c) ** (2 / e), c) * w; y = ym + math.copysign(abs(sn) ** (2 / e), sn) * ((y1 - ym) if sn > 0 else (ym - y0)); P.append((x + cx + off[0], y + off[1], z))
    R = len(zz)
    for r in range(R - 1):
        for k in range(around): j = (k + 1) % around; F.append((r * around + k, r * around + j, (r + 1) * around + j, (r + 1) * around + k))
    F += [tuple(range(around)), tuple((R - 1) * around + k for k in range(around))]; return obj(P, F, m, smooth)
def tube(path, r, m, seg=8, closed=False, smooth=60, bend=0):
    """a pipe along points; `bend` rounds the corners"""
    p = [np.array(q, float) for q in path]
    if bend:
        q = [p[0]]
        for i in range(1, len(p) - 1):
            a, b, c = p[i - 1], p[i], p[i + 1]; la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b); d = min(bend, la * .45, lc * .45); s, e = b + (a - b) / la * d, b + (c - b) / lc * d
            for t in np.linspace(0, 1, 5): q.append((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e)
        p = q + [p[-1]]
    n = len(p); rr = r if hasattr(r, '__len__') else [r] * n; P, F = [], []; up = None
    for i in range(n):
        t = (p[(i + 1) % n] if closed or i < n - 1 else p[i]) - (p[i - 1] if closed or i else p[i]); t /= np.linalg.norm(t) + 1e-12
        if up is None: up = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0])
        up = up - t * (up @ t); up /= np.linalg.norm(up); v = np.cross(t, up)
        for k in range(seg): a = 2 * math.pi * k / seg; P.append(p[i] + (up * math.cos(a) + v * math.sin(a)) * rr[min(i, len(rr) - 1)])
    for i in range(n if closed else n - 1):
        for k in range(seg): j = (k + 1) % seg; a, b = i * seg, (i + 1) % n * seg; F.append((a + k, a + j, b + j, b + k))
    if not closed: F += [tuple(range(seg)), tuple((n - 1) * seg + k for k in range(seg))]
    return obj(P, F, m, smooth)
def box(c, s, m, bevel=.006, rx=0, ry=0, rz=0, taper=(1, 1)):
    """a box by its middle and full size; taper narrows its top"""
    P = []
    for i in range(8):
        x, y, z = [(1 if i >> k & 1 else -1) * s[k] / 2 for k in range(3)]
        if y > 0: x *= taper[0]; z *= taper[1]
        y, z = y * math.cos(rx) - z * math.sin(rx), y * math.sin(rx) + z * math.cos(rx); x, z = x * math.cos(ry) + z * math.sin(ry), -x * math.sin(ry) + z * math.cos(ry); x, y = x * math.cos(rz) - y * math.sin(rz), x * math.sin(rz) + y * math.cos(rz); P.append((x + c[0], y + c[1], z + c[2]))
    return obj(P, [(0, 1, 3, 2), (4, 5, 7, 6), (0, 1, 5, 4), (2, 3, 7, 6), (0, 2, 6, 4), (1, 3, 7, 5)], m, 35, bevel)
def drum(c, r, w, m, axis='x', seg=24, r2=None, bevel=.003):
    P, F = [], []; r2 = r if r2 is None else r2
    for s, q in ((-1, r), (1, r2)):
        for k in range(seg): a = 2 * math.pi * k / seg; u, v = math.cos(a) * q, math.sin(a) * q; P.append({'x': (s * w / 2, u, v), 'y': (u, s * w / 2, v), 'z': (u, v, s * w / 2)}[axis])
    F = [tuple(range(seg)), tuple(range(seg, 2 * seg))] + [(k, (k + 1) % seg, seg + (k + 1) % seg, seg + k) for k in range(seg)]; return obj([np.add(p, c) for p in P], F, m, 40, bevel)
def prism(poly, axis, a, b, m, bevel=0, smooth=30):
    """a flat outline pushed along an axis. poly holds the other two: x (y, z), y (x, z), z (x, y)"""
    n = len(poly); at = lambda p, t: {'x': (t, p[0], p[1]), 'y': (p[0], t, p[1]), 'z': (p[0], p[1], t)}[axis]; return obj([at(p, a) for p in poly] + [at(p, b) for p in poly], [tuple(range(n)), tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)], m, smooth, bevel)
def rounded(poly, r, n=5):
    p = [np.array(q, float) for q in poly]; out = []
    for i, b in enumerate(p):
        a, c = p[i - 1], p[(i + 1) % len(p)]; la, lc = np.linalg.norm(a - b), np.linalg.norm(c - b); d = min(r, la * .45, lc * .45); s, e = b + (a - b) / la * d, b + (c - b) / lc * d; out += [tuple((1 - t) ** 2 * s + 2 * t * (1 - t) * b + t * t * e) for t in np.linspace(0, 1, n)]
    return out
def foil(stations, m, thick=.12, camber=.09, n=12, smooth=50):
    """a wing: stations of (x, y, z of the leading edge, chord, tilt); air comes from +z and is thrown up"""
    P, F = [], []; prof = []
    for s in (1, -1):
        for k in range(n + 1 if s > 0 else n - 1):
            t = (1 - math.cos(math.pi * (k if s > 0 else n - 1 - k) / n)) / 2; h = 5 * thick * (.2969 * math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1036 * t ** 4) + .004; prof.append((t, -camber * 4 * t * (1 - t) + s * h))
    M = len(prof)
    for x, y, z, c, tilt in stations:
        for t, h in prof: a, b = -t * c, h * c; P.append((x, y + b * math.cos(tilt) - a * math.sin(tilt), z + a * math.cos(tilt) + b * math.sin(tilt)))
    S = len(stations)
    for i in range(S - 1): F += [(i * M + k, i * M + (k + 1) % M, (i + 1) * M + (k + 1) % M, (i + 1) * M + k) for k in range(M)]
    F += [tuple(range(M)), tuple((S - 1) * M + k for k in range(M))]; return obj(P, F, m, smooth)
def blob(balls, m, voxel=.014, keep=.45, melt=6):
    """soft bodies: capsules (from, to, thickness at each end) melted together"""
    P, F = [], []
    for a, b, r0, r1 in balls:
        a, b = np.array(a, float), np.array(b, float); t = b - a; L = np.linalg.norm(t); t = t / L if L > 1e-6 else np.array([0, 0, 1.]); u = np.cross(t, [0, 1, 0] if abs(t[1]) < .9 else [1, 0, 0]); u /= np.linalg.norm(u); v = np.cross(t, u); rows = [(a - t * r0 * math.cos(q), r0 * math.sin(q)) for q in np.linspace(.12, math.pi / 2, 5)] + [(b + t * r1 * math.sin(q), r1 * math.cos(q)) for q in np.linspace(0, math.pi / 2 - .12, 5)]; o = len(P); K = 14
        for c, r in rows: P += [c + (u * math.cos(2 * math.pi * k / K) + v * math.sin(2 * math.pi * k / K)) * r for k in range(K)]
        F += [(o + i * K + k, o + i * K + (k + 1) % K, o + (i + 1) * K + (k + 1) % K, o + (i + 1) * K + k) for i in range(len(rows) - 1) for k in range(K)] + [tuple(o + k for k in range(K)), tuple(o + (len(rows) - 1) * K + k for k in range(K))]
    me = bpy.data.meshes.new('b'); me.from_pydata([B(p) for p in P], [], F); o = bpy.data.objects.new('b', me); bpy.context.scene.collection.objects.link(o); me.materials.append(mat(m)); made.append(o); bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    r = o.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; s = o.modifiers.new('s', 'SMOOTH'); s.iterations = melt; s.factor = .6; d = o.modifiers.new('d', 'DECIMATE'); d.ratio = keep; o['smooth'] = 180; apply(o); return paintover(o, m)
def shade(o, f):
    """give faces another material by where they are: f(middle, normal) returns a name or nothing"""
    apply(o); me = o.data; names = [q.name for q in me.materials]
    for p in me.polygons:
        c, n = p.center, p.normal; k = f((c.x, c.z, -c.y), (n.x, n.z, -n.y))
        if k:
            if k not in names: names.append(k); me.materials.append(mat(k))
            p.material_index = names.index(k)
    return o
def band(o, axis, at):
    """cut a line right round a shape, so that shade() can have a clean edge there"""
    apply(o); bm = bmesh.new(); bm.from_mesh(o.data); n = {'x': (1, 0, 0), 'y': (0, 0, 1), 'z': (0, -1, 0)}[axis]
    for a in at: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=tuple(a * q for q in n), plane_no=n)
    bm.to_mesh(o.data); bm.free(); return o
# ---- people
def helmet(c, m=WHITE, tilt=0, peak=False):
    x, y, z = c; o = loft([(z - .142, .03, y - .03, y + .05, y + .01, 2, 2), (z - .135, .07, y - .07, y + .085, y + .01, 2, 2), (z - .11, .105, y - .1, y + .115, y + .012, 2, 2), (z - .05, .127, y - .125, y + .138, y + .01, 2, 2.1), (z + .01, .13, y - .13, y + .14, y + .01, 2, 2.2), (z + .07, .121, y - .135, y + .118, y, 2, 2.3), (z + .115, .095, y - .135, y + .07, y - .02, 2, 2.4), (z + .14, .06, y - .12, y + .02, y - .04, 2, 2.3), (z + .148, .025, y - .09, y - .02, y - .05, 2, 2)], m, 30, 32, 70, (x, 0)); band(o, 'y', [y - .025, y + .058]); band(o, 'z', [z + .012]); shade(o, lambda p, n: VISOR if p[2] > z + .012 and y - .025 < p[1] < y + .058 else None)
    s = 1.0
    for sx in (1, -1): drum((x + sx * .128, y + .015, z + .015), .02, .012, LIDK)
    if peak: box((x, y + .088, z + .13), (.17, .008, .09), m, .003, rx=.15)
    return o
def driver(hip, head, grip, foot, m=SUIT, knee=None, elbow=None, lid=WHITE, legs=True):
    """someone sitting: hip, head, hands (x is half the gap) and feet"""
    hx, hy, hz = hip; tx, ty, tz = head; nb = (tx, ty - .135, tz - .03); sh = (.175, ty - .215, tz - .06); gx, gy, gz = grip; el = elbow or (.27, (sh[1] + gy) / 2 - .06, (sh[2] + gz) / 2 - .02); balls = [((hx - .07, hy, hz), (hx + .07, hy, hz), .115, .115), ((hx, hy + .06, hz), (tx, sh[1] - .1, tz - .08), .125, .15), ((hx - .05, hy + .06, hz), (tx - .08, sh[1] - .1, tz - .08), .11, .125), ((hx + .05, hy + .06, hz), (tx + .08, sh[1] - .1, tz - .08), .11, .125), ((-.12, sh[1] - .02, sh[2]), (.12, sh[1] - .02, sh[2]), .085, .085), ((tx, sh[1], sh[2]), nb, .075, .062)]
    for s in (1, -1):
        balls += [((s * sh[0], sh[1], sh[2]), (s * el[0], el[1], el[2]), .066, .05), ((s * el[0], el[1], el[2]), (s * (gx + .008), gy, gz - .05), .05, .036)]
        if legs: fx, fy, fz = foot; kn = knee or (.19, max(hy, fy) + .16, (hz + fz) / 2 + .02); balls += [((s * .085, hy + .01, hz + .03), (s * kn[0], kn[1], kn[2]), .092, .064), ((s * kn[0], kn[1], kn[2]), (s * fx, fy + .03, fz - .06), .062, .042)]
    blob(balls, m)
    for s in (1, -1):
        blob([((s * gx, gy - .02, gz - .02), (s * gx, gy + .025, gz + .005), .034, .03), ((s * (gx + .01), gy, gz - .06), (s * gx, gy, gz - .02), .036, .034)], GLOVE, .011, .4, 3)
        if legs: fx, fy, fz = foot; blob([((s * fx, fy, fz - .06), (s * fx, fy + .03, fz + .08), .042, .034), ((s * fx, fy + .06, fz + .085), (s * fx, fy + .1, fz + .1), .032, .026)], DARK, .012, .4, 3)
    helmet(head, lid); box((0, sh[1] - .13, tz + .055), (.16, .012, .004), RED, .001)
    return balls
def ringwheel(c, r, lean, m=GRIP, seg=28):
    P = [(c[0] + math.cos(a) * r, c[1] + math.sin(a) * r * math.cos(lean), c[2] + math.sin(a) * r * math.sin(lean)) for a in np.arange(seg) / seg * 2 * math.pi]; tube(P, .013, m, 8, True); f = lambda a: (c[0] + math.cos(a) * r, c[1] + math.sin(a) * r * math.cos(lean), c[2] + math.sin(a) * r * math.sin(lean))
    for a in (.05, math.pi - .05, -math.pi / 2): tube([c, f(a)], .008, STEEL7, 6)
    drum(c, .03, .02, GRIP, 'z')
# ---- karts
def kart(k):
    """k: 0 for hire, 1 a racing 125, 2 a superkart"""
    fz, rz = .53, -.53; fx, rx = (.5, .55) if k < 2 else (.52, .56); y = .07; r = .0145; frame = look('frame', 'trim', [(.03, .03, .035), (.5, .5, .52), (.55, .55, .57)][k], .3, .9 if k else .3)
    tube([(.3, y, rz - .16), (.3, y, -.1), (.33, y, .12), (.24, y, fz - .02), (.17, y, fz + .2), (-.17, y, fz + .2), (-.24, y, fz - .02), (-.33, y, .12), (-.3, y, -.1), (-.3, y, rz - .16)], r, frame, 8, bend=.1); tube([(.3, y, -.12), (-.3, y, -.12)], r, frame); tube([(.3, y, rz - .16), (-.3, y, rz - .16)], r, frame); tube([(.24, y, fz - .02), (-.24, y, fz - .02)], r, frame); tube([(.4, y + .03, fz), (-.4, y + .03, fz)], r, frame)
    prism(rounded([(.29, -.12), (.3, .12), (.22, fz), (.15, fz + .17), (-.15, fz + .17), (-.22, fz), (-.3, .12), (-.29, -.12)], .05), 'y', y - .012, y - .003, look('tray', 'trim', (.35, .35, .36), .45, .8))
    # axle, brake, sprocket, hubs, stub axles
    tube([(-rx + .06, .14, rz), (rx - .06, .14, rz)], .02, STEEL, 12); drum((.13, .14, rz), .095, .006, STEEL); box((.13, .2, rz + .05), (.05, .05, .07), RED, .006); drum((-.2, .14, rz), .1, .005, GOLD, seg=36)
    for s in (1, -1): box((s * .24, .12, rz), (.03, .11, .06), DARK, .004); tube([(s * .4, .125, fz), (s * (fx - .06), .125, fz)], .012, STEEL); box((s * .4, .115, fz), (.028, .09, .035), DARK, .004); tube([(s * .39, .105, fz - .07), (s * .06, .15, fz - .16)], .006, STEEL); tube([(s * (rx - .11), .14, rz), (s * (rx - .02), .14, rz)], .032, ALLOY, 12)
    # seat: a shell scooped out of a bigger one
    sz = -.3 if k < 2 else -.33; lean = 0 if k < 2 else .14
    seat = [(sz - .27 - lean, .19, .3, .56, .42, 3, 3), (sz - .22 - lean * .8, .2, .17, .53, .33, 3, 3), (sz - .1, .2, .07, .42, .22, 3, 3), (sz + .1, .2, .055, .24, .16, 3, 3), (sz + .22, .19, .075, .2, .14, 3, 3)]; a = loft(seat, look('seat', 'trim', [(.02, .02, .022), (.45, .45, .46), (.015, .015, .017)][k], .4), 26, 28); b = loft([(z + (.03 if i == 0 else .012), w - .012, y0 + .014, y1 + .16, ym + .05, n, nb) for i, (z, w, y0, y1, ym, n, nb) in enumerate(seat)], DARK, 26, 28); cut(a, b)
    # driver
    head = (0, .815, sz - .16) if k < 2 else (0, .68, sz - .26); grip = (.125, .5, .02) if k < 2 else (.12, .42, .1); suit = [SUIT2, look('kartsuit', 'trim', (.42, .42, .43), .8, 0, 7), look('supersuit', 'trim', (.04, .04, .045), .6, 0, 7)][k]
    driver((0, .2, sz + .02), head, grip, (.13, .14, fz + .06), suit, lid=[YELLOW, WHITE, look('lidr', 'trim', (.45, .02, .015), .3, 0, 6)][k], knee=(.2, .36, .16) if k < 2 else (.17, .3, .16)); c = (0, grip[1] - .005, grip[2] + .005); ringwheel(c, .135, .75 if k < 2 else .6); tube([c, (0, .13, fz - .14)], .01, STEEL)
    # pedals
    for s in (1, -1): tube([(s * .13, y, fz + .1), (s * .13, .2, fz + .17), (s * .1, .2, fz + .175)], .006, STEEL, bend=.02)
    # engine, exhaust, tank
    ex = -.42; e = ALLOY if k else DARK
    box((ex, .145, -.3), (.15, .12, .19), e, .012)
    for i in range(7): box((ex, .215 + i * .017, -.3), (.145 - (i == 6) * .02, .008, .15), e, .001)
    drum((ex, .35, -.3), .03, .05, RED if k else DARK, 'y'); drum((ex - .09, .15, -.3), .055, .03, DARK); drum((ex, .22, -.13), .045, .1, DARK, 'z'); box((ex + .02, .28, -.12), (.14, .1, .2), DARK, .02)
    if k: tube([(ex, .22, -.4), (ex + .02, .24, -.5), (ex + .06, .24, -.62), (ex + .13, .22, -.75)], [.022, .03, .05, .028], CHROME, 14); tube([(ex + .13, .22, -.75), (ex + .22, .22, -.82)], .03, DARK, 12); [box((.36, .3 + j * 0, -.42), (.05, .3, .17), ALLOY, .006) for j in (0,)]; [box((.385, .19 + i * .018, -.42), (.004, .006, .16), DARK, 0) for i in range(13)]; tube([(.34, .43, -.4), (.1, .46, -.52), (ex + .05, .36, -.34)], .011, DARK, bend=.08)
    else: tube([(ex, .2, -.4), (ex + .04, .2, -.55), (.1, .2, -.62)], .02, STEEL, bend=.05); drum((.05, .2, -.66), .05, .26, STEEL)
    drum((0, .15, .2), .07, .14, look('tank', 'trim', (.6, .6, .55), .5), 'x')
    num = look('plateW', 'trim', (.8, .8, .78), .5)
    if k == 0:  # a bumper all the way round, as hire karts have
        ringy = rounded([(.7, -.8), (.7, .8), (.5, 1.0), (-.5, 1.0), (-.7, .8), (-.7, -.8), (-.5, -.95), (.5, -.95)], .3, 7); tube([(x, .15, z) for x, z in ringy], .058, look('bump', 'trim', (.018, .018, .02), .7), 10, True); tube([(x * 1.002, .15, z * 1.002) for x, z in ringy], .046, look('bump2', 'trim', (.02, .02, .022), .7), 10, True)
        for s in (1, -1): box((s * .5, .11, .3 - .3), (.34, .03, .05), DARK); box((s * .36, .12, .86), (.04, .03, .2), DARK); box((s * .3, .12, -.82), (.04, .03, .2), DARK)
        nose = loft([(.62, .14, .14, .4, .26, 3, 3), (.74, .24, .13, .34, .2, 3, 3), (.9, .3, .13, .25, .18, 3, 3), (.94, .27, .14, .22, .18, 3, 3)], PAINT, 20, 28); box((0, .5, .47), (.21, .25, .012), PAINT, .02, rx=-.42, taper=(.85, 1)); box((0, .503, .479), (.14, .16, .012), num, .01, rx=-.42); [tube([(q * .06, .42, .5), (q * .1, .12, .62)], .009, DARK) for q in (1, -1)]
        for s in (1, -1): loft([(-.18, .05, .1, .22, .16, 3, 3), (-.1, .1, .09, .27, .17, 3, 3), (.2, .1, .09, .25, .17, 3, 3), (.3, .05, .1, .2, .15, 3, 3)], PAINT, 18, 24, off=(s * .47, 0))
    elif k == 1:
        loft([(.6, .28, .07, .13, .1, 3, 3), (.74, .5, .055, .19, .11, 3, 3), (.84, .52, .055, .215, .11, 2.6, 3), (.93, .42, .06, .18, .1, 2.4, 3), (.985, .22, .07, .13, .095, 2.2, 3)], PAINT, 30, 44)  # nose
        for s in (1, -1): loft([(.6, .03, .07, .15, .11, 3, 3), (.72, .09, .055, .23, .13, 3, 3), (.86, .1, .055, .24, .12, 3, 3), (.94, .05, .06, .17, .1, 3, 3)], PAINT, 18, 24, off=(s * .5, 0)); loft([(-.3, .05, .07, .2, .13, 3, 3), (-.24, .1, .055, .25, .14, 3.4, 3), (.1, .125, .05, .24, .13, 3.4, 3), (.3, .11, .05, .2, .12, 3, 3), (.36, .05, .06, .15, .1, 3, 3)], PAINT, 26, 28, off=(s * .53, 0)); box((s * .66, .15, -.03), (.006, .09, .34), num, .002, rz=-s * .0)
        panel = loft([(.4, .06, .28, .66, .47, 3, 3), (.44, .125, .24, .68, .48, 3.5, 3.5), (.47, .13, .23, .67, .48, 3.5, 3.5), (.49, .11, .25, .64, .47, 3.5, 3.5)], PAINT, 12, 28); panel.data.transform(__import__('mathutils').Matrix.Translation((0, 0, 0))); o = panel; me = o.data
        for v in me.vertices: v.co.y += (v.co.z - .24) * .42  # leans back
        box((0, .5, .385), (.16, .17, .012), num, .01, rx=-.4); tube([(.58, .11, -.69), (.58, .11, -.76), (-.58, .11, -.76), (-.58, .11, -.69)], .036, DARK, 12, bend=.06); tube([(.3, .12, -.69), (.3, .12, -.76)], .014, STEEL); tube([(-.3, .12, -.69), (-.3, .12, -.76)], .014, STEEL)
    else:
        n = loft([(.3, .3, .06, .3, .16, 3, 3.4), (.5, .5, .05, .3, .14, 3, 3.4), (.72, .63, .045, .25, .12, 2.8, 3.4), (.9, .62, .045, .19, .1, 2.6, 3.2), (1.02, .5, .05, .13, .085, 2.4, 3), (1.07, .3, .06, .1, .08, 2.2, 3)], PAINT, 36, 48); band(n, 'x', [.09, -.09]); shade(n, lambda p, q: num if abs(p[0]) < .09 and p[1] > .12 else None)
        for s in (1, -1): cut(n, drum((s * .56, .13, .53), .175, .34, DARK)) ; loft([(-.92, .05, .07, .3, .16, 3, 3), (-.75, .1, .055, .34, .17, 3.4, 3.4), (-.2, .13, .05, .3, .15, 3.4, 3.4), (.15, .13, .05, .25, .14, 3.4, 3.4), (.3, .06, .06, .18, .12, 3, 3)], PAINT, 30, 28, off=(s * .58, 0)).name; 
        shield = loft([(.12, .13, .3, .6, .45, 2.4, 3), (.2, .17, .26, .56, .42, 2.4, 3), (.34, .22, .22, .42, .3, 2.4, 3), (.5, .24, .18, .3, .24, 2.4, 3)], PAINT, 20, 30); cut(shield, loft([(.08, .12, .28, .62, .46, 2.4, 3), (.2, .155, .2, .545, .4, 2.4, 3), (.33, .2, .15, .4, .28, 2.4, 3), (.42, .2, .15, .3, .22, 2.4, 3)], DARK, 20, 30))
        for z, yy, c, t in ((-.86, .62, .24, .2), (-1.02, .69, .13, .55)): foil([(-.56, yy, z, c, t), (.56, yy, z, c, t)], PAINT if c > .2 else CARBON)
        for s in (1, -1): prism(rounded([(.42, -.82), (.78, -.86), (.8, -1.16), (.5, -1.2)], .05), 'x', s * .56, s * .572, CARBON); tube([(s * .2, .1, -.68), (s * .24, .6, -.96)], .011, STEEL)
        tube([(.3, .1, -.69), (.3, .1, -.95)], .012, STEEL); tube([(-.3, .1, -.69), (-.3, .1, -.95)], .012, STEEL)
    box((0, .2, -.74 if k < 2 else -1.0), (.06, .03, .012), TAIL, .003)
    return dict(slick=1, helm=[0, grip[1] - .005, grip[2] + .005, .75 if k < 2 else .6], front=[fx, .13, fz], rear=[rx, .14, rz], r=[.13, .14], w=[.125, .19 if k < 2 else .2], rim=.068)
# ---- single-seaters
def arms(s, wx, wy, wz, ix, iy, iz, spread, m, r=.011, up=.12):
    """wishbones and a push rod from the car to one wheel"""
    for h, d in ((up, 0), (-up * .75, .05)):
        for z in (spread, -spread): tube([(s * ix, iy + h * .8, iz + z), (s * (wx - .05), wy + h, wz)], r, m, 6)
    tube([(s * ix, iy + .19, iz), (s * (wx - .09), wy - up * .6, wz)], r, m, 6); tube([(s * ix, iy + .02, iz + spread * .5), (s * (wx - .06), wy + .02, wz + .09)], r * .85, m, 6)
def seater(k):
    """k: 0 the sixties, 1 the years of ten cylinders, 2 now"""
    if k == 0:
        fz, rz, fx, rx = 1.22, -1.22, .73, .74; b = loft([(1.93, .05, .3, .37, .335, 2, 2), (1.86, .13, .25, .43, .335, 2, 2), (1.6, .215, .2, .52, .35, 2.1, 2.1), (1.1, .27, .17, .6, .37, 2.2, 2.2), (.55, .315, .15, .68, .39, 2.2, 2.3), (.2, .335, .14, .72, .4, 2.3, 2.4), (-.35, .34, .14, .74, .4, 2.3, 2.4), (-.62, .32, .15, .72, .4, 2.3, 2.4), (-.72, .3, .17, .68, .4, 2.3, 2.4)], PAINT, 70, 48)
        intake = loft([(1.7, .06, .3, .4, .35, 2, 2), (2.0, .1, .27, .43, .35, 2, 2)], DARK, 6, 28); cut(b, intake); pit = loft([(-.56, .2, .34, .9, .6, 2.4, 2.4), (-.4, .25, .24, 1, .6, 2.4, 2.4), (0, .25, .22, 1, .6, 2.4, 2.4), (.2, .21, .3, 1, .6, 2.4, 2.4), (.27, .1, .4, 1, .6, 2, 2)], DARK, 20, 32); cut(b, pit)
        band(b, 'x', [.07, -.07]); num = look('stripe', 'trim', (.7, .55, .1), .3); shade(b, lambda p, n: num if abs(p[0]) < .07 and n[1] > .25 and (p[2] > .28 or p[2] < -.6) else None)
        s = loft([(.12, .2, .6, .9, .7, 2.2, 2), (.2, .215, .6, .86, .7, 2.2, 2), (.34, .17, .6, .74, .67, 2.2, 2)], GLASS, 14, 30); cut(s, loft([(.05, .188, .5, .888, .7, 2.2, 2), (.2, .2, .5, .845, .7, 2.2, 2), (.31, .155, .5, .725, .67, 2.2, 2)], GLASS, 14, 30))
        # the engine out in the open: block, heads, trumpets and a bundle of pipes
        box((0, .33, -.98), (.26, .26, .52), ALLOY, .02)
        for q in (1, -1):
            box((q * .16, .47, -.98), (.13, .13, .5), look('heads', 'trim', (.05, .05, .055), .5, .5), .02, rz=-q * .6)
            for i in range(4): z = -.79 - i * .125; tube([(q * .07, .52, z), (q * .06, .62, z), (q * .058, .7, z)], [.022, .021, .034], CHROME, 12); tube([(q * .23, .42, z), (q * .33, .36, z - .05), (q * .3, .4, -1.45)], .019, look('pipe', 'trim', (.4, .33, .25), .3, 1), 8, bend=.1)
            tube([(q * .3, .4, -1.42), (q * .24, .4, -1.7), (q * .2, .4, -2.12)], [.03, .045, .05], look('pipe', 'trim', (.4, .33, .25), .3, 1), 14)
        box((0, .3, -1.38), (.2, .22, .36), ALLOY, .03, taper=(.8, 1)); drum((0, .34, -1.62), .06, .14, ALLOY, 'z', r2=.04); tube([(.2, .6, -.66), (.17, .98, -.62), (-.17, .98, -.62), (-.2, .6, -.66)], .016, CHROME, 10, bend=.14); tube([(0, .97, -.62), (0, .5, -1.2)], .012, CHROME)
        for q in (1, -1): arms(q, fx, .3, fz, .2, .33, fz, .16, CHROME, .0095, .11); arms(q, rx, .32, rz, .12, .32, rz, .22, CHROME, .011, .12); tube([(q * .3, .66, .3), (q * .45, .74, .34)], .007, CHROME); drum((q * .47, .75, .335), .045, .02, CHROME, 'z'); tube([(q * .25, .28, -.55), (q * (rx - .08), .2, rz + .05)], .009, CHROME)
        head = (0, .9, -.33); driver((0, .24, -.3), head, (.13, .62, .1), (.1, .3, .8), look('suitw', 'trim', (.62, .6, .55), .85, 0, 7), legs=False, elbow=(.22, .55, -.12), lid=look('lid67', 'trim', (.03, .12, .06), .3, 0, 6)); ringwheel((0, .62, .12), .15, .25, look('wood', 'trim', (.16, .07, .03), .5, 0, 7)); box((0, .33, -1.66), (.05, .03, .01), TAIL, .002)
        return dict(helm=[0, .62, .12, .25], front=[fx, .31, fz], rear=[rx, .33, rz], r=[.31, .33], w=[.22, .33], rim=.19)
    now = k == 2; fz, rz = (1.75, -1.75) if now else (1.53, -1.53); fx, rx = (.8, .78) if now else (.72, .7); accent = look('accent', 'trim', (.78, .78, .76), .3) if now else look('accent1', 'trim', (.72, .7, .66), .3)
    # the tub, nose and engine cover in one
    if now: tub = loft([(2.72, .05, .15, .2, .175, 2.4, 2.4), (2.62, .1, .135, .225, .18, 2.4, 2.4), (2.3, .135, .15, .33, .24, 2.5, 2.6), (1.75, .175, .19, .47, .33, 2.6, 2.8), (1.1, .235, .17, .585, .37, 2.7, 3), (.6, .29, .1, .63, .36, 2.8, 3.4), (0, .34, .08, .66, .36, 2.8, 3.6), (-.4, .35, .08, .68, .36, 2.6, 3.6), (-.62, .33, .08, .86, .36, 1.7, 3.6), (-.8, .3, .08, .93, .36, 1.35, 3.6), (-1.2, .24, .09, .84, .34, 1.2, 3.2), (-1.7, .16, .12, .62, .3, 1.25, 2.6), (-2.1, .08, .18, .42, .28, 1.5, 2.2), (-2.18, .05, .22, .36, .28, 2, 2)], PAINT, 110, 56)
    else: tub = loft([(2.28, .05, .27, .33, .3, 2.2, 2.2), (2.2, .085, .25, .36, .305, 2.2, 2.2), (1.9, .12, .25, .43, .335, 2.3, 2.3), (1.45, .165, .23, .53, .37, 2.5, 2.5), (.85, .22, .16, .61, .37, 2.6, 2.8), (.4, .28, .09, .64, .36, 2.7, 3.2), (-.1, .32, .07, .66, .35, 2.7, 3.4), (-.42, .32, .07, .68, .35, 2.4, 3.4), (-.6, .3, .07, .9, .35, 1.5, 3.4), (-.72, .28, .07, .97, .35, 1.25, 3.4), (-1.1, .22, .08, .78, .33, 1.3, 3), (-1.55, .13, .12, .52, .29, 1.5, 2.4), (-1.95, .07, .19, .36, .27, 1.8, 2)], PAINT, 100, 56)
    zz = 0
    pit = loft([(-.5, .17, .3, .95, .62, 2.4, 2.4), (-.4, .215, .24, 1.1, .6, 2.6, 2.6), (0, .235, .22, 1.1, .6, 2.6, 2.6), (.24, .2, .26, 1.1, .6, 2.4, 2.4), (.42, .11, .36, 1.1, .6, 2, 2)], DARK, 22, 36); cut(tub, pit)
    top = .93 if now else .97; back = -.62 if now else -.6; cut(tub, loft([(back - .28, .05, top - .2, top - .07, top - .13, 2.2, 2.2), (back + .1, .085, top - .235, top - .04, top - .135, 2.2, 2.2)], DARK, 6, 28))
    band(tub, 'y', [.3, .335]) ; shade(tub, lambda p, n: accent if .3 < p[1] < .335 and p[2] > .5 else None)
    # pods
    if now: pod = [(.62, .1, .3, .5, .41, 3, 3), (.55, .19, .27, .555, .43, 3, 3), (.3, .235, .22, .575, .43, 3.2, 2.6), (-.2, .24, .12, .56, .4, 3, 2.4), (-.8, .19, .07, .47, .3, 2.6, 2.6), (-1.3, .11, .06, .34, .22, 2.4, 2.6), (-1.55, .05, .07, .22, .15, 2.2, 2.4)]; px = .5
    else: pod = [(.36, .12, .14, .5, .32, 3.4, 3.4), (.3, .19, .09, .56, .33, 3.6, 3.6), (0, .22, .075, .57, .33, 3.4, 3.4), (-.5, .2, .07, .5, .3, 2.8, 3), (-1.0, .13, .07, .36, .23, 2.6, 2.8), (-1.3, .06, .08, .24, .17, 2.4, 2.4)]; px = .47
    for s in (1, -1):
        o = loft([q + (-s * max(0, (.0 - q[0])) * (.2 if now else .22),) for q in pod], PAINT, 46, 36, off=(s * px, 0)); z0 = pod[0][0]; cut(o, loft([(z0 - .3, .1, .33 if now else .2, .5, .42 if now else .35, 3, 3), (z0 + .1, .135 if now else .13, .335 if now else .17, .52, .43 if now else .35, 3, 3)], DARK, 6, 28, off=(s * (px + (.01 if now else .0)), 0)))
        band(o, 'y', [.3, .335]); shade(o, lambda p, n: accent if .3 < p[1] < .335 and abs(n[0]) > .3 else None)
        if not now: prism(rounded([(.38, -.42), (.7, -.5), (.72, -.62), (.38, -.62)], .03), 'x', s * .58, s * .59, CARBON); drum((s * .4, .57, -.42), .045, .16, PAINT, 'y', r2=.038)
    # floor and plank
    if now: prism(rounded([(.62, .75), (.74, .45), (.76, -.9), (.55, -1.3), (.5, -1.95), (-.5, -1.95), (-.55, -1.3), (-.76, -.9), (-.74, .45), (-.62, .75), (-.25, 1.05), (.25, 1.05)], .06), 'y', .035, .062, CARBON); [box((s * .75, .09, -.1), (.008, .08, 1.5), CARBON, .002) for s in (1, -1)]
    else: prism(rounded([(.68, .3), (.68, -1.0), (.36, -1.35), (.36, -1.85), (-.36, -1.85), (-.36, -1.35), (-.68, -1.0), (-.68, .3), (-.2, .9), (.2, .9)], .06), 'y', .035, .06, CARBON); [prism(rounded([(.1, .52), (.42, .6), (.44, .95), (.1, 1.02)], .04), 'x', s * .42, s * .428, CARBON) for s in (1, -1)]
    # front wing
    if now:
        for i, (z, y, c, t) in enumerate(((2.66, .1, .27, .02), (2.47, .135, .16, .16), (2.36, .175, .14, .28), (2.27, .215, .12, .4))): foil([(-.95, y + .02, z - .16, c * .8, t * 1.2), (-.6, y + .012, z - .06, c, t * 1.1), (-.2, y, z, c, t * .6), (.2, y, z, c, t * .6), (.6, y + .012, z - .06, c, t * 1.1), (.95, y + .02, z - .16, c * .8, t * 1.2)], CARBON if i == 0 else PAINT if i == 1 else accent if i == 3 else CARBON)
        for s in (1, -1): prism(rounded([(.07, 2.6), (.16, 2.56), (.31, 2.1), (.07, 2.06)], .05), 'x', s * .945, s * .957, PAINT)
    else:
        for i, (z, y, c, t) in enumerate(((2.2, .1, .3, .05), (1.98, .17, .17, .3))): foil([(-.7, y + .02, z - .05, c * .9, t * 1.25), (-.45, y + .015, z - .02, c, t * 1.1), (-.12, y - .015 + i * .02, z, c, t * .5), (.12, y - .015 + i * .02, z, c, t * .5), (.45, y + .015, z - .02, c, t * 1.1), (.7, y + .02, z - .05, c * .9, t * 1.25)], PAINT if i == 0 else accent)
        for s in (1, -1): prism(rounded([(.06, 2.24), (.2, 2.22), (.31, 1.98), (.3, 1.76), (.06, 1.76)], .05), 'x', s * .7, s * .712, CARBON); prism([(.1, 2.12), (.29, 2.16), (.3, 1.98), (.1, 1.95)], 'x', s * .07, s * .082, PAINT)
    # rear wing
    if now:
        foil([(-.47, .82, -1.9, .24, .1), (0, .79, -1.88, .28, .14), (.47, .82, -1.9, .24, .1)], PAINT); foil([(-.47, .905, -2.12, .17, .6), (.47, .905, -2.12, .17, .6)], accent); foil([(-.42, .38, -2.0, .16, .3), (.42, .38, -2.0, .16, .3)], CARBON)
        for s in (1, -1): prism(rounded([(.3, -1.95), (.62, -1.86), (.98, -1.84), (1.0, -2.2), (.72, -2.26), (.5, -2.16), (.3, -2.16)], .06), 'x', s * .478, s * .492, CARBON)
        tube([(0, .4, -1.85), (0, .6, -1.98), (0, .85, -2.1)], .014, CARBON); prism([(.6, -.95), (.93, -.86), (.9, -1.35), (.74, -1.72), (.5, -1.72)], 'x', -.004, .004, CARBON)
        # halo
        P = [(.255, .7, -.42), (.262, .79, -.3), (.25, .84, -.05), (.17, .855, .22), (.06, .86, .36), (0, .86, .385)]; path = P + [(-x, y, z) for x, y, z in reversed(P[:-1])]; tube(path, .026, CARBON, 12, bend=.12); tube([(0, .855, .39), (0, .72, .52), (0, .6, .66)], [.02, .018, .022], CARBON, 10)
        # bargeboards, camera, mirrors, light
        for s in (1, -1): tube([(s * .26, .6, .35), (s * .5, .67, .42)], .008, CARBON); box((s * .55, .68, .42), (.14, .055, .05), PAINT, .014)
        box((0, .975, -.72), (.2, .03, .06), CARBON, .008)
    else:
        for y, z, c, t, m in ((.8, -1.62, .22, .15, accent), (.87, -1.8, .15, .55, PAINT), (.92, -1.88, .1, .75, CARBON), (.35, -1.7, .16, .25, CARBON)): foil([(-.48, y, z, c, t), (.48, y, z, c, t)], m)
        for s in (1, -1): prism(rounded([(.28, -1.55), (.96, -1.55), (.97, -1.98), (.28, -1.96)], .04), 'x', s * .485, s * .497, PAINT); tube([(s * .24, .6, .3), (s * .42, .68, .36)], .007, CARBON); box((s * .46, .69, .355), (.12, .055, .05), PAINT, .014)
        for s in (1, -1): tube([(s * .16, .47, -.95), (s * .17, .5, -1.15)], [.03, .036], look('pipe', 'trim', (.4, .33, .25), .3, 1), 12)
    for s in (1, -1): arms(s, fx, .35, fz, .15, .33, fz - .02, .2, CARBON, .011, .12); arms(s, rx, .35, rz, .1, .3, rz + .02, .24, CARBON, .012, .13); drum((s * (fx - .12), .34, fz), .14, .1, CARBON, 'x', 24); drum((s * (rx - .13), .34, rz), .15, .1, CARBON, 'x', 24)
    box((0, .28, -2.17 if now else -1.96), (.09, .13, .03), TAIL, .006)
    head = (0, .745, -.2) if now else (0, .77, -.2); driver((0, .22, -.2), head, (.12, .56, .22), (.1, .3, .8), look('suitf', 'trim', (.5, .5, .5), .8, 0, 7), legs=False, elbow=(.2, .47, .02), lid=YELLOW if now else look('lid04', 'trim', (.55, .03, .02), .25, 0, 6)); box((0, .55, .25), (.24, .13, .02), GRIP, .02, rx=.35); box((0, .57, .243), (.08, .045, .006), look('screen7', 'trim', (.1, .3, .36), .3, 0, 7), .002, rx=.35); [box((x, y, .24), (.012, .012, .012), look('knob%d' % i, 'trim', q, .4, 0, 7), .003) for i, (x, y, q) in enumerate(((.07, .57, (.5, .02, .02)), (-.07, .57, (.03, .3, .06)), (.07, .53, (.6, .4, .02)), (-.07, .53, (.03, .1, .5)), (.03, .52, (.5, .5, .5)), (-.03, .52, (.5, .5, .5))))]
    for s in (1, -1): prism(rounded([(.56, -.42), (.7, -.42), (.7, .0), (.6, .12), (.56, .12)], .03), 'x', s * .2, s * .26, look('pad', 'trim', (.03, .03, .035), .9))
    return dict(slick=1, helm=[0, .55, .25, .35], front=[fx, .36 if now else .33, fz], rear=[rx, .36 if now else .33, rz], r=[.36, .36] if now else [.33, .33], w=[.31, .4] if now else [.33, .38], rim=.229 if now else .165)
# ---- a van
def shellbody(outline, wide, r, m, step=.05, p=2.6):
    """a car body from its outline seen from the side (y, z): full in the middle, rounded towards every edge. wide(y, z) is the half width"""
    q = np.array(outline, float); L = np.linalg.norm(np.roll(q, -1, 0) - q, axis=1); T = L.sum(); n = int(T / step); s = np.concatenate([[0], np.cumsum(L)]); qq = np.vstack([q, q[:1]]); t = np.arange(n) / n * T; E = np.stack([np.interp(t, s, qq[:, k]) for k in (0, 1)], 1); d = np.roll(E, -1, 0) - np.roll(E, 1, 0); nrm = np.stack([-d[:, 1], d[:, 0]], 1); nrm /= np.linalg.norm(nrm, axis=1, keepdims=True); area = (q[:, 0] * np.roll(q[:, 1], -1) - np.roll(q[:, 0], -1) * q[:, 1]).sum(); nrm *= np.sign(area)
    def within(X):
        A, C = E, np.roll(E, -1, 0); x, y = X[:, :1], X[:, 1:]; return (((A[:, 1] > y) != (C[:, 1] > y)) & (x < (C[:, 0] - A[:, 0]) * (y - A[:, 1]) / (C[:, 1] - A[:, 1] + 1e-15) + A[:, 0])).sum(1) % 2 == 1
    pts, dep = [E], [np.zeros(n)]
    for f in (.03, .1, .22, .4, .65, 1): pts.append(E + nrm * r * f); dep.append(np.full(n, f))
    lo, hi = E.min(0), E.max(0); g = np.stack(np.meshgrid(np.arange(lo[0], hi[0], step), np.arange(lo[1], hi[1], step), indexing='ij'), -1).reshape(-1, 2); from scipy.spatial import cKDTree; dd, _ = cKDTree(E).query(g); ok = within(g) & (dd > r * 1.12); pts.append(g[ok]); dep.append(np.ones(ok.sum())); X = np.vstack(pts); D = np.concatenate(dep); tri = Delaunay(X + np.random.default_rng(1).normal(0, 1e-6, X.shape)).simplices; c = X[tri].mean(1); tri = tri[within(c)]
    # triangles lying flat along the rim are slivers
    a, b_, c_ = X[tri[:, 0]], X[tri[:, 1]], X[tri[:, 2]]; ar = np.abs((b_[:, 0] - a[:, 0]) * (c_[:, 1] - a[:, 1]) - (b_[:, 1] - a[:, 1]) * (c_[:, 0] - a[:, 0])); tri = tri[ar > 1e-7]
    w = np.array([wide(y, z) for y, z in X]) * (1 - (1 - np.clip(D, 0, 1)) ** p) ** (1 / p); w[:n] = 0; N = len(X); P = [(w[i], X[i, 0], X[i, 1]) for i in range(N)] + [(-w[i], X[i, 0], X[i, 1]) for i in range(N)]; k = lambda i: i if i < n else i + N; F = [tuple(t) for t in tri] + [tuple(k(i) for i in t[::-1]) for t in tri]; return obj(P, F, m, 32)
def van():
    fz, rz, fx, r = 1.55, -1.45, .8, .33; lerp = lambda a, b, t: a + (b - a) * min(1, max(0, t)); out = rounded([(.24, 2.38), (.62, 2.44), (.98, 2.32), (1.14, 1.72), (1.9, 1.16), (2.0, .85), (2.02, -2.2), (1.9, -2.3), (.5, -2.34), (.26, -2.3)], .16, 6); wide = lambda y, z: .97 - .1 * max(0, y - .95) ** 1.3 - .05 * max(0, .5 - y) - .06 * max(0, z - 1.5)
    b = shellbody(out, wide, .2, PAINT, .055, 2.9); inner = shellbody(rounded([(.42, 1.55), (.95, 1.62), (1.06, 1.6), (1.84, 1.1), (1.93, .82), (1.93, -.35), (.42, -.35)], .08, 4), lambda y, z: wide(y, z) - .055, .1, DARK, .08, 3); cut(b, inner)
    shape = copy(b); glassy = shellbody(out, lambda y, z: wide(y, z) - .008, .2, GLASS, .055, 2.9)
    side = lambda s: rounded([(1.12, 1.46), (1.2, 1.5), (1.78, 1.1), (1.8, .98), (1.8, .28), (1.12, .22)], .05); front = [(-.79, 1.2), (-.66, 1.82), (.66, 1.82), (.79, 1.2)]; gone(shape); holes = []
    def hole(f, m=RUBBER): cut(b, f(0, m)); q = copy(glassy); cut(q, f(.012, RED), how='INTERSECT'); return skin(q)
    grow = lambda poly, e: [tuple(np.array(p) + (np.array(p) - np.mean(poly, 0)) / np.linalg.norm(np.array(p) - np.mean(poly, 0)) * e) for p in poly]
    for s in (1, -1): hole(lambda e, m: prism(grow(side(s), e), 'x', s * .6, s * 1.2, m))
    hole(lambda e, m: prism(grow(rounded(front, .08), e), 'z', .95, 2.6, m)); gone(glassy)
    for s in (1, -1):  # panel lines, arches
        for z in (1.5, .16, -.95): cut(b, box((s * .97, 1.0, z), (.14, 1.45, .009), RUBBER, 0)) if z != 1.5 else cut(b, box((s * .97, .72, z), (.14, .75, .009), RUBBER, 0))
        cut(b, box((s * .97, 1.32, -1.1), (.075, .02, 2.1), RUBBER, 0)); cut(b, box((s * .98, 1.02, -1.02), (.09, .045, .18), DARK, .01)); box((s * .945, 1.02, -1.02), (.02, .022, .15), DARK, .004); cut(b, box((s * .98, 1.02, .35), (.09, .045, .16), DARK, .01)); box((s * .945, 1.02, .35), (.02, .022, .13), DARK, .004)
        for z in (fz, rz): cut(b, drum((s * .86, r + .02, z), .4, .5, RUBBER, seg=40))
        for z in (fz, rz): P = [(s * .955, r + .02 + math.sin(a) * .415, z + math.cos(a) * .415) for a in np.linspace(-.12, math.pi + .12, 22)]; tube(P, .022, RUBBER, 6)
        prism(rounded([(.3, rz + .42), (.47, rz + .42), (.47, fz - .42), (.3, fz - .42)], .02), 'x', s * .93, s * .972, RUBBER)
        # lamps, mirrors
        lamp = rounded([(.8, 2.05), (.98, 2.02), (.93, 2.6), (.78, 2.6)], .04); q = shellbody(out, lambda y, z: wide(y, z) + .003, .2, HEAD, .055, 2.9); cut(q, prism(rounded([(s * .52, .7), (s * .56, .9), (s * 1.1, .97), (s * 1.1, .78)], .03), 'z', 1.95, 2.7, HEAD), how='INTERSECT'); box((s * .9, 1.23, 1.42), (.16, .05, .06), DARK, .012); box((s * 1.07, 1.34, 1.42), (.17, .3, .1), DARK, .03); box((s * 1.07, 1.34, 1.366), (.14, .26, .006), CHROME, .003); box((s * .9, 1.0, -2.29), (.09, .5, .05), TAIL, .015); box((s * .9, .82, -2.3), (.088, .1, .05), AMBER, .01)
    # bumpers, grille, back doors
    q = shellbody(out, lambda y, z: wide(y, z) + .012, .2, DARK, .055, 2.9); cut(q, box((0, .4, 2.35), (2.2, .32, 1.0), DARK, 0), how='INTERSECT'); q = shellbody(out, lambda y, z: wide(y, z) + .012, .2, DARK, .055, 2.9); cut(q, box((0, .4, -2.45), (2.2, .28, .7), DARK, 0), how='INTERSECT'); q = shellbody(out, lambda y, z: wide(y, z) + .004, .2, DARK, .055, 2.9); cut(q, prism(rounded([(-.47, .62), (-.5, .9), (.5, .9), (.47, .62)], .03), 'z', 2.1, 2.7, DARK), how='INTERSECT')
    for i in range(4): box((0, .67 + i * .06, 2.425 - i * .012), (.88, .016, .03), look('slat', 'trim', (.16, .16, .165), .35, .8), .004)
    cut(b, box((0, 1.2, -2.33), (.01, 1.5, .1), RUBBER, 0)); [cut(b, box((s * .8, 1.2, -2.33), (.008, 1.5, .1), RUBBER, 0)) for s in (1, -1)]; [cut(b, prism(rounded([(s * .1, 1.32), (s * .1, 1.76), (s * .7, 1.76), (s * .72, 1.32)], .05), 'z', -2.5, -2.27, look('dim', 'trim', (.006, .007, .009), .08))) for s in (1, -1)]; box((-.06, 1.05, -2.345), (.03, .16, .03), DARK, .006)
    # cabin
    box((0, .93, 1.28), (1.66, .24, .42), DARK, .05); box((.42, 1.08, 1.13), (.42, .1, .12), DARK, .03); box((.42, 1.09, 1.066), (.3, .06, .006), SCREEN, .003)
    for x in (.42, -.42): box((x, .72, .35), (.5, .16, .5), look('cloth', 'trim', (.05, .055, .07), .95), .05); box((x, 1.1, .08), (.48, .72, .13), look('cloth', 'trim', (.05, .055, .07), .95), .05, rx=.16); box((x, 1.55, -.0), (.26, .18, .1), look('cloth', 'trim', (.05, .055, .07), .95), .04, rx=.12)
    box((0, .3, .1), (1.5, .1, 4.2), DARK, .02)
    return dict(front=[fx, r, fz], rear=[fx, r, rz], r=[r, r], w=[.225, .225], rim=.215)
def city():
    """a small five-door hatchback"""
    fz, rz, fx, r = 1.24, -1.24, .74, .3; g = lambda a, b, w: math.exp(-((a - b) / w) ** 2)
    out = rounded([(.2, 1.86), (.42, 1.95), (.66, 1.9), (.84, 1.68), (.99, .98), (1.44, .16), (1.5, -.35), (1.44, -1.35), (1.36, -1.66), (.98, -1.86), (.55, -1.93), (.24, -1.86)], .13, 7)
    wide = lambda y, z: .845 - .2 * max(0, y - .93) ** 1.05 * (1.25 if y > .93 else 1) - .1 * max(0, .5 - y) - .07 * max(0, abs(z) - 1.15) ** 1.4 + .022 * (g(z, fz, .36) + g(z, rz, .38)) * g(y, .62, .22) - .012 * g(y, .66, .07) * g(z, 0, .75)
    b = shellbody(out, wide, .2, PAINT, .045, 2.7); inner = shellbody(rounded([(.34, .95), (.92, 1.0), (1.01, .86), (1.39, .14), (1.44, -.35), (1.38, -1.3), (1.28, -1.55), (.98, -1.72), (.34, -1.72)], .08, 4), lambda y, z: wide(y, z) - .05, .1, DARK, .07, 3); cut(b, inner); glassy = shellbody(out, lambda y, z: wide(y, z) - .006, .2, GLASS, .045, 2.7)
    grow = lambda poly, e: [tuple(np.array(p) + (np.array(p) - np.mean(poly, 0)) / np.linalg.norm(np.array(p) - np.mean(poly, 0)) * e) for p in poly]
    def hole(f): cut(b, f(0, RUBBER)); q = copy(glassy); cut(q, f(.01, RED), how='INTERSECT'); skin(q)
    doors = [rounded([(.975, .76), (1.395, .1), (1.405, -.2), (.965, -.2)], .03), rounded([(.965, -.27), (1.405, -.27), (1.375, -.86), (1.3, -1.05), (.975, -1.05)], .03), rounded([(1.0, -1.13), (1.29, -1.13), (1.2, -1.4), (1.03, -1.42)], .05)]
    for s in (1, -1):
        for d in doors: hole(lambda e, m: prism(grow(d, e), 'x', s * .45, s * 1.1, m))
    hole(lambda e, m: prism(grow(rounded([(-.64, 1.0), (-.5, 1.41), (.5, 1.41), (.64, 1.0)], .07), e), 'z', .1, 2, m)); hole(lambda e, m: prism(grow(rounded([(-.56, 1.03), (-.48, 1.36), (.48, 1.36), (.56, 1.03)], .07), e), 'z', -2.1, -1.4, m)); gone(glassy); thin = .007
    for s in (1, -1):
        for z in (.8, -.235, -1.0): cut(b, box((s * .84, .64, z), (.13, .62, thin), RUBBER, 0))
        cut(b, box((s * .84, .33, -.1), (.13, thin, 1.8), RUBBER, 0))
        for z in (-.1, -.93): cut(b, box((s * .86, .86, z), (.07, .04, .16), DARK, .01)); box((s * .835, .862, z), (.02, .02, .14), look('handle', 'trim', (.03, .03, .032), .4), .004)
        for z in (fz, rz): cut(b, drum((s * .74, r + .02, z), .35, .46, RUBBER, seg=44)); P = [(s * (wide(r + .02 + max(0, math.sin(a)) * .36, z) + .002), r + .02 + math.sin(a) * .36, z + math.cos(a) * .36) for a in np.linspace(-.1, math.pi + .1, 24)]; tube(P, .013, RUBBER, 6)
        prism(rounded([(.2, rz + .4), (.3, rz + .4), (.3, fz - .4), (.2, fz - .4)], .02), 'x', s * .8, s * .835, RUBBER)
        q = shellbody(out, lambda y, z: wide(y, z) + .003, .2, look('lampb', 'trim', (.03, .03, .032), .25), .045, 2.7); cut(q, prism(rounded([(s * .4, .66), (s * .46, .76), (s * .72, .85), (s * 1, .86), (s * 1, .7), (s * .62, .64)], .02), 'z', 1.42, 2.2, DARK), how='INTERSECT'); q = shellbody(out, lambda y, z: wide(y, z) + .006, .2, HEAD, .045, 2.7); cut(q, drum((s * .62, .735, 1.8), .062, .8, HEAD, 'z', 24), how='INTERSECT'); q = shellbody(out, lambda y, z: wide(y, z) + .006, .2, HEAD, .045, 2.7); cut(q, prism(rounded([(s * .47, .7), (s * .5, .72), (s * .53, .71), (s * .5, .69)], .01), 'z', 1.5, 2.2, HEAD), how='INTERSECT')
        q = shellbody(out, lambda y, z: wide(y, z) + .004, .2, TAIL, .045, 2.7); cut(q, prism(rounded([(s * .53, .7), (s * .55, .92), (s * 1, .96), (s * 1, .72)], .03), 'z', -1.55, -2.2, TAIL), how='INTERSECT'); q = shellbody(out, lambda y, z: wide(y, z) + .007, .2, AMBER, .045, 2.7); cut(q, box((s * .75, .77, -1.8), (.3, .035, .5), AMBER, 0), how='INTERSECT')
        box((s * .8, .97, .73), (.1, .035, .06), DARK, .012); loft([(.65, .05, .97, 1.09, 1.03, 3, 3), (.68, .1, .955, 1.115, 1.03, 3, 3), (.76, .095, .965, 1.1, 1.03, 2.6, 2.6), (.8, .05, .99, 1.07, 1.03, 2.4, 2.4)], PAINT, 12, 24, off=(s * .9, 0)); box((s * .9, 1.035, .652), (.15, .11, .006), CHROME, .02)
        q = shellbody(out, lambda y, z: wide(y, z) + .004, .2, DARK, .045, 2.7); cut(q, drum((s * .62, .4, 1.8), .06, .8, DARK, 'z', 22), how='INTERSECT')
    q = shellbody(out, lambda y, z: wide(y, z) + .004, .2, DARK, .045, 2.7); cut(q, prism(rounded([(-.42, .3), (-.52, .47), (.52, .47), (.42, .3)], .04), 'z', 1.5, 2.2, DARK), how='INTERSECT'); q = shellbody(out, lambda y, z: wide(y, z) + .004, .2, DARK, .045, 2.7); cut(q, prism(rounded([(-.34, .66), (-.37, .73), (.37, .73), (.34, .66)], .02), 'z', 1.5, 2.2, DARK), how='INTERSECT')
    for i in range(4): box((0, .33 + i * .036, 1.945), (.8 + i * .03, .01, .02), look('slat', 'trim', (.1, .1, .105), .4, .6), .003)
    q = shellbody(out, lambda y, z: wide(y, z) + .005, .2, RUBBER, .045, 2.7); cut(q, box((0, .3, -1.9), (1.3, .16, .5), DARK, 0), how='INTERSECT'); cut(b, box((0, .58, -1.9), (.56, .15, .1), DARK, .02))
    cut(b, box((0, .985, -1.8), (1.2, .006, .4), RUBBER, 0)); cut(b, prism([(-.62, .5), (-.62, .508), (.62, .508), (.62, .5)], 'z', -1.7, -2.1, RUBBER)); tube([(s_ * .0 + x, 1.0 - .0, z) for s_, x, z in ((0, .5, .95), (0, .1, .93))], .006, DARK); tube([(-.05, 1.0, .95), (-.42, 1.01, .92)], .006, DARK); foil([(-.5, 1.425, -1.2, .27, -.16), (0, 1.452, -1.2, .29, -.16), (.5, 1.425, -1.2, .27, -.16)], PAINT, .1, .02); tube([(0, 1.5, -.95), (0, 1.62, -1.12)], .004, DARK, 6)
    for s in (1, -1): cut(b, prism([(s * .55, .985), (s * .62, .985), (s * .66, .8), (s * .59, .8)], 'y', .7, 1.2, RUBBER)) if False else None
    cloth = look('cloth', 'trim', (.045, .048, .055), .95); box((0, .86, .72), (1.36, .2, .36), DARK, .05); box((.36, .97, .6), (.36, .08, .1), DARK, .03); box((.36, .98, .546), (.26, .05, .006), SCREEN, .003); box((0, .9, .535), (.2, .13, .008), SCREEN, .003)
    for x in (.36, -.36): box((x, .5, .02), (.46, .15, .48), cloth, .05); box((x, .82, -.24), (.45, .6, .12), cloth, .05, rx=.2); box((x, 1.2, -.33), (.24, .16, .09), cloth, .04, rx=.15)
    box((0, .5, -.85), (1.2, .16, .46), cloth, .05); box((0, .82, -1.12), (1.2, .56, .12), cloth, .05, rx=.25); box((0, .26, -.2), (1.3, .06, 2.6), DARK, .02)
    return dict(front=[fx, r, fz], rear=[fx, r, rz], r=[r, r], w=[.2, .2], rim=.2)
MAKE = dict(pip=lambda: kart(0), wasp=lambda: kart(1), needle=lambda: kart(2), lancet=lambda: seater(0), decima=lambda: seater(1), aurel=lambda: seater(2), carrier=van, zip=city)
def build(key):
    """parts for cars.py, and where the wheels go"""
    bpy.ops.wm.read_factory_settings(use_empty=True); made.clear(); info = MAKE[key](); out = {}
    for o in list(made):
        apply(o); me = o.data; me.set_sharp_from_angle(angle=math.radians(o.get('smooth', 40))); me.calc_loop_triangles(); nl = len(me.loops)
        if not nl: continue
        vi = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nn = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3); T = len(me.loop_triangles); lt = np.empty(T * 3, 'i4'); me.loop_triangles.foreach_get('loops', lt); lt = lt.reshape(-1, 3); mi = np.empty(T, 'i4'); me.loop_triangles.foreach_get('material_index', mi); g = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1); P, N = g(co[vi]), g(nn)
        for k, m in enumerate(me.materials):
            if (mi == k).any(): out.setdefault(m.name, []).append((P, N, lt[mi == k]))
    parts = []
    for name, l in out.items():
        cls, col, a = MATS[name.split('.')[0]]
        for P, N, I in l:
            ids, inv = np.unique(I, return_inverse=True); p, n = P[ids], N[ids]; _, first, back = np.unique(np.concatenate([p, n], 1).round(4), axis=0, return_index=True, return_inverse=True); parts.append(dict(cls=cls, P=p[first].astype(float), N=n[first].astype(float), U=np.zeros((len(first), 2)), I=back.reshape(-1)[inv.reshape(-1)].reshape(-1, 3), col=np.tile(np.array(col, float), (len(first), 1)), mat=np.tile(np.array(a, float), (len(first), 1))))
    return parts, info
if __name__ == '__main__':  # python forms.py KEY PICTURE: look at one on its own
    import sys
    key, pic = sys.argv[-2:]; parts, info = build(key); print(key, info, {c: sum(len(p['I']) for p in parts if p['cls'] == c) for c in ('paint', 'trim', 'glass')}); al = np.concatenate([p['P'] for p in parts]); print('lo', al.min(0).round(2), 'hi', al.max(0).round(2)); sc = bpy.context.scene
    for o in made:
        for m in o.data.materials:
            cls, col, (r, me, kind) = MATS[m.name.split('.')[0]]; m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*((.42, .03, .02) if cls == 'paint' else (.03, .04, .05) if cls == 'glass' else col), 1); b.inputs['Roughness'].default_value = .2 if cls == 'paint' else r; b.inputs['Metallic'].default_value = me; b.inputs['Alpha'].default_value = .35 if cls == 'glass' else 1
    for i in range(4): f = i < 2; c = (info['front'] if f else info['rear']); s = 1 if i % 2 else -1; drum((c[0] * s, c[1], c[2]), info['r'][0 if f else 1], info['w'][0 if f else 1], RUBBER, seg=40, bevel=.02); drum((c[0] * s, c[1], c[2]), info['rim'], info['w'][0 if f else 1] + .01, ALLOY, seg=32)
    for o in made: o.data.set_sharp_from_angle(angle=math.radians(o.get('smooth', 40)))
    bpy.ops.mesh.primitive_plane_add(size=60); g = bpy.data.materials.new('g'); g.use_nodes = True; g.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.12, .12, .12, 1); bpy.context.object.data.materials.append(g); w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.5, .56, .62, 1); sun = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); sun.data.energy = 3; sun.data.angle = .1; sun.rotation_euler = (.8, .3, .5); sc.collection.objects.link(sun); cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.lens = 60; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.render.resolution_x = 760; sc.render.resolution_y = 470; hi, lo = al.max(0), al.min(0); mid = Vector(B((hi + lo) / 2)); size = float(np.linalg.norm(hi - lo))
    for q, d in (('a', (.75, -1, .42)), ('b', (-.8, 1, .5)), ('c', (1, 0, .12))): v = Vector(d).normalized(); cam.location = mid + v * size * 1.6; cam.rotation_euler = (-v).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{pic}_{q}.png'; bpy.ops.render.render(write_still=True)
