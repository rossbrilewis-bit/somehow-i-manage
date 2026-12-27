class_name Fronts extends RefCounted
## Doors and drawers of made-to-measure cupboards that open. While a cupboard is built it notes which corners of its mesh belong to which front (note).
## Opening one takes those triangles out of the big mesh and gives them to a mesh of their own, with the same corners, so the light on them stays the same.
## What is inside is only built when somebody looks.
static var log: Array = [] ## the fronts of the piece being built
## bufs: name -> Buf, what the front is drawn into. how: left (hinge on the left), right, down, drawer. what: what is kept there
static func note(bufs: Dictionary, r: Rect2, z: float, how: String, what: String, deep: float, body: Callable) -> void:
	var was := {}; for k in bufs: was[k] = bufs[k].i.size()
	body.call(); var c := []
	for k in bufs: if bufs[k].i.size() > was.get(k, 0): c.append([bufs[k], was.get(k, 0), bufs[k].i.size()])
	log.append({"r": r, "z": z, "how": how, "what": what, "deep": deep, "cuts": c})

var p: Piece; var list: Array = []; var packs: Array = []; var live := {} ## number -> {k, want, leaf, box}
func _init(piece: Piece, l: Array) -> void: p = piece; for f in l: list.append({"r": f.r, "z": f.z, "how": f.how, "what": f.what, "deep": f.deep})
static func moved(f: Dictionary, k: float) -> Transform3D:
	var e := smoothstep(0.0, 1.0, k); var r: Rect2 = f.r; var turn := func(at: Vector3, axis: Vector3, a: float) -> Transform3D: return Transform3D(Basis.IDENTITY, at) * Transform3D(Basis(axis, a), Vector3.ZERO) * Transform3D(Basis.IDENTITY, -at)
	match f.how:
		"left": return turn.call(Vector3(r.position.x, 0, f.z), Vector3.UP, -deg_to_rad(102.0) * e)
		"right": return turn.call(Vector3(r.end.x, 0, f.z), Vector3.UP, deg_to_rad(102.0) * e)
		"down": return turn.call(Vector3(0, r.position.y, f.z), Vector3.RIGHT, deg_to_rad(84.0) * e)
	return Transform3D(Basis.IDENTITY, Vector3(0, 0, minf(0.42, float(f.deep) * 0.72) * e))
## Which front a ray meets first, as they stand now: [distance, number], or nothing. Rays in the world
func meets(o: Vector3, d: Vector3) -> Array:
	var inv := p.global_transform.affine_inverse(); var a := inv * o; var b := inv.basis * d; var best := []
	for i in list.size():
		var f: Dictionary = list[i]; var k: float = live[i].k if live.has(i) else 0.0
		for open in ([true, false] if k > 0.02 else [false]): # the front itself, and the hole it leaves
			var m := moved(f, k).affine_inverse() if open else Transform3D.IDENTITY; var q := m * a; var v := m.basis * b; if absf(v.z) < 1e-4: continue
			var t: float = (float(f.z) + 0.01 - q.z) / v.z; if t < 0.0 or not (f.r as Rect2).grow(0.004).has_point(Vector2(q.x + v.x * t, q.y + v.y * t)): continue
			if best.is_empty() or t < best[0]: best = [t, i]
	return best
func toggle(i: int) -> void: _open(i); live[i].want = 0.0 if live[i].want > 0.5 else 1.0; p.set_process(true)
func shut(at_once := false) -> void:
	for i in live: live[i].want = 0.0; if at_once: live[i].k = 0.0
	p.set_process(true); if at_once: step(0.0)
func wanted(i: int) -> bool: return live.has(i) and live[i].want > 0.5
func all_open() -> bool: return list.size() > 0 and range(list.size()).all(wanted)
func show_all() -> void: # for the button while decorating
	var on := not is_open(); for i in list.size(): if on != wanted(i): toggle(i)
