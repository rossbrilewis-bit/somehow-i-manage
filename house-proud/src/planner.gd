class_name Planner extends RefCounted
## Ready-made kitchens that fit themselves to the room, and the check that says what would annoy a cook.
const SHAPES := {"one": "One wall", "galley": "Two walls", "ell": "L-shape", "u": "U-shape", "isle": "L-shape and island", "line": "One wall and island"}
const NEED := 0.9 # metres to walk through
## The parts of a wall with nothing in the way between two heights, as [from, to]
static func spaces(w: Dictionary, low: float, high: float) -> Array:
	var o := [[0.0, float(w.len)]]
	for r: Rect2 in w.rects:
		if r.position.y >= high or r.end.y <= low: continue
		var n := []; var a: float = r.position.x - 0.06; var b: float = r.end.x + 0.06
		for q in o:
			if a > q[0]: n.append([q[0], minf(q[1], a)])
			if b < q[1]: n.append([maxf(q[0], b), q[1]])
		o = n
	return o.filter(func(q): return q[1] - q[0] > 0.3)
static func _best(l: Array) -> Array:
	var b := [0.0, 0.0]
	for q in l: if q[1] - q[0] > b[1] - b[0]: b = q
	return b
static func _piece(key: String, w: Dictionary, x: float, y: float, units: Array, look: Dictionary, more := {}) -> Dictionary:
	var d: Dictionary = Craft.INFO[key].set.duplicate(true); d.merge(more, true); d.units = units.map(func(u): return {"k": u[0], "w": snappedf(u[1], 0.001)}); d.w = Kitchen.total(d.units); dress(d, look)
	var p: Vector3 = w.a + w.u * x + w.n * 0.001; d.merge({"key": key, "pos": [p.x, w.a.y + y, p.z], "rot": atan2(w.n.x, w.n.z)}); return d
static func dress(d: Dictionary, look: Dictionary) -> void: for k in look: if d.has(k): d[k] = look[k].duplicate() if look[k] is Dictionary else look[k]
## Base units for a stretch: what must be there, with drawers and cupboards filling up the rest
static func _row(width: float, must: Array, corner_l: bool, corner_r: bool) -> Array:
	var fixed := 0.0; for u in must: fixed += u[1]
	var o := []; var left := width - fixed - (0.64 if corner_l else 0.0) - (0.64 if corner_r else 0.0)
	if left < -0.01: return []
	if corner_l: o.append(["corner", 0.64])
	var gaps := must.size() + 1; var share := left / gaps if left / gaps >= 0.3 else 0.0
	if share == 0.0: # too narrow for one between each: all of it on one side
		if left >= 0.25: o.append(["drawers", left]); left = 0.0
		for u in must: o.append(u.duplicate())
		if left > 0.0: o[-1][1] = minf(o[-1][1] + left, Kitchen.UNITS[o[-1][0]].lim[1])
	else:
		for i in gaps:
			o.append(["drawers" if i % 2 == 0 else "doors", share])
			if i < must.size(): o.append(must[i].duplicate())
	if corner_r: o.append(["corner", 0.64])
	return o
## Wall units over a base run: a hood over the hob, cupboards either side, nothing across a window
static func _above(w: Dictionary, x0: float, x1: float, base: Array, base_x0: float, look: Dictionary) -> Array:
	var o := []; var hx := []; var x := base_x0
	for u in base:
		if u[0] in Kitchen.HOBS: hx = [x, x + u[1]]
		x += u[1]
	for q in spaces(w, 1.2, 2.4):
		var a := maxf(q[0], x0); var b := minf(q[1], x1); if b - a < 0.35: continue
		var units := []
		if hx and hx[0] >= a - 0.01 and hx[1] <= b + 0.01:
			if hx[0] - a >= 0.25: units.append(["doors", hx[0] - a])
			elif hx[0] - a > 0.1: units.append(["gap", hx[0] - a])
			else: a = hx[0]
			units.append(["hood", hx[1] - hx[0]])
			if b - hx[1] >= 0.25: units.append(["glass" if b - hx[1] < 1.3 else "doors", b - hx[1]])
			else: b = hx[1]
		else: units = [["doors", b - a]]
		o.append(_piece("k_wall", w, (a + b) * 0.5, 1.45, units, look))
	return o
