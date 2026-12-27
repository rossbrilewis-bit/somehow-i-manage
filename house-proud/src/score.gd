class_name Score
## What a client thinks of a house: nothing here looks at pictures, only at the plan, so that both phones of a duel and the tests agree.
const ROOMS := { ## what a finished room has: [what it is called, the kinds or keys that count, how many]
	"bedroom": [["a bed", ["bed", "bunk"], 1], ["a bedside table", ["bedside", "side table"], 1], ["a lamp", ["lamp", "light"], 1], ["somewhere for clothes", ["dresser", "storage", "joinery", "shelf"], 1], ["something soft", ["rug", "curtain", "sheer", "cushion"], 1], ["something on the walls", ["art", "mirror", "panel", "arch", "!wall"], 1]],
	"living": [["a sofa or two chairs", ["sofa", "armchair*0.5"], 1], ["a table", ["coffee table", "side table"], 1], ["a lamp", ["lamp", "light"], 1], ["a rug or curtains", ["rug", "curtain", "sheer"], 1], ["storage or shelves", ["storage", "shelf", "joinery", "tech"], 1], ["something on the walls", ["art", "mirror", "panel", "arch", "!wall"], 1]],
	"kitchen": [["a sink", ["u:sink"], 1], ["a hob", ["u:hob"], 1], ["a fridge", ["u:cold"], 1], ["cupboards", ["k_base", "k_island", "k_tall"], 1], ["somewhere to eat", ["dine", "stool", "k_island"], 1], ["a finishing touch", ["cookware", "decor", "plant", "light", "art"], 1]],
	"bath": [["a basin", ["b_vanity"], 1], ["a toilet", ["b_toilet"], 1], ["a bath or shower", ["b_tub", "b_inset", "b_shower"], 1], ["a mirror", ["mirror"], 1], ["towels or a mat", ["b_rail", "b_stack", "b_mat"], 1]],
	"ensuite": [["a basin", ["b_vanity"], 1], ["a toilet", ["b_toilet"], 1], ["a bath or shower", ["b_tub", "b_inset", "b_shower"], 1], ["a mirror", ["mirror"], 1], ["towels or a mat", ["b_rail", "b_stack", "b_mat"], 1]],
	"hall": [["somewhere to put keys", ["side table", "dresser", "storage", "joinery", "shelf"], 1], ["something on the walls", ["art", "mirror", "panel", "arch", "!wall"], 1]],
	"study": [["a desk", ["desk"], 1], ["a chair", ["chair_desk", "dining", "armchair"], 1], ["a lamp", ["lamp", "light"], 1], ["shelves or storage", ["storage", "shelf", "joinery"], 1]],
	"garden": [["somewhere to sit", ["rest"], 1], ["a deck, a patio or a lawn", ["ground"], 1], ["plants, at least four", ["green"], 4], ["a light or a fire for the evening", ["glow", "fire"], 1]],
	"laundry": [["a washing machine", ["l_washer", "u:wash"], 1], ["a sink", ["u:sink"], 1], ["cupboards or a rack", ["k_wall", "joinery", "l_iron", "k_tall"], 1]], "garage": []}
const WASH := ["washer", "dryer"]
static func info(i: Dictionary) -> Dictionary: return Cat.items[i.key] if Cat.items.has(i.key) else Craft.INFO.get(i.key, {})
static func inside(h: Dictionary, room: String) -> Array: # everything in a room but the plain lamps in its ceiling
	if room == "garden": return Plot.outdoors(h)
	var r := House.room(h, room); if r.is_empty(): return []
	var p: PackedVector2Array = House.outline(House.floor_of(h, room), r).poly; var lv := House.base(h, room)
	return h.items.filter(func(i): return i.key != "downlight" and absf(House.level(h, i) - lv) < 0.1 and _in(i, p))
static func _in(i: Dictionary, p: PackedVector2Array) -> bool:
	var q := Vector2(i.pos[0], i.pos[2]); if Geometry2D.is_point_in_polygon(q, p): return true
	var t := Transform3D(Basis(Vector3.UP, float(i.get("rot", 0.0))), Vector3(q.x, 0, q.y)) * Vector3(0, 0, 0.05); return Geometry2D.is_point_in_polygon(Vector2(t.x, t.z), p)
