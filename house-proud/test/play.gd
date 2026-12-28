extends Node
# Plays the real app with made-up fingers and looks at what happened. gdx --path . res://test/play.tscn --resolution 1386x640 -- <where to put pictures> [words to choose parts]
var main: Main; var out := ""; var bad := 0; var n := 0; var parts := PackedStringArray(); var fast := false ## only pictures are drawn, not what lies between them
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); out = a[0]; parts = a.slice(1); main = load("res://src/main.tscn").instantiate(); main.tests = true; add_child(main); main.cool.set_level(0); get_viewport().msaa_3d = Viewport.MSAA_DISABLED; get_viewport().scaling_3d_scale = 1.0; run()
func say(ok: bool, what: String) -> void:
	n += 1; print("%s %s (%.1f s)" % ["ok    " if ok else "FAILED", what, Time.get_ticks_msec() / 1000.0])
	if not ok: bad += 1
func rest(k := 2) -> void:
	for i in k: await get_tree().process_frame
func until(f: Callable, what: String, secs := 60.0) -> bool:
	var t := Time.get_ticks_msec()
	while not f.call():
		if Time.get_ticks_msec() - t > secs * 1000: say(false, what + " (gave up after %d s; mode %s, passes %d)" % [secs, main.mode, main.stage.rig.g.pass_count()]); return false
		await get_tree().process_frame
	return true
func pic(name: String) -> void: # the room is only drawn for pictures: without a graphics chip each one takes seconds
	if "quick" in parts: return
	var v := get_viewport(); v.disable_3d = main.mode in ["home", "loading"] or main.hud.which == "architect"; await rest(3); main.wake(); RenderingServer.render_loop_enabled = true; await RenderingServer.frame_post_draw; Glow.grab(v.get_texture().get_image()).save_png("%s/%s.png" % [out, name]); v.disable_3d = true; RenderingServer.render_loop_enabled = not fast
func finger(at: Vector2, down: bool, i := 0) -> void: var e := InputEventScreenTouch.new(); e.index = i; e.position = at * scale(); e.pressed = down; Input.parse_input_event(e)
func slide(from: Vector2, to: Vector2, i := 0) -> void: var e := InputEventScreenDrag.new(); e.index = i; e.position = to * scale(); e.relative = (to - from) * scale(); Input.parse_input_event(e)
func scale() -> float: return DisplayServer.window_get_size().x / get_viewport().get_visible_rect().size.x
func tap(at: Vector2) -> void: finger(at, true); await rest(2); finger(at, false); await rest(3)
func drag(a: Vector2, b: Vector2, steps := 8) -> void:
	finger(a, true); await rest(1); var p := a
	for i in steps: var q := a.lerp(b, (i + 1.0) / steps); slide(p, q); p = q; await rest(1)
	finger(b, false); await rest(2)
func find(name: String) -> Control: return main.hud.find_child(name, true, false)
func press(name: String) -> bool:
	var b := find(name)
	if not b or not b.is_visible_in_tree(): say(false, "no button called " + name); return false
	var up := b.get_parent()
	while up: # a thumb would scroll to it
		if up is ScrollContainer: up.ensure_control_visible(b); await rest(2)
		up = up.get_parent()
	var r := b.get_global_rect(); var s := get_viewport().get_visible_rect()
	if not s.encloses(r.grow(-2)): say(false, "%s is off the screen at %s" % [name, r]); return false
	await tap(r.get_center()); return true
func where(p: Piece, up := 0.5) -> Vector2: return main.cam.unproject_position(p.global_transform * (p.box.position + p.box.size * Vector3(0.5, up, 0.5)))
func want(s: String) -> bool: return parts.is_empty() or parts == PackedStringArray(["quick"]) or s in parts
func light() -> void: await until(func(): return not main.stage.rig.working(), "the light settles", 240)

func run() -> void:
	await rest(5); say(main.mode == "home", "starts on the first screen"); var pr := Probe.new(); pr.main = main; add_child(pr); pr.last = -9999; pr._process(0.0); say(pr.last > 0, "what the emulator test asks for is there"); pr.queue_free(); await pic("home")
	if "career" in parts: await career_part(); return done()
	if "build" in parts: await build_part(); return done()
	if "plans" in parts: plans_part(); return done()
	if "plan" in parts: await plan_part(); return done()
	if "hitch" in parts: await hitch_part(); return done()
	for r in ["host", "guest", "back"]: if r in parts: await duel_part(r); return done()
	if "site" in parts: await site_part(); return done()
	if "open" in parts: await open_part(); return done()
	if "garden" in parts: await garden_part(); return done()
	if "yardjob" in parts: await yardjob_part(); return done()
	if "yard" in parts: await yard_part(); return done()
	if parts[0] == "fit": await fit_part(); return done()
	if parts[0] == "cool": await cool_part(); return done()
	if parts[0] == "lit": await lit_part(); return done()
	if parts[0] == "big": await big_part(); return done()
	if parts[0] == "feet": await feet_part(); return done()
	if parts[0] == "put": await put_part(); return done()
	if parts[0] == "owner": await owner_part(); return done()
	if "outlook" in parts: await outlook_part(); return done()
	if "places" in parts: await places_part(); return done()
	await press("New"); await rest(1); await pic("new")
	if "house" in parts or "doors" in parts: await press("WholeHouse"); await rest(3)
	if "fronts" in parts: await press("KitchenAndDining"); await rest(3)
	if not await press("Furnished"): return done()
	await rest(3); await pic("loading")
	if not await until(func(): return main.mode == "design", "the room opens", 220): return done()
	say(true, "the room opens"); get_viewport().disable_3d = true; await rest(4); await light(); fast = "doors" in parts or "fronts" in parts; RenderingServer.render_loop_enabled = not fast; if "doors" in parts: main.stage.rig.set_process(false)
	await rest(10); await pic("design"); main.cool._pace(0.0)
	if want("carry"): await carry_part()
	if want("edit"): await edit_part()
	if want("tools"): await tools_part()
	if want("time"): await time_part()
	if "doors" in parts: await doors_part()
	if "fronts" in parts: await fronts_part()
	if want("walk"): await walk_part()
	if want("person"): await person_part()
	if want("pinch"): await pinch_part()
	if want("views"): await views_part()
	if want("shelves"): await shelves_part()
	if want("into"): await into_part()
	if want("colour"): await colour_part()
	if want("save"): await save_part()
	if "house" in parts: await house_part()
	if want("kitchen"): await kitchen_part()
	if want("calm"): await calm_part()
	if want("idle"): await idle_part()
	done()
func done() -> void: print("%d checks, %d failed" % [n, bad]); get_tree().quit(1 if bad else 0)

func press_in(row: String, words: String) -> bool: # a word in one of the rows that slide sideways
	var r := find(row)
	if not r: say(false, "no row called " + row); return false
	for b in r.find_children("*", "Button", true, false):
		if b.text == words:
			var up: Node = b.get_parent()
			while up and up != r.get_parent():
				if up is ScrollContainer: up.ensure_control_visible(b)
				up = up.get_parent()
			await rest(2); await tap(b.get_global_rect().get_center()); return true
	say(false, "nothing called %s in %s" % [words, row]); return false
func runs() -> Array: return main.house.items.filter(func(i): return i.has("units"))
func touching() -> String: # do any two kitchen pieces stand in each other?
	var l: Array = main.stage.pieces.values().filter(func(p): return p.it.has("units"))
	for a in l:
		for b in l:
			if a.it.id >= b.it.id or (a.it.key == "k_wall") != (b.it.key == "k_wall") and "k_tall" not in [a.it.key, b.it.key]: continue
			var q: Array = Geometry2D.intersect_polygons(Planner._foot(a), Planner._foot(b)); var s := 0.0
			for z in q: s += absf(Planner._area(z))
			if s > 0.03: return "%s and %s by %.3f m2" % [a.it.key, b.it.key, s]
	return ""
## The room must not flash pale while things that have no light yet are coming back
func calm_part() -> void:
	main.leave(); await until(func(): return main.mode == "home", "back to the first screen"); await rest(2); await press("New"); await rest(1); await press("KitchenAndDining"); await rest(2); await press("Furnished"); await rest(3); await until(func(): return main.mode == "design", "the kitchen opens", 100); await rest(4); await light()
	var st := main.stage; for i in 240: await rest(1)
	var l0: float = st.lens; await press("Kitchen"); await rest(3)
	for step in ["Plan_one", "Undo", "a wider window"]:
		if step == "a wider window": main.edit(func(): st.house.storeys[0].openings[0].w -= 0.4)
		else: await press(step)
		if step == "Plan_one": await press("LayConfirm")
		await rest(1)
		if step == "Undo": say(st.rig.new_ones.size() < 50, "undo builds only what had changed (%d parts)" % st.rig.new_ones.size())
		var lo := 1e9; var hi := 0.0
		for i in 400:
			if "trace" in parts and i % 6 == 0: print(i, " t", Time.get_ticks_msec(), " lens ", snappedf(st.lens, 0.01), " want ", snappedf(st.lens_want, 0.01), " pass ", st.rig.last_pass, " g", st.rig.g.pass_count(), " new ", st.rig.new_ones.size(), " work ", st.rig.working(), " ask ", snappedf(st.rig.want, 0.01), " warm ", st.rig.warm)
			lo = minf(lo, st.lens); hi = maxf(hi, st.lens); await rest(1)
			if i > 200 and not st.rig.working(): break
		print("      %s: exposure %.3f to %.3f, was %.3f, ends at %.3f" % [step, lo, hi, l0, st.lens]); say(hi < 1.12 * maxf(l0, st.lens) and lo > 0.88 * minf(l0, st.lens), "the picture stays calm after " + step); l0 = st.lens
	main.hud.open_tab(-1); await rest(2); await press("Furniture"); await rest(3); var chip := find("Armchairs"); var row := chip.get_parent()
	while not row is ScrollContainer: row = row.get_parent()
	var c := chip.get_global_rect().get_center(); await drag(c, c - Vector2(120, 0), 10); await rest(4); say(row.scroll_horizontal > 60, "a thumb slides the row of kinds along (%d)" % row.scroll_horizontal); say(main.hud.kind != "armchair", "and that is not taken for a tap")

## Nothing moves, nobody touches: nothing may be drawn. The moment a finger lands or the player walks, everything is.
func idle_part() -> void:
	var v := get_viewport(); main.drop(); await light(); await until(func(): return not main.stage.rig.rest and Cat.left() == 0, "all the light and pictures are in", 90); await rest(150)
	var still := func(what: String, most: int) -> void:
		var a := Engine.get_frames_drawn(); var t := Time.get_ticks_msec(); var k := 0
		while Time.get_ticks_msec() - t < 2500: await rest(1); k += 1
		var d := Engine.get_frames_drawn() - a; say(d <= most, "%s: %d pictures drawn in 2.5 seconds, while the hand was looked at %d times" % [what, d, k])
		if d > most: await blame()
	await still.call("nobody touches it", 2)
	var mir: Array = main.stage.shell.probes; for q in mir: q.blank = 1
	main.stage.shell.fresh_mirrors(); say(mir.all(func(q): return q.at.intensity == 0.0 or not q.at.visible), "a mirror reflects nothing before its picture is finished"); var m0 := Engine.get_frames_drawn()
	await until(func(): return mir.any(func(q): return q.at.visible and q.at.intensity == 1.0), "and then it does, without anybody touching the phone", 60); say(Engine.get_frames_drawn() - m0 >= 14, "after %d pictures" % (Engine.get_frames_drawn() - m0)); await rest(60); await still.call("with the mirrors finished", 2)
	var d0 := Engine.get_frames_drawn(); var c := v.get_visible_rect().size * Vector2(0.5, 0.45); var yaw0: float = main.yaw; finger(c, true); await rest(1); slide(c, c + Vector2(60, 0)); await rest(3)
	say(Engine.get_frames_drawn() - d0 >= 2 and absf(main.yaw - yaw0) > 0.001, "the first move of a finger is drawn at once (%d pictures in 4 looks)" % (Engine.get_frames_drawn() - d0)); finger(c + Vector2(60, 0), false); await rest(150)
	var p: Piece = main.stage.pieces.values()[2]; main.choose(p); await rest(60); await still.call("a piece is chosen", 2); main.drop(); await rest(30)
	d0 = Engine.get_frames_drawn(); var c0 := main.clock; await press("WalkAround"); await rest(90); var a := Engine.get_frames_drawn(); await rest(60); say(Engine.get_frames_drawn() - a > 50 and main.clock > c0, "walking draws every time, and the water moves (%d of 60)" % (Engine.get_frames_drawn() - a))

## Which part of the game keeps the screen busy? Stops them one after another until nothing is drawn.
func blame() -> void:
	var all: Array = [get_tree().root]; var off := []
	for n in all: all.append_array(n.get_children())
	for n: Node in all:
		if n == self or not n.is_processing() and not n.is_processing_internal(): continue
		var i := n.is_processing_internal(); var was := n.is_processing(); n.set_process(false); n.set_process_internal(false); off.append([n, was, i]); await rest(3); var a := Engine.get_frames_drawn(); await rest(12); var d := Engine.get_frames_drawn() - a
		if d <= 2: print("      it is ", n.get_path(), " ", n.get_script().resource_path if n.get_script() else n.get_class()); break
	print("      stopped %d in all" % off.size())
	for q in off: q[0].set_process(q[1]); q[0].set_process_internal(q[2])
func _differs(a: Dictionary, b: Dictionary) -> Array: # what is not the same in two houses. The camera and the hour are written by every autosave, which may come in between
	var ks := a.keys(); ks.append_array(b.keys().filter(func(k): return not a.has(k))); return ks.filter(func(k): return k not in ["camera", "edited"] and JSON.stringify(a.get(k)) != JSON.stringify(b.get(k)))
func kitchen_part() -> void:
	# every ready-made kitchen, in both rooms
	for room in ["living room", "kitchen"]:
		if room == "kitchen": main.leave(); await until(func(): return main.mode == "home", "back to the first screen"); await rest(2); await press("New"); await rest(1); await press("KitchenAndDining"); await rest(2); await pic("new_kitchen"); await press("Furnished"); await rest(3); if not await until(func(): return main.mode == "design", "the kitchen opens", 100): return
		if room == "kitchen": await rest(4); await light(); await rest(8); await pic("kitchen"); say(runs().size() == 5, "the kitchen comes with its five runs"); var l0: Array = Planner.check(main.stage); say(l0.is_empty(), "nothing to complain of in it %s" % [l0.map(func(q): return q.text)]); say(touching() == "", "its runs do not overlap " + touching())
		if room == "living room": main.edit(func(): main.house.items.clear()); await rest(3)
		await press("Kitchen"); await rest(4); var made := 0; if room == "kitchen": await pic("plan")
		for k in Planner.SHAPES:
			var was := JSON.stringify(main.house); await press("Plan_" + k); await rest(4); var ways: int = main.laying.get("opts", []).size()
			if ways and k == "one": main.save_now(); var kept := _differs(JSON.parse_string(JSON.stringify(Store.mend(JSON.parse_string(was)))), JSON.parse_string(JSON.stringify(Store.load_house(main.house.id)))); say(kept.is_empty(), "a kitchen that is only tried is not saved %s" % [kept]); await press("LayCancel"); await rest(3); var odd := _differs(JSON.parse_string(was), JSON.parse_string(JSON.stringify(main.house))); say(odd.is_empty(), "Cancel leaves the old kitchen %s" % [odd]); await press("Plan_" + k); await rest(4); say(find("LayConfirm") != null, "it asks which wall"); await pic("wall_" + room.left(4)); if ways > 1: var w0: String = main.laying.opts[main.laying.i].wall.key; await press("AnotherWall"); await rest(4); say(main.laying.opts[main.laying.i].wall.key != w0, "and shows another one"); await press("AnotherWall") if ways == 2 else null; await rest(3)
			if ways: print("      ", main.hud.which, " ", main.house.items.size(), " past ", main.past.size()); await press("LayConfirm"); await rest(4); print("      ", main.hud.which, " ", main.house.items.size(), " past ", main.past.size()); say(runs().all(func(r): return r.room == main.stage.room.id), "%s stays in its own room, %d walls to choose from" % [k, ways])
			if JSON.stringify(main.house) == was: print("      %s does not fit in the %s" % [k, room]); continue
			made += 1; var bad: Array = Planner.check(main.stage).filter(func(q): return q.bad).map(func(q): return q.text); var all := []; for r in runs(): all.append_array(r.units.map(func(u): return u.k))
			say(bad.is_empty() and touching() == "" and Kitchen.SINKS.any(func(q): return q in all) and Kitchen.HOBS.any(func(q): return q in all) and Kitchen.COLD.any(func(q): return q in all), "%s in the %s: %s %s %s" % [k, room, ", ".join(all), bad, touching()])
		say(made >= 3, "%d of %d layouts fit in the %s" % [made, Planner.SHAPES.size(), room])
	await press("Look_viola"); await rest(4); say(runs().all(func(r): return r.fin.f == "v_walnut"), "a whole look changes every run"); await rest(2)
	# one run, unit by unit
	main.hud.open_tab(-1); await rest(2); var p: Piece
	for q in main.stage.pieces.values(): if q.it.key == "k_base" and (not p or q.it.units.size() > p.it.units.size()): p = q
	main.choose(p); await rest(2); var id: String = p.it.id; var wide := Kitchen.total(p.it.units); await press("Units"); await rest(3); var n0: int = p.it.units.size(); var at := -1
	for i in n0: if p.it.units[i].k in ["drawers", "doors"]: at = i
	await press("Unit_%d" % at); await rest(2); await press_in("Kinds", "Wine fridge"); await rest(4); p = main.stage.pieces[id]; say(p.it.units[at].k == "wine" and absf(Kitchen.total(p.it.units) - wide) < 0.01, "a unit becomes a wine fridge and its neighbours take up the slack (%.2f m, was %.2f)" % [Kitchen.total(p.it.units), wide]); await pic("units")
	var order: Array = p.it.units.map(func(u): return u.k); await press("MoveLeft"); await rest(4); p = main.stage.pieces[id]; say(p.it.units[at - 1].k == "wine" and order[at - 1] == p.it.units[at].k, "it moves one place to the left"); await press("TakeOut"); await rest(4); p = main.stage.pieces[id]; say(p.it.units.size() == n0 - 1, "it can be taken out"); await press("AddUnit"); await rest(4); p = main.stage.pieces[id]; say(p.it.units.size() == n0 and touching() == "", "and another put in " + touching())
	await press("Style"); await rest(2); await press_in("FrontsRow", "Shaker"); await rest(4); say(runs().all(func(r): return r.front == "shaker"), "new fronts for the whole kitchen"); await press_in("HandlesRow", Craft.KNOBS.knob); await rest(3); await pic("kstyle")
	await press("Colour"); await rest(2); await press_in("PartRow", "Worktop"); await rest(2); await press_in("MadeOfRow", Cat.finishes.top_soap.name); await rest(4); say(runs().filter(func(r): return r.has("top")).all(func(r): return r.top.f == "top_soap"), "new stone on every worktop"); await pic("kcolour")
	main.drop(); await rest(2); await press("Kitchen"); await rest(3); await press_in("Drawer", "Units"); await rest(2)
	# drag a new run along the wall until it clicks against another
	var had := runs().size(); await press("Add_k_wall"); await rest(6); say(runs().size() == had + 1 and main.chosen != null, "a new run comes from the catalogue"); say(main.chosen and main.chosen.it.fin.f == runs()[0].fin.f, "it matches the kitchen that is there"); main.undo(); await rest(3); say(touching() == "", "undo leaves a whole kitchen " + touching())
	# things on the worktop go with it
	await press_in("Drawer", "Pots and food"); await rest(2); await press("Add_ck_lemon"); await rest(6); say(main.chosen != null and main.chosen.it.pos[1] > -0.01, "a lemon comes to the kitchen at %.2f m up" % (main.chosen.it.pos[1] if main.chosen else -1.0))

