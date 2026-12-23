"""Light one-piece versions of every gun for soldiers seen from a distance:  python tools/gunlod.py [id...]"""
import bpy, sys, os, glob
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public', 'a', 'guns')
ids = [a for a in sys.argv[1:] if not a.startswith('-')] or sorted(os.path.basename(f)[:-4] for f in glob.glob(D + '/*.glb') if not f.endswith('_l.glb'))
for k in ids:
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=f'{D}/{k}.glb')
    ms = [o for o in bpy.data.objects if o.type == 'MESH']; sup = [o for o in ms if o.name.startswith('sup')]; rest = [o for o in ms if o not in sup]
    for o in bpy.data.objects: o.select_set(False)
    for o in rest: o.select_set(True)
    bpy.context.view_layer.objects.active = rest[0]
    if len(rest) > 1: bpy.ops.object.join()
    b = bpy.context.view_layer.objects.active; b.name = 'body'; b.data.name = 'body'
    # weld by place first, or the seams between texture islands tear open
    for o, want in [(b, 1100)] + [(s, 90) for s in sup]:
        bpy.context.view_layer.objects.active = o; w = o.modifiers.new('w', 'WELD'); w.merge_threshold = 1e-5; bpy.ops.object.modifier_apply(modifier='w')
        n = sum(len(p.vertices) - 2 for p in o.data.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, want / n); d.use_collapse_triangulate = True; bpy.ops.object.modifier_apply(modifier='d'); o['n'] = sum(len(p.vertices) - 2 for p in o.data.polygons)
    for o in bpy.data.objects: o.select_set(o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=f'{D}/{k}_l.glb', export_format='GLB', use_selection=True, export_materials='NONE', export_animations=False, export_tangents=False)
    print('##', k, b['n'], 'tris', os.path.getsize(f'{D}/{k}_l.glb') // 1024, 'KB', flush=True)
