class_name Architect extends RefCounted
## Changing the plan of the house: drag walls, doors, windows and stairs, and add, split, join, swap or remove rooms.
## It fills the screen, and works on a copy: the real house is neither drawn nor changed until Confirm, which builds everything once.
var hud: Hud; var main: Main; var level := 0; var sel := {}; var just := false; var ask_ := ""; var board: Board; var side: Control
func _init(h: Hud) -> void: hud = h; main = h.main
const KINDS := {"living": "Living room", "kitchen": "Kitchen", "bedroom": "Bedroom", "bath": "Bathroom", "ensuite": "Ensuite", "laundry": "Laundry", "study": "Study", "hall": "Hall", "store": "Storage", "garage": "Garage"}
const WIDE := 0.6 # how much of the screen the section takes
var draft := {}; var begun := ""; var past: Array[String] = []; var future: Array[String] = []; var zoom := 1.0; var slide := Vector2.ZERO

## The plan under the finger
class Board extends Builder.Sheet:
	var arc: Architect; var from := Vector2.ZERO; var held := {}; var pre := []; var by := 0.0; var moved := false; var down := false; var last := Vector2.ZERO
	func _init(a: Architect) -> void: super(a.draft, a.level); arc = a; clip_contents = true; mouse_filter = MOUSE_FILTER_STOP
	func st() -> Dictionary: return h.storeys[level]
	func fit() -> void:
		super(); arc.zoom = clampf(arc.zoom, 1.0, 6.0); var room := (arc.zoom - 1.0) * 0.5; arc.slide = arc.slide.clamp(-size * room, size * room); k *= arc.zoom; o = (o - size * 0.5) * arc.zoom + size * 0.5 + arc.slide; big_words = clampi(roundi(k * 0.3), 13, 22)
	func closer(by: float, p: Vector2) -> void: # what is under p stays under p
		var z := clampf(arc.zoom * by, 1.0, 6.0); arc.slide = (p - size * 0.5) * (1.0 - z / arc.zoom) + arc.slide * z / arc.zoom; arc.zoom = z; queue_redraw()
	var two := {}; var wide_ := 0.0; var mid_ := Vector2.ZERO; var pinched := false
	func _two(e: InputEvent) -> bool: # two fingers: apart and together for closer and further, side by side to slide
		if e is InputEventScreenTouch:
			if e.pressed: two[e.index] = e.position
			else: two.erase(e.index)
			if two.size() == 2: var v := two.values(); wide_ = maxf(1.0, (v[0] as Vector2).distance_to(v[1])); mid_ = (v[0] + v[1]) * 0.5; pinched = true; _let_go()
			return true
		if not e is InputEventScreenDrag: return false
		if two.has(e.index): two[e.index] = e.position
		if two.size() == 2: var v := two.values(); var w := maxf(1.0, (v[0] as Vector2).distance_to(v[1])); var m: Vector2 = (v[0] + v[1]) * 0.5; arc.slide += m - mid_; closer(w / wide_, m); wide_ = w; mid_ = m
		return true
	func _let_go() -> void: # the second finger came down: the first one was not dragging a wall after all
		if held.has("was"):
			if held.is == "stairs": var t: Dictionary = h.storeys[0].stairs[0]; t.x = held.was[0]; t.z = held.was[1]
			else: for q in st().openings: if q.id == held.id: q.clear(); q.merge(held.was)
		held = {}; pre = []; moved = false; queue_redraw()
	func plan(p: Vector2) -> Vector2: return (p - o) / k
	func hit(p: Vector2) -> Dictionary: # openings first, then stairs, walls and rooms
		var q := plan(p); var best := {}; var bd := 20.0 / k; var s := st()
		for d in s.openings: var m := Draft._place(s, d); var w := House.wall(s, d.wall); var u := (House.corner(s, w.b) - House.corner(s, w.a)).normalized(); var e := Geometry2D.get_closest_point_to_segment(q, m - u * d.w * 0.5, m + u * d.w * 0.5).distance_to(q); if e < bd: bd = e; best = {"is": "opening", "id": d.id}
		if best: return best
		if h.storeys.size() > 1: for t in h.storeys[0].stairs: if Stairs.foot(t, h.storeys[0].height).has_point(q): return {"is": "stairs", "id": t.id}
		bd = 18.0 / k; var l := Draft.rooms(s)
		for r in l: for i in r.poly.size():
			var c := Geometry2D.get_closest_point_to_segment(q, r.poly[i], r.poly[(i + 1) % r.poly.size()]); if c.distance_to(q) < bd: bd = c.distance_to(q); best = {"is": "wall", "id": r.id, "k": i, "at": [c.x, c.y]}
		if best: return best
		for r in l: if Geometry2D.is_point_in_polygon(q, r.poly): return {"is": "room", "id": r.id}
		return {}
	func edge() -> Dictionary: # the piece of wall that is chosen: between the corners where other walls meet it, or the whole line
		var l := Draft.rooms(st()); var r := Draft.find(l, arc.sel.id); if r.is_empty() or arc.sel.k >= r.poly.size(): return {}
		var e := Draft.side(r, arc.sel.k); if not arc.just: return Draft.whole(l, e)
		var t: float = arc.sel.at[1] if e.up else arc.sel.at[0]
		for q in l: for p in q.poly: # cut where another wall comes in
			if not Draft.same(p.x if e.up else p.y, e.c): continue
			var v: float = p.y if e.up else p.x; if v <= t and v > e.a: e.a = v
			if v > t and v < e.b: e.b = v
		return e
	func _draw() -> void:
		var s := st()
		if pre.is_empty():
			super()
			if arc.sel.get("is", "") == "wall": var e := edge(); if e: draw_line(at(Vector2(e.c, e.a) if e.up else Vector2(e.a, e.c)), at(Vector2(e.c, e.b) if e.up else Vector2(e.b, e.c)), UI.GREEN, 9.0); _grip(at(Vector2(e.c, (e.a + e.b) * 0.5) if e.up else Vector2((e.a + e.b) * 0.5, e.c)), e.up)
			if arc.sel.get("is", "") == "opening": for d in s.openings: if d.id == arc.sel.id: var m := Draft._place(s, d); var w := House.wall(s, d.wall); var u := (House.corner(s, w.b) - House.corner(s, w.a)).normalized(); draw_line(at(m - u * d.w * 0.5), at(m + u * d.w * 0.5), UI.GREEN, 9.0); _grip(at(m), absf(u.x) > 0.5)
			if arc.sel.get("is", "") == "stairs": for t in h.storeys[0].stairs: var f := Stairs.foot(t, h.storeys[0].height); draw_rect(Rect2(at(f.position), f.size * k), UI.GREEN, false, 4.0)
			if arc.sel.get("is", "") == "room": var r := House.room(h, arc.sel.id); if r: _size(House.outline(s, r).poly, Color.WHITE, 20.0)
			return
		var was := Draft.rooms(s)
		fit()
		for i in pre.size():
			var p := PackedVector2Array(); for v in pre[i].poly: p.append(at(v))
			draw_colored_polygon(p, UI.MIST if pre[i].poly != Draft.find(was, pre[i].id).get("poly", PackedVector2Array()) else Color("#f3f1ea")); p.append(p[0]); draw_polyline(p, UI.INK, maxf(2.0, k * 0.12))
		for r in pre: _size(r.poly, UI.INK, 0.0)
	func _grip(p: Vector2, across: bool) -> void:
		draw_circle(p, 15.0, UI.GREEN); var u := Vector2(1, 0) if across else Vector2(0, 1); if arc.sel.is == "opening": u = Vector2(1, 0) if across else Vector2(0, 1)
		for s in [-1.0, 1.0]: var t: Vector2 = p + u * 9.0 * s; var v := Vector2(-u.y, u.x) * 4.0; draw_polyline(PackedVector2Array([t - u * 4.0 * s + v, t, t - u * 4.0 * s - v]), Color.WHITE, 2.0, true)
	func _size(p: PackedVector2Array, c: Color, dy: float) -> void:
		var big := Rect2(); for b: Rect2 in Roof.rects(p): if b.get_area() > big.get_area(): big = b
		var t := "%.1f × %.1f m" % [big.size.x, big.size.y]; var f: Font = UI.bold; var w := f.get_string_size(t, 0, -1, big_words).x; var m := at(big.get_center()); draw_string(f, m + Vector2(-w * 0.5, 5.0 + dy), t, HORIZONTAL_ALIGNMENT_LEFT, -1, big_words, c)
	func _gui_input(e: InputEvent) -> void:
		if _two(e): accept_event(); return
		if e is InputEventMouseButton and e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]: closer(1.15 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1.0 / 1.15, e.position); accept_event(); return
		if pinched:
			if e is InputEventMouseButton and not e.pressed and two.size() < 2 or e is InputEventMouseButton and e.pressed: pinched = false
			if not (e is InputEventMouseButton and e.pressed): accept_event(); return
		if e is InputEventMouseMotion and down: _drag(e.position); accept_event(); return
		if not (e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT): return
		accept_event()
		if e.pressed:
			down = true; last = e.position; from = e.position; moved = false; held = hit(from)
			if arc.sel and arc.sel.is in ["wall", "opening", "stairs"]: # a chosen thing may be taken by its handle
				var m := grip(); if m.distance_to(from) < 30.0: held = arc.sel.duplicate()
			return
		if not down: return
		if not held.is_empty() or moved: _drag(e.position)
		down = false; var was := held; held = {}; if was.is_empty():
			if not moved: arc.pick({})
			return
		if not moved: arc.pick(hit(e.position) if arc.ask_ else was); return
		var l := pre; pre = []; queue_redraw(); arc.drop(was, l)
	func grip() -> Vector2:
		match arc.sel.is:
			"wall": var e := edge(); if e: return at(Vector2(e.c, (e.a + e.b) * 0.5) if e.up else Vector2((e.a + e.b) * 0.5, e.c))
			"opening": for d in st().openings: if d.id == arc.sel.id: return at(Draft._place(st(), d))
			"stairs": for t in h.storeys[0].stairs: return at(Vector2(t.x, t.z))
		return Vector2(-999, -999)
	func _drag(p: Vector2) -> void:
		if not moved and p.distance_to(from) < 10.0: return
		if held.is_empty() or held.is == "room": arc.slide += p - last if moved else p - from; moved = true; last = p; queue_redraw(); return # the paper is moved
		if not moved:
			moved = true; if held.is in ["wall", "opening", "stairs"]: arc.sel = held.duplicate()
		var d := (p - from) / k
		match held.is:
			"wall":
				var e := edge(); if e.is_empty(): return
				var l := Draft.rooms(st()); var to: float = snappedf(e.c + (d.x if e.up else d.y), 0.1)
				for s in h.storeys: for c in s.corners.values(): var v: float = c[0] if e.up else c[1]; if absf(v - e.c - (d.x if e.up else d.y)) < 0.16 and absf(v - e.c) > 0.01: to = v # lines up with another wall, on either floor
				var o_ := Draft.pull(l, e, to - e.c); if Draft.sound(o_, l): pre = o_
				elif arc.just: # right through the room behind it
					var gr := arc.grower(1.0 if to > e.c else -1.0); if gr == "": return
					var goes := [to]; for r in l: for v in r.poly: var c: float = v.x if e.up else v.y; if absf(c - to) < 0.7: goes.append(c)
					goes.sort_custom(func(a, b): return absf(a - to) < absf(b - to))
					for t in goes: var q_ := Draft.push(l, gr, e, t - e.c, arc.names()); if q_: pre = q_; break
			"opening":
				var s := st()
				for q in s.openings: if q.id == held.id: # along its wall, and round to the next one in the same room
					if not held.has("was"): held["was"] = q.duplicate(true); held["m"] = Draft._place(s, q); held["s"] = House.sides(s, House.wall(s, q.wall))
					var t: Vector2 = held.m + d; var best := {}; var bd := 1e9
					for w in s.walls: if House.sides(s, w) == held.s or House.sides(s, w).size() == held.s.size() and held.s.size() == 1 and House.sides(s, w)[0] == held.s[0]: var c := Geometry2D.get_closest_point_to_segment(t, House.corner(s, w.a), House.corner(s, w.b)); if c.distance_to(t) < bd: bd = c.distance_to(t); best = {"wall": w.id, "at": snappedf(c.distance_to(House.corner(s, w.a)), 0.05), "w": held.was.w}
					var z: Dictionary = q.duplicate(true); q.merge(best, true); if not House.settle(s, q): q.clear(); q.merge(z)
			"stairs":
				for t in h.storeys[0].stairs:
					if not held.has("was"): held["was"] = [t.x, t.z]
					var z := [t.x, t.z]; t.x = snappedf(held.was[0] + d.x, 0.05); t.z = snappedf(held.was[1] + d.y, 0.05); if not Draft.stands(h, t): t.x = z[0]; t.z = z[1]
		queue_redraw()

