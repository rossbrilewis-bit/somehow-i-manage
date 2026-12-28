class_name Shell extends Node3D
## Walls, floors, windows and trims, built from the plan and handed to the light tracer.
var rig: Rig; var world: World; var h: Dictionary; var parts := {}; var ports := PackedFloat32Array(); var glass: Array[MeshInstance3D] = []; var made: Array = []; var outs: Array[MeshInstance3D] = []; var ceils: Array[MeshInstance3D] = []; var walls := {}; var probes: Array = []; var shape: Array = []; var solid := StaticBody3D.new(); var base := 0.0
## Floors only stop the camera. How high the feet stand comes from Stage.floor_at; as walls to the body, the edge of a floor kept people out of the garage
var slabs := StaticBody3D.new()
var rooms: Array = [] # whose part the next pieces are; "" is the outside
var way := ""; var links := []; var doors := {} # the ways from room to room and outdoors, and the doors in them
const FINE := [0.10, 0.07, 0.055]

func put(b: Buf, fin: Dictionary, key: String, dark := false, colour := Color(-1, 0, 0)) -> MeshInstance3D:
	if b.empty(): return null
	var mi := MeshInstance3D.new(); mi.mesh = b.mesh(); mi.material_override = Cat.surface(fin); add_child(mi); var m := rig.add_mesh(b.surf(Cat.average(fin) if colour.r < 0 else colour)); var i := rig.add(mi, m, Transform3D.IDENTITY); made.append([mi, m, i]); parts[i] = key; mi.set_meta("inst", i); mi.set_meta("key", key); mi.set_meta("rooms", rooms); mi.set_meta("way", way); mi.set_meta("avg", Cat.average(fin)); if key.get_slice(":", 0) in ["outside", "deck", "ground", "roof", "fascia", "soffit"]: mi.set_instance_shader_parameter("outside", 1.0); rig.g.set_open(i)
	if dark: mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	return mi
## The part of a saved house that decides the shape of the building
static func plan(house: Dictionary) -> Array:
	var o := [house.exterior, house.get("site", {}), planted(house)]
	for st in house.storeys:
		o.append([st.height, st.corners, st.walls, st.openings, st.get("stairs", []), st.get("sky", [])])
		for r in st.rooms: o.append([r.id, r.loop, r.get("slope", 0), r.finish.skirting, r.finish.cornice, r.finish.trim, cut(r.finish.walls.all), r.finish.walls.keys().filter(func(k): return cut(r.finish.walls[k]) != cut(r.finish.walls.all)).map(func(k): return [k, cut(r.finish.walls[k])])]) # a colour of its own is no reason to build the house again
	return o
static func cut(w: Dictionary) -> Array: # the part of a wall's finish that needs building again when it changes
	return [w.get("m", ""), w.low.get("m", "") if w.has("low") else null, w.get("at", 1.0) if w.has("low") else 0, w.get("rail", "flat") if w.has("low") else ""]
## Panelling takes the paint of its wall, or the colour of the trim where the wall is papered or tiled
static func wood(fin: Dictionary, trim: Dictionary) -> Dictionary: return {"f": "satin", "c": fin.get("c", "#ece5d8")} if fin.f in ["paint", "satin", "lime"] else trim
func wipe() -> void:
	for m in made: rig.remove(m[2]); rig.g.free_mesh(m[1]); if m[0]: m[0].queue_free()
	shown = ""
	for g in glass: g.queue_free()
	for p in probes: p.room = ""; p.at.visible = false
	made.clear(); worn.clear(); glass.clear(); parts.clear(); ports.clear(); outs.clear(); ceils.clear(); walls.clear(); shape.clear(); links.clear(); doors.clear(); steps.clear()
	for c in solid.get_children() + slabs.get_children(): c.queue_free()

var moved := false; var planned := ""; var steps := [] # the stairs, for the feet
## The part of a storey that nothing stands on: it needs a roof of its own
static func bare(low: Dictionary, high: Dictionary) -> Array:
	var l := []; for r in House.rings(low): l.append(House.outline(low, r, -1.0).poly)
	for r in House.rings(high):
		var o := []; var p: PackedVector2Array = House.outline(high, r, -1.0).poly
		for q in l: for z in Geometry2D.clip_polygons(q, p): if House.area(z) > 1.0 and not Geometry2D.is_polygon_clockwise(z): o.append(z)
		l = o
	return l
static func holes_in(house: Dictionary, s: int) -> Array: # the holes that stairs from below make in the floor of a storey
	if s <= 0 or s > house.storeys.size(): return []
	var st: Dictionary = house.storeys[s - 1]; return st.get("stairs", []).map(func(a): return Stairs.hole(a, st.height))
func build(house: Dictionary) -> void:
	rig.g.stash(); wipe(); h = house; moved = world.settle(h.get("site", {})) or moved; planned = House.words(plan(house)); if not solid.is_inside_tree(): add_child(solid); slabs.collision_layer = 2; add_child(slabs)
	var y := 0.0
	for s in h.storeys.size():
		var st: Dictionary = h.storeys[s]
		for r in st.rooms: _room(st, r, y, holes_in(h, s), holes_in(h, s + 1) if s < h.storeys.size() - 1 else [], s)
		rooms = [""]; _outside(st, y, s == h.storeys.size() - 1, h.storeys[s + 1] if s < h.storeys.size() - 1 else {}); y += float(st.height) + House.SLAB
	for s in h.storeys.size() - 1: for a in h.storeys[s].get("stairs", []): _stair(a, h.storeys[s], h.storeys[s + 1])
	rooms = [""]; way = ""; _ground(); rig.g.set_portals(ports); lift(h) # the deck and the lawn belong to no room: with the stairs' rooms they went whenever the stairwell was out of sight
	if not rig.first: # what is still the same keeps its light; only the rest is worked out
		rig.g.unstash(true); var left := {}; for i in rig.g.unlit(): left[i] = true
		rig.show(left)
## Lamps go up and down with their ceiling
func lift(house: Dictionary) -> void:
	for i in house.items:
		if Cat.items.get(i.key, Craft.INFO.get(i.key, {})).get("place", "") != "ceil": continue
		var q := Vector2(i.pos[0], i.pos[2]); for s in shape: if s.id == i.get("room", "") or i.get("room", "") == "" and absf(float(i.pos[1]) - s.y - s.h) < 0.4 and Geometry2D.is_point_in_polygon(q, s.poly): var y := snappedf(over(s, q), 0.001); if absf(float(i.pos[1]) - y) > 0.002: i.pos[1] = y
