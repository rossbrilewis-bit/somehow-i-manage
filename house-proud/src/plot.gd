class_name Plot extends RefCounted
## Lays out a garden by itself, in front of the house: for "Lay it out for me", for what a garden job should cost, and to check that such a job can be done.
## In jobs the garden counts as one more room, called "garden".
const ROOM := {"id": "garden", "name": "Garden", "kind": "garden", "loop": [], "finish": {"walls": {}, "floor": {"f": "paint"}, "trim": "#ffffff"}}
const LOOK := { ## paving, wood, planting beds, trees, hedge, cloth
	"mi": ["concrete", "deckcedar", ["grasses", "white"], ["olive", "birch"], "box", "#e6e0d5"], "mo": ["paving", "deckdark", ["grasses", "native"], ["maple", "olive"], "griselinia", "#cfcac0"],
	"co": ["bluestone", "deck", ["native", "grasses"], ["kowhai", "ponga"], "corokia", "#e3d9c6"], "ad": ["travertine", "deckdark", ["white", "agapanthus"], ["magnolia", "olive"], "box", "#1f4d46"],
	"ab": ["bluestone", "deckdark", ["tropical", "dry"], ["maple", "ponga"], "photinia", "#c0673a"], "sc": ["concrete", "decksilver", ["white", "lavender"], ["birch", "lemon"], "box", "#e9e4d8"],
	"mc": ["paving", "deck", ["dry", "grasses"], ["maple", "cabbage"], "photinia", "#b8622e"], "in": ["brickpave", "deckdark", ["grasses", "dry"], ["olive", "birch"], "corokia", "#8d8a84"],
	"cs": ["travertine", "decksilver", ["agapanthus", "native"], ["pohutukawa", "cabbage"], "griselinia", "#5f8796"], "cl": ["brickpave", "deck", ["roses", "cottage", "hydrangea"], ["magnolia", "maple"], "box", "#5a6b50"]}
var h: Dictionary; var look: Array; var lux: float; var rng := RandomNumberGenerator.new(); var lo := Vector2(1e9, 1e9); var hi := Vector2(-1e9, -1e9); var dk := 3.0; var rooms := []; var front := 0.0; var left := 0.0; var right := 0.0
func _init(house: Dictionary, style := "co", lux_ := 0.5, luck := 1) -> void:
	h = house; look = LOOK.get(style, LOOK.co); lux = lux_; rng.seed = hash(style) + luck; dk = h.exterior.get("deckw", 3.0) if h.get("exterior") is Dictionary else 3.0
	for r in h.storeys[0].rooms: # what of the house stands on the ground
		var p: PackedVector2Array = House.outline(h.storeys[0], r).poly; var b := Rect2(p[0], Vector2.ZERO)
		for q in p: b = b.expand(q)
		rooms.append(b.grow(0.15)); lo = lo.min(b.position); hi = hi.max(b.end)
	front = lo.y - (dk + 0.25 if dk > 0.3 else 0.3); left = lo.x - dk; right = hi.x + 0.3
	if dk > 0.3: rooms.append(Rect2(left, front, right - left, dk + 0.3)); rooms.append(Rect2(left, front, dk, hi.y + 0.4 - front))
static func foot(i: Dictionary) -> Rect2: # what a thing covers, as a box along the axes
	var w := float(i.get("w", 0.6)) * 0.5; var d := float(i.get("d", i.get("w", 0.6) if i.key in ["y_fire", "y_egg", "y_pot", "y_brolly", "y_sauna"] else 0.6)) * 0.5
	match i.key:
		"y_table": w += 0.5; d += 0.6
		"y_tree": w = 0.3; d = 0.3
		"y_plant": w = float(i.h) * 0.4; d = w
		"y_wall": d = 0.06
		"y_pool": w += 0.35; d += 0.35
		"y_lounger": w = 0.4; d = 1.05
	var c := absf(cos(float(i.rot))); var s := absf(sin(float(i.rot))); var e := Vector2(w * c + d * s, w * s + d * c); return Rect2(Vector2(i.pos[0], i.pos[2]) - e, e * 2.0)
static func outdoors(house: Dictionary) -> Array: # everything that stands in the garden
	var ps := []; for r in house.storeys[0].rooms: ps.append(House.outline(house.storeys[0], r).poly)
	return house.items.filter(func(i): return Craft.INFO.has(i.key) and Craft.INFO[i.key].place == "yard" or Cat.items.has(i.key) and float(i.pos[1]) < 1.5 and not ps.any(func(p): return _by(Vector2(i.pos[0], i.pos[2]), p)))
