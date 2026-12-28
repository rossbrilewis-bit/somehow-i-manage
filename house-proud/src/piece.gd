class_name Piece extends Node3D
## One piece of furniture in the room: its pictures, its place in the light tracer, its lamp.
var stage: Node; var it: Dictionary; var was: Dictionary; var info: Dictionary; var insts: Array[int] = []; var nodes: Array[MeshInstance3D] = []; var bulbs: Array = []; var box := AABB(); var raw := AABB(); var size := 1.0; var mirror: Mirror; var solid: StaticBody3D; var cuts := []; var home := ""; var near := true; static var traced := {}; var stand_in := -1; var out := false; var under := NAN; var fronts: Fronts ## doors and drawers that open
const TEMPS := {"warm": 2700.0, "soft": 3000.0, "neutral": 4000.0, "cool": 5500.0}

func _process(dt: float) -> void: if not fronts or not fronts.step(minf(dt, 0.1)): set_process(false)
func make(s: Node, item: Dictionary) -> void:
	set_process(false); stage = s; it = item; was = item.duplicate(true); info = Cat.items.get(it.key, Craft.INFO.get(it.key, {})); var rig: Rig = stage.rig
	if Craft.INFO.has(it.key): # made to measure: curtains, panels
		cuts = stage.shell.cuts_for(it)
		var made := Craft.make(it, cuts); if made and made[0].get("fronts"): fronts = Fronts.new(self, made[0].fronts)
		for q in made:
			var mi := MeshInstance3D.new(); mi.set_meta("made", 1); mi.mesh = q.mesh; mi.material_override = q.mat; add_child(mi)
			if q.has("raw"): # plants, water, flames: no light is worked out for them, so a clear box stands in where a finger has to find them
				nodes.append(mi); mi.set_meta("raw", 1); mi.set_meta("green", not q.has("air") and not q.has("water")); if q.has("at"): mi.position = q.at
				if q.has("air") or q.has("water"): mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; if q.has("water") and it.key == "y_pool": under = q.water
				if q.has("water"): box = box.merge(mi.mesh.get_aabb()) if nodes.size() > 1 else mi.mesh.get_aabb()
				if not q.has("air") and not q.has("water"):
					var bb: AABB = mi.mesh.get_aabb(); bb = AABB(Vector3(bb.position.x, 0, bb.position.z), Vector3(bb.size.x, bb.end.y, bb.size.z)); box = box.merge(bb) if nodes.size() > 1 else bb; mi.set_instance_shader_parameter("tall", bb.size.y); var c := bb.grow(-minf(0.12, minf(bb.size.x, bb.size.z) * 0.2)); var pb := Buf.new(); pb.box(Transform3D.IDENTITY, c.position, c.end, "xXyYzZ", 9.0); stand_in = rig.add_mesh(pb.surf(Color.WHITE)); insts.append(rig.add(null, stand_in, Transform3D.IDENTITY, Color.WHITE, 1.0)); rig.things[insts[-1]] = mi
				continue
			if q.has("see"): mi.layers = 4; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; continue # glass: light goes through it
			nodes.append(mi); q.id = rig.add_mesh(q.surf); insts.append(rig.add(mi, q.id, Transform3D.IDENTITY)); mi.set_meta("own", q.id); mi.set_meta("inst", insts[-1]); box = box.merge(mi.mesh.get_aabb()) if nodes.size() > 1 else mi.mesh.get_aabb()
		bulbs = Craft.bulbs(it)
	else:
		var m: Dictionary = Cat.model(it.key); var lo: Array = m.head.lo; var hi: Array = m.head.hi; box = AABB(Vector3(lo[0], lo[1], lo[2]), Vector3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])); bulbs = m.head.bulbs
		for k in m.mesh.size():
			var mi := MeshInstance3D.new(); mi.mesh = m.mesh[k]; mi.material_override = Cat.item_mat(it.key, k); add_child(mi); nodes.append(mi); var id := "%s_%d" % [it.key, k]
			if m.head.surf[k].cut: mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
			if not traced.has(id): traced[id] = rig.add_mesh(m.surf[k])
			insts.append(rig.add(mi, traced[id], Transform3D.IDENTITY)); if m.head.surf[k].has("part"): mi.set_meta("part", m.head.surf[k].part)
	raw = box; size = float(it.get("s", 1.0)); box = AABB(raw.position * size, raw.size * size)
	if info.get("kind", "") == "mirror": mirror = Mirror.new(); add_child(mirror); mirror.make(self)
	place(); paint(); solid = StaticBody3D.new(); add_child(solid)
	if info.place == "yard": _solid()
	elif (info.get("place", "") == "floor" or info.get("kind", "") in ["joinery", "kitchen", "bath", "laundry"] and info.place == "drop" and it.key != "b_shower") and info.get("kind", "") not in ["rug"] and it.key != "b_mat": var c := CollisionShape3D.new(); var b := BoxShape3D.new(); b.size = box.size * Vector3(0.92, 1, 0.92); c.shape = b; c.position = box.get_center(); solid.add_child(c)
	for n in nodes: n.set_meta("piece", self)
	out = stage.in_open(it)
	if out: for i in insts: rig.g.set_open(i) # lit like the outside of the house, not like a room
	for n in nodes: if not n.has_meta("raw"): n.set_instance_shader_parameter("outside", 1.0 if out else 0.0)

