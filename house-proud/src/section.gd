class_name Section extends RefCounted
## The piece of land the house stands on. Seen from above with the lake at the top and the street at the bottom; the house is dragged and turned, and the real view beside it follows.
## Saved as house.site: size, x and z (the house from the middle of the section), turn (degrees clockwise), pool (how much is kept free for one, and where).
const SIZES := {"compact": ["Compact", 24.0, 26.0], "medium": ["Medium", 30.0, 32.0], "large": ["Large", 38.0, 40.0], "wide": ["Very large", 50.0, 52.0]}
const POOLS := {"": ["No pool", 0.0, 0.0], "plunge": ["Plunge pool", 4.0, 3.0], "family": ["Family pool", 8.0, 4.0], "lap": ["Lap pool", 15.0, 3.0]}
const SIDE := 1.5; const STREET := 3.0 ## metres that have to stay free along the neighbours and along the street
var hud: Hud; var main: Main; var board: Board; var side: Control
func _init(h: Hud) -> void: hud = h; main = h.main

static func outline_of(h: Dictionary) -> Array: # everything that stands on the ground or hangs over it, as outlines on the plan
	var o := []; for st in h.storeys: for r in House.rings(st): o.append(House.outline(st, r, -1.0).poly)
	return o
static func middle(h: Dictionary) -> Vector2: var b := box(h); return b.get_center()
static func box(h: Dictionary) -> Rect2:
	var r := Rect2(); var n := 0
	for p in outline_of(h): for v in p: r = r.expand(v) if n else Rect2(v, Vector2.ZERO); n += 1
	return r
static func on(site: Dictionary, q: Vector2) -> Vector2: return q.rotated(deg_to_rad(float(site.get("turn", 0.0)))) + Vector2(site.get("x", 0.0), site.get("z", 0.0)) # from the house's plan to the section
static func fits(h: Dictionary, site: Dictionary) -> bool:
	var s: Array = SIZES[site.get("size", "medium")]; var room := Rect2(-s[1] * 0.5 + SIDE, -s[2] * 0.5 + SIDE, s[1] - SIDE * 2, s[2] - SIDE - STREET)
	for p in outline_of(h): for v in p: if not room.grow(0.02).has_point(on(site, v)): return false
	return true
## A place for a house on the smallest section it fits: a little nearer the street than the lake
static func first(h: Dictionary) -> Dictionary:
	var c := middle(h)
	for k in SIZES:
		var free: float = SIZES[k][2] - SIDE - STREET - box(h).size.y
		var s := {"size": k, "x": snappedf(-c.x, 0.1), "z": snappedf(SIZES[k][2] * 0.5 - STREET - box(h).size.y * 0.5 - minf(6.0, free * 0.5) - c.y, 0.1), "turn": 0.0, "pool": ""}
		if fits(h, s) and free > 7.0: return s
	return {"size": "wide", "x": snappedf(-c.x, 0.1), "z": snappedf(-c.y, 0.1), "turn": 0.0, "pool": ""}
## The way from a door to the street, as points on the house's plan
static func way(st: Dictionary, o: Dictionary, t: float, off: Vector2, deep: float) -> PackedVector2Array:
	var w := House.wall(st, o.wall); var a := House.corner(st, w.a); var u := (House.corner(st, w.b) - a).normalized(); var p := a + u * float(o.at); var n := Vector2(-u.y, u.x); var id: String = House.sides(st, w)[0]
	if Geometry2D.is_point_in_polygon(p + n * 0.4, House.outline(st, House.room({"storeys": [st]}, id)).poly): n = -n
	var s0 := p.rotated(t) + off; var s1 := (p + n * 3.0).rotated(t) + off; var d := n.rotated(t); var end := Vector2(s1.x + d.x * 2.0, deep); if end.y - s1.y < 1.0 and d.y < 0.5: return PackedVector2Array()
	if d.y < -0.3: return PackedVector2Array() # it looks away from the street
	var l := PackedVector2Array([s0 + d * 0.12]); var m := Vector2(end.x, s1.y) if absf(d.y) < 0.9 else (s1 + end) * 0.5
	for i in 17: var k := i / 16.0; l.append(s1.lerp(m, k).lerp(m.lerp(end, k), k))
	for i in l.size(): l[i] = (l[i] - off).rotated(-t)
	return l

