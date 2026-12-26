class_name DuelPage extends RefCounted
## What the duel looks like: finding each other, choosing a client, the clock while you work, and the reveal.
var duel: Duel; var hud: Hud; var main: Main; var list: Control; var chip: Button; var room := ""; var shot := 0; var step := 0
func _init(x: Duel) -> void: duel = x; hud = x.hud; main = x.main
func _sheet(name: String) -> HBoxContainer: # a page of paper in two halves
	hud._wipe(name); hud.desk._back_drop(); var p := UI.sheet(20, 24); p.name = "Duel"; p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); hud.page.add_child(p); var r := UI.row(28); p.add_child(r); return r
func _half(r: Control, wide := 1.0) -> VBoxContainer: var c := UI.col(10); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; c.size_flags_stretch_ratio = wide; r.add_child(c); return c
func _head(c: Control, s: String, does: Callable) -> void: var t := UI.row(14); c.add_child(t); t.add_child(UI.round("chevron-left", "Back", does, 54)); var n := UI.label(s, 32, UI.INK, UI.serif); n.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.add_child(n)
func _gap(c: Control) -> void: var g := Control.new(); g.size_flags_vertical = Control.SIZE_EXPAND_FILL; g.mouse_filter = Control.MOUSE_FILTER_IGNORE; c.add_child(g)

# ---- the first page: who are you, whose room
func front() -> void:
	duel.close(); var r := _sheet("duel"); var c := _half(r); _head(c, "Design Duel", hud.home); c.add_child(Desk.words("Two phones, the same client, the same money and the same clock. Then you walk through both homes and the client decides.", 17, UI.SOFT))
	c.add_child(UI.label("Your name", 16, UI.INK, UI.bold)); var e := LineEdit.new(); e.text = duel.d.me.name; e.placeholder_text = "Player"; e.max_length = 16; e.name = "MyName"; e.text_changed.connect(duel.rename); c.add_child(e)
	var b := UI.pill("Open a room", func(): duel.open_room(); lobby(), true, "house", 60); b.name = "OpenRoom"; c.add_child(b); c.add_child(Desk.words("Both phones need the same WiFi, or one uses the other's hotspot. No internet is needed.", 15, UI.SOFT)); _gap(c)
	var won: Array = duel.d.record.values(); if won: c.add_child(UI.label("So far", 16, UI.INK, UI.bold)); for w in won.slice(0, 3): c.add_child(UI.label("%s: %d won, %d lost%s" % [w.name, w.won, w.lost, ", %d drawn" % w.drawn if w.drawn else ""], 16))
	var k := _half(r); k.add_child(UI.label("Rooms near you", 20, UI.INK, UI.serif)); list = UI.col(8); list.name = "RoomList"; k.add_child(list)
	var q := UI.row(8); k.add_child(q); var code := LineEdit.new(); code.placeholder_text = "Room code"; code.max_length = 4; code.name = "Code"; code.custom_minimum_size.x = 170; q.add_child(code); var j := UI.pill("Join with the code", func(): _by_code(code.text), false, "", 50); j.name = "JoinCode"; q.add_child(j)
	var open: Array = duel.d.duels.values(); open.sort_custom(func(a, z): return a.made > z.made)
	if open:
		k.add_child(UI.label("Your duels", 20, UI.INK, UI.serif)); var s := UI.scroll(); s.size_flags_vertical = Control.SIZE_EXPAND_FILL; k.add_child(s); var v := UI.col(8); v.size_flags_horizontal = Control.SIZE_EXPAND_FILL; v.mouse_filter = Control.MOUSE_FILTER_PASS; s.add_child(v)
		for o in open:
			var over: bool = o.mine.has("res") and o.theirs.has("res"); var l := UI.row(8); v.add_child(l); var b1 := UI.pill("%s, against %s. %s" % [o.job.client, o.pal.name, "See how it ended" if over else "Carry on"], func(): duel.resume(o.id), not over, "", 48); b1.name = "Duel_" + str(o.id); b1.size_flags_horizontal = Control.SIZE_EXPAND_FILL; l.add_child(b1); l.add_child(UI.round("trash-2", "Remove", func(): _remove(o), 48))
	duel.link.scan(); rooms()
