class_name Hand extends RefCounted
## Finds what a finger points at, and where a piece of furniture may stand.
var stage: Stage; var outdoors := false # the camera is in the garden: walls, roof and deck are what is tapped
func _init(s: Stage) -> void: stage = s

## What is under the finger: {piece} or {key} with pos and normal. Looks through roofs, ceilings and the backs of walls.
## in_: only what belongs to this room counts. want "surface": walls, floor and ceiling, also behind what hangs on a wall or stands against it.
func pick(o: Vector3, d: Vector3, skip: Piece = null, want := "", in_ := "") -> Dictionary:
	var far := 200.0
	for n in 48: # a door with panes and handles in front of the camera is a dozen hits by itself
		var h := stage.rig.g.ray(o, d, far, -1)
		if h.is_empty(): return {}
		var node: Node = stage.rig.things.get(h.inst); var go := false
		if not node: go = true
		elif node.has_meta("piece"):
			var p: Piece = node.get_meta("piece")
			if not outdoors and place_of(p) in ["wall", "drop"] and p.global_basis.z.dot(d) > 0.0: o = h.pos + d * 0.004; far -= h.t; continue # it hangs on a wall that is looked through from behind
			if p.visible and p != skip and (in_ == "" or p.home == in_) and (want == "" or want == "top" and h.normal.y > 0.7 or want == "surface" and place_of(p) not in ["wall", "drop", "ceil"]): h.piece = p; return h
			if want == "surface" and p.visible and place_of(p) in ["wall", "drop"]: var b := behind(p, h.pos, d); if b: h.key = b; return h
			go = true
		else:
			h.key = node.get_meta("key"); var kind: String = h.key.get_slice(":", 0)
			if outdoors and want == "" and skip == null: if kind in ["roof", "fascia", "soffit", "outside", "deck", "door", "window"]: return h
			if in_ and kind in ["wall", "floor", "ceiling"] and h.key.get_slice(":", 1) != in_ or want in ["", "surface"] and not (node as Node3D).is_visible_in_tree(): go = true # what is taken away for the camera is not in the way of the finger either
			elif kind == "wall" and stage.shell.walls.has(h.key): go = stage.shell.walls[h.key].n.dot(d) > 0
			elif kind == "ceiling": go = d.y < 0
			elif kind != "floor": go = true # frames, doors, archways, roofs: a finger goes through them
			if not go and (want in ["", "surface"] or want == kind or want == "top" and kind == "floor"): return h
			go = true
		if go: o = h.pos + d * 0.004; far -= h.t
	return {}

func behind(p: Piece, o: Vector3, d: Vector3) -> String: # the wall it hangs on: too close behind it for a ray of its own
	for w in stage.shell.walls.values():
		if w.key.get_slice(":", 1) != p.home or w.n.dot(p.global_basis.z.normalized()) < 0.9 or w.n.dot(d) > -0.01: continue
		var t: float = (w.a - o).dot(w.n) / d.dot(w.n); var q: Vector3 = o + d * t - w.a; if t > -0.05 and t < 1.5 and q.dot(w.u) > -0.02 and q.dot(w.u) < w.len + 0.02: return w.key
	return ""
func place_of(p: Piece) -> String: return p.info.place
var on := -1.0 # the floor somebody walks on; below 0: the floor of the room being worked on
func level() -> float: return on if on >= 0.0 else stage.room.get("y", 0.0)
func room_at(q: Vector2) -> Dictionary:
	var best := {}; var bd := 1e9
	for s in stage.shell.shape:
		if absf(s.y - level()) > 0.1: continue
		if Geometry2D.is_point_in_polygon(q, s.poly): return s
		var d: float = q.distance_to((s.lo + s.hi) * 0.5)
		if d < bd: bd = d; best = s
	return best
static func half(box: AABB, rot: float, n: Vector2) -> float: # how far the piece reaches from its origin against direction n
	var x := Vector2(cos(rot), -sin(rot)); var z := Vector2(sin(rot), cos(rot)); var m := 1e9
	for c in [Vector2(box.position.x, box.position.z), Vector2(box.end.x, box.position.z), Vector2(box.position.x, box.end.z), Vector2(box.end.x, box.end.z)]: m = minf(m, (x * c.x + z * c.y).dot(n))
	return -m