func over(s: Dictionary, q: Vector2) -> float: return Vault.high(s.roof, q) if s.roof else s.y + s.h ## how high the ceiling is there
func lean(q: Vector3) -> Vector3: ## which way a ceiling faces up
	for s in shape: if s.roof and q.y > s.y + 1.0 and q.y < s.top + 0.3 and Geometry2D.is_point_in_polygon(Vector2(q.x, q.z), s.poly): return Vault.plane(s.roof, Vector2(q.x, q.z))[0].normal
	return Vector3.UP

static func at(p: Vector2, y := 0.0) -> Vector3: return Vector3(p.x, y, p.y)
func _block(c: Vector3, s: Vector3, turn := 0.0, on: StaticBody3D = solid) -> CollisionShape3D: var k := CollisionShape3D.new(); var b := BoxShape3D.new(); b.size = s; k.shape = b; k.position = c; k.rotation.y = turn; on.add_child(k); return k

func _stair(a: Dictionary, st: Dictionary, over: Dictionary) -> void:
	var q := Vector2(a.x, a.z); var low := ""; var up := ""; var lines := []; var y := 0.0; var m := Stairs.hole(a, st.height).get_center()
	for s in shape: if Geometry2D.is_point_in_polygon(q, s.poly) and st.rooms.any(func(r): return r.id == s.id): low = s.id; y = s.y; lines.append(s.poly)
	for s in shape: if Geometry2D.is_point_in_polygon(m, s.poly) and over.rooms.any(func(r): return r.id == s.id): up = s.id; lines.append(s.poly)
	if low != "" and up != "": steps.append(Stairs.build(self, a, st, y, low, up, lines))
func _room(st: Dictionary, r: Dictionary, y: float, gone := [], above := [], n_ := 0) -> void:
	rooms = [r.id]; var o := House.outline(st, r); var H: float = st.height; var poly: PackedVector2Array = o.poly; var f: Dictionary = r.finish; var lo := poly[0]; var hi := poly[0]; var xs := []; var zs := []; var fine: float = FINE[rig.quality]
	for p in poly: lo = lo.min(p); hi = hi.max(p); xs.append(p.x); zs.append(-p.y)
	var sky: Array = st.get("sky", []).filter(func(k): return k.room == r.id); var rf: Dictionary = Vault.sloped(h, n_, r); above = above + sky.map(Vault.hole)
	shape.append({"id": r.id, "poly": poly, "y": y, "h": H, "roof": rf, "top": Vault.peak(rf, poly) if rf else y + H, "edges": o.edges, "lo": lo, "hi": hi})
	var inside := func(c: Vector2) -> bool: return Geometry2D.is_point_in_polygon(Vector2(c.x, -c.y), poly) and not gone.any(func(q): return q.has_point(Vector2(c.x, -c.y)))
	var cx := xs.duplicate(); var cz := zs.duplicate()
	for q in gone: xs.append_array([q.position.x, q.end.x]); zs.append_array([-q.position.y, -q.end.y])
	for q in above: cx.append_array([q.position.x, q.end.x]); cz.append_array([-q.position.y, -q.end.y])
	var fl := Buf.new(); fl.sheet(Vector3(0, y, 0), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(lo.x, hi.x, xs, minf(fine, 0.05), 0.03), Buf.lines(-hi.y, -lo.y, zs, minf(fine, 0.05), 0.03), [], inside); var mf := put(fl, f.floor, "floor:" + r.id); mf.set_meta("floor", true)
	var ce := Buf.new()
	if rf: Vault.ceiling(ce, rf, poly, above, fine * 1.8)
	else: ce.sheet(Vector3(0, y + H, 0), Vector3.RIGHT, Vector3.BACK, Buf.lines(lo.x, hi.x, cx, fine * 1.8, 0.05), Buf.lines(lo.y, hi.y, cz.map(func(a): return -a), fine * 1.8, 0.05), [], func(c: Vector2) -> bool: return Geometry2D.is_point_in_polygon(c, poly) and not above.any(func(q): return q.has_point(c)));
	ceils.append(put(ce, f.ceiling, "ceiling:" + r.id))
	for k in sky: Vault.skylight(self, Vault.roof(h, n_, r), k, r, rf)
	var trim := Buf.new(); var sk: float = f.skirting
	for e in o.edges:
		var a: Vector2 = e.a; var b: Vector2 = e.b; var u2 := (b - a).normalized(); var u := at(u2); var n := Vector3(-u.z, 0, u.x); var w: Dictionary = e.wall; var hx := []; var hy := [sk]; var rects := []
		for q in e.holes: var R: Rect2 = q.rect; hx.append_array([R.position.x, R.end.x]); hy.append_array([R.position.y, R.end.y]); rects.append(R)
		var fin: Dictionary = f.walls.get(w.id, f.walls.all) if w else f.walls.all; var key := "wall:%s:%s" % [r.id, w.id if w else ""]; var cutat: float = clampf(float(fin.get("at", 1.0)), 0.3, H - 0.3) if fin.has("low") else 0.0; var wb := Buf.new(); wb.sheet(at(a, y), u, Vector3.UP, Buf.lines(0, e.len, hx, fine * 1.4, 0.04), Buf.lines(cutat, H, hy, fine * 1.4, 0.04), rects); var mw := put(wb, fin, key); walls[key] = {"key": key, "node": mw, "a": at(a, y), "u": u, "n": n, "len": e.len, "h": H, "rects": rects, "wall": w.id if w else "", "holes": e.holes, "outer": House.outer(st, w)}
		if rf: var gb := Buf.new(); if Vault.gable(gb, rf, a, u2, e.len, y, H, Buf.lines(0, e.len, hx, fine * 1.4, 0.04), fine * 1.8): put(gb, fin, key)
		if cutat > 0: var lb := Buf.new(); lb.sheet(at(a, y), u, Vector3.UP, Buf.lines(0, e.len, hx, fine * 1.4, 0.04), Buf.lines(0, cutat, hy, fine * 1.4, 0.04), rects); put(lb, fin.low, key + ":low"); walls[key + ":low"] = walls[key]
		var fr := Transform3D(Basis(u, Vector3.UP, n), at(a, y)); var gaps := []; _panelling(fin, cutat, fr, e, H, sk, f, key) # skirting, broken at doors and tall windows
		for q in e.holes: if q.rect.position.y < sk: var pad := 0.06 if q.o.type == "door" else 0.0; gaps.append([q.rect.position.x - pad, q.rect.end.x + pad])
		gaps.sort_custom(func(p, q): return p[0] < q[0]); var x := 0.0
		for g in gaps + [[e.len, e.len]]:
			if g[0] - x > 0.02 and sk > 0.01: trim.box(fr, Vector3(x, 0, 0), Vector3(g[0], sk, 0.014), "xXYZ", 0.2)
			x = maxf(x, g[1])
		if f.cornice > 0.01 and not rf: trim.box(fr, Vector3(0, H - f.cornice, 0), Vector3(e.len, H, 0.018), "yZ", 0.2); trim.box(fr, Vector3(0, H - 0.02, 0), Vector3(e.len, H, f.cornice), "yZ", 0.2)
		var t: float = e.d * 2.0 if w else 0.1; var solidx := 0.0; var hs := rects.duplicate(); hs.sort_custom(func(p, q): return p.position.x < q.position.x)
		for R: Rect2 in hs + [Rect2(e.len + t, 0, 0, 0)]: var walk: bool = R.position.y < 0.3 and R.size.x > 0; if walk or R.size.x == 0: _block(fr * Vector3((solidx - t + R.position.x) * 0.5 if solidx == 0.0 else (solidx + R.position.x) * 0.5, H * 0.5, -t * 0.5), Vector3(maxf(0.01, R.position.x - solidx + (t if solidx == 0.0 else 0.0)), H, t), -atan2(u.z, u.x)); solidx = maxf(solidx, R.end.x)
		for q in e.holes: _opening(st, r, q, fr, e.d + float(q.wall.t) * 0.5, trim, f)
	put(trim, f.trim, "trim:" + r.id); var big := Rect2()
	var flats := [Rect2(lo - Vector2(0.2, 0.2), hi - lo + Vector2(0.4, 0.4))] if y < 0.1 else Roof.rects(poly).map(func(q): return q.grow(0.05))
	for g: Rect2 in gone:
		var rest := []
		for q: Rect2 in flats:
			if not q.intersects(g): rest.append(q); continue
			for z in [Rect2(q.position, Vector2(g.position.x - q.position.x, q.size.y)), Rect2(Vector2(g.end.x, q.position.y), Vector2(q.end.x - g.end.x, q.size.y)), Rect2(q.position, Vector2(q.size.x, g.position.y - q.position.y)), Rect2(Vector2(q.position.x, g.end.y), Vector2(q.size.x, q.end.y - g.end.y))]: if z.size.x > 0.02 and z.size.y > 0.02: rest.append(z)
		flats = rest
	var thick := 0.2 if y < 0.1 else House.SLAB
	for q: Rect2 in flats: _block(Vector3(q.get_center().x, y - thick * 0.5, q.get_center().y), Vector3(q.size.x, thick, q.size.y), 0.0, slabs)
	for q: Rect2 in Roof.rects(poly): if q.get_area() > big.get_area(): big = q
	lo = big.position; hi = big.end
	shape[-1]["mirror"] = [Vector3((lo.x + hi.x) * 0.5, (y + shape[-1].top) * 0.5, (lo.y + hi.y) * 0.5), Vector3(hi.x - lo.x + 0.3, shape[-1].top - y + 0.3, hi.y - lo.y + 0.3), Vector3(0, y - (y + shape[-1].top) * 0.5 + 1.35, 0)]