func _solid() -> void: # what somebody walking in the garden cannot go through
	var b := box; if it.key == "y_deck" and float(it.h) > 0.36: b = AABB(Vector3(-it.w * 0.5, 0, -it.d * 0.5), Vector3(it.w, it.h - 0.2, it.d))
	elif it.key == "y_tree": b = AABB(Vector3(-0.15, 0, -0.15), Vector3(0.3, 2, 0.3))
	elif not info.get("block", false): return
	var spans := [[b.position.x, b.end.x]]
	if it.key == "y_wall" and float(it.w) > 1.7:
		match it.gate:
			"left": spans = [[b.position.x + 1.0, b.end.x]]
			"right": spans = [[b.position.x, b.end.x - 1.0]]
			"mid": spans = [[b.position.x, -0.5], [0.5, b.end.x]]
	for s in spans: var c := CollisionShape3D.new(); var q := BoxShape3D.new(); q.size = Vector3(s[1] - s[0], b.size.y, b.size.z); c.shape = q; c.position = Vector3((s[0] + s[1]) * 0.5, b.get_center().y, b.get_center().z); solid.add_child(c)
## Lamps near a plant light it by hand: one reading at its foot and one near its top
func feel() -> void:
	for n in nodes:
		if not n.has_meta("raw") or not n.get_meta("green"): continue
		var k: float = stage.lamp(); if k < 0.02: n.set_instance_shader_parameter("low_l", Vector3.ZERO); n.set_instance_shader_parameter("top_l", Vector3.ZERO); continue
		var b: AABB = n.mesh.get_aabb(); var c := b.get_center(); for q in [["low_l", 0.2], ["top_l", 0.85]]: var p: PackedFloat32Array = stage.rig.g.probe(transform * Vector3(c.x, b.end.y * q[1], c.z), 0.0, k, 48); n.set_instance_shader_parameter(q[0], Vector3(p[0], p[1], p[2]))

## Where it stands and how it is turned. Pictures can also lean on their wall: they turn round their own middle.
func frame(rot: float, pos: Vector3, lean := NAN) -> Transform3D:
	var t := Transform3D(Basis(Vector3.UP, rot), pos); var a: float = float(it.get("lean", 0.0)) if is_nan(lean) else lean
	if a == 0.0: return t
	var c := box.get_center(); return t * Transform3D(Basis(Vector3.BACK, a), c) * Transform3D(Basis.IDENTITY, -c)
