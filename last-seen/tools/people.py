"""Turns Microsoft Rocketbox people (MIT) into small game characters: a 22-bone skeleton, about 5,000 triangles and one packed picture each.
Run: python3 people.py ROCKETBOX OUT [name ...]   (needs the bpy, numpy and pillow packages)"""
import bpy, sys, os, glob, re
import numpy as np
from PIL import Image
R, OUT = sys.argv[1] + '/Assets/Avatars/', sys.argv[2]
PEOPLE = {  # our name: (where, triangles)
 'kai': ('Adults/Male_Adult_17', 9000), 'hood': ('Adults/Male_Adult_18', 5000), 'track': ('Adults/Male_Adult_10', 4500), 'marcus': ('Adults/Male_Adult_04', 6000), 'tee': ('Adults/Male_Adult_16', 4500), 'denim': ('Adults/Male_Adult_12', 4500), 'knit': ('Adults/Male_Adult_02', 4500),
 'violet': ('Adults/Female_Adult_03', 4500), 'pink': ('Adults/Female_Adult_01', 4500), 'grey': ('Adults/Female_Adult_08', 4500), 'crop': ('Adults/Female_Adult_13', 4500), 'brown': ('Adults/Female_Adult_04', 4500), 'green': ('Adults/Female_Adult_17', 4500), 'suitf': ('Professions/Business_Female_01', 6000),
 'suit': ('Professions/Business_Male_01', 4500), 'shirt': ('Professions/Business_Male_07', 4500), 'worker': ('Professions/Construction_Male_07', 4500), 'courier': ('Professions/Delivery_Male_01', 4500),
 'cop': ('Professions/Police_Male_01', 6000), 'cop2': ('Professions/Police_Male_06', 6000), 'chief': ('Professions/Police_Male_03', 5000), 'swat': ('Professions/Police_Male_02', 6000), 'pilot': ('Professions/Pilot_Male_01', 4500) }
KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
short = lambda b: b.replace('Bip01 ', '').replace('L ', 'l').replace('R ', 'r')
W, H = 1536, 1024
def slots(parts):  # body fills the left square; the head and the rest stack on the right
    parts = sorted(parts, key=lambda p: (p != 'body', p != 'head', p)); at = {}; rest = [p for p in parts if p not in ('body', 'head')]
    if 'body' in parts: at['body'] = (0, 0, 1024, 1024)
    elif rest: at[rest.pop(0)] = (0, 0, 1024, 1024)
    if 'head' in parts: at['head'] = (1024, 0, 512, 512)
    n = max(1, len(rest)); h = 512 if n == 1 else 256; w = 512 if n <= 2 else 256
    for i, p in enumerate(rest): at[p] = (1024 + (i % (512 // w)) * w, 512 + (i // (512 // w)) * h, w, h)
    return at
def make(name, src, tris):
    bpy.ops.wm.read_factory_settings(use_empty=True); base = src.split('/')[1]; bpy.ops.import_scene.fbx(filepath=f'{R}{src}/Export/{base}.fbx')
    arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); ob = max((o for o in bpy.data.objects if o.type == 'MESH'), key=lambda o: len(o.data.polygons)); me = ob.data
    for o in list(bpy.data.objects):
        if o not in (arm, ob): bpy.data.objects.remove(o)
    # packed pictures
    tex = {os.path.basename(f).lower(): f for f in glob.glob(f'{R}{src}/Textures/*')}; mats = [m.name.split('.')[0].lower() for m in me.materials]; part = [m.split('_', 1)[1] if '_' in m else m for m in mats]; at = slots(set(part))
    col = Image.new('RGBA', (W, H), (90, 85, 80, 255)); nor = Image.new('RGB', (W, H), (128, 128, 255)); alpha = False
    for m, p in zip(mats, part):
        x, y, w, h = at[p]; c = next((f for k, f in tex.items() if k.startswith(m + '_color')), None) or next((f for k, f in tex.items() if p in k and 'color' in k), None)
        if c:
            im = Image.open(c).convert('RGBA'); alpha |= 'opacity' in p; col.paste(im.resize((w, h), Image.LANCZOS), (x, y))
            if 'opacity' not in p: a = Image.new('L', (w, h), 255); col.paste(im.convert('RGB').resize((w, h), Image.LANCZOS), (x, y)); col.putalpha(col.getchannel('A')); 
        n = next((f for k, f in tex.items() if k.startswith(m + '_normal')), None)
        if n: nor.paste(Image.open(n).convert('RGB').resize((w, h), Image.LANCZOS), (x, y))
    (col if alpha else col.convert('RGB')).save(f'{OUT}/{name}_c.png'); nor.resize((W // 2, H // 2), Image.LANCZOS).save(f'{OUT}/{name}_n.png')
    uv = me.uv_layers[0].data
    for poly in me.polygons:
        x, y, w, h = at[part[poly.material_index]]; us = [uv[i].uv[:] for i in poly.loop_indices]; fu, fv = np.floor(min(u[0] for u in us) + 1e-4), np.floor(min(u[1] for u in us) + 1e-4)
        for i, (u, v) in zip(poly.loop_indices, us): uv[i].uv = ((x + min(max(u - fu, 0.002), 0.998) * w) / W, 1 - (y + (1 - min(max(v - fv, 0.002), 0.998)) * h) / H)
        poly.material_index = 0
    m0 = bpy.data.materials.new('skin'); me.materials.clear(); me.materials.append(m0)
    # weights of dropped bones go to the nearest kept bone above
    full = {'Bip01 ' + k for k in KEEP}
    def home(b):
        while b and b.name not in full: b = b.parent
        return b.name if b else 'Bip01 Pelvis'
    to = {b.name: home(b) for b in arm.data.bones}; W8 = [{} for _ in me.vertices]
    for v in me.vertices:
        for g in v.groups:
            n = to.get(ob.vertex_groups[g.group].name)
            if n: W8[v.index][n] = W8[v.index].get(n, 0) + g.weight
    ob.vertex_groups.clear(); G = {n: ob.vertex_groups.new(name=n) for n in full}
    for i, d in enumerate(W8):
        top = sorted(d.items(), key=lambda q: -q[1])[:4]; s = sum(w for _, w in top) or 1
        for n, w in top: G[n].add([i], w / s, 'REPLACE')
    bpy.context.view_layer.objects.active = arm; bpy.ops.object.mode_set(mode='EDIT')
    for b in list(arm.data.edit_bones):
        if b.name not in full: arm.data.edit_bones.remove(b)
    bpy.ops.object.mode_set(mode='OBJECT')
    n0 = sum(len(p.vertices) - 2 for p in me.polygons); bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True); bpy.context.view_layer.objects.active = ob
    if n0 > tris: d = ob.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n0; bpy.ops.object.modifier_move_to_index(modifier='d', index=0); bpy.ops.object.modifier_apply(modifier='d')
    for b in arm.data.bones: b.name = short(b.name)
    for g in ob.vertex_groups: g.name = short(g.name)
    ob.name = me.name = name; arm.animation_data_clear(); arm.name = 'rig'
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', export_animations=False, export_materials='NONE', export_skins=True, export_yup=True, export_def_bones=False)
    print(name, n0, '->', sum(len(p.vertices) - 2 for p in ob.data.polygons), 'parts', sorted(set(part)), 'alpha' if alpha else '', flush=True)
for k in sys.argv[3:] or PEOPLE: make(k, *PEOPLE[k])
