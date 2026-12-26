class_name House extends RefCounted
## A house as it is saved, and the sums that turn the plan into walls. x runs to the right, z towards the back; the view is at -z.
## Every room is a loop of corners going clockwise as seen from above, with the front at the top.

const V := 1
## The same house in words, whether its numbers were just worked out or came back from a file: 3 and 3.0 must not look like a change
static func words(v) -> String: return JSON.stringify(JSON.parse_string(JSON.stringify(v)))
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

## A kitchen and dining room: a window for the sink to look out of, and a slider to the deck
static func kitchen() -> Dictionary:
	var h := starter(); var st: Dictionary = h.storeys[0]; var r: Dictionary = st.rooms[0]; h.name = "Fernhill Kitchen"; r.id = "kitchen"; r.kind = "kitchen"; r.name = "Kitchen and dining"; r.finish.walls.all = {"f": "paint", "c": "#ece6d8"}; r.finish.floor = {"f": "ashboard"}
	st.openings = [{"id": "w1", "wall": "front", "at": 2.45, "w": 3.6, "h": 2.4, "sill": 0.0, "type": "slider", "bars": 3, "frame": "#1f1f1f"}, {"id": "w3", "wall": "front", "at": 5.9, "w": 1.4, "h": 1.25, "sill": 1.02, "type": "picture", "bars": 1, "gx": 1, "gy": 1, "frame": "#1f1f1f"}, {"id": "w2", "wall": "left", "at": 3.6, "w": 2.6, "h": 2.4, "sill": 0.0, "type": "slider", "bars": 2, "frame": "#1f1f1f"}, {"id": "d1", "wall": "back", "at": 5.5, "w": 0.86, "h": 2.05, "sill": 0.0, "type": "door", "model": "shaker", "swing": 1, "frame": "#f2f0ea"}]
	h.camera = {"x": 1.83, "y": 0.84, "z": -0.43, "yaw": deg_to_rad(-42), "pitch": deg_to_rad(-9), "dist": 4.2}; return h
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

# ---- windows and doors
static func opening(h: Dictionary, id: String) -> Array: # [the storey, the opening], or nothing
	for st in h.storeys: for o in st.openings: if o.id == id: return [st, o]
	return []
static func long(st: Dictionary, w: Dictionary) -> float: return corner(st, w.a).distance_to(corner(st, w.b))
## Puts an opening where it fits, as near as possible to where it was asked for. False: there is no room for it on that wall.
static func settle(st: Dictionary, o: Dictionary) -> bool:
	var w := wall(st, o.wall); var L := long(st, w); var edge := 0.16; o.w = clampf(o.w, 0.4, L - edge * 2); o.sill = 0.0 if o.type == "door" or o.sill < 0.06 else clampf(o.sill, 0.0, st.height - 0.5); o.h = clampf(o.h, 0.35, st.height - 0.07 - o.sill); var free := [[edge + o.w * 0.5, L - edge - o.w * 0.5]]
	for q in st.openings:
		if q.id == o.id or q.wall != o.wall: continue
		var a: float = q.at - (q.w + o.w) * 0.5 - 0.14; var b: float = q.at + (q.w + o.w) * 0.5 + 0.14; var left := []
		for f in free:
			if b <= f[0] or a >= f[1]: left.append(f); continue
			if a > f[0]: left.append([f[0], a])
			if b < f[1]: left.append([b, f[1]])
		free = left
	var best := 1e9; var to := 0.0
	for f in free: var x := clampf(o.at, f[0], maxf(f[0], f[1])); if absf(x - o.at) < best: best = absf(x - o.at); to = x
	if best > 1e8: return false
	o.at = to; return true
## How many leaves and panes look right at this size
static func panes(o: Dictionary) -> void:
	match o.type:
		"slider": o.bars = clampi(roundi(o.w / 1.45), 2, 6); o.gx = 1; o.gy = 1
		"bifold": o.bars = clampi(roundi(o.w / 0.8), 2, 8); o.gx = 1; o.gy = 1
		"french": o.bars = 2 if o.w < 2.4 else 4; o.gx = 2; o.gy = 5 if o.h > 1.6 else 3
		"casement": o.bars = clampi(roundi(o.w / 0.7), 1, 6); o.gx = 1; o.gy = 1
		"awning": o.bars = clampi(roundi(o.w / 1.2), 1, 5); o.gx = 1; o.gy = 1
		"sash": o.bars = clampi(roundi(o.w / 1.0), 1, 4); o.gx = 2; o.gy = 2
		"steel": o.bars = 1; o.gx = clampi(roundi(o.w / 0.48), 1, 8); o.gy = clampi(roundi(o.h / 0.56), 1, 8)
		"picture": o.bars = clampi(roundi(o.w / 2.6), 1, 4); o.gx = 1; o.gy = 1