## Out of the catalogue by hand, let go where it should stand
func carry_part() -> void:
	await press("Furniture"); await rest(4); await press("Armchairs"); await rest(3); var b := find("Add_chair_pod"); var had: int = main.house.items.size(); var steps: int = main.past.size(); var a := b.get_global_rect().get_center(); var to := Vector2(520, 470)
	finger(a, true); await rest(1); var p := a
	for i in 10: var q := a.lerp(to, (i + 1.0) / 10); slide(p, q); p = q; await rest(1)
	say(main.carried != null and main.carried.visible, "a picture slid out of the catalogue is a chair in the room"); await pic("carry"); finger(to, false); await rest(5)
	print("  now ", main.house.items.size() - had, " chosen ", main.chosen, " undo ", main.past.size() - steps, " carried ", main.carried, " ", main.hud.carry_id, " ", main.hud.carry_key, " over ", main.hud.page_covers(to)); say(main.house.items.size() == had + 1 and main.chosen != null and main.chosen.it.key == "chair_pod" and main.past.size() == steps + 1, "and stays when let go, as one step of undo"); if main.chosen == null: return
	print("  at ", main.chosen.position, " cam ", main.cam.global_position, " box ", main.chosen.box, " view ", get_viewport().get_visible_rect().size, " put ", main.put(main.chosen, to, {}), " shapes ", main.stage.shell.shape.map(func(q): return [q.id, q.lo, q.hi]), " s ", main.chosen.it.get("s")); var feet := main.cam.unproject_position(main.chosen.position); say(feet.distance_to(to) < 40, "where the finger was (%d away)" % feet.distance_to(to)); await press("Undo"); say(main.house.items.size() == had, "undo takes it out")
	print("  drawer open ", main.hud.tab, " ", find("Add_chair_pod") != null); await drag(a, a + Vector2(-160, 10), 6); await rest(2); say(main.house.items.size() in [had, had + 1], "a short slide does no harm"); if main.house.items.size() > had: await press("Undo")
	print("  ", main.house.items.size() - had, " more, ", find("Add_chair_pod").get_global_rect(), " ", a)
	finger(a, true); await rest(1); slide(a, a + Vector2(-60, 0)); await rest(1); slide(a + Vector2(-60, 0), a + Vector2(-300, 0)); await rest(1); slide(a + Vector2(-300, 0), a); await rest(1); finger(a, false); await rest(3); print("  ", main.house.items.size() - had, " ", main.stage.pieces.size() - had); say(main.house.items.size() == had and main.stage.pieces.size() == had, "back on the catalogue it is put away again")
	var s := main.hud.body.find_children("*", "ScrollContainer", true, false)[-1] as ScrollContainer; var y0 := s.scroll_vertical; await drag(a, a + Vector2(6, -90), 6); await rest(3); say(s.scroll_vertical > y0 and main.house.items.size() == had, "up and down still scrolls the list"); s.scroll_vertical = 0; await rest(3)
	await press("Add_chair_pod"); await rest(5); say(main.house.items.size() == had + 1, "and a tap still adds"); await press("Undo"); main.hud.open_tab(-1)
func edit_part() -> void:
	var y: float = main.want[1]; await drag(Vector2(500, 330), Vector2(620, 330)); say(absf(main.want[1] - y) > 0.3, "one finger turns the view"); await drag(Vector2(620, 330), Vector2(500, 330)); await rest(20); say(main.chosen == null, "turning the view chooses nothing")
	await press("Furniture"); await rest(4); await pic("drawer"); say(find("Drawer") != null, "the catalogue opens"); var had: int = main.house.items.size(); await press("Armchairs"); await rest(3); await press("Add_chair_pod"); await rest(6); say(main.house.items.size() == had + 1 and main.chosen != null, "a tap in the catalogue brings a chair"); var id: String = main.chosen.it.id if main.chosen else ""; await rest(10); await pic("added")
	if id:
		main.hud.open_tab(-1); await rest(3); var p: Piece = main.stage.pieces[id]; var was := p.position; var at := where(p); await drag(at, at + Vector2(-150, 40), 10); p = main.stage.pieces[id]; say(p.position.distance_to(was) > 0.3, "a finger drags it: %.2f m" % p.position.distance_to(was)); var now := p.position
		var r: float = p.it.rot; await press("TurnLeft"); say(absf(p.it.rot - r) > 0.2, "it turns"); await press("Colour"); await rest(2); await pic("colour"); main.hud.close_pop(); await press("Copy"); say(main.house.items.size() == had + 2, "copy makes another"); await press("Remove"); say(main.house.items.size() == had + 1, "remove takes it away"); await press("Undo"); say(main.house.items.size() == had + 2, "undo brings it back"); await press("Redo"); say(main.house.items.size() == had + 1, "redo takes it away again"); for i in 3: await press("Undo")
		await press("Undo"); p = main.stage.pieces.get(id); say(p != null and p.position.distance_to(was) < 0.01, "undo puts the chair back where it was: " + str(p.position.distance_to(was) if p else -1)); await press("Undo"); say(main.house.items.size() == had, "and then takes it out")
	await press("WallsFloorAndCeiling"); await rest(5); await pic("walls"); var room: Dictionary = main.house.storeys[0].rooms[0]
	await press("Wallpaper"); await rest(3); if await press("Finish_grasscloth"): await rest(4); room = main.house.storeys[0].rooms[0]; say(room.finish.walls.all.f == "grasscloth", "a tap papers all the walls")
	await press("Floor"); await rest(3); if await press("Finish_oakpale"): await rest(4); room = main.house.storeys[0].rooms[0]; say(room.finish.floor.f == "oakpale", "and lays a new floor"); await pic("finished")
	main.hud.open_tab(-1); await press("Undo"); await press("Undo"); room = main.house.storeys[0].rooms[0]; say(room.finish.walls.all.f != "grasscloth" and room.finish.floor.f != "oakpale", "undo takes both back")
	var stood := inside(); say(stood == "", "nothing stands through a wall" + stood)
## Walls, windows, doors, cabinets and lights: every tool, with a finger, and undo at the end
func look(yaw_deg: float) -> void: main.want = [Vector3(0, 1.3, 0), deg_to_rad(yaw_deg), -0.05, 2.6]; main.target = main.want[0]; main.yaw = main.want[1]; main.pitch = -0.05; main.dist = 2.6; await rest(3)
func fin() -> Dictionary: return main.house.storeys[0].rooms[0].finish.walls.all
func hole(id: String) -> Dictionary: var f := House.opening(main.house, id); return f[1] if f else {}
func tools_part() -> void:
	main.drop(); main.hud.open_tab(-1); await rest(2); var began := JSON.stringify(main.house); await press("WallsFloorAndCeiling"); await rest(3); await press("TwoFinishes"); await rest(4); say(fin().has("low"), "a wall takes two finishes"); say(main.stage.shell.walls.values().any(func(w): return w.key + ":low" in main.stage.shell.walls), "the lower part is there"); await press("Batten" if find("Batten") else "BoardAndBatten"); await rest(4); say(fin().get("low", {}).get("m", "") == "batten", "board and batten below"); await press("Above"); await rest(3); await press("Wallpaper"); await rest(3); await press("Finish_p_botanic"); await rest(4); say(fin().f == "p_botanic" and fin().has("low"), "wallpaper above, the panelling stays"); await press("Way_26352e"); await rest(3); say(fin().get("c") == "#26352e", "in other colours"); await press("ClassicRail"); await rest(3); say(fin().get("rail") == "classic", "with a rail"); await light(); await rest(8); await pic("papered"); await press("OneFinish"); await rest(3); say(not fin().has("low"), "and back to one finish"); main.hud.open_tab(-1); await rest(2)
	for p in main.stage.pieces.values(): if p.it.key != "sofa_curve": main.house.items.erase(p.it)
	main.stage.sync(main.house); await look(0); var o := "w1"; var w: Dictionary = main.stage.shell.walls["wall:living:front"]; var r: Rect2 = w.holes[0].rect; await tap(main.cam.unproject_position(w.a + w.u * (r.get_center().x + 0.9) + Vector3.UP * 1.7)); await rest(3); say(main.opening == o, "a tap chooses the window: " + main.opening); await pic("window"); await press("Size"); await rest(3); await pic("window_size"); main.hud._reopen({"w": 3.0}, true); await rest(3); say(absf(hole(o).w - 3.0) < 0.01 and hole(o).bars == 2, "it becomes 3 metres wide with two leaves"); main.hud.close_pop()
	await press("Swap"); await rest(4); await pic("windows"); await press("Window_steel"); await rest(4); say(hole(o).type == "steel" and hole(o).gx > 3, "a steel grid in its place"); main.hud.open_tab(-1); await rest(2); await look(0); w = main.stage.shell.walls["wall:living:front"]; r = w.holes[0].rect; var a := main.cam.unproject_position(w.a + w.u * (r.get_center().x + 0.6) + Vector3.UP * 1.7); var was: float = hole(o).at; await drag(a, a + Vector2(-90, 0), 8); await rest(3); say(absf(hole(o).at - was) > 0.15, "a finger moves it along the wall: %.2f m" % absf(hole(o).at - was)); say(not main.stage.shell.walls["wall:living:front"].holes[0].rect.position.x < 0.05, "and it stays inside the wall"); await light(); await rest(6); await pic("window_moved"); main.drop()
	await look(180); await press("WindowsAndDoors"); await rest(4); var had: int = main.house.storeys[0].openings.size(); await press("Window_sash"); await rest(4); say(main.house.storeys[0].openings.size() == had + 1 and main.opening != "", "a new window goes in"); var id := main.opening; main.choose_opening("d1"); main.hud._fill(); await rest(2); await press("Door_barn"); await rest(4); say(hole("d1").model == "barn", "the door becomes a barn door"); main.choose_opening(id); await rest(3); await press("Remove"); await rest(3); say(main.house.storeys[0].openings.size() == had, "and the window comes out again"); main.hud.open_tab(-1); await rest(2)
	await press("Furniture"); await press("FittedCabinets"); await rest(3); await pic("cabinets"); had = main.house.items.size(); await press("Add_bookcase"); await rest(5); say(main.house.items.size() == had + 1 and main.chosen and main.chosen.it.key == "bookcase", "a bookcase stands against the wall"); await press("Style"); await rest(3); await press("Grooved"); await rest(4); say(main.chosen and main.chosen.it.front == "groove", "with grooved doors"); await pic("cabinet_style"); await press("Colour"); await rest(3); await press("Walnut"); await rest(4); say(main.chosen and main.chosen.it.fin.f == "v_walnut", "in walnut"); main.hud._size(main.chosen.it.id, {"w": 3.4}); await rest(4); var p := main.chosen; var out := ""
	if p: for q in 8: var c := p.transform * p.box.get_endpoint(q); if absf(c.x) > 3.62 or absf(c.z) > 2.92: out = str(c)
	say(out == "", "wider, and still inside the room" + out); await light(); await rest(6); await pic("cabinet"); main.drop(); main.hud.open_tab(-1)
	await press("Lighting"); await press("CeilingAndWallLights"); await rest(3); await pic("lights"); await press("Add_pend_opal"); await rest(4); say(main.chosen and main.chosen.it.key == "pend_opal", "a light hangs from the ceiling"); var pos: Array = main.chosen.it.pos if main.chosen else []; await press("Swap"); await rest(3); await press("Add_track"); await rest(4); say(main.chosen and main.chosen.it.key == "track" and absf(main.chosen.it.pos[2] - pos[2]) < 0.2, "and is swapped for another where it hangs"); main.drop(); main.hud.open_tab(-1)
	main.save_now(); say(str(JSON.parse_string(JSON.stringify(main.house))) == str(JSON.parse_string(JSON.stringify(Store.load_house(main.house.id)))), "all of it is saved"); for i in 60: if main.past.size(): main.undo()
	await rest(4); var now: Dictionary = JSON.parse_string(JSON.stringify(main.house)); var then: Dictionary = JSON.parse_string(began); say(str(now.storeys) == str(then.storeys), "undo takes everything back")
func inside() -> String:
	var o := ""
	for p in main.stage.pieces.values():
		if main.hand.place_of(p) != "floor": continue
		for s in main.stage.shell.shape: for e in s.edges:
			var u: Vector2 = (e.b - e.a).normalized(); var m := Vector2(-u.y, u.x); var d: float = (Vector2(p.position.x, p.position.z) - e.a).dot(m) - Hand.half(p.box, p.rotation.y, m)
			if d < -0.02: o += " %s %.2f" % [p.it.key, d]
	return o
func time_part() -> void:
	for t in ["evening", "night"]:
		var t0 := Time.get_ticks_msec(); await press(t.capitalize()); await until(func(): return main.stage.pending == "" and main.stage.world.tod == t, "it becomes " + t); print("       changed after %.1f s" % ((Time.get_ticks_msec() - t0) / 1000.0)); await light(); await rest(12); await pic(t)
	await until(func(): return main.air.now.crickets > 0.1 and main.air.now.birds < 0.001 and main.air.loops.crickets.playing and not main.air.loops.birds.playing, "at night the birds are quiet and the crickets sing"); var soft: float = main.air.now.water; Store.prefs.sound = false; await until(func(): return main.air.loops.values().all(func(p): return not p.playing), "sound off is silent"); Store.prefs.sound = true; await until(func(): return main.air.now.water > soft * 0.9, "and on again"); say(true, "sounds follow the hour, and can be turned off")
## The person: seen from behind, walking, sitting, in the glass; never seen in first person
func person_part() -> void:
	Store.prefs["third"] = false; Store.prefs["who"] = "ella"; await press("WalkAround"); await until(func(): return main.me and main.me.visible, "the person arrives", 20); var me: Person = main.me
	say(me.body.layers == Person.HIDDEN and not me.shade.visible, "through your own eyes only the mirrors show you"); await press("SeeYourself"); await rest(20); say(main.third and me.body.layers == 1 and me.body.visible, "See yourself shows the person")
	var p := me.position; var gap := main.cam.position.distance_to(p + Vector3.UP * 1.4); say(gap > 0.5 and gap < 3.2, "the camera is behind them (%.2f m)" % gap); await pic("person_stand"); var legs := me.turn.duplicate(); main.head = Vector2(0.4, -0.1)
	var v := get_viewport().get_visible_rect().size; var a := Vector2(v.x * 0.2, v.y * 0.6); finger(a, true); await rest(1); slide(a, a + Vector2(60, -60)); await rest(30); await pic("person_walk"); var moved := me.position.distance_to(p); var to := Vector2(main.body.velocity.x, main.body.velocity.z)
	say(moved > 0.15, "they walk: %.2f m" % moved); say(me.go > 0.8 and me.turn != legs, "and their legs move"); say(to.length() < 0.2 or absf(angle_difference(me.rotation.y, atan2(to.x, to.y))) < 0.6, "they face the way they go"); finger(a + Vector2(60, -60), false); await rest(30); say(me.go < 0.1, "they stand still again (%.2f)" % me.go)
	var foot: Array = me._where(me.sk.get_bone_pose_position(0))[1]; var low := minf(foot[me.bone.LeftToeBase].y, foot[me.bone.RightToeBase].y); say(absf(low - me.at[me.bone.LeftToeBase].y) < 0.03, "their feet are on the floor (%.3f)" % (low - me.at[me.bone.LeftToeBase].y))
	for k in ["sofa", "dining", "armchair"]:
		var l := main.stage.pieces.values().filter(func(q): return q.info.get("kind", "") == k and main.can_sit(q)); if l.is_empty(): continue
		main.sit(l[0]); await rest(50); say(me.sat > 0.95 and me.seat_y > 0.3 and me.seat_y < 0.7, "sits on the %s, %.2f m high" % [k, me.seat_y]); foot = me._where(me.sk.get_bone_pose_position(0))[1]; say(absf(foot[me.bone.LeftFoot].y - me.at[me.bone.LeftFoot].y) < 0.06, "with their feet on the floor (%.3f)" % (foot[me.bone.LeftFoot].y - me.at[me.bone.LeftFoot].y)); main.head = Vector2(l[0].rotation.y + 0.7, -0.15); await rest(20); await pic("person_" + k); main.back(); await rest(6)
	var ds: Array = main.stage.shell.doors.values()
	if ds: # stand two steps from a door and tap it
		var d: Dictionary = ds[-1]; var side: float = signf((main.body.position - d.at).dot(d.n)); var at: Vector3 = d.at + d.n * side * 2.1; main.body.position = Vector3(at.x, 0.02, at.z); await press("ThroughYourEyes"); main.head = Vector2(atan2(d.n.x * side, d.n.z * side), 0.0); await rest(40); var was_k: float = d.want
		main._tap_walk(main.cam.unproject_position(d.at + Vector3.UP * 1.2)); say(d.want != was_k and d.has("held"), "a tap opens a door"); await rest(45); say(d.k > 0.9, "and it stays open (%.2f)" % d.k); main._tap_walk(main.cam.unproject_position(d.at + Vector3.UP * 1.2)); await rest(45); say(d.k < 0.1, "another tap shuts it (%.2f)" % d.k); await press("SeeYourself"); await rest(10)
	for w in 3: var was := me.who; await press("ChangePerson"); await until(func(): return Cat.left() == 0, "the next person is ready", 20); await rest(6); say(me.who != was and me.visible, me.who + " takes over"); await pic("person_" + me.who)
	await press("ThroughYourEyes"); say(not main.third and me.body.layers == Person.HIDDEN, "back to your own eyes"); main.back(); await rest(4); say(main.mode == "design" and not me.visible, "nobody stands about while you decorate")
func walk_part() -> void:
	await press("WalkAround"); say(main.mode == "walk", "walking starts"); await rest(20); var p := main.body.position; await pic("walk"); finger(Vector2(200, 450), true); await rest(1); slide(Vector2(200, 450), Vector2(200, 380)); await rest(25); await pic("walk2"); finger(Vector2(200, 380), false); await rest(3); say(main.body.position.distance_to(p) > 0.1, "the left thumb walks: %.2f m" % main.body.position.distance_to(p)); say(main.stick < 0 and main.stick_v == Vector2.ZERO, "lifting the thumb stops"); say(main.air.steps >= 1, "footsteps are heard: %d" % main.air.steps)
	for q in main.stage.pieces.values(): if main.can_sit(q): main.sit(q); break
	await rest(20); say(main.seat != null, "sits down"); await pic("sit"); main.back(); say(main.seat == null and main.mode == "walk", "Back stands up"); main.back(); say(main.mode == "design", "Back again returns to decorating"); await rest(3)
	await press("Photo"); await rest(3); await pic("photo"); await press("TakeThePhoto"); await rest(12); say(find("Toast") != null, "a photo is taken"); main.back(); await rest(2)
## Every door of the house is walked up to, opened, shut with a tap on the open door where it hangs, opened again and left behind
func leaf_at(d: Dictionary, i := 0) -> Vector3: var l: Dictionary = d.leaves[i]; return d.fr * Joinery.moved(d.o, d.leaves.size(), i, l.x0, l.x1, l.z, smoothstep(0.0, 1.0, d.k), d.R) * Vector3(lerpf(l.x0, l.x1, 0.6), 1.2, l.z)
func gaze(from: Vector3, at: Vector3) -> void: # stands there and looks at it
	main.body.position = Vector3(from.x, from.y + 0.02, from.z); main.body.velocity = Vector3.ZERO; await rest(1); var v := at - (main.body.position + Vector3.UP * 1.62); main.head = Vector2(atan2(-v.x, -v.z), atan2(v.y, Vector2(v.x, v.z).length())); main.cam.position = main.body.position + Vector3.UP * 1.62; await rest(3)
func frames(f: Callable, most: int) -> void: # by pictures as well as by the clock: they come slowly here
	var t := Time.get_ticks_msec(); var n := 0; while not f.call() and (n < most or Time.get_ticks_msec() - t < 4000): n += 1; await rest(1) # a picture that shows a room for the first time can take seconds