func place() -> void:
	resize(float(it.get("s", 1.0))); transform = frame(float(it.get("rot", 0.0)), Vector3(it.pos[0], it.pos[1], it.pos[2])); if it.key in ["downlight", "flush", "track"]: var n: Vector3 = stage.shell.lean(transform.origin); if n != Vector3.UP: transform.basis = Basis(Vector3.UP.cross(n).normalized(), Vector3.UP.angle_to(n)) * transform.basis
	var t := transform * Transform3D(Basis.from_scale(Vector3.ONE * size), Vector3.ZERO)
	for i in insts: stage.rig.g.move_inst(i, t)
	var q := transform * Vector3(0, 0, 0.12); home = ""
	for s in stage.shell.shape: if absf(q.y - s.y - 0.05) < s.top - s.y + 0.2 and q.y > s.y - 0.1 and Geometry2D.is_point_in_polygon(Vector2(q.x, q.z), s.poly): home = s.id
	for n in nodes: n.scale = Vector3.ONE * size
	if not is_nan(under): for n in nodes: if not n.has_meta("raw"): n.set_instance_shader_parameter("under", position.y + under)
## Bigger or smaller all over. Its feet, its back or its hook stay where they are.
func resize(to: float) -> void:
	if absf(to - size) < 0.0005: return
	size = to; box = AABB(raw.position * size, raw.size * size)
	for c in get_children(): if c is MeshInstance3D: c.scale = Vector3.ONE * size
	if mirror: mirror.lo = box.position; mirror.hi = box.end
	if solid and solid.get_child_count(): var c: CollisionShape3D = solid.get_child(0); (c.shape as BoxShape3D).size = box.size * Vector3(0.92, 1, 0.92); c.position = box.get_center()
func paint() -> void:
	var l: Dictionary = it.get("lamp", {}); var glow := Color(0, 0, 0, 0); var made := Craft.INFO.has(it.key)
	if info.get("lum", 0.0) > 0: var q := light_colour(); glow = Color(q.r, q.g, q.b, 0).linear_to_srgb(); glow.a = shade_glow() if l.get("on", true) else 0.0
	var bed: String = it.get("made", "full")
	for n in nodes:
		if n.has_meta("part"): n.visible = bed == "full" or n.get_meta("part") == "pillow" or bed == "duvet" and n.get_meta("part") != "throw"
		n.set_instance_shader_parameter("lamp", glow); if made: continue
		for q in ["tint", "tint2", "tint3"]: var k := _dye(q, n); var c := Color(it.get(k, "#ffffff")); n.set_instance_shader_parameter(q, Color(c.r, c.g, c.b, 1.0 if it.has(k) else 0.0))
	if made: return
	var t: Dictionary = Cat.tones(it.key) # light bouncing off it, or coming through its shade, takes the new colours as well
	for k in insts.size():
		var a := Vector3.ZERO; var b := Vector3.ZERO
		for q in 3:
			var key: String = _dye(["tint", "tint2", "tint3"][q], nodes[k]); var own: Vector3 = t.sum[k][q]; a += own; 
			if not it.has(key): b += own; continue
			var c := Color(it[key]).srgb_to_linear(); b += Vector3(c.r, c.g, c.b) * t.n[k][q]
		stage.rig.g.look_inst(insts[k], Color(clampf(b.x / maxf(a.x, 0.01), 0, 4), clampf(b.y / maxf(a.y, 0.01), 0, 4), clampf(b.z / maxf(a.z, 0.01), 0, 4)), 0.0, nodes[k].visible, -1)
## The bedding takes colours of its own: {duvet, sheet, throw}
func _dye(q: String, n: MeshInstance3D) -> String: var p: String = n.get_meta("part", ""); return q if not p else "sheet" if p == "pillow" else p
func light_colour() -> Color:
	var l: Dictionary = it.get("lamp", {})
	if l.has("c"): var c := Color(l.c).srgb_to_linear(); var y := maxf(0.08, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722); return Color(c.r / y, c.g / y, c.b / y)
	return Cat.kelvin(float(l.get("k", 2700)))
