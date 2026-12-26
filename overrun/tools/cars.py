"""Makes the cars ready for the game: each is split into paint, trim (cabin, grilles, lights) and glass, given soft shade in its creases, and written at three levels of detail.
usage: python cars.py KEY OUT_DIR   (sources in $CARS: see LICENSES.md for where each came from)"""
import bpy, sys, os, math, json, numpy as np
from PIL import Image
SRC = os.environ['CARS']; key, out = sys.argv[-2:]; os.makedirs(out, exist_ok=True); SR = os.environ.get('STUNT', '')
# Game frame: x left, y up, z forward, origin on the ground midway between the axles.
C = {
 'brannock': dict(kind='mu'), 'falke': dict(kind='og', k='XZ', front=(.80, -.53, 1.54), rear=(.80, -.52, -1.15), r=(.33, .33), rim=.262, w=(.27, .29)),
 'sorano': dict(kind='og', k='LF', front=(.86, -.36, 1.145), rear=(.86, -.36, -1.33), r=(.345, .355), rim=.292, w=(.28, .31)),
 'goblin': dict(kind='og', k='YG', front=(.80, -.42, 1.15), rear=(.80, -.41, -1.25), r=(.335, .352), rim=.27, w=(.27, .33)),
 'cumbre': dict(kind='og', k='SZ', front=(.74, -.16, 1.16), rear=(.73, -.15, -1.16), r=(.325, .345), rim=.24, w=(.28, .33)),
 'vela': dict(kind='vela'),
 # from here on: `turn` is for models that came upside down and sideways, `drop` takes pieces off (a, b: the corners of a piece), `badge` covers a maker's emblem with a plain one of ours
 'pepper': dict(kind='og', helm=(.366, .93, .372, .33), k='HI', turn=1, front=(.80, -.29, 1.275), rear=(.80, -.29, -1.275), r=(.31, .31), rim=.225, w=(.22, .22), drop=lambda m, a, b: 'body' in m and a[2] < -1.9 and a[1] > .5 or a[2] < -1.4 and b[1] > .56 and abs(a[0] + b[0]) < .1 and b[0] - a[0] > 1.0 and a[1] > .5 or .7 < a[1] and b[2] < .45 and a[2] > -.2 and -.3 < a[0] and b[0] < .3, badge=((0, None, 1, .07), (0, None, -1, .088))),
 'linnet': dict(kind='og', helm=(.394, .798, .473, .435), k='S8', turn=1, front=(.78, -.445, 1.267), rear=(.78, -.445, -1.336), r=(.325, .325), rim=.235, w=(.235, .235), badge=((0, None, 1, .06), (0, None, -1, .05))),
 'skov': dict(kind='og', helm=(.314, .87, .424, .25), k='FN', turn=1, front=(.74, -.36, 1.38), rear=(.74, -.36, -1.22), r=(.32, .32), rim=.225, w=(.235, .235)),
 'varg': dict(kind='og', helm=(.347, .80, .48, .55), k='ES', turn=1, front=(.745, -.33, 1.43), rear=(.745, -.33, -1.21), r=(.325, .325), rim=.232, w=(.24, .24)),
 'moor': dict(kind='og', k='LK4', front=(.80, -.42, 1.3), rear=(.80, -.42, -1.23), r=(.41, .41), rim=.235, w=(.28, .28)),
 'drover': dict(kind='og', helm=(.443, 1.106, .292, .435), k='FR4', front=(.84, -.16, 1.3), rear=(.84, -.16, -1.2), r=(.41, .41), rim=.225, w=(.29, .29)),
 'bertil': dict(kind='og', helm=(.391, 1.699, 1.121, .36), k='OT', front=(.86, -.25, 1.26), rear=(.86, -.25, -2.56), r=(.48, .48), rim=.29, w=(.24, .24), dual=.27),
 **{k: dict(kind='forms') for k in ('pip', 'wasp', 'needle', 'carrier', 'zip', 'lancet', 'decima', 'aurel')},
}[key]
parts = []  # dict(cls, P, N, U, I, col, mat): col is colour, mat is (roughness, metal, kind of light, 0)
def load_obj(fn):
    V, T, N, obs, cur = [], [], [], [], None
    for l in open(fn):
        w = l.split()
        if not w: continue
        if w[0] == 'v': V.append([float(x) for x in w[1:4]])
        elif w[0] == 'vt': T.append([float(x) for x in w[1:3]])
        elif w[0] == 'vn': N.append([float(x) for x in w[1:4]])
        elif w[0] == 'usemtl': cur = [w[1], []]; obs.append(cur)
        elif w[0] == 'f':
            i = [[int(q) - 1 if q else -1 for q in x.split('/')] for x in w[1:]]
            for k in range(1, len(i) - 1): cur[1].append((i[0], i[k], i[k + 1]))
    by = {}
    for m, f in obs: by.setdefault(m, []).extend(f)
    return np.array(V), np.array(T or [[0, 0]]), np.array(N) if N else None, [(m, np.array(f)) for m, f in by.items()]