## Does a thing count as one of these? "*0.5" counts for half
static func counts(i: Dictionary, kinds: Array) -> float:
	var f := info(i); var best := 0.0
	for k: String in kinds:
		var w := float(k.get_slice("*", 1)) if "*" in k else 1.0; var n := k.get_slice("*", 0); var hit: bool = i.key == n or f.get("kind", "") == n or n == "curtain" and i.key in Blind.ALL or n == "dine" and i.key.begins_with("dine")
		if n.begins_with("u:") and i.has("units"): var l: Array = {"u:sink": Kitchen.SINKS, "u:hob": Kitchen.HOBS, "u:cold": Kitchen.COLD, "u:wash": WASH}[n]; hit = i.units.any(func(u): return u.k in l)
		if hit: best = maxf(best, w)
	return best
static func many(h: Dictionary, room: String, kinds: Array) -> float:
	var n := 0.0; for i in inside(h, room): n += counts(i, kinds)
	if "!wall" in kinds: var w: Dictionary = House.room(h, room).finish.walls; n += w.values().filter(func(f): return f.f not in ["paint"]).size()
	return n
## How finished a room is, 0 to 1, and what it still lacks
static func finished(h: Dictionary, room: String) -> Dictionary:
	var need: Array = ROOMS.get(House.room(h, room).get("kind", ""), []); var lacks := []
	for q in need: if many(h, room, q[1]) < q[2] - 0.01: lacks.append(q[0])
	return {"part": 1.0 - float(lacks.size()) / need.size() if need else 1.0, "lacks": lacks}
# ---- money
static func price(i: Dictionary) -> float:
	if i.get("keep", false): return 0.0
	if Craft.INFO.has(i.key): return Craft.price(i)
	return float(Cat.items[i.key].price) * float(i.get("s", 1.0)) if Cat.items.has(i.key) else 0.0
## What was spent in a room: furniture, what was done to walls and floor, and new windows and doors. was: the house as the client handed it over
static func spent(h: Dictionary, room: String, was := {}) -> float:
	var s := 0.0; for i in inside(h, room): s += price(i)
	var r := House.room(h, room); var o := House.outline(House.floor_of(h, room), r); var old := House.room(was, room) if was else {}; var f0: Dictionary = old.get("finish", {"walls": {}, "floor": {}})
	if House.words(r.finish.floor) != House.words(f0.floor): s += _dear(r.finish.floor) * House.area(o.poly)
	for e in o.edges: var a: Dictionary = r.finish.walls.get(e.wall.id, r.finish.walls.all); var b: Dictionary = f0.walls.get(e.wall.id, f0.walls.get("all", {})); if House.words(a) != House.words(b): s += _dear(a) * float(e.len) * float(House.floor_of(h, room).height)
	if was:
		var had := {}; for st in was.storeys: for q in st.openings: had[q.id] = q
		for e in o.edges: for q in e.holes: if q.o.type != "door" or q.o.get("model", "") != "gap": if not had.has(q.o.id) or had[q.o.id].type != q.o.type or had[q.o.id].get("model", "") != q.o.get("model", "") or absf(had[q.o.id].w - q.o.w) + absf(had[q.o.id].h - q.o.h) > 0.05: s += (420.0 if q.o.type == "door" else 620.0 * float(q.o.w) * float(q.o.h)) * (1.0 if House.outer(House.floor_of(h, room), q.wall) else 0.5)
	return s
static func _dear(f: Dictionary) -> float: return float(Cat.finishes.get(f.get("f", "paint"), {"price": 14}).price) + (float(Cat.finishes.get(f.b.get("f", "paint"), {"price": 14}).price) * 0.4 if f.get("b") is Dictionary else 0.0)
static func total(h: Dictionary, job: Dictionary, was := {}) -> float:
	var s := 0.0; for r in job.scope: s += spent(h, r, was)
	return s