func _remove(o: Dictionary) -> void: var c := hud._ask("Remove this duel?"); hud._say(c, "Both homes go with it, unless you saved them with your houses."); var r := UI.row(); c.add_child(r); r.add_child(UI.pill("Remove", func(): hud.close_ask(); duel.drop_duel(o.id); front())); r.add_child(UI.pill("Keep it", hud.close_ask, true))
func rooms() -> void: # those the phone has found
	if hud.which != "duel" or not list or not is_instance_valid(list): return
	UI.clear(list); var l: Dictionary = duel.link.rooms
	for id in l: var q: Dictionary = l[id]; if q.duel == "" or duel.d.duels.has(q.duel): var b := UI.pill("%s's room" % q.name, func(): _enter(q), true, "wifi", 56); b.name = "Room_" + str(q.name); list.add_child(b)
	if list.get_child_count() == 0: list.add_child(Desk.words("Looking… When your friend opens a room, it appears here by itself. If it does not, type the four letters shown on their phone.", 16, UI.SOFT))
func _enter(q: Dictionary) -> void:
	if q.duel and duel.d.duels.has(q.duel): duel.resume(q.duel); return
	if q.app != duel.link.me.app: refused("version", q.app); return
	duel.cur = {}; duel.table = {}; duel.link.join(q.ip, q.port); lobby()
func _by_code(s: String) -> void:
	var ip := Link.from_code(s); if ip == "": hud.toast("That code cannot be right. Check the four letters, and that both phones are on the same WiFi." if Link.addresses().size() else "This phone is not on a WiFi."); return
	duel.cur = {}; duel.table = {}; duel.link.join(ip); lobby()
func refused(why: String, app: String) -> void:
	if why == "version":
		var c := hud._ask("Two different versions", 640); var older: bool = _num(app) < _num(duel.link.me.app); hud._say(c, "The other phone has version %s and this one has %s. Both need the same." % [app, duel.link.me.app]); hud._say(c, "On %s, open the My Games page, download House Proud and install it over the old one. Saved houses stay." % ("the other phone" if older else "this phone")); c.add_child(UI.pill("All right", hud.close_ask, true))
	else: hud.toast("That room already has two players." if why == "full" else "No answer from that phone. Is it still showing its room?")
	if hud.which == "duel_room" and not duel.link.hosting: front()
static func _num(s: String) -> int: var p := s.split("."); return int(p[p.size() - 1])