func is_open() -> bool: return live.values().any(func(l): return l.want > 0.5)
func step(dt: float) -> bool: # false: everything has come to rest
	var busy := false; var done := []
	for i in live:
		var l: Dictionary = live[i]; l.k = move_toward(l.k, l.want, dt * (2.2 if list[i].how != "drawer" else 2.8)); if l.k != l.want: busy = true
		(l.leaf as Node3D).transform = moved(list[i], l.k); if l.k == 0.0 and l.want == 0.0: done.append(i)
	for i in done: _close(i)
	return busy
func _node(from: Buf) -> MeshInstance3D:
	for q in packs: if q.get("buf") == from: return q.node
	return null
func _open(i: int) -> void:
	if live.has(i): return
	if packs.is_empty(): # built once more, to know which corners are whose
		packs = Craft.make(p.it, p.cuts); var n := 0; var ks := p.get_children().filter(func(c): return c is MeshInstance3D and c.has_meta("made")); for q in packs: q.node = ks[n]; n += 1
	var f: Dictionary = list[i]; var cuts: Array = packs[0].fronts[i].cuts; var leaf := Node3D.new(); p.add_child(leaf); live[i] = {"k": 0.0, "want": 0.0, "leaf": leaf}
	for c in cuts:
		var from := _node(c[0]); var m := MeshInstance3D.new(); m.mesh = _part(c[0], (c[0].i as PackedInt32Array).slice(c[1], c[2])); m.material_override = from.material_override; m.layers = from.layers; m.cast_shadow = from.cast_shadow; m.scale = Vector3.ONE * p.size; leaf.add_child(m); m.set_instance_shader_parameter("bake_at", from.get_instance_shader_parameter("bake_at"))
		if from.has_meta("inst"): var t: Dictionary = p.stage.rig.twins; var k: int = from.get_meta("inst"); t[k] = t.get(k, []) + [m]
	var kind := _what(f); var hole := _inside(f, kind, false); p.add_child(hole); live[i].box = hole
	leaf.add_child(_inside(f, kind, true))
	_thin()
func _close(i: int) -> void:
	var l: Dictionary = live[i]; live.erase(i); var t: Dictionary = p.stage.rig.twins
	for k in t.keys(): t[k] = t[k].filter(func(m): return is_instance_valid(m) and m.get_parent() != l.leaf); if t[k].is_empty(): t.erase(k)
	l.leaf.queue_free(); l.box.queue_free(); _thin(); if live.is_empty(): packs = []
## The big meshes without the fronts that are open, and without the dark behind them
func _thin() -> void:
	for q in packs:
		var b: Buf = q.get("buf"); if not b: continue
		var off := []; for i in live: for c in packs[0].fronts[i].cuts: if c[0] == b: off.append([c[1], c[2]])
		var dark: bool = q.get("k", "") == "dark" and not live.is_empty(); if off.is_empty() and not dark: if q.has("thin"): q.erase("thin"); q.node.mesh = q.mesh
		if off.is_empty() and not dark: continue
		var o := PackedInt32Array()
		for k in range(0, b.i.size(), 3):
			if off.any(func(c): return k >= c[0] and k < c[1]) or dark and _behind(b, k): continue
			o.append_array([b.i[k], b.i[k + 1], b.i[k + 2]])
		q.thin = true; q.node.mesh = _part(b, o) if o.size() else null
func _behind(b: Buf, k: int) -> bool:
	if b.n[b.i[k]].z < 0.9: return false
	var c := (b.p[b.i[k]] + b.p[b.i[k + 1]] + b.p[b.i[k + 2]]) / 3.0; var lo := b.p[b.i[k]].min(b.p[b.i[k + 1]]).min(b.p[b.i[k + 2]]); var hi := b.p[b.i[k]].max(b.p[b.i[k + 1]]).max(b.p[b.i[k + 2]]); var box := Rect2(lo.x, lo.y, hi.x - lo.x, hi.y - lo.y)
	for i in live: if absf(c.z - float(list[i].z)) < 0.075 and (list[i].r as Rect2).grow(-0.003).intersects(box): return true
	return false
