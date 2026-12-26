extends Node3D
# Tries every combination of wishes: is there a plan, do the doors join every room to the front door, has every room daylight, is any too small?
# godot --headless --path . res://dev/plans.tscn -- [part of 4] | draw look beds baths storeys garage size way
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var bad := {}; var n := 0; var none := 0; var few := 99
	if a.size() > 1:
		var q := Plans.ask(); q.look = a[1]; q.beds = int(a[2]); q.baths = int(a[3]); q.storeys = int(a[4]); q.garage = a[5]; q.size = int(a[6]); var h := Plans.make(q, a[7])
		if h.is_empty(): print("[none]"); get_tree().quit(); return
		print(look(h, q), " ", h.items.size())
		for i in h.storeys.size(): var d := {"storeys": [h.storeys[i]], "items": h.items.filter(func(x): return absf(House.level(h, x) - House.base(h, h.storeys[i].rooms[0].id)) < 0.1), "exterior": h.exterior}; load("res://dev/homes.gd").new()._draw_plan(d, "/srv/build/plans/p%d.svg" % i)
		get_tree().quit(); return
	var part := int(a[0]) if a else -1
	for beds in range(1, 7):
		if part >= 0 and beds % 4 != part % 4: continue
		for baths in range(1, 5): for storeys in ([1, 2] if part < 0 else [1 + part / 4]): for garage in ["none", "attached", "detached"]: for size in 3: for ex in [[], ["laundry"], ["laundry", "study"], ["rumpus", "laundry", "study"]]:
			var q := {"look": Plans.LOOKS.keys()[(beds + baths + size) % 6], "beds": beds, "baths": baths, "storeys": storeys, "garage": garage, "size": size, "extras": ex}; var c := 0
			for way in Plans.NAMES:
				var h := Plans.make(q, way, (beds + baths) % 2 == 0); if h.is_empty(): none += 1; continue
				n += 1; c += 1; for w in look(h, q): var k: String = w.get_slice(":", 0); if not bad.has(k): bad[k] = [0, w, [beds, baths, storeys, garage, size, ex, way]]
				else: bad[k][0] += 1
			few = mini(few, c); if c == 0: bad["no plan at all"] = [bad.get("no plan at all", [0])[0] + 1, q]
	for k in bad: print("FAILED %s %s" % [k, bad[k]])
	print("plans %d, without %d, fewest %d, %d kinds of trouble" % [n, none, few, bad.size()]); get_tree().quit(1 if bad else 0)
static func look(h: Dictionary, q: Dictionary) -> Array:
	var o := []; var next := {}; var light := {}; var beds := 0
	for st in h.storeys:
		for r in st.rooms:
			var p: PackedVector2Array = House.outline(st, r).poly; var lo := p[0]; var hi := p[0]; for z in p: lo = lo.min(z); hi = hi.max(z)
			var d := hi - lo; var least: float = {"bedroom": 2.6, "living": 3.4, "kitchen": 3.4, "bath": 1.3, "ensuite": 1.5, "laundry": 1.5, "study": 2.1, "hall": 1.05, "garage": 3.3}[r.kind]; if minf(d.x, d.y) < (3.1 if r.id == "rumpus" else least): o.append("small: %s %.1f x %.1f" % [r.id, d.x, d.y])
			if Geometry2D.is_polygon_clockwise(p): o.append("wrong way round: " + r.id)
			if r.kind == "bedroom": beds += 1
		for d in st.openings:
			var s := House.sides(st, House.wall(st, d.wall)); if d.type != "door" and s.size() == 1: light[s[0]] = 1
			if d.type == "door" or d.sill < 0.05: var a: String = s[0]; var b: String = s[1] if s.size() > 1 else ""; if not next.has(a): next[a] = []
			if d.type == "door": var a: String = s[0]; var b: String = s[1] if s.size() > 1 else ""; for z in [[a, b], [b, a]]: next.get_or_add(z[0], []).append(z[1])
	for s in h.storeys[0].get("stairs", []):
		var f := Stairs.foot(s, h.storeys[0].height).grow(-0.02)
		for z in [["hall", h.storeys[0]], ["landing", h.storeys[1]]]:
			var p: PackedVector2Array = House.outline(z[1], House.room(h, z[0])).poly; if not [f.position, f.end, Vector2(f.position.x, f.end.y), Vector2(f.end.x, f.position.y)].all(func(c): return Geometry2D.is_point_in_polygon(c, p)): o.append("stairs stick out: " + z[0])
		next.get_or_add("hall", []).append("landing"); next.get_or_add("landing", []).append("hall")
	var seen := {"": 1}; var go := [""]
	while go: for z in next.get(go.pop_back(), []): if not seen.has(z): seen[z] = 1; go.append(z)
	for r in House.rooms(h): if not seen.has(r.id): o.append("no way in: " + r.id)
	else: if not light.has(r.id) and r.kind not in ["garage", "hall"]: o.append("no window: " + r.id)
	if beds != q.beds: o.append("bedrooms: %d for %d" % [beds, q.beds])
	return o
