"""Makes the people who walk through the house.  /opt/py/bin/python -I tools/person.py <mpfb2/src/mpfb/data> <unpacked makehuman_system_assets_cc0> <cmu-mocap/data> [names]
Body, clothes, hair and skins: MakeHuman (CC0). Movements: CMU motion capture (free for any use).
Writes assets/people/<name>.person (a mesh with bones), its pictures, and assets/people/moves.bin."""
import sys, os, json, gzip, struct, glob
import numpy as np, cv2
D, S, M = sys.argv[1:4]; ONLY = sys.argv[4:]; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/people'); os.makedirs(OUT, exist_ok=True)

PEOPLE = {
 'ella':  dict(sex='female', race='caucasian', skin='young_caucasian_female', eyes='brownlight', hair=('ponytail01', None), cloth='female_casualsuit01', tee='#d9d2c4', shoes='shoes05', tall=1.68, brow='eyebrow010', trim={'weight': -.35}),
 'ben':   dict(sex='male', race='caucasian', skin='young_caucasian_male', eyes='blue', hair=('short02', None), cloth='male_casualsuit01', shoes='shoes01', tall=1.81, brow='eyebrow006', trim={}),
 'grace': dict(sex='female', race='asian', skin='young_asian_female', eyes='brownlight', hair=('bob01', None), cloth='female_casualsuit01', tee='#5c6b5e', shoes='shoes06', tall=1.63, brow='eyebrow012', trim={'weight': -.3}),
 'sam':   dict(sex='male', race='african', skin='young_african_male', eyes='brownlight', hair=('short04', None), cloth='male_casualsuit06', shoes='shoes04', tall=1.84, brow='eyebrow008', trim={'muscle': .4}),
}

def obj(path):
    v, vt, f, g, cur = [], [], [], [], ''
    for l in open(path, encoding='utf8', errors='replace'):
        p = l.split()
        if not p: continue
        if p[0] == 'v': v.append([float(x) for x in p[1:4]])
        elif p[0] == 'vt': vt.append([float(x) for x in p[1:3]])
        elif p[0] == 'g': cur = p[1] if len(p) > 1 else ''
        elif p[0] == 'f':
            q = [[int(y) - 1 if y else 0 for y in (x.split('/') + [''])[:2]] for x in p[1:]]; f.append(q); g.append(cur)
    return np.array(v), np.array(vt), f, g
BV, BT, BF, BG = obj(D + '/3dobjs/base.obj'); N0 = len(BV)

def target(name, k, v):
    p = D + '/targets/' + name + '.target.gz'
    if not os.path.exists(p): print('   no target', name); return
    for l in gzip.open(p, 'rt'):
        q = l.split()
        if len(q) == 4 and q[0].isdigit(): v[int(q[0])] += k * np.array([float(x) for x in q[1:]])
def body(o):
    v = BV.copy(); s = o['sex']; m = 'macrodetails/'; t = o['trim']; w, mu = t.get('weight', 0), t.get('muscle', 0)
    target(m + f"{o['race']}-{s}-young", 1, v)
    a = 1 - abs(w) - abs(mu); target(m + f'universal-{s}-young-averagemuscle-averageweight', a, v)
    if w: target(m + f"universal-{s}-young-averagemuscle-{'max' if w > 0 else 'min'}weight", abs(w), v)
    if mu: target(m + f"universal-{s}-young-{'max' if mu > 0 else 'min'}muscle-averageweight", abs(mu), v)
    target(m + f'proportions/{s}-young-averagemuscle-averageweight-idealproportions', .6, v)
    return v

W0 = json.load(open(D + '/rigs/standard/weights.cmu_mb.json'))['weights']; RIG = json.load(open(D + '/rigs/standard/rig.cmu_mb.json')); RIG = RIG.get('bones', RIG)
order = []
def grow(p):
    for b in RIG:
        if RIG[b]['parent'] == p and b not in order: order.append(b); grow(b)
