class_name Shell extends Node3D
## Walls, floors, windows and trims, built from the plan and handed to the light tracer.
var rig: Rig; var world: World; var h: Dictionary; var parts := {}; var ports := PackedFloat32Array(); var glass: Array[MeshInstance3D] = []; var made: Array = []; var outs: Array[MeshInstance3D] = []; var ceils: Array[MeshInstance3D] = []; var walls := {}; var probes: Array[ReflectionProbe] = []; var shape: Array = []; var solid := StaticBody3D.new(); var base := 0.0
const FINE := [0.10, 0.07, 0.055]

func put(b: Buf, fin: Dictionary, key: String, dark := false, colour := Color(-1, 0, 0)) -> MeshInstance3D:
	if b.empty(): return null
	var mi := MeshInstance3D.new(); mi.mesh = b.mesh(); mi.material_override = Cat.surface(fin); add_child(mi); var m := rig.add_mesh(b.surf(Cat.average(fin) if colour.r < 0 else colour)); var i := rig.add(mi, m, Transform3D.IDENTITY); made.append([mi, m, i]); parts[i] = key; mi.set_meta("inst", i); mi.set_meta("key", key); mi.set_meta("avg", Cat.average(fin)); if key.get_slice(":", 0) in ["outside", "deck", "ground", "roof"]: mi.set_instance_shader_parameter("outside", 1.0)
	if dark: mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi
## The part of a saved house that decides the shape of the building
static func plan(house: Dictionary) -> Array:
	var o := [house.exterior]
	for st in house.storeys:
		o.append([st.height, st.corners, st.walls, st.openings])
		for r in st.rooms: o.append([r.id, r.loop, r.finish.skirting, r.finish.cornice, r.finish.trim])
	return o
func wipe() -> void:
	for m in made: rig.remove(m[2]); rig.g.free_mesh(m[1]); m[0].queue_free()
	for g in glass: g.queue_free()
	for p in probes: p.queue_free()
	made.clear(); glass.clear(); parts.clear(); ports.clear(); outs.clear(); ceils.clear(); walls.clear(); probes.clear(); shape.clear()
	for c in solid.get_children(): c.queue_free()

var planned := ""
func build(house: Dictionary) -> void:
	wipe(); h = house; planned = JSON.stringify(plan(house)); if not solid.is_inside_tree(): add_child(solid)
	var y := 0.0
	for s in h.storeys.size():
		var st: Dictionary = h.storeys[s]
		for r in st.rooms: _room(st, r, y)
		_outside(st, y, s == h.storeys.size() - 1); y += float(st.height) + 0.3
	_ground(); rig.g.set_portals(ports)

static func at(p: Vector2, y := 0.0) -> Vector3: return Vector3(p.x, y, p.y)
func _block(c: Vector3, s: Vector3, turn := 0.0) -> void: var k := CollisionShape3D.new(); var b := BoxShape3D.new(); b.size = s; k.shape = b; k.position = c; k.rotation.y = turn; solid.add_child(k)

