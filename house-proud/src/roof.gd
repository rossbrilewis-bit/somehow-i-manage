class_name Roof extends RefCounted
## Roofs for any plan whose corners are square. The plan is cut into the largest rectangles that fit in it, each gets a roof of its own as a solid with
## flat sides, and whatever lies inside another one is cut away. Valleys and hips come out by themselves.

const KINDS := {"flat": "Flat", "mono": "Single slope", "gable": "Gable", "hip": "Hip"}
const THICK := 0.2
## The largest rectangles inside a plan
static func rects(poly: PackedVector2Array) -> Array:
	var xs := []; var zs := []
	for q in poly:
		if not xs.any(func(a): return absf(a - q.x) < 0.02): xs.append(q.x)
		if not zs.any(func(a): return absf(a - q.y) < 0.02): zs.append(q.y)
	xs.sort(); zs.sort(); var nx := xs.size() - 1; var nz := zs.size() - 1; var full := {}; var all: Array[Rect2i] = []
	for i in nx: for j in nz: full[Vector2i(i, j)] = Geometry2D.is_point_in_polygon(Vector2((xs[i] + xs[i + 1]) * 0.5, (zs[j] + zs[j + 1]) * 0.5), poly)
	for i in nx:
		for j in nz:
			for k in range(i, nx):
				for l in range(j, nz):
					var ok := true
					for a in range(i, k + 1): for b in range(j, l + 1): ok = ok and full[Vector2i(a, b)]
					if ok: all.append(Rect2i(i, j, k - i + 1, l - j + 1))
	var o := []
	for r in all: if not all.any(func(q): return q != r and q.encloses(r)): var a := Vector2(xs[r.position.x], zs[r.position.y]); o.append(Rect2(a, Vector2(xs[r.end.x], zs[r.end.y]) - a))
	return o
## The sloping planes over a rectangle, their lower edge at height y. all: the whole plan, for a single slope that runs over everything
static func slopes(r: Rect2, y: float, kind: String, tilt: float, all: Rect2) -> Array[Plane]:
	var o: Array[Plane] = []; var up := func(n: Vector2, q: Vector2) -> Plane: var m := Vector3(n.x * sin(tilt), cos(tilt), n.y * sin(tilt)); return Plane(m, m.dot(Vector3(q.x, y, q.y)))
	match kind:
		"mono": o.append(up.call(Vector2(0, 1), all.end))
		"hip": o.append_array([up.call(Vector2(0, -1), r.position), up.call(Vector2(0, 1), r.end), up.call(Vector2(-1, 0), r.position), up.call(Vector2(1, 0), r.end)])
		"gable": o.append_array([up.call(Vector2(0, -1), r.position), up.call(Vector2(0, 1), r.end)] if r.size.x >= r.size.y else [up.call(Vector2(-1, 0), r.position), up.call(Vector2(1, 0), r.end)])
		_: o.append(Plane(Vector3.UP, y))
	return o
static func sides(r: Rect2, low: float) -> Array[Plane]: return [Plane(Vector3.FORWARD, -r.position.y), Plane(Vector3.BACK, r.end.y), Plane(Vector3.LEFT, -r.position.x), Plane(Vector3.RIGHT, r.end.x), Plane(Vector3.DOWN, -low)]
static func lower(s: Array[Plane], by: float) -> Array[Plane]:
	var o: Array[Plane] = []
	for p in s: o.append(Plane(p.normal, p.d - p.normal.y * by))
	return o

static func cut(poly: PackedVector3Array, p: Plane, keep_in := true) -> PackedVector3Array: # the part of a flat shape below a plane, or above it
	var o := PackedVector3Array(); var s := 1.0 if keep_in else -1.0
	for i in poly.size():
		var a := poly[i]; var b := poly[(i + 1) % poly.size()]; var da := p.distance_to(a) * s; var db := p.distance_to(b) * s
		if da <= 0: o.append(a)
		if (da < 0 and db > 0) or (da > 0 and db < 0): o.append(a.lerp(b, da / (da - db)))
	return o
static func size(poly: PackedVector3Array) -> float:
	var s := Vector3.ZERO
	for i in range(1, poly.size() - 1): s += (poly[i] - poly[0]).cross(poly[i + 1] - poly[0])
	return s.length() * 0.5
static func face(p: Plane, others: Array) -> PackedVector3Array:
	var u := Vector3.UP.cross(p.normal); if u.length() < 0.01: u = Vector3.RIGHT
	u = u.normalized(); var v := p.normal.cross(u); var c := p.normal * p.d; var q := PackedVector3Array([c - u * 99 - v * 99, c + u * 99 - v * 99, c + u * 99 + v * 99, c - u * 99 + v * 99])
	for o: Plane in others: if q.size() > 2: q = cut(q, o)
	return q
static func minus(polys: Array, solid: Array, eps: float) -> Array: # what is left of flat shapes outside a solid
	var o := []
	for poly: PackedVector3Array in polys:
		var rest := poly
		for p: Plane in solid:
			if rest.size() < 3: break
			var q := Plane(p.normal, p.d + eps); var out := cut(rest, q, false); if out.size() > 2 and size(out) > 0.0005: o.append(out)
			rest = cut(rest, q)
	return o
