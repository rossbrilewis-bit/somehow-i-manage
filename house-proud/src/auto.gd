class_name Auto extends RefCounted
## Furnishes a room by itself, in a style and at a price: for the rooms of clients' homes that are not part of a job, for Quick Build, and to check that every job can be done.
## Rooms are taken as boxes; everything stands square to the walls.
var h: Dictionary; var st: Dictionary; var r: Dictionary; var style: String; var lux: float; var edges: Array; var lo: Vector2; var hi: Vector2; var poly: PackedVector2Array; var taken: Array[Rect2] = []; var rng := RandomNumberGenerator.new(); var used := {}
## Colours that go with each style: walls, the wall behind the bed or sofa, floor, wood of cupboards
const LOOK := {
	"mi": {"wall": "#f0ede6", "back": {"f": "lime", "c": "#ddd6ca"}, "floor": "oakpale", "soft": "#e6e0d5", "accent": "#8b8a83", "kitchen": "oak"}, "mo": {"wall": "#ebe8e1", "back": {"f": "oakslat"}, "floor": "oakwide", "soft": "#cfcac0", "accent": "#3f4a4c", "kitchen": "steel"},
	"co": {"wall": "#e6dfd0", "back": {"f": "ribbed", "c": "#d6c4a6"}, "floor": "oakwide", "soft": "#e3d9c6", "accent": "#a65f45", "kitchen": "marble"}, "ad": {"wall": "#e9e1d0", "back": {"f": "p_fans"}, "floor": "oakchevron", "soft": "#d9c7a0", "accent": "#1f4d46", "kitchen": "navy"},
	"ab": {"wall": "#efece6", "back": {"f": "p_facets"}, "floor": "concrete", "soft": "#dcd7ce", "accent": "#c0673a", "kitchen": "confetti"}, "sc": {"wall": "#f1efe9", "back": {"f": "shiplap", "c": "#dfe3df"}, "floor": "oakpale", "soft": "#e9e4d8", "accent": "#7d9486", "kitchen": "oak"},
	"mc": {"wall": "#ece4d3", "back": {"f": "walnutslat"}, "floor": "parquet", "soft": "#d8c39a", "accent": "#b8622e", "kitchen": "viola"}, "in": {"wall": "#d9d6cf", "back": {"f": "brickred"}, "floor": "smokeboard", "soft": "#8d8a84", "accent": "#5b3a26", "kitchen": "night"},
	"cs": {"wall": "#eef0ec", "back": {"f": "shiplap", "c": "#c9d8da"}, "floor": "greyboard", "soft": "#e8e6da", "accent": "#5f8796", "kitchen": "beach"}, "cl": {"wall": "#ece5d6", "back": {"f": "p_damask"}, "floor": "oakherring", "soft": "#d9cdb6", "accent": "#5a6b50", "kitchen": "sage"}}
func _init(house: Dictionary, room: String, style_ := "co", lux_ := 0.5, luck := 1) -> void:
	h = house; r = House.room(h, room); style = style_; lux = lux_; rng.seed = hash(room) + luck
	for s in h.storeys: if r in s.rooms: st = s
	var o := House.outline(st, r); edges = o.edges; poly = o.poly; lo = poly[0]; hi = poly[0]
	for q in poly: lo = lo.min(q); hi = hi.max(q)
	for e in edges: # nothing may stand in a doorway or right in front of glass doors
		for q in e.holes: if q.rect.position.y < 0.3: taken.append(_box(e, q.rect.get_center().x, q.rect.size.x + (0.1 if q.o.type == "door" else -0.7), 0.95 if q.o.type == "door" else 0.55, 0.0))
	for i in h.items: if i.get("room", "") == room and House.over(h, i) < 0.3 and Cat.items.has(i.key) and Cat.items[i.key].place == "floor": var b := foot(i); taken.append(b)
## Where a thing stands on the plan
static func foot(i: Dictionary) -> Rect2:
	var a := Vector3(-0.3, 0, -0.3); var b := Vector3(0.3, 1, 0.3); var s: float = i.get("s", 1.0)
	if Cat.items.has(i.key): var c: Dictionary = Cat.items[i.key]; a = _v(c.lo) * s; b = _v(c.hi) * s
	elif i.has("w"): a = Vector3(-float(i.w) * 0.5, 0, 0); b = Vector3(float(i.w) * 0.5, 1, float(i.get("d", 0.05))); if Craft.INFO.get(i.key, {}).get("place", "") == "floor": a.z = -b.z * 0.5; b.z *= 0.5
	var t := Transform3D(Basis(Vector3.UP, float(i.get("rot", 0.0))), Vector3(i.pos[0], i.pos[1], i.pos[2])) * AABB(a, b - a); return Rect2(t.position.x, t.position.z, t.size.x, t.size.z)