func _room(st: Dictionary, r: Dictionary, y: float) -> void:
	var o := House.outline(st, r); var H: float = st.height; var poly: PackedVector2Array = o.poly; var f: Dictionary = r.finish; var lo := poly[0]; var hi := poly[0]; var xs := []; var zs := []; var fine: float = FINE[rig.quality]
	for p in poly: lo = lo.min(p); hi = hi.max(p); xs.append(p.x); zs.append(-p.y)
	shape.append({"id": r.id, "poly": poly, "y": y, "h": H, "edges": o.edges, "lo": lo, "hi": hi})
	var inside := func(c: Vector2) -> bool: return Geometry2D.is_point_in_polygon(Vector2(c.x, -c.y), poly)
	var fl := Buf.new(); fl.sheet(Vector3(0, y, 0), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(lo.x, hi.x, xs, minf(fine, 0.05), 0.03), Buf.lines(-hi.y, -lo.y, zs, minf(fine, 0.05), 0.03), [], inside); var mf := put(fl, f.floor, "floor:" + r.id); mf.set_meta("floor", true)
	var ce := Buf.new(); ce.sheet(Vector3(0, y + H, 0), Vector3.RIGHT, Vector3.BACK, Buf.lines(lo.x, hi.x, xs, fine * 1.8, 0.05), Buf.lines(lo.y, hi.y, zs.map(func(a): return -a), fine * 1.8, 0.05), [], func(c: Vector2) -> bool: return Geometry2D.is_point_in_polygon(c, poly)); ceils.append(put(ce, f.ceiling, "ceiling:" + r.id))
	var trim := Buf.new(); var sk: float = f.skirting
	for e in o.edges:
		var a: Vector2 = e.a; var b: Vector2 = e.b; var u2 := (b - a).normalized(); var u := at(u2); var n := Vector3(-u.z, 0, u.x); var w: Dictionary = e.wall; var hx := []; var hy := [sk]; var rects := []
		for q in e.holes: var R: Rect2 = q.rect; hx.append_array([R.position.x, R.end.x]); hy.append_array([R.position.y, R.end.y]); rects.append(R)
		var fin: Dictionary = f.walls.get(w.id, f.walls.all) if w else f.walls.all; var wb := Buf.new(); wb.sheet(at(a, y), u, Vector3.UP, Buf.lines(0, e.len, hx, fine * 1.4, 0.04), Buf.lines(0, H, hy, fine * 1.4, 0.04), rects); var mw := put(wb, fin, "wall:%s:%s" % [r.id, w.id if w else ""]); walls["%s:%s" % [r.id, w.id if w else ""]] = {"node": mw, "a": at(a, y), "u": u, "n": n, "len": e.len, "h": H, "rects": rects}
		var fr := Transform3D(Basis(u, Vector3.UP, n), at(a, y)); var gaps := [] # skirting, broken at doors and tall windows
		for q in e.holes: if q.rect.position.y < sk: var pad := 0.06 if q.o.type == "door" else 0.0; gaps.append([q.rect.position.x - pad, q.rect.end.x + pad])
		gaps.sort_custom(func(p, q): return p[0] < q[0]); var x := 0.0
		for g in gaps + [[e.len, e.len]]: if g[0] - x > 0.02 and sk > 0.01: trim.box(fr, Vector3(x, 0, 0), Vector3(g[0], sk, 0.014), "xXYZ", 0.2); x = maxf(x, g[1])
		if f.cornice > 0.01: trim.box(fr, Vector3(0, H - f.cornice, 0), Vector3(e.len, H, 0.018), "yZ", 0.2); trim.box(fr, Vector3(0, H - 0.02, 0), Vector3(e.len, H, f.cornice), "yZ", 0.2)
		var t: float = w.t if w else 0.1; var solidx := 0.0; var hs := rects.duplicate(); hs.sort_custom(func(p, q): return p.position.x < q.position.x)
		for R: Rect2 in hs + [Rect2(e.len + t, 0, 0, 0)]: var walk: bool = R.position.y < 0.3 and R.size.x > 0; if walk or R.size.x == 0: _block(fr * Vector3((solidx - t + R.position.x) * 0.5 if solidx == 0.0 else (solidx + R.position.x) * 0.5, H * 0.5, -t * 0.5), Vector3(maxf(0.01, R.position.x - solidx + (t if solidx == 0.0 else 0.0)), H, t), -atan2(u.z, u.x)); solidx = maxf(solidx, R.end.x)
		for q in e.holes: _opening(st, r, e, q, fr, t, trim, f)
	put(trim, f.trim, "trim:" + r.id)
	_block(Vector3((lo.x + hi.x) * 0.5, y - 0.1, (lo.y + hi.y) * 0.5), Vector3(hi.x - lo.x + 0.4, 0.2, hi.y - lo.y + 0.4))
	var pr := ReflectionProbe.new(); pr.size = Vector3(hi.x - lo.x + 0.3, H + 0.3, hi.y - lo.y + 0.3); pr.position = Vector3((lo.x + hi.x) * 0.5, y + H * 0.5, (lo.y + hi.y) * 0.5); pr.origin_offset = Vector3(0, -H * 0.5 + 1.35, 0); pr.box_projection = true; pr.interior = true; pr.ambient_mode = ReflectionProbe.AMBIENT_DISABLED; pr.update_mode = ReflectionProbe.UPDATE_ONCE; pr.max_distance = 60000; pr.blend_distance = 0.0; pr.enable_shadows = false; pr.cull_mask = 0b10011; add_child(pr); probes.append(pr)