# ---- walking about
## Can you get to every door and every piece? Squares of 12 cm; a person is 50 cm wide.
static func walks(h: Dictionary, room: String) -> Array:
	if room == "garden": return Plot.blocked(h)
	var st: Dictionary = House.floor_of(h, room); var r := House.room(h, room); var o := House.outline(st, r); var p: PackedVector2Array = o.poly; var lo := p[0]; var hi := p[0]; var bad := []
	for q in p: lo = lo.min(q); hi = hi.max(q)
	var c := 0.12; var nx := int((hi.x - lo.x) / c) + 1; var nz := int((hi.y - lo.y) / c) + 1; var free := PackedInt32Array(); free.resize(nx * nz); var solid := []
	for i in inside(h, room):
		var f := info(i); var tall: float = Auto._v(f.hi).y * float(i.get("s", 1.0)) if f.has("hi") else 1.0
		if House.over(h, i) > 1.2 or f.get("place", "") in ["rug", "wall", "ceil", "top"] or (i.key in Blind.ALL or i.key in ["panel", "arch", "b_mat", "b_paper", "b_rail"]) or tall < 0.08: continue
		if House.over(h, i) < 0.4: solid.append([i, Auto.foot(i), f])
	for z in nz: for x in nx:
		var q := lo + Vector2(x, z) * c; var ok := Geometry2D.is_point_in_polygon(q, p)
		if ok: for e in o.edges: if Geometry2D.get_closest_point_to_segment(q, e.a, e.b).distance_to(q) < 0.22: ok = e.holes.any(func(w): return w.rect.position.y < 0.1 and absf((q - e.a).dot((e.b - e.a).normalized()) - w.rect.get_center().x) < w.rect.size.x * 0.5 - 0.15); if not ok: break
		if ok: for s in solid: if s[1].grow(0.10 if s[2].get("kind", "") in ["dining", "stool"] and not s[0].key.begins_with("dine") else 0.22).has_point(q): ok = false; break
		free[z * nx + x] = 1 if ok else 0
	var doors := []
	for e in o.edges: for w in e.holes: if w.rect.position.y < 0.1 and w.o.type == "door": var u: Vector2 = (e.b - e.a).normalized(); doors.append([e.a + u * w.rect.get_center().x + Vector2(-u.y, u.x) * 0.36, w.o])
	if doors.is_empty(): return []
	var near := func(q: Vector2, far: float) -> int:
		var best := -1; var bd := far * far
		for z in range(maxi(0, int((q.y - far - lo.y) / c)), mini(nz, int((q.y + far - lo.y) / c) + 2)): for x in range(maxi(0, int((q.x - far - lo.x) / c)), mini(nx, int((q.x + far - lo.x) / c) + 2)): if free[z * nx + x] > 0: var d := (lo + Vector2(x, z) * c).distance_squared_to(q); if d < bd: bd = d; best = z * nx + x
		return best
	var from := -1
	for d in doors: from = near.call(d[0], 0.32); if from >= 0: break
	if from < 0: return [["A door is blocked.", 1.0]]
	var go := [from]; free[from] = 2
	while go:
		var k: int = go.pop_back(); var x := k % nx
		for q in [k - 1 if x > 0 else -1, k + 1 if x < nx - 1 else -1, k - nx, k + nx]: if q >= 0 and q < nx * nz and free[q] == 1: free[q] = 2; go.append(q)
	for d in doors: var k: int = near.call(d[0], 0.32); if k < 0 or free[k] != 2: bad.append(["A door is blocked.", 1.0])
	for s in solid:
		if s[2].get("kind", "") in ["plant", "lamp", "decor", "garage", "cushion"]: continue
		var b: Rect2 = s[1].grow(0.36); var ok := false
		for z in range(maxi(0, int((b.position.y - lo.y) / c)), mini(nz, int((b.end.y - lo.y) / c) + 1)):
			for x in range(maxi(0, int((b.position.x - lo.x) / c)), mini(nx, int((b.end.x - lo.x) / c) + 1)): if free[z * nx + x] == 2: ok = true; break
			if ok: break
		if not ok: bad.append(["Nobody can get to the %s." % str(s[2].name).to_lower(), 0.7])
	solid = solid.filter(func(s): return minf(s[1].size.x, s[1].size.y) > 0.13)
	for i in solid.size(): for j in i: if _hard(solid[i]) and _hard(solid[j]) and solid[i][1].grow(-0.06).intersects(solid[j][1].grow(-0.06)) and minf(solid[i][1].get_area(), solid[j][1].get_area()) > 0.03: bad.append(["The %s and the %s stand in each other." % [str(solid[i][2].name).to_lower(), str(solid[j][2].name).to_lower()], 0.6])
	return bad
