"""Grows branches, fronds and tufts, photographs them flat, and saves cut-out cards. Usage: foliage_tex.py  -> <cache>/ph/models/g_tex/*.png"""
import bpy, math, os, sys, numpy as np
from PIL import Image, ImageFilter
OUT = os.environ.get('CB_CACHE', '/tmp/claude-0/s/315556621083/scratchpad') + '/ph/models/g_tex/'; os.makedirs(OUT, exist_ok=True); R = np.random.default_rng(5); V = lambda *a: np.array(a, float)
TMP = OUT + f'_{os.getpid()}.tmp.png'
class Sh:
    def __init__(s): s.v, s.f, s.c = [], [], []
    def quad(s, a, b, c, d, col): n = len(s.v); s.v += [a, b, c, d]; s.f.append((n, n + 1, n + 2, n + 3)); s.c += [col] * 4
    def stick(s, a, b, w, col, w1=None):
        d = b - a; p = V(-d[1], d[0], 0); p = p / (np.linalg.norm(p) + 1e-9); w1 = w if w1 is None else w1; z = V(0, 0, w * .6); m = (a + b) / 2 + z; s.quad(a - p * w, b - p * w1, b + z, a + z, col); s.quad(a + z, b + z, b + p * w1, a + p * w, col)
    def leaf(s, a, d, L, W, col, up=0.0, fold=.35, roll=0.0, n=4, tip=1.0):
        d = d / np.linalg.norm(d); p = np.cross(d, V(0, 0, 1)); p = p / (np.linalg.norm(p) + 1e-9); z = np.cross(p, d); p = p * math.cos(roll) + z * math.sin(roll); z = np.cross(p, d); prev = None
        for i in range(n + 1):
            t = i / n; w = W * (math.sin(math.pi * min(1, t ** .8 * .97 + .03)) ** .8) * (1 if t < .5 else 1 - (1 - tip) * 0); m = a + d * L * t + z * up * L * t * t; l, r = m - p * w + z * w * fold, m + p * w + z * w * fold
            if prev is not None: s.quad(prev[0], l, m, prev[1], col); s.quad(prev[1], m, r, prev[2], col * .93)
            prev = (l, m, r)