func open() -> void:
	draft = main.house.duplicate(true); begun = JSON.stringify(draft); past.clear(); future.clear(); zoom = 1.0; slide = Vector2.ZERO
	level = main.storey_of(main.stage.room.get("y", 0.0)); sel = {}; ask_ = ""; main.drop(); hud.get_viewport().disable_3d = true
	show()
func changed() -> bool: return JSON.stringify(draft) != begun
func close() -> void: ask_ = ""; sel = {}; hud.get_viewport().disable_3d = main.blind; draft = {}; hud.design()
## Leaves the house as it was. If something was changed it asks first.
func cancel() -> void:
	if not changed(): close(); return
	var c := hud._ask("Leave the house as it was?", 520); hud._say(c, "Your changes to the floor plan will be thrown away."); var r := UI.row(8); c.add_child(r)
	var a := UI.pill("Keep changing", hud.close_ask, true); a.name = "KeepChanging"; r.add_child(a); var b := UI.pill("Throw them away", func(): hud.close_ask(); close()); b.name = "ThrowAway"; r.add_child(b)
## Builds the house as it is on the plan, all at once
func confirm() -> void:
	if not changed(): close(); return
	var h := draft; ask_ = ""; sel = {}; var p := ColorRect.new(); p.color = UI.PAPER; p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); p.name = "Building"; hud.over.add_child(p); var l := UI.label("Building your plan", 34, UI.INK, UI.serif); p.add_child(l); Hud.pin(l, 0.5, 0.5)
	for i in 2: await main.get_tree().process_frame
	main.edit(func(): main.house.clear(); main.house.merge(h)); var id: String = main.stage.room.get("id", ""); if House.room(main.house, id).is_empty(): id = main.house.storeys[0].rooms[0].id
	close(); main.look_from("free"); main.go(id); main.stage.snap = true; var t := Time.get_ticks_msec()
	while main.stage.rig.last_pass < 2 and main.stage.rig.working() and Time.get_ticks_msec() - t < 12000: await main.get_tree().process_frame
	if is_instance_valid(p): p.queue_free()