static func _part(b: Buf, i: PackedInt32Array) -> ArrayMesh: # the same corners, so that each keeps its light, but only these triangles
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = b.p; a[Mesh.ARRAY_NORMAL] = b.n; a[Mesh.ARRAY_TANGENT] = b.t; a[Mesh.ARRAY_TEX_UV] = b.uv; a[Mesh.ARRAY_INDEX] = Cat._flip(i); var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m
func _what(f: Dictionary) -> String: # a cupboard holds what belongs in its room
	if f.what != "any": return f.what
	var kind: String = House.room(p.stage.house, p.home).get("kind", ""); var r: Rect2 = f.r
	if kind == "bedroom": return "drawer_cloth" if f.how == "drawer" else "clothes" if r.size.y > 1.2 else "cloth"
	if kind in ["bath", "ensuite", "laundry"]: return "drawer_cloth" if f.how == "drawer" else "bath"
	if kind == "garage": return "tins"
	if kind == "kitchen": return "drawer" if f.how == "drawer" else "plates"
	return "drawer_cloth" if f.how == "drawer" else "boxes"

# ---- what is inside
static var _mat: ShaderMaterial
var b: Buf; var col: PackedColorArray; var rng := RandomNumberGenerator.new()
func _c(c: Color, k := 1.0) -> void: var l := c; l.a = k; while col.size() < b.p.size(): col.append(l)
func _shade(z0: float, z1: float, top: float) -> void: # less light towards the back and under the boards
	for k in col.size(): var q := b.p[k]; col[k].a *= lerpf(0.42, 1.0, clampf((q.z - z0) / maxf(0.05, z1 - z0), 0.0, 1.0)) * (0.82 if q.y > top - 0.03 else 1.0)
const CLOTH := ["#c9c1b2", "#6f7a86", "#2f3b4a", "#b98d6a", "#e9e5dc", "#7d8a72", "#93584a", "#d8c9ae", "#4b4a48", "#a9b7c0"]
func _any(a: Array) -> Color: return Color(a[rng.randi() % a.size()])
func _box(lo: Vector3, hi: Vector3, c: Color, r := 0.0) -> void:
	if r > 0.0: Form.soft(b, Transform3D.IDENTITY, lo, hi, r, "xXyYzZ", 0.3)
	else: b.box(Transform3D.IDENTITY, lo, hi, "xXyYzZ", 0.3)
	_c(c)