def shot(name, sh, box, px=(1024, 1024), sun=.0):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; v = np.array(sh.v); me = bpy.data.meshes.new('m'); me.from_pydata(v.tolist(), [], sh.f); ca = me.color_attributes.new('c', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([np.array(sh.c).clip(0, 1), np.ones((len(v), 1))], 1).astype('f').ravel()); ob = bpy.data.objects.new('o', me); sc.collection.objects.link(ob)
    m = bpy.data.materials.new('m'); m.use_nodes = True; nt = m.node_tree; bs = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'c'; nt.links.new(at.outputs[0], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = .6; tr = nt.nodes.new('ShaderNodeBsdfTranslucent'); nt.links.new(at.outputs[0], tr.inputs[0]); mx = nt.nodes.new('ShaderNodeMixShader'); mx.inputs[0].default_value = .25; nt.links.new(bs.outputs[0], mx.inputs[1]); nt.links.new(tr.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL').inputs[0]); me.materials.append(m)
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    l = bpy.data.objects.new('s', bpy.data.lights.new('s', 'SUN')); l.data.energy = .9; l.rotation_euler = (.5, .4, 0); sc.collection.objects.link(l)
    x0, y0, x1, y1 = box; cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam; cam.data.type = 'ORTHO'; cam.location = ((x0 + x1) / 2, (y0 + y1) / 2, 20); cam.data.ortho_scale = max(x1 - x0, y1 - y0); sc.render.pixel_aspect_x = 1
    asp = (x1 - x0) / (y1 - y0); W = px[0]; H = int(W / asp) if asp >= 1 else px[1]; W = W if asp >= 1 else int(H * asp); sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 3; sc.render.film_transparent = True; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.view_settings.view_transform = 'Standard'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = TMP; bpy.ops.render.render(write_still=True)
    im = Image.open(TMP).convert('RGBA').resize((1024, 1024), Image.LANCZOS); a = np.asarray(im, float) / 255; al = a[..., 3:]; c = a[..., :3]; k, w = c * al, al.copy()
    for r in (2, 4, 8, 16, 32, 64, 128):  # bleed colour outwards so mips stay clean
        B = lambda q: np.asarray(Image.merge('RGB', [Image.fromarray((q[..., i] * 255).clip(0, 255).astype('uint8')) for i in range(3)]).filter(ImageFilter.GaussianBlur(r)), float) / 255
        kb, wb = B(c * al if r == 2 else k), B(np.repeat(w, 3, 2)); f = wb[..., :1] > .02; e = np.where(f, kb / np.maximum(wb, .02), 0); un = (w < .5); c = np.where(un & f, e, c); w = np.maximum(w, f * 1.0); k = c * w
    av = (a[..., :3] * al).sum((0, 1)) / al.sum(); c = np.where(w < .5, av, c); o = np.concatenate([c, al], 2); Image.fromarray((o * 255).clip(0, 255).astype('uint8')).save(OUT + name + '.png'); print('##', name, len(sh.f), 'cover', round(float(al.mean()), 2), flush=True)
J = lambda c, k=.2: np.array(c) * (1 + R.normal(0, k)) * (1 + R.normal(0, k * .3, 3))
def fir():
    s = Sh(); br = V(.12, .075, .045)
    def twig(a, d, L, z0, lv):
        n = int(L / .0085); d = d / np.linalg.norm(d); p = V(-d[1], d[0], 0); s.stick(a, a + d * L, .004 if lv else .008, br, .002)
        for i in range(n):
            t = (i + .5) / n; q = a + d * L * t
            for sg in (-1, 1): ll = .046 * (1 - .55 * t ** 3) * R.uniform(.8, 1.15); e = d * .62 + p * sg * .8 + V(0, 0, R.uniform(-.1, .5)); s.leaf(q, e, ll, .0017, J((.060, .115, .045) if t < .8 else (.10, .175, .06), .22), n=1, fold=0) if False else s.quad(q - d * .0022, q + d * .0022, q + e / np.linalg.norm(e) * ll + d * .0012, q + e / np.linalg.norm(e) * ll - d * .0012, J((.055, .105, .045) if t < .82 else (.10, .175, .06), .22))
    s.stick(V(0, 0, 0), V(1, 0, 0), .012, br, .004); twig(V(.5, 0, .01), V(1, 0, 0), .5, 0, 0)
    for i in range(23):
        t = .05 + i * .04
        for sg in (-1, 1):
            L = .47 * (1 - t) ** .75 * min(1, .45 + t * 3) * R.uniform(.85, 1.1) + .03; a = V(t + R.uniform(-.01, .01), 0, R.uniform(-.02, .02)); d = V(.62, sg * .78, R.uniform(-.1, .1)); twig(a, d, L, 0, 1)
            for k in range(int(L / .07)):
                u = (k + .6) * .07 / L
                if u < .9: d2 = V(.62 + .5 * (1 if k % 2 else -.9), sg * .78 + .2, 0) if k % 2 else V(.99, sg * -.05, 0); twig(a + d / np.linalg.norm(d) * L * u, d2, L * .42 * (1 - u * .7), 0, 2)
    shot('fir', s, (-.0, -.42, 1.04, .42))
def leafy(name, col, col2, L, W, n, dens=1.0):
    s = Sh(); br = V(.13, .10, .07)
    def grow(a, d, l, lv):
        steps = 5; p = a
        for i in range(steps):
            d = d + V(*R.normal(0, .16, 2), R.normal(0, .1)); d /= np.linalg.norm(d); q = p + d * l / steps; s.stick(p, q, .009 / (lv + 1), br, .008 / (lv + 1))
            if lv < 2 and i > 0:
                for sg in (-1, 1):
                    if R.random() < .85: an = sg * R.uniform(.5, 1.0); e = V(d[0] * math.cos(an) - d[1] * math.sin(an), d[0] * math.sin(an) + d[1] * math.cos(an), R.uniform(-.2, .3)); grow(q, e, l * R.uniform(.45, .62), lv + 1)
            if lv > 0 or i > 2:
                for _ in range(int(n * dens + R.random())): an = R.uniform(-1.4, 1.4); e = V(d[0] * math.cos(an) - d[1] * math.sin(an), d[0] * math.sin(an) + d[1] * math.cos(an), R.uniform(-.3, .5)); s.leaf(q + V(0, 0, R.uniform(-.05, .08)), e, L * R.uniform(.7, 1.15), W * R.uniform(.8, 1.1), J(col if R.random() < .7 else col2, .2), up=R.uniform(-.4, .1), roll=R.uniform(-.7, .7), n=3)
            p = q
    for k in range(5): a = -1.15 + k * .575; grow(V(0, -.45, 0), V(math.sin(a), math.cos(a), R.uniform(-.1, .2)), .85 - .12 * abs(k - 2), 0)
    shot(name, s, (-1.12, -.5, 1.12, 1.18))
def palm(name, col, n=52, L=.30, W=.011, droop=.5):
    s = Sh(); s.stick(V(0, 0, 0), V(1, 0, 0), .012, V(.28, .27, .12), .003)
    for i in range(n):
        t = .05 + .95 * i / n
        for sg in (-1, 1): l = L * (math.sin(math.pi * (t * .82 + .13)) ** .7) * R.uniform(.88, 1.06); s.leaf(V(t, 0, .01), V(.55 + t * .5, sg * .95, R.uniform(-.05, .15)), l, W, J(col if R.random() > .08 else (.30, .25, .10), .2), up=-droop * R.uniform(0, .5), n=4, fold=.5)
    shot(name, s, (0, -.31, 1.05, .31))
def fern():
    s = Sh(); s.stick(V(0, 0, 0), V(1, 0, 0), .006, V(.16, .16, .06), .002)
    for i in range(34):
        t = .06 + .94 * i / 34; l = .27 * math.sin(math.pi * min(1, t * .72 + .28)) ** .9 + .01
        for sg in (-1, 1):
            d = V(.35, sg * .94, 0); d /= np.linalg.norm(d); a = V(t, 0, 0); m = max(3, int(l / .014)); s.stick(a, a + d * l, .0025, V(.14, .2, .06), .001)
            for k in range(m):
                u = (k + .5) / m; ll = .046 * (1 - u * .7) * (l / .27) ** .4
                for g in (-1, 1): p = V(-d[1], d[0], 0) * g; s.leaf(a + d * l * u + V(0, 0, .002), p + d * .5, ll, .0088, J((.10, .20, .05), .18), n=2, fold=.2)
    shot('fern', s, (0, -.30, 1.05, .30))
def grass(name, cols, n=520, h=.85, w=.006, lean=.35):
    s = Sh()
    for i in range(n):
        x = R.uniform(-.44, .44) * R.uniform(.5, 1); a = V(x, 0, R.uniform(-.2, .2)); l = h * R.uniform(.35, 1) * (1 - abs(x) * .7); b = R.normal(0, lean) + x * .8; p = a; col = J(cols[R.integers(len(cols))], .2)
        for k in range(6): t0, t1 = k / 6, (k + 1) / 6; q = a + V(b * l * t1 ** 2, l * t1 * (1 - .15 * abs(b) * t1), 0); ww = w * (1 - t1 * .9); s.quad(p - V(w * (1 - t0 * .9), 0, 0), p + V(w * (1 - t0 * .9), 0, 0), q + V(ww, 0, 0), q - V(ww, 0, 0), col * (.45 + .55 * t1)); p = q
    shot(name, s, (-.5, 0, .5, .86))
def ivy():
    s = Sh()
    for i in range(1500):
        x, y = R.uniform(-.5, .5), R.uniform(-.5, .5); e = max(abs(x), abs(y)) * 2
        if R.random() < (e - .55) * 1.7 + .25 * math.sin(x * 19) * math.cos(y * 17): continue
        an = R.uniform(-.9, .9) - math.pi / 2; s.leaf(V(x, y, R.uniform(0, .12)), V(math.cos(an), math.sin(an), .2), .055 * R.uniform(.6, 1.2), .024, J((.055, .125, .035) if R.random() < .75 else (.12, .20, .05), .22), roll=R.uniform(-.4, .4), n=3, up=-.2)
    shot('ivy', s, (-.52, -.55, .52, .49))
def vine():
    s = Sh()
    for k in range(9):
        x = -.4 + k * .1 + R.uniform(-.03, .03); L = R.uniform(.45, 1); p = V(x, .5, 0)
        for i in range(int(L * 30)):
            q = p + V(R.normal(0, .004), -.0333, 0); s.stick(p, q, .0022, V(.12, .12, .05)); p = q
            for sg in (-1, 1): s.leaf(q + V(0, 0, .01), V(sg * .8, -.6 + R.uniform(-.4, .4), .2), .045 * R.uniform(.6, 1.2), .014, J((.07, .15, .04), .22), n=3, up=-.3)
    shot('vine', s, (-.5, -.52, .5, .5))
F = dict(fir=fir, leaf=lambda: leafy('leaf', (.085, .15, .035), (.16, .22, .05), .10, .029, 3), plane=lambda: leafy('plane', (.16, .19, .05), (.30, .24, .06), .12, .043, 2.6), jung=lambda: leafy('jung', (.045, .11, .028), (.09, .17, .04), .18, .052, 2), olive=lambda: leafy('olive', (.15, .17, .10), (.20, .22, .14), .10, .015, 4), palm=lambda: palm('palm', (.13, .19, .055)), broad=lambda: palm('broad', (.07, .16, .035), 15, .30, .034, .3), fern=fern, grass=lambda: grass('grass', [(.13, .19, .05), (.19, .22, .07), (.28, .25, .11)]), dry=lambda: grass('dry', [(.42, .34, .18), (.34, .27, .14), (.22, .20, .09)], 300, .85, .005, .5), reed=lambda: grass('reed', [(.05, .13, .03), (.09, .18, .04)], 90, .85, .022, .55), ivy=ivy, vine=vine)
for k in sys.argv[1:] or F: F[k]()
if os.path.exists(TMP): os.remove(TMP)