## Walls out, dividers in, sloping ceilings, skylights and everything that hangs in a window
## The garden: everything from the catalogue, moved with a finger, walked on, swum in and sat on
func aim(eye: Vector3, at: Vector3) -> void: main.glide = 0.0; main.target = at; main.want = [at, atan2(-(at - eye).x, -(at - eye).z), atan2((at - eye).y, Vector2((at - eye).x, (at - eye).z).length()), at.distance_to(eye)]; main.yaw = main.want[1]; main.pitch = main.want[2]; main.dist = main.want[3]; await rest(4)
func garden_part() -> void:
	var home := Homes.make("bach"); home.id = "gardentest"; home.name = "Garden"; main.enter(home); if not await until(func(): return main.mode == "design", "the house opens", 100): return
	get_viewport().disable_3d = true; await rest(4); fast = true; RenderingServer.render_loop_enabled = false; var st: Stage = main.stage; st.rig.quality = 0
	await rest(6); say(find("Garden") != null and find("Garden").is_visible_in_tree(), "there is a page for the garden"); var had: int = main.house.items.size(); var steps: int = main.past.size()
	await press("Garden"); await rest(8); say(main.view == "out", "which takes you outside"); await pic("menu"); var box := main.bounds(); var c := box.get_center()
	await press("Add_y_deck"); await rest(6); say(main.house.items.size() == had + 1 and main.chosen != null and main.chosen.it.key == "y_deck", "a tap on a deck puts one in the garden"); if not main.chosen: return
	var deck: String = main.chosen.it.id; var clear := func(p: Piece) -> bool: var b := Rect2(p.position.x - p.box.size.x * 0.5, p.position.z - p.box.size.z * 0.5, p.box.size.x, p.box.size.z).grow(-0.05); return not st.shell.shape.any(func(s): return Rect2(s.lo, s.hi - s.lo).intersects(b))
	say(clear.call(main.chosen), "beside the house, not in it"); say(st.shell.level.size.x > box.size.x + 18.0, "and the level part of the garden is larger now")
	main.hud.open_tab(-1); await rest(4); await light(); await pic("deck")
	var put := func(key: String, at: Vector3, rot: float, more := {}) -> Piece: main.drop(); main.add(key); var p: Piece = main.chosen; var id: String = p.it.id; main.edit(func(): p.it.merge(more, true); p.it.pos = [at.x, at.y, at.z]; p.it.rot = rot); return main.stage.pieces[id]
	var z0: float = box.position.y; var x0: float = box.position.x # the front of the house looks to -z
	var pool: Piece = put.call("y_pool", Vector3(c.x - 1.0, -0.3, z0 - 7.6), PI); await rest(4); say(st.shell.pits.size() == 1, "a pool makes a hole in the lawn"); say(st.outside(Vector2(c.x - 1.0, z0 - 7.6)) < -1.0, "and it is deep: %.2f" % st.outside(Vector2(c.x - 1.0, z0 - 7.6)))
	var hit := st.rig.g.ray(Vector3(c.x - 1.0, 3, z0 - 7.6), Vector3.DOWN, 9.0, -1); say(not hit.is_empty() and float(hit.t) > 3.8, "light falls to its floor: %.2f" % hit.get("t", 0.0))
	var spa: Piece = put.call("y_spa", Vector3(c.x + 5.4, -0.3, z0 - 6.6), PI); put.call("y_lounger", Vector3(c.x - 4.2, -0.3, z0 - 5.0), PI * 0.9); put.call("y_lounger", Vector3(c.x - 5.4, -0.3, z0 - 5.0), PI * 0.9); put.call("y_brolly", Vector3(c.x - 6.4, -0.3, z0 - 5.4), 0.0)
	put.call("y_hedge", Vector3(c.x - 1.0, -0.3, z0 - 12.4), 0.0, {"w": 6.0}); put.call("y_tree", Vector3(c.x + 7.6, -0.3, z0 - 10.4), 0.0, {"model": "kowhai"}); put.call("y_bed", Vector3(c.x + 4.5, -0.3, z0 - 11.6), PI); put.call("y_fire", Vector3(c.x - 8.0, -0.3, z0 - 9.4), 0.0); put.call("y_bollard", Vector3(c.x + 3.6, -0.3, z0 - 9.8), 0.0); put.call("y_pergola", Vector3(c.x + 5.4, -0.3, z0 - 6.6), PI)
	main.drop(); await rest(4); await light(); await aim(Vector3(c.x - 9.5, 4.6, z0 - 17.0), Vector3(c.x + 0.6, -0.2, z0 - 5.6)); await pic("day"); await aim(Vector3(c.x - 7.0, 1.6, z0 - 9.4), Vector3(c.x - 4.6, 0.1, z0 - 5.0)); await pic("chairs"); await aim(Vector3(c.x - 9.5, 4.6, z0 - 17.0), Vector3(c.x + 0.6, -0.2, z0 - 5.6)); await pic("day2"); print("  wild ", main.stage.world.garden.cut.size(), " kinds ", main.stage.world.garden.grown.map(func(g): return [g[1].size(), g[1].filter(func(q): return main.stage.world.garden.cut.any(func(k): return Geometry2D.is_point_in_polygon(Vector2(q[0], q[1]), k))).size(), g[0].instance_count])); if "looks" in parts: return
	# moved with a finger
	var p: Piece = pool; p = st.pieces[pool.it.id]; main.choose(p); await rest(3); var was := p.position; var a := where(p); await drag(a, a + Vector2(-60, 10), 8); p = st.pieces[p.it.id]; say(p.position.distance_to(was) > 0.2 and st.shell.pits.size() == 1 and absf(float(st.shell.pits[0][0]) - p.position.x) < 0.01, "a finger drags the pool, and its hole comes along: %.2f m" % p.position.distance_to(was)); await press("Undo"); await rest(3); p = st.pieces[pool.it.id]; say(p.position.distance_to(was) < 0.01, "undo puts it back")
	main.drop(); p = put.call("y_low", Vector3(0, 0, 0), 0.0); p = st.pieces[p.it.id]; var dk: Piece = st.pieces[deck]; var g := main.hand.stand(p, Vector2(dk.position.x, dk.position.z), 0.0, false); say(absf(g.pos.y - dk.position.y - float(dk.it.h)) < 0.01 and g.on == deck, "a table stands on the deck, not in it"); g = main.hand.stand(p, Vector2(c.x, c.y), 0.0, false); p.it.pos = [g.pos.x, g.pos.y, g.pos.z]; p.place(); say(clear.call(p), "and not in the house"); main.remove(false)
	for k in ["Colour", "Style", "SizeAndAngle"]: main.choose(st.pieces[pool.it.id]); await rest(3); await press(k); await rest(3); say(main.hud.pop != null, k + " opens for a pool"); await pic("pop_" + k); main.hud.close_pop()
	main.drop(); main.time("night"); await rest(4); await light(); await aim(Vector3(c.x - 9.5, 4.6, z0 - 17.0), Vector3(c.x + 0.6, -0.2, z0 - 5.6)); await pic("night"); await aim(Vector3(c.x + 1.8, 1.5, z0 - 11.0), Vector3(c.x + 5.0, 0.2, z0 - 6.6)); await pic("spa")
	# on foot
	await press("WalkAround"); await rest(10); say(main.mode == "walk" and not st.shell.shape.any(func(s): return Rect2(s.lo, s.hi - s.lo).has_point(Vector2(main.body.position.x, main.body.position.z))), "walking begins in the garden")
	dk = st.pieces[deck]; main.body.position = Vector3(dk.position.x, dk.position.y + float(dk.it.h) + 0.05, dk.position.z); await rest(20); say(absf(main.body.position.y - dk.position.y - float(dk.it.h)) < 0.08, "you stand on the deck: %.2f" % main.body.position.y)
	p = st.pieces[pool.it.id]; main.body.position = Vector3(p.position.x, -0.2, p.position.z); await rest(40); say(main.body.position.y < -1.0, "you go into the pool: %.2f" % main.body.position.y); await pic("pool")
	spa = st.pieces[spa.it.id]; main.sit(spa); await rest(30); say(main.cam.position.y > 0.0 and main.cam.position.distance_to(spa.position) < 2.0, "sitting in the hot tub, eyes at %.2f" % main.cam.position.y); await pic("tub"); main.stand_up(); await rest(5)
	print("  steps ", main.past.size() - steps, "  items ", main.house.items.size())
## More of the garden: a tile slid out of the catalogue, a garden laid out by itself, dug from the section plan, saved, walked into and sat in
func yard_part() -> void:
	var home := Homes.make("bach"); home.id = "yardtest"; home.name = "Yard"; main.enter(home); if not await until(func(): return main.mode == "design", "the house opens", 100): return
	get_viewport().disable_3d = true; await rest(4); fast = true; RenderingServer.render_loop_enabled = false; var st: Stage = main.stage; st.rig.quality = 0; await rest(6); var had: int = main.house.items.size(); await press("Garden"); await rest(8)
	main.hud.kind = "rest"; main.hud._fill(); await rest(4); var b := find("Add_y_lounger"); say(b != null, "loungers are on the page"); if not b: return
	var a := b.get_global_rect().get_center(); var to := Vector2(330, 470); finger(a, true); await rest(1); var p := a
	for i in 10: var q := a.lerp(to, (i + 1.0) / 10); slide(p, q); p = q; await rest(1)
	finger(to, false); await rest(5); say(main.house.items.size() == had + 1 and main.house.items[-1].key == "y_lounger" and main.house.items[-1].pos[1] < 0.2, "a lounger slid out of the catalogue stands in the garden"); await press("Undo"); await rest(3); say(main.house.items.size() == had, "undo takes it away")
	main.hud.open_tab(-1); await rest(2); await press("Garden"); await rest(4); print("  tab ", main.hud.tab, " ", main.house.get("job"), main.house.items.map(func(i): return i.key)); await press("LayOut"); await rest(8); var n: int = main.house.items.size(); var P := Plot.new(main.house); say(n > had + 8 and Score.finished(main.house, "garden").part == 1.0, "a garden laid out by itself: %d things" % (n - had)); say(Plot.blocked(main.house).is_empty(), "with no door blocked")
	var inside: Array = main.house.items.filter(func(i): return i.key.begins_with("y_") and st.shell.shape.any(func(s): return Geometry2D.is_point_in_polygon(Vector2(i.pos[0], i.pos[2]), s.poly))); say(inside.is_empty(), "and nothing in the house"); await light(); var box := main.bounds(); var c := box.get_center(); await aim(Vector3(c.x - 8.0, 5.0, box.position.y - 16.0), Vector3(c.x, -0.2, box.position.y - 5.0)); await rest(60); print("  lens ", st.lens, " ", st.bal, " sky ", 0.25 / World.TOD.day.sky); await pic("laid")
	P = Plot.new(main.house); var spot := Section.on(main.house.site, P.near(Vector2(5.2, 4.2), Vector2(c.x, box.position.y - 9.0), false)); main.edit(func(): main.house.site.merge({"pool": "plunge", "px": spot.x, "pz": spot.y}, true)); main.hud.section.dig(); await rest(5); var dug: Array = main.house.items.filter(func(i): return i.key == "y_pool"); say(dug.size() == 1 and st.shell.pits.size() == 1, "a pool is dug from the plan of the section: %d" % dug.size())
	var before: String = House.words(main.house.items); var id: String = main.house.id; main.save_now(); await rest(3); say(House.words(Store.load_house(id).items) == before, "a garden is saved whole"); for w in [0.0, 6.0]: main.outer({"deckw": w}); await rest(6); say(st.pieces.size() == main.house.items.size(), "the deck round the house at %.0f m" % w)
	var ex: float = box.end.x; var deck: Dictionary = Yard.fresh("y_deck"); deck.merge({"id": "dk", "room": "", "on": "", "rot": 0.0, "pos": [ex + 5.0, -0.3, c.y]}, true); var low: Dictionary = Yard.fresh("y_low"); low.merge({"id": "lw", "room": "", "on": "dk", "rot": 0.0, "pos": [ex + 5.0, -0.3 + deck.h, c.y]}, true); var hedge: Dictionary = Yard.fresh("y_hedge"); hedge.merge({"id": "hd", "room": "", "on": "", "rot": 0.0, "pos": [ex + 10.0, -0.3, c.y]}, true)
	main.edit(func(): main.house.items.append_array([deck, low, hedge])); await rest(4); main.choose(st.pieces["dk"]); await rest(2); var x0: float = st.pieces["lw"].position.x - st.pieces["dk"].position.x; await aim(Vector3(ex + 5.0, 6.0, c.y - 9.0), Vector3(ex + 5.0, 0.0, c.y)); var s0 := where(st.pieces["dk"]); var was: Vector3 = st.pieces["dk"].position; await drag(s0, s0 + Vector2(-90, 0), 8); await rest(3)
	var dx: float = st.pieces["dk"].position.distance_to(was); say(dx > 0.3 and absf(st.pieces["lw"].position.x - st.pieces["dk"].position.x - x0) < 0.02, "a table goes with its deck: %.2f m" % dx); main.drop()
	await press("WalkAround"); await rest(10); var h: Piece = st.pieces["hd"]; main.body.position = Vector3(h.position.x, -0.28, h.position.z - 1.5); main.body.velocity = Vector3.ZERO; await rest(3); main.head = Vector2(PI, 0.0); finger(Vector2(200, 450), true); await rest(1); slide(Vector2(200, 450), Vector2(200, 360)); await rest(90); finger(Vector2(200, 360), false); say(main.body.position.z > h.position.z - 1.4 and main.body.position.z < h.position.z - 0.2, "a hedge stops you: %.2f" % (main.body.position.z - h.position.z))
	for key in ["y_lounger", "y_sofa", "y_bench", "y_egg", "y_hammock", "y_table"]:
		var it: Dictionary = Yard.fresh(key); it.merge({"id": "t" + key, "room": "", "on": "", "rot": PI, "pos": [ex + 10.0, -0.3, c.y - 6.0]}, true); main.edit(func(): main.house.items.append(it)); await rest(3); var q: Piece = st.pieces["t" + key]; var can: bool = main.can_sit(q)
		if can: main.sit(q); await rest(25)
		var e: Vector3 = main.cam.position - q.position; say(can and main.seat != null and e.y > 0.45 and e.y < 1.5 and Vector2(e.x, e.z).length() < 1.6, "you can sit: %s, eyes at %.2f" % [Craft.INFO[key].name, e.y]); if key in ["y_lounger", "y_hammock"]: await pic("sit_" + key)
		if main.seat: main.stand_up(); await rest(4)
		main.edit(func(): main.house.items.erase(it)); await rest(2)
## A house somewhere else, in other weather, and moved to a third place
func places_part() -> void:
	var gone := []
	for k in Places.ALL:
		for f in ["land/%s.json" % k, "ui/place_%s.jpg" % k, "land/%s_env_day.hdr" % k, "land/%s_env_night.hdr" % k, "land/%s_huts.bin" % k]: if not (ResourceLoader.exists("res://assets/" + f) or FileAccess.file_exists("res://assets/" + f)): gone.append(f)
	say(gone.is_empty(), "everything for the %d places is there %s" % [Places.ALL.size(), gone])
	await press("New"); await press("Where"); await rest(4); await pic("chooser"); await press("Place_takapuna"); await rest(2); say(main.hud.where == "takapuna", "a tap chooses Takapuna"); await press("Furnished"); if not await until(func(): return main.mode == "design", "the house opens at the beach", 200): return
	say(main.house.location == "takapuna" and main.stage.world.place == "takapuna", "and that is where it stands"); await light(); await rest(20); await pic("beach"); var clear: float = main.stage.world.sun.light_energy / main.stage.lens
	await press("Weather"); await rest(2); await pic("weather"); say(main.hud.page.find_child("Sky_snow", true, false) == null, "no snow at the beach"); await press("Sky_rain"); await until(func(): return main.stage.world.sky == "rain", "it rains", 60); await light(); await rest(30); await pic("rain")
	say(main.stage.world.drops != null and main.stage.world.sun.light_energy / main.stage.lens < clear * 0.2, "the sun has gone in"); say(main.stage.lens < 60.0 and main.stage.seen(main.stage.eye_for(), 2.0) > 0.0, "and the room still has light")
	await press("Undo"); await until(func(): return main.stage.world.sky == "", "undo brings the sun back", 60); say(main.stage.world.drops == null, "and the rain is gone"); await light(); await press("Weather"); await press("Sky_mist"); await until(func(): return main.stage.world.sky == "mist", "mist comes in", 60)
	await press("Weather"); await press("MoveHouse"); await rest(4); await press("Place_aoraki"); await until(func(): return main.mode == "loading", "the house is on its way", 20); if not await until(func(): return main.mode == "design" and not main.busy, "and arrives in the mountains", 240): return
	say(not Cat._pics.keys().any(func(k): return "land/takapuna" in k), "the beach is let go"); say(main.stage.world.place == "aoraki" and main.house.sky == "mist" and main.house.items.size() > 20, "with everything in it"); await press("Weather"); await press("Sky_snow"); await until(func(): return main.stage.world.sky == "snow", "it snows", 60); await light(); await rest(30); await pic("snow"); main.look_from("out"); await rest(8); await light(); await rest(30); await pic("snowout")
	main.walk(); await rest(4); var c: float = main.clock; await rest(10); say(main.clock > c, "the snow falls while you walk"); main.back(); await rest(4); main.save_now(); var h: Dictionary = Store.load_house(main.house.id); say(h.location == "aoraki" and h.sky == "snow", "place and weather are kept")
	h.sky = "snow"; h.location = "piha"; say(Store.mend(h.duplicate(true)).sky == "", "snow does not follow to Piha"); h.location = "atlantis"; say(Store.mend(h).location == "queenstown", "a place that is not there becomes Queenstown")
## A house out of a backup file (OWNER=<file>), heavily changed by its owner: the map button is pressed in every room
func room_used(w: String) -> void: # how much memory the graphics and the game hold, in MB
	var m := func(k: int) -> int: return roundi(Performance.get_monitor(k) / 1e6)
	print("MEM %s: pictures %d, shapes %d, game %d, drawn %d, pieces %d" % [w, m.call(Performance.RENDER_TEXTURE_MEM_USED), m.call(Performance.RENDER_BUFFER_MEM_USED), m.call(Performance.MEMORY_STATIC), Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME), Performance.get_monitor(Performance.OBJECT_NODE_COUNT)])
func owner_part() -> void:
	var b: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("OWNER"))); var h: Dictionary = Store.mend(b.houses[0]); await main.enter(h)
	if not await until(func(): return main.mode == "design", "the house opens", 300): return
	await rest(5); say(true, "%d rooms" % main.stage.shell.shape.size()); await rest(12); room_used("before"); await press("Rooms"); await rest(6); await pic("map"); room_used("map"); say(main.hud.plan_ != null, "the map opens"); await press("ChangeThePlan"); await rest(8); await pic("plan"); room_used("plan"); say(main.hud.which == "architect", "and the plan")
## Light is worked out once and kept: nothing changes while walking, a change redoes only what it touches, no room is ever black, and a saved house opens with its light.
func _levels() -> Dictionary:
	var o := {}; for s in main.stage.shell.shape: o[s.id] = main.stage._light_in(s, true)
	return o
