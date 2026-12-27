class_name Desk extends RefCounted
## The career's screens: the board with the clients, the brief, the panel while you work, and the client's walk round at the end.
const UNLOCK := {"bust": 0, "horse": 1, "whale": 1, "record": 2, "clock_tall": 3} ## rare pieces, and the level at which the shops will sell them to you
const HARD := ["", "Easygoing", "Particular", "Demanding"]
var hud: Hud; var main: Main; var panel: PanelContainer; var chip: Button; var guest: Person; var skip := false; var showing := false; var last := {}
func _init(h: Hud) -> void: hud = h; main = h.main

# ---- small parts
class Stars extends Control:
	var n := 0.0; var r := 11.0; var c := Color("#d9a21f")
	func _init(v: float, size_ := 11.0) -> void: n = v; r = size_; custom_minimum_size = Vector2(r * 2.2 * 5.0, r * 2.1); mouse_filter = MOUSE_FILTER_IGNORE; size_flags_vertical = SIZE_SHRINK_CENTER
	func to(v: float, secs: float) -> void: var t := create_tween(); t.tween_method(func(x): n = x; queue_redraw(), n, v, secs).set_ease(Tween.EASE_OUT).set_trans(Tween.TRANS_CUBIC)
	func _draw() -> void:
		for i in 5:
			var p := PackedVector2Array(); var m := Vector2(r * 1.1 + i * r * 2.2, r * 1.08)
			for k in 10: p.append(m + Vector2.from_angle(-PI / 2 + k * PI / 5.0) * r * (1.0 if k % 2 == 0 else 0.45))
			draw_colored_polygon(p, Color(UI.INK, 0.14)); var f := clampf(n - i, 0.0, 1.0)
			if f <= 0.01: continue
			var x := m.x - r + r * 2.0 * f
			for q in Geometry2D.intersect_polygons(p, PackedVector2Array([Vector2(m.x - r - 1, -1), Vector2(x, -1), Vector2(x, r * 2.4), Vector2(m.x - r - 1, r * 2.4)])): draw_colored_polygon(q, c)
class Bar extends Control:
	var k := 0.0; var c := UI.GREEN
	func _init(v: float, w := 200.0, col := UI.GREEN) -> void: k = clampf(v, 0.0, 1.0); c = col; custom_minimum_size = Vector2(w, 7); size_flags_vertical = SIZE_SHRINK_CENTER; mouse_filter = MOUSE_FILTER_IGNORE
	func _draw() -> void: draw_style_box(UI.box(Color(UI.INK, 0.12), 3), Rect2(Vector2.ZERO, size)); draw_style_box(UI.box(c, 3), Rect2(0, 0, maxf(7.0, size.x * k), size.y))
static func words(s: String, size: int, c := UI.INK, f: Font = null) -> Label: var l := UI.label(s, size, c, f); l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; l.size_flags_horizontal = Control.SIZE_EXPAND_FILL; return l
static func face(who: String, d: float) -> TextureRect:
	var t := TextureRect.new(); t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; t.custom_minimum_size = Vector2(d, d); t.mouse_filter = Control.MOUSE_FILTER_IGNORE; t.size_flags_vertical = Control.SIZE_SHRINK_BEGIN
	var p := "res://assets/ui/face_%s.jpg" % who
	if FileAccess.file_exists(p): t.texture = Cat.pic(p)
	var m := ShaderMaterial.new(); m.shader = _round(); t.material = m; return t
static var _sh: Shader
static func _round() -> Shader:
	if not _sh: _sh = Shader.new(); _sh.code = "shader_type canvas_item; void fragment() { float d = length(UV - 0.5); COLOR.a *= 1.0 - smoothstep(0.49, 0.5, d); }"
	return _sh
