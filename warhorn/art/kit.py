"""The modelling kit: builds everything in the game out of shapes with real materials, and photographs it from the game's camera.
One tile is 1 x 1. The camera looks down at 30 degrees from the (+x, +y) corner, so a tile is a 2:1 diamond, 128 pixels wide.
The +x side of a building faces down-left on the screen, the +y side faces down-right."""
import bpy, math, os, json, random, urllib.request, ssl
import numpy as np
RAW = os.environ.get('ART_RAW', '/tmp/warhorn-raw'); OUT = os.environ.get('ART_OUT', '/tmp/warhorn-art')
os.makedirs(RAW, exist_ok=True); os.makedirs(OUT, exist_ok=True)
TILE = 128; PPU = TILE / math.sqrt(2)          # pixels to one unit
R3 = lambda *a: np.array(a, dtype=float)

def fetch(url, to):
    if not os.path.exists(to):
        q = urllib.request.Request(url, headers={'User-Agent': 'game-art-script'})
        with urllib.request.urlopen(q, timeout=120) as r, open(to + '.part', 'wb') as f: f.write(r.read())
        os.rename(to + '.part', to)
    return to
def ph(name, kind, res='1k'):
    k = {'diff': 'diff', 'disp': 'disp', 'rough': 'rough'}[kind]
    return fetch(f'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/{res}/{name}/{name}_{k}_{res}.jpg', f'{RAW}/{name}_{k}_{res}.jpg')

# ---------- materials ----------
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); MATS.clear()
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.film_transparent = True
    s.cycles.max_bounces = 5; s.cycles.diffuse_bounces = 3; s.cycles.glossy_bounces = 2; s.cycles.transparent_max_bounces = 12; s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'; s.render.resolution_percentage = 100; s.cycles.pixel_filter_type = 'BLACKMAN_HARRIS'; s.cycles.filter_width = 1.15
    s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'; s.render.threads_mode = 'AUTO'; s.render.use_persistent_data = False
    g = bpy.data.node_groups.new('mode', 'ShaderNodeTree'); g.interface.new_socket('v', in_out='OUTPUT', socket_type='NodeSocketFloat')
    v = g.nodes.new('ShaderNodeValue'); v.name = 'v'; o = g.nodes.new('NodeGroupOutput'); g.links.new(v.outputs[0], o.inputs[0]); v.outputs[0].default_value = 0
