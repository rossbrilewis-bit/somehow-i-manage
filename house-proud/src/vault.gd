class_name Vault extends RefCounted
## Ceilings that follow the roof, and skylights. Both ask the roof itself where it is, so they fit every roof and every slope.
const LINING := 0.05 ## between the underside of the roof and a sloping ceiling

## The roof over a room: {poly, y, solids: [[rect, top planes]], thick, flat}. Nothing if another floor stands above any part of it.
static func roof(h: Dictionary, n: int, r: Dictionary) -> Dictionary:
	var st: Dictionary = h.storeys[n]; var y := 0.0; for i in n: y += float(h.storeys[i].height) + House.SLAB
	var p: PackedVector2Array = House.outline(st, r).poly; var zones := House.rings(st).map(func(q): return House.outline(st, q, -1.0).poly) if n == h.storeys.size() - 1 else Shell.bare(st, h.storeys[n + 1])
	for z in zones:
		var grown := Geometry2D.offset_polygon(z, 0.05); if grown.is_empty(): continue
		var left := 0.0; for q in Geometry2D.clip_polygons(p, grown[0]): left += House.area(q)
		if left < 0.03: var t := Roof.tops(z, y + float(st.height), h.exterior); t.poly = z; t.y = y + float(st.height); return t
	return {}
static func sloped(h: Dictionary, n: int, r: Dictionary) -> Dictionary:
	if not r.get("slope", 0): return {}
	var t := roof(h, n, r); return t if t and not t.flat else {}
static func y_on(p: Plane, q: Vector2) -> float: return (p.d - p.normal.x * q.x - p.normal.z * q.y) / p.normal.y
## The plane of the roof above a place, or nothing
static func plane(t: Dictionary, q: Vector2) -> Array:
	var best := -1e9; var o := []
	for s in t.solids:
		if not (s[0] as Rect2).grow(0.01).has_point(q): continue
		var low := 1e9; var by: Plane; for p: Plane in s[1]: var v := y_on(p, q); if v < low: low = v; by = p
		if low > best: best = low; o = [by, low]
	return o
static func top(t: Dictionary, q: Vector2) -> float: var o := plane(t, q); return o[1] if o else t.y
static func high(t: Dictionary, q: Vector2) -> float: return maxf(t.y, top(t, q) - t.thick - LINING) # of the ceiling
## The highest point of the ceiling over a room
static func peak(t: Dictionary, p: PackedVector2Array) -> float:
	var o: float = t.y; var lo := p[0]; var hi := p[0]; for v in p: lo = lo.min(v); hi = hi.max(v)
	for i in 25: for j in 25: var q := lo + (hi - lo) * Vector2(i, j) / 24.0; o = maxf(o, high(t, q))
	return o

static func ceiling(b: Buf, t: Dictionary, poly: PackedVector2Array, sky: Array, most: float) -> void:
	var solids := []; for s in t.solids: solids.append([Roof.lower(s[1], t.thick + LINING), Roof.sides(s[0], t.y - 9.0)])
	var grown: PackedVector2Array = Geometry2D.offset_polygon(poly, 0.003)[0]
	for f in Roof.skin(solids):
		if not f[2]: continue
		var flat := PackedVector2Array(); for v: Vector3 in f[1]: flat.append(Vector2(v.x, v.z))
		for q in Geometry2D.intersect_polygons(flat, grown):
			if q.size() < 3 or House.area(q) < 0.0005: continue
			var l := [PackedVector3Array(Array(q).map(func(v): return Vector3(v.x, y_on(f[0], v), v.y)))]; for k in sky: l = Roof.minus(l, Roof.sides(k, -99.0), 0.0)
			for x in l: Roof.lay(b, f[0], x, most, true)
	b.weld()
