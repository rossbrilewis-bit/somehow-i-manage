# Cuts scanned models down to what a phone can draw: python3 tools/models.py <raw folder> <out folder> [names]
import bpy, sys, os, mathutils
SRC, OUT = sys.argv[1], sys.argv[2]; os.makedirs(OUT, exist_ok=True)
# name: (source, triangles, texture size, which object if only one is wanted)
JOBS = {
 'boulder2': ('namaqualand_boulder_02', 2600, 1024), 'boulder3': ('namaqualand_boulder_03', 2600, 1024), 'boulder4': ('namaqualand_boulder_04', 2600, 1024), 'boulder5': ('namaqualand_boulder_05', 2400, 1024), 'boulder6': ('namaqualand_boulder_06', 3000, 1024), 'cliff1': ('namaqualand_cliff_01', 5000, 1024), 'cliff2': ('namaqualand_cliff_02', 6000, 1024), 'rocks1': ('namaqualand_rocks_01', 2600, 512), 'rockface1': ('rock_face_01', 3500, 1024), 'rockface2': ('rock_face_02', 3500, 1024), 'rock9': ('rock_09', 1400, 512),
 'shrub': ('shrub_03', 3000, 512), 'shrub2': ('shrub_02', 3500, 512), 'hydrant': ('fire_hydrant', 1800, 512), 'lamp': ('street_lamp_01', 1800, 512), 'lamp2': ('street_lamp_02', 1800, 512), 'barrier': ('concrete_road_barrier', 600, 512), 'can': ('metal_trash_can', 1500, 512), 'bench': ('painted_wooden_bench', 630, 512), 'car': ('covered_car', 4500, 1024), 'planter': ('planter_box_01', 1600, 512), 'bag': ('trashbag', 1000, 256), 'carton': ('cardboard_box_01', 900, 512), 'tyre': ('old_tyre', 1200, 256), 'chest': ('metal_tool_chest', 4000, 1024), 'toolbox': ('metal_toolbox', 3000, 512), 'vice': ('bench_vice_01', 2000, 512), 'boombox': ('boombox', 4000, 512), 'picnic': ('wooden_picnic_table', 1600, 512), 'shelves': ('steel_frame_shelves_01', 3000, 512), 'ladder': ('wooden_ladder', 2500, 512), 'stool': ('metal_stool_01', 2500, 512), 'flood': ('flood_lights', 3500, 512), 'util': ('utility_box_01', 1500, 512), 'util2': ('utility_box_02', 1500, 512), 'aircon': ('exterior_aircon_unit', 1200, 512), 'barrel': ('Barrel_01', 1200, 512), 'crate': ('plastic_crate_01', 1800, 256), 'pump': ('tire_pump', 2500, 512), 'sprays': ('spray_paint_bottles', 2000, 512), 'wcrate': ('wooden_crate_01', 1200, 512), 'jerry': ('metal_jerrycan', 1800, 512), 'log': ('dead_tree_trunk', 1500, 512), 'stump': ('tree_stump_01', 1200, 512), 'table': ('outdoor_table_chair_set_01', 3500, 512), 'gnome': ('garden_gnome', 1800, 512), 'escape': ('modular_fire_escape', 5000, 512), 'phone': ('korean_public_payphone_01', 2500, 512), 'generator': ('portable_generator', 3000, 512), 'coast': ('coast_rocks_01', 4000, 1024), 'roll': ('rollershutter_door', 1104, 512), 'spanner': ('adjustable_wrench', 1200, 256),
}
want = sys.argv[3:] or list(JOBS)
for name in want:
    src, tris, ts = JOBS[name]; p = f'{SRC}/{src}/{src}.gltf'
    if not os.path.exists(p): print('no', src); continue
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=p)
    obs = [o for o in bpy.context.scene.objects if o.type == 'MESH' and '_LOD' not in o.name.upper().replace('LOD0', '')]
    for o in list(bpy.context.scene.objects):
        if o.type == 'MESH' and o not in obs: bpy.data.objects.remove(o)
    print(name, [(o.name, len(o.data.polygons), [round(v, 2) for v in o.dimensions]) for o in obs][:12], flush=True); total = sum(len(o.data.loop_triangles) or len(o.data.polygons) for o in obs)
    for o in obs:
        bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.transform_apply(location=False, rotation=True, scale=True) if o.parent is None else None
        n = len(o.data.polygons); share = max(60, tris * n / max(1, total))
        if n > share * 1.05: m = o.modifiers.new('d', 'DECIMATE'); m.ratio = share / n; bpy.ops.object.modifier_apply(modifier='d')
    for i in bpy.data.images:
        if i.size[0] > ts: i.scale(ts, max(1, int(ts * i.size[1] / i.size[0])))
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', export_image_format='AUTO', export_yup=True, export_apply=True)