static func _by(q: Vector2, p: PackedVector2Array) -> bool: # in a room, or in its walls
	if Geometry2D.is_point_in_polygon(q, p): return true
	for k in p.size(): if Geometry2D.get_closest_point_to_segment(q, p[k], p[(k + 1) % p.size()]).distance_to(q) < 0.45: return true
	return false
func clear(b: Rect2, over := false) -> bool: # over: things may stand on decks, patios and lawns
	if rooms.any(func(r): return r.intersects(b)): return false
	for i in outdoors(h):
		if Craft.INFO.has(i.key) and (Craft.INFO[i.key].kind == "ground" and over or i.key in ["y_pergola", "y_sail", "y_string", "y_brolly"]): continue
		if foot(i).grow(-0.02).intersects(b): return false
	return true
func put(key: String, at: Vector2, rot := 0.0, more := {}) -> Dictionary:
	var i := {"id": "g%d_%d" % [h.items.size(), rng.randi() % 100000], "room": "", "rot": rot, "on": ""}; i.merge(Yard.fresh(key)); i.merge(more, true); var y := -0.3
	if Craft.INFO[i.key].kind != "ground" and i.key != "y_pool":
		for o in h.items: if o.key in ["y_deck", "y_patio"] and foot(o).has_point(at): var up: float = -0.3 + (float(o.h) if o.key == "y_deck" else 0.035); if up > y: y = up; i.on = o.id if o.key == "y_deck" else ""
	i["pos"] = [snappedf(at.x, 0.01), snappedf(y, 0.001), snappedf(at.y, 0.01)]; h.items.append(i); return i
## The free place nearest to where it is wanted
func near(size: Vector2, at: Vector2, over := true) -> Vector2:
	var best := Vector2.INF; var bd := 1e9; var x := left - 6.0
	while x < right + 6.5:
		var y := front - 9.6
		while y < front:
			var q := Vector2(x, y); var d := q.distance_squared_to(at); if d < bd and clear(Rect2(q - size * 0.5, size), over): bd = d; best = q
			y += 0.3
		x += 0.3
	return best
func set_down(key: String, at: Vector2, rot := PI, more := {}) -> bool: # near there, wherever it fits
	var i := Yard.fresh(key); i.merge(more, true); i["rot"] = rot; i["pos"] = [0, 0, 0]; var s := foot(i).size + Vector2(0.1, 0.1); var q := near(s, at, Craft.INFO[i.key].kind != "ground" and i.key != "y_pool"); if q == Vector2.INF: return false
	put(key, q, rot, more); return true
func furnish() -> void:
	var W := right - left; var tw := clampf(W * 0.42, 3.6, 5.6); var c := Vector2(right - tw * 0.5, front - 1.9); var soft := {"tint": look[5]}; var wood := {"fin": {"f": look[1]}}
	put("y_patio", c, 0.0, {"w": tw, "d": 3.6, "fin": {"f": look[0]}}); put("y_sofa", c + Vector2(0, 1.15), PI, soft.merged(wood).merged({"w": 2.2})); put("y_low", c + Vector2(0, -0.15), 0.0, wood)
	if lux > 0.15: put("y_egg", c + Vector2(tw * 0.5 - 0.65, -0.9), PI * 0.75, soft)
	put("y_fire" if lux < 0.6 else "y_fire~table", c + Vector2(-tw * 0.22 if lux > 0.15 else 0.0, -2.9), 0.0)
	var from := left + 0.2; var to := right - tw - 0.5; var beds: Array = look[2]
	if lux > 0.55 and to - from > 4.4: # a pool in the middle of the lawn, with a place to lie beside it
		var pw := clampf(to - from - 1.6, 3.4, 9.0); var pc := Vector2(from + pw * 0.5 + 0.4, front - 3.6); put("y_pool", pc, PI, {"w": snappedf(pw, 0.1), "d": 3.0, "top": {"f": look[0] if look[0] in Craft.INFO.y_pool.mats.top else "travertine"}})
		for q in 2: put("y_lounger", pc + Vector2(-0.6 + 1.2 * q, 2.6 - 5.6), 0.0, soft.merged(wood))
		put("y_brolly", pc + Vector2(1.6, -3.3), 0.0, soft)
	else:
		put("y_bed~" + beds[0], Vector2((from + to) * 0.5, front - 0.6), PI, {"w": snappedf(clampf(to - from, 1.2, 7.0), 0.1), "d": 0.9})
	put("y_bed~" + beds[1 % beds.size()], Vector2(left - 1.7, front - 2.2), PI * 0.5, {"w": 3.0, "d": 0.9}); put("y_hedge~" + look[4], Vector2(left - 3.4, front - 4.6), PI * 0.5, {"w": 6.0, "h": 1.0})
	for q in [[0, -2.4, -7.6], [1, W + 2.2, -5.4]] + ([[0, W + 3.4, -1.6]] if lux > 0.3 else []): put("y_tree~" + look[3][q[0]], Vector2(left + q[1], front + q[2]), rng.randf() * TAU)
	for q in 2 + int(lux * 3.0): set_down("y_plant~" + ["flax", "grass", "ball", "hebe", "lavender"][(q + rng.randi()) % 5], Vector2(left + W * rng.randf(), front - 6.5 - 2.0 * rng.randf()), 0.0)
	put("y_bollard", Vector2(c.x - tw * 0.5 - 0.25, front - 2.0), PI * 0.5, {"w": 3.4}); if lux > 0.3: put("y_string", c + Vector2(0, -0.6), 0.0, {"w": tw})