static func style_pic(st: String, n: int) -> String: return "res://assets/ui/style_%s_%d.jpg" % [st, n]
static func budget(job: Dictionary) -> String: return UI.money(job.budget) if job.get("budget", 0) else "No limit"
static func rooms_of(job: Dictionary) -> PackedStringArray:
	var h := Homes.make(job.plan); var o := PackedStringArray()
	for r in job.scope: o.append(str(House.room(h, r).name))
	return o

# ---- the board
func board() -> void:
	showing = false; hud._wipe("board"); _back_drop(); var page := hud.page; var b := Career.board(); var l := Career.level(); var top := UI.sheet(12, 24); top.name = "Studio"; top.set_anchors_and_offsets_preset(Control.PRESET_TOP_WIDE); page.add_child(top)
	var r := UI.row(16); top.add_child(r); r.add_child(UI.round("chevron-left", "First screen", main.home, 54)); var c := UI.col(0); c.alignment = BoxContainer.ALIGNMENT_CENTER; r.add_child(c); c.add_child(UI.label("Your studio", 28, UI.INK, UI.serif)); c.add_child(UI.label(Jobs.LEVELS[l][0], 16, UI.SOFT))
	var gap := Control.new(); gap.size_flags_horizontal = Control.SIZE_EXPAND_FILL; gap.mouse_filter = Control.MOUSE_FILTER_IGNORE; r.add_child(gap)
	var q := UI.col(6); q.alignment = BoxContainer.ALIGNMENT_CENTER; r.add_child(q); q.add_child(UI.label("Reputation %d%s" % [int(Career.d.rep), ", %d more makes you %s" % [ceili(Jobs.LEVELS[l + 1][1] - float(Career.d.rep)), ("an " if str(Jobs.LEVELS[l + 1][0])[0] in "EI" else "a ") + str(Jobs.LEVELS[l + 1][0])] if l < Jobs.LEVELS.size() - 1 else ". There is nothing higher."], 16, UI.INK)); q.add_child(Bar.new(Career.towards(), 330))
	var s := UI.scroll(); s.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); s.offset_top = 92; s.name = "Clients"; page.add_child(s); var v := UI.col(12); v.size_flags_horizontal = Control.SIZE_EXPAND_FILL; v.mouse_filter = Control.MOUSE_FILTER_PASS; s.add_child(v)
	for part in [["begun", "Begun"], ["fresh", "New clients"], ["done", "Finished. You can always make them better"]]:
		if b[part[0]].is_empty(): continue
		var t := UI.sheet(8, 16); t.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN; t.mouse_filter = Control.MOUSE_FILTER_PASS; t.add_child(UI.label("  %s  " % part[1], 16, UI.INK, UI.bold)); v.add_child(t)
		var g := HFlowContainer.new(); g.size_flags_horizontal = Control.SIZE_EXPAND_FILL; g.add_theme_constant_override("h_separation", 12); g.add_theme_constant_override("v_separation", 12); g.mouse_filter = Control.MOUSE_FILTER_PASS; v.add_child(g)
		for j in b[part[0]]: g.add_child(_card(j))
func _back_drop() -> void:
	var bg := TextureRect.new(); bg.texture = Cat.pic("res://assets/ui/home.jpg"); bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; bg.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); bg.mouse_filter = Control.MOUSE_FILTER_IGNORE; hud.veil = bg; hud.add_child(bg); hud.move_child(bg, 0)
