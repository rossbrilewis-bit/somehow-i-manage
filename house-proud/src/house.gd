class_name House extends RefCounted
## A house as it is saved, and the sums that turn the plan into walls. x runs to the right, z towards the back; the view is at -z.
## Every room is a loop of corners going clockwise as seen from above, with the front at the top.

const V := 1
## The same house in words, whether its numbers were just worked out or came back from a file: 3 and 3.0 must not look like a change
static func words(v) -> String: return JSON.stringify(JSON.parse_string(JSON.stringify(v)))
static func blank() -> Dictionary: return {"v": V, "id": "", "name": "", "created": 0, "edited": 0, "location": "queenstown", "sky": "", "plot": 0, "style": "co", "storeys": [], "exterior": {}, "garden": {}, "site": {}, "items": [], "storage": [], "time": "day", "camera": {}, "wifi": 0}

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
	if id == "garden": return Plot.ROOM.duplicate(true)
	for st in h.storeys: for r in st.rooms: if r.id == id: return r
	return {}

const SLAB := 0.3 ## between a ceiling and the floor above it
## The storey a room is on, and how high its floor is
static func floor_of(h: Dictionary, id: String) -> Dictionary:
	for st in h.storeys: for r in st.rooms: if r.id == id: return st
	return h.storeys[0]
static func rooms(h: Dictionary) -> Array:
	var o := []; for st in h.storeys: o.append_array(st.rooms)
	return o
static func base(h: Dictionary, id: String) -> float:
	var y := 0.0
	for st in h.storeys:
		for r in st.rooms: if r.id == id: return y
		y += float(st.height) + SLAB
	return 0.0
static func level(h: Dictionary, i: Dictionary) -> float: # the floor a piece is above
	var y := 0.0; var best := 0.0
	for st in h.storeys:
		if float(i.pos[1]) > y - 0.15: best = y
		y += float(st.height) + SLAB
	return best
static func over(h: Dictionary, i: Dictionary) -> float: return float(i.pos[1]) - level(h, i)

## The loop pushed sideways by d[i] at every edge (positive: inwards)
static func inset(p: PackedVector2Array, d: PackedFloat32Array) -> PackedVector2Array:
	var n := p.size(); var o := PackedVector2Array()
	for i in n:
		var a := p[(i + n - 1) % n]; var b := p[i]; var c := p[(i + 1) % n]; var u := (b - a).normalized(); var v := (c - b).normalized(); var nu := Vector2(-u.y, u.x); var nv := Vector2(-v.y, v.x); var p0 := b + nu * d[(i + n - 1) % n]; var p1 := b + nv * d[i]; var x := u.cross(v)
		o.append(p1 if absf(x) < 0.01 else p0 + u * ((p1 - p0).cross(v) / x))
	return o