func _middle(o: Dictionary) -> float: var l: Array = o.values(); l.sort(); return l[l.size() / 2]
func calm() -> void: await until(func(): return absf(main.stage.lens / main.stage.lens_want - 1.0) < 0.003, "the brightness comes to rest", 20)
func _home() -> void: RenderingServer.render_loop_enabled = true; main.leave(); await until(func(): return main.mode == "home", "back on the first screen", 60); RenderingServer.render_loop_enabled = false
func lit_part() -> void:
	var h: Dictionary
	if OS.get_environment("OWNER"): h = Store.mend(JSON.parse_string(FileAccess.get_file_as_string(OS.get_environment("OWNER"))).houses[0])
	else: var q := Plans.ask(); q.merge({"size": 0, "beds": 2, "baths": 1, "garage": "none", "extras": []}, true); h = Plans.offers(q)[0][1]; h.merge({"id": "lit", "name": "Lit", "style": "co"}, true); h.time = "day"; for r in House.rooms(h): Auto.new(h, r.id, "co", 0.2).furnish()
	h.id = "lit"; DirAccess.remove_absolute(Stage.light_file("lit")); get_viewport().disable_3d = true; RenderingServer.render_loop_enabled = false; fast = true; var st: Stage = main.stage; var rg := st.rig; rg.quality = 0; seed(4)
	await main.enter(h); if not await until(func(): return main.mode == "design" and rg.done(), "the house opens and its light is finished", 200): return
	var sum := {}; for i in rg.things: var nd: MeshInstance3D = rg.things[i]; var kd: String = nd.get_meta("key", "").get_slice(":", 0) if nd.has_meta("key") else ("piece " + (nd.get_meta("piece") as Piece).it.key if nd.has_meta("piece") else "?"); var vn := 0; for sf in nd.mesh.get_surface_count(): vn += (nd.mesh as ArrayMesh).surface_get_array_len(sf); sum[kd] = sum.get(kd, 0) + vn
	var ks := sum.keys(); ks.sort_custom(func(a, b): return sum[a] > sum[b]); print("      %d corners of light: " % rg.g.count(), ", ".join(ks.slice(0, 14).map(func(a): return "%s %dk" % [a, sum[a] / 1000]))); var was := _levels(); say(was.values().min() > _middle(was) * 0.4, "no room is dark: %.2f of the middling one, the brightest %.2f" % [was.values().min() / _middle(was), was.values().max() / _middle(was)])
	if "walls" in parts: await _lit_walls(h); return
	await until(func(): return st.keep_in <= 0.0, "the light is kept", 20); await calm(); var n := rg.runs; var l0 := st.lens; var w0 := st.world.wb; var most := 0.0
	for r in House.rooms(main.house): main.go(r.id); for i in 5: await get_tree().process_frame; most = maxf(most, absf(st.lens / l0 - 1.0) + (st.world.wb - w0).length())
	say(rg.runs == n and most < 0.001, "going through all the rooms changes nothing: worked out %d times, brightness off by %.4f" % [rg.runs - n, most]); main.look_from("out"); await rest(3); await calm(); var o0 := st.lens; main.look_from("free"); await rest(3); await calm(); say(rg.runs == n and absf(st.lens / l0 - 1.0) < 0.02, "nor does going outside and in again (%.2f, outside %.2f, %.2f)" % [l0, o0, st.lens])
	var hid := 0; var ways := 0; var bad := 0 # the land and the sea are only drawn when a window is in view
	for r in st.shell.shape: for i in 24:
		main.cam.global_transform = Transform3D(Basis(Vector3.UP, i * TAU / 24.0), st.middle(r)); st.sight(false, r.id); ways += 1; var out_: bool = st.shell.seen(main.cam, r.id).has(""); hid += int(main.cam.cull_mask & 2 == 0); bad += int(out_ == (main.cam.cull_mask & 2 == 0))
	say(bad == 0 and hid > ways / 5, "the land is not drawn when no window is in view: %d of %d ways to look" % [hid, ways]); main._camera(1.0)
	Store.prefs["land"] = false; var gone := 0
	for r in st.shell.shape: for i in 8: main.cam.global_transform = Transform3D(Basis(Vector3.UP, i * TAU / 8.0), st.middle(r)); st.sight(false, r.id); gone += int(main.cam.cull_mask & 2 == 0)
	st.sight(false, ""); say(gone == st.shell.shape.size() * 8 and main.cam.cull_mask & 2 == 2, "switched off, the land is gone indoors and back outside"); Store.prefs["land"] = true; main._camera(1.0)
	await press("Settings"); await rest(4); await pic("settings"); await press("Landfalse"); await rest(3); say(Store.prefs.get("land") == false, "a button switches it off"); await press("Landtrue"); await rest(3); say(Store.prefs.get("land") == true, "and on"); main.hud.close_top(); await rest(2)
	main.edit(func(): main.house.name = "Other"); await rest(0.5); say(rg.runs == n, "nor another name"); var far := {}; var room: String = main.house.items.filter(func(q): return q.get("room", "") and not q.has("on") and q.key != "downlight")[0].room; main.go(room); await rest(2)
	main.edit(func(): var i: Dictionary = main.house.items.filter(func(q): return q.get("room", "") == room and not q.has("on") and q.key != "downlight")[0]; i.pos[0] += 0.05); var part: int = st._around().size(); await until(func(): return rg.done(), "a piece is moved", 60); var t := _levels(); var worst := 0.0; var open_ := {room: 1}; for z in st.shell.links: if not z.solid and z.a and z.b and room in [z.a, z.b]: open_[z.a] = 1; open_[z.b] = 1
	for k in was: if not open_.has(k): worst = maxf(worst, absf(t[k] / was[k] - 1.0))
	say(rg.runs == n + 1, "moving a piece works the light out once (%d), %d of %d rooms, passes %d" % [rg.runs - n, part, was.size(), rg.passes]); say(worst < 0.12, "and rooms with a wall between stay as they were: %.3f" % worst)
	main._notification(NOTIFICATION_APPLICATION_PAUSED); main.edit(func(): main.house.items.filter(func(q): return q.get("room", "") == room and not q.has("on") and q.key != "downlight")[0].pos[0] -= 0.05); await rest(6); say(not rg.done() and rg.last_pass == 0, "no light is worked out while another app is on the screen")
	main._notification(NOTIFICATION_APPLICATION_RESUMED); await until(func(): return rg.done(), "it goes on when the game is back", 60)
	room = main.house.items.filter(func(q): return q.key.begins_with("sofa"))[0].room; main.go(room); await rest(2); await calm()
	main.edit(func():
		for q in main.house.items:
			if q.get("room", "") == room and not q.has("on") and q.pos[1] < 0.1: q.pos[0] += 0.4; q.pos[2] += 0.25
		main.house.items.erase(main.house.items.filter(func(q): return q.get("room", "") == room and st.pieces[q.id].info.get("lum", 0.0) > 0.0)[0]))
	await until(func(): return rg.done(), "the furniture is moved and a lamp taken away", 100); await calm(); var mine: Dictionary = _levels(); await pic("part"); rg.everything = true; rg.ask()
	await until(func(): return rg.done(), "everything is done again", 250); await calm(); var whole: Dictionary = _levels(); await pic("whole"); worst = 0.0
	for z in whole: worst = maxf(worst, absf(mine[z] / whole[z] - 1.0))
	say(worst < 0.08, "a few corners done again look like all of them done again: off by %.3f %s" % [worst, whole.keys().map(func(z): return "%s %.2f" % [z, mine[z] / whole[z]])]); was = whole
	await until(func(): return st.keep_in <= 0.0, "it is kept again", 20); var before := _levels(); var saved := main.house.duplicate(true); await rest(2); await _home()
	n = rg.runs; var t0 := Time.get_ticks_msec(); await main.enter(saved); await until(func(): return main.mode == "design", "it opens again", 60); await rest(2); var again := _levels(); worst = 0.0; var whose := ""; for k in before: var x := absf(again[k] / before[k] - 1.0); if x > worst: worst = x; whose = k
	say(rg.runs == n, "a saved house opens without working out its light (%d times, %d ms)" % [rg.runs - n, Time.get_ticks_msec() - t0]); say(worst < 0.1, "with the same light: off by %.3f in %s" % [worst, whose])
func _lit_walls(h: Dictionary) -> void:
	var st: Stage = main.stage; var rg := st.rig; var t := {}; var worst := 0.0; var before := {}; var again := {}; var saved := {}
	for turn in 4: # walls are moved, rooms cut, joined and added: none may go black
		var l := Draft.rooms(main.house.storeys[0]); var o := []; var tries := 0; var what := ""
		while o.is_empty() and tries < 40:
			tries += 1; var r: Dictionary = l.pick_random(); var k := randi() % (r.poly as PackedVector2Array).size(); what = ["split", "pull", "add", "pull"][(turn + tries) % 4]
			if what == "split": o = Draft.split(l, r.id, Draft.fresh(main.house))
			elif what == "add": o = Draft.add(l, r.id, k, Draft.fresh(main.house), "bedroom", "New room")
			else: var p := Draft.pull(l, Draft.whole(l, Draft.side(r, k)), [-0.6, 0.6, 0.4].pick_random()); o = p if Draft.sound(p, l) else []
		if o.is_empty(): continue
		main.edit(func(): Draft.apply(main.house, 0, o)); await get_tree().process_frame; var now := _levels(); var low: float = now.values().min() / _middle(now); await until(func(): return rg.done(), "light after a change", 90); t = _levels()
		say(t.values().min() > _middle(t) * 0.4 and low > 0.2, "%s: %d rooms, the darkest %.2f of the middling one, %.2f straight after" % [what, t.size(), t.values().min() / _middle(t), low])
	saved = main.house.duplicate(true); before = _levels(); var bl := st.lens; await _home(); DirAccess.remove_absolute(Stage.light_file("lit")); await main.enter(saved); await until(func(): return main.mode == "design" and rg.done(), "opened afresh", 200); again = _levels(); worst = 0.0; var where := ""
	for k in before: var x := absf(log(again[k] * st.lens / (before[k] * bl))); if x > worst: worst = x; where = k
	say(worst < 0.45, "and all of it looks as it does when worked out afresh: off by %.2f in %s" % [worst, where])
## Keeping the phone cool: steady while something moves, one sharp picture when nothing does, easing off when it warms up and coming back after.
func cool_part() -> void:
	var k := main.cool; say(Cool.fits(31.0) == 0 and Cool.fits(16.0) == 1 and Cool.fits(5.0) == 2, "it starts from what the phone can do, never at the sharpest"); await press("New"); await rest(1); await press("Furnished"); if not await until(func(): return main.mode == "design" and not main.busy, "the room opens", 220): return
	await light(); await until(func(): return main.stage.rig.done(), "all light", 60); k.trying = true; k.set_level(1); var v := get_viewport()
	await until(func(): return k.crisp, "a picture that stands still is drawn sharp", 40); await rest(4); var d := Engine.get_frames_drawn(); await rest(90); say(Engine.get_frames_drawn() - d <= 2 and v.scaling_3d_scale == 1.0, "once, and then nothing more is drawn (%d)" % (Engine.get_frames_drawn() - d))
	k.frames = -1000000 # from here on the game may not judge how fast this computer is: a slow one was rightly given a lower sharpness, in the middle of these checks
	await drag(Vector2(600, 300), Vector2(700, 320)); say(not k.crisp or k.crisp_at > d, "a finger brings the light way of drawing back"); k.crisp = false; k._scale(); say(is_equal_approx(v.scaling_3d_scale, 0.7), "at the steady sharpness")
	k.feel(0.7); say(k.warm == 0, "a cool phone is left alone"); k.feel(0.82); k._scale(); say(k.warm == 1 and Engine.max_fps == 60, "a warm one gets a little less"); k.feel(0.95); say(k.warm == 2 and k.now() == 0 and Engine.max_fps < 60, "a hot one fewer pictures"); k.feel(0.84); say(k.warm == 1, "it comes back a step"); k.feel(0.76); say(k.warm == 1, "not too soon"); k.feel(0.6); say(k.warm == 0 and k.now() == 1 and Engine.max_fps == 60, "and all the way"); k.feel(-1.0, 3); say(k.warm == 2, "Android's own alarm counts too"); k.feel(-1.0, 0); say(k.warm == 0, "and its all-clear")
	Store.prefs["saver"] = true; k.set_level(2); say(k.now() == 1 and Engine.max_fps in [30, 40], "the battery saver: %d pictures a second" % Engine.max_fps); Store.prefs["saver"] = false; k.set_level(0); k.trying = false; say(Engine.max_fps == 60, "and off again")
	await pic("cool"); var t := Report.text(main.house); say(t.contains("House Proud") and t.contains("rooms") and not t.contains(str(main.house.name)), "the crash report says what is needed and no names")
	say(Report.clean("from 192.168.1.20 joined") == "from (address) joined", "nor addresses"); say(Report.words("xx\u0001Abort message: 'FATAL: Index p_index = -1'\u0002junk".to_utf8_buffer()).contains("p_index"), "the reason is found in Android's file"); main.hud.ask_report(); await rest(6); await pic("report"); say(main.hud.over.find_child("SendReport", true, false) != null, "it can be sent")
## Cupboards, benches and shelves are put on every wall of a house, at three places each: none may cross a door or a window, or stick out past the wall
func fit_part() -> void:
	var q := Plans.ask(); q.merge({"size": 1, "beds": 3}, true); var h: Dictionary = Plans.offers(q)[0][1]; h.merge({"id": "fit", "name": "Fit", "style": "co"}, true); h.time = "day"; get_viewport().disable_3d = true; RenderingServer.render_loop_enabled = false; fast = true; var st := main.stage; st.rig.quality = 0
	await main.enter(h); if not await until(func(): return main.mode == "design" and st.rig.done(), "the house opens", 100): return
	st.rig.hold = true; var n := {}; var bad := []; var small := 0; var t0 := Time.get_ticks_msec(); var walls := st.shell.walls.values().filter(func(w): return w.len > 1.0 and not w.holes.is_empty())
	for w in walls: for key in ["k_base", "k_wall", "k_tall", "cab_low", "cab_tall", "bookcase"]: for f in [0.1, 0.5, 0.9]:
		if Time.get_ticks_msec() - t0 > 45000: continue
		var it := {"id": "t1", "room": w.key.get_slice(":", 1), "rot": atan2(w.n.x, w.n.z)}; it.merge(Yard.fresh(key)); it.key = key; var up := 1.45 if key == "k_wall" else 0.0; var wide: float = Kitchen.total(it.units) if it.has("units") else it.w; var c: Vector3 = w.a + w.u * w.len * f + Vector3.UP * up + w.n * 0.001; it.pos = [c.x, c.y, c.z]
		main.edit(func(): main.house.items.append(it)); main.fit_in(st.pieces.t1); var p: Piece = st.pieces.t1; var now: float = Kitchen.total(p.it.units) if p.it.has("units") else p.it.w; var x: float = (p.position - w.a).dot(w.u); var y0: float = up + 0.02; var y1: float = up + p.box.size.y; n[key] = n.get(key, 0) + 1; small += int(now < wide - 0.01)
		var free := main.hand.gaps(p, w, up, y1, p.box.end.z); if free.any(func(g): return g[1] - g[0] >= (Planner.least(it.units) if p.it.has("units") else Craft.INFO[key].lim.w[0])):
			if x - now * 0.5 < -0.01 or x + now * 0.5 > w.len + 0.01: bad.append("%s past the end of %s: %.3f wide at %.3f of %.3f, free %s, wanted at %.2f, fitted to %s, low %.3f of %.3f deep %.3f" % [key, w.key, now, x, w.len, free, w.len * f, main.wall_of(p).get("key"), p.position.y + p.box.position.y - w.a.y, p.box.size.y, p.box.end.z])
			for r: Rect2 in w.rects: if r.position.y < y1 and r.end.y > y0 and r.position.x < x + now * 0.5 - 0.01 and r.end.x > x - now * 0.5 + 0.01: bad.append("%s across an opening of %s" % [key, w.key])
		main.drop(); main.edit(func(): main.house.items.pop_back())
		if small % 4 == 0: await get_tree().process_frame # what is taken away only goes with the next picture
	say(bad.is_empty() and n.size() == 6, "pieces keep clear of doors and windows %s, tried %s, made narrower %d times" % [bad.slice(0, 4), n, small])
	# a door right behind the bench, and undo in one go
	main.past.clear(); var u := 0; st.rig.hold = false; main.hud.design(); main.go("living"); await rest(2); main.add("cab_low"); await rest(2); say(main.past.size() == u + 1, "one Undo for a new cupboard"); var a: Piece = main.chosen; main.add("cab_low"); await rest(2); var b: Piece = main.chosen; say(a.it.id != b.it.id and touching_two(a, b) < 0.01, "two cupboards do not stand in one another")
	for shape in Planner.SHAPES: var o := Planner.options(shape, st.shell, Kitchen.LOOKS.marble.d, "kitchen"); print("      %s: %d walls in the kitchen" % [shape, o.size()])
	say(not Planner.options("one", st.shell, Kitchen.LOOKS.marble.d, "kitchen").is_empty(), "the kitchen has a wall for a kitchen")
func touching_two(a: Piece, b: Piece) -> float:
	var s := 0.0; for z in Geometry2D.intersect_polygons(Planner._foot(a), Planner._foot(b)): s += absf(Planner._area(z))
	return s
func _drawn(n: int) -> void: for i in n: main.wake(); await RenderingServer.frame_post_draw
## The biggest house Quick Build makes, every room looked at in one sitting. The engine keeps 16 pictures for reflections, never gives one back and closes the game at the 17th: that is how the map button crashed.
func big_part() -> void:
	var q: Dictionary = Plans.ask(); q.merge({"size": 2, "beds": 6, "baths": 4, "extras": Plans.EXTRAS.keys()}, true); var h: Dictionary = Plans.offers(q)[0][1]; h.merge({"id": "big", "name": "Big", "style": "co"}, true)
	for i in (40 if "more" in parts else 0): # rooms cut in two, the largest first, as somebody might who keeps adding rooms
		var l2 := Draft.rooms(h.storeys[0]); if l2.size() >= 34: break
		l2.sort_custom(func(a, b): return absf(Draft.signed(a.poly)) > absf(Draft.signed(b.poly)))
		for r in l2: var o := Draft.split(l2, r.id, Draft.fresh(h)); if o: Draft.apply(h, 0, o); Draft.door(h, 0, r.id, o[-1].id); break
	await main.enter(h)
	if not await until(func(): return main.mode == "design", "the big house opens", 200): return
	RenderingServer.render_loop_enabled = true; get_viewport().disable_3d = false; await until(func(): return main.stage.rig.last_pass > 0 and main.stage.probe_at <= 0, "the light is there", 60)
	var l: Array = House.rooms(main.house); say(l.size() > (30 if "more" in parts else 16), "it has %d rooms" % l.size()); main.look_from("free"); await rest(2)
	get_viewport().scaling_3d_scale = 0.2; # quick pictures: only that they are made counts
	for r in l:
		main.go(r.id); for p in main.stage.shell.probes: p.at.cull_mask = 1 << 19; p.at.enable_shadows = false
		await _drawn(10)
	say(true, "every room was looked at"); main.look_from("out"); await rest(3); await press("Rooms"); await rest(4); await pic("map"); say(main.hud.plan_ != null, "the map opens"); await press("ChangeThePlan"); await rest(4); await pic("plan"); say(main.hud.which == "architect", "and the plan")
## Pictures only: a house from outside, and what the shadows on the land come from. outlook [place]
func outlook_part() -> void: # outlook takapuna.day aoraki.day.snow ...
	for q in parts.slice(1):
		var a: PackedStringArray = q.split("."); var home := Demo.room(); home.id = "outlook"; home.name = "Outlook"; home.location = a[0]; home.time = a[1]; home.sky = a[2] if a.size() > 2 else ""
		await main.enter(home); if not await until(func(): return main.mode == "design", "the house opens", 200): return
		main.look_from("free"); main.want = [Vector3(0.0, 1.35, -1.0), deg_to_rad(8), deg_to_rad(2), 3.4]; await rest(10); await light(); await rest(30); main.hud.visible = false; await rest(3); await pic("%s_%s_%s" % [a[0], a[1], home.sky]); main.hud.visible = true
		main.look_from("out"); await rest(10); await light(); await rest(25); await pic("%s_%s_%s_out" % [a[0], a[1], home.sky]); main.leave(); await until(func(): return main.mode == "home", "back", 60)
## A client who wants a garden, from taking the job to the stars
func yardjob_part() -> void:
	Career.d = {}; DirAccess.remove_absolute(Career.PATH); DirAccess.remove_absolute(Career.PATH + ".bak"); Career.wake(); var j := Jobs.find("ana"); main.enter(Career.play(j)); if not await until(func(): return main.mode == "design" and not main.busy, "the client's home opens", 300): return
	get_viewport().disable_3d = true; await rest(4); fast = true; RenderingServer.render_loop_enabled = false; main.stage.rig.quality = 0; await rest(5); say(main.view == "out", "a garden job begins outside"); await press("Tracker"); await rest(3); say(find("Go_garden") != null, "the garden is on the list"); await pic("work"); print("  lens ", main.stage.lens, " ", main.stage.bal, " sky ", 0.25 / World.TOD.day.sky); main.hud.desk.close(); say(find("LayOut") == null, "nobody lays it out for you")
	main.edit(func(): Jobs.fill(main.house, "garden", j.style, j.lux); Pupil.help(main.house, main.house.brief)); await rest(4); await light(); print("  things ", Plot.outdoors(main.house).map(func(i): return "%s %d" % [i.key, Score.price(i)])); await press("Tracker"); await rest(3); await pic("done"); await press("HandOver"); await rest(12); var g: Person = main.hud.desk.guest; say(main.hud.which == "show" and g and g.visible and g.position.y < 0.2, "the client walks round the garden"); await pic("show")
	await press("Skip"); await until(func(): return main.hud.which == "result", "the stars", 30); await rest(20); say(main.hud.desk.last.stars >= 4.0, "good work gets good stars (%.1f)" % main.hud.desk.last.stars); await pic("stars")