class Board extends Control:
	var sec: Section; var k := 10.0; var o := Vector2.ZERO; var from := Vector2.ZERO; var held := ""; var was := {}; var now := {}; var moved := false
	func _init(s: Section) -> void: sec = s; now = s.main.house.site.duplicate(); mouse_filter = MOUSE_FILTER_STOP; resized.connect(queue_redraw)
	func size_() -> Array: return Section.SIZES[now.get("size", "medium")]
	func at(q: Vector2) -> Vector2: return o + q * k
	func pool() -> Rect2:
		var p: Array = Section.POOLS[now.get("pool", "")]; var z := Vector2(p[1], p[2]); if now.get("long", false): z = Vector2(p[2], p[1])
		return Rect2(Vector2(now.get("px", 0.0), now.get("pz", 0.0)) - z * 0.5, z)
	func _draw() -> void:
		var s := size_(); k = minf((size.x - 150.0) / s[1], (size.y - 62.0) / s[2]); o = Vector2(size.x * 0.5, size.y * 0.5); var h: Dictionary = sec.main.house; var f: Font = UI.bold; var r := Rect2(at(Vector2(-s[1], -s[2]) * 0.5), Vector2(s[1], s[2]) * k)
		draw_rect(r, Color("#dfe6cf")); draw_rect(Rect2(r.position + Vector2.ONE * Section.SIDE * k, Vector2(s[1] - Section.SIDE * 2, s[2] - Section.SIDE - Section.STREET) * k), Color("#9aa889"), false, 1.0); draw_rect(r, UI.INK, false, 2.0)
		draw_rect(Rect2(0, r.end.y + 5, size.x, 24), Color("#c9c7c1")); _word("Street", Vector2(size.x * 0.5, r.end.y + 22), 13, UI.INK); _word("View: " + Places.about(sec.main.house.location)[3], Vector2(size.x * 0.5, r.position.y - 10), 13, UI.GREEN)
		var t := deg_to_rad(float(now.get("turn", 0.0))); var off := Vector2(now.x, now.z); var st: Dictionary = h.storeys[0]
		for d in st.openings:
			if d.type != "door" or House.sides(st, House.wall(st, d.wall)).size() != 1 or d.get("model", "") == "gap": continue
			var l := Section.way(st, d, t, off, s[2] * 0.5); var pl := PackedVector2Array(); for q in l: pl.append(at(Section.on(now, q)))
			if pl.size() > 1: draw_polyline(pl, Color("#bdb9b0"), (float(d.w) + 0.5) * k if d.get("model", "") == "garage" else 1.3 * k)
		if now.get("pool", ""): var p := pool(); draw_rect(Rect2(at(p.position), p.size * k), Color("#8cc4d4")); draw_rect(Rect2(at(p.position), p.size * k), Color("#4f8ea1"), false, 2.0)
		for n in h.storeys.size():
			for ring in House.rings(h.storeys[n]):
				var l := _line(House.outline(h.storeys[n], ring, -1.0).poly); draw_colored_polygon(l, Color("#ffffff") if n == 0 else Color(0.2, 0.3, 0.28, 0.12)); l.append(l[0]); draw_polyline(l, UI.INK, 2.5, true)
			if n == 0: for room in st.rooms: draw_colored_polygon(_line(House.outline(st, room).poly), UI.GREEN if room.id == sec.main.stage.room.get("id", "") and sec.main.view != "out" else Color("#efe9dc"))
		var c := at(Section.on(now, Section.middle(h))); var ah := Vector2(0, -1).rotated(t); draw_line(c, c + ah * 26.0, UI.GREEN, 4.0, true); draw_colored_polygon(PackedVector2Array([c + ah * 38.0, c + ah * 24.0 + ah.orthogonal() * 8.0, c + ah * 24.0 - ah.orthogonal() * 8.0]), UI.GREEN)
		for q in [["morning", "Morning sun", "#e8a24a"], ["day", "Midday sun", "#f0c23c"], ["evening", "Evening sun", "#d9713c"]]:
			var w: World = sec.main.stage.world; var az: float = deg_to_rad(w.info.sun[q[0]][0] - w.info.face); var d := Vector2(sin(az), -cos(az)); var e := size * 0.5 - Vector2(34, 40); var far := minf(e.x / maxf(absf(d.x), 0.001), e.y / maxf(absf(d.y), 0.001)); var p := size * 0.5 + d * far; draw_circle(p, 10.0, Color(q[2])); _word(q[1], (p + Vector2(0, 24)).clamp(Vector2(42, 12), size - Vector2(42, 4)), 11, UI.INK)
		_word("%d × %d m" % [s[1], s[2]], Vector2(r.position.x + 34, r.end.y - 8), 12, UI.INK)
	func _line(p: PackedVector2Array) -> PackedVector2Array:
		var l := PackedVector2Array()
		for v in p: l.append(at(Section.on(now, v)))
		return l
	func _word(s: String, p: Vector2, fs: int, c: Color) -> void: var w: float = UI.bold.get_string_size(s, 0, -1, fs).x; draw_string(UI.bold, p - Vector2(w * 0.5, 0), s, HORIZONTAL_ALIGNMENT_LEFT, -1, fs, c)
	func _gui_input(e: InputEvent) -> void:
		if e is InputEventMouseMotion and held: _drag(e.position); accept_event(); return
		if not (e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT): return
		accept_event(); var q: Vector2 = (e.position - o) / k
		if e.pressed:
			from = e.position; moved = false; was = now.duplicate(); held = "pool" if now.get("pool", "") and pool().grow(0.8).has_point(q) else "house" if Section.box(sec.main.house).grow(1.0).has_point((q - Vector2(now.x, now.z)).rotated(-deg_to_rad(float(now.get("turn", 0.0))))) else ""; return
		if held == "": return
		_drag(e.position); held = ""
		if moved: sec.put(now)
		else:
			var p := (q - Vector2(now.x, now.z)).rotated(-deg_to_rad(float(now.get("turn", 0.0))))
			for r in sec.main.house.storeys[0].rooms: if Geometry2D.is_point_in_polygon(p, House.outline(sec.main.house.storeys[0], r).poly): sec.look(r.id); return
	func _drag(p: Vector2) -> void:
		if not moved and p.distance_to(from) < 10.0: return
		moved = true; var d := (p - from) / k; var n := now.duplicate()
		if held == "pool":
			var z := pool().size * 0.5; var s := size_(); n.px = snappedf(clampf(float(was.get("px", 0.0)) + d.x, -s[1] * 0.5 + 1.0 + z.x, s[1] * 0.5 - 1.0 - z.x), 0.1); n.pz = snappedf(clampf(float(was.get("pz", 0.0)) + d.y, -s[2] * 0.5 + 1.0 + z.y, s[2] * 0.5 - 1.0 - z.y), 0.1); now = n; queue_redraw(); return
		for k_ in ["x", "z"]: # each way on its own, so that it slides along a boundary
			var goal := snappedf(was[k_] + (d.x if k_ == "x" else d.y), 0.1); var s := 1.0 if goal > now[k_] else -1.0; var m := now.duplicate(); m[k_] = goal
			if Section.fits(sec.main.house, m): now = m; continue
			for step in [1.0, 0.1]:
				for i in 60:
					m = now.duplicate(); m[k_] = snappedf(now[k_] + s * step, 0.1)
					if (goal - m[k_]) * s < -0.01 or not Section.fits(sec.main.house, m): break
					now = m
		sec.tell(); queue_redraw()