## Panelling, and the rail between two finishes
func _panelling(fin: Dictionary, cutat: float, fr: Transform3D, e: Dictionary, H: float, sk: float, f: Dictionary, key: String) -> void:
	var holes := []
	for q in e.holes: holes.append(q.rect.grow_individual(0.065, 0.0, 0.065, 0.065) if q.o.type == "door" else q.rect.grow_individual(0.0, 0.03 if q.rect.position.y > 0.3 else 0.0, 0.0, 0.0))
	for part in [[fin, cutat, H, key.replace("wall:", "mould:")]] + ([[fin.low, 0.0, cutat, key.replace("wall:", "mould:") + ":low"]] if cutat > 0 else []):
		if part[0].get("m", "") == "": continue
		var b := Buf.new()
		for r: Rect2 in Joinery.spare(holes, 0.0, e.len, maxf(part[1], sk), part[2] - (float(f.cornice) if part[2] == H else 0.0)): if r.size.x > 0.10 and r.size.y > 0.10: Joinery.mould(b, fr, part[0].m, r)
		put(b, wood(part[0], f.trim), part[3])
	if cutat > 0 and fin.get("rail", "flat") != "none":
		var b := Buf.new()
		for r: Rect2 in Joinery.spare(holes, 0.0, e.len, cutat - 0.045, cutat + 0.03):
			if fin.get("rail", "flat") == "flat": Joinery.strip(b, fr, r.position.x, cutat - 0.045, r.end.x, cutat + 0.012, 0.018); Joinery.strip(b, fr, r.position.x, cutat + 0.012, r.end.x, cutat + 0.030, 0.034)
			else: Joinery.strip(b, fr, r.position.x, cutat - 0.045, r.end.x, cutat - 0.022, 0.012); Joinery.strip(b, fr, r.position.x, cutat - 0.022, r.end.x, cutat + 0.012, 0.026); Joinery.strip(b, fr, r.position.x, cutat + 0.012, r.end.x, cutat + 0.030, 0.040)
		var lw: Dictionary = fin.low; put(b, wood(lw, f.trim), key.replace("wall:", "dado:"))