grow(''); par = [order.index(RIG[b]['parent']) if RIG[b]['parent'] else -1 for b in order]; NB = len(order)
WT = np.zeros((N0, NB))
for b, l in W0.items():
    for i, w in l: WT[i, order.index(b)] += w
cubes = {}
for f, g in zip(BF, BG):
    if g.startswith('joint-'): cubes.setdefault(g, set()).update(q[0] for q in f)
def joints(v):
    def at(e):
        if e['strategy'] == 'CUBE': return v[sorted(cubes[e['cube_name']])].mean(0)
        if e['strategy'] == 'VERTEX': return v[e['vertex_index']]
        return v[e['vertex_indices']].mean(0)
    return np.array([at(RIG[b]['head']) for b in order]), np.array([at(RIG[b]['tail']) for b in order])

def fit(path, v):  # a piece of clothing laid on this body
    o = dict(verts=[], gone=set(), scale=[1, 1, 1], obj='', mat=''); mode = ''
    for l in open(path, encoding='utf8', errors='replace'):
        p = l.split()
        if not p or p[0][0] == '#': continue
        if p[0] in ('x_scale', 'y_scale', 'z_scale'): k = 'xyz'.index(p[0][0]); o['scale'][k] = abs(v[int(p[1])][k] - v[int(p[2])][k]) / float(p[3]); continue
        if p[0] == 'obj_file': o['obj'] = p[1]; continue
        if p[0] == 'verts': mode = 'v'; continue
        if p[0] == 'delete_verts': mode = 'd'; continue
        if not p[0][0].isdigit(): continue  # some files name the material in between
        if mode == 'v': o['verts'].append([float(x) for x in p])
        elif mode == 'd':
            q = ' '.join(p).replace(' - ', '-').split()
            for r in q: a, _, b = r.partition('-'); o['gone'].update(range(int(a), int(b or a) + 1))
    P, W = [], []
    for r in o['verts']:
        if len(r) == 1: P.append(v[int(r[0])]); W.append(WT[int(r[0])]); continue
        i = [int(x) for x in r[:3]]; w = np.array(r[3:6]); P.append(w @ v[i] + np.array(r[6:9]) * o['scale']); W.append(w @ WT[i])
    _, vt, f, _ = obj(os.path.join(os.path.dirname(path), o['obj'])); return np.array(P), np.maximum(0, np.array(W)), vt, f, o['gone']

def surf(v, w, vt, faces, twist=None):  # corners shared where place and picture agree
    n = np.zeros_like(v); tri = []
    for f in faces:
        i = [q[0] for q in f]; c = np.cross(v[i[2]] - v[i[0]], v[i[-1]] - v[i[1]]) if len(i) > 3 else np.cross(v[i[1]] - v[i[0]], v[i[2]] - v[i[0]])
        for k in i: n[k] += c
        for k in range(1, len(f) - 1): tri += [f[0], f[k + 1], f[k]]  # Godot winds the other way
    n /= np.maximum(1e-12, np.linalg.norm(n, axis=1))[:, None]; key = {}; idx = []
    for q in tri: idx.append(key.setdefault((q[0], q[1]), len(key)))
    vi = np.array([k[0] for k in key]); ti = np.array([k[1] for k in key]); uv = vt[ti].copy(); uv[:, 1] = 1 - uv[:, 1]
    ww = w[vi]; b = np.argsort(-ww, axis=1)[:, :4]; q = np.take_along_axis(ww, b, 1); q[q.sum(1) < 1e-6, 0] = 1; q /= q.sum(1)[:, None]
    return dict(p=v[vi], n=n[vi], uv=uv, b=b, w=q, idx=np.array(idx))