func _card(j: Dictionary) -> Control:
	var b := Button.new(); b.custom_minimum_size = Vector2(floorf((hud.page.size.x - 37.0) / 4.0) if hud.page.size.x > 1100 else 316.0, 186); b.focus_mode = Control.FOCUS_NONE; b.mouse_filter = Control.MOUSE_FILTER_PASS; UI.skin(b, UI.PAPER, 18); b.name = "Job_" + str(j.id); b.pressed.connect(func(): brief(j))
	var v := UI.col(7); v.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); v.offset_left = 14; v.offset_top = 12; v.offset_right = -14; v.offset_bottom = -10; b.add_child(v); var r := UI.row(12); v.add_child(r); r.add_child(face(j.who, 58)); var c := UI.col(0); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; r.add_child(c)
	var n := UI.label(j.client, 19, UI.INK, UI.bold); n.clip_text = true; c.add_child(n); var a := UI.label(j.about, 15, UI.SOFT); a.clip_text = true; c.add_child(a)
	var h := Homes.make(j.plan); var where := UI.label("%s: %s, %s" % [Places.about(j.get("place", ""))[0], (Homes.PLANS[j.plan].name if Homes.PLANS.has(j.plan) else "House with a view").to_lower(), str(House.room(h, j.scope[0]).name).to_lower() if j.scope.size() == 1 else "%d rooms" % j.scope.size()], 15, UI.INK); where.clip_text = true; v.add_child(where)
	v.add_child(UI.label("%s style. %s" % [Cat.STYLES[j.style], HARD[int(j.hard)]], 15, UI.INK)); var e := UI.row(8); v.add_child(e); e.add_child(UI.label(budget(j), 21, UI.INK, UI.serif)); var gap := Control.new(); gap.size_flags_horizontal = Control.SIZE_EXPAND_FILL; gap.mouse_filter = Control.MOUSE_FILTER_IGNORE; e.add_child(gap)
	if Career.d.done.has(j.id): var st := Stars.new(Career.best(j.id), 9.0); e.add_child(st)
	else: e.add_child(UI.label("Up to +%d" % roundi(5.0 * Career.worth(j)), 15, UI.GREEN, UI.bold))
	return b

# ---- the brief
func brief(j: Dictionary) -> void:
	hud._wipe("brief"); _back_drop(); var page := hud.page; var p := UI.sheet(20, 24); p.name = "Brief"; p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); page.add_child(p); var r := UI.row(24); p.add_child(r)
	var l := UI.scroll(); l.size_flags_horizontal = Control.SIZE_EXPAND_FILL; l.size_flags_stretch_ratio = 1.25; r.add_child(l); var c := UI.col(10); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; c.mouse_filter = Control.MOUSE_FILTER_PASS; var pad := MarginContainer.new(); pad.size_flags_horizontal = Control.SIZE_EXPAND_FILL; pad.mouse_filter = Control.MOUSE_FILTER_PASS; pad.add_theme_constant_override("margin_left", 8); pad.add_theme_constant_override("margin_top", 6); l.add_child(pad); pad.add_child(c)
	var t := UI.row(14); c.add_child(t); t.add_child(UI.round("chevron-left", "The board", board, 54)); t.add_child(face(j.who, 76)); var n := UI.col(0); n.size_flags_horizontal = Control.SIZE_EXPAND_FILL; n.alignment = BoxContainer.ALIGNMENT_CENTER; t.add_child(n); n.add_child(UI.label(j.client, 32, UI.INK, UI.serif)); n.add_child(UI.label("%s. %s." % [j.about, HARD[int(j.hard)]], 16, UI.SOFT))
	c.add_child(words(j.story, 17)); c.add_child(words("“%s”" % j.ask, 21, UI.GREEN, UI.serif)); c.add_child(UI.label("What they ask for", 17, UI.INK, UI.bold))
	for w in j.needs: c.add_child(_wish(w[-1], false))
	if j.has("start"): c.add_child(words("What is already there and must stay costs nothing.", 15, UI.SOFT))
	var q := UI.col(10); q.size_flags_horizontal = Control.SIZE_EXPAND_FILL; r.add_child(q); q.add_child(UI.label("%s style" % Cat.STYLES[j.style], 17, UI.INK, UI.bold)); var pics := UI.row(8); q.add_child(pics)
	for k in 2:
		var im := TextureRect.new(); im.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; im.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; im.custom_minimum_size = Vector2(0, 176); im.size_flags_horizontal = Control.SIZE_EXPAND_FILL; im.mouse_filter = Control.MOUSE_FILTER_IGNORE; pics.add_child(im)
		if FileAccess.file_exists(style_pic(j.style, k)): im.texture = Cat.pic(style_pic(j.style, k))
	var also: Array = j.get("also", []); if also: q.add_child(words("A touch of %s is welcome too." % " or ".join(also.map(func(s): return Score.low(s))), 15, UI.SOFT))
	var m := UI.row(26); q.add_child(m)
	for z in [["Budget", budget(j)], ["Reputation", "Up to +%d" % roundi(5.0 * Career.worth(j))]]: var x := UI.col(0); m.add_child(x); x.add_child(UI.label(z[0], 15, UI.SOFT)); x.add_child(UI.label(z[1], 26, UI.INK, UI.serif))
	q.add_child(words("%s: %s." % ["Room" if j.scope.size() == 1 else "Rooms", ", ".join(rooms_of(j)).to_lower()], 16)); var gap := Control.new(); gap.size_flags_vertical = Control.SIZE_EXPAND_FILL; gap.mouse_filter = Control.MOUSE_FILTER_IGNORE; q.add_child(gap)
	var done: bool = Career.d.done.has(j.id); var begun: bool = Career.d.open.has(j.id) and not Store.load_house(Career.d.open[j.id]).is_empty()
	if done: var d := UI.row(10); q.add_child(d); d.add_child(Stars.new(Career.best(j.id), 13.0)); d.add_child(UI.label("%.1f so far" % Career.best(j.id), 17, UI.INK))
	var e := UI.row(8); q.add_child(e); var go := UI.pill("Take the job" if not begun else "Make it better" if done else "Carry on", func(): main.enter(Career.play(j)), true, "", 60); go.name = "TakeJob"; go.size_flags_horizontal = Control.SIZE_EXPAND_FILL; e.add_child(go)
	if begun: var a := UI.pill("Start again", func(): _again(j), false, "", 60); a.name = "StartAgain"; e.add_child(a)
