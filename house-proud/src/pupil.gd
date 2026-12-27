class_name Pupil
## A made-up player who reads the brief: takes the computer's furnishing of a room and sees to every wish. Shows that each job can be done well.
static func help(h: Dictionary, job: Dictionary) -> void:
	for turn in 3:
		for w in job.needs:
			if Score.met(h, w, job): continue
			if w[1] == "garden" or w[1] == "" and job.scope == ["garden"]: Plot.new(h, job.style, job.lux).grant(w, func(): return Score.met(h, w, job))
			else: _see_to(h, w, job)
		for r in job.scope.filter(func(q): return q != "garden"): for q in Score.ROOMS.get(House.room(h, r).kind, []): if Score.many(h, r, q[1]) < q[2] - 0.01: # what every such room should have
			for k: String in q[1]: if not k.begins_with("!") and _add(h, r, k, job): break
static func _see_to(h: Dictionary, w: Array, job: Dictionary) -> void:
	var rooms: Array = job.scope.filter(func(q): return q != "garden") if w[1] == "" else [w[1]]
	match w[0]:
		"have":
			for k in 12:
				if Score.met(h, w, job): return
				if not _add(h, rooms[k % rooms.size()], w[2][k % w[2].size()] if k > 2 or not w[2].size() > 1 else w[2][k % w[2].size()], job): _make_room(h, rooms[k % rooms.size()], w, job)
		"few":
			for i in h.items.duplicate(): if not Score.met(h, w, job) and not i.get("keep", false) and rooms.any(func(r): return i in Score.inside(h, r)) and Score.counts(i, w[2]) > 0.0: h.items.erase(i)
		"seats": for k in 12: if not Score.met(h, w, job): if not _add(h, rooms[0], ["armchair", "ottoman", "stool"][k % 3], job): _make_room(h, rooms[0], w, job)
		"colour":
			var c: String = {"blue": "#4f7f9c", "green": "#3f6b50", "yellow": "#dcae3c", "red": "#a8352c", "pink": "#c06a92", "orange": "#c2622c"}[w[2]]
			for r in rooms: for i in Score.inside(h, r): if not Score.met(h, w, job) and not i.has("tint") and Score.info(i).get("kind", "") in ["cushion", "armchair", "ottoman", "curtain", "made", "bed", "rug", "sofa", "lamp"] and Cat.parts(i).any(func(p): return p[0] == "tint"): i["tint"] = c
			if not Score.met(h, w, job): House.room(h, rooms[0]).finish.walls[House.outline(House.floor_of(h, rooms[0]), House.room(h, rooms[0])).edges[0].wall.id] = {"f": "paint", "c": c}
		"finish":
			var r := House.room(h, rooms[0]); for q in w[2]: if job.style in Cat.finishes[q].styles or q == w[2][-1]:
				if str(Cat.finishes[q].get("use", "w")).contains("f"): r.finish.floor = {"f": q}
				else: r.finish.walls[House.outline(House.floor_of(h, r.id), r).edges[0].wall.id] = {"f": q}
				return
		"turn": for r in rooms: for k in 14: if not Score.turning(h, r, w[2]): _make_room(h, r, w, job)
		"slope": House.room(h, rooms[0])["slope"] = 1
		"sky": for k in 6:
			if Score.met(h, w, job): return
			for n in h.storeys.size():
				if not h.storeys[n].rooms.any(func(q): return q.id == rooms[0]): continue
				var p: PackedVector2Array = House.outline(h.storeys[n], House.room(h, rooms[0])).poly; var m := (p[0] + p[2]) * 0.5; var s := {"id": "s%d" % k, "room": rooms[0], "x": m.x + 1.2 * (k - 1), "z": m.y, "w": 0.7, "l": 1.0, "n": 1, "frame": "#1f1f1f"}; if Vault.settle(h, n, s): h.storeys[n].get_or_add("sky", []).append(s)
		"faces": _face(h, rooms, w, job)
		"big": for r in rooms: for e in House.outline(House.floor_of(h, r), House.room(h, r)).edges: for q in e.holes: if q.o.type == "slider": q.o.w = minf(e.len - 0.6, q.o.w + 1.4); q.o.h = minf(House.floor_of(h, r).height - 0.1, 2.6)