func open_part() -> void:
	var home := Homes.make("bach"); home.id = "opentest"; home.name = "Open"; var living: Dictionary = home.storeys[0].rooms[0]; living.finish.walls = {"all": {"f": "paint", "c": "#e6dfd2"}}; main.enter(home); if not await until(func(): return main.mode == "design", "the room opens", 100): return
	get_viewport().disable_3d = true; await rest(4); fast = true; RenderingServer.render_loop_enabled = false
	var st: Dictionary = main.house.storeys[0]; var sh: Shell = main.stage.shell; main.stage.rig.quality = 0; var liv: Dictionary = st.rooms.filter(func(r): return r.kind == "living")[0]
	var look := func(eye: Vector3, at: Vector3) -> void: main.view = "free"; main.glide = 0.0; main.cam.global_position = eye; main.want = [at, atan2(-(at - eye).x, -(at - eye).z), atan2((at - eye).y, Vector2((at - eye).x, (at - eye).z).length()), at.distance_to(eye)]; main.cam.rotation = Vector3(main.want[2], main.want[1], 0)
	main.stage.enter(liv.id, true); await rest(4); await light(); var s: Dictionary = main.stage.room; var inner: Dictionary = {}
	for w in sh.walls.values(): if not w.outer and w.key.get_slice(":", 1) == liv.id and w.holes.any(func(q): return q.o.get("model", "") == "gap"): inner = w
	var wl := House.wall(st, inner.holes[0].o.wall); var L := House.long(st, wl); var had: int = main.house.items.size()
	say(main.open_part(st, wl, L * 0.5, "", true), "a whole wall comes out"); await rest(4); await light(); var o: Dictionary = st.openings[-1]; var id: String = o.id
	var clear := func() -> bool:
		var a := House.corner(st, wl.a); var u := (House.corner(st, wl.b) - a) / L; var nn := Vector3(-u.y, 0, u.x)
		for x in [0.1, 0.5, 0.9]: for y in [0.15, 1.2, st.height - 0.05]: var p := Vector3(a.x + u.x * L * x, s.y + y, a.y + u.y * L * x); if not main.stage.rig.g.ray(p + nn * 0.25, -nn, 0.5, -1).is_empty(): return false
		return true
	say(clear.call(), "nothing is left of it from floor to ceiling"); say(sh.doors.values().all(func(d): return d.o.get("wall", "") != wl.id) and main.house.items.size() <= had, "what was on it went along")
	var c: Vector3 = inner.a + inner.u * inner.len * 0.5; var eye: Vector3 = main.stage.middle(s); eye = c + (eye - c).normalized() * 3.4; eye.y = s.y + 1.5
	var strip: Dictionary = main.stage.rig.g.ray(c - inner.n * 0.1 + Vector3.UP * 0.5, Vector3.DOWN, 1.0, -1); var sn: Node = main.stage.rig.things.get(strip.get("inst", -1)); say(sn != null and sn.get_meta("key", "").begins_with("sill"), "the floor runs on under it (%s)" % (sn.get_meta("key", "") if sn else "nothing"))
	for z in [0.02, 0.1, 0.18]: for y in [0.03, 0.07]: var q: Dictionary = main.stage.rig.g.ray(c - inner.n * z + inner.n * 0.8 + Vector3.UP * (y + 0.4), (-inner.n * 0.8 - Vector3.UP * 0.4).normalized(), 3.0, -1); var w: Node = main.stage.rig.things.get(q.get("inst", -1)); print("  strip ", z, " ", y, " ", q.get("pos"), " ", w.get_meta("key", "") if w else "", " ", (w as MeshInstance3D).material_override.get_shader_parameter("ta").resource_path if w is MeshInstance3D and w.material_override else "")
	for k in Gap.KINDS:
		main.refit(id, {"fill": k, "fin": Gap.OWN.get(k, {}), "side": "both" if k == "shelf" else "left"}); await rest(3); await light(); var n: int = sh.get_children().filter(func(q): return q.has_meta("key") and q.get_meta("key") == "gap:" + id).size(); say(n > 0 or k == "", "%s: built from %d pieces" % [Gap.KINDS[k], n]); look.call(eye, c + Vector3.UP * 1.2); main.drop(); main.hud.visible = false; await pic("gap_" + (k if k else "open")); main.hud.visible = true
	main.undo(); await rest(3); st = main.house.storeys[0]; main.refit(id, {"full": 0, "w": 2.4, "h": 2.3, "fill": ""}); await rest(3); say(House.opening(main.house, id)[1].w < L and not House.opening(main.house, id)[1].get("full", 0), "only part of it can go"); var again: Dictionary = JSON.parse_string(JSON.stringify(main.house)); var f2 := House.opening(again, id); say(f2.size() > 0 and House.settle(f2[0], f2[1].duplicate()), "and it comes back from a save")
	main.outer({"roof": "gable", "pitch": 26}); await rest(3); main.ceil_shape(true); await rest(4); await light(); s = main.stage.room; say(s.top > s.y + s.h + 0.4, "the ceiling follows the roof, up to %.2f m" % (s.top - s.y))
	var holes := 0; var leaks := []; var m: Vector3 = main.stage.middle(s); for i in 400: var a := i * 2.399963; var e := asin(clampf(0.02 + 0.96 * i / 400.0, 0.0, 1.0)); var d := Vector3(cos(a) * cos(e), sin(e), sin(a) * cos(e)); var h: Dictionary = main.stage.rig.g.ray(m, d, 40.0, -1); if h.is_empty() or str((main.stage.rig.things.get(h.inst) as Node).get_meta("key", "")).get_slice(":", 0) in ["roof", "soffit", "outside"]: holes += 1; if h: leaks.append(h.pos.snapped(Vector3.ONE * 0.1))
	say(true, "%d of 400 looks upwards leave the room (windows)" % holes); say(leaks.is_empty(), "no gap between wall and ceiling %s" % [leaks.slice(0, 5)])
	look.call(m + Vector3(-1.6, 0.1, 1.2), m + Vector3(1.5, 1.2, -1.5)); await pic("slope"); main.add_sky(); await rest(4); await light(); var sky: Array = st.get("sky", []); say(sky.size() == 1, "a skylight goes in"); if sky: var k: Dictionary = sky[0]; var up: Dictionary = main.stage.rig.g.ray(Vector3(k.x, s.y + 1.0, k.z), Vector3.UP, 30.0, -1); say(up.is_empty(), "with the sky above it"); look.call(m + Vector3(-1.4, -0.2, 1.4), Vector3(k.x, s.y + s.h + 0.3, k.z)); await pic("sky")
	main.ceil_shape(false); await rest(4); await light(); await pic("sky_flat"); say(main.stage.room.top == main.stage.room.y + main.stage.room.h, "and the ceiling can be flat again")
	var win: Dictionary = Blind.near(sh, m, liv.id); if win.is_empty(): say(false, "a window to dress"); return
	print("  shapes ", sh.shape.map(func(q): return [q.id, q.lo, q.hi]), " window ", win.wall.key, " ", win.rect, " from ", win.wall.a); c = win.wall.a + win.wall.u * win.rect.get_center().x + Vector3.UP * (s.y + 1.4 - win.wall.a.y); look.call(c + win.wall.n * 3.3 + win.wall.u * 0.7 + Vector3.UP * 0.1, c)
	if "short" in parts: RenderingServer.render_loop_enabled = true
	for k in Blind.FITTED + ["drape"]:
		main.add(k); await rest(4); var p: Piece = main.chosen; if p == null: say(false, k + " can be added"); continue
		if k in Blind.FITTED: say(absf(p.it.w - win.rect.size.x) < 0.03 and p.position.distance_to(win.wall.a + win.wall.u * win.rect.get_center().x + Vector3.UP * win.rect.position.y) < 0.05, "%s fits its window" % k)
		var pid: String = p.it.id
		var inf: Dictionary = p.info
		for q in inf.opts: for v in inf.opts[q][1]: main.patch(main.stage.pieces[pid], {q: v}); await rest(1); if not main.stage.pieces.has(pid) or main.stage.pieces[pid].nodes.is_empty(): say(false, "%s with %s %s" % [k, q, v])
		main.patch(main.stage.pieces[pid], inf.set.duplicate(true) if k not in Blind.FITTED else {"tilt": "15", "down": "1"} if k != "blind_roman" and k != "blind_roller" else {"down": "0.55"}); await rest(2); main.choose(null); await get_tree().create_timer(0.4).timeout; await light(); p = main.stage.pieces[pid]; print("  ", k, " ", p.position, " ", p.box, " seen ", p.visible, " near ", p.near, " home ", p.home, " room ", main.stage.room.id, " view ", main.view, " ", p.nodes.map(func(q): return [q.visible, q.layers, q.get_aabb()])); await pic("dress_" + k); main.choose(main.stage.pieces[pid]); main.remove(false); await rest(2)
	RenderingServer.render_loop_enabled = true
func doors_part() -> void:
	await press("WalkAround"); await rest(6); var t0 := Time.get_ticks_msec(); await rest(30); print("  one picture takes %d ms" % ((Time.get_ticks_msec() - t0) / 30.0)); var sh: Shell = main.stage.shell; var open_bad := []; var tap_bad := []; var left_bad := []; var stay_bad := []
	var spots := {}
	for d: Dictionary in sh.doors.values().slice(0, 2 if "few" in parts else 99):
		var name := "%s %s" % [d.o.type, d.o.get("model", "")]; var spot := Vector3.INF
		for side in [1.0, -1.0]: # a place in front of it where one can stand
			for far in [1.0, 1.2, 0.85]:
				var q: Vector3 = d.at + d.n * side * far; if spot == Vector3.INF and main._room_of(q + Vector3.UP) != "" and main.stage.rig.g.ray(q + Vector3.UP * 1.6, Vector3.DOWN, 1.5, -1).is_empty(): spot = q
		if spot == Vector3.INF: continue
		spots[d.id] = [d, spot]
		await gaze(spot, d.at + Vector3.UP * 1.2); await frames(func(): return d.k > 0.98, 60); if d.k < 0.98: open_bad.append(name); continue
		var i: int = 0 if d.o.type != "slider" else mini(1, d.leaves.size() - 1); await gaze(spot, leaf_at(d, i)); await tap(main.cam.unproject_position(leaf_at(d, i))); await frames(func(): return d.k == 0.0, 60); if d.k != 0.0: var o: Vector3 = main.cam.position; var v := (leaf_at(d, i) - o).normalized(); tap_bad.append([name, d.k, d.want, main._reach(o, v, 6.0).get("t"), main.hand.pick(o, v).get("t"), str(main.hand.pick(o, v).get("piece"))])
		await get_tree().create_timer(0.8).timeout
		if d.want != 0.0: stay_bad.append(name)
		await gaze(spot, leaf_at(d, i))
		await tap(main.cam.unproject_position(leaf_at(d, i))); await frames(func(): return d.k > 0.98, 60)
		var along: Vector3 = (d.fr as Transform3D).basis.x * (d.w * 0.5 + 2.6); if main._room_of(d.at + along + d.n * 0.6 + Vector3.UP) == "" and main._room_of(d.at - along + d.n * 0.6 + Vector3.UP) != "": along = -along
		main.body.position = d.at + along + d.n * 0.6 + Vector3.UP * 0.02 # off along the wall, not away from it
		var hold := Time.get_ticks_msec(); var n := 0
		while d.k > 0.0 and (n < 150 or Time.get_ticks_msec() - hold < 9000): n += 1; main.body.position = d.at + along + d.n * 0.6 + Vector3.UP * 0.02; await rest(1)
		if d.k > 0.0: left_bad.append([name, d.id, d.k, d.want, d.has("held"), main.body.position - d.at])
	var d0: Dictionary = spots.values()[0][0]; Store.prefs["doors"] = "tap"; var in_front: Vector3 = spots.values()[0][1]; await gaze(in_front, d0.at + Vector3.UP * 1.2); d0.want = 0.0; await rest(20); say(d0.want == 0.0, "set to tapping, a door stays shut when you walk up to it"); var i0 := 0 if d0.o.type != "slider" else 1; await gaze(in_front, leaf_at(d0, i0)); await tap(main.cam.unproject_position(leaf_at(d0, i0))); await frames(func(): return d0.k > 0.98, 60); main.body.position = d0.at + (in_front - d0.at).normalized() * 3.0; await rest(20); print("  tapped door ", d0.want, " ", d0.k, " ", d0.o); say(d0.want == 1.0, "opens with a tap, and stays open when you walk off"); Store.prefs["doors"] = "auto"
	print("  %d doors" % sh.doors.size()); say(open_bad.is_empty(), "every door opens for you %s" % [open_bad]); say(tap_bad.is_empty(), "every open door shuts when tapped where it hangs %s" % [tap_bad]); say(stay_bad.is_empty(), "and stays shut %s" % [stay_bad]); say(left_bad.is_empty(), "every door shuts behind you %s" % [left_bad]); await press("Decorate"); await rest(3)
## Cupboards, drawers and ovens: tapped open, looked into, tapped shut
func fronts_part() -> void:
	var with: Array = main.stage.pieces.values().filter(func(p): return p.fronts); var total := 0; for p in with: total += p.fronts.list.size()
	say(with.size() > 0, "%d cupboards with %d doors and drawers" % [with.size(), total]); await press("WalkAround"); await rest(6); var kinds := {}; var bad_ := []; var shut_bad := []; var held_ := 0
	for p: Piece in with:
		for i in p.fronts.list.size():
			var f: Dictionary = p.fronts.list[i]; var id: String = f.how + " " + p.fronts._what(f); if kinds.has(id): continue
			var c: Vector3 = p.global_transform * Vector3(f.r.get_center().x, f.r.get_center().y, f.z + 0.02); var spot: Vector3 = p.global_transform * Vector3(f.r.get_center().x + 0.25, 0, f.z + 1.5); spot.y = main.stage.shell.shape.filter(func(s): return s.id == p.home)[0].y if p.home else 0.0; if main._room_of(spot + Vector3.UP) != p.home: continue
			await gaze(spot, c); var r := main._reach(main.cam.position, (c - main.cam.position).normalized(), 5.0); if r.get("piece") != p or r.i != i: continue # something stands in front of it
			kinds[id] = p.it.key; await tap(main.cam.unproject_position(c)); await until(func(): return p.fronts.live.has(i) and p.fronts.live[i].k == 1.0, id + " opens", 5); held_ += 1
			if not p.fronts.live.has(i): bad_.append(id); continue
			await pic("front_" + id.replace(" ", "_")); var a: Vector3 = p.global_transform * (Fronts.moved(f, 1.0) * Vector3(f.r.get_center().x, f.r.get_center().y, f.z + 0.01)); await gaze(spot, a); await tap(main.cam.unproject_position(a)); await until(func(): return not p.fronts.live.has(i), id + " shuts", 5); if p.fronts.live.has(i): shut_bad.append(id)
	print("  tried: %s" % [kinds]); say(kinds.size() >= 3 and bad_.is_empty(), "each kind opens with a tap %s" % [bad_]); say(shut_bad.is_empty(), "and shuts with a tap where it hangs %s" % [shut_bad])
	say(main.stage.rig.twins.is_empty(), "nothing is left over"); await press("Decorate"); await rest(3)
func save_part() -> void:
	main.save_now(); var a := JSON.stringify(main.house.items); var id: String = main.house.id; var b := JSON.stringify(Store.load_house(id).items); say(a.length() > 100 and str(JSON.parse_string(a)) == str(JSON.parse_string(b)), "what is saved is what is there"); var all: String = Store.pack(); await main.leave(); await rest(4); say(main.mode == "home" and find("CarryOn") != null, "the house waits on the first screen"); await pic("home2")
	Store.forget(id); say(Store.load_house(id).is_empty(), "a deleted house is gone"); say(Store.unpack(all) >= 1 and str(Store.load_house(id).get("items")) == str(JSON.parse_string(b)), "a backup brings it back"); say(Store.unpack("{}") == -1 and Store.unpack("rubbish") == -1, "a wrong file is refused")
	main.home(); await rest(3); await press("CarryOn"); await until(func(): return main.mode == "design", "it opens again", 100); say(str(JSON.parse_string(JSON.stringify(main.house.items))) == str(JSON.parse_string(b)), "with everything in its place"); await rest(8); await pic("again")
## Two fingers at once, from one pair of places to another
func pinch(c: Vector2, r0: float, r1: float, a0: float, a1: float, steps := 10) -> void:
	var at := func(r: float, a: float, k: int) -> Vector2: return c + Vector2.from_angle(a) * r * (1.0 if k else -1.0)
	finger(at.call(r0, a0, 0), true, 0); await rest(1); finger(at.call(r0, a0, 1), true, 1); await rest(2); var last := [at.call(r0, a0, 0), at.call(r0, a0, 1)]
	for i in steps:
		var k := (i + 1.0) / steps
		for f in 2: var q: Vector2 = at.call(lerpf(r0, r1, k), lerpf(a0, a1, k), f); slide(last[f], q, f); last[f] = q
		await rest(1)
	finger(last[0], false, 0); await rest(1); finger(last[1], false, 1); await rest(3)
func foot(p: Piece) -> float: return (p.global_transform * p.box.position).y
func grab_(name: String) -> float: # a picture of what is on the screen, and how bright it is in the middle
	if "quick" in parts: return 1.0
	await pic(name); var im := Image.load_from_file("%s/%s.png" % [out, name]); im = im.get_region(Rect2i(im.get_width() / 5, im.get_height() / 5, im.get_width() * 3 / 5, im.get_height() * 3 / 5)); im.convert(Image.FORMAT_RGBAF); im.resize(16, 8, Image.INTERPOLATE_BILINEAR); var v := 0.0
	for y in 8: for x in 16: v += im.get_pixel(x, y).get_luminance() / 128.0
	return v
## Through every doorway, both ways, with the brightness of the room you leave: the next room must not look black, and close to a wall there must still be a reading.
func doorways() -> void:
	var st := main.stage; var see := func(at: Vector3, to: Vector3) -> float: st.walking = true; return st.seen(Transform3D(Basis.looking_at(to), at), 2.16)
	var worst := 1.0; var where_ := ""; var n := 0; var all_ := []
	for l in st.shell.links:
		if l.a == "" or l.b == "" or absf(l.n.y) > 0.5: continue
		var c: Vector3 = ((l.c[0] as Vector3) + l.c[2]) * 0.5; c.y = minf(l.c[0].y, l.c[2].y) + 1.6
		for way in [1.0, -1.0]:
			var d: Vector3 = l.n * way; var here := c - d * 0.9; var there := c + d * 0.9; if not st.room_at(here) or not st.room_at(there): continue
			var e0: float = see.call(here, -d); var e1: float = see.call(there, d); if e0 <= 0.0 or e1 <= 0.0: worst = 0.0; where_ = "%s to %s: no reading" % [st.room_at(here), st.room_at(there)]; continue
			n += 1; all_.append(roundi(100 * e1 / e0)); if e1 / e0 < worst: worst = e1 / e0; where_ = "%s to %s" % [st.room_at(here), st.room_at(there)]
	say(n >= 8 and worst > 0.40, "no room is black from the doorway: the darkest step is to %d%% (%s), %d steps %s" % [roundi(worst * 100), where_, n, all_])
	var blind := []; var dark := INF; var light_ := 0.0
	for s in st.shell.shape:
		var e: float = st.rig.g.meter(st.middle(s), st.rig.day, st.rig.lamp, 260, true); dark = minf(dark, e); light_ = maxf(light_, e)
		for i in s.poly.size():
			var a: Vector2 = s.poly[i]; var b: Vector2 = s.poly[(i + 1) % s.poly.size()]; var m := (a + b) * 0.5; var o := (b - a).orthogonal().normalized(); if not Geometry2D.is_point_in_polygon(m + o * 0.4, s.poly): o = -o
			if see.call(Vector3(m.x + o.x * 0.4, s.y + 1.6, m.y + o.y * 0.4), Vector3(-o.x, 0, -o.y)) <= 0.0: blind.append(s.id)
	say(blind.is_empty(), "close to every wall there is still a reading %s" % [blind]); say(dark > light_ * 0.2, "the dimmest room has %d%% of the light of the brightest" % roundi(100 * dark / light_))
func pinch_part() -> void:
	await press("Furniture"); await press("Armchairs"); await rest(3); await press("Add_chair_pod"); await rest(6); main.hud.open_tab(-1); await rest(3); var id: String = main.chosen.it.id; var p: Piece = main.stage.pieces[id]; var rot: float = p.it.rot; var pos := p.position; var h := p.box.size.y; var low := foot(p); var cam: Array = main.want.duplicate(); var c := where(p)
	var d0: float = main.want[3]; await pinch(c, 60, 90, 0.3, 0.3); p = main.stage.pieces[id]; say(absf(p.it.get("s", 1.0) - 1.0) < 0.001 and absf(p.it.rot - rot) < 0.001 and absf(main.want[3] - d0) > 0.2, "two fingers on it only zoom, until Resize is switched on"); main.want = cam.duplicate(); main._camera(9.0); await rest(3); c = where(p)
	await press("Resize"); await rest(2); await pic("resize"); say(main.sizing, "Resize is switched on")
	await pinch(c, 60, 90, 0.3, 0.3); p = main.stage.pieces[id]; say(absf(p.it.get("s", 1.0) - 1.4) < 0.12 and absf(p.box.size.y / h - p.size) < 0.01, "fingers apart make it bigger: %d%%" % roundi(p.size * 100)); say(absf(foot(p) - low) < 0.002 and absf(p.it.rot - rot) < 0.001, "its feet stay on the floor and it does not turn by itself"); say(main.want == cam, "the camera stays still"); await pic("bigger")
	await pinch(where(p), 80, 80, 0.0, 0.62); p = main.stage.pieces[id]; say(absf(wrapf(p.it.rot - rot, -PI, PI)) > 0.35 and absf(wrapf(p.it.rot - rot, -PI, PI)) < 0.6, "twisting turns it: %d degrees" % roundi(rad_to_deg(wrapf(p.it.rot - rot, -PI, PI)))); say(absf(float(p.it.get("s", 1.0)) - p.size) < 0.001 and absf(foot(p) - low) < 0.002, "and it stays the same size, on the floor")
	await press("Undo"); await press("Undo"); p = main.stage.pieces[id]; say(absf(p.size - 1.0) < 0.001 and absf(p.box.size.y - h) < 0.001 and absf(p.it.rot - rot) < 0.001 and p.position.distance_to(pos) < 0.01, "undo gives the first size and angle back"); await pinch(where(p), 90, 10, 0.3, 0.3); p = main.stage.pieces[id]; say(p.size >= 0.349, "it cannot vanish: %d%%" % roundi(p.size * 100)); await press("Undo")
	await pinch(Vector2(120, 330), 60, 90, 1.5, 1.5); say(absf(main.want[3] - cam[3]) > 0.3 and absf(main.stage.pieces[id].size - 1.0) < 0.001, "two fingers beside it zoom the view instead")
	await press("SizeAndAngle"); await rest(2); await pic("size"); say(find("Size") != null and find("Angle") != null, "there are sliders for size and angle as well"); main.hud.close_pop(); await press("Remove")
	for q: Piece in main.stage.pieces.values(): if q.info.get("kind", "") == "art": p = q; break
	if p and is_instance_valid(p) and p.info.get("kind", "") == "art":
		id = p.it.id; var n := p.transform.basis.z; var off := p.position.dot(n); main.want = [p.position, atan2(n.x, n.z), 0.0, 2.6]; main._camera(9.0); main.choose(p); await rest(4); say(not main.sizing, "a newly chosen piece is there to be moved"); await press("Resize"); await pinch(where(p), 60, 80, 0.4, 0.4); p = main.stage.pieces[id]; say(p.size > 1.15 and absf(p.position.dot(n) - off) < 0.02, "a picture grows and stays on its wall: %d%%, %.3f m off it" % [roundi(p.size * 100), p.position.dot(n) - off])
		await pinch(where(p), 80, 80, 0.0, 0.5); p = main.stage.pieces[id]; say(absf(p.it.get("lean", 0.0)) > 0.2 and p.transform.basis.z.dot(n) > 0.999, "twisted, it hangs askew: %d degrees" % roundi(rad_to_deg(p.it.get("lean", 0.0)))); await pic("askew"); await press("Undo"); await press("Undo")
	for q: Piece in main.stage.pieces.values(): if q.it.key in ["curtain", "sheer"]: p = q; break
	if is_instance_valid(p) and p.it.key in ["curtain", "sheer"]: id = p.it.id; var w: float = p.it.w; var n := p.transform.basis.z; main.want = [p.position + Vector3.UP * 1.3, atan2(n.x, n.z), 0.0, 3.5]; main._camera(9.0); main.choose(p); await rest(4); say(not main.sizing, "a newly chosen piece is there to be moved"); await press("Resize"); await pinch(where(p), 60, 80, 0.4, 0.4); p = main.stage.pieces[id]; say(p.it.w > w * 1.1 and not p.it.has("s") and absf(foot(p)) < 0.02, "a curtain is made wider, not stretched: %.2f to %.2f m" % [w, p.it.w]); await press("Undo")
