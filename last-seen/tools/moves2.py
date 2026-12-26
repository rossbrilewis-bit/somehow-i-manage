"""More movements on the same 22-bone skeleton: swimming, cuffing and climbing carried over from the Universal Animation Library (CC0), and a kick, a flying tackle, lying held and riding a motorbike posed here by hand.
Run: python3 moves2.py MOVES.glb UAL1.glb UAL2.glb OUT.glb   (MOVES.glb: a person and public/a/p/moves.glb in one file, with their packing undone)"""
import bpy, sys, math
from mathutils import Matrix, Quaternion, Vector
MV, U1, U2, OUT = sys.argv[1:5]; sys.argv = sys.argv[:1]; V = Vector
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; sc.render.fps = 30
bpy.ops.import_scene.gltf(filepath=MV, bone_heuristic='BLENDER'); rig = next(o for o in bpy.data.objects if o.type == 'ARMATURE')
for o in list(bpy.data.objects):
    if o != rig: bpy.data.objects.remove(o)
names = [b.name for b in rig.data.bones]; order = []
def walk(b):
    order.append(b.name); [walk(c) for c in b.children]
walk(next(b for b in rig.data.bones if b.parent is None)); names = order; parent = {b.name: b.parent.name if b.parent else None for b in rig.data.bones}
rest = {n: rig.matrix_world @ rig.data.bones[n].matrix_local for n in names}; rq = {n: rest[n].to_quaternion() for n in names}; rp = {n: rest[n].to_translation() for n in names}
def world(o, b): return o.matrix_world @ o.pose.bones[b].matrix
def use(o, act):
    for t in o.animation_data.nla_tracks: t.mute = True
    o.animation_data.action = act
    if hasattr(o.animation_data, 'action_slot') and act.slots: o.animation_data.action_slot = act.slots[0]
def grab(clip, f):
    act = next(a for a in bpy.data.actions if a.name == clip or a.name.startswith(clip + '_')); use(rig, act); sc.frame_set(int(act.frame_range[0]) + f if f >= 0 else int(act.frame_range[1]) + f + 1); return {n: world(rig, n).to_quaternion() for n in names}, world(rig, 'Pelvis').to_translation()
base = {k: grab(*v) for k, v in {'stand': ('idle', 0), 'drive': ('drive', 4), 'fall': ('fall', 3), 'lay': ('knock', -1), 'fist': ('punch', 0)}.items()}
print('lying', base['lay'][1], base['lay'][0]['Pelvis'] @ V((0, 1, 0)), 'hips', rp['Pelvis'].z)
class Pose:
    """bones turned in the world; everything below a bone goes with it unless aimed again"""
    def __init__(s, src): s.q = {n: q.copy() for n, q in src[0].items()}; s.p = src[1].copy()
    def under(s, b): return [n for n in names if n == b or (parent[n] and n in s.kids(b))]
    def kids(s, b):
        out = []
        for n in names:
            k = parent[n]
            while k: 
                if k == b: out.append(n); break
                k = parent[k]
        return out
    def turn(s, b, axis, deg):
        r = Quaternion(V(axis), math.radians(deg))
        for n in s.under(b): s.q[n] = r @ s.q[n]
    def at(s, b):
        chain = []; n = b
        while n: chain.append(n); n = parent[n]
        chain.reverse(); p = s.p.copy()
        for a, c in zip(chain, chain[1:]): p += (s.q[a] @ rq[a].inverted()) @ (rp[c] - rp[a])
        return p
    def aim(s, b, child, d):
        cur = (s.q[b] @ rq[b].inverted()) @ (rp[child] - rp[b]); r = cur.normalized().rotation_difference(V(d).normalized())
        for n in s.under(b): s.q[n] = r @ s.q[n]
    def limb(s, a, b, c, target, bend):
        """two bones reach for a place; `bend` is the way the elbow or knee points"""
        A = s.at(a); T = V(target); la = (rp[b] - rp[a]).length; lb = (rp[c] - rp[b]).length; d = T - A; L = min(d.length, (la + lb) * .995); u = d.normalized(); x = (la * la - lb * lb + L * L) / (2 * L); h = math.sqrt(max(0, la * la - x * x)); w = V(bend) - u * V(bend).dot(u); w.normalize(); K = A + u * x + w * h; s.aim(a, b, K - A); s.aim(b, c, A + u * L - K)