static func _add(h: Dictionary, room: String, k: String, job: Dictionary) -> bool:
	var a := Auto.new(h, room, job.style, job.lux, 5); var k0 := k.get_slice("*", 0)
	for i in Score.inside(h, room): if House.over(h, i) < 0.3 and Score.info(i).get("place", "") not in ["rug", "wall"] and i.key not in Blind.ALL and i.key != "b_mat": a.taken.append(Auto.foot(i))
	if Craft.INFO.has(k0) and Craft.INFO[k0].set.has("w"):
		var s: Dictionary = Craft.INFO[k0].set
		if k0.begins_with("k_"): return _unit(h, a, k0, job)
		if Craft.INFO[k0].place == "floor":
			var c := _middle(a, Vector2(s.w + 1.0, float(s.d) + 1.0)); if c == Vector2.INF: return false
			a.put(k0, c, 0.0, 0.0, s.duplicate(true)); return true
		var t := a.slot(s.w, float(s.get("d", 0.1)) + 0.5, minf(1.7, float(s.h)) if k0 != "bunk" else 1.7, 0.001); if t.is_empty(): return false
		a.put(k0, t.p + t.n * 0.001, 0.0 if Craft.INFO[k0].place == "drop" else 0.8, t.rot, s.duplicate(true)); return true
	if k0.begins_with("u:"): return _unit(h, a, "k_base", job)
	if k0 == "bed" and h.items.any(func(i): return i.key == "bunk" and i.room == room): return true
	if k0 == "joinery": return _add(h, room, "cab_low", job)
	var i: Dictionary = Cat.items.get(k0, {}); if i.is_empty(): i = a.pick(k0, func(q): return Auto.size(q).x < (1.4 if k0 not in ["sofa", "rug"] else minf(3.1, maxf(a.hi.x - a.lo.x, a.hi.y - a.lo.y) - 0.3)) and (k0 != "plant" or q.place == "floor") and (k0 != "lamp" or q.place == "floor") and (k0 != "desk" or not q.key.begins_with("chair")))
	if i.is_empty(): return false
	var z := Auto.size(i)
	if i.place == "top":
		for t in Score.inside(h, room): var f := Score.info(t); if f.get("kind", "") in ["side table", "coffee table", "dresser", "storage", "bedside", "desk"] or t.key.begins_with("dine") or t.key == "k_base": var hy: float = Auto._v(f.hi).y if f.has("hi") else 0.9; a.put(i.key, Vector2(t.pos[0], t.pos[2]) + (Vector2(sin(t.rot), cos(t.rot)) * 0.3 if t.key == "k_base" else Vector2(0.15, 0).rotated(a.rng.randf() * TAU)), hy); return true
		return false
	if i.place == "ceil": a.put(i.key, (a.lo + a.hi) * 0.5, House.floor_of(h, room).height); return true
	if i.place == "wall":
		for t in 12: var e: Dictionary = a.edges[t % a.edges.size()]; var x: float = e.len * (0.25 + 0.5 * a.rng.randf()); if e.holes.all(func(q): return absf(q.rect.get_center().x - x) > q.rect.size.x * 0.5 + z.x * 0.6): a.put(i.key, e.a + (e.b - e.a).normalized() * x + Auto._n(e) * 0.012, 1.6, atan2(Auto._n(e).x, Auto._n(e).y)); return true
		return false
	if k0 == "rug": a.put(i.key, (a.lo + a.hi) * 0.5, 0.0, PI * 0.5 if z.x > z.z and a.hi.y - a.lo.y > a.hi.x - a.lo.x else 0.0); return true
	if i.key == "chair_desk": for d in Score.inside(h, room): if d.key.begins_with("desk"): var n := Vector2(sin(d.rot), cos(d.rot)); a.put(i.key, Vector2(d.pos[0], d.pos[2]) + n * 0.6, 0.0, d.rot + PI); return true
	var s := a.slot(z.x + 0.06, z.z + 0.45, z.y, 0.03); if s.is_empty(): s = a.slot(z.x, z.z + 0.05, minf(z.y, 0.6), 0.03)
	if s.is_empty(): return false
	a.stand(i, s, 0.03); return true
