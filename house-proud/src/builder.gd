class_name Builder extends RefCounted
## Quick Build: say what the house should have, choose one of the plans that suit, and start decorating.
var hud: Hud; var main: Main; var q := Plans.ask(); var list := []; var one := 0; var level := 0
func _init(h: Hud) -> void: hud = h; main = h.main
## A plan drawn on paper: rooms, doors, windows and stairs.
class Sheet extends Control:
	var h: Dictionary; var level := 0; var names := true; var big_words := 13; var lit := ""; var k := 10.0; var o := Vector2.ZERO
	func _init(house: Dictionary, l: int, words := true) -> void: h = house; level = l; names = words; mouse_filter = MOUSE_FILTER_IGNORE; resized.connect(queue_redraw)
	func fit() -> void: # the whole house fills the sheet, both floors at the same scale
		var lo := Vector2(1e9, 1e9); var hi := -lo
		for c in h.storeys[0].corners.values(): var p := Vector2(c[0], c[1]); lo = lo.min(p); hi = hi.max(p)
		k = minf((size.x - 16.0) / (hi.x - lo.x), (size.y - 16.0) / (hi.y - lo.y)); o = size * 0.5 - (lo + hi) * 0.5 * k
	func at(p: Vector2) -> Vector2: return p * k + o
	func _draw() -> void:
		fit(); var st: Dictionary = h.storeys[mini(level, h.storeys.size() - 1)]; var thin := maxf(2.0, k * 0.13)
		for r in st.rooms:
			var p := PackedVector2Array(); for c in r.loop: p.append(at(House.corner(st, c)))
			draw_colored_polygon(p, UI.GREEN if r.id == lit else {"hall": Color("#efece4"), "garage": Color("#e4e2dc"), "bath": Color("#dfe9e8"), "ensuite": Color("#dfe9e8"), "laundry": Color("#e4e9e6"), "bedroom": Color("#ece4d6"), "kitchen": Color("#e6e6d4")}.get(r.kind, Color("#ebe7da")))
		for w in st.walls: draw_line(at(House.corner(st, w.a)), at(House.corner(st, w.b)), UI.INK, thin * (1.25 if House.outer(st, w) else 0.8)); draw_circle(at(House.corner(st, w.a)), thin * 0.5, UI.INK); draw_circle(at(House.corner(st, w.b)), thin * 0.5, UI.INK)
		for d in st.openings:
			var w := House.wall(st, d.wall); var a := House.corner(st, w.a); var u := (House.corner(st, w.b) - a).normalized(); var x := at(a + u * (d.at - d.w * 0.5)); var y := at(a + u * (d.at + d.w * 0.5)); var door: bool = d.type == "door"
			draw_line(x, y, UI.PAPER if door else Color("#7fb2c4"), thin * 1.5)
			if door and d.get("fill", "") not in ["", "arch"]: for z in Gap.parts(d, d.w) if d.fill != "columns" else []: draw_line(at(a + u * (d.at - d.w * 0.5 + z[0])), at(a + u * (d.at - d.w * 0.5 + z[1])), UI.SOFT, thin * 0.6)
			if door and d.get("model", "") not in ["gap", "garage"]: var n := Vector2(-u.y, u.x) * (1.0 if d.get("swing", 1) == 1 else -1.0); draw_line(x, x + n * x.distance_to(y), Color(UI.INK, 0.5), 1.0, true); draw_arc(x, x.distance_to(y), (y - x).angle(), (y - x).angle() + wrapf(n.angle() - (y - x).angle(), -PI, PI), 10, Color(UI.INK, 0.35), 1.0, true)
		for s in (h.storeys[0].get("stairs", []) if h.storeys.size() > 1 else []): var z := Stairs.shape(s, h.storeys[0].height); var t := Stairs.frame(s, z); for i in ceili(z.L / Stairs.GO): var a := t * Vector3(0, 0, i * Stairs.GO); var b := t * Vector3(z.W, 0, i * Stairs.GO); draw_line(at(Vector2(a.x, a.z)), at(Vector2(b.x, b.z)), Color(UI.INK, 0.5), 1.0)
		if not names: return
		for r in st.rooms:
			var big := Rect2(); for b: Rect2 in Roof.rects(House.outline(st, r).poly): if b.get_area() > big.get_area(): big = b
			var m := at(big.get_center()); var f: Font = UI.sans; var fs := big_words; var l: Array = str(r.name).split(" and ") if str(r.name).length() > 12 else [r.name]; if l.size() == 1 and str(l[0]).length() > 9 and " " in str(l[0]): l = str(l[0]).split(" ")
			var over := l.any(func(x): return f.get_string_size(x, HORIZONTAL_ALIGNMENT_LEFT, -1, fs).x > big.size.x * k - 4.0); if over: fs = big_words - 3
			for i in l.size(): var z := f.get_string_size(str(l[i]), HORIZONTAL_ALIGNMENT_LEFT, -1, fs); draw_string(f, m + Vector2(-z.x * 0.5, fs * 0.35 + (i - (l.size() - 1) * 0.5) * (fs + 2.0)), str(l[i]), HORIZONTAL_ALIGNMENT_LEFT, -1, fs, Color.WHITE if r.id == lit else UI.INK)

