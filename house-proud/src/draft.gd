class_name Draft
## Changing the plan of a house: rooms as outlines along the middle of their walls. Every change makes new outlines, and `apply` lays the walls again
## and brings back what was in them: finishes, windows, doors, stairs, lamps and furniture. What no longer fits goes to storage, never away.

static func same(a: float, b: float) -> bool: return absf(a - b) < 0.006
## An outline without corners that lie in a straight line
static func clean(p: PackedVector2Array) -> PackedVector2Array:
	var o := PackedVector2Array(p); var again := true
	while again and o.size() > 2:
		again = false
		for i in o.size():
			var a := o[(i + o.size() - 1) % o.size()]; var b := o[i]; var c := o[(i + 1) % o.size()]
			if b.distance_to(c) < 0.006 or absf((b - a).cross(c - b)) < 0.0005: o.remove_at(i); again = true; break
	return o
static func rooms(st: Dictionary) -> Array:
	return st.rooms.map(func(r): return {"id": r.id, "kind": r.kind, "name": r.name, "poly": clean(PackedVector2Array(r.loop.map(func(c): return House.corner(st, c))))})
static func signed(p: PackedVector2Array) -> float:
	var s := 0.0; for i in p.size(): s += p[i].cross(p[(i + 1) % p.size()])
	return s * 0.5
## Side k of a room: does it run front to back (up)? where is it (c), and from where to where
static func side(r: Dictionary, k: int) -> Dictionary:
	var a: Vector2 = r.poly[k]; var b: Vector2 = r.poly[(k + 1) % r.poly.size()]; var up := absf(a.x - b.x) < absf(a.y - b.y)
	return {"up": up, "c": a.x if up else a.y, "a": minf(a.y, b.y) if up else minf(a.x, b.x), "b": maxf(a.y, b.y) if up else maxf(a.x, b.x)}
## The whole straight line of walls that a piece of wall belongs to
static func whole(l: Array, e: Dictionary) -> Dictionary:
	var o := e.duplicate(); var again := true
	while again:
		again = false
		for r in l: for k in r.poly.size():
			var s := side(r, k); if s.up != o.up or not same(s.c, o.c) or s.a > o.b + 0.01 or s.b < o.a - 0.01: continue
			if s.a < o.a - 0.005 or s.b > o.b + 0.005: o.a = minf(o.a, s.a); o.b = maxf(o.b, s.b); again = true
	return o
## Moves a stretch of wall sideways. Rooms on both sides follow; a wall that carries on past the end gets a corner there.
static func pull(l: Array, e: Dictionary, by: float) -> Array:
	var o := []
	for r in l:
		var p: PackedVector2Array = r.poly; var q := PackedVector2Array(); var n := p.size()
		for k in n:
			var a := p[k]; var b := p[(k + 1) % n]; var s := side(r, k)
			if s.up != e.up or not same(s.c, e.c) or minf(s.b, e.b) - maxf(s.a, e.a) < 0.01: q.append(a); q.append(b); continue
			var at := func(t: float, off: float) -> Vector2: return Vector2(e.c + off, t) if e.up else Vector2(t, e.c + off)
			var ta := a.y if e.up else a.x; var tb := b.y if e.up else b.x; var ca := clampf(ta, e.a, e.b); var cb := clampf(tb, e.a, e.b)
			if not same(ca, ta): q.append(a); q.append(at.call(ca, 0.0))
			q.append(at.call(ca, by)); q.append(at.call(cb, by))
			if not same(cb, tb): q.append(at.call(cb, 0.0)); q.append(b)
		var c: Dictionary = r.duplicate(); c.poly = clean(q); o.append(c)
	return o
## Can it be built? Rooms wide enough to stand in, none on top of another
static func sound(l: Array, was := []) -> bool:
	for i in l.size():
		var p: PackedVector2Array = l[i].poly; if p.size() < 4 or Geometry2D.offset_polygon(p, -0.42).is_empty(): return false
		if Geometry2D.triangulate_polygon(p).is_empty(): return false
		if was and signf(signed(p)) != signf(signed(was[i].poly)): return false
		for k in p.size(): if p[k].distance_to(p[(k + 1) % p.size()]) < 0.2: return false
		for k in p.size(): for m in k: # folded back onto itself
			var s := side(l[i], k); var q := side(l[i], m); if s.up == q.up and same(s.c, q.c) and minf(s.b, q.b) - maxf(s.a, q.a) > 0.01: return false
		for j in i:
			for x in Geometry2D.intersect_polygons(p, l[j].poly): if absf(signed(x)) > 0.02: return false
	return true