## A change on the plan, with its own undo
func change(does: Callable) -> void:
	var was := JSON.stringify(draft); does.call(); if JSON.stringify(draft) == was: return
	past.append(was); future.clear(); if past.size() > 80: past.pop_front()
func _swap(a: Array[String], b: Array[String]) -> void:
	if a.is_empty(): return
	b.append(JSON.stringify(draft)); draft = Store.mend(JSON.parse_string(a.pop_back())); sel = {}; show()
func names() -> Array: # for new rooms
	return range(1, 200).map(func(n): return "room%d" % n).filter(func(n): return House.room(draft, n).is_empty()).slice(0, 6)
## The room that grows when the chosen wall is pushed this way: the one behind it
func grower(way: float) -> String:
	var l := Draft.rooms(st()); var e := board.edge(); if e.is_empty(): return ""
	var q := Vector2(e.c - way * 0.2, (e.a + e.b) * 0.5) if e.up else Vector2((e.a + e.b) * 0.5, e.c - way * 0.2)
	for r in l: if Geometry2D.is_point_in_polygon(q, r.poly): return r.id
	return ""
## The rooms on both sides of the chosen wall
func beside() -> Array:
	var l := Draft.rooms(st()); var q := Vector2(sel.at[0], sel.at[1]); return l.filter(func(r): return Draft.side_at(l, r.id, q) >= 0)
