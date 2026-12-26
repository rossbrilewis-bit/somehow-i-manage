class_name Hand extends RefCounted
## Finds what a finger points at, and where a piece of furniture may stand.
var stage: Stage; var outdoors := false # the camera is in the garden: walls, roof and deck are what is tapped
func _init(s: Stage) -> void: stage = s

## What is under the finger: {piece} or {key} with pos and normal. Looks through roofs, ceilings and the backs of walls.
func pick(o: Vector3, d: Vector3, skip: Piece = null, want := "") -> Dictionary:
	var far := 200.0
	for n in 14:
		var h := stage.rig.g.ray(o, d, far, -1)
		if h.is_empty(): return {}
		var node: Node = stage.rig.things.get(h.inst); var go := false
		if not node: go = true
		elif node.has_meta("piece"):
			var p: Piece = node.get_meta("piece")
			if p.visible and p != skip and want == "" or p.visible and p != skip and want == "top" and h.normal.y > 0.7: h.piece = p; return h
			go = true
		else:
			h.key = node.get_meta("key"); var kind: String = h.key.get_slice(":", 0)
			if outdoors and want == "" and skip == null: if kind in ["roof", "fascia", "soffit", "outside", "deck", "door", "window"]: return h
			if kind == "wall" and stage.shell.walls.has(h.key): go = stage.shell.walls[h.key].n.dot(d) > 0
			elif kind == "ceiling": go = d.y < 0
			elif kind in ["roof", "fascia", "soffit", "outside", "ground", "deck", "trim", "sill", "door", "window", "mould", "dado", "handle"]: go = true
			if not go and (want == "" or want == kind or want == "top" and kind == "floor"): return h
			go = true
		if go: o = h.pos + d * 0.004; far -= h.t
	return {}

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
## Keeps a piece on the floor inside the room; big pieces turn their back to a wall they come close to
func stand(p: Piece, q: Vector2, rot: float, turn: bool) -> Dictionary:
	var s := room_at(q); if s.is_empty(): return {"pos": Vector3(q.x, 0, q.y), "rot": rot}
	var rug: bool = p.info.get("kind") == "rug"
	if turn and p.info.get("kind") in ["sofa", "storage", "bed"] :
		var bd := 0.42; var n0 := Vector2.ZERO
		for e in s.edges: var u: Vector2 = (e.b - e.a).normalized(); var n := Vector2(-u.y, u.x); var d := (q - e.a as Vector2).dot(n) - p.box.size.z * 0.5; if d < bd and (q - e.a as Vector2).dot(u) > 0 and (q - e.a as Vector2).dot(u) < e.len: bd = d; n0 = n
		if n0 != Vector2.ZERO: rot = atan2(n0.x, n0.y)
	for k in 2:
		for e in s.edges:
			var u: Vector2 = (e.b - e.a).normalized(); var n := Vector2(-u.y, u.x); var need := half(p.box, rot, n) + (0.012 if not rug else 0.0); var d := (q - e.a as Vector2).dot(n)
			if d < need or (d < need + 0.10 and not rug): q += n * (need - d)
	return {"pos": Vector3(q.x, s.y + (0.002 if rug else 0.0), q.y), "rot": rot, "room": s.id}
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
## On a wall: w is the entry in shell.walls, at the point under the finger
func hang(p: Piece, w: Dictionary, at: Vector3, floor_up: bool) -> Dictionary:
	var x: float = clampf((at - w.a).dot(w.u), -p.box.position.x + 0.01, maxf(-p.box.position.x + 0.01, w.len - p.box.end.x - 0.01)); var y: float = 0.0 if floor_up else clampf(at.y - w.a.y, -p.box.position.y + 0.12, w.h - p.box.end.y - 0.03)
	if p.info.get("kind") == "kitchen": var g := _meet(p, w, x, y); x = g.x; y = g.y
	return {"pos": w.a + w.u * x + Vector3.UP * y + w.n * (0.001 - p.box.position.z if not floor_up else 0.001), "rot": atan2(w.n.x, w.n.z)}