static func _hard(s: Array) -> bool: return s[2].get("kind", "") not in ["plant", "lamp", "dining", "stool", "desk", "decor", "cushion"] and not s[0].has("units") and absf(fmod(absf(float(s[0].get("rot", 0.0))), PI * 0.5) - PI * 0.25) > 0.6
## A free circle to turn a wheelchair in, this wide?
static func turning(h: Dictionary, room: String, wide: float) -> bool:
	if room == "garden": return true
	var p: PackedVector2Array = House.outline(House.floor_of(h, room), House.room(h, room)).poly; var lo := p[0]; var hi := p[0]; var l := []
	for q in p: lo = lo.min(q); hi = hi.max(q)
	for i in inside(h, room): if info(i).get("place", "") not in ["rug", "wall", "ceil", "top"] and (i.key not in Blind.ALL and i.key not in ["panel", "arch", "b_mat", "b_paper", "b_rail"]) and House.over(h, i) < 0.6: l.append(Auto.foot(i))
	var y := lo.y + wide * 0.5
	while y <= hi.y - wide * 0.5:
		var x := lo.x + wide * 0.5
		while x <= hi.x - wide * 0.5:
			var q := Vector2(x, y); if Geometry2D.is_point_in_polygon(q, p) and l.all(func(b): return q.clamp(b.position, b.end).distance_to(q) > wide * 0.5): return true
			x += 0.1
		y += 0.1
	return false
# ---- what the client asked for. Each is a list: [what sort of wish, ...], with its words last
static func met(h: Dictionary, w: Array, job: Dictionary) -> bool:
	var rooms: Array = job.scope if w[1] == "" else [w[1]]
	match w[0]:
		"have":
			var n := 0.0
			for r in rooms: n += many(h, r, w[2])
			return n >= w[3] - 0.01
		"few":
			var n := 0.0
			for r in rooms: n += many(h, r, w[2])
			return n <= w[3] + 0.01
		"colour":
			var n := 0
			for r in rooms: n += _coloured(h, r, w[2])
			return n >= w[3]
		"finish": return rooms.any(func(r): var f: Dictionary = House.room(h, r).finish; return f.floor.f in w[2] or f.walls.values().any(func(q): return q.f in w[2]))
		"turn": return rooms.all(func(r): return turning(h, r, w[2]))
		"faces": return rooms.any(func(r): return inside(h, r).any(func(i): return counts(i, w[2]) > 0.0 and -cos(float(i.get("rot", 0.0))) > 0.6)) # looks to the front, where the view is
		"sky": return rooms.any(func(r): return House.floor_of(h, r).get("sky", []).filter(func(k): return k.room == r).size() >= w[2])
		"slope": return rooms.any(func(r): return House.room(h, r).get("slope", 0))
		"keep": return h.items.any(func(i): return i.get("keep", false) and i.key == w[2])
		"seats":
			var n := 0
			for r in rooms: for i in inside(h, r): n += _places(i)
			return n >= w[2]
		"big":
			var n := 0.0
			for r in rooms: n += _glass(h, r)
			return n >= w[2]
	return false
static func _places(i: Dictionary) -> int: # how many can sit on it
	var k: String = info(i).get("kind", ""); if i.key.begins_with("y_"): return maxi(1, int(float(i.get("w", 1.0)) / 0.68)) * 2 if i.key == "y_table" else maxi(1, roundi(float(i.w) / 0.72)) if i.key in ["y_sofa", "y_bench"] else 4 if i.key == "y_spa" else 1 if k == "rest" and i.key != "y_low" else 0
	return 3 if k == "sofa" else 1 if k in ["armchair", "ottoman", "stool"] or i.key.begins_with("seat") else 0
static func _glass(h: Dictionary, room: String) -> float: # square metres of window to the outside
	var n := 0.0
	for e in House.outline(House.floor_of(h, room), House.room(h, room)).edges: for q in e.holes: if q.o.type != "door" and House.outer(House.floor_of(h, room), q.wall): n += float(q.o.w) * float(q.o.h)
	return n
const FAMILY := {"blue": [0.50, 0.70], "green": [0.20, 0.48], "yellow": [0.11, 0.18], "red": [0.94, 0.05], "pink": [0.86, 0.96], "orange": [0.03, 0.11]}
static func family(c: Color, f: String) -> bool:
	if f == "dark": return c.v < 0.35
	if f == "light": return c.v > 0.8 and c.s < 0.25
	var q: Array = FAMILY[f]; return c.s > 0.16 and (c.h >= q[0] and c.h <= q[1] if q[0] < q[1] else c.h >= q[0] or c.h <= q[1])
