"""Turns Poly Haven's photoscanned trees (hundreds of thousands of triangles) into something a phone can draw by the thousand.
Near: a real trunk and about a hundred cards, each with a picture of a real branch on it. Far: pictures of the whole tree from eight sides.
usage: python trees.py KIND OUT_DIR   (needs bpy, numpy, OpenEXR, Pillow, scikit-learn; scans under $PH/mod)"""
import bpy, sys, os, math, json, numpy as np
from mathutils import Matrix, Vector
from sklearn.cluster import MiniBatchKMeans
from PIL import Image
import OpenEXR
PH = os.environ['PH']; kind, out = sys.argv[-2:]; os.makedirs(out, exist_ok=True); rng = np.random.default_rng(5)
K = {  # source, node, leaf material ends with, alpha file, cards, height wanted, leaf colour change (multiply), cells
 'cedar': dict(src='fir_tree_01', node='c', leaf='twig', a='twig_alpha', n=70, h=27, tint=(1.02, .98, .82)),
 'fir': dict(src='fir_tree_01', node='c', leaf='twig', a='twig_alpha', n=120, h=15, tint=(.95, 1, .95)),
 'sapling': dict(src='fir_sapling_medium', node='c', leaf='twigs', a='twigs_alpha', n=60, h=6, tint=(1, 1, .9)),
 'maple': dict(src='tree_small_02', node='', leaf='leaves', a='leaves_alpha', n=110, h=9, tint=None, hue=(1.75, .62, .28)),
 'oak': dict(src='tree_small_02', node='', leaf='leaves', a='leaves_alpha', n=110, h=11, tint=(.95, 1, .9)),
 'park': dict(src='jacaranda_tree', node='', leaf='leaves', a='leaves_alpha', n=170, h=17, tint=(.92, 1, .8)),
 'bush': dict(src='searsia_lucida', node='0', leaf='leaves', a='Alpha', n=40, h=2.4, tint=(1, 1, .9)),
 'dry': dict(src='searsia_burchellii', node='0', leaf='leaves', a='Alpha', n=46, h=3, tint=(1.1, 1, .8)),
 'quiver': dict(src='quiver_tree_01', node='', leaf='leaf', a=None, n=60, h=5, tint=(1, 1, 1)),
}[kind]
src = K['src']; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{PH}/mod/{src}/{src}.gltf')
obs = [o for o in bpy.data.objects if o.type == 'MESH']
if src == 'fir_tree_01': obs = [o for o in obs if o.name.startswith(f'fir_tree_01_{K["node"]}')]
elif K['node'] == '0': obs = obs[:1]
elif K['node']: obs = [o for o in obs if o.name.rstrip('0123456789._LOD').endswith('_' + K['node'])] or obs[-1:]
ob = obs[0]; me = ob.data; print('using', ob.name, len(me.polygons))
nv = len(me.vertices); P = np.empty(nv * 3, 'f4'); me.vertices.foreach_get('co', P); P = P.reshape(-1, 3)
R = np.array(ob.matrix_world.to_3x3()); P = P @ R.T; P -= [0, 0, P[:, 2].min()]
nl = len(me.loops); LV = np.empty(nl, 'i4'); me.loops.foreach_get('vertex_index', LV); UV = np.empty(nl * 2, 'f4'); me.uv_layers[0].data.foreach_get('uv', UV); UV = UV.reshape(-1, 2)
MI = np.empty(len(me.polygons), 'i4'); me.polygons.foreach_get('material_index', MI); LV = LV.reshape(-1, 3); UV = UV.reshape(-1, 3, 2)
mats = [m for m in me.materials]; leafi = [i for i, m in enumerate(mats) if m.name.split('.')[0].endswith(K['leaf'])][0]
def tex(m, want):
    for n in m.node_tree.nodes:
        if n.type == 'TEX_IMAGE' and n.image and want in n.image.name: return n.image