static func _v(q) -> Vector3: return q if q is Vector3 else Vector3(q[0], q[1], q[2])
static func _n(e: Dictionary) -> Vector2: var u: Vector2 = (e.b - e.a).normalized(); return Vector2(-u.y, u.x)
func _box(e: Dictionary, x: float, w: float, d: float, gap: float) -> Rect2:
	var u: Vector2 = (e.b - e.a).normalized(); var n := _n(e); var c: Vector2 = e.a + u * x; var p := c - u * w * 0.5 + n * gap; return Rect2(p, Vector2.ZERO).expand(c + u * w * 0.5 + n * gap).expand(p + n * d).expand(c + u * w * 0.5 + n * (gap + d))
func _free(b: Rect2, slack := 0.0) -> bool:
	for q in [b.position, b.end, Vector2(b.position.x, b.end.y), Vector2(b.end.x, b.position.y)]: if not Geometry2D.is_point_in_polygon(q.lerp(b.get_center(), 0.02), poly): return false
	for t in taken: if t.grow(slack).intersects(b): return false
	return true
## The best place along a wall for something w wide, d deep and tall high: near the middle of a long wall, away from windows
func slot(w: float, d: float, tall: float, gap := 0.02, like := {}) -> Dictionary:
	var best := {}; var bs := -1e9
	for k in edges.size():
		var e: Dictionary = edges[k]; var x := w * 0.5 + 0.04
		while x <= e.len - w * 0.5 - 0.04:
			var ok := true; var glass := 0.0
			for q in e.holes: if q.rect.end.y > 0.05 and q.rect.position.y < tall and q.rect.position.x < x + w * 0.5 and q.rect.end.x > x - w * 0.5: ok = false
			for q in e.holes: if q.o.type != "door": glass = maxf(glass, minf(q.rect.end.x, x + w * 0.5) - maxf(q.rect.position.x, x - w * 0.5))
			if ok and _free(_box(e, x, w, d, gap)):
				var s: float = e.len * 0.25 - absf(x - e.len * 0.5) * (1.0 if like.get("mid", true) else -0.6) - glass
				if like.has("face"): s += 2.0 * _n(e).dot(like.face) # looking this way
				if like.has("not") and k == like.not: s -= 5.0
				if like.has("near"): s -= ((e.a + (e.b - e.a).normalized() * x) as Vector2).distance_to(like.near)
				if s > bs: bs = s; best = {"e": e, "k": k, "x": x, "n": _n(e), "u": (e.b - e.a).normalized(), "p": e.a + (e.b - e.a).normalized() * x, "rot": atan2(_n(e).x, _n(e).y)}
			x += 0.1
	return best
## One of a kind that suits the style, dearer when lux is higher
func pick(kind: String, fits := func(_i): return true) -> Dictionary:
	var l := Cat.items.values().filter(func(i): return i.kind == kind and style in i.styles and not i.special and fits.call(i))
	if l.is_empty(): l = Cat.items.values().filter(func(i): return i.kind == kind and not i.special and fits.call(i)); l.sort_custom(func(a, b): return a.styles.size() > b.styles.size()); l = l.slice(0, 2)
	if l.is_empty(): return {}
	l.sort_custom(func(a, b): return a.price < b.price); return l[clampi(roundi(lux * (l.size() - 1) + rng.randf_range(-0.6, 0.6)), 0, l.size() - 1)]
func put(key: String, at: Vector2, y := 0.0, rot := 0.0, more := {}) -> Dictionary:
	var n: int = h.items.size(); while h.items.any(func(q): return q.id == "i%d" % n): n += 1
	var i := {"id": "i%d" % n, "key": key, "room": r.id, "pos": [snappedf(at.x, 0.001), snappedf(y + House.base(h, r.id), 0.001), snappedf(at.y, 0.001)], "rot": snappedf(rot, 0.0001)}; i.merge(more); h.items.append(i); return i