## Everything needed to build one room: the inner outline and, for each side, the holes in it. A side can be several walls of the plan in one line,
## where other rooms meet it from behind: to the player it is one wall, with the name of its first part.
static func outline(st: Dictionary, r: Dictionary, way := 1.0) -> Dictionary:
	if r.get("id", "") == "garden": return {"poly": PackedVector2Array(), "edges": []}
	var sides := []; var n: int = r.loop.size()
	for i in n:
		var a := corner(st, r.loop[i]); var b := corner(st, r.loop[(i + 1) % n]); var w := wall_between(st, r.loop[i], r.loop[(i + 1) % n]); var t: float = w.t * 0.5 if w else 0.0; var u := (b - a).normalized()
		if sides and absf(sides[-1].u.cross(u)) < 0.01 and sides[-1].u.dot(u) > 0: sides[-1].b = b; sides[-1].ws.append(w); sides[-1].d = maxf(sides[-1].d, t)
		else: sides.append({"a": a, "b": b, "u": u, "ws": [w], "d": t})
	if sides.size() > 3 and absf(sides[-1].u.cross(sides[0].u)) < 0.01 and sides[-1].u.dot(sides[0].u) > 0: var l: Dictionary = sides.pop_back(); sides[0].a = l.a; sides[0].ws = l.ws + sides[0].ws; sides[0].d = maxf(l.d, sides[0].d)
	var p := PackedVector2Array(); var d := PackedFloat32Array(); var edges := []
	for q in sides: p.append(q.a); d.append(q.d * way)
	var o := inset(p, d); n = sides.size()
	for i in n:
		var a := o[i]; var b := o[(i + 1) % n]; var holes := []; var ws: Array = sides[i].ws
		for w in ws:
			if not w: continue
			for q in st.openings:
				if q.wall != w.id: continue
				var wa := corner(st, w.a); var c: Vector2 = wa + (corner(st, w.b) - wa).normalized() * float(q.at); var x: float = (c - a).dot((b - a).normalized()); var R := Rect2(x - q.w * 0.5, q.sill, q.w, q.h); if q.get("full", 0): var x0 := maxf(0.0, R.position.x) if R.position.x > 0.12 else 0.0; var x1 := R.end.x if R.end.x < a.distance_to(b) - 0.12 else a.distance_to(b); R = Rect2(x0, 0.0, x1 - x0, st.height)
				holes.append({"o": q, "wall": w, "rect": R})
		edges.append({"a": a, "b": b, "wall": ws[0], "walls": ws, "holes": holes, "len": a.distance_to(b), "d": sides[i].d})
	return {"poly": o, "edges": edges}
## The outside of a storey: one ring of corners for every separate building on the plot, going the same way round as the rooms
static func rings(st: Dictionary) -> Array:
	var next := {}; var o := []
	for r in st.rooms: for i in r.loop.size(): var a: String = r.loop[i]; var b: String = r.loop[(i + 1) % r.loop.size()]; var w := wall_between(st, a, b); if w and outer(st, w): next[a] = b
	while next:
		var a: String = next.keys()[0]; var l := []
		while next.has(a): l.append(a); var b: String = next[a]; next.erase(a); a = b
		if l.size() > 2: o.append({"loop": l})
	return o
## The part of a side that is under a point of it (x metres from its start), and how far along that part the point is, as an opening's "at" is measured
static func part(st: Dictionary, e: Dictionary, x: float) -> Array:
	var q: Vector2 = e.a + (e.b - e.a as Vector2).normalized() * x; var best := []; var bd := 1e9
	for w in e.walls:
		if not w: continue
		var a := corner(st, w.a); var b := corner(st, w.b); var L := a.distance_to(b); var at := (q - a).dot((b - a) / L); var off := maxf(0.0, maxf(-at, at - L))
		if off < bd: bd = off; best = [w, clampf(at, 0.0, L)]
	return best

## A storey from a list of rooms, each [id, kind, name, [x, z, x, z, ...]] going clockwise from above. Where one room's corner touches another's side, that side is cut in two, so every wall lies between two corners.
static func lay(rooms: Array, height := 2.7, tag := "") -> Dictionary: # tag: before every name, so that two storeys never share one
	var st := {"tag": tag, "height": height, "corners": {}, "walls": [], "rooms": [], "openings": [], "stairs": []}; var pts := []; var ids := {}; var seen := {}
	var name := func(q: Vector2) -> String:
		var k := tag + "%d_%d" % [roundi(q.x * 100), roundi(q.y * 100)]
		if not ids.has(k): ids[k] = k; st.corners[k] = [snappedf(q.x, 0.01), snappedf(q.y, 0.01)]; pts.append(Vector2(st.corners[k][0], st.corners[k][1]))
		return ids[k]
	for r in rooms: for i in r[3].size() / 2: name.call(Vector2(r[3][i * 2], r[3][i * 2 + 1]))
	for r in rooms:
		var loop := []; var m: int = r[3].size() / 2
		for i in m:
			var a := Vector2(r[3][i * 2], r[3][i * 2 + 1]); var b := Vector2(r[3][(i + 1) % m * 2], r[3][(i + 1) % m * 2 + 1]); var u := (b - a).normalized(); var L := a.distance_to(b); var on := []
			for q: Vector2 in pts: var x := (q - a).dot(u); if x > 0.02 and x < L - 0.02 and absf((q - a).cross(u)) < 0.01: on.append([x, q])
			on.sort_custom(func(p, q): return p[0] < q[0]); loop.append(name.call(a)); for q in on: loop.append(name.call(q[1]))
		for i in loop.size():
			var a: String = loop[i]; var b: String = loop[(i + 1) % loop.size()]; var back := b + ":" + a
			if seen.has(back): seen[back].t = 0.12
			else: var w := {"id": a + ":" + b, "a": a, "b": b, "t": 0.2}; st.walls.append(w); seen[w.id] = w
		st.rooms.append({"id": r[0], "kind": r[1], "name": r[2], "loop": loop, "done": false, "finish": finish(r[1])})
	return st