## The part of a wall between the height of the room and the slope of its ceiling. xs: the lines the wall below is cut at
static func gable(b: Buf, t: Dictionary, a: Vector2, u: Vector2, n: float, floor_y: float, H: float, xs: PackedFloat32Array, most: float) -> bool:
	var ss := [0.0, n]; var fs := [] # where the slopes meet along this wall
	for s in t.solids:
		var r: Rect2 = s[0]; for c in [r.position.x, r.end.x]: if absf(u.x) > 0.01: ss.append((c - a.x) / u.x)
		for c in [r.position.y, r.end.y]: if absf(u.y) > 0.01: ss.append((c - a.y) / u.y)
		for p: Plane in s[1]: fs.append([y_on(p, a), y_on(p, a + u) - y_on(p, a)])
	for i in fs.size(): for j in i: if absf(fs[i][1] - fs[j][1]) > 1e-4: ss.append((fs[j][0] - fs[i][0]) / (fs[i][1] - fs[j][1]))
	ss = ss.filter(func(x): return x >= 0.0 and x <= n); ss.sort(); var poly := PackedVector2Array([Vector2(n, H), Vector2(0, H)]); var best := 0.0; var last := -1.0
	for s: float in ss:
		if s - last < 0.002: continue
		last = s; var y := high(t, a + u * clampf(s, 0.001, n - 0.001)) - floor_y; best = maxf(best, y - H); poly.append(Vector2(s, y + 0.004))
	if best < 0.01: return false
	var up := Vector3.UP; var o := Vector3(a.x, floor_y, a.y); var U := Vector3(u.x, 0, u.y); var nn := U.cross(up); var ys := Buf.lines(H, H + best + 0.03, [], most)
	for i in xs.size() - 1: for j in ys.size() - 1:
		for z in Geometry2D.intersect_polygons(PackedVector2Array([Vector2(xs[i], ys[j]), Vector2(xs[i + 1], ys[j]), Vector2(xs[i + 1], ys[j + 1]), Vector2(xs[i], ys[j + 1])]), poly):
			if z.size() < 3 or House.area(z) < 0.00002: continue
			if Geometry2D.is_polygon_clockwise(z): z.reverse()
			var k := b.p.size(); for w in z: b.p.append(o + U * w.x + up * w.y); b.n.append(nn); b.t.append_array([U.x, U.y, U.z, 1.0]); b.uv.append(w)
			for q in range(1, z.size() - 1): b.i.append_array([k, k + q, k + q + 1])
	b.weld(); return true

# ---- skylights: {id, room, x, z, w, l, n (panes), frame}. x and z are the middle on the plan, w runs from left to right and l from the lake to the street
static func hole(k: Dictionary) -> Rect2: var s := Vector2(k.w, k.l); return Rect2(Vector2(k.x, k.z) - s * 0.5, s)
static func fits(t: Dictionary, p: PackedVector2Array, k: Dictionary, others: Array) -> bool:
	var r := hole(k); var g := r.grow(0.14); var c := [g.position, g.end, Vector2(g.position.x, g.end.y), Vector2(g.end.x, g.position.y)]
	if not c.all(func(q): return Geometry2D.is_point_in_polygon(q, p)) or others.any(func(o): return o.id != k.id and hole(o).grow(0.2).intersects(r)): return false
	var by := plane(t, r.get_center()); return by.size() > 0 and c.all(func(q): var o := plane(t, q); return o and (o[0] as Plane).is_equal_approx(by[0]))
## Where one fits, as near as possible to where it was asked for
static func settle(h: Dictionary, n: int, k: Dictionary) -> bool:
	var r := House.room(h, k.room); if r.is_empty(): return false
	var t := roof(h, n, r); if t.is_empty(): return false
	var p: PackedVector2Array = House.outline(h.storeys[n], r).poly; var others: Array = h.storeys[n].get("sky", []); if fits(t, p, k, others): return true
	for d in range(1, 24):
		for a in 16: var m: Dictionary = k.duplicate(); m.x = snappedf(k.x + cos(TAU * a / 16.0) * d * 0.15, 0.01); m.z = snappedf(k.z + sin(TAU * a / 16.0) * d * 0.15, 0.01); if fits(t, p, m, others): k.x = m.x; k.z = m.z; return true
	return false