## Stands something with its back to a wall, and keeps the floor in front of it
func stand(i: Dictionary, s: Dictionary, gap := 0.02, y := 0.0, more := {}) -> Vector2:
	var at: Vector2 = s.p + s.n * (gap - float(_v(i.lo).z)); put(i.key, at, y, s.rot, more); 
	if y < 0.3: taken.append(foot(h.items[-1]))
	return at
static func size(i: Dictionary) -> Vector3: return _v(i.hi) - _v(i.lo)
func hang(kind: String, s: Dictionary, y := 1.55, room := 1.4) -> void: # on the wall above something
	if s.k < 0: return
	var i := pick(kind, func(q): return q.place == "wall"); if i.is_empty(): return
	var grow := clampf(room * 0.62 / size(i).x, 0.9, 1.7); var w := size(i).x * grow * 0.5 + 0.1
	for q in edges[s.k].holes: if q.rect.position.x < s.x + w and q.rect.end.x > s.x - w and q.rect.end.y > y - size(i).y * 0.4: return # a window or a door is there
	put(i.key, s.p + s.n * 0.012, y, s.rot, {"s": snappedf(grow, 0.05)} if kind == "art" else {})
func top(s: Dictionary, at: Vector2, i: Dictionary, dx: float, kind: String, fits := func(_i): return true) -> void: # on top of a piece
	var q := pick(kind, func(a): return a.place == "top" and size(a).x < 0.5 and size(a).z < 0.4 and fits.call(a)); if q: put(q.key, at + s.u * dx, _v(i.hi).y, s.rot)
func paint(back_wall := {}) -> void:
	var L: Dictionary = LOOK[style]; var wet: bool = r.kind in ["bath", "ensuite", "laundry"]; r.finish.walls = {"all": {"f": "paint", "c": L.wall}}; if back_wall and lux > 0.15: r.finish.walls[back_wall.e.wall.id] = L.back.duplicate()
	r.finish.floor = {"f": {"mi": "porcelain", "in": "concrete", "ad": "marblefloor", "cl": "marblefloor", "ab": "terrazzo", "mc": "terrazzo"}.get(style, "travertine")} if wet else {"f": "concrete"} if r.kind == "garage" else {"f": L.floor}
func curtains() -> void:
	for e in edges: for q in e.holes:
		if q.o.type in ["door", "awning", "steel"] or lux < 0.12: continue
		var y: float = q.rect.end.y; var n := _n(e); var u: Vector2 = (e.b - e.a).normalized(); var rot := atan2(n.x, n.y); var full: bool = q.rect.position.y < 0.3
		for side in [-1.0, 1.0]:
			var w := 0.55; var x: float = q.rect.get_center().x + side * (q.rect.size.x * 0.5 + 0.02); if x - w * 0.5 < 0.03 or x + w * 0.5 > e.len - 0.03: x = clampf(x, w * 0.5 + 0.03, e.len - w * 0.5 - 0.03)
			var hh: float = minf(st.height - 0.06, y + 0.12); put("curtain", e.a + u * x + n * 0.02, 0.0, rot, {"w": w, "h": snappedf(hh, 0.01), "tint": LOOK[style].soft})
func furnish() -> void:
	match r.kind:
		"bedroom": bedroom()
		"living": living()
		"kitchen": kitchen()
		"bath", "ensuite": bath()
		"hall": hall()
		"study": study()
		"laundry": _run([["doors", 0.6], ["sink", 0.7], ["washer", 0.62], ["dryer", 0.62], ["doors", 0.5]]); paint()
		_: paint()