static func _coloured(h: Dictionary, room: String, f: String) -> int:
	var n := 0; var r := House.room(h, room)
	for q in r.finish.walls.values(): if q.has("c") and family(Color(str(q.c)), f): n += 2
	for i in inside(h, room):
		if i.key.begins_with("y_"): var c := Yard.hue(i); n += 1 if c and family(Color(c), f) else 0; continue
		if i.has("tint") and i.tint is String and family(Color(i.tint), f) or i.get("fin") is Dictionary and i.fin.has("c") and family(Color(str(i.fin.c)), f): n += 1
		elif not i.has("tint") and Cat.items.has(i.key): var t := Cat.tones(i.key); if t.has("avg") and family(t.avg, f): n += 1
	return n
# ---- stars
static func _ramp(x: float, pts: Array) -> float:
	if x <= pts[0][0]: return pts[0][1]
	for i in range(1, pts.size()): if x <= pts[i][0]: return lerpf(pts[i - 1][1], pts[i][1], (x - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]))
	return pts[-1][1]
static var _shop := {}
static func low(st: String) -> String: return Cat.STYLES[st] if st in ["sc", "ad"] else str(Cat.STYLES[st]).to_lower() # Art Deco and Scandinavian keep their capitals
static func _made_in(kind: String, styles: Array) -> bool: # is there anything of this kind in the shops in that style? If not, nobody is to blame
	for s in styles:
		if not _shop.has(kind + s): _shop[kind + s] = Cat.items.values().any(func(i): return i.kind == kind and s in i.styles)
		if _shop[kind + s]: return true
	return false
static func _suits(h: Dictionary, job: Dictionary) -> Array: # how much is in the style, 0 to 1, and the dearest thing that is not
	var good := 0.0; var all := 0.0; var odd := {}; var worst := 0.0; var styles: Array = [job.style] + job.get("also", [])
	for r in job.scope:
		for i in inside(h, r):
			if r == "garden" and i.key.begins_with("y_"):
				var y := Plot.suits(i, styles); var wy := sqrt(price(i) + 40.0)
				if y >= 0.0: good += wy * y; all += wy
				if y >= 0.0 and y < 0.3 and wy > worst: worst = wy; odd = info(i)
				continue
			var f := info(i); if i.get("keep", false) or not f.has("styles") and not i.has("fin") or f.has("styles") and not _made_in(f.kind, styles): continue
			var w := sqrt(price(i) + 40.0) if f.get("kind", "") != "cushion" else 3.0; var ok := 1.0
			if f.has("styles"): ok = 1.0 if styles.any(func(s): return s in f.styles) else 0.0
			else: ok = 1.0 if styles.any(func(s): return s in Cat.finishes.get(i.fin.get("f", "paint"), {"styles": styles}).styles) else 0.35
			if ok < 0.3 and w > worst: worst = w; odd = f
			good += w * ok; all += w
		if r == "garden": continue
		var fin: Dictionary = House.room(h, r).finish
		for q in [fin.floor] + fin.walls.values(): var ok := styles.any(func(s): return s in Cat.finishes.get(q.f, {"styles": []}).styles); good += 18.0 if ok else 0.0; all += 18.0
	return [good / maxf(all, 1.0), odd]