## The walls of a room that can carry this kitchen, the best first: [{wall, items, score}]. Runs are as long as the doors, windows and corners let them be.
static func options(shape: String, shell: Shell, look: Dictionary, room: String) -> Array:
	var all := []; for v in shell.walls.values(): if v.key.get_slice(":", 1) == room and not all.any(func(q): return q.wall == v.wall and q.n == v.n): all.append(v)
	var found := []
	for w in all:
		var best := {}
		for flip in [false, true]:
			for trim in [[0.0, 0.0], [0.0, 0.5], [0.5, 0.0], [0.0, 0.95], [0.95, 0.0], [0.95, 0.95]]: # a little shorter at one end can keep a door free
				var r := _try(shape, w, flip, all, look, trim)
				if r and not _shuts(r.items, all) and (best.is_empty() or r.score > best.score): best = r
		if best: best["wall"] = w; found.append(best)
	found.sort_custom(func(a, b): return a.score > b.score); return found
static func least(units: Array) -> float: # the narrowest it can become
	return maxf(0.4, units.reduce(func(m, u): return minf(m, Kitchen.UNITS[u.k].lim[0] if Kitchen.UNITS[u.k].get("flex", false) else u.w), 9.0))
## Makes a row of units this wide: first everything a little narrower, then without the plain cupboards, then without the rest
static func squeeze(units: Array, wide: float) -> Array:
	var some := units.filter(func(u): return Kitchen.UNITS[u.k].get("flex", false) and Kitchen.UNITS[u.k].lim[0] <= wide or u.w <= wide + 0.004) # what cannot fit by itself goes first
	var o := Kitchen.stretch(some if some else units, wide)
	while Kitchen.total(o) > wide + 0.004 and o.size() > 1:
		var k := -1; for i in o.size(): if o[i].k in ["drawers", "doors", "glass", "gap", "wine"] and (k < 0 or o[i].w < o[k].w): k = i
		if k < 0: for i in o.size(): if o[i].w > wide + 0.004: k = i
		o.remove_at(k if k >= 0 else o.size() - 1); o = Kitchen.stretch(o, wide)
	return o
## Does anything stand where a door opens?
static func _shuts(items: Array, all: Array) -> bool:
	for w in all:
		for q in _doorways(w):
			for i in items:
				if not i.has("units") or i.key == "k_wall": continue
				var hw := Kitchen.total(i.units) * 0.5 - 0.01; var deep: float = i.d + 0.03; var z0 := 0.0; if i.key == "k_island": deep = (i.d + 0.035 + i.over) * 0.5; z0 = -deep
				if _hit(q.area, PackedVector2Array([_where(i, -hw, z0), _where(i, hw, z0), _where(i, hw, deep), _where(i, -hw, deep)])): return true
	return false
## The floor each door and slider needs, to open and to walk through
static func _doorways(w: Dictionary) -> Array:
	var o := []; var a := Vector2(w.a.x, w.a.z); var u := Vector2(w.u.x, w.u.z); var n := Vector2(w.n.x, w.n.z)
	for h in w.get("holes", []):
		var r: Rect2 = h.rect; if r.position.y > 0.05: continue
		var deep := 0.85 if h.o.type == "door" else 0.6; o.append({"o": h.o, "area": PackedVector2Array([a + u * r.position.x + n * 0.03, a + u * r.end.x + n * 0.03, a + u * r.end.x + n * deep, a + u * r.position.x + n * deep])})
	return o
static func _facing(all: Array, w: Dictionary) -> Dictionary:
	for v in all: if v.n.dot(w.n) < -0.95 and absf((v.a - w.a).dot(w.n)) > 1.0: return v
	return {}
static func _next(all: Array, w: Dictionary, right: bool) -> Dictionary:
	# the wall round the corner
	var c: Vector3 = w.a + w.u * (w.len if right else 0.0)
	for v in all: if absf(v.n.dot(w.n)) < 0.1 and ((v.a if right else v.a + v.u * v.len) as Vector3).distance_to(c) < 0.1: return v
	return {}
