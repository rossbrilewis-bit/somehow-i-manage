class_name Person extends Node3D
## The person who walks through the house. Bodies and movements are made by tools/person.py: the bones all rest without any turn, so a pose is only turns.
const WHO := ["ella", "ben", "grace", "sam"]
const ROUGH := {"skin": 0.5, "cloth": 0.86, "shoes": 0.5, "hair": 0.52, "brow": 0.8, "lash": 0.8, "eyes": 0.12}
const HIDDEN := 1 << 20 ## only mirrors see this layer: in first person you see yourself in the glass and nowhere else
static var moves := {}
var who := ""; var sk := Skeleton3D.new(); var body := MeshInstance3D.new(); var shade := MeshInstance3D.new(); var head := {}; var bone := {}; var at: Array[Vector3] = []; var up: PackedInt32Array; var turn: Array[Quaternion] = []
var size := 1.0; var stride := 0.0; var still := 0.0; var go := 0.0; var sat := 0.0; var seat_y := 0.45; var floor_y := 0.0; var since := 1.0; var sh := PackedFloat32Array(); var want := PackedFloat32Array(); var own := false

func _init() -> void:
	add_child(sk); sk.add_child(body); add_child(shade); var pm := PlaneMesh.new(); pm.size = Vector2(2, 2); shade.mesh = pm; var m := ShaderMaterial.new(); m.shader = load("res://src/fx/underfoot.gdshader"); shade.material_override = m; shade.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; shade.top_level = true
static func _open(path: String, mark: String) -> Array:
	var b := FileAccess.get_file_as_bytes(path)
	if b.size() < 8 or b.slice(0, 4).get_string_from_ascii() != mark: push_error("cannot read " + path); return []
	var n := b.decode_u32(4); return [JSON.parse_string(b.slice(8, 8 + n).get_string_from_utf8()), b, 8 + n]
static func _learn() -> void:
	if moves: return
	var f := _open("res://assets/people/moves.bin", "MOV1"); var o: int = f[2]; var nb: int = f[0].bones.size()
	for m in f[0].moves:
		var n := int(m.n); var q: PackedFloat32Array = f[1].slice(o, o + n * nb * 16).to_float32_array(); o += n * nb * 16; var r: PackedFloat32Array = f[1].slice(o, o + n * 12).to_float32_array(); o += n * 12
		moves[m.name] = {"n": n, "nb": nb, "secs": float(m.secs), "speed": float(m.get("speed", 1.0)), "q": q, "r": r, "hip": float(f[0].hip[1])}
func be(name: String) -> void:
	if who == name: return
	_learn(); who = name; var f := _open("res://assets/people/%s.person" % name, "PRS1"); head = f[0]; sk.clear_bones(); at.clear(); bone.clear(); up = PackedInt32Array(head.par); var nb: int = head.bones.size(); turn.resize(nb)
	for i in nb:
		at.append(Vector3(head.at[i][0], head.at[i][1], head.at[i][2])); bone[head.bones[i]] = i; sk.add_bone(head.bones[i]); if up[i] >= 0: sk.set_bone_parent(i, up[i])
		sk.set_bone_rest(i, Transform3D(Basis.IDENTITY, at[i] - (at[up[i]] if up[i] >= 0 else Vector3.ZERO)))
	sk.reset_bone_poses(); size = at[0].y / moves.walk.hip; var mesh := ArrayMesh.new(); var o: int = f[2]; var b: PackedByteArray = f[1]
	for s in head.surf:
		var v := int(s.v); var a := []; a.resize(Mesh.ARRAY_MAX); var cuts: Array[PackedByteArray] = []
		for z in [v * 12, v * 12, v * 8, v * 16, v * 16, v * 4, int(s.i) * 4]: cuts.append(b.slice(o, o + z)); o += z
		a[Mesh.ARRAY_VERTEX] = cuts[0].to_vector3_array(); a[Mesh.ARRAY_NORMAL] = cuts[1].to_vector3_array(); a[Mesh.ARRAY_TEX_UV] = cuts[2].to_vector2_array(); a[Mesh.ARRAY_BONES] = cuts[3].to_int32_array(); a[Mesh.ARRAY_WEIGHTS] = cuts[4].to_float32_array(); a[Mesh.ARRAY_INDEX] = cuts[6].to_int32_array(); var c := PackedColorArray(); c.resize(v); var ao := cuts[5].to_float32_array()
		for i in v: c[i] = Color(ao[i], ao[i], ao[i])
		a[Mesh.ARRAY_COLOR] = c
		if s.n == "cloth": var st := SurfaceTool.new(); st.create_from_arrays(a); st.generate_tangents(); a = st.commit_to_arrays()
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); var m := ShaderMaterial.new(); m.shader = load("res://src/fx/person_hair.gdshader" if s.n == "hair" else "res://src/fx/person_brow.gdshader" if s.n in ["brow", "lash"] else "res://src/fx/person.gdshader"); m.set_shader_parameter("ta", Cat.pic("res://assets/people/%s_%s.webp" % [name, s.n])); m.set_shader_parameter("rough", ROUGH[s.n]); m.set_shader_parameter("skin", 1.0 if s.n == "skin" else 0.0)
		if s.n == "skin": m.set_shader_parameter("dye", Color(0.94, 0.89, 0.86))
		if s.n == "cloth": m.set_shader_parameter("tn", Cat.pic("res://assets/people/%s_cloth_n.webp" % name)); m.set_shader_parameter("has_n", 1.0)
		mesh.surface_set_material(mesh.get_surface_count() - 1, m)
	body.mesh = mesh; body.skin = sk.create_skin_from_rest_transforms(); body.skeleton = NodePath(".."); body.custom_aabb = AABB(Vector3(-1.2, -0.3, -1.2), Vector3(2.4, 2.4, 2.4)); act(0.0, 0.0)