def creases(parts, k):  # how much of the open air each corner sees: every part drawn as a depth picture from many sides
    P = np.concatenate([p['p'] for _, p in parts]) * k; N = np.concatenate([p['n'] for _, p in parts]); pts = []; own = 0
    for _, p in parts:
        t = p['p'][p['idx'].reshape(-1, 3)] * k
        for a, b in ((1 / 3, 1 / 3), (0, 0), (1, 0), (0, 1), (.5, .5), (.5, 0), (0, .5), (.6, .2), (.2, .6), (.2, .2)): pts.append(t[:, 0] * (1 - a - b) + t[:, 1] * a + t[:, 2] * b)
    Q = np.concatenate(pts); seen = np.zeros(len(P)); tot = np.zeros(len(P)); g = .006; n = 160
    for i in range(n):
        z = 1 - 2 * (i + .5) / n; a = i * 2.399963; d = np.array([np.sqrt(1 - z * z) * np.cos(a), z, np.sqrt(1 - z * z) * np.sin(a)]); u = np.cross(d, [0.3, .5, .81]); u /= np.linalg.norm(u); v = np.cross(d, u)
        c = N @ d; up = np.flatnonzero(c > .02); q = np.stack([Q @ u, Q @ v], 1); lo = q.min(0) - .02; ij = ((q - lo) / g).astype(int); W = ij.max(0) + 3; buf = np.full(W[0] * W[1], -9.); np.maximum.at(buf, ij[:, 0] * W[1] + ij[:, 1], Q @ d)
        buf = cv2.erode(cv2.dilate(buf.reshape(W).astype(np.float32), np.ones((3, 3))), np.ones((3, 3))).ravel(); S = P[up] + N[up] * .008; e = ((np.stack([S @ u, S @ v], 1) - lo) / g).astype(int).clip(0, W - 1); gap = buf[e[:, 0] * W[1] + e[:, 1]] - S @ d
        free = 1 - np.clip((gap - .008) / .012, 0, 1) * np.clip(1 - (gap - .30) / .5, 0, 1); seen[up] += free * c[up]; tot[up] += c[up]
    return seen / np.maximum(tot, 1e-6)
def rd(p): return cv2.imread(p, cv2.IMREAD_UNCHANGED)
def pic(name, im, size, q=88):
    if im.shape[0] != size: im = cv2.resize(im, (size, size), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f'{OUT}/{name}.webp', im, [cv2.IMWRITE_WEBP_QUALITY, q])
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (5, 3, 1)], float)
def cover(shape, vt, faces, grow=6):  # which part of a picture these faces use
    h, w = shape[:2]; m = np.zeros((h, w), np.uint8)
    for f in faces: cv2.fillPoly(m, [np.array([[vt[q[1]][0] * w, (1 - vt[q[1]][1]) * h] for q in f], np.int32)], 255)
    return cv2.dilate(m, np.ones((grow, grow)))
def tee(im, col):  # the shirt without its badge and stripes, in a colour of our own
    im = im[:, :, :3].astype(np.float32); h, w = im.shape[:2]; zone = np.zeros((h, w), np.uint8); zone[:int(h * .435)] = 1; zone[int(h * .565):int(h * .855), int(w * .725):] = 1
    b, g, r = im[..., 0], im[..., 1], im[..., 2]; blue = (b > r * 1.7) & (b > 60); bad = ((~blue) & (zone > 0)).astype(np.uint8); L = im.mean(2).astype(np.float32); mid = float(np.median(L[(zone > 0) & blue]))
    near = cv2.dilate(blue.astype(np.uint8), np.ones((25, 25))); bad = cv2.dilate(bad, np.ones((7, 7))) & near; base = cv2.GaussianBlur(np.where(blue & (bad == 0), L, 0), (0, 0), 14) / np.maximum(1e-3, cv2.GaussianBlur((blue & (bad == 0)).astype(np.float32), (0, 0), 14))
    grain = cv2.GaussianBlur(np.random.default_rng(1).normal(0, .16, (h, w)).astype(np.float32), (0, 0), 1.6); soft = cv2.GaussianBlur(bad.astype(np.float32), (0, 0), 3); soft = np.maximum(soft, bad); fine = np.clip(L / np.maximum(1, base), .8, 1.2) * (1 - soft) + (1 + grain) * soft; low = np.clip(base / mid, .75, 1.15); low = np.where(near > 0, low, 1)
    new = np.clip(hexc(col)[None, None] * (1 + (low - 1) * .5)[..., None] * (1 + (fine - 1) * .6)[..., None], 0, 255); return np.where(zone[..., None] > 0, new, im)