leafimg = tex(mats[leafi], 'diff')
S = K['h'] / P[:, 2].max(); P *= S; H = K['h']
L = MI == leafi; T = P[LV[L]]; TU = UV[L]; C = T.mean(1)
km = MiniBatchKMeans(K['n'], random_state=3, batch_size=4096, n_init=2).fit((C[rng.choice(len(C), min(len(C), 60000), False)] * [1, 1, 1.5]).astype('f4')); lab = km.predict(np.ascontiguousarray((C * [1, 1, 1.5]).astype('f4')))
if kind == 'cedar':  # tall and bare below, thick above: lift each branch whole, and add a second set turned round
    parts, us, ls = [], [], []
    for turn in range(3):
        a = turn * 2.2; r = np.array([[math.cos(a), -math.sin(a), 0], [math.sin(a), math.cos(a), 0], [0, 0, 1]]); t = T @ r.T
        cen = np.array([t[lab == i].reshape(-1, 3).mean(0) for i in range(K['n'])]); lo, hi = np.percentile(cen[:, 2], [6, 100]); up = np.clip((cen[:, 2] - lo) / (hi - lo) + turn * .02, 0, 1); z2 = 9 + up ** .85 * 18; k = np.clip(1.25 - .75 * up, .45, 1.2)
        sc = .8; new = (t - cen[lab][:, None]) * sc + (cen * [.62, .62, 0] * k[:, None] + np.stack([0 * z2, 0 * z2, z2], 1))[lab][:, None]
        parts.append(new); us.append(TU); ls.append(lab + turn * K['n'])
    T = np.concatenate(parts); TU = np.concatenate(us); lab = np.concatenate(ls); K['n'] *= 3; C = T.mean(1); T[..., 2] *= H / T[..., 2].max(); C = T.mean(1)