static func finish(kind: String) -> Dictionary:
	var wet := kind in ["bath", "ensuite", "laundry"]; return {"floor": {"f": "porcelain" if wet else "concrete" if kind == "garage" else "loop" if kind == "bedroom" else "oakwide"}, "ceiling": {"f": "paint", "c": "#f2f0ea"}, "trim": {"f": "satin", "c": "#f3ede0"}, "skirting": 0.09, "cornice": 0, "walls": {"all": {"f": "paint", "c": "#e4dccb"}}}
## Puts a window or a door in the wall between two rooms, or between a room and outside ("": outdoors), at a place on the plan
static func open_up(st: Dictionary, a: String, b: String, at: Vector2, o: Dictionary) -> void:
	var best := {}; var bd := 1e9; var ra: Dictionary = {}; var rb: Dictionary = {}
	for r in st.rooms: if r.id == a: ra = r
	for r in st.rooms: if r.id == b: rb = r
	var has := func(r: Dictionary, w: Dictionary) -> bool:
		for i in r.loop.size(): var p: String = r.loop[i]; var q: String = r.loop[(i + 1) % r.loop.size()]; if p == w.a and q == w.b or p == w.b and q == w.a: return true
		return false
	for w in st.walls:
		if not has.call(ra, w) or (b and not has.call(rb, w)) or (not b and not outer(st, w)): continue
		var p := Geometry2D.get_closest_point_to_segment(at, corner(st, w.a), corner(st, w.b)); if p.distance_to(at) < bd: bd = p.distance_to(at); best = w; o["at"] = p.distance_to(corner(st, w.a))
	if best.is_empty(): push_error("no wall between %s and %s" % [a, b]); return
	o["wall"] = best.id; o["id"] = str(st.get("tag", "")) + "n%d" % st.openings.size(); o.merge({"sill": 0.0, "frame": "#1f1f1f" if o.type != "door" else "#f2f0ea", "h": 2.05 if o.type == "door" else 2.2}); 
	if o.type == "door": o.merge({"w": 0.82, "model": "flush", "swing": 1})
	panes(o); if settle(st, o): st.openings.append(o)
	else: push_error("no room for the opening between %s and %s" % [a, b])