static func find(l: Array, id: String) -> Dictionary:
	for r in l: if r.id == id: return r
	return {}
static func fresh(h: Dictionary) -> String: # a name no room has
	var n := 1; while not House.room(h, "room%d" % n).is_empty(): n += 1
	return "room%d" % n
static func _like(p: PackedVector2Array, way: float) -> PackedVector2Array:
	var o := clean(p); if signf(signed(o)) != signf(way): o.reverse()
	for i in o.size(): o[i] = o[i].snapped(Vector2(0.01, 0.01))
	return o
## Cuts a room in two across its long side
static func split(l: Array, id: String, new: String) -> Array:
	var r := find(l, id); var p: PackedVector2Array = r.poly; var big := Rect2(); for b: Rect2 in Roof.rects(p): if b.get_area() > big.get_area(): big = b
	var up := big.size.x >= big.size.y; var c: Vector2 = big.get_center().snapped(Vector2(0.1, 0.1)); var parts := []
	for s in [-1.0, 1.0]:
		var half := PackedVector2Array([c + Vector2(0, -99), c + Vector2(0, 99), c + Vector2(s * 99, 99), c + Vector2(s * 99, -99)]) if up else PackedVector2Array([c + Vector2(-99, 0), c + Vector2(99, 0), c + Vector2(99, s * 99), c + Vector2(-99, s * 99)])
		var x := Geometry2D.intersect_polygons(p, half); if x.size() != 1: return []
		parts.append(_like(x[0], signed(p)))
	if absf(signed(parts[1])) > absf(signed(parts[0])): parts.reverse() # the bigger part keeps the name
	var o := l.duplicate(); var a := r.duplicate(); a.poly = parts[0]; o[l.find(r)] = a; o.append({"id": new, "kind": r.kind if r.kind != "ensuite" else "bath", "name": "New room", "poly": parts[1]}); return o if sound(o) else []
static func touch(a: Dictionary, b: Dictionary) -> float: # how much wall two rooms share
	var t := 0.0
	for i in a.poly.size(): for j in b.poly.size(): var s := side(a, i); var q := side(b, j); if s.up == q.up and same(s.c, q.c): t = maxf(t, minf(s.b, q.b) - maxf(s.a, q.a))
	return t
## Takes away the wall between two rooms: the first keeps its name
static func merge(l: Array, a: String, b: String) -> Array:
	var x := find(l, a); var y := find(l, b); if touch(x, y) < 0.6: return []
	var m := Geometry2D.merge_polygons(x.poly, y.poly); if m.size() != 1: return []
	var o := l.duplicate(); var r := x.duplicate(); r.poly = _like(m[0], signed(x.poly)); o[l.find(x)] = r; o.erase(y); return o if sound(o) else []
static func swap(l: Array, a: String, b: String) -> Array:
	var o := l.map(func(r): return r.duplicate())
	find(o, a).poly = find(l, b).poly; find(o, b).poly = find(l, a).poly; return o
## A new room against an outside wall
static func add(l: Array, id: String, k: int, new: String, kind: String, name: String) -> Array:
	var r := find(l, id); var a: Vector2 = r.poly[k]; var b: Vector2 = r.poly[(k + 1) % r.poly.size()]; var u := (b - a).normalized(); var n := Vector2(u.y, -u.x) * signf(signed(r.poly)); var L := a.distance_to(b)
	for w in [L if L < 6.2 else 4.4, minf(L, 4.4), minf(L, 3.0)]:
		for deep in [3.8, 3.0, 2.4]:
			for x in [0.0, L - w, (L - w) * 0.5]:
				var p := a + u * snappedf(x, 0.1); var q := {"id": new, "kind": kind, "name": name, "poly": _like(PackedVector2Array([p, p + u * w, p + u * w + n * deep, p + n * deep]), signed(r.poly))}; var o := l + [q]
				if sound(o): return o
	return []

