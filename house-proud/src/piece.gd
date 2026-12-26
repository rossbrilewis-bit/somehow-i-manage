class_name Piece extends Node3D
## One piece of furniture in the room: its pictures, its place in the light tracer, its lamp.
var stage: Node; var it: Dictionary; var was: Dictionary; var info: Dictionary; var insts: Array[int] = []; var nodes: Array[MeshInstance3D] = []; var bulbs: Array = []; var box := AABB(); var mirror: Mirror; var solid: StaticBody3D; var cuts := []; static var traced := {}
const TEMPS := {"warm": 2700.0, "soft": 3000.0, "neutral": 4000.0, "cool": 5500.0}

func make(s: Node, item: Dictionary) -> void:
	stage = s; it = item; was = item.duplicate(true); info = Cat.items.get(it.key, Craft.INFO.get(it.key, {})); var rig: Rig = stage.rig
	if Craft.INFO.has(it.key): # made to measure: curtains, panels
		cuts = Kitchen.holes(stage.shell, it)
		for q in Craft.make(it, cuts):
			var mi := MeshInstance3D.new(); mi.mesh = q.mesh; mi.material_override = q.mat; add_child(mi)
			if q.has("see"): mi.layers = 4; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; continue # glass: light goes through it
			nodes.append(mi); q.id = rig.add_mesh(q.surf); insts.append(rig.add(mi, q.id, Transform3D.IDENTITY)); mi.set_meta("own", q.id); box = box.merge(mi.mesh.get_aabb()) if nodes.size() > 1 else mi.mesh.get_aabb()
		bulbs = Craft.bulbs(it)
	else:
		var m: Dictionary = Cat.model(it.key); var lo: Array = m.head.lo; var hi: Array = m.head.hi; box = AABB(Vector3(lo[0], lo[1], lo[2]), Vector3(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2])); bulbs = m.head.bulbs
		for k in m.mesh.size():
			var mi := MeshInstance3D.new(); mi.mesh = m.mesh[k]; mi.material_override = Cat.item_mat(it.key, k); add_child(mi); nodes.append(mi); var id := "%s_%d" % [it.key, k]
			if m.head.surf[k].cut: mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
			if not traced.has(id): traced[id] = rig.add_mesh(m.surf[k])
			insts.append(rig.add(mi, traced[id], Transform3D.IDENTITY))
	if info.get("kind", "") == "mirror": mirror = Mirror.new(); add_child(mirror); mirror.make(self)
	place(); paint(); solid = StaticBody3D.new(); add_child(solid)
	if (info.get("place", "") == "floor" or info.get("kind", "") in ["joinery", "kitchen"] and info.place == "drop") and info.get("kind", "") not in ["rug"]: var c := CollisionShape3D.new(); var b := BoxShape3D.new(); b.size = box.size * Vector3(0.92, 1, 0.92); c.shape = b; c.position = box.get_center(); solid.add_child(c)
	for n in nodes: n.set_meta("piece", self)

func place() -> void:
	transform = Transform3D(Basis(Vector3.UP, float(it.get("rot", 0.0))), Vector3(it.pos[0], it.pos[1], it.pos[2]))
	for i in insts: stage.rig.g.move_inst(i, transform)
func paint() -> void:
	var c := Color(it.get("tint", "#ffffff")); var on: bool = it.has("tint"); var l: Dictionary = it.get("lamp", {}); var glow := Color(0, 0, 0, 0)
	if info.get("lum", 0.0) > 0: var q := light_colour(); glow = Color(q.r, q.g, q.b, 0).linear_to_srgb(); glow.a = shade_glow() if l.get("on", true) else 0.0
	for n in nodes:
		n.set_instance_shader_parameter("tint", Color(c.r, c.g, c.b, 1.0 if on else 0.0)); n.set_instance_shader_parameter("lamp", glow)
	if on and not Craft.INFO.has(it.key): # light bouncing off it takes the new colour as well
		var m: Dictionary = Cat.model(it.key); for k in insts.size(): var a: Array = m.head.surf[k].main; var r := c.srgb_to_linear(); stage.rig.g.look_inst(insts[k], Color(clampf(r.r / maxf(a[0], 0.05), 0, 3), clampf(r.g / maxf(a[1], 0.05), 0, 3), clampf(r.b / maxf(a[2], 0.05), 0, 3)) if info.get("recolour", false) else Color.WHITE, 0.0, visible, -1)
func light_colour() -> Color:
	var l: Dictionary = it.get("lamp", {})
	if l.has("c"): var c := Color(l.c).srgb_to_linear(); var y := maxf(0.08, c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722); return Color(c.r / y, c.g / y, c.b / y)
	return Cat.kelvin(float(l.get("k", 2700)))
func shade_glow() -> float: return clampf(float(info.lum) * float(it.get("lamp", {}).get("p", 1.0)) / 900.0, 0.0, 2.5) * (0.36 if info.get("down", false) else 0.42)
## Adds this lamp's bulbs for the tracer
func lamps() -> PackedFloat32Array:
	var a := PackedFloat32Array(); var l: Dictionary = it.get("lamp", {})
	if info.get("lum", 0.0) <= 0 or not l.get("on", true) or bulbs.is_empty(): return a
	var c := light_colour(); var k: float = float(info.lum) * float(l.get("p", 1.0)) / 4000.0 / (1 if Craft.INFO.has(it.key) else bulbs.size()); var clear := _clear()
	for b in bulbs: var p := transform * Vector3(b.p[0], b.p[1], b.p[2]); var q: Array = b.get("dir", [0, -1, 0]); var d := transform.basis * Vector3(q[0], q[1], q[2]); a.append_array([p.x, p.y, p.z, b.r, c.r * k, c.g * k, c.b * k, d.x, d.y, d.z, b.get("cone", 0.12 if info.get("down", false) else -2.0), b.get("clear", clear)])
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
func pick(on: bool) -> void:
	for n in nodes: n.set_instance_shader_parameter("picked", 1.0 if on else 0.0)
func gone() -> void:
	for i in insts: stage.rig.remove(i)
	for n in nodes: if n.has_meta("own"): stage.rig.g.free_mesh(n.get_meta("own"))
	queue_free()