## In the garden: clear of the house, in line with what it comes close to, on the lawn or on a deck
func garden(p: Piece, q: Vector2, rot: float) -> Dictionary:
	var ground: bool = p.info.get("kind", "") == "ground" or p.it.key == "y_pool"; var pit: bool = p.it.key == "y_pool"; var x := Vector2(cos(rot), -sin(rot)); var z := Vector2(sin(rot), cos(rot))
	for o: Piece in stage.pieces.values(): # edges meet edges
		if o == p or o.info.get("place", "") != "yard" or absf(sin(2.0 * (o.rotation.y - rot))) > 0.02 or o.it.key in ["y_plant", "y_tree", "y_pot"]: continue
		var c := Vector2(o.position.x, o.position.z); for a: Vector2 in [x, z]:
			var side := a.orthogonal(); if absf((q - c).dot(side)) > half(o.box, o.rotation.y, side) + half(p.box, rot, side) + 0.1: continue
			var far: float = (q - c).dot(a); for t in [half(o.box, o.rotation.y, -a) + half(p.box, rot, a), -half(o.box, o.rotation.y, a) - half(p.box, rot, -a), half(o.box, o.rotation.y, -a) - half(p.box, rot, -a), -half(o.box, o.rotation.y, a) + half(p.box, rot, a)]: if absf(far - t) < 0.14: q += a * (t - far); break
	var no: Array = stage.shell.shape.filter(func(s): return s.y < 0.5).map(func(s): return Rect2(s.lo, s.hi - s.lo).grow(0.13)) + (stage.shell.deck_at if pit else [])
	var e := Vector2(half(p.box, rot, Vector2.LEFT), half(p.box, rot, Vector2.UP)); var a := Vector2(half(p.box, rot, Vector2.RIGHT), half(p.box, rot, Vector2.DOWN)); if pit: e += Vector2.ONE * 0.3; a += Vector2.ONE * 0.3
	var free := func(v: Vector2) -> bool: return not no.any(func(r: Rect2): return r.grow(-0.005).intersects(Rect2(v - a, a + e)))
	if not free.call(q): # the nearest place beside the house: along one edge of a room, or in the corner of two
		var xs := [q.x]; var ys := [q.y]; for r: Rect2 in no: xs.append_array([r.position.x - e.x, r.end.x + a.x]); ys.append_array([r.position.y - e.y, r.end.y + a.y])
		var best := q; var bd := 1e9
		for vx in xs: for vy in ys: var v := Vector2(vx, vy); if q.distance_to(v) < bd and free.call(v): bd = q.distance_to(v); best = v
		q = best
	var l: Rect2 = stage.shell.level.grow(-0.6) if stage.shell.level.size.x > 24.0 else stage.shell.level.grow(5.0); q = q.clamp(l.position, l.end); var y := -0.3; var on := ""
	if not ground:
		y = stage.outside(q, p, true)
		for o: Piece in stage.pieces.values(): if o != p and o.it.key == "y_deck": var t: Vector3 = o.transform.affine_inverse() * Vector3(q.x, 0, q.y); if absf(t.x) < float(o.it.w) * 0.5 and absf(t.z) < float(o.it.d) * 0.5: on = o.it.id
	return {"pos": Vector3(q.x, y, q.y), "rot": rot, "room": "", "on": on}
func shape_of(id: String) -> Dictionary:
	for s in stage.shell.shape: if s.id == id: return s
	return {}
func home_of(p: Piece) -> Dictionary: var s := shape_of(p.home); return s if s else stage.room ## the room a piece stands in, or else the one being worked on
static func inside(s: Dictionary, q: Vector2) -> Vector2: # the nearest place inside a room
	if Geometry2D.is_point_in_polygon(q, s.poly): return q
	var best := q; var bd := 1e9
	for e in s.edges: var c := Geometry2D.get_closest_point_to_segment(q, e.a, e.b); if q.distance_to(c) < bd: bd = q.distance_to(c); best = c
	return best
static func _corners(box: AABB, rot: float, q: Vector2, less: float) -> PackedVector2Array:
	var x := Vector2(cos(rot), -sin(rot)); var z := Vector2(sin(rot), cos(rot)); var a := Vector2(box.position.x + less, box.position.z + less); var b := Vector2(box.end.x - less, box.end.z - less)
	return PackedVector2Array([q + x * a.x + z * a.y, q + x * b.x + z * a.y, q + x * b.x + z * b.y, q + x * a.x + z * b.y])
