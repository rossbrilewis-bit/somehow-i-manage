class_name Probe extends Node
## For the emulator test only: says in the phone's log what the app is showing and where its buttons are. Started with the words "-- --probe".
var main: Main; var last := 0; var drawn := 0; var size := 0.0; var fingers := 0
func _input(e: InputEvent) -> void: # every finger that arrives, and what it lifted from: so a lost tap and a deaf button can be told apart
	if e is InputEventScreenTouch and e.pressed: fingers += 1
	if e is InputEventScreenTouch and not e.pressed: (func(): var c := get_viewport().gui_get_hovered_control(); print("FINGER %d at %d,%d on %s" % [fingers, e.position.x, e.position.y, c.name if c else "nothing"])).call_deferred()
func _process(_dt: float) -> void:
	drawn += 1; var t := Time.get_ticks_msec()
	if t - last < 1500: return
	var k: float = DisplayServer.window_get_size().x / get_viewport().get_visible_rect().size.x; var b := {}; var vis := get_viewport().get_visible_rect()
	for c in main.hud.find_children("*", "Button", true, false):
		if c.is_visible_in_tree() and not c.disabled and b.size() < 60: var r: Rect2 = c.get_global_rect(); if vis.encloses(r.grow(-2)) and not _hidden(c, r): b[str(c.name)] = [roundi(r.get_center().x * k), roundi(r.get_center().y * k)]
	var st := main.stage; print("PROBE ", JSON.stringify({"fingers": fingers, "mode": main.mode, "person": 0 if not main.me or not main.me.visible else 2 if main.third else 1, "who": main.me.who if main.me else "", "room": main.house.get("at", ""), "view": main.view, "which": main.hud.which, "items": main.house.get("items", []).size(), "chosen": main.chosen.it.key if main.chosen else "", "time": main.house.get("time", ""), "lit": st.rig.last_pass, "left": Cat.left(), "astc": Cat.astc, "packed": Cat.packed, "place": st.world.place, "sky": st.world.sky, "tod": st.world.tod, "pending": st.pending, "level": main.cool.level, "ms": snappedf(main.cool.timed, 0.1), "fps": snappedf(drawn * 1000.0 / (t - last), 0.1), "win": [DisplayServer.window_get_size().x, DisplayServer.window_get_size().y], "seat": main.seat != null, "body": [snappedf(main.body.position.x, 0.01), snappedf(main.body.position.z, 0.01)], "toast": main.hud.find_child("Toast", true, false) != null, "t": roundi(t / 1000.0)}))
	last = t; drawn = 0; var l := b.keys(); var n := maxi(1, ceili(l.size() / 16.0)) # Android cuts a line off after about a thousand letters
	for i in n:
		var o := {}
		for q in l.slice(i * 16, i * 16 + 16): o[q] = b[q]
		print("BUTTONS %d/%d " % [i + 1, n], JSON.stringify(o))
## Part of a list that has been scrolled out of sight: a tap there would land on something else
func _hidden(c: Control, r: Rect2) -> bool:
	var up := c.get_parent()
	while up:
		if up is ScrollContainer and not up.get_global_rect().encloses(r.grow(-6)): return true
		up = up.get_parent()
	return false