def part(cls, P, N, U, I, col, mat, uv=True):
    n = len(P); c = np.broadcast_to(np.asarray(col, float), (n, 3)).copy(); m = np.broadcast_to(np.asarray(mat, float), (n, 3)).copy(); parts.append(dict(cls=cls, P=np.asarray(P, float), N=None if N is None else np.asarray(N, float), U=np.asarray(U, float) if U is not None else np.zeros((n, 2)), I=np.asarray(I, int).reshape(-1, 3), col=c, mat=m))
def split(I, *arr): ids, inv = np.unique(I, return_inverse=True); return inv.reshape(-1, 3), [a[ids] for a in arr]
lin = lambda c: np.where(c < .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
info = dict(key=key); wheel = []
def tyre(r, rim, w, seg=40):  # one good tyre for every car: rounded shoulders, bulging walls
    prof = [(-.5, rim * .985), (-.52, rim * 1.03), (-.54, rim + (r - rim) * .45), (-.52, r - .028), (-.47, r - .008), (-.38, r), (.38, r), (.47, r - .008), (.52, r - .028), (.54, rim + (r - rim) * .45), (.52, rim * 1.03), (.5, rim * .985)]
    P, N, U, I = [], [], [], []; m = len(prof)
    for s in range(seg + 1):
        a = s / seg * 2 * math.pi
        for j, (x, q) in enumerate(prof): P.append((x * w, math.cos(a) * q, math.sin(a) * q)); p0, p1 = prof[max(j - 1, 0)], prof[min(j + 1, m - 1)]; dx, dq = (p1[0] - p0[0]) * w, p1[1] - p0[1]; l = math.hypot(dx, dq); nx, nq = -dq / l, dx / l; N.append((nx, math.cos(a) * nq, math.sin(a) * nq)); U.append((s / seg * 24, j / (m - 1)))
    for s in range(seg):
        for j in range(m - 1): a, b = s * m + j, (s + 1) * m + j; I += [(a, a + 1, b), (b, a + 1, b + 1)]
    return np.array(P), np.array(N), np.array(U), np.array(I)
def disc(r, w):  # brake disc
    P, N, U, I = [], [], [], []; seg = 28
    for x, nx in ((w / 2, 1), (-w / 2, -1)):
        b = len(P)
        for s in range(seg):
            a = s / seg * 2 * math.pi
            for q in (r * .45, r): P.append((x, math.cos(a) * q, math.sin(a) * q)); N.append((nx, 0, 0)); U.append((0, 0))
        for s in range(seg): a, c = b + s * 2, b + (s + 1) % seg * 2; I += [(a, a + 1, c), (c, a + 1, c + 1)] if nx < 0 else [(a, c, a + 1), (c, c + 1, a + 1)]
    return np.array(P), np.array(N), np.array(U), np.array(I)
tex = None
if C['kind'] == 'og':
    V, T, N, obs = load_obj(f'{SRC}/{key_file}.obj' if (key_file := C['k']) else ''); g = (C['front'][1] - C['r'][0] + C['rear'][1] - C['r'][1]) / 2; mid = (C['front'][2] + C['rear'][2]) / 2; V, N = (-V[:, ::-1], -N[:, ::-1]) if C.get('turn') else (V, N); V = V - [0, g, mid]
    td = f'{SR}/{C["k"]}/textures/'; atlas = {'YG': 'YG_diff.jpg'}.get(C['k'], C['k'] + '_interior.png'); im = Image.open(td + atlas).convert('RGB'); tex = im.resize((2048, 1024) if C['k'] == 'YG' else (1024, 1024), Image.LANCZOS); 
    if C['k'] == 'S8': two = Image.new('RGB', (1024, 1024)); two.paste(im.resize((1024, 768), Image.LANCZOS), (0, 0)); two.paste(Image.open(td + 'S8_rear_lights.png').convert('RGB').resize((1024, 256), Image.LANCZOS), (0, 768)); im = tex = two  # two pictures in one
    if C['k'] == 'ES': from PIL import ImageEnhance; tex = ImageEnhance.Color(tex).enhance(.25)  # an olive green dashboard
    px = np.asarray(im.resize((512, 512), Image.BOX)) / 255; both = C['k'] == 'S8'
    for m, f in obs:
        I0 = f[..., 0]; I, (P, Nn, U) = split(I0, V, N, T)
        if 'brake' in m: continue
        if C.get('drop'):
            from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
            inv = np.unique(P.round(3), axis=0, return_inverse=True)[1].reshape(-1); J = inv[I]; L = connected_components(coo_matrix((np.ones(len(J) * 2), (np.r_[J[:, 0], J[:, 1]], np.r_[J[:, 1], J[:, 2]])), shape=(inv.max() + 1,) * 2), False)[1][J[:, 0]]; off = [0, g, mid]; out_ = [q for q in np.unique(L) if C['drop'](m, *(lambda Q: (Q.min(0) + off, Q.max(0) + off))(P[I[L == q].ravel()]))]; print(m, 'taken off:', len(out_)); I, (P, Nn, U) = split(I[~np.isin(L, out_)], P, Nn, U)
        if both: v_ = (1 - U[:, 1]) % 1.0001; U = np.stack([U[:, 0], 1 - (np.where('lights' in m, .75 + v_ * .25, v_ * .75))], 1)
        cls = 'glass' if 'glass' in m else 'paint' if 'body' in m or 'carpaint' in m else 'trim'
        if cls != 'trim': part(cls, P, None if key in ('moor', 'linnet') and cls == 'paint' else Nn, U, I, (1, 1, 1), (.3, 0, 0)); continue  # (the off-roader's own directions were bent at every gap, which shone white)
        # what each triangle's bit of the picture looks like, and where it is on the car, says whether it is a light
        uc = U[I].mean(1); s = px[np.clip(((1 - uc[:, 1]) % 1 * 511).astype(int), 0, 511), np.clip((uc[:, 0] % 1 * 511).astype(int), 0, 511)]; pc = P[I].mean(1); mx, mn = s.max(1), s.min(1)
        red = (s[:, 0] > .2) & (s[:, 0] > 2.2 * s[:, 1]) & (pc[:, 2] < P[:, 2].min() + .75) & (pc[:, 1] > .45); amber = (s[:, 0] > .35) & (s[:, 0] > 1.25 * s[:, 2]) & (pc[:, 2] > P[:, 2].max() - 1.2); white = (mn > .33) & (pc[:, 2] > P[:, 2].max() - 1.25) & (pc[:, 1] > .35) & (np.abs(pc[:, 0]) > .35)
        chrome = (mn > .5) & ~white
        for sel, mat in ((red, (.25, 0, 2)), (white | amber, (.15, 0, 1)), (chrome & ~red, (.25, .9, 0)), (~(red | white | amber | chrome), (.55, 0, 0))):
            if sel.any(): J, (a, b, c) = split(I[sel], P, Nn, U); part('trim', a, b, c, J, (1, 1, 1), mat)
    for e, y in ((0, 'front'), (1, 'rear')): info[y] = [C[y][0], C['r'][e], C[y][2] - mid]
    if 'helm' in C:  # the car's own steering wheel turns: mark its pieces
        from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
        info['helm'] = list(C['helm']); n_ = 0
        for p in parts:
            if p['cls'] != 'trim': continue
            inv = np.unique(p['P'].round(3), axis=0, return_inverse=True)[1].reshape(-1); J = inv[p['I']]; L = connected_components(coo_matrix((np.ones(len(J) * 2), (np.r_[J[:, 0], J[:, 1]], np.r_[J[:, 1], J[:, 2]])), shape=(inv.max() + 1,) * 2), False)[1][inv]
            for q in np.unique(L):
                Q = p['P'][L == q]; lo, hi = Q.min(0), Q.max(0)
                if np.linalg.norm((lo + hi) / 2 - C['helm'][:3]) < .1 and (hi - lo).max() < .45: p['mat'][L == q, 2] = 7; n_ += 1
        print('steering wheel pieces', n_)
    if key == 'moor':  # door pillars came out as bright metal
        for p in parts:
            if p['cls'] == 'trim': on = (np.abs(p['P'][:, 0]) > .6) & (np.abs(p['P'][:, 2]) < 1.0) & (p['P'][:, 1] > .5) & (p['mat'][:, 1] > .5); p['col'][on] = .02; p['mat'][on] = (.5, 0, 0); p['U'][on] = 0
    for bx, by, bz, br in C.get('badge', ()):  # find the emblem by the nearest thing in the middle of the nose or the tail, and set a plain disc on it
        import badges; by, z_, n_ = badges.find(key, parts, bz); b = badges.disc((bx, by, z_), n_, br); part('trim', *b, (.42, .42, .44), (.25, 1, 0))
    info['r'] = C['r']; info['w'] = C['w']
    if 'dual' in C: info['dual'] = C['dual']
    WV, WT, WN, wo = load_obj(f'{SRC}/{C["k"]}_w.obj') if key in ('falke', 'sorano', 'goblin', 'cumbre') else (0, 0, 0, [])
    wt = {'YG': None}.get(C['k'], None)
    for m, f in wo:
        if 'tire' in m: continue
        I0 = f[..., 0]; q = WV[I0]; rr = np.hypot(q[..., 1], q[..., 2]); keep = (rr.max(1) < C['rim'] * 1.02); I, (P, Nn, U) = split(I0[keep], WV, WN, WT); rm = np.hypot(P[:, 1], P[:, 2]).max(); k = C['rim'] / rm; P = P * [1, k, k]
        lip = np.hypot(P[:, 1], P[:, 2]) > C['rim'] * .93; col = np.where(lip[:, None], [[.72, .72, .74]], [[.42, .42, .45]]); wheel.append(('rim', P, Nn, U * 0, I, col, (.24, 1, 0)))
elif C['kind'] == 'mu':
    V, T, N, obs = load_obj(f'{SRC}/MU.obj'); V = V * [-1, 1, -1]; look = dict(Chrome=((.75, .75, .77), (.12, 1, 0)), Interior=((.035, .03, .028), (.7, 0, 0)), Grille=((.02, .02, .02), (.5, .3, 0)), FrontLights=((.95, .95, .9), (.12, 0, 1)), RearLights=((.5, .01, .01), (.2, 0, 2)), Underside=((.02, .02, .02), (.8, 0, 0)), BlackPlastic=((.015, .015, .015), (.55, 0, 0)), Badge=((.7, .7, .72), (.2, 1, 0)), License=((.6, .6, .58), (.5, 0, 0)))
    for m, f in obs:
        I0 = f[..., 0]
        if m in ('Tyre', 'WheelViewBlocker'): continue
        I, (P,) = split(I0, V)
        if m == 'Rim':
            s = (P[:, 0] > 0) & (P[:, 2] > 0); k = s[I].all(1); I, (P,) = split(I[k], P); c = np.array([0, .34, 0]); P = P - [(P[:, 0].max() + P[:, 0].min()) / 2, .34, (P[:, 2].max() + P[:, 2].min()) / 2]; rm = np.hypot(P[:, 1], P[:, 2]).max(); wheel.append(('rim', P * [1, .235 / rm, .235 / rm], None, None, I, (.62, .62, .64), (.22, 1, 0))); continue
        cls = 'paint' if m == 'Body' else 'glass' if m == 'Glass' else 'trim'; c, a = look.get(m, ((1, 1, 1), (.3, 0, 0))); part(cls, P, None, None, I, c, a)
    zf = [x for x in (1.32, -1.32)]; f = dict(obs)['Rim'][..., 0]; q = V[np.unique(f)]; zf = q[q[:, 2] > 0][:, 2]; zr = q[q[:, 2] < 0][:, 2]; a, b = (zf.max() + zf.min()) / 2, (zr.max() + zr.min()) / 2; mid = (a + b) / 2
    for p in parts: p['P'][:, 2] -= mid
    info.update(front=[.76, .335, a - mid], rear=[.76, .34, b - mid], r=[.335, .34], w=[.24, .27]); C.update(rim=.235)
elif C['kind'] == 'forms':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import forms; parts, i_ = forms.build(key); info.update(i_); C.update(rim=info['rim'])
else:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/vela.glb')
    look = {'Paint 1 Carmine': ('paint', (1, 1, 1), (.3, 0, 0)), 'Paint 2 Carmine': ('trim', (.012, .012, .014), (.22, .2, 0)), 'Glass': ('glass', (1, 1, 1), (.1, 0, 0)), 'Headlight': ('trim', (1, 1, 1), (.2, 0, 1)), 'Brakelight': ('trim', (.6, .01, .01), (.2, 0, 2)), 'Signallight': ('trim', (.6, .2, .02), (.2, 0, 3)), 'Hardware': ('trim', (.6, .6, .62), (.25, 1, 0)), 'Interior 1': ('trim', (.02, .02, .022), (.65, 0, 0)), 'Interior 2': ('trim', (.03, .03, .033), (.6, 0, 0)), 'Interior 3 Carmine': ('trim', (.26, .11, .05), (.55, 0, 0)), 'Mechanical': ('trim', (.03, .03, .032), (.55, .4, 0)), 'Panel Sides': ('trim', (.02, .02, .022), (.45, 0, 0)), 'Floormat': ('trim', (.012, .012, .012), (.95, 0, 0)), 'Dashboard': ('trim', (.02, .02, .02), (.3, 0, 4)), 'Material_2': ('trim', (.012, .012, .013), (.5, 0, 0))}
    dg = bpy.context.evaluated_depsgraph_get()
    for o in sorted(bpy.data.objects, key=lambda o: o.name):
        if o.type != 'MESH' or o.name.startswith(('Mesh_', 'License')) or 'Brake' in o.name and o.name.startswith('Wheel'): continue
        if o.name.startswith('InteriorSteering') and 'Base' not in o.name and 'Cyl' not in o.name and 'Dash' not in o.name: continue
        if o.name.startswith('Wheel') and not o.name.startswith('WheelFrontLRim'): continue
        r = dict(BodyWindshieldWipers=.05, WheelFrontLRim=.45, BodyHoodTopgrill=.5, InteriorSeatsFrame1=.4, InteriorDoorL06=.2, InteriorDoorR06=.2, InteriorSteeringCylinder=.3).get(o.name)
        if r: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = r
        dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); W = np.array(o.matrix_world); R3 = np.linalg.inv(W[:3, :3]).T; nl = len(me.loops)
        vi = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', vi); co = np.empty(len(me.vertices) * 3, 'f4'); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); nn = np.empty(nl * 3, 'f4'); me.corner_normals.foreach_get('vector', nn); nn = nn.reshape(-1, 3) @ R3.T; nn /= np.maximum(np.linalg.norm(nn, axis=1, keepdims=True), 1e-6)
        P = (co[vi] @ W[:3, :3].T + W[:3, 3]); lt = np.empty(len(me.loop_triangles) * 3, 'i4'); me.loop_triangles.foreach_get('loops', lt); lt = lt.reshape(-1, 3); mi = np.empty(len(me.loop_triangles), 'i4'); me.loop_triangles.foreach_get('material_index', mi)
        # Blender: x right, y back, z up, nose at -y. Game: x left, y up, z forward.
        conv = lambda a: np.stack([a[:, 0], a[:, 2], -a[:, 1]], 1)
        P, nn = conv(P), conv(nn); names = [m.name.split('.')[0] for m in o.data.materials]
        for k in range(len(names)):
            if not (mi == k).any(): continue
            I, (p, n) = split(lt[mi == k], P, nn); q = np.concatenate([p, n], 1).round(4); _, first, inv = np.unique(q, axis=0, return_index=True, return_inverse=True); I = inv.reshape(-1)[I]; p, n = p[first], n[first]
            if 'Rim' in o.name and o.name.startswith('Wheel'): c = np.array([.975, .38, 1.49]); p = p - c; rm = .30; wheel.append(('rim', p, n, None, I, (.5, .36, .2) if names[k] == 'Rim1' else (.05, .05, .055), (.26, 1, 0))); continue
            cl, c, a = look.get(names[k], ('trim', (.02, .02, .02), (.5, 0, 0))); part(cl, p, n, None, I, c, a)
        e.to_mesh_clear()
    a, b = 1.49, -1.31; mid = (a + b) / 2
    for p in parts: p['P'][:, 2] -= mid
    info.update(front=[.975, .38, a - mid], rear=[.985, .38, b - mid], r=[.38, .38], w=[.27, .29]); C.update(rim=.305)