func views_part() -> void:
	var was: Array = main.want.duplicate(); var s: Dictionary = main.stage.shell.shape[0]; await press("CameraAngle"); await rest(2); await press("View_corner"); await rest(40); say(main.view == "corner", "the camera goes up into a corner"); var seen := []; var n: int = main.corners().size(); say(n >= 4, "there are %d corners" % n)
	for i in n:
		var e: Vector3 = main.cam.position; seen.append(e); await pic("corner%d" % i); var near: float = 1e9
		for q in s.poly: near = minf(near, Vector2(e.x, e.z).distance_to(q))
		say(Geometry2D.is_point_in_polygon(Vector2(e.x, e.z), s.poly) and near < 1.6 and e.y > 1.9 and e.y < s.y + s.h, "corner %d: %.1f m from the corner, %.2f m up" % [i + 1, near, e.y]); await press("View_corner"); await rest(40)
	say(main.cam.position.distance_to(seen[0]) < 0.05 and seen[0].distance_to(seen[1]) > 1.5 and seen[1].distance_to(seen[2]) > 1.5, "each tap goes to the next corner, and round again"); await tap(Vector2(450, 300)); say(find("Cameras") != null or main.view == "corner", "the view stays when the list closes"); main.hud.close_cams(); main.drop(); await rest(2)
	var w: float = main.wide; await pinch(Vector2(450, 330), 60, 110, 0.0, 0.0); say(main.wide < w * 0.8 and main.cam.position.distance_to(seen[0]) < 0.05, "two fingers zoom from the corner"); await drag(Vector2(500, 330), Vector2(600, 360)); await rest(20); var r := find("ResetView"); say(r != null and r.is_visible_in_tree(), "the reset button shows once the view has moved"); await press("ResetView"); await rest(40); say(not main.strayed() and absf(main.cam.fov - w) < 1.0, "and puts the view back"); await rest(2); say(not find("ResetView").is_visible_in_tree(), "then it goes away")
	await press("CameraAngle"); await rest(2); await press("View_top"); await rest(50); await pic("top"); var v := get_viewport().get_visible_rect(); var all := true
	for q in s.poly: all = all and v.has_point(main.cam.unproject_position(Vector3(q.x, s.y, q.y)))
	say(main.view == "top" and all and (-main.cam.global_basis.z).dot(Vector3.DOWN) > 0.99, "from above the whole room is on the screen"); main.hud.close_cams(); await rest(2)
	for p: Piece in main.stage.pieces.values(): if p.info.get("kind", "") in ["armchair", "ottoman"]: var a := where(p); var from := p.position; var id: String = p.it.id; await tap(a); await rest(3); say(main.chosen != null and main.chosen.it.id == id, "a tap from above chooses the chair"); await drag(a, a + Vector2(-40, 25), 8); p = main.stage.pieces[id]; say(p.position.distance_to(from) > 0.1, "a chair can be moved from above: %.2f m" % p.position.distance_to(from)); await press("Undo"); break
	main.drop(); await rest(2)
	for p: Piece in main.stage.pieces.values(): if p.info.get("kind", "") in ["armchair", "ottoman"]: var a := where(p); finger(a, true); await rest(2); OS.delay_msec(700); await rest(2); finger(a, false); await rest(3); say(main.chosen == p, "a tap counts when the phone stutters under it"); break
	main.drop(); await press("CameraAngle"); await rest(2); await press("View_free"); await rest(60); say(main.view == "free" and main.want[0].distance_to(was[0]) < 0.01 and absf(main.want[3] - was[3]) < 0.01, "free view is where it was before"); main.hud.close_cams()
func kids(id: String) -> Array: return main.house.items.filter(func(i): return i.get("on", "") == id)
func bare() -> void: main.edit(func(): main.house.items = main.house.items.filter(func(i): return main.stage.pieces[i.id].info.get("kind", "") in ["sofa", "rug"] or i.key == "downlight")); main.past.clear(); await rest(3) # room for a whole bookcase
func neat(id: String) -> String: # everything on the shelves is inside them and touches nothing else
	var u: Piece = main.stage.pieces[id]; var l := []; var bad_ := ""
	for i in kids(id):
		var p: Piece = main.stage.pieces[i.id]; var t: Transform3D = u.transform.affine_inverse() * p.transform; var b := t * p.box; var k := Shelf.at(u, p.position + Vector3.UP * 0.02); if k < 0: bad_ += " %s is off the shelves" % i.key; continue
		var q: Dictionary = Shelf.places(u)[k]; var s := u.size; if b.position.x < q.x0 * s - 0.012 or b.end.x > q.x1 * s + 0.012 or b.end.y > (q.y + q.h) * s + 0.004: bad_ += " %s does not fit (%.2f..%.2f in %.2f..%.2f)" % [i.key, b.position.x, b.end.x, q.x0 * s, q.x1 * s]
		for o in l: if o[1].grow(-0.004).intersects(b): bad_ += " %s and %s touch" % [i.key, o[0]]
		l.append([i.key, b])
	return bad_
func shelves_part() -> void:
	await bare(); look(0); await rest(3); await press("Furniture"); await press("FittedCabinets"); await rest(3); await press("Add_bookcase"); await rest(6); main.hud.open_tab(-1); await rest(3); var id: String = main.chosen.it.id; var past: int = main.past.size(); if not find("FillTheShelves"): print("nothing to fill: ", main.chosen.it.key, Shelf.places(main.chosen)); await pic("nofill")
	await press("FillTheShelves"); await rest(2); await press("BooksAndObjects"); await rest(5); var n := kids(id).size(); say(n >= 12, "one tap fills the bookcase: %d things" % n); say(neat(id) == "", "all of it on the shelves" + neat(id)); say(main.past.size() == past + 1, "as one step"); await light(); await pic("filled"); await press("DarkAndGold"); await rest(4); say(kids(id).any(func(i): return i.get("mix") == "dark") and not kids(id).any(func(i): return i.get("mix") == "mixed"), "other colours for the books"); await press("OnlyBooks"); await rest(4); say(kids(id).all(func(i): return i.key == "books"), "or only books"); main.hud.close_pop()
	var u: Piece = main.stage.pieces[id]; main.patch(u, {"w": 2.6}); await rest(3); say(kids(id).size() >= 10 and neat(id) == "", "a wider bookcase is filled again" + neat(id)); u = main.stage.pieces[id]; var one: Dictionary = kids(id)[0]; var gap: Vector3 = u.transform.affine_inverse() * main.stage.pieces[one.id].position; var at := where(u, 0.12); await drag(at, at + Vector2(-90, 0)); u = main.stage.pieces[id]; one = kids(id)[0]; say((u.transform.affine_inverse() * main.stage.pieces[one.id].position).distance_to(gap) < 0.01 and neat(id) == "", "the books come along when it moves" + neat(id))
	await press("Undo"); main.choose(main.stage.pieces[id]); await rest(3); await press("FillTheShelves"); await rest(2); await press("EmptyTheShelves"); await rest(3); say(kids(id).is_empty(), "and it can be emptied")
func into_part() -> void: # things dragged into a bookcase
	await bare(); look(0); await rest(3); await press("Furniture"); await press("FittedCabinets"); await rest(3); await press("Add_bookcase"); await rest(6); main.hud.open_tab(-1); await rest(3); var id: String = main.chosen.it.id; var u: Piece
	await press("Decor"); await press("Objects"); await rest(3); await press("Add_books"); await rest(5); main.hud.open_tab(-1); await rest(3); var b: Piece = main.chosen; u = main.stage.pieces[id]; var pl: Dictionary = Shelf.places(u)[Shelf.places(u).size() / 2]; var to: Vector2 = main.cam.unproject_position(u.transform * Vector3((pl.x0 + pl.x1) * 0.5, pl.y + 0.12, 0.05)); await pic("books_out"); await drag(where(b), to, 14); await rest(4); say(kids(id).size() >= 8 and neat(id) == "", "books dragged onto a shelf fill the bookcase: %d rows%s" % [kids(id).size(), neat(id)]); await light(); await pic("dragged")
	await press("Undo"); say(kids(id).size() <= 1, "undo empties it"); var left: Array = main.house.items.filter(func(i): return i.key == "books"); say(left.size() == 1, "and the books are back where they were")
	await press("Decor"); await press("Objects"); await rest(3); await press("Add_vase_dot"); await rest(5); main.hud.open_tab(-1); await rest(3); b = main.chosen; var bid: String = b.it.id; pl = Shelf.places(main.stage.pieces[id])[0]; to = main.cam.unproject_position(main.stage.pieces[id].transform * Vector3((pl.x0 + pl.x1) * 0.5, pl.y + 0.12, 0.05)); await drag(where(b), to, 14); b = main.stage.pieces[bid]; say(b.it.on == id and neat(id) == "", "a vase finds room beside what is there" + neat(id)); await press("FillTheShelvesWithThese"); await rest(4); say(kids(id).size() > 8 and kids(id).all(func(i): return i.key in ["vase_dot", "books"]) and neat(id) == "", "and can be repeated on the other shelves" + neat(id)); await pic("vases")
	await press("Decor"); await press("Objects"); await rest(3); await press("Add_bust"); await rest(5); main.hud.open_tab(-1); await rest(3); b = main.chosen; bid = b.it.id; pl = Shelf.places(main.stage.pieces[id])[-1] if not Shelf.places(main.stage.pieces[id])[-1].top else Shelf.places(main.stage.pieces[id])[-3]; to = main.cam.unproject_position(main.stage.pieces[id].transform * Vector3((pl.x0 + pl.x1) * 0.5, pl.y + 0.12, 0.05)); var were := kids(id).size(); await drag(where(b), to, 14); b = main.stage.pieces[bid]; say(b.it.get("on", "") == id and b.size < 0.9 and neat(id) == "" and kids(id).size() <= were, "a tall bust is made to fit (%d%%) and what a quick fill put there makes way: %d, %d%s" % [roundi(b.size * 100), were, kids(id).size(), neat(id)]); await pic("bust")
	var none := []
	for k in ["shelf_steel", "shelf_tower", "shelf_ladder", "shelf_tall", "shelf_brass", "shelf_halo"]:
		main.add(k); await rest(3); var i: String = main.chosen.it.id; main.fill(main.chosen, {"k": "both", "mix": "soft", "seed": 5}); await rest(2)
		if kids(i).size() < 2 or neat(i): none.append(k + neat(i))
		main.remove(false)
	say(none.is_empty(), "every shelf unit can be filled " + str(none))
func colour_part() -> void:
	var none := []
	for k in Cat.items.keys() + Craft.INFO.keys():
		var it := {"key": k}
		if Craft.INFO.has(k): it.merge(Craft.INFO[k].set.duplicate(true))
		if Cat.parts(it).is_empty() and k not in ["y_lawn", "y_hedge"]: none.append(k) # grass is green, and a hedge is another plant
	say(none.is_empty(), "all %d things can have another colour %s" % [Cat.items.size() + Craft.INFO.size(), none])
	await press("Lighting"); await press("Lamps"); await rest(3); await press("Add_lamp_tripod"); await rest(5); main.hud.open_tab(-1); await rest(3); var id: String = main.chosen.it.id; await press("Colour"); await rest(2); await press_in("PartRow", "Shade"); await rest(2); await pic("shade"); var sw := main.hud.pop.find_children("C*", "Button", true, false).filter(func(b): return b.name.length() == 7); if sw: await tap(sw[12].get_global_rect().get_center())
	await rest(3); say(main.stage.pieces[id].it.has("tint3"), "the lampshade takes a colour"); await press_in("PartRow", "Light"); await rest(2); await pic("light"); await press("Daylight"); await rest(2); say(absf(main.stage.pieces[id].it.get("lamp", {}).get("k", 0) - 5500) < 1, "the light can be cooler"); await press_in("PartRow", "Stand"); await rest(2); await press("Mix"); await rest(2); await pic("mix"); var m := find("Mix_0"); var r := m.get_global_rect(); await drag(Vector2(r.position.x + 8, r.get_center().y), Vector2(r.position.x + r.size.x * 0.6, r.get_center().y)); await rest(3); say(main.stage.pieces[id].it.has("tint"), "and a colour can be mixed: " + str(main.stage.pieces[id].it.get("tint"))); await press("Original"); await rest(2); say(not main.stage.pieces[id].it.has("tint") and main.stage.pieces[id].it.has("tint3"), "its own colour comes back"); main.hud.mixing = false

func steer(yaw_deg: float, secs: float, to := "") -> void: # walk that way with the thumb held forward
	main.head = Vector2(deg_to_rad(yaw_deg), 0); var v := get_viewport().get_visible_rect().size; var a := Vector2(v.x * 0.2, v.y * 0.6); finger(a, true); await rest(1); slide(a, a + Vector2(0, -80)); var t := 0.0
	while t < secs: await get_tree().process_frame; t += minf(0.1, get_process_delta_time()); if to and at_plan("") == to: break
	finger(a + Vector2(0, -80), false); await rest(3)
func at_plan(id: String) -> String: return main._room_of(main.body.position + Vector3.UP)
func house_part() -> void:
	var st := main.stage; say(st.shell.shape.size() == 11, "eleven rooms (%d)" % st.shell.shape.size()); await press("Rooms"); await rest(3); var plan: Control = find("Plan"); await pic("rooms")
	if not plan: say(false, "the floor plan opens"); return
	await tap(plan.at("master")); await rest(4); say(st.room.id == "master" and find("Plan") == null, "a tap on the plan goes to the main bedroom (%s)" % st.room.id); await light(); await pic("master")
	say(main._room_of(main.target + Vector3.UP * 0.3) == "master", "the camera looks into it")
	for id in ["kitchen", "hall", "bath", "bed2", "study", "garage"]: await press("Rooms"); await rest(2); await tap(find("Plan").at(id)); await rest(3); say(st.room.id == id, "to the " + id); await light(); await pic("room_" + id)
	await press("Rooms"); await rest(2); await tap(find("Plan").at("kitchen")); await rest(4); var c0 := main.cam.position; say(not st.pieces.values().any(func(p): var b: AABB = p.transform * p.box; return p.visible and p.box.size.y > 1.3 and b.has_point(c0 - main.cam.global_basis.z * 0.5)), "nothing tall stands right before the camera in the kitchen"); await pic("room_kitchen")
	var firsts := {}
	for id in ["kitchen", "bath", "bed2", "study", "garage"]: await press("Rooms"); await rest(2); await tap(find("Plan").at(id)); await rest(3); await press("RoomTab"); await rest(3); firsts[id] = main.hud.kind; await pic("menu_" + id); await press("RoomTab"); await rest(1)
	say(firsts == {"kitchen": "plan", "bath": "bath", "bed2": "bed", "study": "desk", "garage": "garage"}, "the first button on the right follows the room %s" % firsts)
	await press("RoomTab"); await rest(2); await press("Rooms"); await rest(2); await tap(find("Plan").at("bed2")); await rest(4); await press("RoomTab"); await rest(3); say(main.hud.kind == "bed", "and changes with it"); await press("Decor"); await rest(2); await press("Furniture"); await rest(3); say(main.hud.kind == "bed", "the other lists begin with what belongs in the room too (%s)" % main.hud.kind); await press("Furniture"); await rest(2)
	await press("Rooms"); await rest(2); await tap(find("Plan").at("garage")); await rest(3)
	await press("CameraAngle"); await rest(2); await press("View_corner"); await rest(20); say(main.view == "corner" and Rect2(st.room.lo, st.room.hi - st.room.lo).grow(0.1).has_point(Vector2(main.eye.x, main.eye.z)), "the corner view is of this room")
	await press("View_out"); await rest(6); say(main.view == "out" and st.shell.shown.begins_with("false"), "the house from outside"); await pic("outside"); var v := get_viewport().get_visible_rect().size
	main.hud.close_cams(); var wall := Vector2.ZERO
	for i in 400: var q := Vector2(v.x * (0.12 + 0.5 * fmod(i * 0.7549, 1.0)), v.y * (0.3 + 0.5 * fmod(i * 0.5698, 1.0))); var h := main.hand.pick(main.cam.project_ray_origin(q), main.cam.project_ray_normal(q)); if h.has("key") and h.key.begins_with("outside") and main.opening_at(main.cam.project_ray_origin(q), main.cam.project_ray_normal(q)).is_empty(): wall = q; break
	await tap(wall); await rest(4); say(main.surface.begins_with("outside") and find("Drawer") != null, "a tap on the wall offers cladding (%s)" % main.surface); await pic("cladding")
	await press("Finish_boardbatten"); await rest(4); say(main.house.exterior.wall.f == "boardbatten", "new cladding"); await press_in("Drawer", "Roof"); await rest(3); await press_in("Drawer", "Hip"); await rest(4); say(main.house.exterior.roof == "hip", "a hip roof"); await press("Finish_tileroof"); await rest(3); say(main.house.exterior.roofc.f == "tileroof", "a tiled roof"); await light(); main.hud.open_tab(-1); await rest(2); await pic("outside2")
	for i in 3: await press("Undo"); await rest(3)
	say(main.house.exterior.roof == "gable" and main.house.exterior.wall.f == "cedarnat", "undo puts it all back")
	await press("Rooms"); await rest(2); await tap(find("Plan").at("living")); await rest(4); say(st.room.id == "living" and main.view == "free", "back indoors")
	await until(func(): return not st.rig.rest and not st.rig.working(), "all rooms have their light", 400); doorways()
	await press("WalkAround"); await rest(3); var gs: Dictionary = st.shell.shape.filter(func(q): return q.id == "garage")[0]; main.body.position = Vector3(gs.lo.x + 0.8, gs.y + 0.02, gs.hi.y - 0.8); main.head = Vector2(-PI * 0.25, -0.1); await rest(20); var im := await grab_("garage"); say(im > 0.12, "the garage is light when walking in it (%.2f)" % im)
	main.head = Vector2(PI * 0.5, 0.0); await rest(20); im = await grab_("garage_wall"); say(im > 0.12, "and close to its wall (%.2f)" % im); await press("Decorate"); await rest(4); await press("Rooms"); await rest(2); await tap(find("Plan").at("living")); await rest(4)
	await press("WalkAround"); await rest(4); main.body.position = Vector3(-2.2, 0.02, 2.0); await steer(180, 1.6, "hall"); say(at_plan("") == "hall", "walks through the open doorway into the hall (%s)" % at_plan("")); await pic("walk_hall")
	main.body.position = Vector3(5.3, 0.02, 3.7); await rest(3); var d: Dictionary = st.shell.doors.values().filter(func(q): return q.at.distance_to(Vector3(5.2, 0, 3.0)) < 0.4)[0]; await until(func(): return d.k > 0.95, "the door opens by itself", 8); say(d.k > 0.95, "a door opens when you come to it"); await pic("walk_door"); main.body.position.x = d.at.x; await steer(0, 1.4, "kitchen"); say(at_plan("") == "kitchen", "and you walk through it (%s)" % at_plan(""))
	main.body.position = Vector3(2.0, 0.02, -1.0); await steer(90, 1.0); await until(func(): return d.k < 0.05, "the door closes", 8); say(d.k < 0.05, "it closes behind you")
	var g: Dictionary = st.shell.doors.values().filter(func(q): return q.at.distance_to(Vector3(0, 0, -3.1)) < 0.4)[0]; var l: Dictionary = g.leaves[1]; main.body.position = g.fr * Vector3((l.x0 + l.x1) * 0.5, 0.02, 1.2); await steer(0, 2.2); say(at_plan("") == "" and main.body.position.z < -3.3, "out through the ranch slider onto the deck (%.1f)" % main.body.position.z); await pic("walk_deck")
	await steer(0, 3.4); var gy := st.world.garden.up(main.body.position.x, main.body.position.z); say(main.body.position.z < -7.0 and absf(main.body.position.y - gy) < 0.35, "onto the grass (%.2f m, the ground is at %.2f)" % [main.body.position.y, gy]); await steer(180, 0.3); await pic("walk_garden")
	await press("Decorate"); await rest(4); say(st.shell.doors.values().all(func(q): return q.k == 0.0), "every door is shut again")