func _opening(st: Dictionary, r: Dictionary, q: Dictionary, fr: Transform3D, t: float, trim: Buf, f: Dictionary) -> void:
	var R: Rect2 = q.rect; var o: Dictionary = q.o; var by: Array = House.sides(st, q.wall); var out := by.size() < 2; var first: bool = out or by[0] == r.id; var gap: bool = o.get("model", "") == "gap" and o.type == "door"
	var x0 := R.position.x; var x1 := R.end.x; var y0 := R.position.y; var y1 := R.end.y; var W := x1 - x0; var arch := 0.06 # architrave
	if o.type == "door" and f.get("arch", 1) and not o.get("full", 0) and o.get("fill", "") != "arch":
		var ab := Buf.new(); way = o.id; ab.box(fr, Vector3(x0 - arch, 0, 0), Vector3(x0, y1 + arch, 0.016), "xXYZ", 0.15); ab.box(fr, Vector3(x1, 0, 0), Vector3(x1 + arch, y1 + arch, 0.016), "xXYZ", 0.15); ab.box(fr, Vector3(x0, y1, 0), Vector3(x1, y1 + arch, 0.016), "yYZ", 0.15); put(ab, f.trim, "trim:" + r.id); way = ""
	if not first: return
	rooms = by if not out else [r.id, ""]; way = o.id # both sides see it
	var shuts: bool = o.type == "door" and o.get("model", "") not in ["gap", "barn"]; var lb := Buf.new(); var tb_ := Buf.new() if y1 > st.height - 0.01 else lb; var sb := Buf.new(); var xb := Buf.new() # lining of the hole
	var parts_ := [[0.0, t, lb, tb_, sb]]; if out and not gap: var m := 0.0865 if shuts else t * 0.5; parts_ = [[0.0, m, lb, tb_, sb], [m, t, xb, xb, xb]] # outside the frame it has the colour of the frame, not the white of the room
	for q_ in parts_:
		var a: float = q_[0]; var d: float = q_[1] - a; var by_leaf := [0.0855, 0.0875].filter(func(v): return shuts and a == 0.0 and v < d); var deep := Buf.lines(0, d, by_leaf, 0.05); var high := Buf.lines(0, y1 - y0, [], 0.12); var wide := Buf.lines(0, W, [], 0.12)
		q_[2].sheet(fr * Vector3(x0, y0, -a), -fr.basis.z, Vector3.UP, deep, high); q_[2].sheet(fr * Vector3(x1, y0, -a - d), fr.basis.z, Vector3.UP, Buf.lines(0, d, by_leaf.map(func(v): return d - v), 0.05), high); q_[3].sheet(fr * Vector3(x0, y1, -a - d), fr.basis.x, fr.basis.z, wide, Buf.lines(0, d, [], 0.05)); q_[4].sheet(fr * Vector3(x0, y0 + 0.001, -a), fr.basis.x, -fr.basis.z, wide, deep)
	if tb_ != lb: put(tb_, f.ceiling, "ceiling:" + r.id) # a wall that is quite gone: the ceiling runs on
	put(lb, f.trim if not o.get("full", 0) else f.walls.all, "trim:" + r.id); put(sb, f.floor if y0 < 0.05 and not out else f.trim, ("sill:" if y0 < 0.05 and not out else "trim:") + r.id)
	if not xb.empty(): put(xb, {"f": "satin", "c": o.get("frame", "#1f1f1f")}, ("door:" if o.type == "door" else "window:") + str(o.id))
	if shuts and t > 0.1: # the rebate a door closes against, and the seal under it: no daylight round the edges
		var rb := Buf.new(); rb.box(fr, Vector3(x0, y0, -0.099), Vector3(x0 + 0.016, y1, -0.0865), "XZz", 0.2); rb.box(fr, Vector3(x1 - 0.016, y0, -0.099), Vector3(x1, y1, -0.0865), "xZz", 0.2); rb.box(fr, Vector3(x0 + 0.016, y1 - 0.016, -0.099), Vector3(x1 - 0.016, y1, -0.0865), "yZz", 0.2); put(rb, f.trim, "trim:" + r.id)
		if out: var tb := Buf.new(); tb.box(fr, Vector3(x0 + 0.016, y0, -0.099), Vector3(x1 - 0.016, y0 + 0.016, -0.0865), "YZz", 0.2); put(tb, {"f": "satin", "c": "#3a3836"}, "trim:" + r.id)
	var corner := func(x: float, y: float) -> Vector3: return fr * Vector3(x, y, -t * 0.5)
	links.append({"id": o.id, "a": r.id, "b": "" if out else (by[1] if by[0] == r.id else by[0]), "c": [corner.call(x0, y0), corner.call(x1, y0), corner.call(x1, y1), corner.call(x0, y1)], "n": fr.basis.z, "solid": false})
	var light := func(ax: float, ay: float, bx: float, by_: float, z: float) -> void: var c := fr * Vector3((ax + bx) * 0.5, (ay + by_) * 0.5, z); var hu: Vector3 = fr.basis.x * (bx - ax) * 0.5; var hv: Vector3 = Vector3.UP * (by_ - ay) * 0.5; ports.append_array([c.x, c.y, c.z, hu.x, hu.y, hu.z, hv.x, hv.y, hv.z])
	if gap: light.call(x0, y0, x1, y1, -t * 0.5); Gap.build(self, o, fr, R, t, r); rooms = [r.id]; way = ""; return # an open way through: light finds its way from room to room there
	var col := {"f": "satin", "c": o.get("frame", "#1f1f1f")}; var turn := -atan2(fr.basis.x.z, fr.basis.x.x); var panes := []; var door: bool = o.type == "door"; var goes: bool = door or y0 <= 0.05 and o.type in ["slider", "french", "bifold"]; var leaves := []; var fb := Buf.new(); var hb := Buf.new()
	if goes: for i in (2 if o.get("model", "") == "pair" else 1) if door else int(o.bars): leaves.append({"b": Buf.new(), "h": Buf.new()})
	if door:
		if o.get("model", "") == "barn": leaves[0].merge({"x0": x0, "x1": x1, "z": 0.05, "panes": []})
		panes = Joinery.door(leaves[0].b, leaves[0].h, fr, R, o, leaves)
		if not panes: links[-1].solid = true; var bb := Buf.new(); bb.box(fr, Vector3(x0 - 0.02, y0 - 0.02, -0.083), Vector3(x1 + 0.02, y1 + 0.02, -0.066), "xXyYzZ", 0.5); var sm := rig.add_mesh(bb.surf(Color(0.5, 0.5, 0.5))); made.append([null, sm, rig.add(null, sm, Transform3D.IDENTITY)]) # not drawn: it keeps daylight from creeping round the edges
		else: light.call(panes[0][0], panes[0][1], panes[-1][2], panes[-1][3], -t * 0.55)
	else:
		if out: light.call(x0, y0, x1, y1, -t * 0.55)
		panes = Joinery.window(fb, hb, fr, R, o, t, leaves)
		if y0 <= 0.3 and not goes: _block(fr * Vector3((x0 + x1) * 0.5, y1 * 0.5, -t * 0.5), Vector3(W, y1, 0.08), turn)
	var name := ("door:" if door else "window:") + str(o.id); var metal := {"f": "satin", "c": o.get("metal", "#2a2826")}; put(fb, col, name); put(hb, metal, "handle:" + o.id); var gl := []
	for p in panes: gl.append(_pane(fr, p[0], p[1], p[2], p[3], p[4]))
	if goes:
		var d := {"id": o.id, "o": o, "fr": fr, "R": R, "leaves": leaves, "k": 0.0, "want": 0.0, "link": links[-1], "at": fr * Vector3((x0 + x1) * 0.5, 0, -t * 0.5), "n": fr.basis.z, "w": W, "out": out}; doors[o.id] = d
		for l in leaves: l.nodes = [put(l.b, col, name), put(l.h, metal, "handle:" + o.id)].filter(func(m): return m != null) + l.panes.map(func(i): return gl[i]); l.rest = l.nodes.map(func(m): return m.transform); l.block = _block(fr * Vector3((l.x0 + l.x1) * 0.5, y1 * 0.5, -0.045 if door else -t * 0.5), Vector3(l.x1 - l.x0, y1, 0.06), turn)
	rooms = [r.id]; way = ""