MATS = {}
def mode(mask): bpy.data.node_groups['mode'].nodes['v'].outputs[0].default_value = 1.0 if mask else 0.0
def mat(name, tex=None, tint=(1, 1, 1), scale=1.0, bump=.25, rough=.85, team=0., vary=0., metal=0., sat=1., val=1., space='object', leaf=False, glow=0., grime=.0):
    """A material. tex: a Poly Haven picture laid on from three sides, one repeat every 1/scale units. team: shows the colony's colour. vary: each piece a little lighter or darker."""
    if name in MATS: return MATS[name]
    m = bpy.data.materials.new(name); MATS[name] = m; m.use_nodes = True; t = m.node_tree; n, l = t.nodes, t.links; n.clear()
    out = n.new('ShaderNodeOutputMaterial'); p = n.new('ShaderNodeBsdfPrincipled'); p.inputs['Roughness'].default_value = rough; p.inputs['Metallic'].default_value = metal; p.inputs['Specular IOR Level'].default_value = .3
    if tex:
        geo = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (scale,) * 3; l.new(geo.outputs['Object'], mp.inputs[0])
        def img(kind, data):
            i = n.new('ShaderNodeTexImage'); i.image = bpy.data.images.load(ph(tex, kind), check_existing=True); i.projection = 'BOX'; i.projection_blend = .15; l.new(mp.outputs[0], i.inputs[0])
            if data: i.image.colorspace_settings.name = 'Non-Color'
            return i
        d = img('diff', False); h = n.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value = sat; h.inputs['Value'].default_value = val; l.new(d.outputs[0], h.inputs['Color'])
        mx = n.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; l.new(h.outputs[0], mx.inputs[6]); mx.inputs[7].default_value = (*tint, 1); col = mx.outputs[2]
        if bump:
            b = n.new('ShaderNodeBump'); b.inputs['Strength'].default_value = 1; b.inputs['Distance'].default_value = bump * .12; l.new(img('disp', True).outputs[0], b.inputs['Height']); l.new(b.outputs[0], p.inputs['Normal'])
    else:
        rgb = n.new('ShaderNodeRGB'); rgb.outputs[0].default_value = (*tint, 1); col = rgb.outputs[0]
    if vary:
        a = n.new('ShaderNodeAttribute'); a.attribute_name = 'v'; r = n.new('ShaderNodeMapRange'); r.inputs[3].default_value = 1 - vary; r.inputs[4].default_value = 1 + vary; l.new(a.outputs['Fac'], r.inputs[0]); v = n.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; l.new(col, v.inputs[0]); l.new(r.outputs[0], v.inputs['Scale']); col = v.outputs[0]
    if grime: # darker near the ground, as if rain had splashed it
        g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'], s.inputs[0]); nz = n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 5; ad = n.new('ShaderNodeMath'); ad.operation = 'MULTIPLY_ADD'; l.new(nz.outputs[0], ad.inputs[0]); ad.inputs[1].default_value = -.7; l.new(s.outputs[2], ad.inputs[2]); r = n.new('ShaderNodeMapRange'); r.inputs[1].default_value = -.35; r.inputs[2].default_value = .25; r.inputs[3].default_value = 1 - grime; r.inputs[4].default_value = 1; l.new(ad.outputs[0], r.inputs[0]); v = n.new('ShaderNodeVectorMath'); v.operation = 'SCALE'; l.new(col, v.inputs[0]); l.new(r.outputs[0], v.inputs['Scale']); col = v.outputs[0]
    l.new(col, p.inputs['Base Color']); sh = p.outputs[0]
    if glow: p.inputs['Emission Color'].default_value = (*tint, 1); p.inputs['Emission Strength'].default_value = glow
    if leaf: tr = n.new('ShaderNodeBsdfTranslucent'); l.new(col, tr.inputs[0]); ms = n.new('ShaderNodeMixShader'); ms.inputs[0].default_value = .35; l.new(sh, ms.inputs[1]); l.new(tr.outputs[0], ms.inputs[2]); sh = ms.outputs[0]
    g = n.new('ShaderNodeGroup'); g.node_tree = bpy.data.node_groups['mode']; e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (team, team, team, 1); ms = n.new('ShaderNodeMixShader'); l.new(g.outputs[0], ms.inputs[0]); l.new(sh, ms.inputs[1]); l.new(e.outputs[0], ms.inputs[2]); l.new(ms.outputs[0], out.inputs[0])
    return m