# ---- what should it have?
func ask() -> void:
	hud._wipe("build"); hud.desk._back_drop(); var p := UI.sheet(20, 24); p.name = "Build"; p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); hud.page.add_child(p); var v := UI.col(12); p.add_child(v); var t := UI.row(14); v.add_child(t); t.add_child(UI.round("chevron-left", "First screen", main.home, 54)); var n := UI.label("A house of your own", 32, UI.INK, UI.serif); n.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.add_child(n)
	var s := UI.scroll(); s.size_flags_vertical = Control.SIZE_EXPAND_FILL; v.add_child(s); var c := UI.col(10); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; c.mouse_filter = Control.MOUSE_FILTER_PASS; s.add_child(c)
	var line := func(name: String, l: Array, key: String) -> void:
		var r := UI.row(8); r.mouse_filter = Control.MOUSE_FILTER_PASS; c.add_child(r); var a := UI.label(name, 17, UI.INK, UI.bold); a.custom_minimum_size.x = 150; a.size_flags_vertical = Control.SIZE_SHRINK_CENTER; r.add_child(a)
		for x in l: var b := UI.pill(x[1], func(): _want(key, x[0]), x[0] in q.extras if key == "extras" else q[key] == x[0], "", 46); b.name = "%s_%s" % [key, x[0]]; b.mouse_filter = Control.MOUSE_FILTER_PASS; r.add_child(b)
	line.call("House style", Plans.LOOKS.keys().map(func(x): return [x, Plans.LOOKS[x].name]), "look"); line.call("Size", [0, 1, 2].map(func(x): return [x, Plans.SIZES[x]]), "size"); line.call("Floors", [[1, "One"], [2, "Two, with stairs"]], "storeys"); line.call("Bedrooms", range(1, 7).map(func(x): return [x, str(x)]), "beds"); line.call("Bathrooms", range(1, 5).map(func(x): return [x, str(x)]), "baths")
	line.call("Garage", [["attached", "Attached"], ["detached", "On its own"], ["none", "None"]], "garage"); line.call("Also", Plans.EXTRAS.keys().map(func(x): return [x, Plans.EXTRAS[x]]), "extras")
	var go := UI.pill("Show me the plans", offers, true, "", 60); go.name = "ShowPlans"; v.add_child(go)
func _want(key: String, x: Variant) -> void:
	if key == "extras":
		if x in q.extras: q.extras.erase(x)
		else: q.extras.append(x)
	else: q[key] = x
	if key == "storeys" and x == 2 and q.beds < 2: q.beds = 2
	if key == "beds" and x == 1: q.storeys = 1
	q.baths = mini(q.baths, q.beds + 1); ask()
func offers() -> void: list = Plans.offers(q); one = 0; level = 0; choose()
static func size_of(h: Dictionary) -> int: # square metres indoors
	var a := 0.0; for st in h.storeys: for r in st.rooms: if r.kind != "garage": a += House.area(House.outline(st, r).poly)
	return roundi(a)