## Moves the leaves of a door to where they are when it is this far open
func ajar(d: Dictionary, k: float) -> void:
	d.k = k; var e := smoothstep(0.0, 1.0, k); var fr: Transform3D = d.fr
	for i in d.leaves.size():
		var l: Dictionary = d.leaves[i]; var m := Joinery.moved(d.o, d.leaves.size(), i, l.x0, l.x1, l.z, e, d.R); var t := fr * m * fr.affine_inverse(); (l.block as CollisionShape3D).disabled = not m.is_equal_approx(Transform3D.IDENTITY)
		for n in l.nodes.size(): l.nodes[n].transform = t * (l.rest[n] as Transform3D)

## Which rooms can be seen from here: through open doorways, glass and open doors, each narrowing the view as a keyhole does
func seen(cam: Camera3D, from: String) -> Dictionary:
	var o := {from: true}; _look(cam, from, Rect2(-1, -1, 2, 2), o, [from], 0); return o
func _look(cam: Camera3D, at_: String, view: Rect2, o: Dictionary, path: Array, deep: int) -> void:
	if deep > 5: return
	for l in links:
		if l.a != at_ and l.b != at_ or l.solid and not (doors.has(l.id) and doors[l.id].k > 0.01): continue
		var to: String = l.b if l.a == at_ else l.a
		if to in path: continue
		if deep == 0 and ((l.c[0] as Vector3) + l.c[2]).distance_to(cam.global_position * 2.0) < (l.c[0] as Vector3).distance_to(l.c[2]) + 1.2: o[to] = true; _look(cam, to, view, o, path + [to], deep + 1); continue # standing in the doorway
		var r := _on_glass(cam, l.c); r = r.intersection(view); if r.size.x <= 0.0 or r.size.y <= 0.0: continue
		o[to] = true; _look(cam, to, r, o, path + [to], deep + 1)
static func _on_glass(cam: Camera3D, c: Array) -> Rect2: # where four corners come on the picture, from -1 to 1
	var inv := cam.global_transform.affine_inverse(); var t := tan(deg_to_rad(cam.fov) * 0.5); var v := cam.get_viewport().get_visible_rect().size; var ar := v.x / v.y; var r := Rect2(); var n := 0; var behind := 0; var pts := []
	for p in c: pts.append(inv * (p as Vector3))
	for i in 4: # cut off what is behind the camera
		var a: Vector3 = pts[i]; var b: Vector3 = pts[(i + 1) % 4]; var q := []
		if a.z < -0.05: q.append(a)
		else: behind += 1
		if (a.z < -0.05) != (b.z < -0.05): q.append(a.lerp(b, (-0.05 - a.z) / (b.z - a.z)))
		for e: Vector3 in q: var s := Vector2(e.x / -e.z / t / ar, e.y / -e.z / t); r = r.expand(s) if n else Rect2(s, Vector2.ZERO); n += 1
	return r if behind < 4 else Rect2()
## What is drawn. cut: looking into room `cur` from outside it, as into a doll's house; else only what can be seen from inside.
var shown := ""
func show_rooms(cut: bool, cur: String, see: Dictionary, near := {}) -> void: # near: windows and doors that stand between the camera and the room
	var k := "%s %s %s %s" % [cut, cur, see.keys(), near.keys()]; if k == shown: return
	shown = k
	for m in made: if m[0]: _show(m[0], cut, see, near)
	for g in glass: _show(g, cut, see, near)
	_mirrors(cur, see)
## What shiny things reflect: a picture taken from the middle of the room. The engine has places for 16 of them (reflection_count), never gives one back,
## and closes the game when a 17th is wanted. So there is a fixed set, made once and handed on: the rooms nearest to here have one, however many rooms there are.
const MIRRORS := 12
var turn_ := 0; var lens_now := func() -> float: return 1.0
func _mirrors(cur: String, see: Dictionary) -> void:
	var c := Vector3.ZERO; var want := []; turn_ += 1
	for s in shape: if s.id == cur: c = s.mirror[0]
	for s in shape: if see.has(s.id): want.append([c.distance_squared_to(s.mirror[0]), s])
	want.sort_custom(func(a, b): return a[0] < b[0]); want.resize(mini(want.size(), MIRRORS)); var ids := want.map(func(w): return w[1].id)
	for p in probes:
		if p.room in ids: p.last = turn_
		elif p.at.visible: p.at.visible = false
	for w in want:
		var s: Dictionary = w[1]; var one := {}
		for p in probes: if p.room == s.id: one = p
		if one.is_empty():
			if probes.size() < MIRRORS:
				var pr := ReflectionProbe.new(); pr.box_projection = true; pr.interior = true; pr.ambient_mode = ReflectionProbe.AMBIENT_DISABLED; pr.update_mode = ReflectionProbe.UPDATE_ONCE; pr.max_distance = 60000; pr.blend_distance = 0.0; pr.enable_shadows = true; pr.cull_mask = 0b10011; add_child(pr); one = {"at": pr, "room": "", "last": 0, "lens": 1.0, "old": true, "blank": 1}; probes.append(one)
			else:
				one = probes[0] # the one not looked at for longest
				for p in probes: if p.last < one.last: one = p
			one.room = s.id; one.last = turn_; one.old = true; one.blank = 1
		if one.old: _snap(one, s)
		if not one.at.visible: one.at.visible = true