# ---- the table: which client, how long
var three := []; var three_for := -1
func lobby() -> void:
	var r := _sheet("duel_room"); var host: bool = duel.link.hosting; var up: bool = duel.link.up; var c := _half(r, 0.8); _head(c, "Your room" if host else "%s's room" % duel.friend() if up else "Joining…", func(): duel.link.stop(); front())
	if host and not up: c.add_child(Desk.words("Your friend opens Design Duel and taps your name. Or they type this code:", 17, UI.SOFT)); var k := UI.label(Link.code() if Link.code() else "No WiFi", 64, UI.GREEN, UI.serif); k.name = "RoomCode"; c.add_child(k)
	elif up: c.add_child(UI.label("%s is here" % duel.friend(), 24, UI.GREEN, UI.serif))
	else: c.add_child(Desk.words("This can take a few seconds.", 17, UI.SOFT))
	if duel.table.is_empty() or duel.table.job == "": return
	c.add_child(UI.label("How long", 17, UI.INK, UI.bold)); var g := HFlowContainer.new(); g.add_theme_constant_override("h_separation", 6); g.add_theme_constant_override("v_separation", 6); c.add_child(g)
	for m in Duel.TIMES:
		if not host and m != duel.table.minutes: continue
		var b := UI.pill("%d minutes" % m if m else "No time limit", func(): duel.choose(m); lobby(), m == duel.table.minutes, "", 48); b.name = "Min_%d" % m; g.add_child(b)
	c.add_child(Desk.words({5: "One room.", 10: "One or two rooms.", 15: "Two or three rooms.", 30: "A whole home.", 0: "Any home. Both designs are kept, so you can come back another day."}[int(duel.table.minutes)], 15, UI.SOFT)); _gap(c)
	if host: var b := UI.pill("Start" if up else "Waiting for the other phone", duel.start, up, "", 60); b.name = "StartDuel"; b.disabled = not up; c.add_child(b)
	else: c.add_child(Desk.words("%s chooses the client and starts." % duel.friend(), 17, UI.SOFT))
	var q := _half(r, 1.2); var job := Jobs.find(duel.table.job); if job.is_empty(): return
	if host:
		if three_for != int(duel.table.minutes) or not three.has(job.id): three_for = int(duel.table.minutes); var l := duel.clients(three_for).map(func(j): return j.id).filter(func(i): return i != job.id); l.shuffle(); three = [job.id] + l.slice(0, 2)
		var t := UI.row(8); q.add_child(t)
		for i in three: var b := UI.pill(Jobs.find(i).client, func(): duel.choose(int(duel.table.minutes), i); lobby(), i == job.id, "", 46); b.name = "Client_" + str(i); t.add_child(b)
		t.add_child(UI.round("refresh-cw", "Other clients", func(): three = []; duel.table.job = ""; duel.choose(int(duel.table.minutes)); lobby(), 46))
	var s := UI.scroll(); s.size_flags_vertical = Control.SIZE_EXPAND_FILL; q.add_child(s); var v := UI.col(9); v.size_flags_horizontal = Control.SIZE_EXPAND_FILL; v.mouse_filter = Control.MOUSE_FILTER_PASS; s.add_child(v); var w := UI.row(14); v.add_child(w); w.add_child(Desk.face(job.who, 64)); var n := UI.col(0); w.add_child(n); n.add_child(UI.label(job.client, 24, UI.INK, UI.serif)); n.add_child(UI.label("%s. %s style. %s." % [job.about, Cat.STYLES[job.style], Desk.budget(job)], 15, UI.SOFT))
	v.add_child(Desk.words(job.story, 16)); v.add_child(Desk.words("“%s”" % job.ask, 19, UI.GREEN, UI.serif)); for z in job.needs: v.add_child(hud.desk._wish(z[-1], false))
	v.add_child(Desk.words("%s: %s." % ["Room" if job.scope.size() == 1 else "Rooms", ", ".join(Desk.rooms_of(job)).to_lower()], 16))
func gone() -> void: # the other has closed the room
	if hud.which == "duel_room" and not duel.link.hosting: hud.toast("%s closed the room" % str(duel.link.pal.get("name", "Your friend"))); front()
	else: changed()

# ---- while you work
func work() -> void: # called when the decorating screen is put up
	chip = null; if not duel.on() or main.house.get("duel", "") != duel.cur.id: return
	chip = UI.pill("…", func(): hud.desk.toggle(), false, "", 44); chip.name = "DuelClock"; UI.skin(chip, UI.PAPER, 22, UI.INK, 6); hud.pin(chip, 0, 0, 0, 122); hud.page.add_child(chip)
var shown := ""
func tick() -> void:
	if not chip or not is_instance_valid(chip) or hud.which != "design": return
	var l := duel.left(); var p := duel.pal; var s := "   "
	if duel.cur.minutes: s += Duel.clock(l) if l < 1e8 else "The clock starts when both homes are open" if duel.link.up else "Waiting for %s" % duel.friend()
	if l < 1e8 or not duel.cur.minutes:
		s += "    " if duel.cur.minutes else ""
		if duel.theirs_done(): s += "%s has handed in" % duel.friend()
		elif not duel.link.up or duel.link.silent() > Link.QUIET: s += "%s is out of reach" % duel.friend()
		elif p.has("of"): s += "%s: %d of %d rooms, %s, %d wishes" % [duel.friend(), p.rooms, p.of, UI.money(p.spent), p.wishes]
		else: s += "%s is getting started" % duel.friend()
	s += "   "; if s == shown and chip.text == s: return
	shown = s; chip.text = s; for q in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]: chip.add_theme_color_override(q, UI.RED if l < 60.0 else UI.INK)

# ---- when it is over
func changed() -> void:
	if hud.which == "duel_room": lobby()
	elif hud.which in ["duel_wait", "duel_end"]: show()
func back() -> void:
	match hud.which:
		"duel": duel.close(); hud.home()
		"duel_room": duel.link.stop(); front()
		"duel_pics", "duel_marks": show()
		_: front()
