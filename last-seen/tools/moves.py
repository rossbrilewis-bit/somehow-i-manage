"""Puts every movement on the 22-bone skeleton: motion capture from Rocketbox (MIT) as it is, and jumps, driving, aiming and fighting carried over from the Universal Animation Library (CC0).
Run: python3 moves.py ROCKETBOX UAL1.glb UAL2.glb OUT.glb"""
import bpy, sys, glob, math
from mathutils import Matrix, Quaternion, Vector
R, U1, U2, OUT = sys.argv[1] + '/Assets/', *sys.argv[2:5]
sys.argv = sys.argv[:1]
KEEP = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'] + [f'{s} {b}' for s in 'LR' for b in ('Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0')]
short = lambda b: b.replace('Bip01 ', '').replace('L ', 'l').replace('R ', 'r')
MOCAP = {'idle': ('m_idle_neutral_01', 0, 180), 'idle2': ('m_idle_breathe_01', 0, 150), 'look': ('m_idle_look_around_01', 0, 200), 'fidle': ('f_idle_neutral_01', 0, 180), 'walk': ('m_walk_neutral',), 'fwalk': ('f_walk_neutral',), 'fwalk2': ('f_walk_cool_01',), 'stroll': ('m_walk_stroll_01',), 'brisk': ('m_walk_fast_01',), 'jog': ('m_run_neutral',), 'fjog': ('f_run_neutral',), 'sprint': ('m_run_fast_01',), 'fsprint': ('f_run_fast_01',), 'limp': ('m_run_injured',), 'phone': ('m_cell_phone_talk_01', 200, 360), 'fphone': ('f_cell_phone_talk_01', 200, 360), 'talk': ('m_gestic_talk_neutral_01', 30, 200), 'angry': ('m_gestic_talk_angry_01', 30, 170), 'ftalk': ('f_gestic_talk_neutral_01', 30, 200), 'cheer': ('m_cheer_01', 0, 90), 'cower': ('m_crouch_idle', 0, 90), 'halt': ('m_run_stop',), 'door': ('m_try_door_outwards', 0, 40), 'sitdown': ('m_sit_down_chair_left',), 'standup': ('m_sit_stand_up_chair_left',)}
CARRY = [(U1, {'jump': 'Jump_Start', 'fall': 'Jump_Loop', 'land': 'Jump_Land', 'drive': 'Driving_Loop', 'aim': 'Pistol_Aim_Neutral', 'shoot': 'Pistol_Shoot', 'punch': 'Punch_Cross', 'jab': 'Punch_Jab', 'die': 'Death01', 'hit': 'Hit_Chest', 'roll': 'Roll', 'sneak': 'Crouch_Fwd_Loop', 'crouch': 'Crouch_Idle_Loop', 'grab': 'Interact'}), (U2, {'knock': 'Hit_Knockback', 'rise': 'LayToIdle', 'slide': 'Slide_Loop', 'arms': 'Idle_FoldArms_Loop'})]
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 30
bpy.ops.import_scene.fbx(filepath=R + 'Avatars/Adults/Male_Adult_17/Export/Male_Adult_17.fbx'); rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in list(bpy.data.objects):
    if o != rig: bpy.data.objects.remove(o)
rig.animation_data_clear(); full = ['Bip01 ' + k for k in KEEP]
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
for b in list(rig.data.edit_bones):
    if b.name not in full: rig.data.edit_bones.remove(b)
bpy.ops.object.mode_set(mode='OBJECT')
for b in rig.data.bones: b.name = short(b.name)
names = [short(f) for f in full]; rest = {n: (rig.matrix_world @ rig.data.bones[n].matrix_local) for n in names}; rq = {n: rest[n].to_quaternion() for n in names}
def write(name, frames):  # frames: list of ({bone: world quaternion}, pelvis world position)
    act = bpy.data.actions.new(name); rig.animation_data_create(); rig.animation_data.action = act; last = {}
    for f, (q, p) in enumerate(frames):
        for n in names:
            pb = rig.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; par = rig.data.bones[n].parent
            if par: local = (rq[par.name].inverted() @ rq[n]).inverted() @ (q[par.name].inverted() @ q[n])
            else: local = rq[n].inverted() @ q[n]; pb.location = rest[n].inverted() @ p; pb.keyframe_insert('location', frame=f)
            if n in last and last[n].dot(local) < 0: local = -local
            last[n] = local.copy(); pb.rotation_quaternion = local; pb.keyframe_insert('rotation_quaternion', frame=f)
    t = rig.animation_data.nla_tracks.new(); t.name = name; s = t.strips.new(name, 0, act); s.name = name; rig.animation_data.action = None; print(name, len(frames), flush=True)
def world(o, b): return o.matrix_world @ o.pose.bones[b].matrix
def drop(before):
    for o in list(bpy.data.objects):
        if o not in before: bpy.data.objects.remove(o)