# ---- building it
static func _dirs(p: PackedVector2Array) -> Array: return range(p.size()).map(func(i): return ((p[(i + 1) % p.size()] - p[i]).normalized() * 2.0).round())
## How far each wall of a room moved, as [old outline, new outline turned so that the same sides have the same numbers], or nothing if it has another shape now
static func _pair(a: PackedVector2Array, b: PackedVector2Array) -> Array:
	if a.size() != b.size(): return []
	var da := _dirs(a); var best := []; var bd := 1e9
	for k in b.size():
		var c := PackedVector2Array(); for i in b.size(): c.append(b[(i + k) % b.size()])
		if _dirs(c) != da: continue
		var s := 0.0; for i in a.size(): s += a[i].distance_to(c[i])
		if s < bd: bd = s; best = [a, c]
	return best
static func _shift(pair: Array, q: Vector2, box: Rect2) -> Vector2: # where a thing at q goes when its walls move: with the wall it stands at
	var o := Vector2.ZERO
	for ax in 2:
		var lo := [-1e9, 0.0]; var hi := [1e9, 0.0]
		for i in pair[0].size():
			var a: Vector2 = pair[0][i]; var b: Vector2 = pair[0][(i + 1) % pair[0].size()]; if absf(a[ax] - b[ax]) > 0.01: continue
			var t := q[1 - ax]; if t < minf(a[1 - ax], b[1 - ax]) - 0.01 or t > maxf(a[1 - ax], b[1 - ax]) + 0.01: continue
			var d: float = pair[1][i][ax] - a[ax]
			if a[ax] <= q[ax] and a[ax] > lo[0]: lo = [a[ax], d]
			if a[ax] > q[ax] and a[ax] < hi[0]: hi = [a[ax], d]
		if same(lo[1], hi[1]): o[ax] = lo[1]
		elif box.position[ax] - lo[0] < 0.6 and box.position[ax] - lo[0] < hi[0] - box.end[ax]: o[ax] = lo[1]
		elif hi[0] - box.end[ax] < 0.6: o[ax] = hi[1]
		elif not same(lo[1], 0.0) and not same(hi[1], 0.0): o[ax] = (lo[1] + hi[1]) * 0.5
	return o
static func _way(st: Dictionary, id: String, w: Dictionary) -> Vector2: # the direction a room goes round this wall
	for r in st.rooms:
		if r.id != id: continue
		for i in r.loop.size():
			var p: String = r.loop[i]; var q: String = r.loop[(i + 1) % r.loop.size()]; if p == w.a and q == w.b or p == w.b and q == w.a: return (House.corner(st, q) - House.corner(st, p)).normalized()
	return Vector2.ZERO
