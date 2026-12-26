class_name House extends RefCounted
## A house as it is saved, and the sums that turn the plan into walls. x runs to the right, z towards the back; the view is at -z.
## Every room is a loop of corners going clockwise as seen from above, with the front at the top.

const V := 1
static func blank() -> Dictionary: return {"v": V, "id": "", "name": "", "created": 0, "edited": 0, "location": "queenstown", "plot": 0, "style": "co", "storeys": [], "exterior": {}, "garden": {}, "items": [], "storage": [], "time": "day", "camera": {}, "wifi": 0}

## The first home: a corner living room with glass towards the lake and the morning sun.
static func starter(style := "co") -> Dictionary:
	var h := blank(); h.id = "h%d_%d" % [int(Time.get_unix_time_from_system()), randi() % 10000]; h.name = "Fernhill House"; h.created = int(Time.get_unix_time_from_system()); h.style = style
	h.storeys = [{"height": 2.75, "corners": {"a": [-3.7, -3.0], "b": [3.7, -3.0], "c": [3.7, 3.0], "d": [-3.7, 3.0]},
		"walls": [{"id": "front", "a": "a", "b": "b", "t": 0.2}, {"id": "right", "a": "b", "b": "c", "t": 0.2}, {"id": "back", "a": "c", "b": "d", "t": 0.2}, {"id": "left", "a": "d", "b": "a", "t": 0.2}],
		"rooms": [{"id": "living", "kind": "living", "name": "Living room", "loop": ["a", "b", "c", "d"], "done": false, "finish": {"floor": {"f": "oakwide"}, "ceiling": {"f": "paint", "c": "#f2f0ea"}, "trim": {"f": "satin", "c": "#f3ede0"}, "skirting": 0.11, "cornice": 0, "walls": {"all": {"f": "paint", "c": "#e4dccb"}}}}],
		"openings": [{"id": "w1", "wall": "front", "at": 3.35, "w": 4.6, "h": 2.4, "sill": 0.0, "type": "slider", "bars": 3, "frame": "#1f1f1f"}, {"id": "w2", "wall": "left", "at": 3.6, "w": 2.6, "h": 2.4, "sill": 0.0, "type": "slider", "bars": 2, "frame": "#1f1f1f"}, {"id": "d1", "wall": "back", "at": 0.95, "w": 0.82, "h": 2.05, "sill": 0.0, "type": "door", "model": "flush", "swing": 1, "frame": "#f2f0ea"}], "stairs": []}]
	h.exterior = {"wall": {"f": "cedar"}, "roof": "flat", "eave": 0.9, "deck": {"f": "deck"}}
	return h

static func corner(st: Dictionary, id: String) -> Vector2: var c: Array = st.corners[id]; return Vector2(c[0], c[1])
static func wall(st: Dictionary, id: String) -> Dictionary:
	for w in st.walls: if w.id == id: return w
	return {}
static func wall_between(st: Dictionary, a: String, b: String) -> Dictionary:
	for w in st.walls: if (w.a == a and w.b == b) or (w.a == b and w.b == a): return w
	return {}
static func room(h: Dictionary, id: String) -> Dictionary:
	for st in h.storeys: for r in st.rooms: if r.id == id: return r
	return {}

## The loop pushed sideways by d[i] at every edge (positive: inwards)
static func inset(p: PackedVector2Array, d: PackedFloat32Array) -> PackedVector2Array:
	var n := p.size(); var o := PackedVector2Array()
	for i in n:
		var a := p[(i + n - 1) % n]; var b := p[i]; var c := p[(i + 1) % n]; var u := (b - a).normalized(); var v := (c - b).normalized(); var nu := Vector2(-u.y, u.x); var nv := Vector2(-v.y, v.x); var p0 := b + nu * d[(i + n - 1) % n]; var p1 := b + nv * d[i]; var x := u.cross(v)
		o.append(p1 if absf(x) < 0.01 else p0 + u * ((p1 - p0).cross(v) / x))
	return o

## Everything needed to build one room: the inner outline and, for each wall, the holes in it
static func outline(st: Dictionary, r: Dictionary) -> Dictionary:
	var p := PackedVector2Array(); var d := PackedFloat32Array(); var ws := []; var n: int = r.loop.size()
	for i in n: p.append(corner(st, r.loop[i])); var w := wall_between(st, r.loop[i], r.loop[(i + 1) % n]); ws.append(w); d.append(w.t * 0.5 if w else 0.0)
	var q := inset(p, d); var edges := []
	for i in n:
		var a := q[i]; var b := q[(i + 1) % n]; var w: Dictionary = ws[i]; var holes := []
		for o in st.openings:
			if not w or o.wall != w.id: continue
			var wa := corner(st, w.a); var c: Vector2 = wa + (corner(st, w.b) - wa).normalized() * float(o.at); var x: float = (c - a).dot((b - a).normalized()); holes.append({"o": o, "rect": Rect2(x - o.w * 0.5, o.sill, o.w, o.h)})
		edges.append({"a": a, "b": b, "wall": w, "holes": holes, "len": a.distance_to(b)})
	return {"poly": q, "edges": edges}

static func area(p: PackedVector2Array) -> float:
	var s := 0.0
	for i in p.size(): s += p[i].cross(p[(i + 1) % p.size()])
	return absf(s) * 0.5
## Is the other side of this wall outdoors?
static func outer(st: Dictionary, w: Dictionary) -> bool:
	var n := 0
	for r in st.rooms: for i in r.loop.size(): var x := wall_between(st, r.loop[i], r.loop[(i + 1) % r.loop.size()]); if x and x.id == w.id: n += 1
	return n < 2