for name, (clip, *cut) in MOCAP.items():
    before = set(bpy.data.objects); bpy.ops.import_scene.fbx(filepath=glob.glob(f'{R}Animations/*/{clip}.max.fbx')[0]); src = next(o for o in bpy.data.objects if o not in before and o.type == 'ARMATURE'); a, b = map(int, src.animation_data.action.frame_range); lo, hi = (a + cut[0], min(b, a + cut[1])) if cut else (a, b); fr = []; p0 = None
    for f in range(lo, hi + 1):
        sc.frame_set(f); m = {n: world(src, k) for n, k in zip(names, full)}; p = m['Pelvis'].to_translation(); p0 = p0 or p.copy()
        fr.append(({n: m[n].to_quaternion() for n in names}, Vector((0 if name in ('sitdown', 'standup') else p.x * 0.0 + (p.x - p0.x), p.y - p0.y, p.z))))
    # a cut from a long recording is made to loop by easing its end into its start
    if cut and name not in ('door',):
        k = 20; n = len(fr) - k; fr = [({b: fr[i][0][b].slerp(fr[n + i][0][b], 1 - (i + 1) / (k + 1)) for b in names}, fr[i][1].lerp(fr[n + i][1], 1 - (i + 1) / (k + 1))) if i < k else fr[i] for i in range(n)]
    if name in ('walk', 'fwalk', 'fwalk2', 'stroll', 'brisk', 'jog', 'fjog', 'sprint', 'fsprint', 'limp'):  # on the spot
        fr = [(q, Vector((p.x, 0 * p.y, p.z))) for q, p in fr]
    write(name, fr); drop(before)
A1 = {'Pelvis': 'DEF-hips', 'Spine': 'DEF-spine.001', 'Spine1': 'DEF-spine.002', 'Spine2': 'DEF-spine.003', 'Neck': 'DEF-neck', 'Head': 'DEF-head'}; A2 = {'Pelvis': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head'}
for s, d, l in (('l', 'L', 'l'), ('r', 'R', 'r')):
    A1 |= {s + 'Clavicle': f'DEF-shoulder.{d}', s + 'UpperArm': f'DEF-upper_arm.{d}', s + 'Forearm': f'DEF-forearm.{d}', s + 'Hand': f'DEF-hand.{d}', s + 'Thigh': f'DEF-thigh.{d}', s + 'Calf': f'DEF-shin.{d}', s + 'Foot': f'DEF-foot.{d}', s + 'Toe0': f'DEF-toe.{d}'}
    A2 |= {s + 'Clavicle': f'clavicle_{l}', s + 'UpperArm': f'upperarm_{l}', s + 'Forearm': f'lowerarm_{l}', s + 'Hand': f'hand_{l}', s + 'Thigh': f'thigh_{l}', s + 'Calf': f'calf_{l}', s + 'Foot': f'foot_{l}', s + 'Toe0': f'ball_{l}'}
NEXT = {f'{s}{a}': f'{s}{b}' for s in 'lr' for a, b in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Thigh', 'Calf'), ('Calf', 'Foot'), ('Foot', 'Toe0'))}
for (glb, clips), M in zip(CARRY, (A1, A2)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glb); src = next(o for o in bpy.data.objects if o not in before and o.type == 'ARMATURE'); srest = {n: src.matrix_world @ src.data.bones[M[n]].matrix_local for n in names}; sq = {n: srest[n].to_quaternion() for n in names}; scale = rest['Pelvis'].to_translation().z / srest['Pelvis'].to_translation().z; base = {}
    for n in names:
        fix = Quaternion()
        if n in NEXT: a = (srest[NEXT[n]].to_translation() - srest[n].to_translation()).normalized(); b = (rest[NEXT[n]].to_translation() - rest[n].to_translation()).normalized(); fix = b.rotation_difference(a)
        elif n.endswith('Hand'): k = n[0] + 'Forearm'; fix = base[k] @ rq[k].inverted()
        base[n] = fix @ rq[n]
    for t in src.animation_data.nla_tracks: t.mute = True
    for name, clip in clips.items():
        act = bpy.data.actions.get(clip) or next(a for a in bpy.data.actions if a.name.startswith(clip)); src.animation_data.action = act
        if hasattr(src.animation_data, 'action_slot') and act.slots: src.animation_data.action_slot = act.slots[0]
        lo, hi = map(int, map(round, act.frame_range)); fr = []
        for f in range(lo, hi + 1):
            sc.frame_set(f); q = {n: (world(src, M[n]).to_quaternion() @ sq[n].inverted()) @ base[n] for n in names}; p = world(src, M['Pelvis']).to_translation() * scale; fr.append((q, p))
        write(name, fr)
    drop(before)
bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); rig.name = 'rig'
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS', export_yup=True, export_optimize_animation_size=True, export_force_sampling=False)