# ---- the trunk
def new_mesh(name, V, F, uv, mat):
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], F.tolist()); u = m.uv_layers.new(); u.data.foreach_set('uv', np.asarray(uv, 'f4').reshape(-1)); m.materials.append(mat); m.shade_smooth(); o = bpy.data.objects.new(name, m); bpy.context.scene.collection.objects.link(o); return o
def flat(img, alpha=None, name='m', tint=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree; b = nt.nodes['Principled BSDF']; t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; nt.links.new(t.outputs[0], b.inputs['Base Color'])
    if alpha: a = nt.nodes.new('ShaderNodeTexImage'); a.image = bpy.data.images.load(alpha); a.image.colorspace_settings.name = 'Non-Color'; nt.links.new(a.outputs[0], b.inputs['Alpha'])
    return m
a = K['a']; alpha = f'{PH}/mod/{src}/{a}.png' if a else None; leafmat = flat(leafimg, alpha, 'leaf'); barks = []
if kind == 'cedar':
    seg, rows = 10, 14; V, F, U = [], [], []; img = bpy.data.images.load(f'{PH}/tex/japanese_cedar_bark/Diffuse.jpg')
    for j in range(rows + 1):
        z = H * .97 * (j / rows) ** 1.5; r = .36 * (1 - .82 * z / H) + .22 * math.exp(-z * 1.6)
        for i in range(seg): a_ = i / seg * 2 * math.pi; f = 1 + .13 * math.sin(a_ * 3 + 1) * math.exp(-z * .8) + .05 * math.sin(a_ * 5 + z); V.append((math.cos(a_) * r * f + .12 * math.sin(z * .2), math.sin(a_) * r * f, z - .15 * (j == 0)))
    for j in range(rows):
        for i in range(seg):
            n = (i + 1) % seg; F.append((j * seg + i, j * seg + n, j * seg + seg + n, j * seg + seg + i)); z0, z1 = V[j * seg][2], V[j * seg + seg][2]; U += [(i / seg * 2, z0 / 2.2), ((i + 1) / seg * 2, z0 / 2.2), ((i + 1) / seg * 2, z1 / 2.2), (i / seg * 2, z1 / 2.2)]
    barks.append(new_mesh('bark', np.array(V), np.array(F), U, flat(img, None, 'bark'))); barkimg = img
else:
    big = max((i for i in range(len(mats)) if i != leafi), key=lambda i: (('trunk' in mats[i].name) * 10 + (('bark' in mats[i].name) or mats[i].name.split('.')[0] == src) * 5, (MI == i).sum())); barkimg = tex(mats[big], 'diff')
    for i in range(len(mats)):
        if i == leafi or not (MI == i).any(): continue
        q = LV[MI == i]; ids, inv = np.unique(q, return_inverse=True); o = new_mesh('bark%d' % i, P[ids], inv.reshape(-1, 3), UV[MI == i], flat(tex(mats[i], 'diff') or barkimg, None, 'bark%d' % i)); barks.append(o)
leafob = None
def leaves(sel):
    t = T[sel].reshape(-1, 3); return new_mesh('leaves', t, np.arange(len(t)).reshape(-1, 3), TU[sel], leafmat)
# ---- rendering: colour, which way it faces, and how covered it is, with no light in it
for o in list(bpy.data.objects):
    if o.type != 'MESH' or not (o.name.startswith('bark')): bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2; sc.cycles.transparent_max_bounces = 24; sc.render.film_transparent = True; sc.cycles.pixel_filter_type = 'BOX'
vl = sc.view_layers[0]; vl.use_pass_diffuse_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = True; sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = 2.5
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam
def shot(centre, right, up, wide, high, px, py):
    right = Vector(right).normalized(); up = Vector(up).normalized(); back = right.cross(up).normalized(); cam.matrix_world = Matrix.Translation(Vector(centre) + back * 40) @ Matrix((right, up, back)).transposed().to_4x4(); cd.clip_end = 100; cd.sensor_fit = 'HORIZONTAL'; cd.ortho_scale = wide
    sc.render.resolution_x, sc.render.resolution_y = px, py; sc.render.pixel_aspect_x = 1; sc.render.pixel_aspect_y = 1; sc.render.filepath = f'{out}/_{kind}.exr'; bpy.ops.render.render(write_still=True)
    ch = {}
    with OpenEXR.File(f'{out}/_{kind}.exr', separate_channels=True) as e:
        for part in e.parts:
            for k, v in part.channels.items(): ch[k] = np.array(v.pixels, 'f4')
    g = lambda s: next(v for k, v in ch.items() if k.endswith(s)); al = g('Combined.A'); col = np.stack([g(('Diffuse Color.' + c)) if any(k.endswith('Diffuse Color.' + c) for k in ch) else g('DiffCol.' + c) for c in 'RGB'], -1)
    ao = g('Ambient Occlusion.R') if any(k.endswith('Ambient Occlusion.R') for k in ch) else g('AO.R'); n = np.stack([g('Normal.' + c) for c in 'XYZ'], -1); A = np.maximum(al, .02)[..., None]
    N = np.stack([n @ np.array(right), n @ np.array(up), n @ np.array(back)], -1); N[..., 2] = np.abs(N[..., 2]); N /= np.maximum(np.linalg.norm(N, axis=-1, keepdims=True), .01); N[al < .02] = (0, 0, 1)
    return np.clip(col / A, 0, 1), np.clip(al, 0, 1), N, np.clip(ao / A[..., 0], 0, 1)
def bleed(c, a, n=24):
    c = c * (a[..., None] > .25); w_ = (a > .25).astype('f4')
    for _ in range(n):
        s = sum(np.roll(np.roll(c * w_[..., None], i, 0), j, 1) for i, j in ((0, 1), (1, 0), (0, -1), (-1, 0))); k = sum(np.roll(np.roll(w_, i, 0), j, 1) for i, j in ((0, 1), (1, 0), (0, -1), (-1, 0))); m = (w_ == 0) & (k > 0); c[m] = s[m] / k[m][:, None]; w_[m] = 1
    mean = c[w_ > 0].mean(0) if (w_ > 0).any() else 0; c[w_ == 0] = mean; return c
srgb = lambda x: np.where(x < .0031308, x * 12.92, 1.055 * np.maximum(x, 1e-6) ** (1 / 2.4) - .055)
def tinted(c, leafy):
    if K.get('hue'): l = c @ np.array([.3, .6, .1]); g = np.clip((c[..., 1] - c[..., 0] * .92) * 14, 0, 1)[..., None]; return c * (1 - g) + g * np.clip(l[..., None] * np.array(K['hue']) * 1.5, 0, 1)
    return np.clip(c * np.array(K['tint']), 0, 1)
def save(name, col, al, N, ao): # the colour keeps some of the shade from inside the tree
    c = bleed(tinted(col, 1) * (.35 + .65 * ao[..., None]), al); n = bleed(N, al, 8); Image.fromarray((np.dstack([srgb(c), al]) * 255 + .5).astype('u1'), 'RGBA').save(f'{out}/{name}.png'); Image.fromarray(np.dstack([n[..., 0] * 127 + 128, n[..., 1] * 127 + 128, n[..., 2] * 127 + 128]).clip(0, 255).astype('u1')).save(f'{out}/{name}_n.png')
# far: eight sides of the whole tree
full = leaves(np.ones(len(T), bool)); allp = np.concatenate([T.reshape(-1, 3)[::7], *[np.array([o.matrix_world @ v.co for v in o.data.vertices]) for o in barks]]); rad = np.percentile(np.hypot(allp[:, 0], allp[:, 1]), 99.7) * 1.04; top = allp[:, 2].max() * 1.01
CW, CH = 256, 512; res = [shot((0, 0, top / 2), (math.cos(t), math.sin(t), 0), (0, 0, 1), 2 * rad, top, CW, int(round(CW * top / (2 * rad)))) for t in np.arange(8) / 8 * 2 * math.pi]
def fit(a): return np.array(Image.fromarray(a.astype('f4')).resize((CW, CH), Image.BOX if a.shape[0] > CH else Image.BILINEAR))
res = [[np.dstack([fit(c[..., i]) for i in range(3)]), fit(al), np.dstack([fit(n[..., i]) for i in range(3)]), fit(ao)] for c, al, n, ao in res]
save(kind + '_far', *[np.concatenate([np.concatenate([r[i] for r in res[:4]], 1), np.concatenate([r[i] for r in res[4:]], 1)], 0) for i in range(4)])
bpy.data.objects.remove(full); [setattr(o, 'hide_render', True) for o in barks]
# near: cards
axis = lambda c: np.array([0, 0, 0.0]) + [0, 0, c[2]]
cards = []
for i in range(K['n']):
    t = T[lab == i]
    if len(t) < 8: continue
    p = t.reshape(-1, 3); c = p.mean(0); q = p - c; w_, v_ = np.linalg.eigh(np.cov(q[::3].T)); n = v_[:, 0]; n = n if n[2] > 0 else -n; o = c - axis(c); o = o / (np.linalg.norm(o) + 1e-6) if np.linalg.norm(o) > .2 else np.array([0, 0, 1.0])
    if kind in ('maple', 'oak', 'park', 'bush', 'dry', 'quiver'): n = n * .5 + o * .5 + rng.normal(size=3) * .35  # leaves face outwards
    u = o - n * (o @ n) / (n @ n); u = u / (np.linalg.norm(u) + 1e-6); n /= np.linalg.norm(n); r = np.cross(u, n); r /= np.linalg.norm(r); n = np.cross(r, u); x, y = q @ r, q @ u; ex, ey = np.percentile(np.abs(x), 99.3) * 1.05, np.percentile(np.abs(y), 99.3) * 1.05
    cards.append(dict(i=i, c=c, r=r, u=u, n=n, ex=ex, ey=ey, m=len(t)))
pick = sorted(cards, key=lambda c: abs(c['ex'] - np.median([d['ex'] for d in cards])) + abs(c['ey'] - np.median([d['ey'] for d in cards])) - .0001 * c['m'])[:24]; pick = [pick[i] for i in (0, 4, 8, 12, 16, 20)]
cw, ch = 341, 512; cells = []
for d in pick:
    o = leaves(lab == d['i']); s = max(d['ex'] / cw * ch, d['ey']); r_ = shot(d['c'], d['r'], d['u'], 2 * d['ex'], 2 * d['ey'], cw, max(8, int(round(cw * d['ey'] / d['ex'])))); bpy.data.objects.remove(o)
    f = lambda a: np.array(Image.fromarray(a.astype('f4')).resize((cw, ch), Image.BILINEAR)); cells.append([np.dstack([f(r_[0][..., i]) for i in range(3)]), f(r_[1]), np.dstack([f(r_[2][..., i]) for i in range(3)]), f(r_[3])])
pad = lambda a: np.concatenate([a, a[:, -1:]], 1)
save(kind + '_leaf', *[pad(np.concatenate([np.concatenate([c[i] for c in cells[:3]], 1), np.concatenate([c[i] for c in cells[3:]], 1)], 0)) for i in range(4)])
# the near mesh, written plainly: Z is up here and Y in the game
crown = T.reshape(-1, 3)[::50]; mid = np.array([0, 0, crown[:, 2].mean()]); half = np.maximum(crown.std(0) * 2, .5); V, N, U, I, B, BN, BU, BI = [], [], [], [], [], [], [], []
for k, d in enumerate(cards):
    s = int(rng.integers(6)); flip = rng.random() < .5; cx, cy = s % 3, s // 3; b = len(V); droop = .18 * d['ey'] if kind in ('cedar', 'fir', 'sapling') else 0; grow = 1.12
    for y in (-1, .1, 1):
        for x in (-1, 1):
            p = d['c'] + d['r'] * d['ex'] * grow * x + d['u'] * d['ey'] * grow * y + np.array([0, 0, -droop * (y > .5)]) + d['n'] * .05 * d['ey'] * (y == .1); q = (p - mid) / half; n = q / (np.linalg.norm(q) + .3) + np.array([0, 0, .55]); n /= np.linalg.norm(n); xx = -x if flip else x
            V.append(p); N.append(n); U.append(((cx + .5 + xx * .49) / 3, 1 - (cy + .5 - y * .49) / 2))
    for a_ in (0, 2): I += [b + a_, b + a_ + 1, b + a_ + 3, b + a_, b + a_ + 3, b + a_ + 2]
bpy.ops.object.select_all(action='DESELECT'); keep = [o for o in barks if kind == 'cedar' or 'trunk' in o.data.materials[0].name or len(barks) <= 2 or len(o.data.polygons) > 3000]
for o in barks:
    o.hide_render = False; n = len(o.data.polygons); lim = 700 if o.data.vertices else 0; big_ = o is max(barks, key=lambda q: q.dimensions.z * q.dimensions.x if 'trunk' not in q.name else 1e9)
    if n > lim: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = max(lim / n, .0005)
    e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); q = e.to_mesh(); q.calc_loop_triangles(); uvl = q.uv_layers[0].data; b = len(B)
    for t in q.loop_triangles:
        for l in t.loops: v = q.vertices[q.loops[l].vertex_index]; B.append(tuple(v.co)); BN.append(tuple(q.loops[l].normal)); BU.append(tuple(uvl[l].uv)); BI.append(len(BI))
    e.to_mesh_clear()
yup = lambda a: np.stack([np.array(a)[:, 0], np.array(a)[:, 2], -np.array(a)[:, 1]], 1).round(4).tolist()
json.dump(dict(leaf=dict(p=yup(V), n=yup(N), u=np.round(U, 4).tolist(), i=I), bark=dict(p=yup(B), n=yup(BN), u=np.round(BU, 4).tolist(), i=BI), far=dict(w=round(float(2 * rad), 3), h=round(float(top), 3))), open(f'{out}/{kind}.json', 'w'))
Image.open(bpy.path.abspath(barkimg.filepath)).convert('RGB').resize((512, 512), Image.LANCZOS).save(f'{out}/{kind}_bark.png') if os.path.exists(bpy.path.abspath(barkimg.filepath)) else barkimg.save_render(f'{out}/{kind}_bark.png')
os.remove(f'{out}/_{kind}.exr'); print('cards', len(cards), 'bark tris', len(BI) // 3, 'size', 2 * rad, top)