## Pushes a room on, to the far wall of the room behind this wall
func push(id: String) -> void:
	var l := Draft.rooms(st()); var k := Draft.side_at(l, id, Vector2(sel.at[0], sel.at[1])); if k < 0: return
	var e := Draft.side(Draft.find(l, id), k); var by := Draft.through(l, id, e); var o := Draft.push(l, id, e, by, names()) if by else []
	if o.is_empty(): hud.toast("It cannot go through here: what is left on one side would be too small."); return
	sel = {"is": "room", "id": id}; build(o, {}, id)
func show() -> void:
	if hud.which != "architect":
		hud._wipe("architect"); var bg := ColorRect.new(); bg.color = UI.PAPER; bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); bg.name = "Paper"; hud.veil = bg; hud.add_child(bg); hud.move_child(bg, 0); side = UI.sheet(14, 0); side.name = "PlanSheet"; side.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); hud.page.add_child(side)
	level = mini(level, draft.storeys.size() - 1); UI.clear(side); var v := UI.col(8); side.add_child(v); var t := UI.row(8); v.add_child(t); var no := UI.pill("Cancel", cancel, false, "", 50); no.name = "CancelPlan"; t.add_child(no); var n := UI.label("Floor plan", 24, UI.INK, UI.serif); n.size_flags_horizontal = Control.SIZE_EXPAND_FILL; n.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.add_child(n)
	if draft.storeys.size() > 1: for i in 2: t.add_child(UI.pill(["Ground floor", "Upstairs"][i], func(): level = i; sel = {}; show(), level == i, "", 46))
	var u := UI.round("undo-2", "Undo", func(): _swap(past, future), 50); u.disabled = past.is_empty(); u.modulate.a = 0.45 if u.disabled else 1.0; t.add_child(u); var w := UI.round("redo-2", "Redo", func(): _swap(future, past), 50); w.disabled = future.is_empty(); w.modulate.a = 0.45 if w.disabled else 1.0; t.add_child(w)
	for z in [["minus", "Further away", 1.0 / 1.5], ["plus", "Closer", 1.5]]: t.add_child(UI.round(z[0], z[1], func(): board.closer(z[2], board.size * 0.5), 50))
	var all := UI.pill("Whole plan", func(): zoom = 1.0; slide = Vector2.ZERO; board.queue_redraw(), false, "", 50); t.add_child(all); var ok := UI.pill("Confirm", confirm, true, "check", 50); ok.name = "ConfirmPlan"; t.add_child(ok)
	board = Board.new(self); board.name = "Board"; board.lit = sel.id if sel.get("is", "") == "room" else ""; board.size_flags_vertical = Control.SIZE_EXPAND_FILL; v.add_child(board)
	var f := Draft.faults(draft); var say := UI.label("", 15, UI.SOFT); say.name = "Hint"; say.custom_minimum_size = Vector2(100, 40); say.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; say.vertical_alignment = VERTICAL_ALIGNMENT_CENTER; v.add_child(say)
	say.text = {"join": "Tap the room next door to join with.", "swap": "Tap the room to change places with."}.get(ask_, ""); if say.text == "" and f: say.text = f[0][0] + ("" if f.size() == 1 else " And %d more to look at." % (f.size() - 1)); say.add_theme_color_override("font_color", Color("#a5472f"))
	if say.text == "": say.text = {"": "Tap a room, or drag a wall, a door, a window or the stairs. Two fingers zoom. The house is built when you confirm.", "room": "", "wall": "Drag the wall to where you want it. A wall of a hallway can go right through the next room.", "opening": "Drag it along the wall.", "stairs": "Drag the stairs. Both floors follow."}[sel.get("is", "")]
	var b := UI.row(8); b.name = "PlanTools"; b.custom_minimum_size.y = 48; v.add_child(b)
	match sel.get("is", ""):
		"room":
			b.add_child(UI.pill("Name", rename)); b.add_child(UI.pill("Split", split)); b.add_child(UI.pill("Join", func(): ask_ = "" if ask_ == "join" else "join"; show(), ask_ == "join")); b.add_child(UI.pill("Swap", func(): ask_ = "" if ask_ == "swap" else "swap"; show(), ask_ == "swap")); var gi := UI.pill("Add room inside", grow); gi.name = "AddInside"; b.add_child(gi); b.add_child(UI.pill("Remove", remove))
		"wall":
			b.add_child(UI.pill("Whole wall", func(): just = false; show(), not just)); b.add_child(UI.pill("Just this part", func(): just = true; show(), just)); b.add_child(UI.pill("Add door", func(): hole("door"))); if not outside(): b.add_child(UI.pill("Take out wall", func(): out(true))); b.add_child(UI.pill("Take out part", func(): out(false)))
			b.add_child(UI.pill("Add room", grow))
			if outside(): b.add_child(UI.pill("Add window", func(): hole("window")))
			else: for r in beside(): var pu := UI.pill("Push %s through" % str(r.name).left(14), func(): push(r.id)); pu.name = "Push_" + r.id; b.add_child(pu)
		"opening": b.add_child(UI.pill("Remove", unhole))
		"stairs":
			b.add_child(UI.pill("Turn", turn)); var s: Dictionary = draft.storeys[0].stairs[0]
			for q in [["u", "With a landing"], ["straight", "Straight"]]: b.add_child(UI.pill(q[1], func(): steps("kind", q[0]), s.kind == q[0]))
			for q in [["solid", "Solid"], ["open", "Open"]]: b.add_child(UI.pill(q[1], func(): steps("look", q[0]), s.get("look", "solid") == q[0]))