func bedroom() -> void:
	var room := (hi - lo); var b := pick("bed", func(i): return size(i).x < minf(room.x, room.y) - 1.0); if b.is_empty(): b = Cat.items.bed_panel
	var z := size(b); var s := slot(z.x + 1.1, z.z + 0.5, z.y); var wide := not s.is_empty()
	if s.is_empty(): s = slot(z.x + 0.1, z.z + 0.3, z.y)
	if s.is_empty(): s = slot(z.x, z.z, z.y)
	paint(s); if s.is_empty(): return
	var g := pick("rug", func(i): return size(i).x < room.x - 0.5 and size(i).z < room.y - 0.3 and size(i).x > 1.9); if g: put(g.key, s.p + s.n * (z.z * 0.62), 0.0, s.rot)
	stand(b, s, 0.03); var n := pick("bedside")
	if wide:
		for side in [-1.0, 1.0]:
			var at: Vector2 = s.p + s.u * side * (z.x * 0.5 + 0.08 + size(n).x * 0.5) + s.n * (0.02 - _v(n.lo).z); put(n.key, at, 0.0, s.rot); taken.append(foot(h.items[-1])); top(s, at, n, 0.0, "lamp")
	hang("art", s, maxf(1.62, z.y + 0.34), z.x * 0.8)
	var d := pick("dresser", func(i): return size(i).x > 0.9); var t := slot(size(d).x, size(d).z + 0.55, size(d).y, 0.02, {"not": s.k}); if t.is_empty(): d = Cat.items.rail_clothes; t = slot(size(d).x, size(d).z + 0.4, size(d).y, 0.02)
	if t: var at := stand(d, t); if d.key != "rail_clothes": hang("mirror", t, 1.62); top(t, at, d, size(d).x * 0.3, "decor")
	var a := pick("armchair"); var c := slot(size(a).x + 0.1, size(a).z + 0.3, 0.5, 0.15, {"mid": false}); if c and room.x * room.y > 15.0 and lux > 0.3: stand(a, c, 0.18)
	curtains()
func living() -> void:
	var room := hi - lo; var b := pick("sofa", func(i): return size(i).x < maxf(room.x, room.y) * 0.62); var z := size(b); var s := slot(z.x + 0.6, 2.4, z.y); if s.is_empty(): s = slot(z.x, 1.6, z.y)
	if s.is_empty(): s = slot(z.x, z.z + 0.7, 0.6)
	paint(s)
	if s.is_empty(): # no wall is long enough: it stands in the room and looks at the view
		b = pick("sofa", func(i): return size(i).x < 2.45); z = size(b); var c := Pupil._middle(self, Vector2(z.x + 0.1, z.z + 1.2)); if c == Vector2.INF: return
		s = {"e": edges[0], "k": -1, "x": -9.0, "n": Vector2(0, -1), "u": Vector2(1, 0), "p": c + Vector2(0, z.z * 0.5 + 0.55), "rot": PI}
	var g := pick("rug", func(i): return size(i).x > 2.4 and size(i).x < room.x - 0.4 and size(i).z < room.y - 0.4); if g: put(g.key, s.p + s.n * (z.z + 0.55), 0.0, s.rot)
	var at := stand(b, s, 0.04); var t := pick("coffee table", func(i): return size(i).x < z.x * 0.75); var q: Vector2 = s.p + s.n * (z.z + 0.45 + size(t).z * 0.5); put(t.key, q, 0.0, s.rot); taken.append(foot(h.items[-1])); top(s, q, t, 0.12, "decor", func(i): return size(i).y < 0.35)
	var e := pick("side table", func(i): return size(i).x < 0.65)
	for side in [1.0, -1.0]:
		var p: Vector2 = s.p + s.u * side * (z.x * 0.5 + 0.08 + size(e).x * 0.5) + s.n * (0.06 - _v(e.lo).z); var f := Rect2(p - Vector2(0.25, 0.25), Vector2(0.5, 0.5))
		if _free(f, -0.08): put(e.key, p, 0.0, s.rot); taken.append(foot(h.items[-1])); top(s, p, e, 0.0, "lamp" if side > 0 else "decor"); if side > 0: used["lamp"] = true
	hang("art", s, maxf(1.6, z.y + 0.5), z.x * 0.7); var a := pick("armchair"); var r2: float = maxf(size(a).x, size(a).z) * 0.55 + 0.05
	for side in ([1.0, -1.0] if room.x * room.y > 20.0 else [1.0]):
		var p: Vector2 = q + s.n * (size(t).z * 0.5 + 0.30 + r2) + s.u * side * (r2 + 0.22); var rot: float = s.rot + PI - side * 0.45; var f := Rect2(p - Vector2(r2, r2), Vector2(r2, r2) * 2.0); if _free(f, -0.02): put(a.key, p, 0.0, rot); taken.append(f)
	var m := pick("storage", func(i): return size(i).y < 1.0 and size(i).x > 1.0); var c := slot(size(m).x, size(m).z + 0.4, size(m).y, 0.02, {"not": s.k}); if c: var w := stand(m, c); hang("art" if used.has("mirror") else "mirror", c); top(c, w, m, size(m).x * 0.32, "decor"); top(c, w, m, -size(m).x * 0.3, "lamp" if not used.has("lamp") else "decor")
	var l := pick("plant", func(i): return i.place == "floor"); c = slot(0.7, 0.7, 0.4, 0.05, {"mid": false}); if c: stand(l, c, 0.05, 0.0, {"s": 0.85})
	var f2 := pick("lamp", func(i): return i.place == "floor"); c = slot(0.5, 0.5, 0.4, 0.08, {"mid": false}); if c and lux > 0.2: stand(f2, c, 0.1)
	curtains()
	if r.id == "living" and not h.storeys.any(func(x): return x.rooms.any(func(y): return y.kind == "kitchen")): dining()