info['rim'] = C['rim']
# ---- into Blender for smoothing, shade and simpler versions
if C['kind'] != 'vela': bpy.ops.wm.read_factory_settings(use_empty=True)
else:
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 48
w_ = sc.world or bpy.data.worlds.new('w'); sc.world = w_; w_.light_settings.distance = .7
def join(cls):
    ps = [p for p in parts if p['cls'] == cls]; off = 0; out_ = {k: [] for k in ('P', 'N', 'U', 'I', 'col', 'mat')}
    for p in ps:
        n = p['N']
        if n is None:  # work out smooth normals, keeping real edges sharp
            t = p['P'][p['I']]; fn = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]); ar = np.linalg.norm(fn, axis=1, keepdims=True); u_ = fn / np.maximum(ar, 1e-12); _, wel = np.unique(p['P'].round(4), axis=0, return_inverse=True); wel = wel.reshape(-1); by = {}
            for f, tri in enumerate(p['I']):
                for v in tri: by.setdefault(wel[v], []).append(f)
            P2, N2, I2 = [], [], []; look_ = {}; lim = math.cos(math.radians(38))
            for f, tri in enumerate(p['I']):
                for v in tri:
                    nb = [g for g in by[wel[v]] if u_[g] @ u_[f] > lim]; nn = fn[nb].sum(0); nn /= max(np.linalg.norm(nn), 1e-9); k = (wel[v], *nn.round(2)); 
                    if k not in look_: look_[k] = len(P2); P2.append(p['P'][v]); N2.append(nn)
                    I2.append(look_[k])
            p = dict(p, P=np.array(P2), N=np.array(N2), U=np.zeros((len(P2), 2)), I=np.array(I2).reshape(-1, 3), col=np.broadcast_to(p['col'][0], (len(P2), 3)), mat=np.broadcast_to(p['mat'][0], (len(P2), 3)))
        for k in out_: out_[k].append(p[k] + off if k == 'I' else p[k])
        off += len(p['P'])
    return {k: np.concatenate(v) for k, v in out_.items()}