def lerp(a, b, t):
    o = Pose((a.q, a.p.lerp(b.p, t)))
    for n in names:
        q = b.q[n]; q = -q if a.q[n].dot(q) < 0 else q; o.q[n] = a.q[n].slerp(q, t)
    return o
def play(keys, n):
    """keys: [(time 0..1, pose)]; eased from one to the next"""
    fr = []
    for f in range(n + 1):
        t = f / n; i = max(0, max(j for j, k in enumerate(keys) if k[0] <= t + 1e-6)); a = keys[i]; b = keys[min(i + 1, len(keys) - 1)]; k = 0 if b[0] == a[0] else (t - a[0]) / (b[0] - a[0]); p = lerp(a[1], b[1], k * k * (3 - 2 * k)); fr.append((p.q, p.p))
    return fr
made = []
def write(name, frames):
    act = bpy.data.actions.new('new_' + name); use(rig, act) if act.slots else setattr(rig.animation_data, 'action', act); last = {}
    for f, (q, p) in enumerate(frames):
        for n in names:
            pb = rig.pose.bones[n]; pb.rotation_mode = 'QUATERNION'; k = parent[n]
            if k: local = (rq[k].inverted() @ rq[n]).inverted() @ (q[k].inverted() @ q[n])
            else: local = rq[n].inverted() @ q[n]; pb.location = rest[n].inverted() @ p; pb.keyframe_insert('location', frame=f)
            if n in last and last[n].dot(local) < 0: local = -local
            last[n] = local.copy(); pb.rotation_quaternion = local; pb.keyframe_insert('rotation_quaternion', frame=f)
    rig.animation_data.action = None; made.append((name, act)); print(name, len(frames), flush=True)
F, UP, X = V((0, -1, 0)), V((0, 0, 1)), V((1, 0, 0)); hip = rp['Pelvis'].z; H = lambda b: rp[b]
left = 1 if rp['lThigh'].x > rp['rThigh'].x else -1; print('left is', left)
# ---- a kick at somebody on the ground
def kick():
    s = Pose(base['stand']); w = Pose(base['fist']); w.p = V((-.05 * left, .02, hip * .985)); foot = lambda p, side, at, bend=(0, -1, .1): p.limb(side + 'Thigh', side + 'Calf', side + 'Foot', at, bend); L = V((left * .1, .04, H('lFoot').z))
    def arms(p, la, ra): p.limb('lUpperArm', 'lForearm', 'lHand', p.at('Spine2') + V(la), (left * .6, .8, -.3)); p.limb('rUpperArm', 'rForearm', 'rHand', p.at('Spine2') + V(ra), (-left * .6, .8, -.3))
    back = Pose(base['stand']); back.p = V((left * .05, -.04, hip * .96)); back.turn('Spine', X, 10); back.turn('Pelvis', UP, -left * 14); foot(back, 'l', L + V((0, -.05, 0))); foot(back, 'r', (-left * .11, .46, H('rFoot').z + .30)); arms(back, (left * .34, -.38, .0), (-left * .42, .22, -.12))
    hit = Pose(base['stand']); hit.p = V((left * .06, -.12, hip * .97)); hit.turn('Pelvis', X, -8); hit.turn('Pelvis', UP, left * 22); hit.turn('Spine', X, 14); foot(hit, 'l', L + V((0, -.05, 0))); foot(hit, 'r', (-left * .02, -.80, .30)); arms(hit, (left * .46, .12, -.05), (-left * .3, -.34, .02)); hit.turn('rFoot', X, 22)
    thru = lerp(hit, s, .25); foot(thru, 'l', L); foot(thru, 'r', (-left * .04, -.66, .44)); return play([(0, s), (.3, back), (.52, hit), (.66, thru), (1, s)], 20)