func _opening(st: Dictionary, r: Dictionary, e: Dictionary, q: Dictionary, fr: Transform3D, t: float, trim: Buf, f: Dictionary) -> void:
	var R: Rect2 = q.rect; var o: Dictionary = q.o; var out := House.outer(st, e.wall); var first := true
	if not out: first = House.outline(st, st.rooms.filter(func(x): return x.id == r.id)[0]).edges.size() > 0 and st.rooms.filter(func(x): return x.loop.any(func(c): return c == e.wall.a) and x.loop.any(func(c): return c == e.wall.b))[0].id == r.id
	var x0 := R.position.x; var x1 := R.end.x; var y0 := R.position.y; var y1 := R.end.y; var full := t
	if first: # lining of the hole
		var c := fr * Transform3D(Basis.IDENTITY, Vector3(0, 0, 0)); trim.sheet(c * Vector3(x0, y0, 0), -c.basis.z, Vector3.UP, Buf.lines(0, full, [], 0.05), Buf.lines(0, y1 - y0, [], 0.12)); trim.sheet(c * Vector3(x1, y0, -full), c.basis.z, Vector3.UP, Buf.lines(0, full, [], 0.05), Buf.lines(0, y1 - y0, [], 0.12))
		trim.sheet(c * Vector3(x0, y1, -full), c.basis.x, c.basis.z, Buf.lines(0, x1 - x0, [], 0.12), Buf.lines(0, full, [], 0.05)); trim.sheet(c * Vector3(x0, y0 + 0.001, 0), c.basis.x, -c.basis.z, Buf.lines(0, x1 - x0, [], 0.12), Buf.lines(0, full, [], 0.05))
	var arch := 0.06 # architrave
	if o.type == "door" and f.get("arch", 1): trim.box(fr, Vector3(x0 - arch, 0, 0), Vector3(x0, y1 + arch, 0.016), "xXYZ", 0.15); trim.box(fr, Vector3(x1, 0, 0), Vector3(x1 + arch, y1 + arch, 0.016), "xXYZ", 0.15); trim.box(fr, Vector3(x0, y1, 0), Vector3(x1, y1 + arch, 0.016), "yYZ", 0.15)
	if not first: return
	if out and o.type != "door": var c := fr * Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, -t * 0.55); var hu := fr.basis.x * (x1 - x0) * 0.5; var hv := Vector3.UP * (y1 - y0) * 0.5; ports.append_array([c.x, c.y, c.z, hu.x, hu.y, hu.z, hv.x, hv.y, hv.z])
	var fb := Buf.new(); var col := {"f": "satin", "c": o.get("frame", "#1f1f1f")}
	if o.type == "door":
		var dz := -0.045; fb.box(fr, Vector3(x0 + 0.004, 0.006, dz - 0.04), Vector3(x1 - 0.004, y1 - 0.004, dz), "xXYzZ", 0.10); put(fb, col, "door:" + o.id); _block(fr * Vector3((x0 + x1) * 0.5, y1 * 0.5, dz), Vector3(x1 - x0, y1, 0.05), -atan2(fr.basis.x.z, fr.basis.x.x))
		var hb := Buf.new(); hb.box(fr, Vector3(x1 - 0.09, 0.98, dz), Vector3(x1 - 0.05, 1.05, dz + 0.012), "xXyYZ", 0.1); hb.box(fr, Vector3(x1 - 0.17, 1.005, dz + 0.035), Vector3(x1 - 0.055, 1.025, dz + 0.052), "xXyYzZ", 0.1); hb.box(fr, Vector3(x1 - 0.08, 1.005, dz + 0.012), Vector3(x1 - 0.06, 1.025, dz + 0.035), "xXyY", 0.1); put(hb, {"f": "satin", "c": "#3a3632"}, "door:" + o.id); return
	var n: int = maxi(1, int(o.get("bars", 1))); var sash: float = 0.05 if o.type == "slider" else 0.045; var z0 := -t * 0.5 - 0.045; var W := x1 - x0
	var bar := func(ax: float, ay: float, bx: float, by: float, za: float, zb: float) -> void: fb.box(fr, Vector3(ax, ay, za), Vector3(bx, by, zb), "xXyYzZ", 0.16)
	bar.call(x0, y0, x0 + 0.035, y1, z0 - 0.02, z0 + 0.11); bar.call(x1 - 0.035, y0, x1, y1, z0 - 0.02, z0 + 0.11); bar.call(x0, y1 - 0.035, x1, y1, z0 - 0.02, z0 + 0.11); bar.call(x0, y0, x1, y0 + 0.025, z0 - 0.02, z0 + 0.11)
	for i in n: # each leaf sits in its own track
		var a := x0 + 0.03 + (W - 0.06) * i / n; var b := x0 + 0.03 + (W - 0.06) * (i + 1) / n; var za := z0 + (0.045 if i % 2 else 0.0); if i > 0: a -= sash * 0.5
		if i < n - 1: b += sash * 0.5
		bar.call(a, y0 + 0.02, a + sash, y1 - 0.03, za, za + 0.04); bar.call(b - sash, y0 + 0.02, b, y1 - 0.03, za, za + 0.04); bar.call(a + sash, y0 + 0.02, b - sash, y0 + 0.02 + sash * 1.3, za, za + 0.04); bar.call(a + sash, y1 - 0.03 - sash, b - sash, y1 - 0.03, za, za + 0.04)
		_pane(fr, a + sash, y0 + 0.02 + sash * 1.3, b - sash, y1 - 0.03 - sash, za + 0.02)
	put(fb, col, "window:" + o.id); if y0 > 0.3: pass
	else: _block(fr * Vector3((x0 + x1) * 0.5, y1 * 0.5, -t * 0.5), Vector3(W, y1, 0.08), -atan2(fr.basis.x.z, fr.basis.x.x))