static func _flat(i: Dictionary) -> bool: return Score.info(i).get("place", "") in ["rug", "wall", "ceil", "top"] or (i.key in Blind.ALL or i.key in ["panel", "arch", "b_mat", "b_paper", "b_rail"])
## Lays storey n anew. into: rooms that became part of another one. Returns how many pieces went to storage and how many windows and doors were lost.
static func apply(h: Dictionary, n: int, l: Array, into := {}) -> Dictionary:
	var st: Dictionary = h.storeys[n]; var old := rooms(st); var y := 0.0; for i in n: y += float(h.storeys[i].height) + House.SLAB
	var plan := []
	for r in l:
		var f := []; for q in r.poly: f += [q.x, q.y]
		plan.append([r.id, r.kind, r.name, f])
	var new := House.lay(plan, st.height, st.get("tag", "")); new.stairs = st.get("stairs", []); var away := []; var gone := 0
	for r in new.rooms: # floors, ceilings and the walls that had something of their own
		var was := {}; for q in st.rooms: if q.id == r.id: was = q
		if was.is_empty(): r.finish.walls = {"all": {"f": "paint", "c": "#e4dccb"}}; continue
		for k in was: if k not in ["id", "kind", "name", "loop"]: r[k] = was[k].duplicate(true) if was[k] is Dictionary else was[k]
		var a: Array = House.outline(st, was).edges; var b: Array = House.outline(new, r).edges; r.finish.walls = {"all": was.finish.walls.all.duplicate(true)}
		for e in a:
			if not e.wall or not was.finish.walls.has(e.wall.id): continue
			var u: Vector2 = (e.b - e.a).normalized(); var m: Vector2 = (e.a + e.b) * 0.5; var best := {}; var bd := 1e9
			for q in b: if (q.b - q.a as Vector2).normalized().dot(u) > 0.9: var d := Geometry2D.get_closest_point_to_segment(m, q.a, q.b).distance_to(m); if d < bd: bd = d; best = q
			if best: r.finish.walls[best.wall.id] = was.finish.walls[e.wall.id].duplicate(true)
	var hung := [] # curtains go with their window
	for o in st.openings:
		var w := House.wall(st, o.wall); var s := House.sides(st, w); if s.is_empty(): continue
		var a: String = into.get(s[0], s[0]); var b: String = into.get(s[1], s[1]) if s.size() > 1 else ""; var u := _way(st, s[0], w); var c: Vector2 = House.corner(st, w.a) + (House.corner(st, w.b) - House.corner(st, w.a)).normalized() * float(o.at); var best := {}; var bd := 1e9; var put := Vector2.ZERO
		if a != b: for q in new.walls:
			var z := House.sides(new, q); if not a in z or (b and not b in z) or (not b and z.size() > 1) or _way(new, a, q).dot(u) < 0.9: continue
			var p := Geometry2D.get_closest_point_to_segment(c, House.corner(new, q.a), House.corner(new, q.b)); var d := p.distance_to(c) + (3.0 if House.long(new, q) < float(o.w) + 0.3 else 0.0); if d < bd: bd = d; best = q; put = p
		if best.is_empty(): gone += 1; continue
		var x: Dictionary = o.duplicate(true); x.wall = best.id; x.at = put.distance_to(House.corner(new, best.a)); if (House.corner(new, best.b) - House.corner(new, best.a)).dot(House.corner(st, w.b) - House.corner(st, w.a)) < 0 and x.has("swing"): x.swing = -int(x.swing)
		if not House.settle(new, x) or x.w < float(o.w) * 0.6 and not x.get("full", 0): gone += 1; continue
		new.openings.append(x); hung.append([c, float(o.w), _place(new, x) - c])
	h.storeys[n] = new; new["sky"] = []; for k in st.get("sky", []): var c_: Dictionary = k.duplicate(true); c_.room = into.get(k.room, k.room); if Vault.settle(h, n, c_): new.sky.append(c_)
	var spot := {}; var move := {}
	for i in h.items.duplicate():
		if absf(House.level(h, i) - y) > 0.1: continue
		var q := Vector2(i.pos[0], i.pos[2]); var home := ""; for r in old: if r.id == i.get("room", ""): home = r.id
		if home == "":
			for r in old: if Geometry2D.is_point_in_polygon(q, r.poly): home = r.id
		if home == "": continue
		var a := find(old, home); home = into.get(home, home); var b := find(l, home)
		if b.is_empty(): away.append(i); continue
		var changed: bool = a.poly != b.poly
		if i.key == "downlight" and changed: spot[home] = i; h.items.erase(i); continue
		if not changed: continue
		var by := Vector2.ZERO; var pair := _pair(a.poly, b.poly); var sill := false
		if i.key in Blind.ALL: for w in hung: if (w[0] as Vector2).distance_to(q) < w[1] * 0.5 + 0.75: by = w[2]; sill = true; break
		if not sill and pair: by = _shift(pair, q, Auto.foot(i) if not _flat(i) or i.key in Blind.ALL else Rect2(q, Vector2.ZERO))
		move[i.id] = by; i.room = home
		if not pair: for r in l: if Geometry2D.is_point_in_polygon(q, r.poly): i.room = r.id
	for i in h.items: # what stands on something goes where that goes
		var top: Dictionary = i; for k in 4: if top.get("on", "") != "": var up: Array = h.items.filter(func(z): return z.id == top.on); if up: top = up[0]
		var by: Vector2 = move.get(top.id, Vector2.ZERO); if by != Vector2.ZERO: i.pos[0] = snappedf(i.pos[0] + by.x, 0.001); i.pos[2] = snappedf(i.pos[2] + by.y, 0.001)
		if move.has(top.id) and top != i: i.room = top.room
	for id in spot: var c: int = h.items.size(); Homes.spots(h, House.room(h, id)); for i in range(c, h.items.size()): _name(h, h.items[i], i); for k in spot[id]: if k not in ["id", "pos", "room", "key"]: h.items[i][k] = spot[id][k]
	for r in new.rooms: # does everything still fit?
		var p: PackedVector2Array = House.outline(new, r).poly; var set_: Array = h.items.filter(func(i): return i.get("room", "") == r.id and i.key != "downlight" and not i.has("on") and i not in away); var solid := []
		if set_.any(func(i): return move.has(i.id)):
			for i in set_:
				if _flat(i) or House.over(h, i) > 0.5:
					if not Score._in(i, p): away.append(i)
					continue
				var f := Auto.foot(i).grow(-0.05); if f.size.x > 0 and f.size.y > 0 and [f.position, f.end, Vector2(f.position.x, f.end.y), Vector2(f.end.x, f.position.y)].any(func(c): return not Geometry2D.is_point_in_polygon(c, p)): away.append(i); continue
				if move.has(i.id): solid.append([i, Auto.foot(i)])
			solid.sort_custom(func(a, b): return a[1].get_area() > b[1].get_area()); var kept := []
			for s in solid:
				var bad := false; for k in kept: var z: Rect2 = s[1].intersection(k[1]); if z.get_area() > 0.12 and z.get_area() > _before(s[0], k[0], move) + 0.06: bad = true
				if bad: away.append(s[0])
				else: kept.append(s)
	var last := -1; while last != away.size(): last = away.size(); var ids := away.map(func(i): return i.id); for i in h.items: if i.get("on", "") in ids and i not in away: away.append(i)
	for i in away:
		h.items.erase(i); if (i.key in Blind.ALL or i.key in ["downlight"]): continue
		i.erase("on"); h.storage.append(i)
	return {"away": away.filter(func(i): return (i.key not in Blind.ALL and i.key not in ["downlight"])).size(), "gone": gone}