def plain(im):  # a white shirt loses its small badge
    im = im.copy(); f = im.astype(int); h, w = f.shape[:2]; white = (f.min(2) > 150).astype(np.uint8); white = cv2.morphologyEx(white, cv2.MORPH_CLOSE, np.ones((61, 61))); white = cv2.erode(white, np.ones((31, 31))); near = cv2.GaussianBlur(f.mean(2).astype(np.float32), (0, 0), 25); odd = ((f.max(2) - f.min(2) > 26) | (f.mean(2) < near - 28)) & (white > 0)
    odd = cv2.dilate(odd.astype(np.uint8), np.ones((9, 9))); print('   badge', odd.sum(), 'of', white.sum()); return cv2.inpaint(im, odd, 7, cv2.INPAINT_TELEA)
def make(name, o):
    v = body(o); parts = []; cl, sh = [fit(f'{S}/clothes/{c}/{c}.mhclo', v) for c in (o['cloth'], o['shoes'])]; gone = cl[4] | sh[4]
    keep = [f for f, g in zip(BF, BG) if g == 'body' and not all(q[0] in gone for q in f)]
    parts.append(('skin', surf(v, WT, BT, keep)))
    parts.append(('cloth', surf(cl[0], cl[1], cl[2], [f for f in cl[3] if not all(q[0] in () for q in f)]))); parts.append(('shoes', surf(*sh[:4])))
    hr = fit(f"{S}/hair/{o['hair'][0]}/{o['hair'][0]}.mhclo", v); parts.append(('hair', surf(*hr[:4])))
    br = fit(f"{S}/eyebrows/{o['brow']}/{o['brow']}.mhclo", v); la = fit(f'{S}/eyelashes/eyelashes01/eyelashes01.mhclo', v); ey = fit(f'{S}/eyes/high-poly/high-poly.mhclo', v)
    ei = rd(f"{S}/eyes/materials/{o['eyes']}_eye.png"); eh, ew = ei.shape[:2]; glass = lambda f: ei[min(eh - 1, int((1 - np.mean([ey[2][q[1]][1] for q in f])) * eh)), min(ew - 1, int(np.mean([ey[2][q[1]][0] for q in f]) * ew)), 3] < 20
    parts += [('brow', surf(*br[:4])), ('lash', surf(*la[:4])), ('eyes', surf(ey[0], ey[1], ey[2], [f for f in ey[3] if not glass(f)]))]
    cut = .118 / o['tall'] * 16.6; ymin = min(p['p'][:, 1].min() for _, p in parts)  # the sock inside the trouser leg would come through the cloth
    parts = [(n, p if n != 'shoes' else {**p, 'idx': p['idx'].reshape(-1, 3)[(p['p'][p['idx'].reshape(-1, 3), 1] < ymin + cut).any(1)].ravel()}) for n, p in parts]
    H, T = joints(v); low = min(p['p'][:, 1].min() for _, p in parts); top = v[[q[0] for f, g in zip(BF, BG) if g == 'body' for q in f], 1].max(); k = o['tall'] / (top - low); base = np.array([0, low, 0])
    head = dict(name=name, bones=order, par=par, at=((H - base) * k).round(5).tolist(), tail=((T - base) * k).round(5).tolist(), tall=o['tall'], sex=o['sex'], surf=[]); blob = b''; ao = creases(parts, k); print('   open air: least %.2f middle %.2f' % (ao.min(), np.median(ao)))
    for n, p in parts:
        nv = len(p['p']); mine = ao[:nv]; ao = ao[nv:]; head['surf'].append(dict(n=n, v=nv, i=len(p['idx']))); u = ((p['p'] - base) * k).astype('<f4')
        blob += u.tobytes() + p['n'].astype('<f4').tobytes() + p['uv'].astype('<f4').tobytes() + p['b'].astype('<i4').tobytes() + p['w'].astype('<f4').tobytes() + mine.astype('<f4').tobytes() + p['idx'].astype('<i4').tobytes()
    j = json.dumps(head).encode(); j += b' ' * (-len(j) % 4); open(f'{OUT}/{name}.person', 'wb').write(b'PRS1' + struct.pack('<I', len(j)) + j + blob)
    # pictures: only what can be seen of the skin
    im = rd(glob.glob(f"{S}/skins/{o['skin']}/*diffuse*.png")[0])[:, :, :3]; m = cover(im.shape, BT, keep, 14); im = im.copy(); im[m == 0] = np.median(im[m > 0], axis=0); pic(name + '_skin', im, 2048, 90)
    c = o['cloth']; a = rd(f'{S}/clothes/{c}/{c}_diffuse.png'); a = a[:, :, :3]
    if 'tee' in o: a = tee(a, o['tee'])
    if c == 'male_casualsuit06': a = plain(a)
    ao = f'{S}/clothes/{c}/{c}_ao.png'
    if os.path.exists(ao): q = rd(ao); q = q if q.ndim == 2 else q[:, :, :3].mean(2); q = cv2.resize(q.astype(np.float32), (a.shape[1], a.shape[0])) / 255; a = np.clip(a.astype(np.float32) * (.35 + .65 * q[..., None]), 0, 255)
    m = cover(a.shape, cl[2], cl[3], 14); a = a.astype(np.uint8).copy(); a[m == 0] = np.median(a[m > 0], axis=0); pic(name + '_cloth', a, 2048, 88)
    nm = glob.glob(f'{S}/clothes/{c}/*normal*.png'); pic(name + '_cloth_n', rd(nm[0])[:, :, :3] if nm else np.full((8, 8, 3), (255, 128, 128), np.uint8), 1024, 90)
    s = o['shoes']; g = glob.glob(f'{S}/clothes/{s}/*diffuse*.png') or glob.glob(f'{S}/clothes/{s}/*.png'); a = rd(g[0])[:, :, :3]; m = cover(a.shape, sh[2], sh[3], 10); a = a.copy(); a[m == 0] = np.median(a[m > 0], axis=0); pic(name + '_shoes', a, 1024)
    for n, p, z in (('hair', f"{S}/hair/{o['hair'][0]}", 1024), ('brow', f"{S}/eyebrows/{o['brow']}", 512), ('lash', f'{S}/eyelashes/eyelashes01', 512)):
        g = [x for x in glob.glob(p + '/*.png') if 'normal' not in x and '_ao' not in x and 'bump' not in x]; a = rd(g[0]); al = a[:, :, 3] if a.ndim == 3 and a.shape[2] == 4 else np.full(a.shape[:2], 255, np.uint8)
        rgb = a[:, :, :3].astype(np.float32); f = (al > 100).astype(np.float32); q = cv2.GaussianBlur(rgb * f[..., None], (0, 0), 9) / np.maximum(1e-3, cv2.GaussianBlur(f, (0, 0), 9))[..., None]; rgb = np.where(f[..., None] > 0, rgb, q)
        if n == 'hair': tone = np.median(rgb[al > 128], axis=0)
        if n == 'brow': rgb = np.ones_like(rgb) * (tone * .55 + 12)  # no pale rim round the strands
        pic(name + '_' + n, np.dstack([np.clip(rgb, 0, 255).astype(np.uint8), al]), z, 90)
    g = ei[:, :, :3].astype(np.float32); L = g.mean(2, keepdims=True); pic(name + '_eyes', np.clip(L + (g - L) * .7, 0, 255).astype(np.uint8), 512, 92)
    print(name, 'corners', sum(s['v'] for s in head['surf']), {s['n']: s['v'] for s in head['surf']}, 'tall', o['tall']); return head