## A whole house on one floor, long side to the view, with the way in at the back
static func whole() -> Dictionary:
	var h := starter(); h.name = "Lakeside House"
	var st := lay([
		["living", "living", "Living room", [-3.7, -3.0, 3.7, -3.0, 3.7, 3.0, -3.7, 3.0]],
		["kitchen", "kitchen", "Kitchen and dining", [3.7, -3.0, 10.1, -3.0, 10.1, 3.0, 3.7, 3.0]],
		["master", "bedroom", "Main bedroom", [-8.7, -3.0, -3.7, -3.0, -3.7, 1.6, -8.7, 1.6]],
		["ensuite", "ensuite", "Ensuite", [-8.7, 1.6, -5.1, 1.6, -5.1, 4.3, -8.7, 4.3]],
		["hall", "hall", "Hall and entry", [-5.1, 1.6, -3.7, 1.6, -3.7, 3.0, 10.1, 3.0, 10.1, 4.3, 0.9, 4.3, 0.9, 8.1, -1.7, 8.1, -1.7, 4.3, -5.1, 4.3]],
		["bed2", "bedroom", "Second bedroom", [-8.7, 4.3, -4.7, 4.3, -4.7, 8.1, -8.7, 8.1]],
		["bath", "bath", "Bathroom", [-4.7, 4.3, -1.7, 4.3, -1.7, 8.1, -4.7, 8.1]],
		["laundry", "laundry", "Laundry", [0.9, 4.3, 3.1, 4.3, 3.1, 8.1, 0.9, 8.1]],
		["bed3", "bedroom", "Third bedroom", [3.1, 4.3, 7.0, 4.3, 7.0, 8.1, 3.1, 8.1]],
		["study", "study", "Study", [7.0, 4.3, 10.1, 4.3, 10.1, 8.1, 7.0, 8.1]],
		["garage", "garage", "Garage", [10.1, 1.9, 16.3, 1.9, 16.3, 8.1, 10.1, 8.1]]], 2.75)
	h.storeys = [st]; h.exterior = {"wall": {"f": "cedarnat"}, "roof": "gable", "pitch": 24, "eave": 0.6, "roofc": {"f": "seamroof", "c": "#2b2d2e"}, "deck": {"f": "deck"}}
	open_up(st, "living", "", Vector2(0, -3), {"type": "slider", "w": 5.4, "h": 2.4}); open_up(st, "kitchen", "", Vector2(5.75, -3), {"type": "slider", "w": 3.4, "h": 2.4}); open_up(st, "kitchen", "", Vector2(8.6, -3), {"type": "picture", "w": 1.4, "h": 1.25, "sill": 1.02})
	open_up(st, "living", "kitchen", Vector2(3.7, 0.2), {"type": "door", "model": "gap", "w": 3.0, "h": 2.35}); open_up(st, "living", "hall", Vector2(-2.2, 3), {"type": "door", "model": "gap", "w": 1.4, "h": 2.2}); open_up(st, "kitchen", "hall", Vector2(5.2, 3), {"type": "door"})
	open_up(st, "master", "", Vector2(-6.2, -3), {"type": "slider", "w": 3.4, "h": 2.4}); open_up(st, "master", "", Vector2(-8.7, -0.9), {"type": "casement", "w": 1.4, "h": 1.3, "sill": 0.95}); open_up(st, "master", "hall", Vector2(-4.4, 1.6), {"type": "door"}); open_up(st, "master", "ensuite", Vector2(-7.7, 1.6), {"type": "door", "w": 0.76})
	open_up(st, "ensuite", "", Vector2(-8.7, 3.0), {"type": "awning", "w": 1.2, "h": 0.6, "sill": 1.6}); open_up(st, "bed2", "hall", Vector2(-5.0, 4.3), {"type": "door"}); open_up(st, "bed2", "", Vector2(-8.7, 6.2), {"type": "casement", "w": 1.8, "h": 1.4, "sill": 0.85}); open_up(st, "bath", "hall", Vector2(-2.6, 4.3), {"type": "door"}); open_up(st, "bath", "", Vector2(-3.2, 8.1), {"type": "awning", "w": 1.2, "h": 0.6, "sill": 1.6})
	open_up(st, "hall", "", Vector2(-0.4, 8.1), {"type": "door", "model": "plank", "w": 1.05, "h": 2.2, "frame": "#6b4a2f"}); open_up(st, "laundry", "hall", Vector2(1.9, 4.3), {"type": "door"}); open_up(st, "laundry", "", Vector2(2.0, 8.1), {"type": "casement", "w": 1.0, "h": 1.0, "sill": 1.1}); open_up(st, "bed3", "hall", Vector2(6.3, 4.3), {"type": "door"}); open_up(st, "bed3", "", Vector2(5.0, 8.1), {"type": "casement", "w": 1.8, "h": 1.4, "sill": 0.85})
	open_up(st, "study", "hall", Vector2(7.7, 4.3), {"type": "door", "model": "glazed"}); open_up(st, "study", "", Vector2(8.5, 8.1), {"type": "casement", "w": 1.4, "h": 1.4, "sill": 0.85}); open_up(st, "garage", "hall", Vector2(10.1, 3.6), {"type": "door"}); open_up(st, "garage", "", Vector2(13.2, 8.1), {"type": "door", "model": "garage", "w": 4.8, "h": 2.15, "frame": "#2b2d2e"})
	for q in [["hall", -0.4, 6.4], ["hall", 1.8, 3.65], ["hall", 5.0, 3.65], ["hall", 8.4, 3.65], ["hall", -3.0, 3.65], ["ensuite", -6.9, 2.95], ["bath", -3.2, 6.2], ["laundry", 2.0, 6.2], ["garage", 13.2, 5.0]]: h.items.append({"id": "i%d" % h.items.size(), "key": "downlight", "room": q[0], "pos": [q[1], 2.75, q[2]], "rot": 0.0})
	return h