static func _middle(a: Auto, need: Vector2) -> Vector2:
	var y := a.lo.y + need.y * 0.5
	while y <= a.hi.y - need.y * 0.5 + 0.01:
		var x := a.lo.x + need.x * 0.5
		while x <= a.hi.x - need.x * 0.5 + 0.01:
			if a._free(Rect2(Vector2(x, y) - need * 0.5, need), -0.1): return Vector2(x, y)
			x += 0.15
		y += 0.15
	return Vector2.INF
static func _unit(h: Dictionary, a: Auto, k: String, job: Dictionary) -> bool:
	var L: Dictionary = Kitchen.LOOKS[Auto.LOOK[job.style].kitchen].d
	if k == "k_island":
		var c := _middle(a, Vector2(1.4 + 1.6, 0.95 + 1.6)); var t := 0.0
		if c == Vector2.INF: c = _middle(a, Vector2(0.95 + 1.6, 1.4 + 1.6)); t = PI * 0.5
		if c == Vector2.INF: return false
		a.put(k, c, 0.0, t, Auto._units(k, [["drawers", 0.7], ["doors", 0.7]], L)); return true
	var u: Array = {"k_tall": [["doors", 0.6]], "k_wall": [["doors", 0.8]]}.get(k, [["drawers", 0.6], ["hob", 0.6]]); var w := 0.0; for q in u: w += q[1]
	var s := a.slot(w, 1.2, 2.2 if k == "k_tall" else 0.92, 0.001); if s.is_empty(): return false
	a.put(k, s.p + s.n * 0.001, 0.0, s.rot, Auto._units(k, u, L)); return true
## Takes out what the client did not ask for, the biggest first
static func _make_room(h: Dictionary, room: String, w: Array, job: Dictionary) -> void:
	var need := []; for q in job.needs: if q[0] in ["have", "faces"] and q[2] is Array: need += q[2]
	var kind: String = House.room(h, room).kind; var must: Array = Score.ROOMS.get(kind, []); var l := Score.inside(h, room).filter(func(i): return not i.get("keep", false) and House.over(h, i) < 0.3 and Score.info(i).get("place", "") not in ["rug", "wall"] and i.key not in Blind.ALL and i.key != "b_mat")
	l = l.filter(func(i): return Score.counts(i, need) == 0.0 and must.all(func(m): return Score.counts(i, m[1]) == 0.0 or Score.many(h, room, m[1]) - Score.counts(i, m[1]) >= m[2] - 0.01))
	if "bunk" in w[2] if w[2] is Array else false: var b := Score.inside(h, room).filter(func(i): return Score.info(i).get("kind", "") == "bed" and i.key != "bunk"); if b: l = b
	if l.is_empty(): l = Score.inside(h, room).filter(func(i): return not i.get("keep", false) and Score.info(i).get("kind", "") in ["armchair", "dresser", "plant", "lamp", "ottoman", "side table"] and House.over(h, i) < 0.3 and Score.counts(i, w[2] if w[2] is Array else []) == 0.0)
	if w[2] is Array and "b_tub" in w[2]: l = Score.inside(h, room).filter(func(i): return i.key == "b_shower")
	if l.is_empty(): return
	l.sort_custom(func(x, y): return Auto.foot(x).get_area() > Auto.foot(y).get_area()); var gone: Dictionary = l[0]; var f := Auto.foot(gone).grow(0.02); h.items.erase(gone)
	for i in h.items.duplicate(): if f.has_point(Vector2(i.pos[0], i.pos[2])) and House.over(h, i) > 0.3 and House.over(h, i) < 1.2 and not i.get("keep", false): h.items.erase(i)
static func _face(h: Dictionary, rooms: Array, w: Array, job: Dictionary) -> void:
	for r in rooms:
		var a := Auto.new(h, r, job.style, job.lux, 5); for i in Score.inside(h, r): if House.over(h, i) < 0.3 and Score.info(i).get("place", "") not in ["rug", "wall"] and i.key not in Blind.ALL: a.taken.append(Auto.foot(i))
		var i := a.pick("armchair"); var z := Auto.size(i); var c := _middle(a, Vector2(z.x + 0.1, z.z + 0.1)); if c != Vector2.INF: a.put(i.key, c, 0.0, PI); return
		_make_room(h, r, w, job); a = Auto.new(h, r, job.style, job.lux, 5); c = _middle(a, Vector2(z.x + 0.1, z.z + 0.1)); if c != Vector2.INF: a.put(i.key, c, 0.0, PI); return