func _again(j: Dictionary) -> void:
	var c := hud._ask("Start again?"); hud._say(c, "The rooms go back to how %s handed them over. The stars you have stay yours." % str(j.client)); var r := UI.row(); c.add_child(r); r.add_child(UI.pill("Start again", func(): hud.close_ask(); Store.forget(Career.d.open[j.id]); Career.d.open.erase(j.id); main.enter(Career.play(j)))); r.add_child(UI.pill("Keep my work", hud.close_ask, true))
func _wish(s: String, got: bool) -> Control:
	var r := UI.row(10); var i := TextureRect.new(); i.texture = UI.icon("check" if got else "heart", 20, UI.GREEN if got else UI.SOFT); i.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED; i.custom_minimum_size = Vector2(24, 24); i.size_flags_vertical = Control.SIZE_SHRINK_BEGIN; i.mouse_filter = Control.MOUSE_FILTER_IGNORE; r.add_child(i); r.add_child(words(s, 17, UI.SOFT if got else UI.INK)); return r

# ---- while you work
func job() -> Dictionary: return main.house.get("brief", {})
static func locked(house: Dictionary, k: String) -> String: # why the shops will not sell this yet
	return Jobs.LEVELS[UNLOCK[k]][0] if house.has("brief") and UNLOCK.has(k) and (Career.level() if not house.has("duel") else maxi(1, int(house.brief.level))) < UNLOCK[k] and not house.brief.needs.any(func(w): return w[2] is Array and k in w[2]) else ""
func start_work() -> void: # called whenever the decorating screen is put up
	panel = null; chip = null
	if job().is_empty(): return
	chip = UI.pill("Money", toggle, false, "", 44); chip.name = "Tracker"; UI.skin(chip, UI.PAPER, 22, UI.INK, 6); hud.pin(chip, 0, 0, 0, 70); hud.page.add_child(chip); tick()
	if not Store.prefs.hints.has("career"): Store.prefs.hints["career"] = 1; Store.keep_prefs(); hud.toast("Tap the money, top left, to see what %s asks for and to show the work." % str(job().client))