func open() -> void:
	main.drop(); if main.house.site.is_empty(): main.edit(func(): main.house.site = first(main.house))
	if main.view != "out": main.look_from("out")
	show()
func close() -> void: main.aside = 0.0; hud.design()
func look(id: String) -> void: main.look_from("free"); main.go(id); board.queue_redraw()
func put(site: Dictionary) -> void: main.edit(func(): main.house.site = site); show()
## How much of the land is what, in square metres
static func shares(h: Dictionary, site: Dictionary) -> Dictionary:
	var s: Array = SIZES[site.get("size", "medium")]; var a := 0.0; for r in House.rings(h.storeys[0]): a += House.area(House.outline(h.storeys[0], r, -1.0).poly)
	var lo := 1e9; var hi := -1e9; for p in outline_of({"storeys": [h.storeys[0]]}): for v in p: var q := on(site, v); lo = minf(lo, q.y); hi = maxf(hi, q.y)
	var pool: Array = POOLS[site.get("pool", "")]; var lake: float = (lo + s[2] * 0.5) * s[1]; var street: float = (s[2] * 0.5 - hi) * s[1]; return {"house": a, "lake": lake, "street": street, "sides": s[1] * s[2] - a - lake - street, "pool": pool[1] * pool[2]}
var words: Label
func tell() -> void:
	var a := shares(main.house, board.now); if words and is_instance_valid(words): words.text = "House %d m². Lake side %d m², street side %d m², the sides %d m²." % [a.house, a.lake, a.street, a.sides]