func pick(q: Dictionary) -> void:
	if ask_ and sel and q.get("is", "") == "room" and q.id != sel.id:
		var l := Draft.rooms(st()); var a: String = sel.id; var o := Draft.merge(l, a, q.id) if ask_ == "join" else Draft.swap(l, a, q.id); var into := {q.id: a} if ask_ == "join" else {}; ask_ = ""
		if o.is_empty(): hud.toast("Only rooms that share a wall can be joined."); show(); return
		build(o, into); return
	ask_ = ""; sel = q
	if sel.get("is", "") == "wall": var l := Draft.rooms(st()); just = beside().any(func(r): var k := Draft.side_at(l, r.id, Vector2(sel.at[0], sel.at[1])); return r.kind == "hall" and r.poly[k].distance_to(r.poly[(k + 1) % r.poly.size()]) < 2.3) # the end of a hallway moves by itself
	show()
func st() -> Dictionary: return draft.storeys[level]
## Builds the new plan, and says what no longer fitted
func build(l: Array, into := {}, doors := "") -> void: # doors: parts that were cut off get a door to this room
	var r := [{}]; change(func():
		r[0] = Draft.apply(draft, level, l, into)
		if doors: for q in l: if q.id != doors and (q.has("from") or Draft.faults(draft).any(func(f): return f[1] == q.id and "no way" in f[0])): Draft.door(draft, level, doors, q.id)
	); var s := []; var a: int = r[0].get("away", 0); var g: int = r[0].get("gone", 0)
	if a: s.append("%d %s no longer fitted and went to storage." % [a, "piece" if a == 1 else "pieces"])
	if g: s.append("%d %s had no room." % [g, "door or window" if g == 1 else "doors or windows"])
	if s: hud.toast(" ".join(s))
	if sel.has("id") and sel.is == "room" and House.room(draft, sel.id).is_empty(): sel = {}
	if hud.which == "architect": show()