# ---- movements
def q_of(m): 
    t = np.trace(m)
    if t > 0: s = np.sqrt(t + 1) * 2; q = [(m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4]
    else:
        i = int(np.argmax(np.diag(m))); j, k = (i + 1) % 3, (i + 2) % 3; s = np.sqrt(max(1e-12, 1 + m[i, i] - m[j, j] - m[k, k])) * 2; q = [0] * 4; q[i] = s / 4; q[j] = (m[j, i] + m[i, j]) / s; q[k] = (m[k, i] + m[i, k]) / s; q[3] = (m[k, j] - m[j, k]) / s
    return np.array(q) / np.linalg.norm(q)
def m_of(q): x, y, z, w = q / np.linalg.norm(q); return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
def rot(ax, a): c, s = np.cos(a), np.sin(a); return np.array({'X': [[1, 0, 0], [0, c, -s], [0, s, c]], 'Y': [[c, 0, s], [0, 1, 0], [-s, 0, c]], 'Z': [[c, -s, 0], [s, c, 0], [0, 0, 1]]}[ax])
def arc(a, b): a, b = a / np.linalg.norm(a), b / np.linalg.norm(b); v = np.cross(a, b); c = a @ b; K = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]]); return np.eye(3) + K + K @ K / (1 + c)
def bvh(path):
    J, st, off, ch = [], [], [], []; lines = open(path).read().split('\n'); i = 0
    while not lines[i].startswith('MOTION'):
        p = lines[i].split(); i += 1
        if not p: continue
        if p[0] in ('ROOT', 'JOINT'): J.append((p[1], st[-1] if st else -1)); cur = len(J) - 1; off.append(None); ch.append([])
        elif p[0] == 'End': cur = -2
        elif p[0] == '{': st.append(cur)
        elif p[0] == '}': st.pop(); cur = st[-1] if st else -1
        elif p[0] == 'OFFSET' and cur >= 0: off[cur] = np.array([float(x) for x in p[1:4]])
        elif p[0] == 'CHANNELS': ch[cur] = p[2:]
    X = np.array([[float(x) for x in l.split()] for l in lines[i + 3:] if l.strip()]); return J, np.array(off), ch, X