write('kick', kick())
# ---- diving at somebody: the whole body goes forward, arms out in front
def dive(k):
    p = Pose(base['fall']); p.p = V((0, 0, hip * .92)); p.turn('Pelvis', X, 0); up = p.at('Neck') - p.at('Pelvis'); now = math.degrees(math.atan2(-up.y, up.z)); p.turn('Pelvis', X, (k * 72 - now)); a = p.at('Spine2'); f = V((0, -math.sin(math.radians(k * 80)), math.cos(math.radians(k * 80))))
    for sd, x in (('l', left), ('r', -left)): p.limb(sd + 'UpperArm', sd + 'Forearm', sd + 'Hand', a + V((x * .24, -.62, .02 - .1 * k)), (x, .3, -.4)); p.limb(sd + 'Thigh', sd + 'Calf', sd + 'Foot', p.at(sd + 'Thigh') + V((x * .04, .52 + (.2 if sd == 'l' else 0), -.42 + (.18 if sd == 'l' else 0))), (0, -1, -.4))
    p.turn('Head', X, -34 * k); return p
write('tackle', play([(0, dive(.35)), (.5, dive(.85)), (1, dive(1))], 14))
# ---- held down: on the front, hands behind the back
def held(j):
    p = Pose(base['stand']); p.p = V((0, .1, .16)); p.turn('Pelvis', X, 88); a = p.at('Pelvis')
    for sd, x in (('l', left), ('r', -left)): p.limb(sd + 'UpperArm', sd + 'Forearm', sd + 'Hand', a + V((x * .05, -.13 - j * .02, .17 + j * .02)), (x, 0, .6)); p.limb(sd + 'Thigh', sd + 'Calf', sd + 'Foot', a + V((x * .16, .82, -.05 + (.10 if (sd == 'l') == (j > 0) else 0) * abs(j))), (x * .5, 0, 1))
    p.turn('Head', UP, 38 + j * 6); return p
write('held', play([(0, held(0)), (.25, held(1)), (.5, held(0)), (.75, held(-1)), (1, held(0))], 48))
# ---- on a motorbike. The hips are where the seat puts them; hands and feet are measured from there
def ride(lean=0):
    p = Pose(base['drive']); up = p.at('Neck') - p.at('Pelvis'); now = math.degrees(math.atan2(-up.y, up.z)); p.turn('Pelvis', X, 34 - now); a = p.at('Pelvis')
    for n in ('Spine', 'Spine1', 'Spine2'): pass
    up = p.at('Neck') - p.at('Spine'); p.turn('Spine', X, 33 - math.degrees(math.atan2(-up.y, up.z))); hd = p.at('Head') - p.at('Neck'); p.turn('Neck', X, 6 - math.degrees(math.atan2(-hd.y, hd.z)))
    for sd, x in (('l', left), ('r', -left)):
        p.limb(sd + 'Thigh', sd + 'Calf', sd + 'Foot', a + V((x * .21, .07, -.50)), (x * .42, -1, .1)); f = p.at(sd + 'Toe0') - p.at(sd + 'Foot'); p.turn(sd + 'Foot', X, math.degrees(math.atan2(-f.z, -f.y)) * -1 + -8 if False else 0); p.aim(sd + 'Foot', sd + 'Toe0', (x * .12, -1, -.18)); p.limb(sd + 'UpperArm', sd + 'Forearm', sd + 'Hand', a + V((x * .33, -.60, .13)), (x * .9, .25, -.5))
    return p