func show() -> void:
	if hud.which != "section": hud._wipe("section"); main.aside = Architect.WIDE; side = UI.sheet(14, 0); side.name = "SectionSheet"; side.anchor_right = Architect.WIDE; side.anchor_bottom = 1.0; hud.page.add_child(side)
	UI.clear(side); var v := UI.col(6); side.add_child(v); var t := UI.row(8); v.add_child(t); t.add_child(UI.round("chevron-left", "Done", close, 50)); var n := UI.label("Section", 24, UI.INK, UI.serif); n.size_flags_horizontal = Control.SIZE_EXPAND_FILL; n.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.add_child(n)
	var site: Dictionary = main.house.site
	for k in SIZES: t.add_child(UI.pill(SIZES[k][0], func(): resize(k), site.size == k, "", 44))
	var u := UI.round("undo-2", "Undo", main.undo, 50); u.disabled = main.past.is_empty(); u.modulate.a = 0.45 if u.disabled else 1.0; t.add_child(u)
	board = Board.new(self); board.name = "Land"; board.size_flags_vertical = Control.SIZE_EXPAND_FILL; v.add_child(board); words = UI.label("", 14, UI.SOFT); v.add_child(words); tell()
	var b := UI.row(8); v.add_child(b); b.add_child(UI.pill("Turn left", func(): turn(-15.0), false, "undo-2")); b.add_child(UI.pill("Turn right", func(): turn(15.0), false, "redo-2")); b.add_child(UI.pill("Face the view", func(): turn(-float(site.get("turn", 0.0))))); b.add_child(UI.pill("From outside", func(): main.look_from("out"), false, "house"))
	var p := UI.row(8); v.add_child(p); for k in POOLS: p.add_child(UI.pill(POOLS[k][0], func(): pool(k), site.get("pool", "") == k, "", 42))
	if site.get("pool", ""): p.add_child(UI.pill("Turn pool", func(): var s: Dictionary = main.house.site.duplicate(); s.long = not s.get("long", false); put(s), false, "", 42)); p.add_child(UI.pill("Dig it", dig, true, "", 42))
func dig() -> void: # the place kept for a pool becomes a real one
	var h: Dictionary = main.house; var s: Dictionary = h.site; var z: Array = POOLS[s.pool]; var q := (Vector2(s.get("px", 0.0), s.get("pz", 0.0)) - Vector2(s.get("x", 0.0), s.get("z", 0.0))).rotated(-deg_to_rad(float(s.get("turn", 0.0))))
	var it := {"id": "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000], "room": "", "on": "", "rot": deg_to_rad(float(s.get("turn", 0.0))) + (PI * 0.5 if s.get("long", false) else 0.0)}; it.merge(Yard.fresh("y_pool")); it.w = z[1]; it.d = z[2]; it["pos"] = [snappedf(q.x, 0.01), -0.3, snappedf(q.y, 0.01)]
	if not Plot.new(h).clear(Plot.foot(it)): hud.toast("Something is in the way there. Slide the pool to a free place first."); return
	main.edit(func(): h.items.append(it); s.pool = ""); main.look_from("out"); hud.toast("Your pool is dug. Tap it to change its size, steps and tiles.")
func resize(k: String) -> void:
	var s: Dictionary = main.house.site.duplicate(); s.size = k
	if not fits(main.house, s): s.x = snappedf(-middle(main.house).rotated(deg_to_rad(s.turn)).x, 0.1); s.z = snappedf(-middle(main.house).rotated(deg_to_rad(s.turn)).y - 0.75, 0.1)
	if not fits(main.house, s): hud.toast("The house is too big for that section."); return
	put(s)
func turn(by: float) -> void: # round its own middle
	if by == 0.0: return
	var s: Dictionary = main.house.site.duplicate(); var c := on(s, middle(main.house)); s.turn = wrapf(float(s.get("turn", 0.0)) + by, -180.0, 180.0); var m := middle(main.house).rotated(deg_to_rad(s.turn)); s.x = snappedf(c.x - m.x, 0.1); s.z = snappedf(c.y - m.y, 0.1)
	for i in 40: # away from the boundary, if it stands too close to turn
		if fits(main.house, s): put(s); return
		var to := -on(s, middle(main.house)); s.x = snappedf(s.x + clampf(to.x, -0.5, 0.5), 0.1); s.z = snappedf(s.z + clampf(to.y, -0.5, 0.5), 0.1)
	hud.toast("There is no room to turn it that way here.")
func pool(k: String) -> void:
	var s: Dictionary = main.house.site.duplicate(); s.pool = k
	if k and not s.has("px"): s.px = 0.0; s.pz = -SIZES[s.size][2] * 0.5 + 1.0 + POOLS[k][2] * 0.5 + 0.5
	put(s)