## The career: take a job, furnish the room, show it, and see the stars and the board
## Quick Build: wishes, plans, a house of two floors, up the stairs and down again
func build_part() -> void:
	await press("BuildHouse"); await rest(3); say(main.hud.which == "build", "the wishes open"); await press("storeys_2"); await rest(2); await press("beds_4"); await rest(2); await pic("wishes"); await press("ShowPlans"); await rest(4)
	say(main.hud.builder.list.size() >= 4, "%d plans to choose from" % main.hud.builder.list.size()); await pic("plans"); await press("Plan_1"); await rest(2); say(main.hud.builder.one == 1, "another plan can be chosen"); await press("Upstairs"); await rest(2); await pic("upstairs"); await press("BuildThis"); await rest(3); await pic("naming"); await press("Furnished")
	await until(func(): return main.mode == "design" and not main.busy, "the new house opens", 400); await until(func(): return not main.stage.rig.working(), "the light is done", 400); await rest(4); await pic("new_house"); say(main.house.storeys.size() == 2, "it has two floors")
	var st: Dictionary = main.house.storeys[0]; var s: Dictionary = st.stairs[0]; var z := Stairs.shape(s, st.height); var t := Stairs.frame(s, z); var up := House.base(main.house, main.house.storeys[1].rooms[0].id)
	for way in [1, -1]:
		var p := t * Vector3(z.W * 0.25, 0, -0.4); var path := [t * Vector3(z.W * 0.25, 0, z.L - 0.5), t * Vector3(z.W * 0.75, 0, z.L - 0.5), t * Vector3(z.W * 0.75, 0, -0.5)]; if way < 0: p = t * Vector3(z.W * 0.75, 0, -0.5); path = [t * Vector3(z.W * 0.75, 0, z.L - 0.5), t * Vector3(z.W * 0.25, 0, z.L - 0.5), t * Vector3(z.W * 0.25, 0, -0.5)]
		var y: float = 0.0 if way > 0 else up; var high := 0.0
		for q: Vector3 in path:
			var from := Vector2(p.x, p.z); var to := Vector2(q.x, q.z); var n := ceili(from.distance_to(to) / 0.05)
			for i in n: var a := from.lerp(to, (i + 1.0) / n); var f: float = main.stage.floor_at(a, y); high = maxf(high, absf(f - y)); y = f
			p = q
		say(absf(y - (up if way > 0 else 0.0)) < 0.05, "the stairs lead %s (%.2f)" % ["up" if way > 0 else "down", y]); say(high < 0.25, "no step is higher than a leg can climb (%.2f)" % high)


## Walking must begin at once: nobody may be fetched and no shader built when the button is pressed
static func built(l := false) -> Variant:
	var n := 0; var o := []; for k in [RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_MESH, RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_SURFACE, RenderingServer.RENDERING_INFO_PIPELINE_COMPILATIONS_DRAW]: var q := RenderingServer.get_rendering_info(k); n += q; o.append(q)
	return o if l else n
func hitch_part() -> void:
	main.tests = false
	if not find("Furnished"): await press("New"); await rest(3)
	await press("Furnished"); await until(func(): return main.mode == "design" and not main.busy, "the room opens", 300); await light(); get_viewport().disable_3d = false; await rest(4)
	say(main.stage.pieces.values().all(func(p): return not p.ghostly), "nothing is left as a shadow")
	var n0: int = built(); var most := 0; var which := []
	for p: Piece in main.stage.pieces.values():
		if not p.near: continue
		var n1: int = built(); var k1: Array = built(true); p.ghost(true); most += 1; main.wake(); await get_tree().process_frame; main.wake(); await get_tree().process_frame
		if built() != n1: which.append([p.it.key, k1, built(true)])
	for p: Piece in main.stage.pieces.values(): p.ghost(false)
	say(most > 3 and built() == n0, "no shader has to be built when something is moved for the first time (%d things, %d built %s)" % [most, built() - n0, which])
	for one in ["first person", "third person"]:
		var was: int = built(); var old: Array = built(true); var longest := 0; var t := Time.get_ticks_usec(); var usual := 0
		for i in 3: await get_tree().process_frame; usual = maxi(usual, Time.get_ticks_usec() - t); t = Time.get_ticks_usec()
		if one == "first person": main.walk()
		else: main.outside_me()
		var work := Time.get_ticks_usec() - t
		for i in 5: await get_tree().process_frame; longest = maxi(longest, Time.get_ticks_usec() - t); t = Time.get_ticks_usec()
		print("%s: %d ms of work, longest picture %d ms, usually %d; %d shaders built (mesh, surface, draw: %s, then %s; the special ones are built on the side and stop nothing)" % [one, work / 1000, longest / 1000, usual / 1000, built() - was, old, built(true)]); say(work < 60000, "%s: starts at once" % one); say(built() - was <= 0, "%s: no shader has to be built" % one)

## The plan editor, with a finger
## The section: the house is dragged and turned, and the view, the sun and the ground follow
func site_part() -> void:
	await press("BuildHouse"); await press("storeys_1"); await press("beds_2"); await press("ShowPlans"); await rest(3); await press("BuildThis"); await rest(3); await press("Furnished"); await until(func(): return main.mode == "design" and not main.busy, "the new house opens", 400); fast = true; RenderingServer.render_loop_enabled = false; get_viewport().disable_3d = true
	await press("Rooms"); await rest(2); await press("Section"); await rest(4); say(main.hud.which == "section", "the section opens"); await pic("site")
	var sec: Section = main.hud.section; var w: World = main.stage.world; var h: Dictionary = main.house; say(Section.fits(h, h.site), "the house stands inside its boundary")
	var mid := func() -> Vector2: return sec.board.global_position + sec.board.at(Section.on(main.house.site, Section.middle(main.house)))
	var x0: float = h.site.x; var g0 := w.land.position; await drag(mid.call(), mid.call() + Vector2(-3000, 0), 10); await rest(4); say(main.house.site.x < x0 and Section.fits(main.house, main.house.site), "it can be dragged and stops at the boundary (%.1f to %.1f m)" % [x0, main.house.site.x]); say(absf(w.land.position.x - g0.x - (x0 - main.house.site.x)) < 0.05, "the land outside moves with it")
	var low := 1e9; var high := -1e9
	for q in [Vector2(12, 12), Vector2(-14, 9), Vector2(0, -16)]: var e := w.garden.up(q.x, q.y); low = minf(low, e); high = maxf(high, e)
	say(low > -12.0 and high < 12.0, "the ground is still under the house (%.1f to %.1f m)" % [low, high])
	var s0 := w.sun_dir("day"); await press("TurnRight"); await rest(3); await press("TurnRight"); await rest(3); await press("TurnRight"); await rest(4); say(absf(float(main.house.site.turn) - 45.0) < 0.1 and Section.fits(main.house, main.house.site), "it turns"); var s1 := w.sun_dir("day"); say(absf(rad_to_deg(Vector2(s0.x, s0.z).angle_to(Vector2(s1.x, s1.z))) + 45.0) < 0.5, "the sun comes from another side of the house (%.0f degrees)" % rad_to_deg(Vector2(s0.x, s0.z).angle_to(Vector2(s1.x, s1.z)))); await until(func(): return not main.stage.rig.working(), "the light settles", 200); await pic("site_turned")
	await press("FamilyPool"); await rest(3); say(main.house.site.pool == "family" and sec.board.pool().get_area() > 30.0, "a place for a pool"); var p0: float = main.house.site.pz; var pc := sec.board.global_position + sec.board.at(sec.board.pool().get_center()); await drag(pc, pc + Vector2(0, 30), 8); await rest(3); say(main.house.site.pz > p0, "the pool can be dragged")
	await press("VeryLarge"); await rest(3); say(main.house.site.size == "wide", "another size of section"); await press("Undo"); await rest(3); say(main.house.site.size != "wide", "undo puts it back")
	await press("FaceTheView"); await rest(4); say(absf(main.house.site.turn) < 0.01 and absf(w.sun_dir("day").x - s0.x) < 0.001, "back to the view"); await press("Done"); await rest(3); say(main.hud.which == "design" and main.aside == 0.0, "back to decorating")
func _varied(im: Image) -> bool: # is there anything on this picture?
	im = im.duplicate(); im.resize(16, 8, Image.INTERPOLATE_LANCZOS); var lo := 9.0; var hi := 0.0
	for y in 8: for x in 16: var v := im.get_pixel(x, y).v; lo = minf(lo, v); hi = maxf(hi, v)
	return hi - lo > 0.12
## Design Duel, one process for each phone (test/duel.sh starts them). The host furnishes well and hands in early; the guest does little and runs out of time. "back": the guest's game was closed in the middle and is opened again.
func duel_part(who: String) -> void:
	var du: Duel = main.hud.duel; await press("Duel"); await rest(3); say(main.hud.which == "duel", "the duel's first page"); await pic("front")
	if who == "back":
		var id: String = du.d.duels.keys()[0]; var had: int = Store.load_house("w" + id).items.size(); await press("Duel_" + id); await until(func(): return main.mode == "design" and not main.busy, "the home opens again", 300); say(main.house.items.size() == had and main.house.duel == id, "with everything in it (%d things)" % had)
	elif who == "host":
		await press("OpenRoom"); await rest(int(OS.get_environment("HP_LATE")) if OS.get_environment("HP_LATE") else 3); var code := find("RoomCode"); say(main.hud.which == "duel_room" and (du.link.up if not code else Link.addresses().is_empty() or Link.from_code(code.text) == Link.addresses()[0]), "a room with a code, until the friend is there"); await pic("room"); await until(func(): return du.link.up, "the friend is there", 90); say(du.link.pal.name == "Sam", "by name"); await press("Min_10"); await rest(2); await press("Min_5"); await rest(3); await pic("table"); await press("StartDuel")
	else:
		await until(func(): return find("Room_Kim") != null, "the friend's room appears by itself", 90); await press("Room_Kim"); await until(func(): return du.link.up and du.table.get("minutes", 0) == 5, "the choice of the host is shown", 60); await rest(3); await pic("table")
	if who != "back":
		await until(func(): return main.mode == "design" and not main.busy, "the home opens", 300); say(main.house.brief.scope.size() == 1 and main.house.has("duel"), "one room for five minutes"); var r: String = main.house.brief.scope[0]
		await until(func(): return du.left() < 1e8 or du.mine_done(), "the clock starts", 200); await rest(5); await pic("work"); print("   end ", snappedf(float(du.cur.end), 0.1), " left ", snappedf(du.left(), 0.1))
		if who == "host": main.edit(func(): Auto.new(main.house, r, main.house.brief.style, float(main.house.brief.lux), 3).furnish())
		else: await press("Furniture"); await rest(2); main.add("chair_dansk"); await rest(4); main.save_now()
	print("   items ", main.house.items.size()); FileAccess.open(out + "_going", FileAccess.WRITE).store_string("x")
	if who == "host":
		await until(func(): return du.pal.has("of"), "news of how far the friend is", 60); if "stop" in parts: await until(func(): return "out of reach" in main.hud.duel.page.chip.text, "a sleeping phone is noticed", 90); await pic("away"); await until(func(): return not "out of reach" in main.hud.duel.page.chip.text, "and noticed when it is back", 300)
		await rest(5); await press("Tracker"); await rest(3); await press("HandOver"); await rest(3); await press("HandItIn"); await until(func(): return du.mine_done(), "handed in, with pictures", 300); await rest(4); await pic("wait"); say(main.hud.which in ["duel_wait", "duel_end"], "waiting for the friend"); say(du.cur.mine.pics.size() == 3, "three pictures of the room (%d)" % du.cur.mine.pics.size())
	else: await until(func(): return du.mine_done(), "time runs out and the home is handed in by itself", 500)
	await until(func(): return du.theirs_done() and du.cur.theirs.pics.size() == 3, "the friend's home and pictures have come", 500); await rest(5); say(main.hud.which == "duel_end", "both homes are finished"); await pic("end")
	await press("SideBySide"); await rest(4); await pic("pics"); say(find("Pictures").find_children("*", "TextureRect", true, false).all(func(t): return t.size.x < 200.0 or t.texture != null and _varied(t.texture.get_image())), "side by side, both pictures there and not empty"); await press("Shot_2"); await rest(4); await pic("evening"); await press("Back"); await rest(3)
	await press("VisitMine" if who == "host" else "VisitTheirs"); await until(func(): return main.mode == "walk" and not main.busy, "walking through the host's home", 300); await until(func(): return du.other != null and du.other.visible, "the friend is there too", 300); await rest(10); main.head.x = atan2(-(du.other.position - main.cam.position).x, -(du.other.position - main.cam.position).z); await rest(5); await pic("both")
	var mark := out.path_join("../seen_going") # the WiFi drops while both stand still: what was said last is lost, and must be said again
	if who == "host": du.goal = []; du.other.visible = false; du.link._drop(); await until(func(): return du.link.up, "the line is back", 60); if await until(func(): return du.other.visible, "the friend is seen again after the WiFi dropped", 25): say(true, "the friend is seen again after the WiFi dropped")
	if who == "host": FileAccess.open(mark, FileAccess.WRITE).store_string("x")
	else: await until(func(): return FileAccess.file_exists(mark), "the other phone has looked", 120)
	var saved: Dictionary = Store.load_house("visit"); say(saved.is_empty(), "a visit is not saved as a house"); await rest(20); await press("Back"); await rest(4); say(main.hud.which == "duel_end", "back to the choice")
	await press("TheMarks"); await rest(3); for i in 6: if find("NextMark"): await press("NextMark"); await rest(4)
	await pic("marks"); var w := du.winner(); print("   winner ", w, " stars ", du.cur.mine.res.stars, " ", du.cur.theirs.res.stars); say(w == (1 if who == "host" else -1), "the better home wins"); say(du.d.record.values()[0].won == (1 if who == "host" else 0) and du.d.record.values()[0].lost == (0 if who == "host" else 1), "and it is counted once")
	var n0: int = Store.list().size(); await press("Save_theirs"); await rest(3); say(Store.list().size() == n0 + 1, "the friend's design can be kept")
	await rest(10); await press("PlayAgain"); await until(func(): return main.hud.which == "duel_room" and du.table.get("job", "") != "", "another round", 200); await rest(4); await pic("again"); await rest(60)
func plan_part() -> void:
	await press("BuildHouse"); await press("storeys_2"); await press("beds_3"); await press("ShowPlans"); await rest(3); await press("BuildThis"); await rest(3); await press("Furnished"); await until(func(): return main.mode == "design" and not main.busy, "the new house opens", 400)
	await press("Rooms"); await rest(2); await press("ChangeThePlan"); await rest(4); var arc: Architect = main.hud.architect; say(main.hud.which == "architect" and arc.side.size.x > get_viewport().get_visible_rect().size.x * 0.95, "the plan opens and fills the screen"); say(get_viewport().disable_3d, "and the house is not drawn behind it"); await pic("plan"); var real := JSON.stringify(main.house)
	var at := func(p: Vector2) -> Vector2: return arc.board.global_position + arc.board.at(p)
	var room := func(id: String) -> Dictionary: return Draft.find(Draft.rooms(arc.draft.storeys[arc.level]), id)
	var mid := func(id: String) -> Vector2:
		var big := Rect2()
		for b: Rect2 in Roof.rects(room.call(id).poly): big = b if b.get_area() > big.get_area() else big
		return big.get_center() + Vector2(0, 0.6)
	var wide := func(id: String) -> Vector2:
		var p: PackedVector2Array = room.call(id).poly; var lo := p[0]; var hi := p[0]
		for v in p: lo = lo.min(v); hi = hi.max(v)
		return hi - lo
	# the wall between the living room and the kitchen
	var a: Vector2 = wide.call("living"); var k: Vector2 = wide.call("kitchen"); var l: Dictionary = room.call("living"); var x: float = -1e9; for v in l.poly: x = maxf(x, v.x)
	if absf(x - (mid.call("kitchen") as Vector2).x) > k.x + 9.0: x = -1e9
	var y: float = -1e9; for v in l.poly: y = maxf(y, v.y)
	await drag(at.call(Vector2(x, y - 0.7)), at.call(Vector2(x + 1.0, y - 0.7)), 10); await rest(4); say(absf((wide.call("living") as Vector2).x - a.x) > 0.8, "a wall can be dragged (%.1f to %.1f m)" % [a.x, wide.call("living").x]); say(absf(wide.call("living").x + wide.call("kitchen").x - a.x - k.x) < 0.02, "the room behind it gives way"); await pic("plan_wall")
	await press("Undo"); await rest(3); say(absf(wide.call("living").x - a.x) < 0.01, "undo puts it back"); await press("Redo"); await rest(3)
	await tap(at.call(mid.call("living"))); await rest(2); say(arc.sel.get("is", "") == "room", "a tap chooses a room"); var n: int = arc.draft.storeys[0].rooms.size(); await press("Split"); await rest(3); say(arc.draft.storeys[0].rooms.size() == n + 1, "a room can be split"); say(Draft.faults(arc.draft).filter(func(f): return "no way" in f[0]).is_empty(), "with a door into the new part"); await pic("plan_split")
	await tap(at.call(mid.call("living"))); await rest(2); await press("Join"); await rest(2); await tap(at.call(mid.call("room1"))); await rest(3); say(arc.draft.storeys[0].rooms.size() == n, "and joined again")
	await tap(at.call(mid.call("living"))); await rest(2); await press("Swap"); await rest(2); var was: Vector2 = mid.call("kitchen"); await tap(at.call(was)); await rest(3); say((mid.call("living") as Vector2).distance_to(was) < 0.1, "two rooms can change places")
	var d: Dictionary = arc.draft.storeys[0].openings.filter(func(o): return o.type != "door" and House.sides(arc.draft.storeys[0], House.wall(arc.draft.storeys[0], o.wall)) == ["living"])[0]; var p := Draft._place(arc.draft.storeys[0], d); var ow := House.wall(arc.draft.storeys[0], d.wall); var u := (House.corner(arc.draft.storeys[0], ow.b) - House.corner(arc.draft.storeys[0], ow.a)).normalized()
	await drag(at.call(p), at.call(p + u * 0.4), 8); await rest(3); var q := Draft._place(arc.draft.storeys[0], House.opening(arc.draft, d.id)[1]); say(q.distance_to(p) > 0.15, "a window slides along its wall (%.2f)" % q.distance_to(p))
	# closer and further
	var z0: float = arc.board.k; var c0: Vector2 = arc.board.global_position + arc.board.size * 0.5; var under: Vector2 = arc.board.plan(arc.board.size * 0.5)
	finger(c0 - Vector2(60, 0), true, 0); await rest(2); finger(c0 + Vector2(60, 0), true, 1); await rest(2)
	for i in 10: for f in 2: var e := InputEventScreenDrag.new(); e.index = f; e.position = (c0 + Vector2((60 + i * 8) * (1 if f else -1), 0)) * scale(); Input.parse_input_event(e); await rest(1)
	finger(c0 - Vector2(132, 0), false, 0); finger(c0 + Vector2(132, 0), false, 1); await rest(4); say(arc.board.k > z0 * 1.7, "two fingers bring it closer (%.1f times)" % (arc.board.k / z0)); say((arc.board.plan(arc.board.size * 0.5) as Vector2).distance_to(under) < 0.3, "what is between them stays there"); await pic("plan_close")
	var s0: Vector2 = arc.slide; var l9 := JSON.stringify(arc.draft); await drag(c0, c0 + Vector2(50, 30), 6); await rest(2); say(arc.slide.distance_to(s0) > 30.0 or arc.draft and JSON.stringify(arc.draft) != l9, "one finger moves the paper"); await press("WholePlan"); await rest(2); say(absf(arc.board.k - z0) < z0 * 0.1, "and all of it is back")
	say(JSON.stringify(main.house) == real, "the real house has not been touched yet")
	await press("CancelPlan"); await rest(2); await press("KeepChanging"); await rest(2); say(main.hud.which == "architect", "Cancel asks first"); await press("CancelPlan"); await rest(2); await press("ThrowAway"); await rest(3); say(main.hud.which == "design" and JSON.stringify(main.house) == real and not get_viewport().disable_3d, "and leaves the house as it was"); get_viewport().disable_3d = true; main.blind = true
	# a room inside, a hallway through a room, and Confirm
	await press("Rooms"); await rest(2); await press("ChangeThePlan"); await rest(4); var st0: Dictionary = arc.draft.storeys[0]; n = st0.rooms.size(); await tap(at.call(mid.call("living"))); await rest(2); await press("AddInside"); await rest(2); await press("Kind_store"); await rest(3); print("      ", arc.sel, " ", main.hud.toast_l.get_child(0).text if main.hud.toast_l and main.hud.toast_l.get_child(0) is Label else ""); say(arc.draft.storeys[0].rooms.size() == n + 1 and arc.draft.storeys[0].rooms[-1].kind == "store", "a storage room is added inside a room"); say(Draft.faults(arc.draft).filter(func(f): return "no way" in f[0]).is_empty(), "with a door"); await pic("plan_inside")
	var runs := main.stage.rig.runs; var name_: String = arc.draft.storeys[0].rooms[-1].id; await press("ConfirmPlan"); await until(func(): return main.hud.which == "design", "back to decorating", 60); await rest(5); say(not House.room(main.house, name_).is_empty() and main.stage.shell.shape.any(func(q): return q.id == name_), "Confirm builds it"); say(main.stage.rig.runs - runs <= 1, "once (%d)" % (main.stage.rig.runs - runs)); await press("Undo"); await rest(4); say(House.room(main.house, name_).is_empty(), "one Undo takes it all back"); plans_part()