def globals_(J, ch, X):  # turn of every joint in the world, and where the hips are
    R = np.zeros((len(X), len(J), 3, 3)); root = np.zeros((len(X), 3))
    for t, row in enumerate(X):
        c = 0
        for j, (n, p) in enumerate(J):
            m = np.eye(3)
            for a in ch[j]:
                if a.endswith('position'): root[t, 'XYZ'.index(a[0])] = row[c]
                else: m = m @ rot(a[0], np.radians(row[c]))
                c += 1
            R[t, j] = m if p < 0 else R[t, p] @ m
    return R, root
ALIGN = {'LeftUpLeg': 'LeftLeg', 'LeftLeg': 'LeftFoot', 'LeftArm': 'LeftForeArm', 'LeftForeArm': 'LeftHand', 'LeftHand': 'LeftFingerBase'}
ALIGN.update({k.replace('Left', 'Right'): w.replace('Left', 'Right') for k, w in ALIGN.items()})
def onto(path, head, a, b, step):  # the recorded turns on our bones: world turns, frame by frame
    J, off, ch, X = bvh(path); X = X[a:b:step]; R, root = globals_(J, ch, X); names = [j[0] for j in J]; at = np.array(head['at']); tail = np.array(head['tail']); G = np.zeros((len(X), NB, 3, 3))
    for i, n in enumerate(order):
        A = np.eye(3)
        if n in ALIGN: to = off[names.index(ALIGN[n])]; to = to if np.linalg.norm(to) > .01 else off[names.index(n)]; A = arc(at[order.index(ALIGN[n])] - at[i], to)
        if n.endswith('Shoulder'): A = rot('Z', np.radians(-11 if n[0] == 'L' else 11)) @ rot('Y', np.radians(6 if n[0] == 'L' else -6))  # the bodies are made with their arms held out: hanging arms let the shoulders down
        src = names.index(n) if n in names else None
        for t in range(len(X)): G[t, i] = R[t, src] @ A if src is not None else G[t, par[i]]
        if n in ('LThumb', 'RThumb', 'LeftFingerBase', 'RightFingerBase', 'LeftHandFinger1', 'RightHandFinger1'): G[:, i] = G[:, par[i]]
    return G, root