## Five marks out of five, each with its reason, and the stars they make together
static func rate(h: Dictionary, job: Dictionary, was := {}, extra := []) -> Dictionary:
	var c := []; var part := 0.0; var lacks := []
	for r in job.scope: var f := finished(h, r); part += f.part / job.scope.size(); for l in f.lacks: lacks.append("%s: %s" % [House.room(h, r).name, l])
	var cost := total(h, job, was); var x: float = cost / float(job.budget) if job.get("budget", 0) else 0.0
	if job.get("budget", 0): # money
		var s := _ramp(x, [[0.0, 4.0], [0.45, 4.6], [0.7, 5.0], [1.0, 5.0], [1.05, 3.6], [1.1, 2.6], [1.25, 1.0], [1.5, 0.0]]) * (1.0 if x > 1.0 else clampf((part - 0.35) / 0.55, 0.0, 1.0)); var why := "%s of %s spent." % [UI.money(cost), UI.money(job.budget)]
		if x > 1.0: why += " That is %d%% over what was agreed." % ceili((x - 1.0) * 100.0)
		elif part < 0.85: why += " Saving money only counts once the rooms are finished."
		elif x < 0.7: why += " Plenty left: there was room for something better."
		c.append({"k": "budget", "name": "Budget", "s": s, "why": why})
	else:
		var q := 0.0; var n := 0
		for r in job.scope: for i in inside(h, r): if price(i) > 75.0: q += price(i); n += 1
		q = q / maxi(n, 1); c.append({"k": "wow", "name": "Quality and wow", "s": _ramp(q, [[100.0, 1.0], [350.0, 2.6], [650.0, 4.2], [900.0, 5.0]]) * clampf(part * 1.1, 0.0, 1.0), "why": "Pieces cost %s on average. %s" % [UI.money(q), "It feels like luxury." if q > 650.0 else "With no limit, they hoped for finer things."]})
	var su := _suits(h, job); c.append({"k": "style", "name": "Style", "s": _ramp(su[0], [[0.2, 0.5], [0.45, 2.0], [0.7, 3.9], [0.88, 5.0]]) * clampf(part * 1.4, 0.0, 1.0), "why": "There is too little in the rooms to tell." if part < 0.3 else ("Just the %s home they dreamt of." if su[0] > 0.85 else "Mostly %s." if su[0] > 0.6 else "They asked for %s and see little of it.") % low(job.style) + (" The %s belongs in another house." % str(su[1].name).to_lower() if su[1] and su[0] <= 0.85 else "")})
	var no := []; var got := 0; for w in job.needs: if met(h, w, job): got += 1
	else: no.append(w[-1])
	c.append({"k": "needs", "name": "What they asked for", "s": _ramp(float(got) / maxi(1, job.needs.size()), [[0.0, 0.0], [0.5, 2.2], [1.0, 5.0]]), "why": "Everything on the list is there." if no.is_empty() else "Missing: %s." % ", ".join(no).to_lower()})
	var bad := []; for r in job.scope: for b in walks(h, r): bad.append([House.room(h, r).name + ": " + b[0], b[1]])
	for b in extra: bad.append(b)
	var m := 0.0; for b in bad: m += b[1]
	c.append({"k": "use", "name": "Easy to live in", "s": maxf(0.5, 5.0 - m * 1.6 - lacks.size() * 0.5) * clampf(part * 1.5, 0.0, 1.0), "why": bad[0][0] if bad else "Still without %s." % lacks[0].get_slice(": ", 1) if lacks else "Easy to walk through, with everything to hand."})
	var own := 0; var fins := {}; var art := 0; var rare := []; var made := 0; var keys := {}; var big := 0
	for r in job.scope:
		for q in House.room(h, r).finish.walls.values() + [House.room(h, r).finish.floor]: fins[House.words(q)] = 1
		for i in inside(h, r): var f := info(i); keys[i.key] = 1; own += 1 if (i.has("tint") or i.has("shade")) and (not i.key.begins_with("y_") or i.tint != Craft.INFO[i.key].set.tint) else 0; art += 1 if f.get("kind", "") in ["art", "mirror"] else 0; made += 1 if Craft.INFO.has(i.key) and not i.key.begins_with("k_") and not i.key.begins_with("b_") and i.key not in Blind.ALL else 0; if f.get("special", false): rare.append(f.name); big += 1
	var u := 1.0 + minf(own, 4) * 0.25 + minf(fins.size() / float(job.scope.size()), 3.0) * 0.4 + minf(art, 3) * 0.2 + minf(made, 2) * 0.35 + minf(keys.size() / 12.0 / job.scope.size(), 1.0) * 0.8 + (minf(big, 2) * 0.9 if x <= 1.0 else 0.0) - maxf(0.0, big - 2 - job.scope.size()) * 0.5
	c.append({"k": "own", "name": "One of a kind", "s": clampf(u, 0.0, 5.0) * clampf(part * 1.2, 0.0, 1.0), "why": "The %s is what visitors will talk about." % str(rare[0]).to_lower() if rare else "Colours and finishes that are theirs alone." if u > 3.4 else "Pleasant, but they have seen it before. Your own colours, art or a special piece would help."})
	var w := {"budget": 0.2, "wow": 0.2, "style": 0.25, "needs": 0.25, "use": 0.18, "own": 0.12}; var s := 0.0
	for q in c: q.s = snappedf(q.s, 0.1); s += q.s * w[q.k]
	if x > 1.1: s = minf(s, 3.0) # ten per cent over is the most a client will swallow
	s = minf(s, _ramp(part, [[0.0, 0.0], [0.3, 1.0], [0.6, 2.6], [0.9, 5.0]])); return {"stars": snappedf(s, 0.1), "cats": c, "part": part, "lacks": lacks, "cost": cost, "met": got}