func _pane(fr: Transform3D, x0: float, y0: float, x1: float, y1: float, z: float) -> void:
	var mi := MeshInstance3D.new(); var q := QuadMesh.new(); q.size = Vector2(x1 - x0, y1 - y0); mi.mesh = q; mi.transform = fr * Transform3D(Basis.IDENTITY, Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, z)); mi.material_override = glass_mat(); mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.layers = 4; add_child(mi); glass.append(mi)
static var _glass: ShaderMaterial
static func glass_mat() -> ShaderMaterial:
	if not _glass: _glass = ShaderMaterial.new(); _glass.shader = load("res://src/fx/glass.gdshader")
	return _glass

func _outside(st: Dictionary, y: float, top: bool) -> void:
	var H: float = st.height; var x: Dictionary = h.exterior; var lo := Vector2(1e9, 1e9); var hi := -lo; var roof := 0.34 if top else 0.25
	for w in st.walls:
		if not House.outer(st, w): continue
		var a := House.corner(st, w.a); var b := House.corner(st, w.b); lo = lo.min(a).min(b); hi = hi.max(a).max(b); var flip := true # find the way out
		for r in st.rooms: for i in r.loop.size(): if r.loop[i] == w.a and r.loop[(i + 1) % r.loop.size()] == w.b: flip = false
		var p := b if not flip else a; var q := a if not flip else b; var u2 := (q - p).normalized(); p -= u2 * w.t * 0.5; q += u2 * w.t * 0.5; var u := at(u2); var n := Vector3(-u.z, 0, u.x); var L := p.distance_to(q); var hx := []; var hy := []; var rects := []
		for o in st.openings: if o.wall == w.id: var c: Vector2 = a + (b - a).normalized() * float(o.at); var X := (c - p).dot(u2); rects.append(Rect2(X - o.w * 0.5, o.sill, o.w, o.h)); hx.append_array([X - o.w * 0.5, X + o.w * 0.5]); hy.append_array([o.sill, o.sill + o.h])
		var bf := Buf.new(); bf.sheet(at(p, y) + n * w.t * 0.5, u, Vector3.UP, Buf.lines(0, L, hx, 0.3, 0.06), Buf.lines(-0.3 if y == 0 else -0.25, H + 0.05, hy + [0.0], 0.3, 0.06), rects); var mi := put(bf, x.wall, "outside:" + w.id); mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED; outs.append(mi)
	if top:
		var e: float = x.get("eave", 0.9); var bf := Buf.new(); bf.box(Transform3D.IDENTITY, Vector3(lo.x - 0.1 - e, y + H + 0.03, lo.y - 0.1 - e), Vector3(hi.x + 0.1 + e, y + H + roof, hi.y + 0.1 + e), "xXyYzZ", 0.3); var mi := put(bf, {"f": "render", "c": "#2b2b2c"} if not x.has("roofc") else x.roofc, "roof"); outs.append(mi)