func drop(was: Dictionary, l: Array) -> void: # a drag is over
	match was.is:
		"wall":
			if l.is_empty(): show(); return
			var e := board.edge(); sel = {}; build(l) if e else show()
		"opening":
			for q in st().openings: if q.id == was.id and was.has("was"): var now: Dictionary = q.duplicate(true); q.clear(); q.merge(was.was); change(func(): q.clear(); q.merge(now))
			show()
		"stairs":
			if was.has("was"): var t: Dictionary = draft.storeys[0].stairs[0]; var now := [t.x, t.z]; t.x = was.was[0]; t.z = was.was[1]; _stairs(func(): t.x = now[0]; t.z = now[1])
			show()
		_: show()
func _stairs(does: Callable) -> void: var n := [0]; change(func(): does.call(); n[0] = Draft.make_way(draft)); if n[0]: hud.toast("%d %s stood in the way and went to storage." % [n[0], "piece" if n[0] == 1 else "pieces"])
func turn() -> void:
	var s: Dictionary = draft.storeys[0].stairs[0]; var t := s.duplicate()
	for k in 3: t.turn = (int(t.turn) + 1) % 4; if Draft.stands(draft, t): _stairs(func(): s.turn = t.turn); show(); return
	hud.toast("There is no room to turn the stairs here.")