func _snap(p: Dictionary, s: Dictionary) -> void: # takes the picture again. The engine does so when the place changes, if only by a hair
	var at: ReflectionProbe = p.at; var hair := 0.0001 if at.position.x <= s.mirror[0].x else -0.0001; p.old = false; p.lens = lens_now.call(); at.size = s.mirror[1]; at.origin_offset = s.mirror[2]; at.position = s.mirror[0] + Vector3(hair, 0, 0); at.intensity = 0.0 if p.blank > 0 else 1.0; if p.blank > 0: p.blank = 16 * (probes.filter(func(q): return q.at.visible).size() + 1)
	at.update_mode = ReflectionProbe.UPDATE_ALWAYS; at.update_mode = ReflectionProbe.UPDATE_ONCE
## A new mirror shows whatever was left in the phone's memory, as coloured streaks, until its picture is finished: some 13 drawn pictures, one mirror after the other,
## and only while its room is in view. So it reflects nothing until then. True: more pictures must be drawn.
var drawn_ := 0
func polish(cam: Camera3D) -> bool:
	var n := Engine.get_frames_drawn(); var more := false; var step := n - drawn_; drawn_ = n
	for p in probes:
		if p.blank <= 0 or not p.at.visible: continue
		var box := AABB(p.at.position - p.at.size * 0.5, p.at.size)
		if cam.get_frustum().any(func(f): return f.distance_to(box.get_support(-f.normal)) > 0.0): continue
		p.blank -= clampi(step, 0, 2); more = true
		if p.blank <= 0: p.at.intensity = 1.0
	return more
func fresh_mirrors() -> void: # the light has changed: those in view now, the others when they come into view
	for p in probes:
		p.old = true
		if p.at.visible: for s in shape: if s.id == p.room: _snap(p, s)
func _show(m: MeshInstance3D, cut: bool, see: Dictionary, near: Dictionary) -> void:
	var by: Array = m.get_meta("rooms", [""]); var kind: String = m.get_meta("key", "").get_slice(":", 0); var hull := by == [""] and kind not in ["deck", "ground"]
	m.visible = by == [""] or by.any(func(b): return see.has(b)); if near.has(m.get_meta("way", "")): m.visible = false
	if hull or kind == "ceiling": m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_SHADOWS_ONLY if cut else GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
## Looking into a room from outside it: what is in the way, and what can be seen beyond it. [near, see]
func into(cam: Camera3D, cur: String, deep: bool) -> Array:
	var near := {}; var o := {cur: true}; var mid := Vector3.ZERO
	for s in shape: if s.id == cur: mid = Vector3((s.lo.x + s.hi.x) * 0.5, s.y + 1.2, (s.lo.y + s.hi.y) * 0.5)
	for l in links:
		if l.a != cur and l.b != cur: continue
		var n: Vector3 = l.n * (1.0 if l.a == cur else -1.0) # into the room
		if (cam.global_position - l.c[0] as Vector3).dot(n) < 0.0: near[l.id] = 1; continue
		var to: String = l.b if l.a == cur else l.a
		if deep and to != "" and (not l.solid or doors.has(l.id) and doors[l.id].k > 0.01): var r := _on_glass(cam, l.c).intersection(Rect2(-1, -1, 2, 2)); if r.size.x > 0 and r.size.y > 0: o[to] = true; _look(cam, to, r, o, [cur, to], 1)
	return [near, o]

func _pane(fr: Transform3D, x0: float, y0: float, x1: float, y1: float, z: float) -> MeshInstance3D:
	var mi := MeshInstance3D.new(); var q := QuadMesh.new(); q.size = Vector2(x1 - x0, y1 - y0); mi.mesh = q; mi.transform = fr * Transform3D(Basis.IDENTITY, Vector3((x0 + x1) * 0.5, (y0 + y1) * 0.5, z)); mi.material_override = glass_mat(); mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.layers = 4; mi.set_meta("rooms", rooms); mi.set_meta("way", way); add_child(mi); glass.append(mi); return mi
static var _glass: ShaderMaterial
static func glass_mat() -> ShaderMaterial:
	if not _glass: _glass = ShaderMaterial.new(); _glass.shader = load("res://src/fx/glass.gdshader")
	return _glass

func _outside(st: Dictionary, y: float, top: bool, over := {}) -> void:
	var sky: Array = st.get("sky", []).map(Vault.hole); var H: float = st.height; var x: Dictionary = h.exterior; var trim: Dictionary = x.get("trim", {"f": "satin", "c": "#2b2b2c"})
	for ring in House.rings(st):
		var o := House.outline(st, ring, -1.0)
		for e in o.edges:
			var p: Vector2 = e.b; var q: Vector2 = e.a; var u := at((q - p).normalized()); var hx := []; var hy := [0.0]; var rects := []
			for z in e.holes: var R: Rect2 = z.rect; var X: float = e.len - R.end.x; rects.append(Rect2(X, R.position.y, R.size.x, R.size.y)); hx.append_array([X, X + R.size.x]); hy.append_array([R.position.y, R.end.y])
			var bf := Buf.new(); bf.sheet(at(p, y), u, Vector3.UP, Buf.lines(0, e.len, hx, 0.3, 0.06), Buf.lines(-0.3 if y == 0 else -0.25, H + 0.05, hy, 0.3, 0.06), rects); var mi := put(bf, x.wall, "outside:" + e.wall.id); mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED; outs.append(mi)
		if top: _roof(o.poly, y + H, x, trim, sky)
	if top: return
	var keep := []; for ring in House.rings(over): for q: Rect2 in Roof.rects(House.outline(over, ring, -1.0).poly): keep.append(q)
	for p in bare(st, over): _roof(p, y + H, x, trim, keep + sky)