static func suits(i: Dictionary, styles: Array) -> float: # does it belong in a garden of these styles? Below 0: anywhere
	var l := styles.map(func(s): return LOOK[s])
	if i.key == "y_bed" or i.key == "y_tree" or i.key == "y_hedge": return 1.0 if l.any(func(q): return i.model in q[2] or i.model in q[3] or i.model == q[4]) else 0.25
	if i.get("fin") is Dictionary: return 1.0 if l.any(func(q): return i.fin.f in [q[0], q[1]]) or styles.any(func(s): return i.fin.f != "deck" and s in Cat.finishes.get(i.fin.f, {"styles": []}).styles) else 0.25
	return -1.0
static func advice(style: String) -> String:
	var q: Array = LOOK[style]; return "%s gardens: %s, %s, %s, %s." % [Cat.STYLES[style], str(Cat.finishes[q[0]].name).to_lower(), str(Cat.finishes[q[1]].name).to_lower(), ", ".join(q[2].map(func(k): return str(Flora.BEDS[k][0]))).to_lower().replace("all ", "").replace("japanese", "Japanese").replace("new zealand", "New Zealand"), " and ".join(q[3].map(func(k): return str(Flora.TREES[k][0]).get_slice(" (", 0).to_lower().replace("japanese", "Japanese")))]
## Sees to one wish of a client
func grant(w: Array, met: Callable) -> void:
	var mid := Vector2((left + right) * 0.5, front - 4.5)
	match w[0]:
		"have":
			for k in 14:
				if met.call(): return
				var key: String = w[2][k % w[2].size()].get_slice("*", 0); key = {"ground": "y_patio", "green": "y_bed~" + look[2][0], "fence": "y_wall", "water": "y_spa", "fire": "y_fire", "shade": "y_brolly", "rest": "y_lounger", "glow": "y_lantern"}.get(key, key); if not Craft.INFO.has(key.get_slice("~", 0)): continue
				if not set_down(key, mid, PI): set_down(key, mid + Vector2(8, 0), PI)
		"seats": for k in 8: if not met.call(): set_down("y_bench" if k % 2 else "y_sofa", mid, PI, {"w": 2.2})
		"colour": for k in 6: if not met.call(): set_down("y_bed~hydrangea", mid, PI, {"tint": {"blue": "#4f7f9c", "green": "#3f6b50", "yellow": "#dcae3c", "red": "#a8352c", "pink": "#c06a92", "orange": "#c2622c"}[w[2]]})
		"few": for i in outdoors(h): if not met.call() and Score.counts(i, w[2]) > 0.0: h.items.erase(i)
## What stands in front of a door to the garden
static func blocked(house: Dictionary) -> Array:
	var bad := []; var l := outdoors(house).filter(func(i): return Craft.INFO.has(i.key) and (Craft.INFO[i.key].get("block", false) or i.key == "y_pool"))
	for r in house.storeys[0].rooms:
		for e in House.outline(house.storeys[0], r).edges:
			for q in e.holes:
				if q.rect.position.y > 0.1 or not House.outer(house.storeys[0], q.wall): continue
				var u: Vector2 = (e.b - e.a).normalized(); var n := Vector2(u.y, -u.x); var p: Vector2 = e.a + u * q.rect.get_center().x + n * 0.75; var b := Rect2(p - Vector2(0.35, 0.35), Vector2(0.7, 0.7))
				for i in l: if foot(i).intersects(b): bad.append(["The %s stands in front of a door." % str(Craft.INFO[i.key].name).to_lower(), 0.8])
	return bad
## Somewhere on the lawn for a person to stand, seen from there
static func stand(house: Dictionary, by: Vector3) -> Vector3:
	var p := Plot.new(house); var to := Vector2((p.left + p.right) * 0.5, p.front - 3.0); var from := Vector2(by.x, by.z); var q := p.near(Vector2(0.7, 0.7), from + (to - from).limit_length(6.4)); return Vector3.INF if q == Vector2.INF else Vector3(q.x, -0.3, q.y)