if not any(p['cls'] == 'glass' for p in parts): part('glass', [[0, .2, 0], [0, .201, 0], [0, .2, .001]], [[1., 0, 0]] * 3, None, [[0, 1, 2]], (1, 1, 1), (.1, 0, 0))  # open cars have none: a speck nobody sees
B = {c: join(c) for c in ('paint', 'trim', 'glass')}
def mesh(name, b):
    me = bpy.data.meshes.new(name); me.from_pydata(np.stack([b['P'][:, 0], -b['P'][:, 2], b['P'][:, 1]], 1).tolist(), [], b['I'].tolist(), shade_flat=False); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); m = bpy.data.materials.new(name); me.materials.append(m); return o
O = {c: mesh(c, B[c]) for c in B}; O['glass'].hide_render = True
bpy.ops.mesh.primitive_plane_add(size=9, location=(0, 0, 0)); ground = bpy.context.object
for c in ('paint', 'trim'):
    o = O[c]; a = o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'POINT'); o.data.color_attributes.active_color = a; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS'); v = np.empty(len(o.data.vertices) * 4, 'f4'); a.data.foreach_get('color', v); ao = v.reshape(-1, 4)[:, 0]
    # points that share a place share their shade
    _, w2 = np.unique(np.concatenate([B[c]['P'].round(3), (B[c]['N'] * 2).round(0)], 1), axis=0, return_inverse=True); w2 = w2.reshape(-1); s = np.bincount(w2, ao) / np.bincount(w2); B[c]['ao'] = np.clip(s[w2] * 1.12, .02, 1)