static func fits(s: Dictionary, box: AABB, rot: float, q: Vector2, less := 0.004) -> bool: # is all of it inside the room, round every corner?
	for part in Geometry2D.clip_polygons(_corners(box, rot, q, less), s.poly): if absf(Draft.signed(part)) > 0.0002: return false
	return true
## The nearest place to q where a piece turned like this is wholly inside a room of any shape: {} if there is none.
static func spot(s: Dictionary, box: AABB, rot: float, q: Vector2, gap: float) -> Dictionary:
	if fits(s, box, rot, q, 0.004 - gap): return {"at": q}
	var lines := []; var n: int = s.edges.size() # where it would just touch a wall, or a corner that sticks out
	for e in s.edges: var u: Vector2 = (e.b - e.a).normalized(); var m := Vector2(-u.y, u.x); lines.append([m, (e.a as Vector2).dot(m) + half(box, rot, m) + gap])
	if absf(sin(2.0 * rot)) > 0.01 or s.edges.any(func(e): var u: Vector2 = (e.b - e.a).normalized(); return absf(u.x * u.y) > 0.01):
		for m: Vector2 in [Vector2(cos(rot), -sin(rot)), Vector2(-cos(rot), sin(rot)), Vector2(sin(rot), cos(rot)), Vector2(-sin(rot), -cos(rot))]:
			for i in n: var a: Vector2 = s.edges[i].a; var b: Vector2 = s.edges[i].b; var before: Vector2 = s.edges[(i + n - 1) % n].a; if (a - before).cross(b - a) < -0.0001: lines.append([m, a.dot(m) - half(box, rot, -m) - gap])
	var at := []
	for i in lines.size():
		var m: Vector2 = lines[i][0]; var c: float = lines[i][1]; at.append(q + m * (c - q.dot(m)))
		for k in range(i + 1, lines.size()): var v: Vector2 = lines[k][0]; var x := m.cross(v); if absf(x) > 0.02: var d: float = lines[k][1]; at.append(Vector2(c * v.y - d * m.y, d * m.x - c * v.x) / x)
	at.sort_custom(func(a, b): return q.distance_squared_to(a) < q.distance_squared_to(b))
	for a in at: if fits(s, box, rot, a, 0.004 - gap * 0.9): return {"at": a}
	return {}
## The same, less strict where it only just goes in
static func room_in(s: Dictionary, box: AABB, rot: float, q: Vector2, gap: float) -> Dictionary:
	q = inside(s, q); var r := spot(s, box, rot, q, gap); return r if r else spot(s, box, rot, q, -0.03)
## A rug lies where the finger is. Where it is too big for that part of the room it turns, and then becomes smaller.
func rug(p: Piece, s: Dictionary, q: Vector2, rot: float) -> Dictionary:
	var own := float(p.it.get("s", 1.0)); q = inside(s, q); var k := 1.0
	while own * k > 0.3:
		var box := AABB(p.raw.position * own * k, p.raw.size * own * k)
		for r: float in [rot, wrapf(rot + PI * 0.5, -PI, PI)]:
			var g := spot(s, box, r, q, 0.01); if g.is_empty() or not Geometry2D.is_point_in_polygon(q, _corners(box, r, g.at, -0.03)): continue
			return {"pos": Vector3(g.at.x, s.y + 0.002, g.at.y), "rot": r, "room": s.id, "s": own if k == 1.0 else floorf(own * k * 100.0) / 100.0}
		k *= 0.93
	return {"none": true, "pos": p.position, "rot": rot}