func tick() -> void: # after every change
	if not chip or not is_instance_valid(chip): return
	var j := job(); var cost := Score.total(main.house, j, main.house.was); var b: float = j.get("budget", 0); var n: int = j.needs.filter(func(w): return Score.met(main.house, w, j)).size()
	chip.text = "   %s%s    %d of %d wishes   " % [UI.money(cost), " of %s" % UI.money(b) if b else " spent", n, j.needs.size()]
	for q in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]: chip.add_theme_color_override(q, UI.RED if b and cost > b else UI.INK)
	if panel and is_instance_valid(panel): _fill()
func close() -> bool:
	if not panel or not is_instance_valid(panel): return false
	hud.page.remove_child(panel); panel.queue_free(); panel = null; return true
func toggle() -> void:
	if close(): return
	hud.close_pop(); hud.close_cams(); hud.close_rooms(); if hud.tab >= 0: hud.open_tab(-1)
	main.drop(); panel = UI.sheet(16, 22); panel.name = "Work"; panel.anchor_bottom = 1.0; panel.offset_top = 122; panel.custom_minimum_size.x = 430; hud.page.add_child(panel); _fill()
func _fill() -> void:
	var old: ScrollContainer = panel.find_child("WorkList", true, false); var y: int = old.scroll_vertical if old else 0; for q in panel.get_children(): panel.remove_child(q); q.queue_free()
	var h := main.house; var j := job(); var v := UI.col(10); panel.add_child(v); var s := UI.scroll(); s.name = "WorkList"; s.size_flags_vertical = Control.SIZE_EXPAND_FILL; v.add_child(s); var c := UI.col(9); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; c.mouse_filter = Control.MOUSE_FILTER_PASS; s.add_child(c)
	c.add_child(UI.label(j.client, 24, UI.INK, UI.serif)); c.add_child(words("%s style. “%s”" % [Cat.STYLES[j.style], j.ask], 15, UI.SOFT)); for w in j.needs: c.add_child(_wish(w[-1], Score.met(h, w, j)))
	c.add_child(UI.label("Rooms and money", 17, UI.INK, UI.bold)); var free := 0.0; var cut: Dictionary = h.get("split", {}); if j.get("budget", 0): free = float(j.budget); for r in cut: free -= float(cut[r])
	for r in j.scope:
		var f := Score.finished(h, r); var sp := Score.spent(h, r, h.was); var b := UI.col(3); b.mouse_filter = Control.MOUSE_FILTER_PASS; c.add_child(b); var t := UI.row(6); b.add_child(t); var name := UI.pill(str(House.room(h, r).name), func(): main.go(r), (main.view == "out") == (r == "garden") and (r == "garden" or main.stage.room.get("id", "") == r), "check" if f.part >= 1.0 else "", 40); name.name = "Go_" + r; t.add_child(name)
		var gap := Control.new(); gap.size_flags_horizontal = Control.SIZE_EXPAND_FILL; gap.mouse_filter = Control.MOUSE_FILTER_IGNORE; t.add_child(gap)
		if cut.has(r):
			var step := maxf(100.0, snappedf(float(j.budget) * 0.04, 100.0)); t.add_child(UI.round("minus", "Less money for this room", func(): _move(r, -step), 40)); var m := UI.label("%s of %s" % [UI.money(sp), UI.money(cut[r])], 15, UI.RED if sp > float(cut[r]) else UI.INK); m.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.add_child(m); t.add_child(UI.round("plus", "More money for this room", func(): _move(r, step), 40)); b.add_child(Bar.new(sp / maxf(1.0, cut[r]), 390, UI.RED if sp > float(cut[r]) else UI.GREEN))
		else: t.add_child(UI.label(UI.money(sp), 15, UI.INK))
		if r == "garden": b.add_child(words(Plot.advice(j.style), 14, UI.SOFT))
		if f.lacks: b.add_child(words("Still to do: %s" % ", ".join(f.lacks), 14, UI.SOFT))
	if cut: c.add_child(words("%s not given to any room. Up to 10%% over the whole budget is allowed, but it costs stars." % UI.money(free), 14, UI.SOFT))
	var e := UI.pill("Show it to %s" % str(j.client).get_slice(" ", 0) if not str(j.client).begins_with("The ") else "Show it to them", ask_hand, true, "", 54); e.name = "HandOver"; e.text = "Hand it in" if h.has("duel") else e.text; v.add_child(e)
	if y: (func(): await hud.get_tree().process_frame; if is_instance_valid(s): s.scroll_vertical = y).call()
