"""Trees, rocks, mines, farms, neutral villages, building sites and ruins. usage: python world.py [name ...]   (writes OUT/world/*)"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from buildings import *
import mathutils
def model(name):
    """downloads a scanned model from Poly Haven and gives its parts, centred and standing on the ground"""
    d = f'{RAW}/m_{name}'; os.makedirs(d, exist_ok=True); g = f'{d}/{name}.gltf'
    if not os.path.exists(g):
        q = json.load(urllib.request.urlopen(urllib.request.Request('https://api.polyhaven.com/files/' + name, headers={'User-Agent': 'game-art-script'})))['gltf']['1k']['gltf']
        for k, v in q['include'].items(): os.makedirs(os.path.dirname(f'{d}/{k}'), exist_ok=True); fetch(v['url'], f'{d}/{k}')
        fetch(q['url'], g)
    was = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=g); obs = [o for o in bpy.data.objects if o not in was]; ms = [o for o in obs if o.type == 'MESH']; bpy.context.view_layer.update(); return ms, obs
CACHE = {}
def load(name, pick=None):
    """the model as one mesh datablock"""
    key = (name, pick)
    if key in CACHE: return CACHE[key]
    ms, obs = model(name); ms.sort(key=lambda o: o.name); use = ms if pick is None else [ms[pick % len(ms)]]
    for o in use: o.data = o.data.copy(); o.data.transform(o.matrix_world)
    P = np.vstack([np.array([v.co[:] for v in o.data.vertices]) for o in use]); lo, hi = P.min(0), P.max(0); c = mathutils.Vector(((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, lo[2])); base = P[P[:, 2] < lo[2] + (hi[2] - lo[2]) * .04]
    if name.endswith('tree_01') or 'tree' in name and len(base): c = mathutils.Vector((base[:, 0].mean(), base[:, 1].mean(), lo[2]))
    me = []
    for o in use: o.data.transform(mathutils.Matrix.Translation(-c)); me.append(o.data); [setattr(m, 'surface_render_method', 'DITHERED') for m in o.data.materials if m]
    for o in obs: bpy.data.objects.remove(o)
    CACHE[key] = (me, float(hi[2] - lo[2]), float(max(hi[0] - lo[0], hi[1] - lo[1]))); return CACHE[key]
def tinted(me, how):
    """the same mesh with its materials recoloured: how = (multiply colour, snow 0-1)"""
    out = me.copy(); out.materials.clear()
    for m in me.materials:
        k = f'{m.name}|{how}'
        if k not in bpy.data.materials:
            n = m.copy(); n.name = k; t = n.node_tree; p = next(x for x in t.nodes if x.type == 'BSDF_PRINCIPLED'); i = p.inputs['Base Color']; mx = t.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; mx.inputs[7].default_value = (*how[0], 1)
            if i.links: t.links.new(i.links[0].from_socket, mx.inputs[6])
            else: mx.inputs[6].default_value = i.default_value
            col = mx.outputs[2]
            if how[1]: g = t.nodes.new('ShaderNodeNewGeometry'); s = t.nodes.new('ShaderNodeSeparateXYZ'); t.links.new(g.outputs['Normal'], s.inputs[0]); r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .55 - how[1] * .75; r.inputs[2].default_value = .85 - how[1] * .55; t.links.new(s.outputs[2], r.inputs[0]); w = t.nodes.new('ShaderNodeMix'); w.data_type = 'RGBA'; t.links.new(r.outputs[0], w.inputs[0]); t.links.new(col, w.inputs[6]); w.inputs[7].default_value = (.85, .89, .95, 1); col = w.outputs[2]
            t.links.new(col, i); p.inputs['Specular IOR Level'].default_value = .2; m2 = n
        out.materials.append(bpy.data.materials[k])
    return out
class Scene:
    """scanned models and home-made shapes together"""
    def __init__(s, seed): s.m = Mesh(seed); s.r = s.m.r; s.obs = []; s.P = []
    def put(s, name, x=0, y=0, z=0, h=None, w=None, a=0., pick=None, how=((1, 1, 1), 0), tilt=0.):
        me, H0, W0 = load(name, pick); k = h / H0 if h else w / W0; M = mathutils.Matrix.Translation((x, y, z)) @ mathutils.Matrix.Rotation(a, 4, 'Z') @ mathutils.Matrix.Rotation(tilt, 4, 'X') @ mathutils.Matrix.Scale(k, 4)
        for q in me: o = bpy.data.objects.new('p', tinted(q, how)); o.matrix_world = M; bpy.context.scene.collection.objects.link(o); s.obs.append(o); V = np.array([v.co[:] for v in q.vertices]); V = V[:: max(1, len(V) // 20000)]; s.P.append(V @ np.array(M.to_3x3()).T + np.array(M.translation))
def snap(name, f, seed=3, spp=80, shadow=True, trim=True):
    s = Scene(seed); f(s); obs = s.obs + s.m.build(); P = np.vstack(s.P + [np.vstack(e[0]) for e in s.m.d.values()]); q = SUN / SUN[2]; Z = P - P[:, 2:3] * q; f2 = lambda A: (A @ RIGHT * PPU, -(A @ UP) * PPU); (x, y), (sx, sy) = f2(P), f2(Z); m = 5; x0, x1, y0, y1 = math.floor(x.min()) - m, math.ceil(x.max()) + m, math.floor(y.min()) - m, math.ceil(y.max()) + m; W, H = x1 - x0, y1 - y0; out = f'{OUT}/world'; os.makedirs(out, exist_ok=True); info = {'w': W, 'h': H, 'cx': -x0, 'cy': -y0}
    c = camera(-x0, -y0, W, H); mode(0); shoot(f'{out}/{name}.png', spp)
    if name.startswith(('village', 'pgate')): mode(1); shoot(f'{out}/{name}.m.png', 12, False); mode(0)
    bpy.data.objects.remove(c)
    if shadow:
        for o in obs: o.visible_camera = False
        fl = catcher(True); X0, X1 = min(math.floor(sx.min()), x0) - 14, max(math.ceil(sx.max()), x1) + 14; Y0, Y1 = min(math.floor(sy.min()), y0) - 8, max(math.ceil(sy.max()), y1) + 14; W, H = (X1 - X0) // 2, (Y1 - Y0) // 2; c = camera(-X0 / 2, -Y0 / 2, W, H, .5); shoot(f'{out}/{name}.s.png', 24); info.update(sw=W, sh=H, sx=-X0 // 2, sy=-Y0 // 2); bpy.data.objects.remove(c); bpy.data.objects.remove(fl)
    for o in obs: me = o.data; bpy.data.objects.remove(o); bpy.data.meshes.remove(me)
    json.dump(info, open(f'{out}/{name}.json', 'w')); print('made', name, info['w'], info['h'], flush=True)

def palm(s, h, lean, seed):
    r = random.Random(seed); q = R3(0, 0, 0); a = r.uniform(0, 6.3); d = R3(cos(a) * lean, sin(a) * lean, 1); d /= np.linalg.norm(d); n = 12
    for i in range(n): e = q + d * h / n; s.m.rod('palmbark', q, e, .055 - .002 * i + .008, .045 - .002 * i, 9); d = d + R3(-cos(a), -sin(a), 0) * lean * .06; d /= np.linalg.norm(d); q = e
    for i in range(17):
        b = 2 * pi * i / 17 * 2.4 + r.uniform(-.2, .2); up = r.uniform(-.1, 1.0); p = q; v = R3(cos(b), sin(b), up); v /= np.linalg.norm(v); L = r.uniform(.55, .72); k = 9
        for j in range(k):
            e = p + v * L / k; sd = np.cross(v, (0, 0, 1.)); sd /= max(1e-6, np.linalg.norm(sd)); s.m.rod('palmleaf', p, e, .008, .007, 4); w = .15 * sin(pi * (j + .8) / (k + .6)) + .02
            for z in range(3):
                o = p + v * L / k * z / 3
                for g in (-1, 1): t = o + sd * g * w + v * .07 - R3(0, 0, .05 + .03 * r.random()); s.m.poly('palmleaf', [o, o + v * .024, t] if g > 0 else [o + v * .024, o, t], r.random())
            v = v - R3(0, 0, .16); v /= np.linalg.norm(v); p = e
    [s.m.ball('brown2', q[0] + r.uniform(-.06, .06), q[1] + r.uniform(-.06, .06), q[2] - .05, .032, 7) for _ in range(5)]
def broad(s, seed, h=1.7, w=.62, m='leaf', bark='barkpale', dense=1.):
    """a leafy tree grown from the trunk up: branches, then clumps of leaves on their ends"""
    r = random.Random(seed); ends = []
    def grow(p, d, L, R, k):
        n = 4
        for i in range(n): d = d + R3(r.gauss(0, .09), r.gauss(0, .09), .03); d /= np.linalg.norm(d); e = p + d * L / n; s.m.rod(bark, p, e, R * (1 - .5 * i / n), R * (1 - .5 * (i + 1) / n), 7 if k < 2 else 5); p = e
        if k >= 3: ends.append(p); return
        if k >= 2: ends.append(p)
        b0 = r.uniform(0, 6.3); c = r.choice((3, 4)) if k == 0 else r.choice((2, 3))
        for i in range(c): b = b0 + 2 * pi * i / c + r.uniform(-.4, .4); u = d * r.uniform(.55, .9) + R3(cos(b), sin(b), .15) * r.uniform(.6, .95) * w * 1.35; grow(p, u / np.linalg.norm(u), L * r.uniform(.55, .75), R * .55, k + 1)
    grow(R3(0, 0, -.02), R3(r.gauss(0, .06), r.gauss(0, .06), 1), h * .36, .06, 0); full = m != 'leafdry'
    if full: ends += [R3(cos(a) * q, sin(a) * q, z) for a, q, z in ((r.uniform(0, 6.3), r.uniform(.05, .34) * w / .6, h * r.uniform(.42, .86)) for _ in range(16))]
    for e in ends:
        cr = r.uniform(.16, .27) * w / .6 * (1 if full else .8); g = r.uniform(.15, .85)
        for _ in range(int((190 if full else 130) * dense)):
            u, a = r.uniform(-.75, 1), r.uniform(0, 6.283); q = math.sqrt(1 - u * u); d = R3(q * cos(a), q * sin(a), u); p = e + d * cr * r.uniform(.3, 1.05) * R3(1.15, 1.15, .85); z = r.uniform(.017, .031); s.m.push(p, rot('z', a) @ rot('y', math.acos(max(-1, min(1, u))) + r.uniform(-.9, .9)) @ rot('z', r.uniform(0, 6))); s.m.poly(m, [(-z, 0, 0), (0, -z * .75, .004), (z, 0, 0), (0, z * .75, .004)], min(1, max(0, g * .5 + .5 * r.random() + .12 * u))); s.m.pop()
def fir(s, seed, h=1.8, snow=False):
    r = random.Random(seed); s.m.rod('bark', (0, 0, -.02), (0, 0, h * .97), .05, .008, 8); n = 19
    for i in range(n):
        t = i / n; z = h * (.11 + .87 * t); R = .50 * (1 - t) ** .85 + .035; k = int(8 + 9 * (1 - t))
        for j in range(k):
            a = 2 * pi * (j + r.random()) / k; L = R * r.uniform(.8, 1.1); d = R3(cos(a), sin(a), -.22 - .2 * (1 - t)); p = R3(0, 0, z); e = p + d * L; s.m.rod('bark', p, e, .008, .003, 4); sd = R3(-sin(a), cos(a), 0)
            for q in range(max(3, int(L / .032))):
                u = (q + .6) / max(3, int(L / .032)); o = p + d * L * u; w = (.085 * (1.15 - u) + .025)
                for g in (-1, 1): e2 = o + sd * g * w + d * .055 - R3(0, 0, .022 + r.random() * .02); s.m.poly('needle', [o - d * .013, o + d * .016, e2] if g > 0 else [o + d * .016, o - d * .013, e2], r.random())
                if snow and r.random() < .75: s.m.poly('snow', [o - sd * w * .55 + R3(0, 0, .012), o + d * .02 - sd * w * .1 + R3(0, 0, .016), o + sd * w * .55 + R3(0, 0, .012), o + d * .055 + R3(0, 0, .008)], .7)
def heap(s, kind, seed):
    """a mine: boulders, with metal showing if it is gold"""
    r = random.Random(seed); how = {'gold': ((.95, .78, .52), 0), 'stone': ((1.15, 1.17, 1.2), 0)}[kind]
    for i, (x, y, w) in enumerate(((-.12, -.12, .76), (.24, .14, .58), (-.14, .32, .44), (.32, -.24, .4))): s.put(f'namaqualand_boulder_0{2 + (seed + i) % 5}', x + r.uniform(-.05, .05), y + r.uniform(-.05, .05), -.04, w=w, a=r.uniform(0, 6), how=how)
    for i in range(26 if kind == 'gold' else 12):
        a, q = r.uniform(-.7, 2.2), r.uniform(.22, .46); z = max(0, .30 - q * .55) + r.uniform(-.02, .05); s.m.push((cos(a) * q, sin(a) * q, max(0, z if i % 2 else 0)), rot('z', r.uniform(0, 6)) @ rot('x', r.uniform(-.5, .5))); w = r.uniform(.03, .075); s.m.box('nugget' if kind == 'gold' else 'pale', 0, 0, 0, w * 1.4, w, w, top=.6, wob=w * .25); s.m.pop()
def berry(s, seed): 
    r = random.Random(seed); s.m.bush(-.05, -.05, 0, .34, 900, 'leaf', .85, .021); s.m.bush(.22, .2, 0, .2, 380, 'leaf', .85, .02)
    for _ in range(75): a, u = r.uniform(0, 6.28), r.uniform(0, 1); q = math.sqrt(1 - u * u); s.m.ball('berry', -.05 + cos(a) * q * .345, -.05 + sin(a) * q * .345, .22 + u * .29, .017, 5)
def crag(s, seed):
    r = random.Random(seed); c = seed % 4; big = [1.7, 1.45, 1.9, 1.5][c]; s.put(['boulder_01', 'namaqualand_boulder_04', 'namaqualand_boulder_06', 'namaqualand_boulder_02'][c], 0, 0, -.1, w=big, a=r.uniform(0, 6.3), how=((1.0, .97, .92), 0))
    for i in range(7): a = r.uniform(0, 6.3); q = big * r.uniform(.42, .56); s.put(f'namaqualand_boulder_0{2 + (seed + i) % 5}', cos(a) * q, sin(a) * q, -.05, w=r.uniform(.3, .7), a=r.uniform(0, 6), how=((1.0, .97, .92), 0))
    if seed % 2: s.m.bush(.55, .6, 0, .2, 380)
def farm(s, stage):
    r = s.r; s.m.box('soil', 0, 0, -.05, 2.86, 2.86, .06); n = 11
    for i in range(n):
        y = -1.32 + 2.64 * i / (n - 1); s.m.lathe('soil', 0, 0, 0, [(.001, 0), (.001, .001)], 3); s.m.push((0, y, -.015), rot('x', 0)); s.m.rod('soil', (-1.38, 0, 0), (1.38, 0, 0), .075, .075, 8); s.m.pop()
        if stage:
            for j in range(58):
                x = -1.36 + 2.72 * (j + r.random() * .7) / 58; m = 'crop' if stage == 1 else 'wheat'; hh = r.uniform(.07, .12) if stage == 1 else r.uniform(.15, .23)
                for q in range(3): a = r.uniform(0, 6.3); dx, dy = cos(a) * .035, sin(a) * .035; s.m.poly(m, [(x - dy * .3, y + dx * .3, .04), (x + dy * .3, y - dx * .3, .04), (x + dx, y + dy, .04 + hh)], r.random()); stage == 2 and s.m.rod('wheat', (x + dx, y + dy, .02 + hh), (x + dx * 1.35, y + dy * 1.35, .07 + hh), .011, .003, 4)
def hamlet(s, kind):
    S = HS; m = s.m; block(m, S, -.6, -.55, 1.25, .95, .55, axis='x', door='x', band=False, frame=False); block(m, S, -.75, .75, .85, .9, .5, axis='y', wins='x', door='x', band=False, frame=False); m.pole('team', 'timber', .55, .15, 0, 1.7, .5, .3); m.lathe('base', .55, .15, 0, [(.2, 0), (.17, .1), (.05, .12)], 12); fence(m, (-.2, 1.3), (1.2, 1.3)); fence(m, (1.3, .1), (1.3, 1.2)); fence(m, (.3, -1.3), (1.3, -1.3))
    if kind == 'food': [m.lathe('straw', x, y, 0, [(.24, 0), (.27, .15), (.17, .32), (.01, .42)], 14) for x, y in ((.75, .85), (.35, 1.0))]; [m.sack(.7 + .13 * i, -.75 + .1 * (i % 2)) for i in range(4)]
    if kind == 'wood': m.logs(.7, .8, n=4, L=.8, r=.05); m.logs(.75, -.75, n=3, L=.7, r=.05)
    if kind == 'gold': [m.crate(.55 + .17 * i, .85 + .1 * (i % 2)) for i in range(3)]; [m.push((.75 + .2 * i, -.75, 0)) or m.box('wood', 0, 0, 0, .17, .25, .12) or m.box('nugget', 0, 0, .1, .13, .2, .05, wob=.015) or m.pop() for i in range(2)]
    if kind == 'stone': [s.put(f'namaqualand_boulder_0{2 + i}', x, y, -.02, w=.4, a=i, how=((1.15, 1.17, 1.2), 0)) for i, (x, y) in enumerate(((.7, .8), (.95, .5), (.8, -.8)))]; [m.box('trim', .5 + .15 * i, 1.0, 0, .13, .2, .1) for i in range(3)]
def site(s, n):
    m = s.m; r = m.r; a = n / 2 - .15; [m.box('timber', x * a, y * a, 0, .06, .06, .34) for x in (-1, 1) for y in (-1, 1)]; [m.rod('string', p, q, .008) for p, q in (((-a, -a, .28), (a, -a, .28)), ((a, -a, .28), (a, a, .28)), ((a, a, .28), (-a, a, .28)), ((-a, a, .28), (-a, -a, .28)))]
    for i in range(int(6 * n)): e = r.choice('xy'); v = r.uniform(-a, a) * .85; w = a * .82; p = (w, v) if e == 'x' else (v, w); m.push((*p, 0), rot('z', r.uniform(-.2, .2))); m.box('trim', 0, 0, 0, .14, .14, .09, wob=.01); m.pop()
    if n > 1: m.logs(-a * .3, a * .3, n=3, L=.55, r=.04); m.push((a * .4, -a * .4, 0)); [m.box('trim', .13 * (i % 3) - .13, .13 * (i // 3) - .06, 0, .12, .12, .08 + .08 * (i % 2)) for i in range(6)]; m.pop(); [m.box('plank', a * .1, -a * .6 + .0 * i, .03 * i, .5, .12, .026) for i in range(4)]
    if n > 2:
        for x in (-a * .7, a * .7): m.rod('timber', (x, -a * .7, 0), (x, -a * .7, .95), .025); m.rod('timber', (x, a * .1, 0), (x, a * .1, .95), .025); m.rod('timber', (x, -a * .7, .55), (x, a * .1, .55), .018); m.rod('timber', (x, -a * .7, .9), (x, a * .1, .9), .018)
        m.box('plank', -a * .7, -a * .3, .56, .22, a * .85, .025); m.box('plank', a * .7, -a * .3, .56, .22, a * .85, .025)
def ruin(s, n):
    m = s.m; r = m.r; a = n / 2 - .2
    for i in range(int(26 * n * n ** .5)): x, y = r.gauss(0, a * .5), r.gauss(0, a * .5); w = r.uniform(.05, .17); m.push((max(-a, min(a, x)), max(-a, min(a, y)), r.uniform(-.02, .03 + .12 * max(0, 1 - math.hypot(x, y) / a))), rot('z', r.uniform(0, 6)) @ rot('x', r.uniform(-.6, .6))); m.box(r.choice(['trim', 'soot', 'soot', 'grey']), 0, 0, 0, w * 1.3, w, w * .8, wob=.02); m.pop()
    for i in range(int(4 * n)): x, y, b = r.uniform(-a, a) * .7, r.uniform(-a, a) * .7, r.uniform(0, 3.1); L = r.uniform(.2, .5) * n ** .5; m.rod('soot', (x, y, .05), (x + cos(b) * L, y + sin(b) * L, r.uniform(.08, .4)), .035, .028, 6)
def tuft(s, seed, m='crop', n=70, h=.16, w=.2):
    r = random.Random(seed)
    for _ in range(n): x, y = r.gauss(0, w * .5), r.gauss(0, w * .5); a = r.uniform(0, 6.3); k = h * r.uniform(.5, 1.1); dx, dy = cos(a), sin(a); s.m.poly(m, [(x - dy * .008, y + dx * .008, 0), (x + dy * .008, y - dx * .008, 0), (x + dx * k * .45, y + dy * k * .45, k)], r.random())
def flowers(s, seed, m): tuft(s, seed, 'crop', 40, .1, .3); r = random.Random(seed); [s.m.ball(m, r.gauss(0, .15), r.gauss(0, .15), r.uniform(.07, .13), .018, 5, sz=.6) for _ in range(16)]
W_ = {}
for i in range(4): W_[f'oak{i}'] = lambda s, i=i: broad(s, 11 + i * 7, (1.75, 1.95, 1.6, 1.85)[i], (.62, .55, .72, .6)[i], ('leaf', 'leaf2', 'leaf', 'leaf3')[i], ('bark', 'barkpale', 'bark', 'barkpale')[i])
for i in range(3): W_[f'fir{i}'] = lambda s, i=i: fir(s, 5 + i, (1.85, 1.6, 2.05)[i]); W_[f'snowfir{i}'] = lambda s, i=i: fir(s, 5 + i, (1.85, 1.6, 2.05)[i], True); W_[f'palm{i}'] = lambda s, i=i: palm(s, (1.35, 1.1, 1.55)[i], (.18, .3, .12)[i], 3 + i); W_[f'dry{i}'] = lambda s, i=i: broad(s, 31 + i * 5, (1.3, 1.45, 1.2)[i], (1.0, .9, 1.1)[i], 'leafdry', 'bark', .75); W_[f'autumn{i}'] = lambda s, i=i: broad(s, 51 + i * 5, (1.75, 1.6, 1.9)[i], .62, ('leafred', 'leafgold', 'leafred')[i], 'barkpale')
for i in range(3): W_[f'gold{i}'] = lambda s, i=i: heap(s, 'gold', i); W_[f'stone{i}'] = lambda s, i=i: heap(s, 'stone', i + 1)
for i in range(2): W_[f'berry{i}'] = lambda s, i=i: berry(s, i + 1)
for i in range(4): W_[f'crag{i}'] = lambda s, i=i: crag(s, i); W_[f'rock{i}'] = lambda s, i=i: [s.put(f'namaqualand_boulder_0{2 + (i + j) % 5}', (0, .22, -.1)[j], (0, .1, .2)[j], -.02, w=(.36, .2, .15)[j], a=i + j * 2.) for j in range(3)] and None
for i in range(3): W_[f'farm{i}'] = lambda s, i=i: farm(s, i); W_[f'grass{i}'] = lambda s, i=i: tuft(s, i, ('crop', 'crop', 'wheat')[i])
W_['stump'] = lambda s: (s.m.cyl('bark', 0, 0, 0, .075, .13, 10), s.m.cyl('cutwood', 0, 0, .13, .066, .004, 10)); W_['flowers0'] = lambda s: flowers(s, 2, 'petal'); W_['flowers1'] = lambda s: flowers(s, 3, 'petal2'); W_['reeds'] = lambda s: tuft(s, 9, 'crop', 90, .42, .3)
for k in ('food', 'wood', 'gold', 'stone'): W_['village_' + k] = lambda s, k=k: hamlet(s, k)
for n in range(1, 6): W_[f'site{n}'] = lambda s, n=n: site(s, n); W_[f'ruin{n}'] = lambda s, n=n: ruin(s, n)
W_['relic'] = lambda s: (s.m.box('wood', 0, 0, 0, .3, .2, .05), s.m.box('nugget', 0, 0, .05, .24, .15, .13), s.m.gable('nugget', 'nugget', 0, 0, .18, .24, .15, .1, .01, 'x', 'slate', .05, .05), s.m.rod('nugget', (0, 0, .27), (0, 0, .4), .012), s.m.rod('nugget', (0, -.04, .35), (0, .04, .35), .01))
W_['shrub0'] = lambda s: s.m.bush(0, 0, 0, .26, 620, 'leaf', .8); W_['shrub1'] = lambda s: s.m.bush(0, 0, 0, .22, 460, 'leafdry', .7); W_['snowrock0'] = lambda s: s.put('namaqualand_boulder_03', 0, 0, -.02, w=.4, how=((1, 1, 1), 1)); W_['sails'] = None; del W_['sails']
for i in range(4): W_[f'snowcrag{i}'] = lambda s, i=i: [s.put(['boulder_01', 'namaqualand_boulder_04', 'namaqualand_boulder_06', 'namaqualand_boulder_02'][i], 0, 0, -.1, w=(1.7, 1.45, 1.9, 1.5)[i], a=i * 1.3, how=((1, 1, 1), 1))] + [s.put(f'namaqualand_boulder_0{2 + (i + j) % 5}', cos(j * 1.1) * .8, sin(j * 1.1) * .8, -.05, w=.3 + .07 * j, a=j, how=((1, 1, 1), 1)) for j in range(6)] and None
def palisade(s, n=None, gate=None):
    m = s.m; r = random.Random(5)
    def log(x, y, h=.62): m.rod('barkcut', (x, y, 0), (x, y, h), .06, .055, 8, r.random()); m.rod('cutwood', (x, y, h), (x, y, h + .11), .055, .004, 8, r.random())
    if gate:
        ax, op = gate; m.push(M=np.eye(3) if ax == 'y' else np.array([[0, 1, 0], [1, 0, 0], [0, 0, 1.]])); [log(0, y, .95) for y in (-1.44, -1.32, -.80, .80, 1.32, 1.44)]; [log(0, y) for y in (-1.2, -1.08, -.95, 1.2, 1.08, .95)]; m.beam('timber', (0, -.9, .98), (0, .9, .98), .1); m.slab('team', [(.06, -.22, .98), (.06, .22, .98), (.06, .22, .74), (.06, -.22, .74)], .01)
        if op: [m.box('plank', -.3, q * .7, .03, .6, .05, .72) for q in (1, -1)]
        else: [m.box('plank', 0, q * .38, .03, .07, .72, .78) for q in (1, -1)]; [m.box('timber', .045, 0, z, .03, 1.42, .06) for z in (.2, .6)]
        m.pop(); return
    if n is None: log(0, 0, .78); log(.07, .07, .7); return
    x, y = [(1, 0), (1, 1), (0, 1), (-1, 1), (-1, 0), (-1, -1), (0, -1), (1, -1)][n]; k = 4 if n % 2 == 0 else 6; [log(x * .5 * (i + .6) / k, y * .5 * (i + .6) / k, .6 + r.uniform(-.04, .06)) for i in range(k)]; m.beam('timber', (0, 0, .42), (x * .5, y * .5, .42), .04)
W_['ppost'] = lambda s: palisade(s); [W_.__setitem__(f'pal{d}', lambda s, d=d: palisade(s, d)) for d in range(8)]; [W_.__setitem__(f'pgate{a}{o}', lambda s, a=a, o=o: palisade(s, gate=(a, o))) for a in 'xy' for o in (0, 1)]
if __name__ == '__main__':
    reset(); HS = style('west'); extras(); MATS.pop('wall'); mat('wall', 'raw_plank_wall', (1.0, .84, .66), .9, .4, vary=.1, grime=.3); lights(); K = lambda n, c, **k: mat(n, tint=c, **k)
    # the walls above were made with the name 'wall' already taken, so point it at the new one
    K('leaf2', (.15, .24, .04), leaf=True, vary=.5); K('leaf3', (.085, .17, .035), leaf=True, vary=.5); K('leafdry', (.23, .22, .06), leaf=True, vary=.45); K('leafred', (.42, .10, .02), leaf=True, vary=.5); K('leafgold', (.52, .28, .03), leaf=True, vary=.45); K('needle', (.035, .085, .035), leaf=True, vary=.5); K('snow', (.82, .87, .95)); K('palmleaf', (.12, .22, .035), leaf=True, vary=.4); K('brown2', (.18, .09, .03)); K('nugget', (.95, .60, .11), rough=.3, metal=.85, vary=.2); K('pale', (.52, .53, .54), vary=.3); K('berry', (.55, .02, .06), rough=.35); K('petal', (.75, .60, .08)); K('petal2', (.60, .12, .30)); K('string', (.7, .62, .45)); K('soot', (.06, .05, .045), vary=.4); mat('palmbark', 'palm_tree_bark', (1.1, .9, .7), 2, .5); mat('barkpale', 'bark_platanus', (1.05, 1.0, .9), 2, .4); mat('barkcut', 'bark_brown_02', (1.35, 1.1, .85), 2.5, .4, vary=.25)
    for k in sys.argv[1:] or list(W_): snap(k, W_[k])
