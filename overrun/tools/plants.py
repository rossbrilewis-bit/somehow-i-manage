"""Pictures of small plants seen from the side, four to a sheet, for the undergrowth. usage: python plants.py KIND OUT_DIR (scans under $PH/mod)"""
import bpy, sys, os, math, numpy as np, OpenEXR
from PIL import Image
PH = os.environ['PH']; kind, out = sys.argv[-2:]; rng = np.random.default_rng(3); os.makedirs(out, exist_ok=True)
K = {'grass': dict(src=['grass_medium_01', 'grass_medium_02', 'grass_bermuda_01'], n=46, w=1.0, h=.42, tint=(.95, 1, .75), scale=(1.1, 1.9)), 'dead': dict(src=['grass_medium_01', 'grass_medium_02'], n=30, w=1.0, h=.42, tint=(1.5, 1.15, .62), scale=(1.1, 1.8)), 'fern': dict(src=['fern_02'], n=3, w=1.7, h=.85, tint=(.95, 1, .8), scale=(1.0, 1.5)),
     'shrub': dict(src=['shrub_02'], n=3, w=2.4, h=1.5, tint=(1, 1, .85), scale=(.8, 1.1)), 'heath': dict(src=['wild_rooibos_bush'], n=4, w=1.3, h=.8, tint=(1.2, 1.05, .8), scale=(1, 1.4)), 'weeds': dict(src=['nettle_plant', 'grass_medium_01', 'shrub_03'], n=16, w=1.2, h=.6, tint=(1, 1, .85), scale=(1.0, 1.5))}[kind]
bpy.ops.wm.read_factory_settings(use_empty=True); src = []
for a in K['src']:
    b4 = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/mod/{a}/{a}.gltf'); new = [o for o in bpy.data.objects if o not in b4 and o.type == 'MESH']
    al = next((f for f in os.listdir(f'{PH}/mod/{a}') if f.lower().endswith('alpha.png')), None)
    for m in {m for o in new for m in o.data.materials}:
        nt = m.node_tree; p = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
        if al and not (a == 'wild_rooibos_bush' and m.name.startswith('wild_rooibos_bush.') ): t = nt.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(f'{PH}/mod/{a}/{al}'); t.image.colorspace_settings.name = 'Non-Color'; nt.links.new(t.outputs[0], p.inputs['Alpha'])
    for o in new: o.location = (0, 0, -50); src.append(o)
sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = 32; sc.cycles.use_denoising = False; sc.cycles.max_bounces = 2; sc.cycles.transparent_max_bounces = 32; sc.render.film_transparent = True; sc.cycles.pixel_filter_type = 'BOX'; vl = sc.view_layers[0]; vl.use_pass_diffuse_color = vl.use_pass_normal = vl.use_pass_ambient_occlusion = True; sc.render.image_settings.media_type = 'MULTI_LAYER_IMAGE'; sc.render.image_settings.file_format = 'OPEN_EXR_MULTILAYER'
w = bpy.data.worlds.new('w'); sc.world = w; w.light_settings.distance = .3; bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, -.004)); bpy.context.object.visible_camera = False
cd = bpy.data.cameras.new('c'); cd.type = 'ORTHO'; cam = bpy.data.objects.new('c', cd); sc.collection.objects.link(cam); sc.camera = cam; cam.location = (0, -20, K['h'] / 2 - .01); cam.rotation_euler = (math.pi / 2, 0, 0); cd.ortho_scale = K['w']; cd.sensor_fit = 'HORIZONTAL'; W, H = 512, 256; sc.render.resolution_x = W; sc.render.resolution_y = H; sc.render.pixel_aspect_y = max(1, (K['h'] / K['w']) / (H / W)); sc.render.pixel_aspect_x = max(1, (H / W) / (K['h'] / K['w'])); cells = []
for c in range(4):
    made = []
    for i in range(K['n']):
        s = src[int(rng.integers(len(src)))]; o = s.copy(); sc.collection.objects.link(o); k = rng.uniform(*K['scale']); o.scale = (k, k, k); u = rng.uniform(-1, 1); o.location = (u * abs(u) ** .3 * K['w'] * .36 if K['n'] > 4 else u * K['w'] * .18, rng.uniform(-.25, .25) * K['w'], 0); o.rotation_mode = 'XYZ'; o.rotation_euler = (math.pi / 2, 0, rng.uniform(0, 6.28)); made.append(o)
    sc.render.filepath = f'{out}/_{kind}.exr'; bpy.ops.render.render(write_still=True); ch = {}
    with OpenEXR.File(f'{out}/_{kind}.exr', separate_channels=True) as e:
        for part in e.parts:
            for k, v in part.channels.items(): ch[k] = np.array(v.pixels, 'f4')
    g = lambda s: next(v for k, v in ch.items() if k.endswith(s)); al = g('Combined.A'); col = np.stack([g('Diffuse Color.' + q) if any(k.endswith('Diffuse Color.' + q) for k in ch) else g('DiffCol.' + q) for q in 'RGB'], -1); ao = g('Ambient Occlusion.R') if any(k.endswith('Ambient Occlusion.R') for k in ch) else g('AO.R')
    cells.append((col / np.maximum(al, .02)[..., None], al, np.clip(ao / np.maximum(al, .02), 0, 1)))
    for o in made: bpy.data.objects.remove(o)
def bleed(c, a, n=24):
    c = c * (a[..., None] > .3); w_ = (a > .3).astype('f4')
    for _ in range(n):
        s = sum(np.roll(np.roll(c * w_[..., None], i, 0), j, 1) for i, j in ((0, 1), (1, 0), (0, -1), (-1, 0))); k = sum(np.roll(np.roll(w_, i, 0), j, 1) for i, j in ((0, 1), (1, 0), (0, -1), (-1, 0))); m = (w_ == 0) & (k > 0); c[m] = s[m] / k[m][:, None]; w_[m] = 1
    c[w_ == 0] = c[w_ > 0].mean(0); return c
f = lambda i: np.concatenate([np.concatenate([cells[0][i], cells[1][i]], 1), np.concatenate([cells[2][i], cells[3][i]], 1)], 0); al = f(1); c = np.clip(bleed(np.clip(f(0) * np.array(K['tint']), 0, 1) * (.4 + .6 * f(2)[..., None]), al), 0, 1); c = np.where(c < .0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - .055)
Image.fromarray((np.dstack([c, np.clip(al, 0, 1)]) * 255 + .5).astype('u1'), 'RGBA').save(f'{out}/p_{kind}.png'); os.remove(f'{out}/_{kind}.exr')