func _move(r: String, by: float) -> void:
	var cut: Dictionary = main.house.split; var free := float(job().budget); for q in cut: free -= float(cut[q])
	if by > 0.0 and free < by: # taken from the room with the most to spare
		var from := ""; var most := 0.0
		for q in cut:
			var spare: float = float(cut[q]) - Score.spent(main.house, q, main.house.was)
			if q != r and spare > most: most = spare; from = q
		if from == "" or most + free < by: hud.toast("No other room has that much to spare."); return
		cut[from] = float(cut[from]) - (by - maxf(0.0, free))
	cut[r] = maxf(0.0, float(cut[r]) + by); main.dirty = 0.8; tick()
func ask_hand() -> void:
	if main.house.has("duel"): hud.duel.ask(); return
	var j := job(); var part := 0.0; for r in j.scope: part += Score.finished(main.house, r).part / j.scope.size()
	if part >= 0.85: hand_over(); return
	var c := hud._ask("Not quite finished"); hud._say(c, "Some rooms still lack things. %s will notice. You can show it anyway and come back to it later." % j.client); var r := UI.row(); c.add_child(r); r.add_child(UI.pill("Show it anyway", func(): hud.close_ask(); hand_over())); r.add_child(UI.pill("Keep working", hud.close_ask, true))

# ---- the client walks round
const SAYS := {
	"budget": ["You kept to the money. I checked twice.", "It cost a little more than I like to think about.", "I saw the bill. I need to sit down.", "The money is still here. The room is not."],
	"wow": ["Everything I touch feels like a treat.", "Good things, though I hoped for a few finer ones.", "I said no limit. This looks like there was one."],
	"style": ["Oh, this is it. This is what I had in my head.", "I can see where you were going. Some of it is not me.", "Lovely, perhaps. But for somebody else."],
	"needs": ["You remembered everything I asked for.", "Nearly everything I asked for. I did look.", "I asked for a few things. Where are they?"],
	"use": ["I can walk about in the dark and not stub a toe.", "It works, mostly. I had to go sideways once.", "How do I get past this?"],
	"own": ["Nobody I know has anything like it.", "It is nice. I may have seen it before.", "It looks a bit like a waiting room."]}
func free_spot(room: String, by: Vector3) -> Vector3: # where somebody can stand, two or three metres from the camera
	if room == "garden": return Plot.stand(main.house, by)
	var h := main.house; var p: PackedVector2Array = House.outline(House.floor_of(h, room), House.room(h, room)).poly; var lo := p[0]; var hi := p[0]; var l := []; var best := Vector3.INF; var top := -1e9; var to: Vector3 = main.stage.room.get("lo", Vector2.ZERO).x * Vector3.RIGHT
	for q in p: lo = lo.min(q); hi = hi.max(q)
	var mid := (lo + hi) * 0.5; to = Vector3(mid.x, 0, mid.y)
	for i in Score.inside(h, room): if Score.info(i).get("place", "") not in ["rug", "wall", "ceil", "top"] and (i.key not in Blind.ALL and i.key not in ["panel", "arch"]) and House.over(h, i) < 0.6: l.append(Auto.foot(i))
	var x := lo.x + 0.35
	while x < hi.x - 0.3:
		var z := lo.y + 0.35
		while z < hi.y - 0.3:
			var q := Vector2(x, z); z += 0.15
			if not Geometry2D.is_point_in_polygon(q, p): continue
			var near := 9.0; for b in l: near = minf(near, q.clamp(b.position, b.end).distance_to(q))
			if near < 0.27: continue
			var d := Vector2(by.x, by.z).distance_to(q); var side := absf(angle_difference((q - Vector2(by.x, by.z)).angle(), (mid - Vector2(by.x, by.z)).angle())); var s := -absf(d - 2.7) - side * 2.2 - absf(side - 0.35) + minf(near, 0.6); if s > top: top = s; best = Vector3(x, main.stage.room.get("y", 0.0), q.y)
		x += 0.15
	return best