func show(fresh := false) -> void: # waiting for the other, or the choice of what to look at
	if fresh: step = 0
	if fresh and main.mode != "home": main.save_now(); main.mode = "home"; main.get_viewport().disable_3d = true; hud.desk.leave()
	if not duel.on(): front(); return
	if not duel.theirs_done():
		var w := _sheet("duel_wait"); var c := _half(w); _head(c, "Handed in", front); c.add_child(Desk.words("Now %s has to finish. You can put the phone down: the design comes over by itself." % duel.friend(), 19)); var p := duel.pal
		if p.has("of"): c.add_child(UI.label("%s: %d of %d rooms, %d wishes so far" % [duel.friend(), p.rooms, p.of, p.wishes], 17, UI.SOFT))
		if not duel.link.up: c.add_child(Desk.words("%s's phone is out of reach just now. It comes back as soon as both phones have the game open on the same WiFi." % duel.friend(), 16, UI.RED))
		_gap(c); var b := UI.pill("Walk through your home", func(): duel.visit("mine"), false, "footprints", 56); b.name = "VisitMine"; c.add_child(b); return
	var r := _sheet("duel_end"); var c := _half(r, 0.9); _head(c, "Both homes are finished", front); c.add_child(Desk.words("%s asked for a %s home. Look round first, then hear what the client thinks." % [duel.cur.job.client, Score.low(duel.cur.job.style)], 17, UI.SOFT))
	for q in [["VisitMine", "Walk through your home", func(): duel.visit("mine"), "footprints"], ["VisitTheirs", "Walk through %s's home" % duel.friend(), func(): duel.visit("theirs"), "footprints"], ["SideBySide", "The same rooms side by side", func(): room = ""; shot = 0; pics(), "copy"]]: var b := UI.pill(q[1], q[2], false, q[3], 56); b.name = q[0]; c.add_child(b)
	c.add_child(Desk.words("If you both walk through the same home, you see each other there." if duel.link.up else "%s's phone is out of reach, so you walk alone." % duel.friend(), 15, UI.SOFT)); _gap(c); var v := UI.pill("What the client says", func(): marks(), true, "star", 60); v.name = "TheMarks"; c.add_child(v)
	var k := _half(r); for who in ["mine", "theirs"]: k.add_child(UI.label("Yours" if who == "mine" else duel.friend(), 17, UI.INK, UI.bold)); k.add_child(_pic(who, "%s_day0" % duel.cur.job.scope[0]))
	if step > 0 and duel.cur.counted: after(c)
func _pic(who: String, k: String) -> TextureRect:
	var t := TextureRect.new(); t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; t.size_flags_vertical = Control.SIZE_EXPAND_FILL; t.size_flags_horizontal = Control.SIZE_EXPAND_FILL; t.mouse_filter = Control.MOUSE_FILTER_IGNORE; var p := duel.path("%s_%s.jpg" % [who, k])
	if FileAccess.file_exists(p): var im := Image.load_from_file(p); if im: t.texture = ImageTexture.create_from_image(im)
	if not t.texture: t.add_child(UI.label("  This picture is still on its way", 15, UI.SOFT))
	return t
func pics() -> void:
	var j: Dictionary = duel.cur.job; var h := Homes.make(j.plan); var l: Array = j.scope.filter(func(r): return House.room(h, r).kind != "garage"); if room == "": room = l[0]
	hud._wipe("duel_pics"); hud.desk._back_drop(); var p := UI.sheet(14, 24); p.name = "Pictures"; p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); hud.page.add_child(p); var v := UI.col(8); p.add_child(v); var t := UI.row(8); v.add_child(t); t.add_child(UI.round("chevron-left", "Back", show, 50)); var s := UI.scroll(); s.size_flags_horizontal = Control.SIZE_EXPAND_FILL; s.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED; s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_AUTO; t.add_child(s); var g := UI.row(6); g.mouse_filter = Control.MOUSE_FILTER_PASS; s.add_child(g)
	for r in l: var b := UI.pill(str(House.room(h, r).name), func(): room = r; pics(), r == room, "", 46); b.name = "Pics_" + str(r); g.add_child(b)
	for i in 3: var b := UI.pill(["One corner", "The other corner", "Evening"][i], func(): shot = i; pics(), i == shot, "", 46); b.name = "Shot_%d" % i; t.add_child(b)
	var q := UI.row(10); q.size_flags_vertical = Control.SIZE_EXPAND_FILL; v.add_child(q); var key := "%s_%s%d" % [room, Duel.SHOTS[shot][0], Duel.SHOTS[shot][1]]
	for who in ["mine", "theirs"]: var c := _half(q); c.add_child(UI.label("Yours" if who == "mine" else duel.friend(), 17, UI.INK, UI.bold)); c.add_child(_pic(who, key))