func _turned(at: Vector3, prof: Array, c: Color, seg := 18) -> void: b.lathe(Transform3D(Basis.IDENTITY, at), prof, seg, true); _c(c)
func _inside(f: Dictionary, kind: String, moving: bool) -> MeshInstance3D:
	b = Buf.new(); col = PackedColorArray(); rng.seed = hash([p.it.id, f.r.position.x, f.r.position.y]); var r: Rect2 = (f.r as Rect2).grow(-0.012); var z1: float = float(f.z) - 0.0015; var z0 := z1 - float(f.deep); var x0 := r.position.x; var x1 := r.end.x; var y0 := r.position.y; var y1 := r.end.y; var one := Transform3D.IDENTITY; var white := Color("#e6e2d8")
	if kind == "oven": white = Color("#26272a")
	elif kind == "dish": white = Color("#a7a9ab")
	elif kind in ["fridge", "freezer"]: white = Color("#f1f3f4")
	elif kind == "drum": white = Color("#8b8e91")
	if kind == "sink" and not moving: y1 -= 0.2
	if moving: # the back of the front, which nobody sees until it opens
		var q := (f.r as Rect2).grow(-0.0005); b.sheet(Vector3(q.end.x, q.position.y, z1), Vector3.LEFT, Vector3.UP, Buf.lines(0, q.size.x, [], 0.2), Buf.lines(0, q.size.y, [], 0.2)); _c(white, 0.9)
		if kind in ["fridge", "freezer"]: for y in [0.12, 0.42, 0.68]: var yy: float = y0 + (y1 - y0) * y; _box(Vector3(x0 + 0.03, yy, z1 - 0.1), Vector3(x1 - 0.03, yy + 0.012, z1), white); _box(Vector3(x0 + 0.03, yy + 0.012, z1 - 0.1), Vector3(x1 - 0.03, yy + 0.06, z1 - 0.092), Color("#cfdadd")); for n in int((x1 - x0) / 0.1): _turned(Vector3(x0 + 0.08 + n * 0.095, yy + 0.012, z1 - 0.045), [Vector2(0.0001, 0), Vector2(0.03, 0), Vector2(0.03, 0.12), Vector2(0.012, 0.16), Vector2(0.012, 0.19), Vector2(0.0001, 0.19)], _any(["#2f5a3a", "#d98a2e", "#8a2f35", "#e8e2c8", "#b8452e"]), 14)
	if moving and f.how == "drawer": # and the box of a drawer, which comes out with it
		var t := 0.012; var h := minf((y1 - y0) * 0.72, 0.2); var e := Color("#d9cdb6"); _box(Vector3(x0, y0 + 0.012, z0 + 0.02), Vector3(x1, y0 + 0.024, z1), e); for x in [x0, x1 - t]: _box(Vector3(x, y0 + 0.024, z0 + 0.02), Vector3(x + t, y0 + h, z1), e)
		_box(Vector3(x0 + t, y0 + 0.024, z0 + 0.02), Vector3(x1 - t, y0 + h, z0 + 0.02 + t), e); _fill(kind, x0 + t, x1 - t, y0 + 0.025, y0 + h, z0 + 0.04, z1 - 0.01)
		for k in col.size(): col[k].a *= lerpf(0.55, 1.0, clampf((b.p[k].y - y0) / h, 0.0, 1.0))
	elif not moving:
		b.sheet(Vector3(x0, y0, z0), Vector3.RIGHT, Vector3.UP, Buf.lines(0, x1 - x0, [], 0.3), Buf.lines(0, y1 - y0, [], 0.3)); var dl := Buf.lines(0, z1 - z0, [], 0.1); var hl := Buf.lines(0, y1 - y0, [], 0.3); var wl := Buf.lines(0, x1 - x0, [], 0.3)
		b.sheet(Vector3(x0, y0, z1), Vector3.FORWARD, Vector3.UP, dl, hl); b.sheet(Vector3(x1, y0, z0), Vector3.BACK, Vector3.UP, dl, hl); b.sheet(Vector3(x0, y0, z1), Vector3.RIGHT, Vector3.FORWARD, wl, dl); b.sheet(Vector3(x0, y1, z0), Vector3.RIGHT, Vector3.BACK, wl, dl); _c(white)
		for q in [Rect2(x0 - 0.012, y0 - 0.012, 0.012, (f.r as Rect2).size.y), Rect2(x1, y0 - 0.012, 0.012, (f.r as Rect2).size.y), Rect2(x0, y0 - 0.012, x1 - x0, 0.012), Rect2(x0, y1, x1 - x0, (f.r as Rect2).end.y - y1)]: b.sheet(Vector3(q.position.x, q.position.y, z1), Vector3.RIGHT, Vector3.UP, PackedFloat32Array([0, q.size.x]), PackedFloat32Array([0, q.size.y]))
		_c(white.darkened(0.04)); if f.how != "drawer": _fill(kind, x0, x1, y0, y1, z0 + 0.01, z1 - 0.03)
		_shade(z0, z1, y1)
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = b.p; a[Mesh.ARRAY_NORMAL] = b.n; a[Mesh.ARRAY_COLOR] = col; a[Mesh.ARRAY_INDEX] = Cat._flip(b.i); var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	if not _mat: _mat = ShaderMaterial.new(); _mat.shader = load("res://src/fx/inside.gdshader")
	var n := MeshInstance3D.new(); n.mesh = m; n.material_override = _mat; n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; n.scale = Vector3.ONE * p.size; n.set_instance_shader_parameter("bulb", 1.0 if kind in ["fridge", "oven"] else 0.0)
	p.stage.rig.flat(n, p.global_transform * (Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, z1 + 0.35) * p.size)); b = null; return n