## In first person only the mirrors show you, and your shadow stays.
func unseen(yes: bool) -> void: own = yes; body.layers = HIDDEN if yes else 1; shade.visible = visible and not yes
## The light where they stand, eased from one place to the next
func feel(rig: Rig, dt: float) -> void:
	since += dt
	if since > 0.12 or sh.is_empty():
		since = 0.0; var now := rig.g.probe(global_position + Vector3.UP * (1.15 if sat < 0.5 else 0.9), rig.day, rig.lamp, 72)
		if now[0] + now[1] + now[2] > 0.0 or want.is_empty(): want = now # nothing at all means that the light is being worked out just now
		if sh.is_empty() or dt >= 1.0: sh = want.duplicate()
	var k := 1.0 - exp(-dt * 7.0); for i in 12: sh[i] = lerpf(sh[i], want[i], k)
	for i in 4: body.set_instance_shader_parameter(["sh0", "shx", "shy", "shz"][i], Vector3(sh[i * 3], sh[i * 3 + 1], sh[i * 3 + 2]))
	body.set_instance_shader_parameter("feet", floor_y)
static func _slow(x: float) -> float: return x * x * (3.0 - 2.0 * x)
func _from(m: Dictionary, t: float, out: Array[Quaternion]) -> Vector3: # a movement at a moment of its circle
	var n: int = m.n; var f := fposmod(t / m.secs, 1.0) * n; var a := int(f) % n; var b := (a + 1) % n; var k := f - floorf(f); var q: PackedFloat32Array = m.q; var r: PackedFloat32Array = m.r; var nb: int = m.nb
	for i in nb: var x := (a * nb + i) * 4; var y := (b * nb + i) * 4; out[i] = Quaternion(q[x], q[x + 1], q[x + 2], q[x + 3]).slerp(Quaternion(q[y], q[y + 1], q[y + 2], q[y + 3]), k)
	return Vector3(r[a * 3], r[a * 3 + 1], r[a * 3 + 2]).lerp(Vector3(r[b * 3], r[b * 3 + 1], r[b * 3 + 2]), k)
var _a: Array[Quaternion] = []; var _b: Array[Quaternion] = []
## speed: metres a second over the ground
func act(dt: float, speed: float) -> void:
	var nb := at.size(); _a.resize(nb); _b.resize(nb); var w: Dictionary = moves.walk; go = lerpf(go, clampf(speed / 0.55, 0.0, 1.0), 1.0 - exp(-dt * 8.0)); still += dt; stride += dt * maxf(0.55, speed / (float(w.speed) * size)) if go > 0.01 else 0.0
	var ra := _from(moves.stand, still, _a); var rb := ra
	if go > 0.01: rb = _from(w, stride, _b)
	var k := _slow(go); var rise := _slow(sat)
	for i in nb: turn[i] = _a[i].slerp(_b[i], k) if go > 0.01 else _a[i]
	var hips := ra.lerp(rb, k) * size
	if rise > 0.0: hips = hips.lerp(Vector3(0, seat_y + 0.105 * size, 0), rise)
	var g := _where(hips)
	if rise > 0.0: _sit(g, hips, rise)
	for i in nb: sk.set_bone_pose_rotation(i, turn[i])
	sk.set_bone_pose_position(0, hips); g = _where(hips); var l: Vector3 = g[1][bone.LeftFoot].lerp(g[1][bone.LeftToeBase], 0.5); var r: Vector3 = g[1][bone.RightFoot].lerp(g[1][bone.RightToeBase], 0.5); var lift := 0.055 * size
	if shade.visible and is_inside_tree(): shade.global_position = Vector3(global_position.x, floor_y + 0.006, global_position.z); var by := Basis(Vector3.UP, rotation.y); var pl := by * l; var pr := by * r; var m: ShaderMaterial = shade.material_override; m.set_shader_parameter("one", Vector3(pl.x, pl.z, maxf(0.0, l.y - lift))); m.set_shader_parameter("two", Vector3(pr.x, pr.z, maxf(0.0, r.y - lift)))
