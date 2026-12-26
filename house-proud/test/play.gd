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
	while up and not up is ScrollContainer: up = up.get_parent()
	if up: up.ensure_control_visible(b); await rest(2) # a thumb would scroll to it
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
	if want("time"): await time_part()
	if want("walk"): await walk_part()
	if want("save"): await save_part()
	done()
func done() -> void: print("%d checks, %d failed" % [n, bad]); get_tree().quit(1 if bad else 0)

func edit_part() -> void:
	var y: float = main.want[1]; await drag(Vector2(500, 330), Vector2(620, 330)); say(absf(main.want[1] - y) > 0.3, "one finger turns the view"); await drag(Vector2(620, 330), Vector2(500, 330)); await rest(20); say(main.chosen == null, "turning the view chooses nothing")
	await press("Furniture"); await rest(4); await pic("drawer"); say(find("Drawer") != null, "the catalogue opens"); var had: int = main.house.items.size(); await press("Armchairs"); await rest(3); await press("Add_chair_pod"); await rest(6); say(main.house.items.size() == had + 1 and main.chosen != null, "a tap in the catalogue brings a chair"); var id: String = main.chosen.it.id if main.chosen else ""; await rest(10); await pic("added")
	if id:
		main.hud.open_tab(-1); await rest(3); var p: Piece = main.stage.pieces[id]; var was := p.position; var at := where(p); await drag(at, at + Vector2(-150, 40), 10); p = main.stage.pieces[id]; say(p.position.distance_to(was) > 0.3, "a finger drags it: %.2f m" % p.position.distance_to(was)); var now := p.position
		var r: float = p.it.rot; await press("TurnLeft"); say(absf(p.it.rot - r) > 0.2, "it turns"); await press("Colour"); await rest(2); await pic("colour"); main.hud.close_pop(); await press("Copy"); say(main.house.items.size() == had + 2, "copy makes another"); await press("Remove"); say(main.house.items.size() == had + 1, "remove takes it away"); await press("Undo"); say(main.house.items.size() == had + 2, "undo brings it back"); await press("Redo"); say(main.house.items.size() == had + 1, "redo takes it away again"); for i in 3: await press("Undo")
		await press("Undo"); p = main.stage.pieces.get(id); say(p != null and p.position.distance_to(was) < 0.01, "undo puts the chair back where it was: " + str(p.position.distance_to(was) if p else -1)); await press("Undo"); say(main.house.items.size() == had, "and then takes it out")
	await press("WallsFloorAndCeiling"); await rest(5); await pic("walls"); var room: Dictionary = main.house.storeys[0].rooms[0]
	if await press("Finish_grasscloth"): await rest(4); room = main.house.storeys[0].rooms[0]; say(room.finish.walls.all.f == "grasscloth", "a tap papers all the walls")
	await press("Floor"); await rest(3); if await press("Finish_oakpale"): await rest(4); room = main.house.storeys[0].rooms[0]; say(room.finish.floor.f == "oakpale", "and lays a new floor"); await pic("finished")
	main.hud.open_tab(-1); await press("Undo"); await press("Undo"); room = main.house.storeys[0].rooms[0]; say(room.finish.walls.all.f != "grasscloth" and room.finish.floor.f != "oakpale", "undo takes both back")
	var stood := inside(); say(stood == "", "nothing stands through a wall" + stood)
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
func walk_part() -> void:
	await press("WalkAround"); say(main.mode == "walk", "walking starts"); await rest(20); var p := main.body.position; await pic("walk"); finger(Vector2(200, 450), true); await rest(1); slide(Vector2(200, 450), Vector2(200, 380)); await rest(25); await pic("walk2"); finger(Vector2(200, 380), false); await rest(3); say(main.body.position.distance_to(p) > 0.1, "the left thumb walks: %.2f m" % main.body.position.distance_to(p)); say(main.stick < 0 and main.stick_v == Vector2.ZERO, "lifting the thumb stops")
	for q in main.stage.pieces.values(): if main.can_sit(q): main.sit(q); break
	await rest(20); say(main.seat != null, "sits down"); await pic("sit"); main.back(); say(main.seat == null and main.mode == "walk", "Back stands up"); main.back(); say(main.mode == "design", "Back again returns to decorating"); await rest(3)
	await press("Photo"); await rest(3); await pic("photo"); await press("TakeThePhoto"); await rest(12); say(find("Toast") != null, "a photo is taken"); main.back(); await rest(2)
func save_part() -> void:
	main.save_now(); var a := JSON.stringify(main.house.items); var id: String = main.house.id; var b := JSON.stringify(Store.load_house(id).items); say(a.length() > 100 and str(JSON.parse_string(a)) == str(JSON.parse_string(b)), "what is saved is what is there"); var all: String = Store.pack(); await main.leave(); await rest(4); say(main.mode == "home" and find("CarryOn") != null, "the house waits on the first screen"); await pic("home2")
	Store.forget(id); say(Store.load_house(id).is_empty(), "a deleted house is gone"); say(Store.unpack(all) >= 1 and str(Store.load_house(id).get("items")) == str(JSON.parse_string(b)), "a backup brings it back"); say(Store.unpack("{}") == -1 and Store.unpack("rubbish") == -1, "a wrong file is refused")
	main.home(); await rest(3); await press("CarryOn"); await until(func(): return main.mode == "design", "it opens again", 100); say(str(JSON.parse_string(JSON.stringify(main.house.items))) == str(JSON.parse_string(b)), "with everything in its place"); await rest(8); await pic("again")