static func area(p: PackedVector2Array) -> float:
	var s := 0.0
	for i in p.size(): s += p[i].cross(p[(i + 1) % p.size()])
	return absf(s) * 0.5
## Is the other side of this wall outdoors?
static func outer(st: Dictionary, w: Dictionary) -> bool: return sides(st, w).size() < 2
## The rooms on the two sides of a wall
static func sides(st: Dictionary, w: Dictionary) -> Array:
	var o := []
	for r in st.rooms:
		for i in r.loop.size():
			var p: String = r.loop[i]; var q: String = r.loop[(i + 1) % r.loop.size()]
			if p == w.a and q == w.b or p == w.b and q == w.a: o.append(r.id)
	return o

# ---- windows and doors
static func opening(h: Dictionary, id: String) -> Array: # [the storey, the opening], or nothing
	for st in h.storeys: for o in st.openings: if o.id == id: return [st, o]
	return []
## What hangs on a wall, or stands against it so that it would be left standing in the opening o
static func on_wall(h: Dictionary, st: Dictionary, w: Dictionary, o: Dictionary) -> Array:
	var a := corner(st, w.a); var u := (corner(st, w.b) - a).normalized(); var n := Vector2(-u.y, u.x); var l := []; var y := base(h, sides(st, w)[0])
	for i in h.items:
		var place: String = Score.info(i).get("place", ""); if absf(level(h, i) - y) > 0.1 or i.has("on") or not (place in ["wall", "drop"] or i.key in ["panel", "arch", "curtain", "sheer"]): continue
		var q := Vector2(i.pos[0], i.pos[2]) - a; if absf(q.dot(n)) < 0.3 and absf(q.dot(u) - float(o.at)) < float(o.w) * 0.5 + float(i.get("w", 0.3)) * 0.5 - 0.1: l.append(i)
	return l + h.items.filter(func(i): return l.any(func(k): return i.get("on", "") == k.id))
static func long(st: Dictionary, w: Dictionary) -> float: return corner(st, w.a).distance_to(corner(st, w.b))
## Puts an opening where it fits, as near as possible to where it was asked for. False: there is no room for it on that wall.
static func settle(st: Dictionary, o: Dictionary) -> bool:
	var w := wall(st, o.wall); var L := long(st, w); var edge := 0.0 if o.get("full", 0) else 0.16; if o.get("full", 0): o.w = L; o.at = L * 0.5; o.sill = 0.0; o.h = st.height; return not st.openings.any(func(q): return q.id != o.id and q.wall == o.wall)
	o.w = clampf(o.w, 0.4, L - edge * 2); o.sill = 0.0 if o.type == "door" or o.sill < 0.06 else clampf(o.sill, 0.0, st.height - 0.5); o.h = clampf(o.h, 0.35, st.height - 0.07 - o.sill); var free := [[edge + o.w * 0.5, L - edge - o.w * 0.5]]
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