def pose(head, g, root=np.zeros(3)):
    at = np.array(head['at']); P = np.zeros((NB, 3)); P[0] = root
    for i in range(1, NB): P[i] = P[par[i]] + g[par[i]] @ (at[i] - at[par[i]])
    return P
def turn_to(G, root, ang): Y = rot('Y', ang); return np.einsum('ij,tbjk->tbik', Y, G), root @ Y.T
def mix(A, B, k):
    o = np.zeros_like(A)
    for i in range(len(A)): a, b = q_of(A[i]), q_of(B[i]); b = b if a @ b > 0 else -b; o[i] = m_of(a * (1 - k) + b * k)
    return o
def soles(head, g):  # the lowest point of either foot, below the hips
    P = pose(head, g); at = np.array(head['at']); l = []
    for s in ('Left', 'Right'):
        f, t = order.index(s + 'Foot'), order.index(s + 'ToeBase'); fl = at[f][1]; tl = at[t][1]
        l += [(P[f] + g[f] @ np.array([0, -fl, -.045]))[1], (P[t] + g[t] @ np.array([0, -tl, 0]))[1], (P[t] + g[t] @ np.array([0, -tl, .06]))[1]]
    return l, P
def save_move(name, head, G, root, secs, extra=None):
    Q = np.zeros((len(G), NB, 4), '<f4')
    for t in range(len(G)):
        for i in range(NB):
            q = q_of(G[t, i] if par[i] < 0 else G[t, par[i]].T @ G[t, i]); Q[t, i] = q if t == 0 or q @ Q[t - 1, i] >= 0 else -q
    return dict(name=name, n=len(G), secs=secs, **(extra or {})), Q.tobytes() + np.asarray(root, '<f4').tobytes()