func shade_glow() -> float: return clampf(float(info.lum) * float(it.get("lamp", {}).get("p", 1.0)) / 900.0, 0.0, 2.5) * (0.36 if info.get("down", false) else 0.42)
## Adds this lamp's bulbs for the tracer
func lamps() -> PackedFloat32Array:
	var a := PackedFloat32Array(); var l: Dictionary = it.get("lamp", {})
	if info.get("lum", 0.0) <= 0 or not l.get("on", true) or bulbs.is_empty(): return a
	var c := light_colour(); var k: float = float(info.lum) * float(l.get("p", 1.0)) / 4000.0 / (1 if Craft.INFO.has(it.key) and it.key not in ["y_pool", "y_spa"] else bulbs.size()); var clear := _clear()
	for b in bulbs: var p := transform * (Vector3(b.p[0], b.p[1], b.p[2]) * size); var q: Array = b.get("dir", [0, -1, 0]); var d := transform.basis * Vector3(q[0], q[1], q[2]); a.append_array([p.x, p.y, p.z, b.r * size, c.r * k, c.g * k, c.b * k, d.x, d.y, d.z, b.get("cone", 0.12 if info.get("down", false) else -2.0), float(b.get("clear", clear)) * size])
	return a
## A bulb and the wires that hold the shade must not throw blotches on the walls: nothing nearer to it than the shade casts a shadow
static var clears := {}
func _clear() -> float:
	if Craft.INFO.has(it.key): return 0.0
	if clears.has(it.key): return clears[it.key]
	var m: Dictionary = Cat.model(it.key); var far: Array[float] = []
	for s in m.surf:
		var ps: PackedVector3Array = s[0]; var cs: PackedByteArray = s[4]
		for i in range(0, ps.size(), 3):
			if cs[i * 4 + 3] <= 20: continue
			var best := 1e9
			for b in bulbs: best = minf(best, ps[i].distance_to(Vector3(b.p[0], b.p[1], b.p[2])))
			far.append(best)
	far.sort(); clears[it.key] = far[far.size() * 35 / 100] * 0.9 if far else 0.0; return clears[it.key]
## While it is moved it is a shadow of itself, in the place where it will stand
static var shade: ShaderMaterial
var ghostly := false
func ghost(on: bool) -> void:
	if on == ghostly: return
	ghostly = on
	if not shade: shade = ShaderMaterial.new(); shade.shader = load("res://src/fx/ghost.gdshader")
	for c: MeshInstance3D in find_children("*", "MeshInstance3D", true, false):
		if on: c.set_meta("own_mat", c.material_override if c.material_override else 0); c.material_override = shade
		elif c.has_meta("own_mat"): var m = c.get_meta("own_mat"); c.material_override = m if m is Material else null; c.remove_meta("own_mat")
## Two tiny triangles far below the ground, built like shop pieces (with colours) and like fitted ones (without). They are always there in the shadow's material, so its shader is ready whatever the graphics card is asked for later.
static func seeds() -> Node3D:
	var o := Node3D.new(); o.position.y = -900.0; if not shade: shade = ShaderMaterial.new(); shade.shader = load("res://src/fx/ghost.gdshader")
	for tinted in [false, true]:
		var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = PackedVector3Array([Vector3.ZERO, Vector3(0.01, 0, 0), Vector3(0, 0.01, 0)]); a[Mesh.ARRAY_NORMAL] = PackedVector3Array([Vector3.BACK, Vector3.BACK, Vector3.BACK]); a[Mesh.ARRAY_TANGENT] = PackedFloat32Array([1, 0, 0, 1, 1, 0, 0, 1, 1, 0, 0, 1]); a[Mesh.ARRAY_TEX_UV] = PackedVector2Array([Vector2.ZERO, Vector2.RIGHT, Vector2.DOWN]); a[Mesh.ARRAY_INDEX] = PackedInt32Array([0, 1, 2]); if tinted: a[Mesh.ARRAY_COLOR] = PackedColorArray([Color.WHITE, Color.WHITE, Color.WHITE])
		var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); var i := MeshInstance3D.new(); i.mesh = m; i.material_override = shade; o.add_child(i)
	return o
func pick(on: bool) -> void:
	for n in nodes: n.set_instance_shader_parameter("picked", 1.0 if on else 0.0)
func gone() -> void:
	for i in insts: stage.rig.remove(i)
	for n in nodes: if n.has_meta("own"): stage.rig.g.free_mesh(n.get_meta("own"))
	if stand_in >= 0: stage.rig.g.free_mesh(stand_in)
	queue_free()