func choose() -> void:
	hud._wipe("plans"); hud.desk._back_drop(); var p := UI.sheet(20, 24); p.name = "Plans"; p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); hud.page.add_child(p); var r := UI.row(20); p.add_child(r); var h: Dictionary = list[one][1]
	var l := UI.col(8); l.custom_minimum_size.x = 330; r.add_child(l); var t := UI.row(12); l.add_child(t); t.add_child(UI.round("chevron-left", "Change the wishes", ask, 54)); var n := UI.label("%d plans" % list.size(), 28, UI.INK, UI.serif); n.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.add_child(n)
	var s := UI.scroll(); s.size_flags_vertical = Control.SIZE_EXPAND_FILL; s.name = "PlanList"; l.add_child(s); var g := GridContainer.new(); g.columns = 2; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); g.mouse_filter = Control.MOUSE_FILTER_PASS; s.add_child(g)
	for i in list.size():
		var b := Button.new(); b.custom_minimum_size = Vector2(156, 118); b.focus_mode = Control.FOCUS_NONE; b.mouse_filter = Control.MOUSE_FILTER_PASS; UI.skin(b, UI.MIST if i == one else Color("#f1f0ec"), 12, UI.INK, 0, UI.GREEN if i == one else Color(0, 0, 0, 0)); b.name = "Plan_%d" % i; b.pressed.connect(func(): one = i; choose()); g.add_child(b); var d := Sheet.new(list[i][1], 0, false); d.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); b.add_child(d)
	var c := UI.col(8); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; r.add_child(c); var top := UI.row(10); c.add_child(top); var m := UI.col(0); m.size_flags_horizontal = Control.SIZE_EXPAND_FILL; top.add_child(m); m.add_child(UI.label(list[one][0], 24, UI.INK, UI.serif)); m.add_child(UI.label("%d m² indoors. The view is at the top." % size_of(h), 15, UI.SOFT))
	if h.storeys.size() > 1: for i in 2: top.add_child(UI.pill(["Ground floor", "Upstairs"][i], func(): level = i; choose(), level == i))
	var d := Sheet.new(h, level); d.size_flags_vertical = Control.SIZE_EXPAND_FILL; d.name = "Drawing"; c.add_child(d); var e := UI.row(8); c.add_child(e); var go := UI.pill("Build this one", _name, true, "", 58); go.name = "BuildThis"; go.size_flags_horizontal = Control.SIZE_EXPAND_FILL; e.add_child(go)
	var keep: int = hud.get_meta("plan_scroll", 0); (func(): await hud.get_tree().process_frame; if is_instance_valid(s): s.scroll_vertical = keep; s.get_v_scroll_bar().value_changed.connect(func(x): hud.set_meta("plan_scroll", int(x)))).call()
var style := "co"
func _name() -> void:
	var h: Dictionary = list[one][1]; var c := hud._ask("Name your house", 700); var e := LineEdit.new(); e.text = h.name; e.max_length = 32; e.name = "NameBox"; e.select_all_on_focus = true; c.add_child(e); c.add_child(hud.place_pill(hud.where, func(p): hud.where = p; _name())); hud._say(c, "Start with it empty, or furnished in one of the ten styles."); var g := HFlowContainer.new(); g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); c.add_child(g)
	for s in Cat.STYLES: var b := UI.pill(Cat.STYLES[s], Callable(), s == style); g.add_child(b); b.pressed.connect(func(): style = s; var was: String = e.text; _name(); var x: LineEdit = hud.over.find_child("NameBox", true, false); if x: x.text = was)
	var r := UI.row(); c.add_child(r); var a := UI.pill("Furnished", func(): _go(h, e.text, true), true, "", 54); r.add_child(a); r.add_child(UI.pill("Empty", func(): _go(h, e.text, false), false, "", 54))
func _go(h: Dictionary, n: String, full: bool) -> void:
	h = h.duplicate(true); h.style = style; if full: for r in House.rooms(h): Auto.new(h, r.id, style, 0.5).furnish()
	hud._make(h, n)