def moves(head):
    out = []; hip = np.array(head['at'])[0]
    # walking: one stride of a real recording, closed into a circle
    G, root = onto(f'{M}/007/07_01.bvh', head, 10, 317, 1); d = root[-1] - root[0]; G, root = turn_to(G, root, -np.arctan2(d[0], d[2])); P = np.array([pose(head, g) for g in G]); best = (1e9,)
    for L in range(105, 165):
        for s in range(20, len(G) - L - 4):
            e = np.abs(P[s] - P[s + L]).sum() + 6 * np.abs((P[s + 3] - P[s]) - (P[s + L + 3] - P[s + L])).sum()
            if e < best[0]: best = (e, s, L)
    e, s, L = best; B = 18; C = np.array([mix(G[s + i], G[s + i - L], (i - (L - B)) / B) if i > L - B and s + i - L >= 0 else G[s + i] for i in range(L)]); print('walk: from', s, 'frames', L, 'gap %.3f' % e)
    ys, zs = [], []; low = [soles(head, g) for g in C]; ys = np.array([-min(l) for l, _ in low]); go = 0; n = 0  # how fast the foot on the ground slides back is how fast the walk goes
    for i in range(L):
        j = (i + 1) % L; l, p = low[i]; l2, p2 = low[j]; k = int(np.argmin(l)) // 3; b = order.index(('Left', 'Right')[k] + 'ToeBase'); v = p[b][2] - p2[b][2]
        if min(l2[k * 3:k * 3 + 3]) - min(l2) < .012: go += v; n += 1
    speed = go / n * 120; k = np.ones(9) / 9; ys = np.convolve(np.concatenate([ys[-4:], ys, ys[:4]]), k, 'valid'); r = np.zeros((L, 3)); r[:, 1] = ys; sway = root[s:s + L, 0] * hip[1] / 17.; sway = sway - np.linspace(sway[0], sway[-1], L); r[:, 0] = sway - sway.mean()
    G0 = C[0]; print('walk: %.2f m a second, %.2f s a stride, hips %.3f to %.3f (rest %.3f), sway %.3f' % (speed, L / 120, ys.min(), ys.max(), hip[1], np.ptp(r[:, 0]))); pick = np.arange(0, L, 3); out.append(save_move('walk', head, C[pick], r[pick], L / 120, dict(speed=round(speed, 4))))
    # standing: a quiet stretch of a person who waits, there and back again so that it closes
    best = None
    for f in ('140/140_06', '077/77_02', '082/82_08', '111/111_28'):
        G, root = onto(f'{M}/{f}.bvh', head, 60, 2400, 8); a = np.array([g[0] @ np.array([0, 0, 1]) for g in G]).mean(0); G, root = turn_to(G, root, -np.arctan2(a[0], a[2])); P = np.array([pose(head, g) for g in G]); mv = np.abs(np.diff(P, axis=0)).sum((1, 2)); n = min(75, len(G) - 2); c = [mv[i:i + n].sum() for i in range(len(G) - n)]; q = int(np.argmin(c)); p = P[q]; F = [order.index(x) for x in ('LeftFoot', 'RightFoot', 'LeftHand', 'RightHand')]
        wide = np.linalg.norm((p[F[0]] - p[F[1]])[[0, 2]]); print('  stand', f, 'frames', len(G), 'moves %.3f' % (c[q] / n), 'feet apart %.2f' % wide, 'hands', (p[F[2]] - p[0]).round(2), (p[F[3]] - p[0]).round(2)); score = c[q] / n + 2 * abs(wide - .2) + (9 if n < 60 else 0)
        if best is None or score < best[0]: best = (score, G[q:q + n], root[q:q + n], f)
    _, C, m, f = best; m = m * hip[1] / 17.
    p = pose(head, C[0]); a, b = order.index('LeftFoot'), order.index('RightFoot'); th = max(0, (abs(p[a][0] - p[b][0]) - .20) / 2 / hip[1])  # legs a little closer together
    C = C.copy(); L = [order.index(x) for x in ('LeftUpLeg', 'LeftLeg')]; R_ = [order.index(x) for x in ('RightUpLeg', 'RightLeg')]
    for i in L: C[:, i] = np.einsum('ij,tjk->tik', rot('Z', -th), C[:, i])
    for i in R_: C[:, i] = np.einsum('ij,tjk->tik', rot('Z', th), C[:, i])
    # both feet stay where they are: the hips move over them
    C = np.concatenate([C, C[-2:0:-1]]); m = np.concatenate([m, m[-2:0:-1]]); ys = np.array([-min(soles(head, g)[0]) for g in C]); r = m - m.mean(0); r[:, 1] = ys; feet = np.array([soles(head, g)[1] for g in C]); print('stand:', f, len(C))
    r[:, [0, 2]] = -np.array([(p[order.index('LeftFoot')] + p[order.index('RightFoot')])[[0, 2]] / 2 for p in feet]); out.append(save_move('stand', head, C, r, len(C) / 15))
    for n, g in (('rest', np.array([np.eye(3)] * NB)), ('walk', G0), ('stand', C[0])): p = pose(head, g); a, b, ne = (order.index(x) for x in ('LeftArm', 'RightArm', 'Neck')); print('  shoulders', n, 'apart %.3f' % np.linalg.norm(p[a] - p[b]), 'below the neck %.3f' % (p[ne][1] - (p[a][1] + p[b][1]) / 2))
    h = json.dumps(dict(bones=order, moves=[m for m, _ in out], hip=hip.tolist())).encode(); h += b' ' * (-len(h) % 4); open(f'{OUT}/moves.bin', 'wb').write(b'MOV1' + struct.pack('<I', len(h)) + h + b''.join(b for _, b in out))
heads = {n: make(n, o) for n, o in PEOPLE.items() if not ONLY or n in ONLY}
if 'ben' in heads: moves(heads['ben'])