## Every outer face of solids put together: [plane, shape, is it a slope?]. A solid is [slopes, sides].
static func skin(solids: Array) -> Array:
	var o := []
	for i in solids.size():
		var planes: Array = solids[i][0] + solids[i][1]
		for k in planes.size():
			if planes[k].normal.y < -0.9: continue
			var q := face(planes[k], planes.filter(func(p): return p != planes[k])); if q.size() < 3 or size(q) < 0.0005: continue
			var l := [q]
			for j in solids.size(): if j != i and l: l = minus(l, solids[j][0] + solids[j][1], 0.0008 if j < i else -0.0008)
			for x in l: o.append([planes[k], x, k < solids[i][0].size()])
	return o
## Adds a flat shape to a mesh in squares of at most `most`. Its picture runs up the slope.
static func lay(b: Buf, pl: Plane, poly: PackedVector3Array, most: float, back := false) -> void:
	var n := pl.normal; var u := Vector3.UP.cross(n); if u.length() < 0.01: u = Vector3.RIGHT
	u = u.normalized(); var v := n.cross(u); var q := PackedVector2Array(); var lo := Vector2(1e9, 1e9); var hi := -lo; var c := n * pl.d
	for x in poly: var z := Vector2((x - c).dot(u), (x - c).dot(v)); q.append(z); lo = lo.min(z); hi = hi.max(z)
	var nx := maxi(1, ceili((hi.x - lo.x) / most)); var ny := maxi(1, ceili((hi.y - lo.y) / most)); var s := (hi - lo) / Vector2(nx, ny)
	for i in nx:
		for j in ny:
			var a := lo + s * Vector2(i, j); var cell := PackedVector2Array([a, a + Vector2(s.x, 0), a + s, a + Vector2(0, s.y)])
			for z in Geometry2D.intersect_polygons(cell, q):
				if z.size() < 3 or House.area(z) < 0.00005: continue
				if Geometry2D.is_polygon_clockwise(z): z.reverse()
				var at := b.p.size(); var nn := -n if back else n
				for w in z: b.p.append(c + u * w.x + v * w.y); b.n.append(nn); b.t.append_array([u.x, u.y, u.z, 1.0]); b.uv.append(w)
				for k in range(1, z.size() - 1): b.i.append_array([at, at + k + 1, at + k] if back else [at, at + k, at + k + 1])

## The top slopes of a roof, as [rectangle, planes], for whoever wants to know how high it is somewhere
static func tops(poly: PackedVector2Array, y: float, x: Dictionary) -> Dictionary:
	var kind: String = x.get("roof", "flat"); var tilt := 0.0 if kind == "flat" else deg_to_rad(clampf(float(x.get("pitch", 22 if kind != "mono" else 6)), 3.0, 50.0)); var e: float = x.get("eave", 0.6); var thick := THICK if kind != "flat" else 0.28; var rs := rects(poly); var all: Rect2 = rs[0]
	for r in rs: all = all.merge(r)
	return {"flat": kind == "flat", "thick": thick, "solids": rs.map(func(r): return [r.grow(e), slopes(r.grow(e), y + 0.05 + thick - e * tan(tilt), kind, tilt, all.grow(e))])}

## top: the covering. edge: boards along the eaves and up the gables. under: seen from below. wall: the triangles of wall under a gable, down to `sill`
static func build(poly: PackedVector2Array, y: float, x: Dictionary, top: Buf, edge: Buf, under: Buf, wall: Buf, keep := []) -> void: # keep: the storey above stands here, and the roof is cut away round it
	var no := []; for q: Rect2 in keep: no.append(sides(q, y - 2.0) + [Plane(Vector3.UP, y + 9.0)])
	var kind: String = x.get("roof", "flat"); var tilt := 0.0 if kind == "flat" else deg_to_rad(clampf(float(x.get("pitch", 22 if kind != "mono" else 6)), 3.0, 50.0)); var e: float = x.get("eave", 0.6); var thick := THICK if kind != "flat" else 0.28; var rs := rects(poly); var all: Rect2 = rs[0]
	for r in rs: all = all.merge(r)
	var y0: float = y + 0.05 + thick - e * tan(tilt); var big := []; var low := []; var wl := []
	for r: Rect2 in rs:
		var g := r.grow(e); var s := slopes(g, y0, kind, tilt, all.grow(e)); big.append([s, sides(g, y0 - thick)]); low.append(lower(s, thick)); wl.append([lower(s, thick + 0.002), sides(r, y + 0.045)])
	var bare := func(l: Array) -> Array:
		for s in no: l = minus(l, s, 0.0)
		return l
	for f in skin(big):
		if f[2]: for q in bare.call([f[1]]): lay(top, f[0], q, 0.7)
		else:
			var l := [f[1]]
			for k in big.size(): l = minus(l, low[k] + sides(rs[k].grow(e + 0.01), y0 - 9.0), 0.0)
			for q in bare.call(l): lay(edge, f[0], q, 0.5)
	var lows := []
	for k in rs.size(): lows.append([low[k], sides(rs[k].grow(e), y0 - thick * 2.0)])
	for f in skin(lows): if f[2]: for q in bare.call([f[1]]): lay(under, f[0], q, 0.45, true)
	for f in skin(wl): if not f[2]: for q in bare.call([f[1]]): lay(wall, f[0], q, 0.4)