## Keeps a piece on the floor inside its room (in_: another one); big pieces turn their back to a wall they come close to. "none" in the answer: there is no room for it.
func stand(p: Piece, q: Vector2, rot: float, turn: bool, in_ := {}) -> Dictionary:
	if p.info.place == "yard" or outdoors: return garden(p, q, rot)
	var s: Dictionary = in_ if in_ else home_of(p); q = inside(s, q)
	if p.info.get("kind") == "rug" and not Craft.INFO.has(p.it.key): return rug(p, s, q, rot)
	var flat: bool = p.info.place == "rug"
	if turn and p.info.get("kind") in ["sofa", "storage", "bed"] :
		var bd := 0.42; var n0 := Vector2.ZERO
		for e in s.edges: var u: Vector2 = (e.b - e.a).normalized(); var n := Vector2(-u.y, u.x); var d := (q - e.a as Vector2).dot(n) - p.box.size.z * 0.5; if d < bd and d > -p.box.size.z * 0.5 - 0.01 and (q - e.a as Vector2).dot(u) > 0 and (q - e.a as Vector2).dot(u) < e.len: bd = d; n0 = n
		if n0 != Vector2.ZERO: rot = atan2(n0.x, n0.y)
	var g := room_in(s, p.box, rot, q, 0.0 if flat else 0.012)
	if g.is_empty(): rot = wrapf(rot + PI * 0.5, -PI, PI); g = room_in(s, p.box, rot, q, 0.0 if flat else 0.012)
	if g.is_empty(): return {"none": true, "pos": p.position, "rot": wrapf(rot - PI * 0.5, -PI, PI)}
	q = g.at
	if not flat: for e in s.edges: # what comes close to a wall goes up against it
		var u: Vector2 = (e.b - e.a).normalized(); var n := Vector2(-u.y, u.x); var d := (q - e.a as Vector2).dot(n) - half(p.box, rot, n) - 0.012; var x := (q - e.a as Vector2).dot(u)
		if d > 0.0 and d < 0.10 and x > 0.0 and x < e.len and fits(s, p.box, rot, q - n * d): q -= n * d
	return {"pos": Vector3(q.x, s.y + (0.002 if flat else 0.0), q.y), "rot": rot, "room": s.id}
## Kitchen runs click together: end to end on one wall, up against the run round the corner, and in line above the worktop
func _meet(p: Piece, w: Dictionary, x: float, y: float) -> Vector2:
	var half_w := Kitchen.total(p.it.get("units", p.info.set.units)) * 0.5; var tall: float = p.box.size.y; var lo := 0.0; var hi: float = w.len; var best := 0.16; var to := x
	if p.it.key == "k_wall" and absf(y - 1.45) < 0.14: y = 1.45
	for q: Piece in stage.pieces.values():
		if q == p or q.info.get("kind") != "kitchen" or q.it.key == "k_island" or absf(q.position.y - w.a.y) > 2.7: continue
		var r: Vector3 = q.position - w.a; var qh := Kitchen.total(q.it.units) * 0.5; var level: bool = y < r.y + q.box.end.y - 0.35 and r.y < y + tall - 0.35; var along: float = r.dot(w.u); var off: float = r.dot(w.n)
		if q.transform.basis.z.dot(w.n) > 0.9 and absf(off) < 0.2: # the same wall
			for e in [along + qh + half_w, along - qh - half_w, along - qh + half_w, along + qh - half_w] if not level else [along + qh + half_w, along - qh - half_w]: if absf(e - x) < best: best = absf(e - x); to = e
			if level and absf(along - x) < qh + half_w - 0.02 and best >= 0.16: to = along + (qh + half_w) * (1.0 if x > along else -1.0); best = 0.1
			if p.it.key == "k_wall" and q.it.key == "k_wall" and absf(r.y - y) < 0.12: y = r.y
		elif level and absf(q.transform.basis.z.dot(w.u)) > 0.9 and off - qh < 0.35 and off + qh > 0.0: # round a corner
			var deep: float = float(q.it.d) + 0.022
			if along < w.len * 0.5: lo = maxf(lo, along + deep)
			else: hi = minf(hi, along - deep)
	if absf(lo + half_w - to) < 0.16: to = lo + half_w
	elif absf(hi - half_w - to) < 0.16: to = hi - half_w
	return Vector2(clampf(to, lo + half_w, maxf(lo + half_w, hi - half_w)), y)
## The stretch of wall a run could fill without touching its neighbours, measured along the wall w
func room_for(p: Piece, w: Dictionary) -> Array:
	var x: float = (p.position - w.a).dot(w.u); var y: float = p.position.y - w.a.y; var lo := 0.0; var hi: float = w.len; var tall: float = p.box.size.y
	for q: Piece in stage.pieces.values():
		if q == p or q.info.get("kind") != "kitchen" or q.it.key == "k_island": continue
		var r: Vector3 = q.position - w.a; var qh := Kitchen.total(q.it.units) * 0.5; if not (y < r.y + q.box.end.y - 0.35 and r.y < y + tall - 0.35): continue
		var along: float = r.dot(w.u); var off: float = r.dot(w.n); var reach := qh
		if q.transform.basis.z.dot(w.n) > 0.9 and absf(off) < 0.2: pass
		elif absf(q.transform.basis.z.dot(w.u)) > 0.9 and off - qh < 0.35 and off + qh > 0.0: reach = float(q.it.d) + 0.022
		else: continue
		if along < x: lo = maxf(lo, along + reach)
		else: hi = minf(hi, along - reach)
	return [lo, hi]