static func _name(h: Dictionary, i: Dictionary, n: int) -> void: # spots names lamps by counting; a house that has lost pieces may have that name already
	var k := n; while h.items.any(func(q): return q != i and q.id == "i%d" % k) or h.items.any(func(q): return not is_same(q, i) and q.id == "i%d" % k): k += 1
	i.id = "i%d" % k
static func _before(a: Dictionary, b: Dictionary, move: Dictionary) -> float:
	var f := Auto.foot(a); f.position -= move.get(a.id, Vector2.ZERO); var g := Auto.foot(b); g.position -= move.get(b.id, Vector2.ZERO); return f.intersection(g).get_area()
static func _place(st: Dictionary, o: Dictionary) -> Vector2: var w := House.wall(st, o.wall); var a := House.corner(st, w.a); return a + (House.corner(st, w.b) - a).normalized() * float(o.at)

# ---- what is wrong with it
static func faults(h: Dictionary) -> Array: # [words, room]
	var o := []; var next := {}; var light := {}
	for st in h.storeys: for d in st.openings:
		var s := House.sides(st, House.wall(st, d.wall)); if s.is_empty(): continue
		if d.type != "door" and s.size() == 1: light[s[0]] = 1
		if d.type == "door" or d.sill < 0.05 and d.type != "picture": var b: String = s[1] if s.size() > 1 else "" if st == h.storeys[0] else s[0]; next.get_or_add(s[0], []).append(b); next.get_or_add(b, []).append(s[0])
	for n in h.storeys.size() - 1: for s in h.storeys[n].get("stairs", []):
		var st: Dictionary = h.storeys[n]; var f := Stairs.foot(s, st.height).grow(-0.12); var ends := ["", ""]
		for k in 2: for r in h.storeys[n + k].rooms: var p: PackedVector2Array = House.outline(h.storeys[n + k], r).poly; if [f.position, f.end, Vector2(f.position.x, f.end.y), Vector2(f.end.x, f.position.y)].all(func(c): return Geometry2D.is_point_in_polygon(c, p)): ends[k] = r.id
		if ends[0] == "": o.append(["A wall is in the way of the stairs.", ""]); continue
		if ends[1] == "": o.append(["A wall upstairs is in the way of the stairs.", ""]); continue
		next.get_or_add(ends[0], []).append(ends[1]); next.get_or_add(ends[1], []).append(ends[0])
		var z := Stairs.shape(s, st.height); var t := Stairs.frame(s, z); var q := t * Vector3(z.W * (0.25 if z.u else 0.5), 0, -0.45); var free := Geometry2D.is_point_in_polygon(Vector2(q.x, q.z), House.outline(st, House.room(h, ends[0])).poly)
		if not free or h.items.any(func(i): return i.get("room", "") == ends[0] and not _flat(i) and House.over(h, i) < 0.4 and Auto.foot(i).grow(0.1).has_point(Vector2(q.x, q.z))): o.append(["The foot of the stairs is blocked.", ends[0]])
	var seen := {"": 1}; var go := [""]
	while go:
		for z in next.get(go.pop_back(), []): if not seen.has(z): seen[z] = 1; go.append(z)
	if seen.size() == 1: o.append(["The house needs a front door.", ""])
	for st in h.storeys: for r in st.rooms:
		var p: PackedVector2Array = House.outline(st, r).poly
		if seen.size() > 1 and not seen.has(r.id): o.append(["There is no way into the %s." % str(r.name).to_lower(), r.id])
		if r.kind == "hall" and _narrow(p) < 0.9: o.append(["The %s is only %d cm wide in places." % [str(r.name).to_lower(), roundi(_narrow(p) * 100)], r.id])
		if r.kind in ["living", "kitchen", "bedroom", "study"] and not light.has(r.id): o.append(["The %s has no window." % str(r.name).to_lower(), r.id])
	for n in range(1, h.storeys.size()):
		var low := rooms(h.storeys[n - 1])
		for r in rooms(h.storeys[n]):
			var left := [r.poly]; for q in low: var nl := []; for p in left: nl += Geometry2D.clip_polygons(p, Geometry2D.offset_polygon(q.poly, 0.02)[0]); left = nl
			var a := 0.0; for p in left: a += signed(p) * signf(signed(r.poly))
			if absf(a) > 1.5: o.append(["Part of the %s has nothing under it." % str(r.name).to_lower(), r.id])
	return o