static func skylight(sh: Shell, t: Dictionary, k: Dictionary, r: Dictionary, slope: Dictionary) -> void:
	var R := hole(k); var pl: Plane = plane(t, R.get_center())[0]; var c := [R.position, Vector2(R.end.x, R.position.y), R.end, Vector2(R.position.x, R.end.y)]; sh.rooms = [r.id, ""]; sh.way = k.id
	var b := Buf.new()
	for i in 4: # its four sides, from the ceiling up to the roof
		var p: Vector2 = c[i]; var q: Vector2 = c[(i + 1) % 4]; var L := p.distance_to(q); var n := Vector3(-(q - p).y, 0, (q - p).x).normalized(); var xs := Buf.lines(0, L, [], 0.12); var m := 8; var at := b.p.size(); var u := Vector3((q - p).x, 0, (q - p).y) / L
		for x in xs: var w := p.lerp(q, x / L); var lo: float = high(slope, w) if slope else t.y; var hi := y_on(pl, w) + 0.02; for j in m + 1: b.p.append(Vector3(w.x, lerpf(lo, hi, float(j) / m), w.y)); b.n.append(n); b.t.append_array([u.x, 0.0, u.z, 1.0]); b.uv.append(Vector2(x, lerpf(lo, hi, float(j) / m)))
		for x in xs.size() - 1: for j in m: var a := at + x * (m + 1) + j; b.i.append_array([a, a + m + 1, a + m + 2, a, a + m + 2, a + 1])
	sh.put(b, k.get("lining", {"f": "satin", "c": "#f3f1ea"}), "sky:" + k.id)
	var X := Vector3(1, -pl.normal.x / pl.normal.y, 0); var Z := Vector3(0, -pl.normal.z / pl.normal.y, 1); var hx := X * float(k.w) * 0.5; var hz := Z * float(k.l) * 0.5; var mid := Vector3(k.x, y_on(pl, Vector2(k.x, k.z)), k.z); var F := Transform3D(Basis(X.normalized(), pl.normal, X.normalized().cross(pl.normal)), mid); var a := hx.length(); var e := hz.length(); var fb := Buf.new(); var w := 0.06
	for q in [[-a - w, -e - w, a + w, -e], [-a - w, e, a + w, e + w], [-a - w, -e, -a, e], [a, -e, a + w, e]]: fb.box(F, Vector3(q[0], -0.06, q[1]), Vector3(q[2], 0.075, q[3]), "xXyYzZ", 0.2)
	var n := clampi(int(k.get("n", 1)), 1, 6); var wide: bool = a >= e
	for i in range(1, n): var s := -1.0 + 2.0 * i / n; fb.box(F, Vector3(a * s - 0.02 if wide else -a, 0.0, -e if wide else e * s - 0.02), Vector3(a * s + 0.02 if wide else a, 0.05, e if wide else e * s + 0.02), "xXyYzZ", 0.2)
	sh.put(fb, {"f": "satin", "c": k.get("frame", "#1f1f1f")}, "sky:" + k.id).set_instance_shader_parameter("outside", 0.0)
	sh._pane(F * Transform3D(Basis(Vector3.RIGHT, -PI / 2), Vector3(0, 0.03, 0)), -a, -e, a, e, 0.0)
	sh.ports.append_array([mid.x, mid.y, mid.z, hx.x, hx.y, hx.z, hz.x, hz.y, hz.z]); sh.links.append({"id": k.id, "a": r.id, "b": "", "c": [mid - hx - hz, mid + hx - hz, mid + hx + hz, mid - hx + hz], "n": -pl.normal, "solid": false}); sh.rooms = [r.id]; sh.way = ""