func meet(at: Vector3, to: Vector3) -> void: # the client, standing there and looking this way
	if not guest or not is_instance_valid(guest): guest = Person.new(); main.stage.add_child(guest)
	guest.be(str(job().get("who", "ella"))); guest.visible = at != Vector3.INF; guest.shade.visible = guest.visible
	if not guest.visible: return
	guest.sat = 0.0; guest.position = at; guest.floor_y = at.y; guest.rotation.y = atan2(to.x - at.x, to.z - at.z); guest.act(4.0, 0.0); guest.feel(main.stage.rig, 1.0)
func at_home() -> void: # the client lives there now: sitting down if there is anywhere to sit
	var j := job(); if j.is_empty() or main.house.has("duel") or not Career.d.done.has(j.id): return
	var best: Piece; for p: Piece in main.stage.pieces.values(): if p.info.kind in ["sofa", "armchair"] and (not best or p.info.kind == "sofa" and best.info.kind != "sofa"): best = p
	if not best or j.scope[0] == "garden": main.go(j.scope[0]); meet(free_spot(j.scope[0], main.cam.position), main.cam.position); return
	var y: float = main.stage.floor_at(Vector2(best.position.x, best.position.z), best.position.y); var z := maxf(best.box.end.z - 0.42, 0.0); var p := best.transform * Vector3(0, 0, z); p.y = y; var top := main.stage.rig.g.ray(best.transform * Vector3(0, 0, z + 0.08) + Vector3.UP * 0.95, Vector3.DOWN, 1.2, -1); meet(p, p + best.transform.basis.z)
	guest.seat_y = clampf(best.position.y + 0.95 - float(top.get("t", 0.5)) - p.y, 0.28, 0.85); guest.sat = 1.0; guest.act(1.0, 0.0)
func leave() -> void:
	if guest and is_instance_valid(guest): guest.visible = false; guest.shade.visible = false
func step(dt: float) -> bool: # does the client need another picture?
	if not guest or not is_instance_valid(guest) or not guest.visible: return false
	guest.act(dt, 0.0); guest.feel(main.stage.rig, dt); return true