func _boards(x0: float, x1: float, y0: float, y1: float, z0: float, z1: float, every: float, c: Color) -> Array: # shelves; gives the heights things stand at
	var n := maxi(1, roundi((y1 - y0) / every)); var o := [y0]; for k in range(1, n): var y := y0 + (y1 - y0) * k / n; _box(Vector3(x0, y - 0.018, z0), Vector3(x1, y, z1 - 0.02), c); o.append(y)
	o.append(y1); return o
func _fill(kind: String, x0: float, x1: float, y0: float, y1: float, z0: float, z1: float) -> void:
	var W := x1 - x0; var zc := (z0 + z1) * 0.5; var D := z1 - z0; var wood := Color("#e6e2d8")
	match kind:
		"plates", "pans", "food", "tins", "boxes", "cloth", "bath", "sink":
			var ys := _boards(x0, x1, y0, y1, z0, z1, 0.36 if kind != "food" else 0.32, wood) if kind != "sink" else [y0, y1]
			for k in ys.size() - 1:
				var y: float = ys[k]; var H: float = ys[k + 1] - y - 0.03; var x := x0 + 0.015
				while x < x1 - 0.06:
					var w := 0.0
					match kind if kind != "sink" else "bath":
						"plates":
							var s := rng.randi() % 4; var r := minf(minf(0.125, D * 0.42), (x1 - x) * 0.5 - 0.004); w = r * 2.0; var c := _any(["#f4f1ea", "#e8e4da", "#9fb0b5", "#d9cbb4", "#5d6b70"]); var at := Vector3(x + r, y, z0 + D * 0.52)
							if s == 0: for q in mini(7, int(H / 0.016)): _turned(at + Vector3(0, q * 0.013, 0), [Vector2(0.0001, 0.004), Vector2(r * 0.62, 0.002), Vector2(r, 0.014), Vector2(r * 0.99, 0.017), Vector2(r * 0.6, 0.007), Vector2(0.0001, 0.007)], c, 24)
							elif s == 1: r *= 0.62; w = r * 2.0; at.x = x + r; for q in mini(4, int(H / 0.045)): _turned(at + Vector3(0, q * 0.028, 0), [Vector2(0.0001, 0.002), Vector2(r * 0.45, 0.0), Vector2(r * 0.9, 0.035), Vector2(r, 0.062), Vector2(r * 0.95, 0.062), Vector2(r * 0.4, 0.008), Vector2(0.0001, 0.008)], c, 22)
							else: # mugs or glasses, two deep
								r = 0.038; w = r * 2.0; var hi := minf(0.095 if s == 2 else 0.13, H); for z in [0.3, 0.7]: _turned(Vector3(x + r, y, z0 + D * z), [Vector2(0.0001, 0.001), Vector2(r * 0.86, 0.0), Vector2(r, 0.01), Vector2(r, hi), Vector2(r * 0.93, hi), Vector2(r * 0.9, 0.008), Vector2(0.0001, 0.008)], c if s == 2 else Color("#c9d3d4"), 16)
						"pans":
							var r := minf(rng.randf_range(0.09, 0.135), minf(D * 0.45, (x1 - x) * 0.5)); w = r * 2.0; var hi := minf(rng.randf_range(0.07, 0.17), H); var c := _any(["#8d8f92", "#3a3b3d", "#a8452f", "#6b7f86"]); _turned(Vector3(x + r, y, zc), [Vector2(0.0001, 0.0), Vector2(r * 0.94, 0.0), Vector2(r, 0.012), Vector2(r, hi), Vector2(r * 0.96, hi), Vector2(r * 0.94, 0.012), Vector2(0.0001, 0.012)], c, 26); if hi < H - 0.05: _turned(Vector3(x + r, y + hi, zc), [Vector2(r, 0.0), Vector2(r * 0.7, 0.016), Vector2(0.018, 0.02), Vector2(0.018, 0.04), Vector2(0.0001, 0.042)], c, 26)
						"food", "tins":
							var s := rng.randi() % 3; var hi := minf(rng.randf_range(0.10, 0.27), H); var c := _any(["#b8452e", "#dcb04a", "#35604a", "#e7dfcc", "#2f4d70", "#8a5a3a", "#d98f5a", "#6f8f8a"]); if kind == "tins": s = 1; c = c.lerp(Color("#77787a"), 0.35)
							if s == 0: w = rng.randf_range(0.07, 0.17); w = minf(w, x1 - x - 0.004); _box(Vector3(x, y, z1 - 0.10 - rng.randf() * 0.05), Vector3(x + w, y + hi, z1 - 0.03), c); _box(Vector3(x + w * 0.16, y + hi * 0.5, z1 - 0.0302), Vector3(x + w * 0.84, y + hi * 0.8, z1 - 0.0294), Color("#f3ecdc"))
							else: var r := rng.randf_range(0.033, 0.05) if kind == "food" else rng.randf_range(0.05, 0.09); w = r * 2.0; hi = minf(hi, 0.2); _turned(Vector3(x + r, y, z1 - 0.04 - r), [Vector2(0.0001, 0), Vector2(r, 0.0), Vector2(r, hi * 0.82), Vector2(r * 0.93, hi * 0.86), Vector2(r * 0.93, hi), Vector2(0.0001, hi)], c, 18)
						"boxes":
							w = minf(rng.randf_range(0.16, 0.3), x1 - x - 0.004); var hi := minf(rng.randf_range(0.10, 0.22), H); var c := _any(["#c7b393", "#e5ded0", "#7d8a86", "#3f4a50", "#b99a77"]); _box(Vector3(x, y, z0 + 0.02), Vector3(x + w, y + hi, z1 - 0.03), c, 0.004); if rng.randf() < 0.5 and hi + 0.08 < H: _box(Vector3(x + 0.01, y + hi, z0 + 0.03), Vector3(x + w - 0.015, y + hi + 0.07, z1 - 0.045), _any(["#c7b393", "#e5ded0", "#93584a"]), 0.004)
						"cloth", "bath":
							if kind != "cloth" and rng.randf() < 0.45:
								var r := rng.randf_range(0.024, 0.034); w = r * 2.0; var hi := minf(rng.randf_range(0.14, 0.23), H); _turned(Vector3(x + r, y, z1 - 0.06), [Vector2(0.0001, 0), Vector2(r, 0.0), Vector2(r, hi * 0.72), Vector2(r * 0.4, hi * 0.8), Vector2(r * 0.4, hi), Vector2(0.0001, hi)], _any(["#f0ede6", "#5f8f97", "#d8b24a", "#7e6a9a", "#cfd8d6"]), 16)
							else:
								w = minf(rng.randf_range(0.24, 0.32), x1 - x - 0.004); var n := mini(rng.randi_range(2, 6), int(H / 0.045)); for q in n: var c := _any(CLOTH) if kind == "cloth" else _any(["#f3f0e8", "#d7dedb", "#c8bfb0"]); _box(Vector3(x + rng.randf() * 0.008, y + q * 0.042, z0 + 0.03), Vector3(x + w - rng.randf() * 0.008, y + q * 0.042 + 0.041, z1 - 0.03 - rng.randf() * 0.012), c, 0.017)
					x += maxf(w, 0.03) + rng.randf_range(0.012, 0.03)
		"clothes":
			var top := y1 - 0.34; _box(Vector3(x0, top, z0), Vector3(x1, top + 0.018, z1 - 0.02), wood); b.lathe(Transform3D(Basis(Vector3.FORWARD, PI / 2), Vector3(x0, top - 0.06, zc)), [Vector2(0.012, 0.0), Vector2(0.012, W)], 12); _c(Color("#8f9091")); var keep := [x0, x1]
			var x := x0 + 0.03; while x < x1 - 0.045: # shirts, coats and dresses on hangers, seen from the side
				var th := rng.randf_range(0.022, 0.045); var long := minf(rng.randf_range(0.66, 1.15), top - y0 - 0.14); var c := _any(CLOTH); var deep := minf(D * 0.9, rng.randf_range(0.40, 0.47)); _box(Vector3(x, top - 0.12 - long, zc - deep * 0.5), Vector3(x + th, top - 0.12, zc + deep * 0.5), c, th * 0.45); _box(Vector3(x + th * 0.4, top - 0.12, zc - 0.004), Vector3(x + th * 0.6, top - 0.045, zc + 0.004), Color("#8f9091")); x += th + rng.randf_range(0.006, 0.02)
			x = keep[0] + 0.02; while x < x1 - 0.2: _box(Vector3(x, top + 0.019, z0 + 0.03), Vector3(x + 0.19, top + 0.13, z1 - 0.05), _any(["#d8cbb4", "#efe9dd", "#6d7a80"]), 0.004); x += 0.215
			x = x0 + 0.03
			while x < x1 - 0.2:
				for s in 2: _box(Vector3(x + s * 0.1, y0, z1 - 0.32), Vector3(x + s * 0.1 + 0.085, y0 + 0.07, z1 - 0.05), _any(["#2c2a29", "#7a5236", "#e9e4d9"]), 0.02)
				x += 0.26
		"drawer": # knives, forks and spoons
			var n := maxi(3, int(W / 0.085)); for k in n: var x := x0 + W * k / n; _box(Vector3(x, y0, z0), Vector3(x + 0.006, y0 + 0.05, z1 - 0.02), Color("#cdbb9b")); for q in 3: _box(Vector3(x + 0.02 + q * 0.016, y0 + 0.004, z1 - 0.24), Vector3(x + 0.031 + q * 0.016, y0 + 0.012 + q * 0.002, z1 - 0.05), Color("#b9bcbf") if k % 3 != 2 else Color("#9a6b43"), 0.003)
		"drawer_cloth":
			var x := x0 + 0.01
			while x < x1 - 0.1:
				var w := minf(0.2, x1 - x - 0.006)
				for q in 2: _box(Vector3(x, y0, z1 - 0.04 - (q + 1) * minf(0.2, D * 0.46)), Vector3(x + w, y0 + (y1 - y0) * 0.6, z1 - 0.045 - q * minf(0.2, D * 0.46)), _any(CLOTH), 0.022)
				x += w + 0.01
		"drawer_pans": _fill_pans(x0, x1, y0, z0, z1)
		"drawer_cold": var x := x0 + 0.02; while x < x1 - 0.16: _box(Vector3(x, y0, z1 - 0.3), Vector3(x + 0.14, y0 + minf(0.12, y1 - y0), z1 - 0.06), _any(["#5f8f4a", "#c9582f", "#e4ddc8", "#4a78a6", "#b3372c"]), 0.012); x += 0.16
		"fridge", "freezer":
			var ys := _boards(x0 + 0.01, x1 - 0.01, y0 + 0.02, y1, z0, z1 - 0.06, 0.27, Color("#c9d6d8")); if kind == "fridge": _box(Vector3(x0 + W * 0.25, y1 - 0.012, zc - 0.03), Vector3(x1 - W * 0.25, y1 - 0.002, zc + 0.03), Color(1, 1, 1))
			for k in ys.size() - 1:
				var x := x0 + 0.03; var y: float = ys[k]; var H: float = ys[k + 1] - y - 0.04
				while x < x1 - 0.09:
					var s := rng.randi() % 5; var w := 0.07; var z := z1 - 0.13
					match s:
						0: _box(Vector3(x, y, z - 0.035), Vector3(x + 0.07, y + minf(0.19, H), z + 0.035), Color("#f4f6f7")); _box(Vector3(x + 0.004, y + 0.05, z + 0.0352), Vector3(x + 0.066, y + 0.11, z + 0.0358), _any(["#2f6fae", "#3f9a5a", "#c24a3a"]))
						1: _turned(Vector3(x + 0.036, y, z), [Vector2(0.0001, 0), Vector2(0.036, 0), Vector2(0.036, minf(0.15, H * 0.7)), Vector2(0.014, minf(0.2, H * 0.86)), Vector2(0.014, minf(0.24, H)), Vector2(0.0001, minf(0.24, H))], _any(["#2f5a3a", "#d98a2e", "#8a2f35", "#e8e2c8"]), 16)
						2: w = 0.2; for q in 5: _turned(Vector3(x + 0.03 + (q % 3) * 0.065, y, z - (q / 3) * 0.075), [Vector2(0.0001, 0), Vector2(0.024, 0.008), Vector2(0.034, 0.034), Vector2(0.026, 0.06), Vector2(0.0001, 0.066)], _any(["#b3372c", "#6f9a3a", "#e0a33a", "#c9582f"]), 14)
						3: w = 0.16; if x + w < x1: _box(Vector3(x, y, z - 0.1), Vector3(x + w, y + minf(0.075, H), z + 0.03), _any(["#e9e4d6", "#c8d4cf", "#d8e0e2"]), 0.008)
						_: w = 0.085; _turned(Vector3(x + 0.042, y, z), [Vector2(0.0001, 0), Vector2(0.042, 0), Vector2(0.042, 0.075), Vector2(0.044, 0.078), Vector2(0.044, 0.09), Vector2(0.0001, 0.09)], _any(["#e7d9b0", "#7e2f3a", "#d8c9a4"]), 18)
					x += w + rng.randf_range(0.01, 0.04)
		"oven":
			for k in 3: var y := y0 + (y1 - y0) * (0.22 + 0.27 * k); for q in 12: _box(Vector3(x0 + 0.01 + (W - 0.026) * q / 11.0, y, z0 + 0.01), Vector3(x0 + 0.016 + (W - 0.026) * q / 11.0, y + 0.005, z1 - 0.02), Color("#b5b8ba"))
			var y := y0 + (y1 - y0) * 0.49; _box(Vector3(x0 + 0.03, y + 0.006, z0 + 0.03), Vector3(x1 - 0.03, y + 0.03, z1 - 0.05), Color("#4a4b4e"), 0.01)
		"dish":
			for y in [y0 + 0.06, y0 + (y1 - y0) * 0.55]:
				for q in 9: _box(Vector3(x0 + 0.02 + (W - 0.044) * q / 8.0, y, z0 + 0.02), Vector3(x0 + 0.024 + (W - 0.044) * q / 8.0, y + 0.004, z1 - 0.01), Color("#dfe3e6"))
				for q in 9: b.lathe(Transform3D(Basis(Vector3.FORWARD, PI / 2 - 0.2), Vector3(x0 + 0.05 + (W - 0.12) * q / 8.0, y + 0.105, zc + (0.08 if q % 2 else -0.02))), [Vector2(0.0001, 0.0), Vector2(0.06, 0.0), Vector2(0.098, 0.012), Vector2(0.097, 0.015), Vector2(0.06, 0.004), Vector2(0.0001, 0.004)], 20); _c(_any(["#f4f1ea", "#e4e7e6", "#9fb0b5"]))
		"drum": for q in 9: _box(Vector3(x0 + W * rng.randf_range(0.05, 0.6), y0 + (y1 - y0) * rng.randf_range(0.02, 0.2), z0 + D * rng.randf_range(0.1, 0.5)), Vector3(x0 + W * rng.randf_range(0.65, 0.95), y0 + (y1 - y0) * rng.randf_range(0.24, 0.4), z0 + D * rng.randf_range(0.55, 0.9)), _any(CLOTH), 0.04)
func _fill_pans(x0: float, x1: float, y: float, z0: float, z1: float) -> void:
	var x := x0 + 0.01; while x < x1 - 0.17: var r := minf(rng.randf_range(0.09, 0.12), (z1 - z0) * 0.45); var hi := rng.randf_range(0.06, 0.1); _turned(Vector3(x + r, y, z1 - 0.03 - r), [Vector2(0.0001, 0.0), Vector2(r * 0.94, 0.0), Vector2(r, 0.012), Vector2(r, hi), Vector2(r * 0.95, hi), Vector2(r * 0.93, 0.012), Vector2(0.0001, 0.012)], _any(["#8d8f92", "#3a3b3d", "#a8452f", "#6b7f86"]), 26); x += r * 2.0 + 0.015