static func _try(shape: String, w: Dictionary, right: bool, all: Array, look: Dictionary, trim: Array) -> Dictionary:
	var o := []; var need_corner := shape in ["ell", "u", "isle"]; var deep := 0.622; var run := []; var list := spaces(w, 0.0, 0.92); var tall_l := spaces(w, 0.0, 2.4)
	if need_corner: # the stretch must reach the corner
		for q in list: if right and q[1] > w.len - 0.03 or not right and q[0] < 0.03: run = q
	else: run = _best(list)
	if run.is_empty(): return {}
	run = [run[0] + (trim[0] if not need_corner or right else 0.0), run[1] - (trim[1] if not need_corner or not right else 0.0)]; if run[1] - run[0] < (1.26 if shape == "one" else 1.8): return {}
	var side := {}; var srun := []; var side2 := {}; var srun2 := []
	if need_corner:
		side = _next(all, w, right); if side.is_empty(): return {}
		for q in spaces(side, 0.0, 0.92): if right and q[0] < 0.03 or not right and q[1] > side.len - 0.03: srun = q
		if srun.is_empty() or srun[1] - srun[0] < 1.9: return {}
		var sw: float = minf(srun[1] - srun[0], 2.9); srun = [deep + 0.001, sw] if right else [side.len - sw, side.len - deep - 0.001]
	if shape == "u":
		side2 = _next(all, w, not right); if side2.is_empty() or run[1] - run[0] < w.len - 0.05 or w.len < 2.9 or w.len > 6.2: return {}
		for q in spaces(side2, 0.0, 0.92): if not right and q[0] < 0.03 or right and q[1] > side2.len - 0.03: srun2 = q
		if srun2.is_empty() or srun2[1] - srun2[0] < 1.9: return {}
		var sw: float = minf(srun2[1] - srun2[0], 2.6); srun2 = [deep + 0.001, sw] if not right else [side2.len - sw, side2.len - deep - 0.001]
	var a: float = run[0]; var b: float = run[1]
	if shape != "u" and b - a > 5.2:
		if right: a = b - 5.2
		elif need_corner: b = a + 5.2
		else: var m := (a + b) * 0.5; a = m - 2.6; b = m + 2.6
	# tall units go at the end away from the corner, where no window is in the way
	var tw := 1.54 if b - a > 4.0 else 0.94; var at_right := not right; var tx := [b - tw, b] if at_right else [a, a + tw]; var tall_ok := false; var side_tall := false
	if shape != "u" and b - a > 2.5: for q in tall_l: if tx[0] >= q[0] - 0.001 and tx[1] <= q[1] + 0.001: tall_ok = true
	if not tall_ok and not need_corner: at_right = false; tx = [a, a + tw]; for q in tall_l: if b - a > 2.5 and tx[0] >= q[0] - 0.001 and tx[1] <= q[1] + 0.001: tall_ok = true
	if tall_ok:
		o.append(_piece("k_tall", w, (tx[0] + tx[1]) * 0.5, 0.0, ([["fridge", 0.94], ["tower", 0.6]] if at_right else [["tower", 0.6], ["fridge", 0.94]]) if tw > 1.0 else [["fridge", 0.94]], look))
		if at_right: b = tx[0]
		else: a = tx[1]
	var oven := tall_ok and tw > 1.0; var hob := ["hob" if oven else "cook", 0.8 if oven else 0.6]; var wet := [["dish_in", 0.6], ["sink", 0.8]]; var alone := shape in ["one", "line"]
	var must := [hob] if not alone else ([["sink", 0.6], ["dish_in", 0.6], hob] if b - a < 2.9 else [["dish_in", 0.6], ["sink", 0.6], ["drawers", 0.6], hob])
	if alone and must[1][0] == "sink": must = [["dish_in", 0.6], ["sink", 0.6], hob] if b - a < 2.6 else must
	if alone and b - a < 1.85: must = [["sink", 0.6], ["cook", 0.6]]
	var units := _row(b - a, must, need_corner and not right or shape == "u", need_corner and right or shape == "u")
	if units.is_empty(): return {}
	o.append(_piece("k_base", w, (a + b) * 0.5, 0.0, units, look)); o.append_array(_above(w, a, b, units, a, look))
	if need_corner:
		var u2 := _row(srun[1] - srun[0], wet, false, false); if u2.is_empty(): return {}
		o.append(_piece("k_base", side, (srun[0] + srun[1]) * 0.5, 0.0, u2, look))
	if shape == "u":
		var free_w: float = srun2[1] - srun2[0]; var t2 := 0.94; var end: Array = [srun2[1] - t2, srun2[1]] if not right else [srun2[0], srun2[0] + t2]; var ok := false
		for q in spaces(side2, 0.0, 2.4): if end[0] >= q[0] - 0.001 and end[1] <= q[1] + 0.001: ok = true
		if ok and free_w > 1.5: o.append(_piece("k_tall", side2, (end[0] + end[1]) * 0.5, 0.0, [["fridge", t2]], look)); srun2 = [srun2[0], end[0]] if not right else [end[1], srun2[1]]
		o.append(_piece("k_base", side2, (srun2[0] + srun2[1]) * 0.5, 0.0, _row(srun2[1] - srun2[0], [], false, false), look))
	if shape == "galley":
		var v := _facing(all, w); if v.is_empty(): return {}
		var gap := absf((v.a - w.a).dot(w.n)); var q := _best(spaces(v, 0.0, 0.92)); if gap < 2.15 or q[1] - q[0] < 1.8: return {}
		var m: float = (w.a + w.u * (a + b) * 0.5 - v.a).dot(v.u); var W: float = minf(q[1] - q[0], b - a); m = clampf(m, q[0] + W * 0.5, q[1] - W * 0.5); var u3 := _row(W, wet, false, false); if u3.is_empty(): return {}
		o.append(_piece("k_base", v, m, 0.0, u3, look))
	if shape in ["isle", "line"]:
		var v := _facing(all, w); var gap: float = absf((v.a - w.a).dot(w.n)) if v else 9.0; if gap < 3.6: return {}
		var lo := a; var hi := b # clear of the run round the corner, too
		if need_corner:
			if right: hi = minf(hi, w.len - deep - 1.05)
			else: lo = maxf(lo, deep + 1.05)
		var W := clampf(minf(hi - lo, 2.6), 0.0, 2.6); if W < 1.4: return {}
		var d: Dictionary = Craft.INFO.k_island.set.duplicate(true); d.units = Kitchen.stretch([{"k": "drawers", "w": W / 3}, {"k": "doors", "w": W / 3}, {"k": "drawers", "w": W / 3}], W); d.w = Kitchen.total(d.units); dress(d, look); var out: float = 0.62 + 1.08 + (d.d + 0.035 + d.over) * 0.5; var p: Vector3 = w.a + w.u * (lo + hi) * 0.5 + w.n * out; d.merge({"key": "k_island", "pos": [p.x, w.a.y, p.z], "rot": atan2(-w.n.x, -w.n.z)}); o.append(d)
		var n := int((W - 0.1) / 0.6)
		for i in n: var s: Vector3 = p + w.u * (W * (i + 0.5) / n - W * 0.5) + w.n * 0.72; o.append({"key": "stool_open", "pos": [s.x, w.a.y, s.z], "rot": atan2(-w.n.x, -w.n.z), "tint": "#d8cbb4"})
	var score := 0.0; for i in o: if i.has("units"): score += i.w if i.key != "k_wall" else i.w * 0.5
	if tall_ok: score += 2.0
	for r: Rect2 in side.get("rects", []): if r.position.y > 0.9 and r.position.x > srun[0] - 0.3 and r.end.x < srun[1] + 0.3: score += 1.5 # a sink that looks out of a window
	return {"items": o, "score": score}