func hand_over() -> void:
	var j := job(); var h := main.house; close(); main.drop(); main.save_now(); var old := Career.best(j.id); last = Score.rate(h, j, h.was); last["gain"] = Career.finish(h, last); showing = true; skip = false; hud._wipe("show")
	var page := hud.page; var stop := Control.new(); stop.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); stop.mouse_filter = Control.MOUSE_FILTER_STOP; stop.name = "Next"; page.add_child(stop); var on := [false]; stop.gui_input.connect(func(e): if e is InputEventMouseButton and not e.pressed: on[0] = true)
	var b := UI.pill("Skip", func(): skip = true, false, "", 46); b.name = "Skip"; hud.pin(b, 1, 0); page.add_child(b); var box := UI.sheet(18, 24); box.name = "Says"; hud.pin(box, 0.5, 1); page.add_child(box); box.visible = false; var rooms: Array = j.scope.filter(func(r): return House.room(h, r).kind not in ["garage"]); var was := ""
	for i in last.cats.size():
		if skip: break
		var q: Dictionary = last.cats[i]; var room: String = rooms[i * rooms.size() / last.cats.size()]
		if room != was:
			box.visible = false; if was: hud.fade_over()
			was = room; main.view = "free"; main.go(room); if room != "garden": main.look_from("corner")
			else: main.to_garden(9.5)
			main.glide = 0.0; main.settle(); var eye: Vector3 = main.cam.position if room == "garden" else main.eye; var at := free_spot(room, eye); meet(at, eye); main.wake()
		for z in box.get_children(): box.remove_child(z); z.queue_free()
		var r := UI.row(16); r.custom_minimum_size.x = 700; box.add_child(r); r.add_child(face(j.who, 72)); var c := UI.col(4); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; r.add_child(c); var say := words("“%s”" % SAYS[q.k][3 if q.k == "budget" and "only counts once" in q.why else 0 if q.s >= 4.0 else 1 if q.s >= 2.4 else 2], 21, UI.INK, UI.serif); say.custom_minimum_size.x = 610; c.add_child(say); var t := UI.row(12); c.add_child(t); t.add_child(UI.label(q.name, 16, UI.INK, UI.bold)); var st := Stars.new(0.0, 10.0); t.add_child(st); var why := words(q.why, 15, UI.SOFT); why.custom_minimum_size.x = 340; t.add_child(why); box.visible = true; st.to(q.s, 0.6); on[0] = false; var left := 3.6
		while left > 0.0 and not on[0] and not skip and hud.which == "show": await hud.get_tree().process_frame; left -= minf(hud.get_process_delta_time(), 0.1)
		if hud.which != "show": return
	result(old)
func result(old: float) -> void:
	hud._wipe("result"); showing = false; var j := job(); var g: Dictionary = last.gain; var p := UI.sheet(24, 26); p.name = "Result"; p.custom_minimum_size.x = 760; hud.pin(p, 0.5, 0.5); hud.page.add_child(p); var c := UI.col(9); p.add_child(c); var t := UI.row(18); c.add_child(t); t.add_child(face(j.who, 72)); var n := UI.col(2); n.size_flags_horizontal = Control.SIZE_EXPAND_FILL; t.add_child(n)
	n.add_child(UI.label("Your best yet for %s" % j.client if old and g.best else str(j.client), 24, UI.INK, UI.serif)); var s := UI.row(12); n.add_child(s); var st := Stars.new(0.0, 17.0); s.add_child(st); var num := UI.label("%.1f" % last.stars, 26, UI.INK, UI.serif); s.add_child(num); st.to(last.stars, 1.1)
	for q in last.cats: var r := UI.row(12); c.add_child(r); var a := UI.label(q.name, 16, UI.INK, UI.bold); a.custom_minimum_size.x = 176; r.add_child(a); r.add_child(Stars.new(q.s, 9.0)); var why := words(q.why, 15, UI.SOFT); why.custom_minimum_size.x = 400; r.add_child(why)
	var line := "Reputation +%d." % roundi(g.gain) if g.gain >= 0.5 else "No new reputation: last time was better." if old > last.stars else "Reputation stays as it was."
	if g.up: line += " You are now %s %s!" % ["an" if str(Jobs.LEVELS[g.level][0])[0] in "EI" else "a", Jobs.LEVELS[g.level][0]]
	if g.friend: line += " They told %s about you: there is a new client on the board." % g.friend.client
	var ln := words(line, 17, UI.GREEN, UI.bold); ln.custom_minimum_size.x = 700; c.add_child(ln); var e := UI.row(10); c.add_child(e); var b1 := UI.pill("To the board", func(): main.leave(), true, "", 54); b1.name = "ToBoard"; e.add_child(b1); var b2 := UI.pill("Keep improving", main.design, false, "", 54); b2.name = "KeepImproving"; e.add_child(b2); var b3 := UI.pill("Walk round", main.walk, false, "footprints", 54); b3.name = "WalkRound"; e.add_child(b3)