## One thing at a time, with what the client has to say about it, and the winner at the end
func marks() -> void:
	if step == 0: step = 1
	var a: Dictionary = duel.cur.mine.res; var b: Dictionary = duel.cur.theirs.res; hud._wipe("duel_marks"); hud.desk._back_drop(); var p := UI.sheet(20, 24); p.name = "Marks"; p.set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT); hud.page.add_child(p); var v := UI.col(9); p.add_child(v); var t := UI.row(14); v.add_child(t); t.add_child(UI.round("chevron-left", "Back", show, 50)); t.add_child(Desk.face(duel.cur.job.who, 54)); var hd := UI.label(str(duel.cur.job.client), 26, UI.INK, UI.serif); hd.size_flags_vertical = Control.SIZE_SHRINK_CENTER; t.add_child(hd)
	var top := UI.row(16); v.add_child(top)
	for s in ["", "You", duel.friend()]: var l := UI.label(s, 18, UI.INK, UI.bold); l.custom_minimum_size.x = 0 if s else 190; l.size_flags_horizontal = Control.SIZE_EXPAND_FILL if s else Control.SIZE_FILL; top.add_child(l)
	var all: int = a.cats.size()
	for i in mini(step, all):
		var r := UI.row(16); v.add_child(r); var n := UI.label(a.cats[i].name, 17, UI.INK, UI.bold); n.custom_minimum_size.x = 190; r.add_child(n)
		for res in [a, b]:
			var q: Dictionary = res.cats[i]; var c := UI.col(1); c.size_flags_horizontal = Control.SIZE_EXPAND_FILL; r.add_child(c); var st := Desk.Stars.new(0.0 if i == step - 1 else float(q.s), 10.0); c.add_child(st); c.add_child(Desk.words(q.why, 14, UI.SOFT)); if i == step - 1: st.to.call_deferred(float(q.s), 0.8)
	_gap(v); var e := UI.row(10); v.add_child(e)
	if step <= all: var go := UI.pill("Next" if step < all else "And the winner is", func(): step += 1; marks(), true, "", 56); go.name = "NextMark"; e.add_child(go); return
	duel.count(); var w := duel.winner(); var line := UI.row(18); v.add_child(line); v.move_child(line, v.get_child_count() - 3); line.add_child(UI.label({1: "You win", -1: "%s wins" % duel.friend(), 0: "A draw"}[w], 34, UI.GREEN, UI.serif)); var why := "%.1f stars against %.1f." % [a.stars, b.stars]
	if w and absf(float(a.stars) - float(b.stars)) <= 0.04: why += " Level on stars, so it is settled by %s." % ("what the client asked for" if absf(Duel.mark(a, ["needs"]) - Duel.mark(b, ["needs"])) > 0.04 else "the money")
	var rec: Dictionary = duel.d.record[duel.cur.pal.id]; why += " Between you two: %d to %d%s." % [rec.won, rec.lost, ", %d drawn" % rec.drawn if rec.drawn else ""]; var lb := Desk.words(why, 17, UI.SOFT); lb.size_flags_vertical = Control.SIZE_SHRINK_CENTER; line.add_child(lb); after(e)
func after(e: Control) -> void:
	var r := HFlowContainer.new(); r.add_theme_constant_override("h_separation", 8); r.add_theme_constant_override("v_separation", 8); r.size_flags_horizontal = Control.SIZE_EXPAND_FILL; e.add_child(r); var b := UI.pill("Play again" if not duel.again_me else "Waiting for %s" % duel.friend(), duel.want_again, true, "refresh-cw", 52); b.name = "PlayAgain"; b.disabled = duel.again_me; r.add_child(b)
	for q in [["mine", "Save my design"], ["theirs", "Save %s's design" % duel.friend()]]: var s := UI.pill(q[1], func(): duel.save_design(q[0]), false, "save", 52); s.name = "Save_" + str(q[0]); r.add_child(s)
