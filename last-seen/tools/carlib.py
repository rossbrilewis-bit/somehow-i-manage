"""Builds original cars out of lofted panels, cut-outs and trim. No car here copies a real one.
Blender axes: x right, z up, the nose points to -y (which becomes +z in the game)."""
import bpy, bmesh, math, random
import numpy as np
from mathutils import Vector, Matrix
from mathutils.bvhtree import BVHTree
MATS = ['paint', 'paint2', 'chrome', 'black', 'rubber', 'rim', 'inside', 'seat', 'under', 'head', 'tail', 'amber', 'reverse', 'plate', 'red', 'blue', 'bed', 'metal', 'decal', 'white', 'disc', 'gap', 'glass', 'lens', 'redlens', 'bulb']
def mat(n):
    m = bpy.data.materials.get(n)
    if not m:
        m = bpy.data.materials.new(n); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; c, r, k = {'paint': ((.75, .55, .02), .25, .0), 'paint2': ((.8, .8, .8), .3, 0), 'chrome': ((.8, .8, .8), .12, 1), 'black': ((.02, .02, .022), .5, 0), 'rubber': ((.025, .025, .025), .85, 0), 'rim': ((.6, .6, .62), .3, 1), 'inside': ((.05, .045, .04), .8, 0), 'seat': ((.1, .06, .04), .7, 0), 'under': ((.03, .03, .03), .9, 0), 'head': ((.9, .9, .9), .1, .6), 'tail': ((.45, .01, .01), .2, 0), 'amber': ((.8, .25, .01), .2, 0), 'reverse': ((.8, .8, .8), .2, 0), 'plate': ((.8, .8, .75), .4, 0), 'red': ((.6, .0, .0), .1, 0), 'blue': ((.0, .05, .7), .1, 0), 'bed': ((.09, .055, .04), .7, .2), 'metal': ((.3, .3, .3), .5, 1), 'decal': ((.9, .9, .9), .4, 0), 'white': ((.8, .8, .8), .4, 0), 'disc': ((.25, .25, .25), .4, 1), 'gap': ((.005, .005, .005), .9, 0), 'glass': ((.05, .06, .06), .03, 0), 'lens': ((.8, .8, .8), .05, 0), 'redlens': ((.6, .02, .02), .08, 0), 'bulb': ((1, 1, .95), .2, 0)}[n]
        b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = k
        if n in ('glass', 'lens'): b.inputs['Alpha'].default_value = .35 if n == 'glass' else .2
    return m
def new(name, verts, faces, m, smooth=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in verts], [], faces); me.materials.append(mat(m)); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def fix(o):
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(o.data); bm.free(); return o
def loft(name, rings, m, cap=True, closed=True):
    n = len(rings[0]); V = [p for r in rings for p in r]; F = []
    for i in range(len(rings) - 1):
        for j in range(n if closed else n - 1): k = (j + 1) % n; F.append((i * n + j, i * n + k, (i + 1) * n + k, (i + 1) * n + j))
    if cap: F += [tuple(range(n))[::-1], tuple(range((len(rings) - 1) * n, len(rings) * n))]
    return fix(new(name, V, F, m))
def box(name, x0, x1, y0, y1, z0, z1, m, r=.0, seg=2):
    o = new(name, [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)], m); fix(o)
    if r: bevel(o, r, seg)
    return o
def bevel(o, w, seg=2, angle=40):
    b = o.modifiers.new('b', 'BEVEL'); b.width = w; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(angle); apply(o)
