extends Node
# Plays the real app with made-up fingers and looks at what happened. gdx --path . res://test/play.tscn --resolution 1386x640 -- <where to put pictures> [words to choose parts]
var main: Main; var out := ""; var bad := 0; var n := 0; var parts := PackedStringArray()
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); out = a[0]; parts = a.slice(1); main = load("res://src/main.tscn").instantiate(); main.tests = true; add_child(main); main.level = 0; main._level(); get_viewport().msaa_3d = Viewport.MSAA_DISABLED; get_viewport().scaling_3d_scale = 1.0; run()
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
	var v := get_viewport(); v.disable_3d = main.mode in ["home", "loading"]; await rest(3); await RenderingServer.frame_post_draw; Glow.grab(v.get_texture().get_image()).save_png("%s/%s.png" % [out, name]); v.disable_3d = true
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
func light() -> void: await until(func(): return not main.stage.rig.working(), "the light settles", 90)

func run() -> void:
	await rest(5); say(main.mode == "home", "starts on the first screen"); await pic("home"); await press("New"); await rest(1); await pic("new")
	if not await press("Furnished"): return done()
	await rest(3); await pic("loading")
	if not await until(func(): return main.mode == "design", "the room opens", 100): return done()
	say(true, "the room opens"); get_viewport().disable_3d = true; await rest(4); await light(); await rest(10); await pic("design"); main._pace(0.0)
	if want("edit"): await edit_part()
	if want("tools"): await tools_part()
	if want("time"): await time_part()
	if want("walk"): await walk_part()
	if want("save"): await save_part()
	if want("kitchen"): await kitchen_part()
	done()
func done() -> void: print("%d checks, %d failed" % [n, bad]); get_tree().quit(1 if bad else 0)

func press_in(row: String, words: String) -> bool: # a word in one of the rows that slide sideways
	var r := find(row)
	if not r: say(false, "no row called " + row); return false
	for b in r.find_children("*", "Button", true, false):
		if b.text == words:
			if r is ScrollContainer: r.ensure_control_visible(b)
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
func kitchen_part() -> void:
	# every ready-made kitchen, in both rooms
	for room in ["living room", "kitchen"]:
		if room == "kitchen": main.leave(); await until(func(): return main.mode == "home", "back to the first screen"); await rest(2); await press("New"); await rest(1); await press("KitchenAndDining"); await rest(2); await pic("new_kitchen"); await press("Furnished"); await rest(3); if not await until(func(): return main.mode == "design", "the kitchen opens", 100): return
		if room == "kitchen": await rest(4); await light(); await rest(8); await pic("kitchen"); say(runs().size() == 5, "the kitchen comes with its five runs"); var l0: Array = Planner.check(main.stage); say(l0.is_empty(), "nothing to complain of in it %s" % [l0.map(func(q): return q.text)]); say(touching() == "", "its runs do not overlap " + touching())
		if room == "living room": main.edit(func(): main.house.items.clear()); await rest(3)
		await press("Kitchen"); await rest(4); var made := 0; if room == "kitchen": await pic("plan")
		for k in Planner.SHAPES:
			var was := JSON.stringify(main.house); await press("Plan_" + k); await rest(4)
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
func walk_part() -> void:
	await press("WalkAround"); say(main.mode == "walk", "walking starts"); await rest(20); var p := main.body.position; await pic("walk"); finger(Vector2(200, 450), true); await rest(1); slide(Vector2(200, 450), Vector2(200, 380)); await rest(25); await pic("walk2"); finger(Vector2(200, 380), false); await rest(3); say(main.body.position.distance_to(p) > 0.1, "the left thumb walks: %.2f m" % main.body.position.distance_to(p)); say(main.stick < 0 and main.stick_v == Vector2.ZERO, "lifting the thumb stops"); say(main.air.steps >= 1, "footsteps are heard: %d" % main.air.steps)
	for q in main.stage.pieces.values(): if main.can_sit(q): main.sit(q); break
	await rest(20); say(main.seat != null, "sits down"); await pic("sit"); main.back(); say(main.seat == null and main.mode == "walk", "Back stands up"); main.back(); say(main.mode == "design", "Back again returns to decorating"); await rest(3)
	await press("Photo"); await rest(3); await pic("photo"); await press("TakeThePhoto"); await rest(12); say(find("Toast") != null, "a photo is taken"); main.back(); await rest(2)
func save_part() -> void:
	main.save_now(); var a := JSON.stringify(main.house.items); var id: String = main.house.id; var b := JSON.stringify(Store.load_house(id).items); say(a.length() > 100 and str(JSON.parse_string(a)) == str(JSON.parse_string(b)), "what is saved is what is there"); var all: String = Store.pack(); await main.leave(); await rest(4); say(main.mode == "home" and find("CarryOn") != null, "the house waits on the first screen"); await pic("home2")
	Store.forget(id); say(Store.load_house(id).is_empty(), "a deleted house is gone"); say(Store.unpack(all) >= 1 and str(Store.load_house(id).get("items")) == str(JSON.parse_string(b)), "a backup brings it back"); say(Store.unpack("{}") == -1 and Store.unpack("rubbish") == -1, "a wrong file is refused")
	main.home(); await rest(3); await press("CarryOn"); await until(func(): return main.mode == "design", "it opens again", 100); say(str(JSON.parse_string(JSON.stringify(main.house.items))) == str(JSON.parse_string(b)), "with everything in its place"); await rest(8); await pic("again")