## A row of kitchen units on the longest free wall, with what is needed in it
func _run(units: Array) -> Dictionary:
	var L: Dictionary = Kitchen.LOOKS.get(LOOK[style].kitchen, Kitchen.LOOKS.values()[0]).d; var w := 0.0; for u in units: w += u[1]
	var s := slot(w, 1.3, 0.92, 0.001)
	while s.is_empty() and units.size() > 2: w -= units.pop_back()[1]; s = slot(w, 1.1, 0.92, 0.001)
	if s.is_empty(): return s
	var d := _units("k_base", units, L); put("k_base", s.p + s.n * 0.001, 0.0, s.rot, d); taken.append(_box(s.e, s.x, w, 0.64, 0.0)); var free: bool = s.e.holes.all(func(q): return q.o.type == "door" or q.rect.end.x < s.x - w * 0.5 or q.rect.position.x > s.x + w * 0.5)
	if free: put("k_wall", s.p + s.n * 0.001, 1.45, s.rot, _units("k_wall", units.map(func(u): return ["mantel", u[1]] if u[0] == "hob" else ["doors", u[1]]), L))
	return s
static func _units(key: String, units: Array, L: Dictionary) -> Dictionary:
	var d: Dictionary = Craft.INFO[key].set.duplicate(true); d.units = units.map(func(u): return {"k": u[0], "w": u[1]}); d.w = Kitchen.total(d.units); Planner.dress(d, L); return d
func kitchen() -> void:
	var most := 0.0; for e in edges: most = maxf(most, e.len)
	paint(); var L: Dictionary = Kitchen.LOOKS.get(LOOK[style].kitchen, Kitchen.LOOKS.values()[0]).d; var t := slot(0.94, 1.0, 2.2, 0.001, {"mid": false}); if t: put("k_tall", t.p + t.n * 0.001, 0.0, t.rot, _units("k_tall", [["fridge", 0.94]], L)); taken.append(_box(t.e, t.x, 0.94, 0.7, 0.0))
	_run([["drawers", 0.6], ["dish_in", 0.6], ["sink", 0.8], ["drawers", 0.6], ["hob", 0.6], ["doors", 0.6]] if most > 4.0 else [["dish_in", 0.6], ["sink", 0.7], ["drawers", 0.5], ["hob", 0.6]]); dining(); curtains()
func dining() -> void:
	var t := pick("dining", func(i): return i.key.begins_with("dine") and size(i).x < 1.7); var c := pick("dining", func(i): return i.key.begins_with("seat")); var z := size(t)
	var best := Vector2.INF; var bd := 1e9; var need := Vector2(z.x + 1.2, z.z + 1.2); var y := lo.y + need.y * 0.5
	while y <= hi.y - need.y * 0.5 + 0.01:
		var x := lo.x + need.x * 0.5
		while x <= hi.x - need.x * 0.5 + 0.01:
			var q := Vector2(x, y); if _free(Rect2(q - need * 0.5, need), -0.1) and q.distance_to((lo + hi) * 0.5) < bd: bd = q.distance_to((lo + hi) * 0.5); best = q
			x += 0.15
		y += 0.15
	if best == Vector2.INF: return
	put(t.key, best); taken.append(Rect2(best - need * 0.5, need)); put(c.key, best + Vector2(0, z.z * 0.5 + 0.12), 0.0, PI); put(c.key, best - Vector2(0, z.z * 0.5 + 0.12), 0.0, 0.0)
	if z.x > 1.5: put(c.key, best + Vector2(0.55, z.z * 0.5 + 0.12), 0.0, PI); put(c.key, best + Vector2(0.55, -z.z * 0.5 - 0.12), 0.0, 0.0); h.items[-3].pos[0] -= 0.55; h.items[-4].pos[0] -= 0.55
	else: put(c.key, best + Vector2(z.x * 0.5 + 0.12, 0), 0.0, -PI * 0.5); put(c.key, best - Vector2(z.x * 0.5 + 0.12, 0), 0.0, PI * 0.5)
	var p := pick("light", func(i): return i.place == "ceil"); put(p.key, best, st.height); var v := pick("decor", func(i): return i.key.begins_with("vase") or i.key.begins_with("bowl")); put(v.key, best, _v(t.hi).y)