def apply(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def cut(o, *cs, op='DIFFERENCE'):
    for c in cs:
        for m in c.data.materials:
            if m.name not in o.data.materials: o.data.materials.append(m)
        b = o.modifiers.new('c', 'BOOLEAN'); b.object = c; b.operation = op; b.solver = 'EXACT'; b.material_mode = 'TRANSFER'
    apply(o)
    for c in cs: bpy.data.objects.remove(c)
def cyl(name, r, x0, x1, y, z, m, n=40):
    a = [(math.cos(t) * r + y, math.sin(t) * r + z) for t in (2 * math.pi * i / n for i in range(n))]; return loft(name, [[(x0, *p) for p in a], [(x1, *p) for p in a]], m)
def prism(name, poly, lo, hi, axis, m):  # poly in the two other axes
    f = {'x': lambda a, b, t: (t, a, b), 'y': lambda a, b, t: (a, t, b), 'z': lambda a, b, t: (a, b, t)}[axis]; return loft(name, [[f(a, b, lo) for a, b in poly], [f(a, b, hi) for a, b in poly]], m)
def rounded(poly, r, n=4):  # rounds the corners of a polygon; r is one radius or one for each corner
    out = []; k = len(poly); rs = r if isinstance(r, (list, tuple)) else [r] * k
    for i in range(k):
        p, a, b = Vector(poly[i]), Vector(poly[i - 1]), Vector(poly[(i + 1) % k]); u, v = (a - p), (b - p); d = min(rs[i], u.length * .45, v.length * .45)
        if d < 1e-4: out.append(tuple(p)); continue
        s, e = p + u.normalized() * d, p + v.normalized() * d
        for j in range(n + 1): t = j / n; out.append(tuple(s.lerp(p, t).lerp(p.lerp(e, t), t)))
    return out
def smooth(xs, keys):  # monotone cubic through keys {x: value}
    kx = np.array(sorted(keys)); ky = np.array([keys[k] for k in sorted(keys)], float); h = np.diff(kx); d = np.diff(ky) / h; m = np.zeros(len(kx)); m[1:-1] = [0 if a * b <= 0 else 2 * a * b / (a + b) for a, b in zip(d[:-1], d[1:])]; m[0], m[-1] = d[0], d[-1]; r = []
    for x in np.atleast_1d(xs):
        i = min(max(np.searchsorted(kx, x) - 1, 0), len(h) - 1); t = min(max((x - kx[i]) / h[i], 0), 1); r.append((1 + 2 * t) * (1 - t) ** 2 * ky[i] + t * (1 - t) ** 2 * h[i] * m[i] + t * t * (3 - 2 * t) * ky[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])
    return np.array(r)
class Skin:
    """Finds the surface of a finished part, so trim can be laid on it."""
    def __init__(s, *obs):
        V, F = [], []
        for o in obs: n = len(V); V += [o.matrix_world @ v.co for v in o.data.vertices]; F += [[i + n for i in p.vertices] for p in o.data.polygons]
        s.t = BVHTree.FromPolygons(V, F)
    def hit(s, a, b, ax, side):  # a, b: the two other axes
        far = 5 * side; p, d = {'x': (Vector((far, a, b)), Vector((-side, 0, 0))), 'y': (Vector((a, far, b)), Vector((0, -side, 0))), 'z': (Vector((a, b, far)), Vector((0, 0, -side)))}[ax]; h = s.t.ray_cast(p, d); return h[0], h[1]
def dense(line, step=.05, closed=False):
    L = [Vector(p) for p in line]; L += [L[0]] if closed else []; out = [L[0]]
    for a, b in zip(L, L[1:]): n = max(1, math.ceil((b - a).length / step)); out += [a.lerp(b, i / n) for i in range(1, n + 1)]
    return out[:-1] if closed else out
def strip(skin, line, w, m, ax='x', sides=(1, -1), up=.002, closed=False, thick=0, step=.06, name='strip'):
    """A band laid along a line on the surface: gaps, mouldings and window trim."""
    for sd in sides:
        P = dense(line, step, closed); V, F, prev = [], [], None; n = len(P)
        for i, p in enumerate(P):
            t = (P[(i + 1) % n] - P[i - 1]) if closed else (P[min(i + 1, n - 1)] - P[max(i - 1, 0)]); t = t.normalized() if t.length > 1e-9 else Vector((1, 0)); q = Vector((-t.y, t.x)) * w / 2; hs = [skin.hit(*(p + e), ax, sd) for e in (q, -q)]
            if hs[0][0] is None or hs[1][0] is None or abs((hs[0][0] - hs[1][0]).length - w) > max(.05, w * 1.5): prev = None; continue
            a, b = [h[0] + h[1] * up for h in hs]; k = len(V)
            if thick: V += [a, a + hs[0][1] * thick + (b - a) * .15, b + hs[1][1] * thick - (b - a) * .15, b]
            else: V += [a, b]
            c = 4 if thick else 2
            if prev is not None: F += [(prev + j, prev + j + 1, k + j + 1, k + j) for j in range(c - 1)]
            prev = k; 
            if i == 0: first = k
        if closed and prev is not None and V: c = 4 if thick else 2; F += [(prev + j, prev + j + 1, j + 1, j) for j in range(c - 1)]
        if F: fix_out(new(name, V, F, m), ax, sd)
def fix_out(o, ax, sd):  # make every face look outwards
    i = 'xyz'.index(ax); me = o.data; bad = [p.index for p in me.polygons if p.normal[i] * sd < -1e-6]
    if len(bad) > len(me.polygons) / 2: me.flip_normals()
    return o
def patch(skin, poly, m, ax='y', side=1, up=.004, step=.04, name='patch', uv=None):
    """A piece of surface cut to a shape and lifted a little: lenses, plates, badges."""
    from mathutils.geometry import delaunay_2d_cdt
    B = dense(poly, step, True); xs = [p.x for p in B]; ys = [p.y for p in B]; pts = list(B); x = min(xs) + step
    while x < max(xs) - step * .4:
        y = min(ys) + step
        while y < max(ys) - step * .4: pts.append(Vector((x, y))); y += step
        x += step
    v, e, f, *_ = delaunay_2d_cdt(pts, [(i, (i + 1) % len(B)) for i in range(len(B))], [], 1, 1e-6); V = []; ok = []
    for p in v: h = skin.hit(p.x, p.y, ax, side); ok.append(h[0] is not None); V.append(h[0] + h[1] * up if h[0] else Vector((0, 0, 0)))
    o = fix_out(new(name, V, [t for t in f if all(ok[i] for i in t)], m), ax, side)
    if uv:
        l = o.data.uv_layers.new(name='UVMap'); x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys); u0, v0, u1, v1 = uv
        for lp in o.data.loops: q = v[lp.vertex_index]; a = (q.x - x0) / (x1 - x0); l.data[lp.index].uv = (u0 + (u1 - u0) * (a if ax != 'y' or side < 0 else 1 - a) if ax == 'y' else u0 + (u1 - u0) * (a if side > 0 else 1 - a), v0 + (v1 - v0) * (q.y - y0) / (y1 - y0))
    return o