static func _narrow(p: PackedVector2Array) -> float: # the narrowest way through
	var best := 99.0
	for i in p.size(): for j in i:
		var a := p[i]; var b := p[(i + 1) % p.size()]; var c := p[j]; var d := p[(j + 1) % p.size()]; var u := (b - a).normalized(); if u.dot((d - c).normalized()) > -0.9: continue
		var t := minf(maxf((c - a).dot(u), (d - a).dot(u)), a.distance_to(b)) - maxf(minf((c - a).dot(u), (d - a).dot(u)), 0.0); if t > 0.3: best = minf(best, absf((c - a).cross(u)))
	return best

# ---- doors, windows and stairs
static func outside(l: Array, id: String, k: int, q: Vector2) -> bool: # is it open air on the other side of this wall?
	var r := find(l, id); if r.is_empty() or k >= r.poly.size(): return false
	var a: Vector2 = r.poly[k]; var b: Vector2 = r.poly[(k + 1) % r.poly.size()]; var u := (b - a).normalized(); var n := Vector2(u.y, -u.x) * signf(signed(r.poly)); return not l.any(func(o): return Geometry2D.is_point_in_polygon(q + n * 0.3, o.poly))
static func hole(h: Dictionary, n: int, id: String, q: Vector2, kind: String) -> bool: # a new door or window near a place on a wall of a room
	var st: Dictionary = h.storeys[n]; var best := {}; var bd := 1e9; var way := House.room(h, id)
	for w in st.walls:
		var z := House.sides(st, w); if id not in z or kind == "window" and z.size() > 1: continue
		var d := Geometry2D.get_closest_point_to_segment(q, House.corner(st, w.a), House.corner(st, w.b)).distance_to(q); if d < bd: bd = d; best = w
	if best.is_empty(): return false
	var like := {}; for s in h.storeys: for x in s.openings: if (x.type == "door") == (kind == "door") and x.get("model", "") not in ["garage", "gap", "plank", "pair"] and (kind == "door" or x.type in ["casement", "sash", "picture"]) and House.sides(s, House.wall(s, x.wall)).size() == (2 if kind == "door" else 1): like = x
	var o := {"id": "", "wall": best.id, "at": Geometry2D.get_closest_point_to_segment(q, House.corner(st, best.a), House.corner(st, best.b)).distance_to(House.corner(st, best.a)), "type": "door", "w": 0.82, "h": 2.05, "sill": 0.0, "frame": "#f2f0ea", "model": "flush", "swing": 1} if kind == "door" else {"id": "", "wall": best.id, "at": 0.0, "type": "casement", "w": 1.4, "h": 1.3, "sill": 0.9, "frame": "#1f1f1f"}
	o.at = Geometry2D.get_closest_point_to_segment(q, House.corner(st, best.a), House.corner(st, best.b)).distance_to(House.corner(st, best.a))
	for k in ["type", "model", "frame", "h", "sill"]: if like.has(k): o[k] = like[k]
	if way.kind in ["bath", "ensuite"] and kind == "window": o.merge({"type": "awning", "w": 0.9, "h": 0.6, "sill": 1.55}, true)
	var c := 0; while st.openings.any(func(x): return x.id == "%sn%d" % [st.get("tag", ""), c]): c += 1
	o.id = "%sn%d" % [st.get("tag", ""), c]; var wide: float = o.w; House.panes(o); if not House.settle(st, o) or o.w < wide * 0.7: return false
	st.openings.append(o); return true