# ---- the check
static func _where(it: Dictionary, x: float, z: float) -> Vector2: var p := Transform3D(Basis(Vector3.UP, float(it.rot)), Vector3(it.pos[0], it.pos[1], it.pos[2])) * Vector3(x, 0, z); return Vector2(p.x, p.z)
static func _foot(p: Piece) -> PackedVector2Array:
	var b := p.box; var o := PackedVector2Array()
	for q in [Vector2(b.position.x, b.position.z), Vector2(b.end.x, b.position.z), Vector2(b.end.x, b.end.z), Vector2(b.position.x, b.end.z)]: o.append(_where(p.it, q.x, q.y))
	return o
static func _hit(a: PackedVector2Array, b: PackedVector2Array) -> bool:
	var s := 0.0
	for q in Geometry2D.intersect_polygons(a, b): s += absf(_area(q))
	return s > 0.004
static func _area(p: PackedVector2Array) -> float:
	var s := 0.0
	for i in p.size(): s += p[i].cross(p[(i + 1) % p.size()])
	return s * 0.5
static func _name(p: Piece) -> String: return str(p.info.get("name", "something")).to_lower()
## What is wrong with the kitchen, worst first: {bad, text, id}
static func check(stage: Stage) -> Array:
	var bad := []; var tips := []; var fix := {"sink": [], "hob": [], "cold": [], "dish": []}; var runs := []; var hoods := []; var solid := []
	var say := func(serious: bool, text: String, id := "") -> void: (bad if serious else tips).append({"bad": serious, "text": text, "id": id})
	for p: Piece in stage.pieces.values():
		var pl: String = p.info.get("place", "")
		if p.it.has("units"):
			runs.append(p); var d: float = p.box.end.z
			for q in Kitchen.spans(p.it.merged(p.info.set)):
				var c: float = (q.x0 + q.x1) * 0.5; var u := {"p": _where(p.it, c, d), "run": p, "x0": q.x0, "x1": q.x1, "k": q.k}
				if q.k in Kitchen.SINKS: fix.sink.append(u)
				elif q.k in Kitchen.HOBS: fix.hob.append(u)
				elif q.k in Kitchen.COLD: fix.cold.append(u)
				elif q.k in ["dish", "dish_in"]: fix.dish.append(u)
				elif q.k in Kitchen.HOODS: hoods.append(_where(p.it, c, 0.3))
		if pl in ["floor", "drop"] and p.info.get("kind", "") != "rug": solid.append(p)
	if runs.is_empty(): return []
	for k in [["sink", "There is no sink yet."], ["hob", "There is nothing to cook on yet."], ["cold", "There is no fridge yet."]]: if fix[k[0]].is_empty(): say.call(false, k[1])
	# doors and sliders need room to open and to walk through
	var seen := {}
	for w in stage.shell.walls.values():
		for h in _doorways(w):
			if seen.has(h.o.id): continue
			for p: Piece in solid: if p.box.size.y > 0.25 and (p.it.has("units") or h.o.type == "door") and _hit(h.area, _foot(p)): say.call(true, "%s: in the way of a %s." % [_name(p).capitalize(), "door" if h.o.type == "door" else "sliding door"], p.it.id); seen[h.o.id] = 1; break
		for p: Piece in runs: # windows covered up
			if p.it.key == "k_island" or p.transform.basis.z.dot(w.n) < 0.9 or absf((p.position - w.a).dot(w.n)) > 0.2: continue
			var x: float = (p.position - w.a).dot(w.u); var y0: float = p.position.y - w.a.y; var q := Rect2(x + p.box.position.x + 0.02, y0 + 0.02, p.box.size.x - 0.04, (float(p.it.h) if p.it.key != "k_base" else 0.9) - 0.04)
			for h in w.get("holes", []): if h.o.type != "door" and q.intersects(h.rect) and h.rect.position.y > 0.05: say.call(true, "%s: in front of a window." % _name(p).capitalize(), p.it.id); break
	# room to stand and pass in front of every run
	for p: Piece in runs:
		if p.it.key == "k_wall": continue
		var b := p.box; var near := 9.0; var who: Piece
		for q: Piece in solid:
			if q == p or q.box.size.y < 0.4 or q.info.get("kind", "") in ["stool", "dining"] and not q.it.key.begins_with("dine"): continue
			for k in range(1, 18):
				var z := b.end.z + 0.05 * k; if z - b.end.z >= minf(near, NEED): break
				if _hit(PackedVector2Array([_where(p.it, b.position.x + 0.03, b.end.z + 0.004), _where(p.it, b.end.x - 0.03, b.end.z + 0.004), _where(p.it, b.end.x - 0.03, z), _where(p.it, b.position.x + 0.03, z)]), _foot(q)):
					if q.it.has("units") and absf(q.transform.basis.z.dot(p.transform.basis.z)) < 0.1 and _hit(_grow(p, 0.05), _foot(q)): break # the run round the corner
					near = z - b.end.z; who = q; break
		if who: say.call(true, "Only about %d cm between the %s and the %s. Leave 90 cm or more." % [roundi((near - 0.025) * 100), _name(p), _name(who)], p.it.id)
	for h in fix.hob:
		for s in fix.sink: if h.run == s.run and maxf(h.x0 - s.x1, s.x0 - h.x1) < 0.29: say.call(true, "The hob is right beside the sink. Put 30 cm of worktop between them.", h.run.it.id)
		if h.run.it.key == "k_base":
			for q: Rect2 in h.run.cuts: if q.end.x > h.x0 + 0.03 and q.position.x < h.x1 - 0.03: say.call(true, "The hob is under a window: curtains and draughts do not mix with heat.", h.run.it.id); break
			if not hoods.any(func(q): return q.distance_to(h.p) < 0.75): say.call(false, "There is no hood above the hob.", h.run.it.id)
			for t: Piece in runs: if t.it.key == "k_tall" and t.transform.basis.z.dot(h.run.transform.basis.z) > 0.9 and h.run.position.distance_to(t.position) < 9.0: var x: float = (t.position - h.run.position).dot(h.run.transform.basis.x); var g := maxf(x - Kitchen.total(t.it.units) * 0.5 - h.x1, h.x0 - x - Kitchen.total(t.it.units) * 0.5); if absf((t.position - h.run.position).dot(h.run.transform.basis.z)) < 0.2 and g > -0.05 and g < 0.14: say.call(false, "The hob is tight against a tall unit. Leave 15 cm for pan handles.", h.run.it.id)
	if fix.sink and fix.hob and fix.cold:
		var s: Vector2 = fix.sink[0].p; var h: Vector2 = fix.hob[0].p; var c: Vector2 = fix.cold[0].p; var way := s.distance_to(h) + h.distance_to(c) + c.distance_to(s)
		if way > 8.0: say.call(false, "Sink, hob and fridge are far apart: %.1f metres to go round them. Under 8 is easier." % way)
	if fix.dish and fix.sink and fix.dish.all(func(q): return fix.sink.all(func(s): return s.p.distance_to(q.p) > 1.5)): say.call(false, "The dishwasher is a long drip from the sink. Put it beside it.", fix.dish[0].run.it.id)
	return bad + tips
static func _grow(p: Piece, m: float) -> PackedVector2Array:
	var b := p.box; var o := PackedVector2Array()
	for q in [Vector2(b.position.x - m, b.position.z), Vector2(b.end.x + m, b.position.z), Vector2(b.end.x + m, b.end.z), Vector2(b.position.x - m, b.end.z)]: o.append(_where(p.it, q.x, q.y))
	return o
## Things on a worktop belong to it, so that they move with it
static func settle(h: Dictionary) -> void:
	for i in h.items:
		if i.has("on") or i.pos[1] < 0.5 or i.has("units") or Cat.items.get(i.key, {}).get("place", "") != "top": continue
		for r in h.items:
			if not r.has("units") or r.key == "k_wall" or r.key == "k_tall": continue
			var v := Transform3D(Basis(Vector3.UP, float(r.rot)), Vector3(r.pos[0], r.pos[1], r.pos[2])).affine_inverse() * Vector3(i.pos[0], i.pos[1], i.pos[2]); if absf(v.x) < Kitchen.total(r.units) * 0.5 and absf(v.z) < 0.7: i["on"] = r.id