B['glass']['ao'] = np.ones(len(B['glass']['P']))
def wjoin():
    ps = []; 
    for n_, P, N, U, I, col, mat in wheel: parts_ = dict(cls='w', P=P, N=N, U=np.zeros((len(P), 2)), I=I, col=np.broadcast_to(np.asarray(col, float), (len(P), 3)).copy(), mat=np.broadcast_to(np.asarray(mat, float), (len(P), 3)).copy()); ps.append(parts_)
    return ps
if not wheel: wheel.append(('hub', np.array([[0, 0, 0], [0, .01, 0], [0, 0, .01]]), np.tile([1., 0, 0], (3, 1)), None, np.array([[0, 1, 2]]), (.3, .3, .3), (.4, 1, 0)))  # rims.py draws the real one
parts = wjoin(); W = join('w'); r_ = np.hypot(W['P'][:, 1], W['P'][:, 2]); W['ao'] = np.clip(.35 + (W['P'][:, 0] - W['P'][:, 0].min()) / max(np.ptp(W['P'][:, 0]), .01) * .8, 0, 1); W['P'][:, 0] += info['w'][0] * .5 - W['P'][:, 0].max() - .012  # the face sits just inside the tyre's wall
P, N, U, I = tyre(info['r'][0], C['rim'], info['w'][0]); U = U * [0, 1] if info.get('slick') else U; TY = dict(P=P, N=N, U=U, I=I, col=np.full((len(P), 3), .02), mat=np.tile([.85, 0, 5], (len(P), 1)), ao=np.clip(np.hypot(P[:, 1], P[:, 2]) / info['r'][0] * 1.6 - .6, .3, 1))
P, N, U, I = disc(C['rim'] * .8, .03); DI = dict(P=P, N=N, U=U, I=I, col=np.full((len(P), 3), .33), mat=np.tile([.38, 1, 6], (len(P), 1)), ao=np.full(len(P), .7))
def cat(*bs):
    off = 0; r = {k: [] for k in ('P', 'N', 'U', 'I', 'col', 'mat', 'ao')}
    for b in bs:
        for k in r: r[k].append(b[k] + off if k == 'I' else b[k])
        off += len(b['P'])
    return {k: np.concatenate(v) for k, v in r.items()}
B['wheel'] = cat(W, TY); B['disc'] = DI
np.savez_compressed(f'{out}/{key}.npz', **{f'{c}_{k}': v.astype('f4' if k != 'I' else 'u4') for c, b in B.items() for k, v in b.items()})
allp = np.concatenate([B['paint']['P'], B['trim']['P']]); info.update(lo=allp.min(0).round(3).tolist(), hi=allp.max(0).round(3).tolist(), tris={c: len(b['I']) for c, b in B.items()}); json.dump(info, open(f'{out}/{key}.json', 'w'), default=float)
if tex: tex.save(f'{out}/{key}_atlas.png')
print(json.dumps(info, default=float))