## The free stretches of a wall for something this deep, between two heights: not across doors or windows, nor where a door opens, nor where other things stand
func gaps(p: Piece, w: Dictionary, low: float, high: float, deep: float) -> Array:
	var o := Planner.spaces(w, low + 0.02, high); var block := [] # [from, to] along the wall
	var a := Vector2(w.a.x, w.a.z); var u := Vector2(w.u.x, w.u.z); var n := Vector2(w.n.x, w.n.z); var band := PackedVector2Array([a + n * 0.04, a + u * w.len + n * 0.04, a + u * w.len + n * deep, a + n * deep])
	var along := func(poly: PackedVector2Array) -> void:
		for q in Geometry2D.intersect_polygons(poly, band):
			var x0 := 1e9; var x1 := -1e9
			for v in q: x0 = minf(x0, (v - a).dot(u)); x1 = maxf(x1, (v - a).dot(u))
			if x1 - x0 > 0.03: block.append([x0, x1])
	if low < 1.9: for v in stage.shell.walls.values(): if absf(v.a.y - w.a.y) < 0.3 and v.key.get_slice(":", 1) == w.key.get_slice(":", 1): for d in Planner._doorways(v): along.call(d.area)
	for q: Piece in stage.pieces.values():
		if q != p and q.it.key in Blind.ALL and not q.it.key in Blind.FITTED and high - low > 1.2: along.call(Planner._foot(q)); continue # nothing tall in front of a curtain
		if q == p or q.it.get("on", "") or q.info.get("kind") == "rug" or q.it.key in Blind.ALL or q.it.key in ["panel", "arch", "downlight"]: continue
		var pl := place_of(q); if pl not in ["floor", "drop"] and not (pl == "wall" and q.info.get("kind") in ["kitchen", "joinery"]): continue
		var y0: float = q.position.y + q.box.position.y - w.a.y; if y0 + q.box.size.y < low + 0.03 or y0 > high - 0.03 or y0 < -1.0: continue
		if not q.info.get("kind") in ["kitchen", "joinery", "storage", "shelf", "dresser", "bath", "laundry"]: continue # a chair can be moved, a cupboard is there to stay
		along.call(Planner._foot(q))
	for b in block:
		var l := []
		for q in o:
			if b[0] > q[0]: l.append([q[0], minf(q[1], b[0])])
			if b[1] < q[1]: l.append([maxf(q[0], b[1]), q[1]])
		o = l
	return o.filter(func(q): return q[1] - q[0] > 0.2)
## The best stretch for something this wide at x: the one it is in, if it can be made to fit there; else the nearest that can take it. [from, to] or nothing
static func stretch_at(l: Array, x: float, wide: float, least: float) -> Array:
	var best := []; var bd := 1e9
	for q in l:
		var L: float = q[1] - q[0]; if L < least: continue
		var d := maxf(0.0, maxf(q[0] - x, x - q[1])) + maxf(0.0, wide - L) * 0.3; if d < bd: bd = d; best = q
	return best
## On a wall: w is the entry in shell.walls, at the point under the finger
func hang(p: Piece, w: Dictionary, at: Vector3, floor_up: bool) -> Dictionary:
	var x: float = clampf((at - w.a).dot(w.u), -p.box.position.x + 0.01, maxf(-p.box.position.x + 0.01, w.len - p.box.end.x - 0.01)); var y: float = 0.0 if floor_up else clampf(at.y - w.a.y, -p.box.position.y + 0.12, w.h - p.box.end.y - 0.03)
	if p.info.get("kind") == "kitchen": var g := _meet(p, w, x, y); x = g.x; y = g.y
	return {"pos": w.a + w.u * x + Vector3.UP * y + w.n * (0.001 - p.box.position.z if not floor_up else 0.001), "rot": atan2(w.n.x, w.n.z)}