func steps(k: String, x: String) -> void:
	var s: Dictionary = draft.storeys[0].stairs[0]; var t: Dictionary = s.duplicate(); t[k] = x
	if not Draft.stands(draft, t): hud.toast("There is no room for those stairs here."); return
	_stairs(func(): s[k] = x); show()
func split() -> void:
	var o := Draft.split(Draft.rooms(st()), sel.id, Draft.fresh(draft)); if o: o[-1]["from"] = sel.id
	if o.is_empty(): hud.toast("This room is too small to split."); return
	build(o, {}, sel.id)
func remove() -> void:
	if st().rooms.size() < 2: hud.toast("A floor needs at least one room."); return
	var id: String = sel.id; for s in draft.storeys[0].get("stairs", []): if draft.storeys.size() > 1 and Geometry2D.is_point_in_polygon(Vector2(s.x, s.z), Draft.find(Draft.rooms(st()), id).get("poly", PackedVector2Array())): hud.toast("The stairs are in this room."); return
	sel = {}; build(Draft.rooms(st()).filter(func(r): return r.id != id))
func outside() -> bool: return Draft.outside(Draft.rooms(st()), sel.id, int(sel.k), Vector2(sel.at[0], sel.at[1]))
func hole(kind: String) -> void:
	var done := [false]; change(func(): done[0] = Draft.hole(draft, level, sel.id, Vector2(sel.at[0], sel.at[1]), kind)); if not done[0]: hud.toast("There is no room for it here.")
	show()
func out(whole: bool) -> void: # the wall between two rooms goes, all of it or a wide part
	var s := st(); var q := Vector2(sel.at[0], sel.at[1]); var best := {}; var bd := 1e9
	for w in s.walls: if sel.id in House.sides(s, w): var d := Geometry2D.get_closest_point_to_segment(q, House.corner(s, w.a), House.corner(s, w.b)).distance_to(q); if d < bd: bd = d; best = w
	if best: var r := [[]]; change(func(): r[0] = Draft.open_up(draft, s, best, q.distance_to(House.corner(s, best.a)), "", whole)); if r[0][0]: hud.toast(r[0][0]) # inner
	else: sel = {}; hud.toast("The wall is out. After you confirm, tap the opening in the room to put a half wall, slats, glass, shelves, columns or an arch there.")
	show()