# ---------- shapes ----------
def rot(ax, a):
    c, s = math.cos(a), math.sin(a)
    return np.array({'x': [[1, 0, 0], [0, c, -s], [0, s, c]], 'y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax], dtype=float)
class Mesh:
    """Points and faces, sorted by material. `at` moves everything added while it is set."""
    def __init__(s, seed=1): s.d = {}; s.M = np.eye(3); s.T = np.zeros(3); s.stack = []; s.r = random.Random(seed); s.smooth = set()
    def push(s, T=(0, 0, 0), M=None): s.stack.append((s.M, s.T)); s.T = s.T + s.M @ np.array(T, float); s.M = s.M @ (np.eye(3) if M is None else M)
    def pop(s): s.M, s.T = s.stack.pop()
    def add(s, m, V, F, v=None):
        k = m if isinstance(m, str) else m.name; e = s.d.setdefault(k, [[], [], [], 0]); V = np.asarray(V, float) @ s.M.T + s.T
        if np.linalg.det(s.M) < 0: F = [f[::-1] for f in F]
        e[0].append(V); e[1].extend([tuple(i + e[3] for i in f) for f in F]); v = s.r.random() if v is None else v; e[2].append(np.full(len(V), v)); e[3] += len(V)
    def box(s, m, x, y, z, a, b, c, top=1., v=None, wob=0.):
        """centred on x, y, standing on z. top: how much narrower the top is"""
        g = s.r.uniform(.0004, .0032); a, b, c, z = a / 2 + g, b / 2 + g, c + g, z - g * .5  # never quite flush with its neighbour: two faces in the same place come out black
        t = top if isinstance(top, tuple) else (top, top); V = [(-a, -b, 0), (a, -b, 0), (a, b, 0), (-a, b, 0), (-a * t[0], -b * t[1], c), (a * t[0], -b * t[1], c), (a * t[0], b * t[1], c), (-a * t[0], b * t[1], c)]; V = np.array(V) + (x, y, z)
        if wob: V += np.array([[s.r.uniform(-wob, wob) for _ in range(3)] for _ in range(8)])
        s.add(m, V, [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], v)
    def beam(s, m, p, q, w, h=None, v=None):
        """a square timber from p to q"""
        p, q = R3(*p), R3(*q); d = q - p; L = np.linalg.norm(d); d = d / L; u = np.cross(d, (0, 0, 1.)); u = u / np.linalg.norm(u) if np.linalg.norm(u) > 1e-3 else R3(1, 0, 0); n = np.cross(u, d); h = h or w
        V = [e + u * a * w / 2 + n * b * h / 2 for e in (p, q) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; s.add(m, V, [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], v)
    def lathe(s, m, x, y, z, prof, n=16, v=None, cap=True, sx=1., sy=1., a0=0.):
        """spun around: prof is (radius, height) from bottom to top"""
        V = []; F = []; k = len(prof)
        for r, h in prof:
            for i in range(n): a = a0 + 2 * math.pi * i / n; V.append((x + math.cos(a) * r * sx, y + math.sin(a) * r * sy, z + h))
        for j in range(k - 1):
            for i in range(n): i2 = (i + 1) % n; F.append((j * n + i, j * n + i2, (j + 1) * n + i2, (j + 1) * n + i))
        if cap: F.append(tuple(range(n))[::-1]); F.append(tuple((k - 1) * n + i for i in range(n)))
        s.add(m, V, F, v)
    def cyl(s, m, x, y, z, r, h, n=16, top=1., v=None): s.lathe(m, x, y, z, [(r, 0), (r * top, h)], n, v)
    def rod(s, m, p, q, r, r2=None, n=8, v=None):
        p, q = R3(*p), R3(*q); d = q - p; L = np.linalg.norm(d)
        if L < 1e-6: return
        d /= L; u = np.cross(d, (0, 0, 1.)); u = u / np.linalg.norm(u) if np.linalg.norm(u) > 1e-3 else R3(1, 0, 0); w = np.cross(d, u); r2 = r if r2 is None else r2; V = [e + (u * math.cos(t) + w * math.sin(t)) * k for e, k in ((p, r), (q, r2)) for t in [2 * math.pi * i / n for i in range(n)]]
        s.add(m, V, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n))[::-1], tuple(range(n, 2 * n))], v)
    def ball(s, m, x, y, z, r, n=10, v=None, sx=1., sy=1., sz=1., a=0., b=math.pi):
        k = max(4, n // 2 + 1); pr = [(math.sin(a + (b - a) * i / k) * r, -math.cos(a + (b - a) * i / k) * r * sz) for i in range(k + 1)]; s.lathe(m, x, y, z, [(max(q, 1e-4), h) for q, h in pr], n, v, sx=sx, sy=sy)
    def poly(s, m, pts, v=None): s.add(m, pts, [tuple(range(len(pts)))], v)
    def slab(s, m, pts, t, v=None):
        """a flat shape with some thickness, pushed back along its own normal"""
        P = np.array(pts, float); nrm = np.cross(P[1] - P[0], P[2] - P[0]); nrm /= np.linalg.norm(nrm); k = len(P); V = np.vstack([P, P - nrm * t]); s.add(m, V, [tuple(range(k)), tuple(range(k, 2 * k))[::-1]] + [(i, k + i, k + (i + 1) % k, (i + 1) % k) for i in range(k)], v)
    # roofs
    def tiles(s, m, a, b, c, d, w=.075, l=.11, kind='barrel', lift=.012):
        """Covers the slope a-b (eaves, left to right seen from outside) up to d-c (ridge) with rows of real tiles."""
        a, b, c, d = (R3(*p) for p in (a, b, c, d)); H = np.linalg.norm((c + d) / 2 - (a + b) / 2); rows = max(2, round(H / l)); nrm = np.cross(b - a, (c + d) / 2 - (a + b) / 2); nrm /= np.linalg.norm(nrm); up = (c + d) / 2 - (a + b) / 2; up /= np.linalg.norm(up); al = (b - a) / np.linalg.norm(b - a); r = s.r; full = np.linalg.norm(b - a)
        s.poly(m, [a - nrm * .01, b - nrm * .01, c - nrm * .01, d - nrm * .01], .15)
        base = (a + b) / 2
        for j in range(rows):
            t0 = j / rows; p, q = a + (d - a) * t0, b + (c - b) * t0; hh = H / rows * 1.28; L0 = (p - base) @ al; L1 = (q - base) @ al; n = int(math.floor(full / w / 2) + 2)
            t1 = (j + 1) / rows; M0 = (a + (d - a) * t1 - base) @ al; M1 = (b + (c - b) * t1 - base) @ al
            for i in range(-n, n + 1):
                x = (i + (.5 if kind != 'barrel' and j % 2 else 0)) * w
                if x < min(L0, M0) + w * .1 if L0 <= M0 else x < L0 + w * .1: continue
                if x < (L0 + M0) / 2 - w * .1 or x > (L1 + M1) / 2 + w * .1: continue
                o = base + up * (H * t0) + al * (x + r.uniform(-.06, .06) * w) + nrm * (lift + r.uniform(0, .006)); v = min(1, max(0, r.gauss(.5, .22)))
                if kind == 'barrel':
                    k = 5; V = []; tw = r.uniform(-.05, .05)
                    for e, rr, lf in ((0, w * .56, .022), (hh, w * .46, .0)):
                        for z in range(k): th = math.pi * z / (k - 1); V.append(o + up * e + al * (math.cos(th) * rr + tw * e) + nrm * (math.sin(th) * rr * .95 + lf))
                    s.add(m, V, [(z + 1, z, k + z, k + z + 1) for z in range(k - 1)] + [tuple(range(k))], v)
                else:
                    ww = w * .47 * (r.uniform(.9, 1.05)); g = r.uniform(-.1, .1) * l; th = .016 if kind == 'slate' else .024; V = [o + al * x1 * ww + up * (y1 + (g if y1 == 0 else 0)) + nrm * z1 for z1 in (th, 0) for x1, y1 in ((-1, 0), (1, 0), (1, hh), (-1, hh))]; V = [q + nrm * (0.012 if i % 4 < 2 else 0) for i, q in enumerate(V)]
                    s.add(m, V, [(0, 1, 2, 3), (4, 5, 1, 0), (5, 6, 2, 1), (7, 4, 0, 3)], v)
    def ridge(s, m, p, q, r=.045, n=None):
        p, q = R3(*p), R3(*q); L = np.linalg.norm(q - p); n = n or max(2, int(L / .11))
        for i in range(n): a = p + (q - p) * (i / n); b = p + (q - p) * ((i + 1.15) / n); s.rod(m, a, b, r * 1.12, r * .95, 8, s.r.gauss(.5, .2))
    def gable(s, m, wall, x, y, z, a, b, h, over=.08, axis='x', kind='barrel', w=.075, l=.11, end=None, rid=None):
        """A ridged roof over an a x b block whose walls end at z. axis: which way the ridge runs. The triangle ends are filled with wall."""
        s.push((x, y, z), None if axis == 'x' else rot('z', math.pi / 2)); a, b = (a, b) if axis == 'x' else (b, a); A, B = a / 2 + over, b / 2; dz = h / B * over
        for sg in (1, -1):
            s.push(M=rot('z', 0 if sg == -1 else math.pi)); e0, e1, r1, r0 = (-A, -B - over, -dz), (A, -B - over, -dz), (A, 0, h), (-A, 0, h); s.tiles(m, e0, e1, r1, r0, w, l, kind); s.pop()
            if wall: s.poly(wall, [(sg * a / 2, -B * sg, -.01), (sg * a / 2, B * sg, -.01), (sg * a / 2, 0, h - .01)])
            if end:
                for q in (1, -1): s.beam(end, (sg * (A - .01), q * (B + over), -dz - .01), (sg * (A - .01), 0, h - .01), .035, .06)
        s.ridge(rid or m, (-A, 0, h + .015), (A, 0, h + .015)); s.pop()
    def hip(s, m, x, y, z, a, b, h, over=.1, kind='barrel', w=.075, l=.11, rid=None, cut=0.):
        """A roof sloping on all four sides. cut: the ridge's length, worked out if 0"""
        if a >= b: s.push((x, y, z)); A, B = a / 2 + over, b / 2 + over
        else: s.push((x, y, z), rot('z', math.pi / 2)); A, B = b / 2 + over, a / 2 + over
        k = cut / 2 if cut else max(0.0, A - B); c = [(-A, -B, 0), (A, -B, 0), (A, B, 0), (-A, B, 0)]; p, q = (-k, 0, h), (k, 0, h); e = 1e-3
        s.tiles(m, c[0], c[1], (k + e, 0, h), (-k - e, 0, h), w, l, kind); s.tiles(m, c[2], c[3], (-k - e, 0, h), (k + e, 0, h), w, l, kind); s.tiles(m, c[1], c[2], (k, e, h), (k, -e, h), w, l, kind); s.tiles(m, c[3], c[0], (-k, -e, h), (-k, e, h), w, l, kind)
        for i, t in ((0, p), (3, p), (1, q), (2, q)): s.ridge(rid or m, (c[i][0], c[i][1], .015), (t[0], t[1], h + .02), .038)
        if k > .02: s.ridge(rid or m, (-k, 0, h + .02), (k, 0, h + .02))
        s.pop()
    def cone(s, m, x, y, z, r, h, n=22, l=.1, kind='slate', w=.09, curve=0.):
        """a round pointed roof"""
        rows = max(3, int(math.hypot(r, h) / l)); s.lathe(m, x, y, z, [(r * (1 - i / 8) * (1 - curve * math.sin(math.pi * i / 8)) * .98 + .002, h * i / 8) for i in range(9)], n, .3)
        for j in range(rows):
            t0, t1 = j / rows, min(1, (j + 1.3) / rows); f = lambda t: r * (1 - t) * (1 - curve * math.sin(math.pi * t)); r0, r1 = f(t0), f(t1); k = max(5, int(2 * math.pi * r0 / w))
            for i in range(k):
                a = 2 * math.pi * (i + (j % 2) / 2) / k; da = math.pi / k * .93; g = s.r.uniform(-.008, .008); V = [(x + math.cos(a + e * da) * (q + o), y + math.sin(a + e * da) * (q + o), z + h * t + g) for q, t, o in ((r0, t0, .03), (r1, t1, .008)) for e in (-1, 1)]; V += [(x + math.cos(a + e * da) * (r0 + .008), y + math.sin(a + e * da) * (r0 + .008), z + h * t0 - .012) for e in (-1, 1)]; s.add(m, V, [(0, 1, 3, 2), (4, 5, 1, 0)], min(1, max(0, s.r.gauss(.5, .22))))
    # stonework
    def merlons(s, m, x, y, z, a, b, t=.09, h=.16, w=.14, gap=.1, cap=None, sides='nesw', low=.08):
        """battlements around a rectangle"""
        for sd, L, ox, oy, ax in (('e', b, a / 2 - t / 2, 0, 1), ('w', b, -a / 2 + t / 2, 0, 1), ('n', a, 0, b / 2 - t / 2, 0), ('s', a, 0, -b / 2 + t / 2, 0)):
            if sd not in sides: continue
            s.box(m, x + ox, y + oy, z, t if ax else L - (2 * t if 'e' in sides and 'n' in sides else 0), L if ax else t, low); n = max(2, round((L + gap) / (w + gap))); st = (L - w) / (n - 1); both = 'e' in sides and 'n' in sides
            for i in range(n):
                if both and not ax and i in (0, n - 1): continue  # the other two sides have the corners
                o = -L / 2 + w / 2 + st * i; q = (x + ox, y + oy + o) if ax else (x + ox + o, y + oy); d = (t, w) if ax else (w, t); hh = h + s.r.uniform(-.012, .012); s.box(m, *q, z + low, *d, hh - low, wob=.004)
                if cap: s.box(cap, *q, z + hh, d[0] + .035, d[1] + .035, .03, top=.8)
    def ringmerlons(s, m, x, y, z, r, n=10, t=.08, h=.16, cap=None):
        s.lathe(m, x, y, z, [(r, 0), (r, .08), (r - t, .08), (r - t, 0)], 24, cap=False)
        for i in range(n):
            a = 2 * math.pi * (i + .5) / n; s.push((x + math.cos(a) * (r - t / 2), y + math.sin(a) * (r - t / 2), z), rot('z', a)); s.box(m, 0, 0, .06, t, 2 * math.pi * r / n * .58, h - .06, wob=.004); cap and s.box(cap, 0, 0, h, t + .03, 2 * math.pi * r / n * .58 + .03, .03, top=.8); s.pop()
    def corbels(s, m, x, y, z, a, b, n=.13, d=.07, h=.12):
        """the little brackets that hold an overhang up"""
        for ax, L, o in ((1, b, a / 2), (0, a, b / 2)):
            k = max(2, round(L / n))
            for sg in (1, -1):
                for i in range(k): u = -L / 2 + L * (i + .5) / k; q = (x + sg * (o + d / 2), y + u) if ax else (x + u, y + sg * (o + d / 2)); s.box(m, *q, z - h, d if ax else .05, .05 if ax else d, h, top=1.)
    # things on walls. side: 'x' is the face that looks down-left on screen, 'y' the one down-right
    def face(s, x, y, z, side): s.push((x, y, z), np.array([[0, 0, 1.], [1, 0, 0], [0, 1, 0]]) if side == 'x' else np.array([[-1, 0, 0], [0, 0, 1.], [0, 1, 0]]) if side == 'y' else np.array([[0, 0, -1.], [-1, 0, 0], [0, 1, 0]]) if side == '-x' else np.array([[1, 0, 0], [0, 0, -1.], [0, 1, 0]])); return s
    # inside a face: first number is along the wall, second is up, third is out of the wall
    def arch(s, dark, trim, x, y, z, side, w, h, round=True, frame=.045, door=None, deep=.05):
        s.face(x, y, z, side); r = w / 2; k = 9; hh = h - r if round else h; P = [(-r, 0), (r, 0)] + ([(math.cos(math.pi * i / (k - 1)) * r, hh + math.sin(math.pi * i / (k - 1)) * r) for i in range(k)] if round else [(r, h), (-r, h)])
        s.poly(dark, [(a, b, .004) for a, b in P]); door and s.poly(door, [(a * .92, b * .97, .012) for a, b in P])
        if door:
            for i in range(-1, 2): s.box('iron', i * 0, 0, 0, .0001, .0001, .0001)
        if trim:
            for sg in (-1, 1):
                n = max(2, int(hh / .1))
                for i in range(n): s.box(trim, sg * (r + frame / 2), hh * (i + .5) / n, -.01, frame * (1.25 if i % 2 else .95), hh / n * .94, .045)
            if round:
                n = 9
                for i in range(n): a = math.pi * (i + .5) / n; s.push((math.cos(a) * (r + frame / 2), hh + math.sin(a) * (r + frame / 2), -.01), rot('z', a)); s.box(trim, 0, 0, 0, frame, math.pi * (r + frame) / n * .92, .05); s.pop()
            else: s.box(trim, 0, h + frame / 2, -.01, w + frame * 2.6, frame, .055)
        s.pop()
    def window(s, dark, frame, x, y, z, side, w, h, sill=True, shut=None, bars=False):
        s.face(x, y, z, side); s.box(dark, 0, h / 2, -.03, w, h, .034); f = .022
        for q in ((0, -f / 2, w + 2 * f, f), (0, h + f / 2, w + 2 * f, f), (-w / 2 - f / 2, h / 2, f, h), (w / 2 + f / 2, h / 2, f, h)): s.box(frame, q[0], q[1], 0, q[2], q[3], .022)
        if bars: s.box(frame, 0, h / 2, 0, .012, h, .012); s.box(frame, 0, h / 2, 0, w, .012, .012)
        if sill: s.box(frame, 0, -f * 1.4, 0, w + 4 * f, f, .05)
        if shut:
            for sg in (-1, 1): s.box(shut, sg * (w / 2 + w * .3), h / 2, .004, w * .5, h, .02)
        s.pop()
    def slit(s, dark, x, y, z, side, h=.14): s.face(x, y, z, side); s.box(dark, 0, h / 2, -.02, .025, h, .023); s.pop()
    def flag(s, team, trim, x, y, z, side, w=.13, h=.34):
        """a hanging banner with a swallow tail"""
        s.face(x, y, z, side); s.rod(trim, (-w * .65, 0, .03), (w * .65, 0, .03), .011); n = 6; V = []; F = []
        for i in range(n + 1): t = i / n; V += [(-w / 2, -h * t, .03 + math.sin(t * 5) * .008), (0, -h * t - (0 if i < n else -h * .16), .035 + math.sin(t * 5 + 1) * .01), (w / 2, -h * t, .03 + math.sin(t * 5 + 2) * .008)]
        for i in range(n): a = i * 3; F += [(a, a + 3, a + 4, a + 1), (a + 1, a + 4, a + 5, a + 2)]
        s.add(team, V, F); s.pop()
    def pole(s, team, wood, x, y, z, h=.8, w=.3, fh=.17, a=0.):
        s.rod(wood, (x, y, z), (x, y, z + h), .013, .01); n = 7; V = []; d = R3(-math.sin(a + math.pi / 4), math.cos(a + math.pi / 4), 0); q = R3(math.cos(a + math.pi / 4), math.sin(a + math.pi / 4), 0)
        for i in range(n + 1): t = i / n; o = R3(x, y, z + h - .02) + d * w * t + q * math.sin(t * 6) * .025 * t; V += [o - (0, 0, .02 * t), o - (0, 0, fh * (1 - t * .55))]
        s.add(team, V, [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(n)])
    def barrel(s, x, y, z=0, r=.055, h=.13):
        s.lathe('wood', x, y, z, [(r * .82, 0), (r, h * .5), (r * .82, h)], 10); [s.lathe('iron', x, y, z + h * t, [(r * k, 0), (r * k, .012)], 10) for t, k in ((.18, .96), (.74, .96))]
    def crate(s, x, y, z=0, a=.12): s.push((x, y, z), rot('z', s.r.uniform(-.3, .3))); s.box('plank', 0, 0, 0, a, a, a * .8); s.pop()
    def logs(s, x, y, z=0, n=4, L=.4, r=.035, ax='x'):
        for j in range(n):
            for i in range(n - j): o = (i - (n - j - 1) / 2) * r * 2; zz = z + r + j * r * 1.75; p, q = ((x - L / 2, y + o, zz), (x + L / 2, y + o, zz)) if ax == 'x' else ((x + o, y - L / 2, zz), (x + o, y + L / 2, zz)); s.rod('bark', p, q, r, None, 9); c = q if True else p; d = (.004, 0, 0) if ax == 'x' else (0, .004, 0); s.rod('cutwood', R3(*c), R3(*c) + d, r * .86, None, 9)
    def sack(s, x, y, z=0, r=.06): s.ball('cloth', x, y, z + r * .8, r, 9, sz=1.05); s.ball('cloth', x, y, z + r * 1.9, r * .3, 6)
    def ivy(s, x, y, z, side, w, h, n=260, m='leaf'):
        """leaves climbing a wall, thinning towards the top"""
        s.face(x, y, z, side); r = s.r; k = 5; col = [(r.uniform(-w / 2, w / 2), r.uniform(.55, 1) * h) for _ in range(k)]
        for _ in range(n):
            c, H = r.choice(col); t = r.random() ** 1.3; a = c + r.gauss(0, w * .13 * (1.25 - t)); b = t * H; q = r.uniform(.018, .034); s.push((a, b, r.uniform(.01, .06 * (1.2 - t))), rot('z', r.uniform(0, 6.3)) @ rot('x', r.uniform(-.8, .5)) @ rot('y', r.uniform(-.7, .7))); s.poly(m, [(-q, 0, 0), (0, -q * .8, .004), (q, 0, 0), (0, q * 1.1, .004)]); s.pop()
        s.pop()
    def bush(s, x, y, z=0, r=.18, n=420, m='leaf', sz=.8, q0=.02):
        s.ball('leafdark', x, y, z + r * sz * .75, r * .72, 9, sz=sz); g = s.r
        for _ in range(n):
            u, a = g.uniform(-.35, 1), g.uniform(0, 6.283); k = math.sqrt(1 - u * u); d = R3(k * math.cos(a), k * math.sin(a), u); p = R3(x, y, z + r * sz * .75) + d * (r, r, r * sz) * g.uniform(.72, 1.08); q = g.uniform(q0 * .8, q0 * 1.6); s.push(p, rot('z', a) @ rot('y', math.acos(u) + g.uniform(-.7, .7)) @ rot('z', g.uniform(0, 6))); s.poly(m, [(-q, 0, 0), (0, -q * .7, .005), (q, 0, 0), (0, q * .7, .005)]); s.pop()
    def build(s, name='obj'):
        obs = []
        for k, (V, F, A, _) in s.d.items():
            me = bpy.data.meshes.new(f'{name}-{k}'); V = np.vstack(V); me.from_pydata(V.tolist(), [], F); at = me.attributes.new('v', 'FLOAT', 'POINT'); at.data.foreach_set('value', np.concatenate(A).astype(np.float32)); me.materials.append(MATS[k]); k in s.smooth and me.shade_smooth(); me.update(); o = bpy.data.objects.new(me.name, me); bpy.context.scene.collection.objects.link(o); obs.append(o)
        return obs

# ---------- the photograph ----------
EL = math.radians(30); VIEW = R3(math.cos(EL) / math.sqrt(2), math.cos(EL) / math.sqrt(2), math.sin(EL)); RIGHT = R3(-1, 1, 0) / math.sqrt(2); UP = np.cross(VIEW, RIGHT)
SUN = R3(1, -.62, 1.05)  # from the left and a little in front, so shadows fall to the right
def lights(ground=(.20, .16, .10), snow=False):
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; n, l = w.node_tree.nodes, w.node_tree.links; n.clear(); o = n.new('ShaderNodeOutputWorld'); b = n.new('ShaderNodeBackground'); g = n.new('ShaderNodeNewGeometry'); x = n.new('ShaderNodeSeparateXYZ'); r = n.new('ShaderNodeValToRGB'); mr = n.new('ShaderNodeMapRange'); mr.inputs[1].default_value = -1; l.new(g.outputs['Incoming'], x.inputs[0]); neg = n.new('ShaderNodeMath'); neg.operation = 'MULTIPLY'; neg.inputs[1].default_value = -1; l.new(x.outputs[2], neg.inputs[0]); l.new(neg.outputs[0], mr.inputs[0]); l.new(mr.outputs[0], r.inputs[0]); e = r.color_ramp.elements; e[0].position = .46; e[0].color = (*ground, 1); e[1].position = .54; e[1].color = (.62, .72, .88, 1); l.new(r.outputs[0], b.inputs[0]); b.inputs[1].default_value = .85; l.new(b.outputs[0], o.inputs[0])
    L = bpy.data.lights.new('sun', 'SUN'); L.energy = 4.6; L.angle = math.radians(2.2); L.color = (1, .93, .80); ob = bpy.data.objects.new('sun', L); s.collection.objects.link(ob); import mathutils; ob.rotation_euler = mathutils.Vector(SUN).to_track_quat('Z', 'Y').to_euler()
def camera(cx, cy, W, H, scale=1.):
    """look so that the ground point (0,0) is at pixel (cx, cy) of a W x H picture"""
    import mathutils
    s = bpy.context.scene; c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.clip_end = 5000; ppu = PPU * scale; c.ortho_scale = max(W, H) / ppu; o = bpy.data.objects.new('c', c); s.collection.objects.link(o); s.camera = o; s.render.resolution_x, s.render.resolution_y = W, H
    p = RIGHT * ((W / 2 - cx) / ppu) + UP * ((cy - H / 2) / ppu) + VIEW * 60; o.location = p; o.rotation_euler = mathutils.Vector(VIEW).to_track_quat('Z', 'Y').to_euler(); return o
def shoot(path, spp=96, denoise=True):
    s = bpy.context.scene; s.cycles.samples = spp; s.cycles.use_denoising = denoise
    if denoise: s.cycles.denoiser = 'OPENIMAGEDENOISE'; s.cycles.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; s.cycles.denoising_prefilter = 'ACCURATE'
    s.render.filepath = path; bpy.ops.render.render(write_still=True)
def catcher(on=True):
    """a floor that only shows shadows"""
    me = bpy.data.meshes.new('floor'); q = 30; me.from_pydata([(-q, -q, 0), (q, -q, 0), (q, q, 0), (-q, q, 0)], [], [(0, 1, 2, 3)]); o = bpy.data.objects.new('floor', me); bpy.context.scene.collection.objects.link(o); m = mat('floor', tint=(.32, .28, .18)); me.materials.append(m); o.is_shadow_catcher = on; return o

def standard():
    """the materials most things share"""
    mat('wood', 'wood_planks_dirt', (.75, .58, .42), 1.6, .3, vary=.25, val=.95); mat('plank', 'weathered_planks', (.95, .72, .5), 1.4, .3, vary=.25); mat('timber', 'dark_wood', (1.0, .8, .62), 1.5, .2, vary=.2, val=1.15); mat('bark', 'bark_brown_02', (1, .85, .7), 2.5, .5, vary=.2); mat('cutwood', tint=(.62, .44, .25), vary=.2)
    mat('iron', tint=(.16, .16, .17), rough=.45, metal=.7); mat('gold', tint=(.85, .56, .16), rough=.35, metal=.9); mat('dark', tint=(.018, .014, .012)); mat('cloth', tint=(.55, .47, .34), vary=.2); mat('straw', 'thatch_roof_angled', (1.9, 1.35, .7), 1.6, .4, vary=.2, val=1.35)
    mat('team', tint=(.62, .62, .62), team=1., rough=.9, vary=.1); mat('leaf', tint=(.10, .20, .035), leaf=True, vary=.55); mat('leafdark', tint=(.03, .06, .015)); mat('soil', 'brown_mud_leaves_01', (1, .9, .8), .7, .4); mat('grey', 'medieval_blocks_05', (1, .97, .9), 1.1, .5, vary=.1)