func _ground() -> void:
	var lo := Vector2(1e9, 1e9); var hi := -lo
	for s in shape: lo = lo.min(s.lo); hi = hi.max(s.hi)
	var d := Buf.new(); var dk: float = h.exterior.get("deckw", 3.0); d.box(Transform3D.IDENTITY, Vector3(lo.x - dk, -0.32, lo.y - dk - 0.2), Vector3(hi.x + 0.3, -0.02, lo.y - 0.12), "xXYzZ", 0.22); d.box(Transform3D.IDENTITY, Vector3(lo.x - dk, -0.32, lo.y - 0.12), Vector3(lo.x - 0.12, -0.02, hi.y + 0.2), "xYZ", 0.22); var m := put(d, h.exterior.deck, "deck"); m.set_meta("floor", true)
	_block(Vector3((lo.x + hi.x) * 0.5, -0.12, (lo.y + hi.y) * 0.5), Vector3(hi.x - lo.x + 14, 0.2, hi.y - lo.y + 14))
	var g := Buf.new(); g.sheet(Vector3(0, -0.3, 0), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(-15, 15, [lo.x - dk, hi.x + 0.3], 0.8, 0.1), Buf.lines(-12, 12, [-lo.y + dk, -hi.y], 0.8, 0.1)); var mg := put(g, {"f": "grass"}, "ground", true); mg.layers = 1; world.plant(lo, hi, dk)

## Hide what stands between an outside camera and the room
## Give a wall, floor or ceiling another finish, without building anything again. key: "wall:room:wall", "floor:room", "ceiling:room"
func refinish(key: String, fin: Dictionary) -> void:
	for m in made:
		if m[0].get_meta("key") != key: continue
		if not m[0].has_meta("avg0"): m[0].set_meta("avg0", m[0].get_meta("avg"))
		var a: Color = m[0].get_meta("avg0"); var b := Cat.average(fin); m[0].material_override = Cat.surface(fin); m[0].set_meta("avg", b); rig.g.look_inst(m[2], Color(b.r / maxf(a.r, 0.01), b.g / maxf(a.g, 0.01), b.b / maxf(a.b, 0.01)), 0.0, true, -1)
func mark(key: String) -> void: # a light touch of colour on the chosen surface
	for m in made: m[0].set_instance_shader_parameter("picked", 1.0 if m[0].get_meta("key") == key else 0.0)
func peek(on: bool) -> void:
	for m in outs + ceils: m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY if on else GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
