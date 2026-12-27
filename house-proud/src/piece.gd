class_name Piece extends Node3D
## One piece of furniture in the room: its pictures, its place in the light tracer, its lamp.
var stage: Node; var it: Dictionary; var was: Dictionary; var info: Dictionary; var insts: Array[int] = []; var nodes: Array[MeshInstance3D] = []; var bulbs: Array = []; var box := AABB(); var raw := AABB(); var size := 1.0; var mirror: Mirror; var solid: StaticBody3D; var cuts := []; var home := ""; var near := true; static var traced := {}; var fronts: Fronts ## doors and drawers that open
const TEMPS := {"warm": 2700.0, "soft": 3000.0, "neutral": 4000.0, "cool": 5500.0}

func _process(dt: float) -> void: if not fronts or not fronts.step(minf(dt, 0.1)): set_process(false)
func make(s: Node, item: Dictionary) -> void:
	set_process(false); stage = s; it = item; was = item.duplicate(true); info = Cat.items.get(it.key, Craft.INFO.get(it.key, {})); var rig: Rig = stage.rig
	if Craft.INFO.has(it.key): # made to measure: curtains, panels
		cuts = Kitchen.holes(stage.shell, it)
		var made := Craft.make(it, cuts); if made and made[0].get("fronts"): fronts = Fronts.new(self, made[0].fronts)
		for q in made:
			var mi := MeshInstance3D.new(); mi.set_meta("made", 1); mi.mesh = q.mesh; mi.material_override = q.mat; add_child(mi)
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
	if (info.get("place", "") == "floor" or info.get("kind", "") in ["joinery", "kitchen", "bath", "laundry"] and info.place == "drop" and it.key != "b_shower") and info.get("kind", "") not in ["rug"] and it.key != "b_mat": var c := CollisionShape3D.new(); var b := BoxShape3D.new(); b.size = box.size * Vector3(0.92, 1, 0.92); c.shape = b; c.position = box.get_center(); solid.add_child(c)
	for n in nodes: n.set_meta("piece", self)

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
	var c := light_colour(); var k: float = float(info.lum) * float(l.get("p", 1.0)) / 4000.0 / (1 if Craft.INFO.has(it.key) else bulbs.size()); var clear := _clear()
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
func pick(on: bool) -> void:
	for n in nodes: n.set_instance_shader_parameter("picked", 1.0 if on else 0.0)
func gone() -> void:
	for i in insts: stage.rig.remove(i)
	for n in nodes: if n.has_meta("own"): stage.rig.g.free_mesh(n.get_meta("own"))
	queue_free()