r = ride(); print('ride hips', r.p, 'hand', r.at('lHand') - r.p, 'foot', r.at('lFoot') - r.p); write('ride', [(r.q, r.p)] * 8)
# ---- carried over
A1 = {'Pelvis': 'DEF-hips', 'Spine': 'DEF-spine.001', 'Spine1': 'DEF-spine.002', 'Spine2': 'DEF-spine.003', 'Neck': 'DEF-neck', 'Head': 'DEF-head'}; A2 = {'Pelvis': 'pelvis', 'Spine': 'spine_01', 'Spine1': 'spine_02', 'Spine2': 'spine_03', 'Neck': 'neck_01', 'Head': 'Head'}
for s, d, l in (('l', 'L', 'l'), ('r', 'R', 'r')):
    A1 |= {s + 'Clavicle': f'DEF-shoulder.{d}', s + 'UpperArm': f'DEF-upper_arm.{d}', s + 'Forearm': f'DEF-forearm.{d}', s + 'Hand': f'DEF-hand.{d}', s + 'Thigh': f'DEF-thigh.{d}', s + 'Calf': f'DEF-shin.{d}', s + 'Foot': f'DEF-foot.{d}', s + 'Toe0': f'DEF-toe.{d}'}
    A2 |= {s + 'Clavicle': f'clavicle_{l}', s + 'UpperArm': f'upperarm_{l}', s + 'Forearm': f'lowerarm_{l}', s + 'Hand': f'hand_{l}', s + 'Thigh': f'thigh_{l}', s + 'Calf': f'calf_{l}', s + 'Foot': f'foot_{l}', s + 'Toe0': f'ball_{l}'}
NEXT = {f'{s}{a}': f'{s}{b}' for s in 'lr' for a, b in (('UpperArm', 'Forearm'), ('Forearm', 'Hand'), ('Thigh', 'Calf'), ('Calf', 'Foot'), ('Foot', 'Toe0'))}
for glb, clips, M in ((U1, {'swim': 'Swim_Fwd_Loop', 'tread': 'Swim_Idle_Loop', 'cuff': 'Fixing_Kneeling', 'pick': 'PickUp_Table', 'reload': 'Pistol_Reload'}, A1), (U2, {'climb': 'ClimbUp_1m_RM'}, A2)):
    before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=glb); src = next(o for o in bpy.data.objects if o not in before and o.type == 'ARMATURE'); srest = {n: src.matrix_world @ src.data.bones[M[n]].matrix_local for n in names}; sq = {n: srest[n].to_quaternion() for n in names}; scale = rp['Pelvis'].z / srest['Pelvis'].to_translation().z; bs = {}
    for n in names:
        fix = Quaternion()
        if n in NEXT: a = (srest[NEXT[n]].to_translation() - srest[n].to_translation()).normalized(); b = (rp[NEXT[n]] - rp[n]).normalized(); fix = b.rotation_difference(a)
        elif n.endswith('Hand'): k = n[0] + 'Forearm'; fix = bs[k] @ rq[k].inverted()
        bs[n] = fix @ rq[n]
    for name, clip in clips.items():
        act = next(a for a in bpy.data.actions if a.name.startswith(clip) and not a.name.startswith('new_')); use(src, act); lo, hi = map(round, act.frame_range); fr = []; p0 = None
        for f in range(lo, hi + 1, 1): sc.frame_set(f); q = {n: (world(src, M[n]).to_quaternion() @ sq[n].inverted()) @ bs[n] for n in names}; p = world(src, M['Pelvis']).to_translation() * scale; fr.append((q, p))
        write(name, fr)
    for o in list(bpy.data.objects):
        if o not in before: bpy.data.objects.remove(o)
for t in list(rig.animation_data.nla_tracks): rig.animation_data.nla_tracks.remove(t)
for name, act in made: t = rig.animation_data.nla_tracks.new(); t.name = name; t.strips.new(name, 0, act).name = name
for a in list(bpy.data.actions):
    if a not in [m[1] for m in made]: bpy.data.actions.remove(a)
bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); rig.name = 'rig'
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS', export_yup=True, export_optimize_animation_size=True, export_force_sampling=False)