func _roof(poly: PackedVector2Array, y: float, x: Dictionary, trim: Dictionary, keep: Array) -> void: # keep: the storey above, which this roof stops at
	if true:
		var rt := Buf.new(); var re := Buf.new(); var ru := Buf.new(); var rw := Buf.new(); Roof.build(poly, y, x, rt, re, ru, rw, keep)
		for q in [[rt, x.get("roofc", {"f": "satin", "c": "#2b2b2c"}), "roof"], [re, trim, "fascia"], [ru, x.get("soffit", {"f": "satin", "c": "#e9e6df"} if x.get("roof", "flat") != "flat" else trim), "soffit"], [rw, x.wall, "outside:gable"]]:
			var mi := put(q[0], q[1], q[2]); if mi: mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED; outs.append(mi)

var deck_at: Array[Rect2] = []
func decked(q: Vector2) -> bool: return deck_at.any(func(r): return r.has_point(q))
## Is there anything in the garden? Then the level part round the house is made bigger.
static func planted(house: Dictionary) -> bool: return house.get("items", []).any(func(i): return Craft.INFO.has(i.key) and Craft.INFO[i.key].place == "yard")
var pits := []; var level := Rect2() ## the holes in the lawn: [x, z, half width, half depth, turned by]
func _pits() -> Array:
	var o := []
	for i in h.get("items", []): if i.key == "y_pool" and float(i.pos[1]) > -40.0: var r: bool = i.get("model", "") == "round"; o.append([snappedf(i.pos[0], 0.001), snappedf(i.pos[2], 0.001), float(i.w) * 0.5 + 0.1, float(i.d) * 0.5 + 0.1, snappedf(float(i.rot), 0.001), 1.0 if r else 0.0])
	return o.slice(0, 6)
## Where a pool goes through a deck, a patio or a mown lawn, as rectangles on that piece
func cuts_for(it: Dictionary) -> Array:
	if it.key not in ["y_deck", "y_patio", "y_lawn"]: return Kitchen.holes(self, it)
	var o := []; var t := Transform2D(-float(it.rot), Vector2(it.pos[0], it.pos[2])).affine_inverse(); var whole := Rect2(-float(it.w) * 0.5, -float(it.d) * 0.5, it.w, it.d)
	for i in h.get("items", []):
		if i.key != "y_pool" or float(i.pos[1]) < -40.0: continue
		var more := 0.32 if float(i.get("h", 0.0)) + 0.02 > float(it.get("h", 0.0)) and it.key == "y_deck" else 0.02; var x := float(i.w) * 0.5 + more; var z := float(i.d) * 0.5 + more; var r := Rect2(); var n := 0
		for c in [Vector2(-x, -z), Vector2(x, -z), Vector2(-x, z), Vector2(x, z)]: var q: Vector2 = t * (Transform2D(-float(i.rot), Vector2(i.pos[0], i.pos[2])) * c); r = r.expand(q) if n else Rect2(q, Vector2.ZERO); n += 1
		r = r.intersection(whole); if r.size.x > 0.05 and r.size.y > 0.05: o.append(Rect2(r.position.snappedf(0.002), r.size.snappedf(0.002)))
	return o
var spread := [] ## house on the plan and how wide its deck is
func _ground() -> void:
	var lo := Vector2(1e9, 1e9); var hi := -lo
	for s in shape: lo = lo.min(s.lo); hi = hi.max(s.hi)
	var d := Buf.new(); var dk: float = h.exterior.get("deckw", 3.0); deck_at = []; spread = [lo, hi, dk]
	if dk > 0.3:
		d.box(Transform3D.IDENTITY, Vector3(lo.x - dk, -0.32, lo.y - dk - 0.2), Vector3(hi.x + 0.3, -0.02, lo.y - 0.12), "xXYzZ", 0.22); d.box(Transform3D.IDENTITY, Vector3(lo.x - dk, -0.32, lo.y - 0.12), Vector3(lo.x - 0.12, -0.02, hi.y + 0.2), "xYZ", 0.22); deck_at = [Rect2(lo.x - dk, lo.y - dk - 0.2, hi.x + 0.3 - lo.x + dk, dk + 0.25), Rect2(lo.x - dk, lo.y - dk - 0.2, dk + 0.1, hi.y + 0.4 - lo.y + dk)]; var m := put(d, h.exterior.deck, "deck"); m.set_meta("floor", true)
	level = Rect2(lo.x - dk - 5.0, lo.y - dk - 5.0, hi.x - lo.x + dk + 10.0, hi.y - lo.y + dk + 10.0)
	if planted(h): level = Rect2(minf(lo.x - 11.0, level.position.x), minf(lo.y - 14.0, level.position.y), 0, 0).expand(Vector2(maxf(hi.x + 11.0, level.end.x), maxf(hi.y + 9.0, level.end.y)))
	world.level(level); _dig()
	if world.garden: world.garden.clear.clear()
	if h.get("site", {}): _drives()
	world.plant(lo, hi, maxf(dk, 0.3))
## The lawn, with the holes for the pools left out
func _dig() -> void:
	var lo: Vector2 = spread[0]; var hi: Vector2 = spread[1]; var dk: float = spread[2]; var pad := level; pits = _pits(); var sx := [lo.x - dk, hi.x + 0.3]; var sy := [-lo.y + dk, -hi.y]; world.pits(pits)
	for p in pits:
		var b := Transform2D(-p[4], Vector2(p[0], p[1])) * Rect2(-p[2], -p[3], p[2] * 2, p[3] * 2); sx.append_array([b.position.x, b.end.x]); sy.append_array([-b.end.y, -b.position.y])
	var hole := func(q: Vector2) -> bool: # is this square a part of the lawn?
		for p in pits:
			var e: Vector2 = (Vector2(q.x, -q.y) - Vector2(p[0], p[1])).rotated(p[4]).abs()
			if e.x < p[2] - 0.02 and e.y < p[3] - 0.02: return false
		return true
	var g := Buf.new(); g.sheet(Vector3(0, -0.3, 0), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(pad.position.x, pad.end.x, sx, 0.8 if pad.size.x < 34.0 else 1.1, 0.1), Buf.lines(-pad.end.y, -pad.position.y, sy, 0.8 if pad.size.y < 34.0 else 1.1, 0.1), [], hole if pits else Callable()); var mg := put(g, {"f": "grass"}, "ground", true); mg.layers = 1; mg.material_override = world.ground if world.ground else mg.material_override