## Every hallway of every plan is pushed through what lies at its walls, and small rooms are put inside others: what comes out must be a sound house
func plans_part() -> void:
	var push := [0, 0]; var ins := [0, 0]; var why := {}
	for size in 3:
		for look in Plans.LOOKS:
			var q := Plans.ask(); q.merge({"size": size, "look": look, "beds": 2 + size}, true)
			for of in Plans.offers(q).slice(0, 2):
				var h: Dictionary = of[1]; var l := Draft.rooms(h.storeys[0]); var area := func(x: Array) -> float: return x.reduce(func(t, r): return t + absf(Draft.signed(r.poly)), 0.0)
				for r in l:
					for k in (r.poly.size() if r.kind == "hall" else 0):
						var e := Draft.side(r, k); if e.b - e.a > 2.3 or e.b - e.a < 0.85: continue
						var by := Draft.through(l, r.id, e); if by == 0.0: continue
						push[1] += 1; var o := Draft.push(l, r.id, e, by, ["n1", "n2", "n3", "n4", "n5"]); if o.is_empty(): continue
						if absf(area.call(o) - area.call(l)) > 0.1: why["push %.1f" % (area.call(o) - area.call(l))] = 1
						var c: Dictionary = h.duplicate(true); Draft.apply(c, 0, o); push[0] += 1; if c.storeys[0].rooms.size() != o.size(): why["rooms"] = 1
					if absf(Draft.signed(r.poly)) < 7.0: continue
					ins[1] += 1; var o2 := Draft.inside(l, r.id, r.poly[0], -1, "n1", "store", "Storage"); if o2.is_empty(): why[r.id] = 1; continue
					if absf(area.call(o2[0]) - area.call(l)) < 0.1: ins[0] += 1
	say(why.is_empty() and push[1] > 5 and push[0] >= push[1] * 0.5, "hallways go through rooms: %d of %d; nothing is lost %s" % [push[0], push[1], why.keys()]); say(ins[0] == ins[1] and ins[1] > 20, "a storage room fits inside %d of %d rooms" % ins)


func career_part() -> void:
	Career.d = {}; Career.wake(); await press("Career"); await rest(3); say(main.hud.which == "board" and find("Job_tess") != null, "the board shows the clients"); await pic("board"); await press("Job_tess"); await rest(3); say(main.hud.which == "brief", "the brief opens"); await pic("brief"); main.back(); await rest(2); say(main.hud.which == "board", "Back goes to the board"); await press("Job_tess"); await rest(2); await press("TakeJob")
	await until(func(): return main.mode == "design" and not main.busy, "the client's home opens", 300); say(main.house.get("job", "") == "tess", "it is the right home"); say(find("Tracker") != null and "of $5,500" in find("Tracker").text, "the money shows: " + find("Tracker").text.strip_edges()); await press("Tracker"); await rest(3); say(find("Work") != null, "the list opens"); await pic("work")
	var cut: Dictionary = main.house.split; say(absf(float(cut.room) - 5500.0) < 1.0, "all the money is for the one room"); await press("LessMoneyForThisRoom"); await rest(2); say(float(main.house.split.room) == 5300.0, "money can be moved (%s)" % main.house.split.room); await press("MoreMoneyForThisRoom"); await rest(2); await press("HandOver"); await rest(3); say(find("KeepWorking") != null, "an empty room is not shown by accident"); await press("KeepWorking"); await rest(2)
	main.edit(func(): Auto.new(main.house, "room", "sc", 0.1).furnish(); Pupil.help(main.house, main.house.brief)); await until(func(): return not main.stage.rig.working(), "the room is furnished", 200); await rest(3); if not find("Work"): await press("Tracker"); await rest(3)
	await pic("work_done"); await press("HandOver"); await rest(6); say(main.hud.which == "show" and find("Says") and find("Says").visible, "the client walks round and speaks"); say(main.hud.desk.guest and main.hud.desk.guest.visible, "and stands in the room"); await pic("show")
	await press("Skip"); await until(func(): return main.hud.which == "result", "the stars", 30); await rest(80); var st: float = main.hud.desk.last.stars; say(st >= 3.5, "good work gets good stars (%.1f)" % st); say(Career.best("tess") == st and Career.d.rep > 0.0, "the stars and the name are kept (%.1f)" % Career.d.rep); await pic("result"); await press("KeepImproving"); await rest(3); say(main.hud.which == "design" and find("Tracker") != null, "the work can go on")
	await press("WalkAround"); await rest(10); say(main.hud.desk.guest.visible, "the client lives there now"); await pic("lives"); await press("Decorate"); await rest(3); main.leave(); await until(func(): return main.hud.which == "board", "back at the board", 30); await rest(3); say(Career.board().done.size() == 1, "the job is among the finished"); await pic("board_after"); main.back(); await rest(3); say(main.hud.which == "home" and Store.list().any(func(q): return q.job), "the first screen again")
	var text: String = Store.pack(); var rep: float = Career.d.rep; Career.d = {}; DirAccess.remove_absolute(Career.PATH); DirAccess.remove_absolute(Career.PATH + ".bak"); Career.wake(); say(Career.d.rep == 0.0, "a phone without a career"); Store.unpack(text); say(Career.d.rep == rep and Career.best("tess") == st, "a backup brings it back"); Career.d = {}; Career.wake(); say(Career.d.rep == rep, "and it is written down"); say(Desk.locked({"brief": {"needs": []}}, "clock_tall") != "" and Desk.locked({}, "clock_tall") == "", "rare pieces wait for a better name, but only in the career")

## Walks through every door of houses with two storeys, both ways, and up and down the stairs. The feet have to be on the floor at the end of each way.
func feet_part() -> void:
	get_viewport().disable_3d = true; RenderingServer.render_loop_enabled = false; Engine.time_scale = 2.0
	for look in ["modern", "villa"]:
		var q := Plans.ask(); q.merge({"look": look, "size": 1, "storeys": 2, "beds": 4, "baths": 2, "garage": "attached"}, true); var h: Dictionary = Plans.offers(q)[0][1]; h.merge({"id": "feet" + look, "name": "Feet", "style": "co"}, true); h.time = "day"; h.items = []
		await main.enter(h); await until(func(): return main.mode == "design", look + " opens", 120); main.stage.rig.set_process(false); var st := main.stage; var none := []
		for m in st.shell.made: if m[0] and str(m[0].get_meta("key")).get_slice(":", 0) in ["deck", "ground", "drive", "street"] and m[0].get_meta("rooms", [""]) != [""]: none.append(m[0].get_meta("key"))
		say(none.is_empty(), "%s: the deck, the lawn and the drive do not go when a room is out of sight %s" % [look, none]); say(_edges(), "%s: the edge of the floor round the stairs faces the stairs" % look)
		var pl := Hud.Plan.new(); pl.main = main; pl.k = minf(520.0 / main.bounds().size.x, 300.0 / main.bounds().size.y); var out := []
		for s in st.shell.shape: var n := pl.named(s); if not pl.fits(s, Hud.Plan.middle(s), n[0], n[1]): out.append(n)
		pl.free(); say(out.size() <= 1, "%s: names stay inside their rooms on the map %s" % [look, out])
		Store.prefs["third"] = true; main.walk(); await rest(5); var ways := 0; var bad := []
		for l in st.shell.links:
			var fo := House.opening(main.house, l.id); if l.n.y != 0.0 or fo.is_empty(): continue
			var o: Dictionary = {}; for z in fo: if z is Dictionary and z.get("id", "") == l.id: o = z
			if o.get("type", "") != "door": continue
			var c: Vector3 = (l.c[0] + l.c[1]) * 0.5
			for way in [1.0, -1.0]:
				var a: Vector3 = c + l.n * 1.1 * way; var b: Vector3 = c - l.n * 1.1 * way; a.y = st.floor_at(Vector2(a.x, a.z), c.y); b.y = st.floor_at(Vector2(b.x, b.z), c.y); var r := await _way(a, [b]); ways += 1
				if not r[0] or absf(r[1] - b.y) > 0.02 or r[2] > 0.03: bad.append("%s %s > %s: %s, %.2f off, %.2f under the floor" % [l.id, l.a if way > 0 else l.b, l.b if way > 0 else l.a, "through" if r[0] else "stuck", r[1] - b.y, r[2]])
		for s in st.shell.steps:
			var t: Transform3D = s.inv.affine_inverse(); var p := [Vector3(s.o.w * 0.5, 0, -0.6), Vector3(s.o.w * 0.5, 0, s.o.zl + 0.45), Vector3(s.o.W - s.o.w * 0.5, 0, s.o.zl + 0.45), Vector3(s.o.W - s.o.w * 0.5, 0, s.o.zb - 0.7)].map(func(v): return t * v)
			for down in [false, true]:
				if down: p.reverse()
				p[0].y = s.o.rise if down else 0.0; var r := await _way(p[0], p.slice(1)); ways += 1; var end: float = 0.0 if down else s.o.rise; if not r[0] or absf(r[1] - end) > 0.02: bad.append("stairs %s: %s, %.2f off" % ["down" if down else "up", "through" if r[0] else "stuck", r[1] - end])
		say(ways > 20 and bad.is_empty(), "%s: %d ways through doors and over the stairs, feet on the floor %s" % [look, ways, bad])
		var up: Dictionary = st.shell.shape.filter(func(s): return s.y > 1.0)[0]; main.body.position = Vector3(up.lo.x + 0.6, up.y + 0.02, up.lo.y + 0.6); await rest(2); main.body.position += Vector3(-3.0, 0, -9.0); main.stick_v = Vector2(0, -0.01); await rest(10); say(main.body.position.y < 0.5 or main.body.position.y > up.y - 0.1, "%s: nobody hangs between two storeys (%.2f)" % [look, main.body.position.y]); main.stick_v = Vector2.ZERO; main.stage.rig.set_process(true); main.home(); await rest(5)
	Engine.time_scale = 1.0
func _way(from: Vector3, to: Array) -> Array: # [got there, height of the feet, how far under the floor on the way]
	main.body.position = from + Vector3.UP * 0.02; main.body.velocity = Vector3.ZERO; main.me.floor_y = from.y; await rest(2); var ok := true; var under := 0.0
	for p: Vector3 in to:
		var n := 0
		while n < 400:
			var d := Vector2(p.x - main.body.position.x, p.z - main.body.position.z); if d.length() < 0.15: break
			main.head.x = atan2(-d.x, -d.y); main.stick_v = Vector2(0, -1); await rest(1); n += 1; var at := main.body.position
			if to.size() == 1: for s in main.stage.shell.shape: if n > 10 and absf(s.y - from.y) < 0.1 and Geometry2D.is_point_in_polygon(Vector2(at.x, at.z), s.poly): under = maxf(under, s.y - main.me.floor_y)
		ok = ok and n < 400
	main.stick_v = Vector2.ZERO; await rest(30); return [ok, main.body.position.y - 0.02, under]
func _edges() -> bool:
	var n := 0
	for s in main.stage.shell.steps:
		var c: Vector2 = s.hole.get_center(); var H: float = s.o.rise - House.SLAB
		for m in main.stage.shell.made:
			if not m[0] or not str(m[0].get_meta("key")).begins_with("stairs:"): continue
			var a: Array = m[0].mesh.surface_get_arrays(0); var box: AABB = m[0].mesh.get_aabb(); if absf(box.position.y - H) > 0.01 or absf(box.size.y - House.SLAB) > 0.01: continue
			for i in a[Mesh.ARRAY_VERTEX].size(): var v: Vector3 = a[Mesh.ARRAY_VERTEX][i]; var d: Vector3 = a[Mesh.ARRAY_NORMAL][i]; n += 1; if Vector2(d.x, d.z).dot(c - Vector2(v.x, v.z)) < 0.1: return false
	return n > 0

## Where things may go: nothing leaves the room it is in, not even round the corners of a hall; it is a shadow until it is let go; a lock holds it; and one wall can be painted by itself.
func put_part() -> void:
	main.hud._make(Demo.whole(), "Put"); await until(func(): return main.mode == "design", "the house opens", 200); get_viewport().disable_3d = true; main.stage.rig.set_process(false); await rest(6); var st := main.stage; main.hud.open_tab(-1)
	var look_at_wall := func(w: Dictionary) -> Vector3:
		var c: Vector3 = w.a + w.u * w.len * 0.5 + Vector3.UP * 1.5; main.view = "free"; main.want = [c + w.n * 0.5, atan2(w.n.x, w.n.z), 0.05, 0.6]; main._camera(9.0); return c
	# one wall, whatever hangs or stands in front of it
	for id in ["living", "hall", "bath"]:
		main.go(id); await rest(3); await press("WallsFloorAndCeiling"); await rest(3); await press("AllWalls"); await rest(2); var bad_ := []; var many := 0; RenderingServer.render_loop_enabled = false # not drawn meanwhile: twice as fast
		for k: String in st.shell.walls.keys():
			if k.get_slice(":", 1) != id or k.ends_with(":low"): continue
			var c: Vector3 = look_at_wall.call(st.shell.walls[k]); await rest(2); await tap(main.cam.unproject_position(c)); await rest(2); var f: Dictionary = House.room(main.house, id).finish.walls; var was := f.duplicate(true); var w: String = st.shell.walls[k].wall; var paper := many % 2 == 1; many += 1
			main.hud._finish({"f": "p_botanic"} if paper else {"f": "paint", "c": "#aa3322"}); await rest(1); var now: Dictionary = House.room(main.house, id).finish.walls; var others := now.keys().filter(func(q): return q != w and JSON.stringify(now[q]) != JSON.stringify(was.get(q)))
			var want_: String = "p_botanic" if paper else "paint"; if not now.has(w) or now[w].f != want_ or not others.is_empty(): bad_.append([k, main.surface, others])
			var m: Array = st.shell.made.filter(func(q): return q[0] and q[0].get_meta("key") == k); if m.is_empty() or m[0][0].material_override != Cat.surface(now.get(w, now.all)): bad_.append([k, "looks as before"])
		RenderingServer.render_loop_enabled = true # but what is not drawn piles up in memory
		say(many > 2 and bad_.is_empty(), "%s: each of its %d walls takes a paint or a paper of its own %s" % [id, many, bad_]); main.hud.open_tab(-1); await rest(2)
	# rugs in the hall, which has six corners and more
	main.go("hall"); await rest(4); var hall: Dictionary = st.room; var no := []; var small := []
	for key in ["rug_ivory", "rug_persian", "rug_round", "rug_line"]:
		for q: Vector2 in [Vector2(-0.4, 7.4), Vector2(-0.4, 5.5), Vector2(3.0, 3.65), Vector2(-4.4, 2.6)]:
			main.house.items.append({"id": "rr", "key": key, "room": "", "pos": [0, -50, 0], "rot": 0.0}); st.sync(main.house); var p: Piece = st.pieces["rr"]; var g := main.hand.stand(p, q, 0.0, true, hall); if g.has("s"): p.resize(g.s); small.append(g.s)
			var at := Vector2(g.pos.x, g.pos.z); if g.has("none") or not Hand.fits(hall, p.box, g.rot, at, 0.0) or not Geometry2D.is_point_in_polygon(q, Hand._corners(p.box, g.rot, at, -0.05)): no.append([key, q, g])
			main.house.items.pop_back(); st.sync(main.house)
	say(no.is_empty(), "a rug lies in every part of the hall, also at the front door (%d%% to %d%% of its size) %s" % [small.min() * 100, small.max() * 100, no])
	# every kind of thing under a finger that goes all over the glass, and far past the walls
	var glass := get_viewport().get_visible_rect().size
	for id in ["living", "hall", "master"]:
		main.go(id); await rest(4); main._camera(9.0); await rest(2); var out := []; var n_ := 0; var slow := 0
		for key in ["sofa_curve", "chair_pod", "rug_ivory", "plant_palm", "art_dusk", "lamp_marble", "pend_drum", "j_robe", "k_base"]:
			if not Cat.items.has(key) and not Craft.INFO.has(key): continue
			for gx in 9: for gy in 7:
				var t0 := Time.get_ticks_usec(); main.carry(key, glass * Vector2(gx / 8.0, gy / 6.0)); slow = maxi(slow, Time.get_ticks_usec() - t0) if gx + gy else slow; if main.carried == null or main.carried_g.has("none"): continue
				n_ += 1; var p := main.carried; var g := main.carried_g; var foot_ := PackedVector2Array(); for q in [Vector2(p.box.position.x, p.box.position.z), Vector2(p.box.end.x, p.box.position.z), Vector2(p.box.end.x, p.box.end.z), Vector2(p.box.position.x, p.box.end.z)]: var v := p.transform * Vector3(q.x, 0, q.y); foot_.append(Vector2(v.x, v.z))
				if Geometry2D.clip_polygons(foot_, Geometry2D.offset_polygon(st.room.poly, 0.035)[0]).any(func(q): return absf(Draft.signed(q)) > 0.0004) or g.get("room", id) != id and g.get("room", "") != "": out.append([key, gx, gy, p.position.snappedf(0.01)])
			main.carry_end(false, Vector2.ZERO)
		say(n_ > 200 and out.is_empty(), "%s: %d places under the finger, all of them inside it %s (slowest %.1f ms)" % [id, n_, out.slice(0, 6), slow / 1000.0])
	# a shadow until it is let go
	main.go("living"); await rest(4); main._camera(9.0); await rest(2); var had: int = main.house.items.size(); main.add("chair_pod"); await rest(3); var id: String = main.chosen.it.id; var p: Piece = main.chosen; var mats := p.nodes.map(func(n): return n.material_override); say(not main._taken(p, {"pos": p.position, "rot": p.it.rot, "on": p.it.get("on", "")}), "and where nothing stands yet"); say(main.house.items.size() == had + 1 and p.home == "living", "a tap puts it in this room")
	st.rig.set_process(true); await until(func(): return main.hand.pick(main.cam.project_ray_origin(where(p)), main.cam.project_ray_normal(where(p))).get("piece") == p, "a finger finds it", 40); st.rig.set_process(false); var a := where(p)
	var z := p.position; finger(a, true); await rest(1); var last := a
	for i in 12: var q := a + Vector2(-60.0 * (i + 1), -18.0 * (i + 1)); slide(last, q); last = q; await rest(1)
	say(p.ghostly and p.nodes[0].material_override == Piece.shade and main.ring.visible, "while it is moved it is a shadow of itself"); finger(last, false); await rest(3); p = st.pieces[id]
	say(not p.ghostly and range(mats.size()).all(func(i): return p.nodes[i].material_override == mats[i]), "and itself again when let go"); say(p.position.distance_to(z) > 0.3 and p.home == "living" and Hand.fits(st.room, p.box, p.it.rot, Vector2(p.position.x, p.position.z), 0.0), "pulled far past the wall, it stops at the wall")
	# locked
	main._camera(9.0); await rest(2); await press("Lock"); await rest(3); say(p.it.get("lock", false) and find("Resize") == null or not find("Resize").is_visible_in_tree(), "the lock takes the buttons for size and place away"); z = p.position; var keep := JSON.stringify(p.it); var c := where(p)
	if get_viewport().get_visible_rect().has_point(c): await drag(c, c + Vector2(120, 30)); await rest(2)
	main.turn(0.5); main.resize_to(p, {"s": 1.5}, p.it.rot); main.patch(p, {"s": 1.4}); await rest(2); say(JSON.stringify(st.pieces[id].it) == keep and st.pieces[id].position.distance_to(z) < 0.001 and absf(p.size - 1.0) < 0.001, "and it stays as it is")
	main.save_now(); say(Store.load_house(main.house.id).items.any(func(i): return i.id == id and i.get("lock", false)), "also after the house is opened again"); await press("Unlock"); await rest(3); main.turn(0.5); await rest(2); say(JSON.stringify(st.pieces[id].it) != keep and not st.pieces[id].it.has("lock"), "unlocked, it turns again")
	# out of storage into another room
	main.choose(st.pieces[id]); main.remove(true); await rest(2); main.go("master"); await rest(4); main._camera(9.0); main.unstore(main.house.storage.size() - 1); await rest(3); say(st.pieces[id].home == "master" and Hand.fits(st.room, st.pieces[id].box, st.pieces[id].it.rot, Vector2(st.pieces[id].position.x, st.pieces[id].position.z), 0.035), "what comes out of storage goes to the room one is in")