func _where(hips: Vector3) -> Array: # every bone's turn and place, measured from the person's feet
	var g: Array[Quaternion] = []; var p: Array[Vector3] = []; g.resize(at.size()); p.resize(at.size())
	for i in at.size():
		if up[i] < 0: g[i] = turn[i]; p[i] = hips
		else: g[i] = g[up[i]] * turn[i]; p[i] = p[up[i]] + g[up[i]] * (at[i] - at[up[i]])
	return [g, p]
static func _frame(a: Vector3, b: Vector3) -> Basis: var x := a.normalized(); var y := (b - x * b.dot(x)).normalized(); return Basis(x, y, x.cross(y))
## Bends a leg or an arm so that its end comes to a place. rest: which way the joint points when the limb hangs straight
func _reach(g: Array, a: int, b: int, c: int, to: Vector3, knee: Vector3, rest: Vector3, k: float) -> Vector3:
	var p: Vector3 = g[1][a]; var u := at[b] - at[a]; var v := at[c] - at[b]; var d := to - p; var l := clampf(d.length(), absf(u.length() - v.length()) + 0.01, u.length() + v.length() - 0.003); var n := d.normalized(); var x := (l * l + u.length_squared() - v.length_squared()) / (2.0 * l); var side := (knee - n * knee.dot(n)).normalized(); var mid := p + n * x + side * sqrt(maxf(0.0, u.length_squared() - x * x)); var end := p + n * l
	var ga := (_frame(mid - p, side) * _frame(u, rest).inverse()).get_rotation_quaternion(); var gb := (_frame(end - mid, side) * _frame(v, rest).inverse()).get_rotation_quaternion(); var top: Quaternion = g[0][up[a]]
	turn[a] = turn[a].slerp(top.inverse() * ga, k); turn[b] = turn[b].slerp(ga.inverse() * gb, k); return gb * Vector3.ZERO + end
func _face(g: Quaternion, i: int, want_g: Quaternion, k: float) -> void: turn[i] = turn[i].slerp(g.inverse() * want_g, k)
func _sit(_g: Array, hips: Vector3, k: float) -> void:
	for n in ["Hips", "LowerBack", "Spine", "Spine1"]: var i: int = bone[n]; turn[i] = turn[i].slerp(Quaternion(Vector3.RIGHT, {"Hips": -0.20, "LowerBack": 0.05, "Spine": 0.07, "Spine1": 0.06}[n]) * Quaternion(Vector3.RIGHT, 0.012 * sin(still * 1.5) if n == "Spine1" else 0.0), k)
	var g := _where(hips); var thigh := (at[bone.LeftLeg] - at[bone.LeftUpLeg]).length()
	for s in ["Left", "Right"]:
		var x := 1.0 if s == "Left" else -1.0; var hip: Vector3 = g[1][bone[s + "UpLeg"]]; var foot := Vector3(hip.x + 0.035 * x, at[bone[s + "Foot"]].y, hip.z + thigh * (0.93 if s == "Left" else 1.06))
		_reach(g, bone[s + "UpLeg"], bone[s + "Leg"], bone[s + "Foot"], foot, Vector3(0.04 * x, 0.55, 1.0), Vector3(0, 0, 1), k)
	g = _where(hips)
	for s in ["Left", "Right"]:
		var x := 1.0 if s == "Left" else -1.0; _face(g[0][bone[s + "Leg"]], bone[s + "Foot"], Quaternion(Vector3.UP, 0.12 * x), k); var knee: Vector3 = g[1][bone[s + "Leg"]]; var hip: Vector3 = g[1][bone[s + "UpLeg"]]; var hand := hip.lerp(knee, 0.60) + Vector3(-0.015 * x, 0.105 * size, 0)
		var a: int = bone[s + "Arm"]; var f: int = bone[s + "ForeArm"]; var h: int = bone[s + "Hand"]; var along := (at[h] - at[a]).normalized(); var back := (Vector3(0, 0, -1) - along * -along.z).normalized(); _reach(g, a, f, h, hand, Vector3(0.75 * x, -0.35, -0.55), back, k)
	g = _where(hips)
	for s in ["Left", "Right"]:
		var x := 1.0 if s == "Left" else -1.0; var h: int = bone[s + "Hand"]; var u := at[bone[s + "FingerBase"]] - at[h] if bone.has(s + "FingerBase") else Vector3(x, -1, 0); var palm := Vector3(-0.7 * x, -0.7, 0.0); _face(g[0][bone[s + "ForeArm"]], h, (_frame(Vector3(-0.22 * x, -0.16, 1.0), Vector3(0, -1, 0)) * _frame(u, palm).inverse()).get_rotation_quaternion(), k)