func dig_again() -> bool: # after a pool was moved: only the lawn is made anew
	if pits == _pits(): return false
	for m in made.duplicate(): if m[0] and m[0].get_meta("key") == "ground": rig.remove(m[2]); rig.g.free_mesh(m[1]); parts.erase(m[2]); m[0].queue_free(); made.erase(m)
	_dig(); shown = ""; return true
func spare_plants(pieces: Dictionary) -> void: # wild tussocks do not grow through what was built
	if not world.garden: return
	var l := []
	for p: Piece in pieces.values():
		if p.info.get("place", "") != "yard" or p.it.key in ["y_string", "y_sail", "y_tree", "y_plant", "y_spot"]: continue
		var b := p.box.grow(0.45); if p.it.key == "y_lawn": b = p.box.grow(0.1)
		var poly := PackedVector2Array(); for c in [Vector3(b.position.x, 0, b.position.z), Vector3(b.end.x, 0, b.position.z), Vector3(b.end.x, 0, b.end.z), Vector3(b.position.x, 0, b.end.z)]: var q: Vector3 = p.transform * c; poly.append(Vector2(q.x, q.z))
		l.append(poly)
	world.garden.trim(l)
## A drive from the garage to the street and a path from the front door, over the ground as it lies
func _drives() -> void:
	var t := deg_to_rad(float(h.site.get("turn", 0.0))); var off := Vector2(h.site.get("x", 0.0), h.site.get("z", 0.0)); var deep: float = Section.SIZES[h.site.get("size", "medium")][2] * 0.5; var st: Dictionary = h.storeys[0]; var done := false
	for o in st.openings:
		if o.type != "door" or House.sides(st, House.wall(st, o.wall)).size() != 1 or o.get("model", "") == "gap": continue
		var big: bool = o.get("model", "") == "garage"; if not big and done: continue
		var l := Section.way(st, o, t, off, deep); var w: float = float(o.w) + 0.5 if big else 1.3; if l.size() < 2: continue
		if not big: done = true
		_strip(l, w, {"f": "paving"} if not big else {"f": "concrete"}, "drive:" + o.id, 0.0)
	var street := PackedVector2Array(); for i in 61: street.append((Vector2(i * 0.9 - 27.0, deep + 2.7) - off).rotated(-t)) # the street runs along the bottom of the section
	_strip(street, 5.4, {"f": "concrete", "c": "#6d6c69"}, "street", 0.05)
func _strip(l: PackedVector2Array, w: float, fin: Dictionary, key: String, more: float) -> void:
	var b := Buf.new(); var left := PackedVector2Array(); var right := PackedVector2Array(); var far := 0.0; var n := 8; var gd: Garden = world.garden
	for i in l.size():
		var d := (l[mini(i + 1, l.size() - 1)] - l[maxi(i - 1, 0)]).normalized(); var s := Vector2(-d.y, d.x) * w * 0.5; left.append(l[i] + s); right.append(l[i] - s); if i: far += l[i].distance_to(l[i - 1])
		for k in n + 1: # its two edges go down into the ground, so that no gap shows on a slope
			var q: Vector2 = left[i].lerp(right[i], clampf((k - 0.9) / (n - 1.8), 0.0, 1.0) if k > 0 and k < n else float(k) / n); var y := -0.3; var up := Vector3.UP
			if gd: y = maxf(gd.foot(q.x, q.y), maxf(maxf(gd.foot(q.x - 0.5, q.y), gd.foot(q.x + 0.5, q.y)), maxf(gd.foot(q.x, q.y - 0.5), gd.foot(q.x, q.y + 0.5)))) - (0.0 if k > 0 and k < n else 0.5) * clampf(gd.out(q.x, q.y), 0.0, 1.0) + 0.04 + (0.05 + more) * clampf(gd.out(q.x, q.y) + 1.0, 0.0, 1.0); up = Vector3(gd.foot(q.x - 1.0, q.y) - gd.foot(q.x + 1.0, q.y), 2.0, gd.foot(q.x, q.y - 1.0) - gd.foot(q.x, q.y + 1.0)).normalized()
			b.point(Vector3(q.x, y, q.y), up, Vector2(far, w * k / n))
		if i: for k in n: var a := (i - 1) * (n + 1) + k; b.quad(a, a + n + 1, a + n + 2, a + 1)
	if gd: right.reverse(); gd.clear.append(left + right)
	var m := put(b, fin, key)
	if m: outs.append(m); m.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

## Give a wall, floor or ceiling another finish, without building anything again. key: "wall:room:wall", "floor:room", "ceiling:room"
var worn := {} ## what every surface was last given, so that an edit elsewhere leaves it alone
func refinish(key: String, fin: Dictionary) -> void:
	var was := hash(fin)
	if worn.get(key) == was: return
	worn[key] = was
	for m in made:
		if not m[0]: continue
		if not m[0] or m[0].get_meta("key") != key: continue
		if not m[0].has_meta("avg0"): m[0].set_meta("avg0", m[0].get_meta("avg"))
		var a: Color = m[0].get_meta("avg0"); var b := Cat.average(fin); m[0].material_override = Cat.surface(fin); m[0].set_meta("avg", b); rig.g.look_inst(m[2], Color(b.r / maxf(a.r, 0.01), b.g / maxf(a.g, 0.01), b.b / maxf(a.b, 0.01)), 0.0, true, -1)
func mark(key: String) -> void: # a light touch of colour on the chosen surface
	for m in made.filter(func(x): return x[0] != null): var k: String = m[0].get_meta("key"); m[0].set_instance_shader_parameter("picked", 1.0 if k == key or key and k == key.replace("wall:", "mould:") or key.begins_with("outside") and k.begins_with("outside") else 0.0)
