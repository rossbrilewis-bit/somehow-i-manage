# Photographs a big scanned tree from the side under an even sky, for trees that are only ever seen from a distance.
#   python3 tools/trees.py <raw folder> <out folder> name...
import bpy, sys, os, math
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
JOBS = {'fir': ('fir_tree_01', 0), 'fir1': ('fir_tree_01', 1), 'pine': ('pine_tree_01', 0), 'sap': ('fir_sapling_medium', 0), 'sap1': ('fir_sapling_medium', 1), 'leafy': ('tree_small_02', 0), 'island': ('island_tree_02', 0), 'jac': ('jacaranda_tree', 0), 'quiver': ('quiver_tree_01', 0), 'quiver1': ('quiver_tree_02', 0), 'searsia': ('searsia_lucida', 0)}
for name in sys.argv[3:]:
    src, k = JOBS[name]; bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{SRC}/{src}/{src}.gltf'); sc = bpy.context.scene; ms = [o for o in sc.objects if o.type == 'MESH']; print(name, [(o.name, len(o.data.polygons), [round(v, 1) for v in o.dimensions]) for o in ms], flush=True)
    top = sorted({o.name.split('_LOD')[0] for o in ms}); keep = [o for o in ms if o.name == sorted(ms, key=lambda q: q.name)[min(k, len(ms) - 1)].name]
    for o in ms:
        if o not in keep: o.hide_render = True
    pts = [keep[0].matrix_world @ __import__('mathutils').Vector(c) for c in keep[0].bound_box]; lo = [min(p[i] for p in pts) for i in range(3)]; hi = [max(p[i] for p in pts) for i in range(3)]; cx, cy, cz = [(a + b) / 2 for a, b in zip(lo, hi)]; w, h = max(hi[0] - lo[0], .1), hi[2] - lo[2]
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; asp = w / h; H = 1024; W = max(256, int(H * asp / 64 + .999) * 64); cam.data.ortho_scale = h * max(1, W / H) * 1.01; cam.location = (cx, lo[1] - 30, cz); cam.rotation_euler = (math.pi / 2, 0, 0); cam.data.clip_end = 200; sc.collection.objects.link(cam); sc.camera = cam
    wd = bpy.data.worlds.new('w'); sc.world = wd; wd.use_nodes = True; bg = wd.node_tree.nodes.get('Background') or wd.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = 1.05; out = wd.node_tree.nodes.get('World Output') or wd.node_tree.nodes.new('ShaderNodeOutputWorld'); wd.node_tree.links.new(bg.outputs[0], out.inputs[0])
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = False; sc.cycles.transparent_max_bounces = 24; sc.cycles.max_bounces = 3; sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = W, H; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True); print('ok', name, W, H, 'metres', round(w, 2), round(h, 2), flush=True)