func bath() -> void:
	var L: Dictionary = LOOK[style]; var metal: String = {"ad": "#b08d57", "cl": "#b08d57", "in": "#2a2826", "mo": "#2a2826", "mc": "#b08d57"}.get(style, "#c9c9c6"); var big := (hi.x - lo.x) * (hi.y - lo.y) > 9.0
	var s := slot(1.2, 1.3, 2.0, 0.001) if big else slot(0.9, 1.1, 2.0, 0.001); paint(s); var w := 1.2 if big else 0.9
	if s: put("b_vanity", s.p + s.n * 0.001, 0.0, s.rot, {"w": w, "metal": metal}); taken.append(_box(s.e, s.x, w, 0.55, 0.0)); hang("mirror", s, 1.6); put("b_bottles", s.p + s.u * w * 0.36 + s.n * 0.2, 0.86, s.rot); put("b_mat", s.p + s.n * 0.95, 0.0, s.rot)
	var t := slot(0.7, 1.1, 1.2, 0.001, {"mid": false}); if t: put("b_toilet", t.p + t.n * 0.001, 0.0, t.rot, {"metal": metal}); taken.append(_box(t.e, t.x, 0.7, 0.75, 0.0))
	t = slot(1.2, 1.0, 2.1, 0.001, {"mid": false}); if t: put("b_shower", t.p + t.n * 0.001, 0.0, t.rot, {"w": 1.2, "d": 0.9, "metal": metal, "fin": {"f": "zellige", "c": L.soft}}); taken.append(_box(t.e, t.x, 1.2, 0.95, 0.0))
	if big: t = slot(1.75, 0.9, 0.6, 0.12); if t: put("b_tub", t.p + t.n * 0.52, 0.0, t.rot, {"metal": metal}); taken.append(_box(t.e, t.x, 1.75, 0.95, 0.0))
	t = slot(0.6, 0.35, 1.6, 0.001); if t: put("b_rail", t.p + t.n * 0.001, 0.75, t.rot, {"metal": metal})
func hall() -> void:
	paint(); var i := pick("side table", func(q): return size(q).x < 0.65); var d := pick("dresser", func(q): return size(q).x < 1.2 and size(q).x > 0.9); var s := slot(size(d).x, size(d).z + 0.95, size(d).y)
	if s: var at := stand(d, s); hang("mirror", s, 1.62); top(s, at, d, 0.25, "lamp"); return
	s = slot(size(i).x, size(i).z + 0.75, 0.7); if s: stand(i, s); hang("mirror", s)
	else: s = slot(0.9, 0.05, 2.0); if s: hang("art", s)
func study() -> void:
	var d := pick("desk", func(i): return i.key.begins_with("desk")); var s := slot(size(d).x + 0.2, size(d).z + 1.0, size(d).y); paint(s); if s.is_empty(): return
	var at := stand(d, s); var c: Dictionary = Cat.items.chair_desk; put(c.key, s.p + s.n * (size(d).z + 0.30), 0.0, s.rot + PI); taken.append(foot(h.items[-1])); top(s, at, d, size(d).x * 0.32, "lamp"); hang("art", s, 1.65)
	var b := pick("storage", func(i): return size(i).y > 1.4); var t := slot(size(b).x, size(b).z + 0.4, size(b).y, 0.02, {"not": s.k}); if t: stand(b, t)
	var a := pick("armchair"); t = slot(size(a).x + 0.1, size(a).z + 0.3, 0.6, 0.15, {"mid": false}); if t: stand(a, t, 0.18)
	var g := pick("rug", func(i): return size(i).x < hi.x - lo.x - 0.5 and size(i).z < hi.y - lo.y - 0.5); if g: put(g.key, (lo + hi) * 0.5)
	curtains()