static func door(h: Dictionary, n: int, a: String, b: String) -> bool: # a door somewhere between two rooms
	var st: Dictionary = h.storeys[n]; var best := {}; var long := 1.0
	for w in st.walls: var z := House.sides(st, w); if a in z and b in z and House.long(st, w) > long: long = House.long(st, w); best = w
	if best.is_empty(): return false
	for f in [0.2, 0.5, 0.8, 0.35, 0.65]: if hole(h, n, a, House.corner(st, best.a).lerp(House.corner(st, best.b), f), "door"): return true
	return false
static func window(h: Dictionary, n: int, a: String) -> bool:
	var st: Dictionary = h.storeys[n]; var best := {}; var long := 1.2; if House.room(h, a).kind == "garage": return false
	for w in st.walls: if House.sides(st, w) == [a] and House.long(st, w) > long: long = House.long(st, w); best = w
	return best and hole(h, n, a, (House.corner(st, best.a) + House.corner(st, best.b)) * 0.5, "window")
static func stands(h: Dictionary, s: Dictionary) -> bool: # is there a room below and one above that hold the whole of the stairs?
	var f := Stairs.foot(s, h.storeys[0].height).grow(-0.12); var c := [f.position, f.end, Vector2(f.position.x, f.end.y), Vector2(f.end.x, f.position.y)]
	return range(2).all(func(n): return h.storeys[n].rooms.any(func(r): var p: PackedVector2Array = House.outline(h.storeys[n], r).poly; return c.all(func(q): return Geometry2D.is_point_in_polygon(q, p))))
static func make_way(h: Dictionary) -> int: # what stood where the stairs are now goes to storage
	var n := 0; var up := float(h.storeys[0].height) + House.SLAB
	for s in h.storeys[0].get("stairs", []):
		var f := Stairs.foot(s, h.storeys[0].height).grow(-0.05); var g := Stairs.hole(s, h.storeys[0].height)
		for i in h.items.duplicate():
			var y := House.level(h, i); var lamp: bool = i.key == "downlight"; if lamp and (y > 0.1 or not g.grow(0.1).has_point(Vector2(i.pos[0], i.pos[2]))): continue
			if not lamp and not (Auto.foot(i).intersects(f if y < 0.1 else g) and (y > 0.1 or House.over(h, i) < 1.9 or f.has_point(Vector2(i.pos[0], i.pos[2])))): continue
			h.items.erase(i); if lamp: continue
			i.erase("on"); h.storage.append(i); n += 1
	return n