func unhole() -> void: var id: String = sel.id; sel = {}; change(func(): var l: Array = st().openings; for o in l.duplicate(): if o.id == id: l.erase(o)); show()
## A new room: inside one of the rooms at this wall, or against the outside of the house
var where := ""
func grow() -> void:
	var l := Draft.rooms(st()); var places := []; if sel.is == "room": places = [[sel.id, "Inside " + str(Draft.find(l, sel.id).name)]]
	else:
		for r in beside(): places.append([r.id, "Inside " + str(r.name)])
		if outside(): places.append(["", "Outside, against this wall"])
	if not places.any(func(p): return p[0] == where): where = places[0][0]
	var c := hud._ask("A new room", 640); if places.size() > 1: var a := UI.row(8); c.add_child(a); for p in places: var b := UI.pill(p[1], func(): where = p[0]; grow(), where == p[0]); b.name = "In_" + (p[0] if p[0] else "outside"); a.add_child(b)
	var g := HFlowContainer.new(); g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); c.add_child(g)
	for k in KINDS: var b := UI.pill(KINDS[k], func(): hud.close_ask(); add(k, where)); b.name = "Kind_" + k; g.add_child(b)
func add(kind: String, into: String) -> void:
	var l := Draft.rooms(st()); var id := Draft.fresh(draft); var tries := []; var from: String = into if into else sel.id
	if into == "":
		var o := Draft.add(l, sel.id, int(sel.k), id, kind, KINDS[kind])
		if o: tries = [o]
	else: # of the best few, the one that spoils fewest doors
		var r := Draft.find(l, into); var at: Vector2 = Vector2(sel.at[0], sel.at[1]) if sel.has("at") else board.plan(board.from) if Geometry2D.is_point_in_polygon(board.plan(board.from), r.poly) else r.poly[0]; tries = Draft.inside(l, into, at, Draft.side_at(l, into, at) if sel.is == "wall" else -1, id, kind, KINDS[kind])
		if tries.is_empty(): tries = Draft.inside(l, into, at, -1, id, kind, KINDS[kind])
	if tries.is_empty(): hud.toast("There is no room for it here."); return
	var best: Array = tries[0]; var bad := 1e9
	for o in tries.slice(0, 6) if tries.size() > 1 else []:
		var h := draft.duplicate(true); var res := Draft.apply(h, level, o); Draft.door(h, level, from, id); var b: float = res.gone * 2.0 + Draft.faults(h).filter(func(f): return "window" not in f[0]).size(); if b < bad: bad = b; best = o
	sel = {"is": "room", "id": id}; change(func(): Draft.apply(draft, level, best); Draft.door(draft, level, from, id); if kind != "store" and kind != "hall": Draft.window(draft, level, id)); show()
func rename() -> void:
	var r := House.room(draft, sel.id); var c := hud._ask("This room", 560); var e := LineEdit.new(); e.text = r.name; e.max_length = 24; e.name = "RoomName"; e.select_all_on_focus = true; c.add_child(e); var kind := [r.kind]; var g := HFlowContainer.new(); g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); c.add_child(g); var l := {}
	for k in KINDS: var b := UI.pill(KINDS[k], Callable(), r.kind == k); l[k] = b; g.add_child(b); b.pressed.connect(func(): e.text = KINDS[k] if e.text in [r.name, KINDS.get(kind[0], "")] else e.text; kind[0] = k; for z in l: UI.chosen(l[z], z == k))
	var q := UI.row(); c.add_child(q); q.add_child(UI.pill("Save", func(): hud.close_ask(); change(func(): r.name = e.text.strip_edges() if e.text.strip_edges() else KINDS[kind[0]]; r.kind = kind[0]); show(), true, "", 54))
