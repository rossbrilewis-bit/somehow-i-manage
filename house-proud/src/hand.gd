class_name Hand extends RefCounted
## Finds what a finger points at, and where a piece of furniture may stand.
var stage: Stage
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
			if p != skip and want == "" or p != skip and want == "top" and h.normal.y > 0.7: h.piece = p; return h
			go = true
		else:
			h.key = node.get_meta("key"); var kind: String = h.key.get_slice(":", 0)
			if kind == "wall" and stage.shell.walls.has(h.key): go = stage.shell.walls[h.key].n.dot(d) > 0
			elif kind == "ceiling": go = d.y < 0
			elif kind in ["roof", "outside", "ground", "deck", "trim", "door", "window"]: go = true
			if not go and (want == "" or want == kind or want == "top" and kind == "floor"): return h
			go = true
		if go: o = h.pos + d * 0.004; far -= h.t
	return {}

func place_of(p: Piece) -> String: return "drop" if Craft.KINDS.has(p.it.key) else p.info.place
func room_at(q: Vector2) -> Dictionary:
	var best := {}; var bd := 1e9
	for s in stage.shell.shape:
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
## On a wall: w is the entry in shell.walls, at the point under the finger
func hang(p: Piece, w: Dictionary, at: Vector3, floor_up: bool) -> Dictionary:
	var x: float = clampf((at - w.a).dot(w.u), -p.box.position.x + 0.01, maxf(-p.box.position.x + 0.01, w.len - p.box.end.x - 0.01)); var y: float = 0.0 if floor_up else clampf(at.y - w.a.y, -p.box.position.y + 0.12, w.h - p.box.end.y - 0.03)
	return {"pos": w.a + w.u * x + Vector3.UP * y + w.n * (0.001 - p.box.position.z if not floor_up else 0.001), "rot": atan2(w.n.x, w.n.z)}