def wheel(R, w, spokes, style, m_rim='rim', name='wheel'):
    """One wheel round the x axis, its outside facing +x."""
    n = 40; rr = R * (.62 if style != 'truck' else .6); prof = [(-w / 2 + .02, rr), (-w / 2, rr + .02), (-w / 2 - .008, (rr + R) / 2), (-w / 2 + .012, R - .02), (-w / 2 + .035, R - .004), (-w * .17, R), (-w * .15, R - .009), (-w * .13, R - .009), (-w * .11, R), (w * .11, R), (w * .13, R - .009), (w * .15, R - .009), (w * .17, R), (w / 2 - .035, R - .004), (w / 2 - .012, R - .02), (w / 2 + .008, (rr + R) / 2), (w / 2, rr + .02), (w / 2 - .02, rr)]
    def turn(p, m, nm, k=n): return loft(nm, [[(x, r * math.cos(2 * math.pi * i / k), r * math.sin(2 * math.pi * i / k)) for x, r in p] for i in range(k)] + [[(x, r, 0) for x, r in p]], m, cap=False, closed=False)
    turn(prof, 'rubber', 'tyre'); d = w / 2 - .03
    turn([(-w / 2 + .02, rr + .004), (-w / 2 + .04, rr - .02), (d - .035, rr - .035), (d + .008, rr - .012), (d + .014, rr + .004)], m_rim, 'barrel'); cyl('disc', rr * .72, d - .10, d - .085, 0, 0, 'disc', 28); cyl('hub', rr * .24, d - .09, d - .012, 0, 0, m_rim, 20); cyl('back', rr * .97, -w / 2 + .05, -w / 2 + .055, 0, 0, 'under', 24)
    if style == 'spoke':
        for i in range(spokes):
            a = 2 * math.pi * i / spokes; M = Matrix.Rotation(a, 4, 'X'); o = new('sp', [M @ Vector(p) for p in ((d - .03, .028, rr * .15), (d - .03, -.028, rr * .15), (d - .05, .038, rr * .97), (d - .05, -.038, rr * .97), (d - .004, .02, rr * .15), (d - .004, -.02, rr * .15), (d - .008, .028, rr * .97), (d - .008, -.028, rr * .97))], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 2, 6, 4), (1, 5, 7, 3), (0, 4, 5, 1), (2, 3, 7, 6)], m_rim, False); fix(o); bevel(o, .007, 1)
    else:  # a pressed steel plate with holes, like the white truck's
        holes = [cyl('h', rr * .13, d - .2, d + .1, math.cos(2 * math.pi * i / spokes) * rr * .66, math.sin(2 * math.pi * i / spokes) * rr * .66, m_rim, 12) for i in range(spokes)]; k = 32; p = [(d - .05, .0), (d - .02, .0), (d - .02, rr * .3), (d - .045, rr * .5), (d - .03, rr * .8), (d - .02, rr * .99), (d - .05, rr * .99), (d - .06, rr * .8), (d - .075, rr * .5)]
        o = loft('plate', [[(x, r * math.cos(2 * math.pi * i / k), r * math.sin(2 * math.pi * i / k)) for x, r in p[1:]] for i in range(k)] + [[(x, r, 0) for x, r in p[1:]]], m_rim, cap=False); 
        for h in holes: cut(o, h)
        cyl('cap', rr * .2, d - .03, d + .02, 0, 0, 'chrome', 20)
    for i in range(5 if style == 'spoke' else 8): a = 2 * math.pi * (i + .5) / (5 if style == 'spoke' else 8); cyl('nut', .011, d - .015, d + .004, math.cos(a) * rr * (.16 if style == 'spoke' else .33), math.sin(a) * rr * (.16 if style == 'spoke' else .33), 'chrome', 6)
