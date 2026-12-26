class_name Main extends Node3D
## The app: which screen is showing, the camera, the fingers, and every change to the house.
const SEAT := {"sofa": 1.12, "armchair": 1.1, "dining": 1.18, "stool": 1.36}
var stage := Stage.new(); var cam := Camera3D.new(); var hand: Hand; var hud: Hud; var house := {}; var mode := "home"; var chosen: Piece; var surface := ""; var opening := ""
var past: Array[String] = []; var future: Array[String] = []; var dirty := 0.0; var touches := {}; var t0 := 0; var from := Vector2.ZERO; var drag := ""; var moved := false; var grab := {}; var gap := 0.0; var mid := Vector2.ZERO
var target := Vector3(0.6, 0.95, 0.9); var yaw := 0.0; var pitch := -0.1; var dist := 4.7; var want := [Vector3(0.6, 0.95, 0.9), 0.0, -0.1, 4.7]; var fov := 62.0
var body := CharacterBody3D.new(); var head := Vector2.ZERO; var stick := -1; var stick_from := Vector2.ZERO; var stick_v := Vector2.ZERO; var look_id := -1; var seat: Piece; var back_mode := "design"
var ring := MeshInstance3D.new(); var slow := 0.0; var quick := 0.0; var level := 3; var frames := 0; var busy := false; var tests := false; var air := Air.new()

func _ready() -> void:
	print("House Proud ", ProjectSettings.get_setting("application/config/version"), " starts")
	if "--probe" in OS.get_cmdline_args() or "--probe" in OS.get_cmdline_user_args(): var pr := Probe.new(); pr.main = self; add_child(pr)
	get_tree().auto_accept_quit = false; get_tree().quit_on_go_back = false; Engine.max_fps = 60; add_child(stage); add_child(cam); cam.near = 0.05; cam.far = 90000; cam.cull_mask = 0xfffff; stage.cam = cam; air.main = self; add_child(air); hand = Hand.new(stage); var c := CollisionShape3D.new(); var s := CapsuleShape3D.new(); s.radius = 0.24; s.height = 1.5; c.shape = s; c.position.y = 0.95; body.add_child(c); add_child(body); body.position = Vector3(0, -50, 0)
	var pm := PlaneMesh.new(); var rm := ShaderMaterial.new(); rm.shader = load("res://src/fx/ring.gdshader"); rm.render_priority = 2; ring.mesh = pm; ring.material_override = rm; ring.layers = 4; ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; ring.visible = false; add_child(ring)
	var layer := CanvasLayer.new(); add_child(layer); hud = Hud.new(); hud.main = self; layer.add_child(hud); stage.step.connect(hud.loading); stage.turning.connect(hud.fade_over); level = int(Store.prefs.quality) if int(Store.prefs.quality) >= 0 else 3; _level(); home()
func home() -> void:
	mode = "home"; drop(); get_viewport().disable_3d = true; hud.home()

func enter(h: Dictionary) -> void:
	if busy: return
	busy = true; house = h; past.clear(); future.clear(); mode = "loading"; hud.show_loading(h.name); await get_tree().process_frame; _start_view(); await stage.open(h)
	var all := maxi(1, Cat.left()); var was_packed: int = Cat.packed
	while stage.rig.last_pass < 1 or Cat.left() > 0:
		await get_tree().process_frame; hud.loading(0.62 + 0.24 * (1.0 - float(Cat.left()) / all) + 0.1 * minf(1.0, stage.rig.g.pass_count() / 4.0), "Preparing the materials. This is only slow the first time." if Cat.packed - was_packed > 3 and Cat.left() > 0 else "Working out the light")
	get_viewport().disable_3d = tests; hud.loading(0.97, "Opening the curtains")
	await _measure() # the first pictures are drawn behind the loading screen
	mode = "design"; busy = false; hud.design(); save_now()
func _start_view() -> void:
	var c: Dictionary = house.camera; want = [Vector3(c.x, c.y, c.z), c.yaw, c.pitch, c.dist] if c.has("dist") else [Vector3(0.35, 0.95, 0.75), deg_to_rad(-133), deg_to_rad(-6), 4.4]; target = want[0]; yaw = want[1]; pitch = want[2]; dist = want[3]; _camera(1.0)

# ---- changes, undo and saving
func edit(does: Callable) -> void:
	var was := JSON.stringify(house); does.call()
	if JSON.stringify(house) == was: return
	past.append(was); future.clear(); if past.size() > 80: past.pop_front()
	stage.sync(house); dirty = 0.8; hud.refresh()
# ---- windows and doors
func choose_opening(id: String) -> void: choose(null); opening = id; hud.refresh()
## The window or door under a finger: {id, t, x, y, wall}
func opening_at(o: Vector3, d: Vector3, id := "") -> Dictionary:
	var best := {}
	for w in stage.shell.walls.values():
		var k: float = w.n.dot(d); if k > -0.02: continue
		var t: float = (w.a - o).dot(w.n) / k; if t < 0 or best and t > best.t: continue
		var p: Vector3 = o + d * t - w.a; var q := Vector2(p.dot(w.u), p.y)
		for h in w.holes: if (id == "" or h.o.id == id) and (id or h.rect.grow(0.06).has_point(q)): best = {"id": h.o.id, "t": t, "x": q.x, "y": q.y, "wall": w, "rect": h.rect}
	return best
## Changes a window or door; it moves aside if it has to, and says so if it cannot
func refit(id: String, d: Dictionary, fresh := false) -> bool:
	var f := House.opening(house, id)
	if f.is_empty(): return false
	var n: Dictionary = f[1].duplicate(true); n.merge(d, true)
	if fresh: House.panes(n)
	if not House.settle(f[0], n): hud.toast("There is no room for that on this wall"); return false
	edit(func(): f[1].merge(n, true)); return true
## Another kind of window or door in the same place
func restyle(id: String, type: String, model := "") -> bool:
	var f := House.opening(house, id)
	if f.is_empty(): return false
	var o: Dictionary = f[1]; var d := {"type": type}
	if type == "door":
		d.model = model; d.sill = 0.0; if o.type != "door": d.merge({"w": 1.5 if model == "pair" else 0.86, "h": 2.05, "swing": 1, "gx": 1, "gy": 4})
		elif model == "pair" and o.w < 1.2: d.w = 1.5
		elif model != "pair" and o.w > 1.2: d.w = 0.86
	else:
		var k: Dictionary = Joinery.OPEN[type]
		if o.type == "door" or (o.sill < 0.06) != (k.sill < 0.06) and type not in ["picture", "steel"]: d.merge({"h": k.h, "sill": k.sill}); d.w = k.w if o.type == "door" else o.w
	return refit(id, d, type != "door")
func add_opening(type: String, model := "") -> void:
	var o := cam.global_position; var d := -cam.global_basis.z; var w: Dictionary = stage.shell.walls.get(surface, {}); var t := 0.0
	if w.is_empty():
		for q in stage.shell.walls.values(): if q.n.dot(d) < -0.05 and (w.is_empty() or q.n.dot(d) < w.n.dot(d)): w = q
	if w.is_empty(): return
	t = (w.a - o).dot(w.n) / minf(-0.05, d.dot(w.n)); var p: Vector3 = o + d * clampf(t, 0.0, 30.0); var st: Dictionary = house.storeys[0]; var wl := House.wall(st, w.wall); var a := House.corner(st, wl.a); var n := {"id": "o%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000], "wall": w.wall, "type": type, "at": (Vector2(p.x, p.z) - a).dot((House.corner(st, wl.b) - a).normalized()), "frame": "#f2f0ea" if type == "door" else "#1f1f1f"}
	if type == "door": n.merge({"w": 1.5 if model == "pair" else 0.86, "h": 2.05, "sill": 0.0, "model": model, "swing": 1, "gx": 1, "gy": 4})
	else: n.merge(Joinery.OPEN[type]); n.erase("name"); House.panes(n)
	if not House.settle(st, n): n.w = minf(n.w, 0.9)
	if not House.settle(st, n): hud.toast("There is no room for that on this wall. Tap another wall first."); return
	edit(func(): st.openings.append(n)); choose_opening(n.id)
func remove_opening() -> void:
	var f := House.opening(house, opening); if f.is_empty(): return
	drop(); edit(func(): f[0].openings.erase(f[1])); hud.toast("Removed. Undo brings it back.")
func undo() -> void: _swap(past, future)
func redo() -> void: _swap(future, past)
func _swap(a: Array[String], b: Array[String]) -> void:
	if a.is_empty() or busy: return
	b.append(JSON.stringify(house)); var id: String = chosen.it.id if chosen else ""; drop(); house = Store.mend(JSON.parse_string(a.pop_back())); stage.sync(house); dirty = 0.8
	if id and stage.pieces.has(id): choose(stage.pieces[id])
	hud.refresh()
func save_now() -> void:
	if house.is_empty() or mode == "home": return
	dirty = 0.0; house.camera = {"x": want[0].x, "y": want[0].y, "z": want[0].z, "yaw": want[1], "pitch": want[2], "dist": want[3]}
	if not Store.save(house): hud.toast("Could not save. Is the phone full?")
func item(id: String) -> Dictionary:
	for i in house.items: if i.id == id: return i
	return {}

# ---- choosing and changing pieces
func choose(p: Piece) -> void:
	if chosen and is_instance_valid(chosen): chosen.pick(false)
	stage.shell.mark(""); surface = ""; opening = ""; chosen = p
	if p: p.pick(true)
	hud.refresh()
func drop() -> void: choose(null)
func choose_surface(key: String) -> void: choose(null); surface = key; stage.shell.mark(key); hud.surface(key)
## A run of kitchen units with other units in it: it stays where it was, and gives way or tightens when there is no room
func units(p: Piece, list: Array, more := {}) -> bool:
	var it := p.it; var d := more.duplicate(); var pos: Array = it.pos.duplicate()
	if p.it.key != "k_island":
		var w := wall_of(p)
		if w:
			var room := hand.room_for(p, w); var space: float = room[1] - room[0]; var wide := Kitchen.total(list)
			if wide > space + 0.001: list = Kitchen.stretch(list, space); wide = Kitchen.total(list)
			if wide > space + 0.004: hud.toast("There is no more room on this wall"); return false
			var x: float = (p.position - w.a).dot(w.u); var old := Kitchen.total(it.units); var left := x - old * 0.5; var right := x + old * 0.5; var to := left + wide * 0.5
			if absf(right - room[1]) < 0.02 and absf(left - room[0]) > 0.02: to = right - wide * 0.5 # it was against something on the right
			to = clampf(to, room[0] + wide * 0.5, room[1] - wide * 0.5); var q: Vector3 = p.position + w.u * (to - x); pos = [q.x, q.y, q.z]
	d.merge({"units": list, "w": Kitchen.total(list), "pos": pos}, true); edit(func(): it.merge(d, true)); var n: Piece = stage.pieces.get(it.id)
	if n: n.place(); n.was = it.duplicate(true); if chosen != n: choose(n)
	stage.relight(true, 0.05); hud.refresh(); return true
func wall_of(p: Piece) -> Dictionary:
	for w in stage.shell.walls.values(): if w.n.dot(p.transform.basis.z) > 0.9 and absf((p.position - w.a).dot(w.n)) < 0.25 and (p.position - w.a).dot(w.u) > -0.05 and (p.position - w.a).dot(w.u) < w.len + 0.05: return w
	return {}
## The same change for one run or for the whole kitchen
func dress(d: Dictionary, only: Piece = null) -> void:
	var id: String = chosen.it.id if chosen else ""
	edit(func(): for i in house.items: if Kitchen.is_run(i.key) and (not only or i.id == only.it.id): Planner.dress(i, d))
	if id and stage.pieces.has(id) and chosen != stage.pieces[id]: choose(stage.pieces[id])
## How the kitchen looks now, for a new run to match
func kitchen_look() -> Dictionary:
	for i in house.items:
		if i.key not in ["k_base", "k_island"]: continue
		var o := {}
		for k in ["front", "knob", "metal", "tap", "tapk", "fin", "top", "splash", "app", "th"]: if i.has(k): o[k] = i[k].duplicate() if i[k] is Dictionary else i[k]
		return o
	for i in house.items: if i.key in ["k_wall", "k_tall"]: return {"front": i.front, "knob": i.knob, "metal": i.metal, "fin": i.fin.duplicate(), "app": i.app}
	return {}
## A ready-made kitchen in place of the one that is there
func lay_out(shape: String) -> bool:
	var now := kitchen_look(); var look: Dictionary = now if now else Kitchen.LOOKS.marble.d; var list: Array = Planner.plan(shape, stage.shell, look)
	if list.is_empty(): hud.toast("That shape does not fit in this room. Moving a door or a window can make space."); return false
	drop(); edit(func():
		var gone := {}
		for i in house.items: if Kitchen.is_run(i.key) or Cat.items.get(i.key, {}).get("kind", "") in ["stool", "cookware"]: gone[i.id] = 1
		house.items = house.items.filter(func(i): return not gone.has(i.id) and not gone.has(i.get("on", "")))
		for i in list: i["id"] = "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000000]; i["room"] = stage.shell.shape[0].id; house.items.append(i))
	hud.toast("%s kitchen in place. Undo brings the old one back." % Planner.SHAPES[shape]); return true
func add(key: String) -> void:
	var it := {"id": "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000], "key": key, "room": "", "pos": [0, 0, 0], "rot": 0.0}
	if Craft.INFO.has(key): it.merge(Craft.INFO[key].set.duplicate(true))
	if Kitchen.is_run(key): Planner.dress(it, kitchen_look())
	air.play("place"); var s := get_viewport().get_visible_rect().size * Vector2(0.40, 0.56); edit(func(): house.items.append(it)); var p: Piece = stage.pieces[it.id]; it.rot = snappedf(want[1], PI / 4) if hand.place_of(p) in ["floor", "rug", "top"] else 0.0; var g := put(p, s, {}); it.pos = [g.pos.x, g.pos.y, g.pos.z]; it.rot = g.rot; it["on"] = g.get("on", ""); it.room = g.get("room", ""); p.place(); p.was = it.duplicate(true); choose(p); stage.relight(true, 0.05)
	if Kitchen.is_run(key) and key != "k_island" and wall_of(p): var r := hand.room_for(p, wall_of(p)); if Kitchen.total(it.units) > r[1] - r[0] + 0.004: units(p, it.units); past.pop_back()
func patch(p: Piece, d: Dictionary) -> void:
	var it := p.it; edit(func(): it.merge(d, true)); if stage.pieces.has(it.id) and (not is_instance_valid(p) or chosen != stage.pieces[it.id]): choose(stage.pieces[it.id])
	if Craft.INFO.has(it.key) and stage.pieces.has(it.id): _tidy(stage.pieces[it.id])
func turn(by: float) -> void:
	if not chosen: return
	var p := chosen; var pl := hand.place_of(p)
	if pl in ["wall", "drop"]: return
	var old := p.transform; var r := wrapf(float(p.it.rot) + by, -PI, PI); var g := {"pos": p.position, "rot": r}
	if pl in ["floor", "rug"]: g = hand.stand(p, Vector2(p.position.x, p.position.z), r, false)
	edit(func(): _set_place(p, g, old))
func _set_place(p: Piece, g: Dictionary, old: Transform3D) -> void: # and everything standing on it
	var new := Transform3D(Basis(Vector3.UP, g.rot), g.pos); p.it.pos = [g.pos.x, g.pos.y, g.pos.z]; p.it.rot = g.rot
	if g.has("on"): p.it["on"] = g.on
	if g.has("room"): p.it.room = g.room
	for i in house.items: if i.get("on", "") == p.it.id and i.id != p.it.id: var t := new * old.affine_inverse() * Transform3D(Basis(Vector3.UP, i.rot), Vector3(i.pos[0], i.pos[1], i.pos[2])); i.pos = [t.origin.x, t.origin.y, t.origin.z]; i.rot = t.basis.get_euler().y
## Something else in the place of the chosen piece
func swap(key: String) -> void:
	if not chosen: return
	var old := chosen.it; var pl: String = chosen.info.place; var info: Dictionary = Cat.items.get(key, Craft.INFO.get(key, {}))
	if info.is_empty() or info.place != pl: add(key); return
	var i: int = house.items.find(old); if i < 0: return
	var it := {"id": old.id, "key": key, "room": old.get("room", ""), "pos": old.pos.duplicate(), "rot": old.rot}
	for k in ["on", "lamp"]: if old.has(k): it[k] = old[k]
	if Craft.INFO.has(key):
		it.merge(Craft.INFO[key].set.duplicate(true))
		for k in ["metal", "fin", "top", "front", "knob"]: if old.has(k) and it.has(k): it[k] = old[k]
	edit(func(): house.items[i] = it); choose(stage.pieces[it.id]); _tidy(chosen)
## After a change of size: back inside the walls
func _tidy(p: Piece) -> void:
	var g := {}; var pl := hand.place_of(p)
	if pl in ["wall", "drop"]:
		for w in stage.shell.walls.values(): if w.n.dot(p.transform.basis.z) > 0.9 and absf((p.position - w.a).dot(w.n)) < 0.25: g = hand.hang(p, w, p.position, pl == "drop")
	elif pl == "floor": g = hand.stand(p, Vector2(p.position.x, p.position.z), p.it.rot, false)
	elif pl == "ceil": var s := hand.room_at(Vector2(p.position.x, p.position.z)); g = {"pos": _under(p, s, p.position, p.it.rot), "rot": p.it.rot}
	if g and g.pos.distance_to(p.position) > 0.001: p.it.pos = [g.pos.x, g.pos.y, g.pos.z]; p.place(); p.was = p.it.duplicate(true); stage.relight(true, 0.05)
func _under(p: Piece, s: Dictionary, q: Vector3, rot: float) -> Vector3: return Vector3(_within(q.x, s.lo.x + Hand.half(p.box, rot, Vector2(1, 0)), s.hi.x - Hand.half(p.box, rot, Vector2(-1, 0))), s.y + s.h, _within(q.z, s.lo.y + Hand.half(p.box, rot, Vector2(0, 1)), s.hi.y - Hand.half(p.box, rot, Vector2(0, -1))))
func copy() -> void:
	if not chosen: return
	var it := chosen.it.duplicate(true); it.id = "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000]; var side := chosen.transform.basis.x * (chosen.box.size.x + 0.08); var pl := hand.place_of(chosen); var q := chosen.position + side; edit(func(): house.items.append(it)); var p: Piece = stage.pieces[it.id]; var g := {"pos": q, "rot": it.rot}
	if pl in ["floor", "rug"]: g = hand.stand(p, Vector2(q.x, q.z), it.rot, false)
	elif pl in ["wall", "drop"]:
		for w in stage.shell.walls.values(): if w.n.dot(chosen.transform.basis.z) > 0.9 and absf((q - w.a).dot(w.n)) < 0.2: g = hand.hang(p, w, q, pl == "drop")
	it.pos = [g.pos.x, g.pos.y, g.pos.z]; p.place(); p.was = it.duplicate(true); choose(p); stage.relight(true, 0.05)
func remove(keep: bool) -> void:
	if not chosen: return
	var it := chosen.it; drop(); edit(func():
		house.items.erase(it)
		if keep: it.erase("on"); house.storage.append(it))
	hud.toast("Put in storage" if keep else "Removed. Undo brings it back.")
func unstore(n: int) -> void: var it: Dictionary = house.storage[n]; edit(func(): house.storage.remove_at(n); house.items.append(it)); choose(stage.pieces.get(it.id))
func finish(key: String, fin: Dictionary, all := false) -> void:
	var a := key.split(":"); var r := House.room(house, a[1]); if r.is_empty(): return
	edit(func():
		if a[0] == "wall":
			if all: r.finish.walls = {"all": fin}
			else: r.finish.walls[a[2]] = fin
		else: r.finish[a[0]] = fin)
	surface = key; stage.shell.mark("")
func time(t: String) -> void: if t != house.time: edit(func(): house.time = t)

func _within(x: float, a: float, b: float) -> float: return clampf(x, a + 0.05, b - 0.05) if a + 0.05 < b - 0.05 else (a + b) * 0.5
## Where a piece would go for a finger at this place on the glass
func put(p: Piece, at: Vector2, g: Dictionary) -> Dictionary:
	var o := cam.project_ray_origin(at); var d := cam.project_ray_normal(at); var pl := hand.place_of(p); var rot: float = p.it.rot
	match pl:
		"floor", "rug":
			var y: float = g.get("y", 0.0); if absf(d.y) < 0.02: return {"pos": p.position, "rot": rot}
			var t := (y - o.y) / d.y; if t < 0: return {"pos": p.position, "rot": rot}
			var q: Vector3 = o + d * minf(t, 30.0) + g.get("off", Vector3.ZERO); return hand.stand(p, Vector2(q.x, q.z), rot, g.get("turn", true))
		"wall", "drop":
			var h := hand.pick(o, d, p, "wall"); var w: Dictionary = {}
			if h: w = stage.shell.walls[h.key]
			else:
				for q in stage.shell.walls.values(): if q.n.dot(d) < -0.05 and (w.is_empty() or q.n.dot(d) < w.n.dot(d)): w = q
			if w.is_empty(): return {"pos": p.position, "rot": rot}
			var t: float = (w.a - o).dot(w.n) / d.dot(w.n); var place := hand.hang(p, w, o + d * t + g.get("off", Vector3.ZERO), pl == "drop"); return place
		"ceil":
			var s := hand.room_at(Vector2(target.x, target.z)); var y: float = g.get("y", s.y + 1.7); var t := (y - o.y) / (d.y if absf(d.y) > 0.02 else 0.02); if t < 0 or t > 25: t = 3.0
			var q: Vector3 = o + d * t + g.get("off", Vector3.ZERO); return {"pos": _under(p, s, q, rot), "rot": rot, "room": s.id}
		_:
			var h := hand.pick(o, d, p, "top"); if h.is_empty(): return {"pos": p.position, "rot": rot}
			return {"pos": h.pos, "rot": rot, "on": h.piece.it.id if h.has("piece") else ""}

# ---- fingers
func _unhandled_input(e: InputEvent) -> void:
	if busy or mode not in ["design", "walk", "photo"]: return
	if e is InputEventScreenTouch:
		if e.pressed: touches[e.index] = e.position; _down(e)
		elif touches.has(e.index): _move(e.index, e.position, e.position - touches[e.index]); _up(e); touches.erase(e.index)
	elif e is InputEventScreenDrag and touches.has(e.index): var by: Vector2 = e.position - touches[e.index]; touches[e.index] = e.position; _move(e.index, e.position, by)
	elif e is InputEventMouseButton and e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]: want[3] = clampf(want[3] * (0.9 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1.1), 0.4, 16.0)
func _down(e: InputEventScreenTouch) -> void:
	if mode != "design":
		if e.position.x < get_viewport().get_visible_rect().size.x * 0.42 and stick < 0 and not seat and mode == "walk": stick = e.index; stick_from = e.position; stick_v = Vector2.ZERO
		elif look_id < 0: look_id = e.index; from = e.position; t0 = Time.get_ticks_msec(); moved = false
		return
	if touches.size() == 1:
		from = e.position; t0 = Time.get_ticks_msec(); moved = false; drag = "look"
		if chosen:
			var h := hand.pick(cam.project_ray_origin(from), cam.project_ray_normal(from))
			if h.get("piece") == chosen: drag = "piece"; var pl := hand.place_of(chosen); grab = {"y": h.pos.y, "off": chosen.position - h.pos, "old": chosen.transform, "turn": false}; if pl in ["wall"]: grab.off = chosen.position - h.pos
			if drag == "piece" and hand.place_of(chosen) == "top": grab.off = Vector3.ZERO
		elif opening:
			var ray_o := cam.project_ray_origin(from); var q := opening_at(ray_o, cam.project_ray_normal(from)); var h := hand.pick(ray_o, cam.project_ray_normal(from))
			if q.get("id") == opening and not (h.has("piece") and ray_o.distance_to(h.pos) < q.t): drag = "opening"; grab = {"from": q, "x": 0.0, "y": 0.0}
	elif touches.size() == 2:
		if drag in ["piece", "opening"] and moved: _let_go()
		drag = "two"; moved = true; var a: Array = touches.values(); gap = a[0].distance_to(a[1]); mid = (a[0] + a[1]) * 0.5
func _move(i: int, at: Vector2, by: Vector2) -> void:
	if mode != "design":
		if i == stick: stick_v = (at - stick_from).limit_length(70) / 70.0; hud.stick_show(stick_from, stick_v)
		elif i == look_id: if at.distance_to(from) > 12: moved = true
		if i == look_id and moved: head.x -= by.x * 0.0042; head.y = clampf(head.y - by.y * 0.0036, -1.3, 1.3)
		return
	if drag == "two" and touches.size() >= 2:
		var a: Array = touches.values(); var g: float = a[0].distance_to(a[1]); var m: Vector2 = (a[0] + a[1]) * 0.5
		if gap > 10: want[3] = clampf(want[3] * gap / maxf(g, 10), 0.4, 16.0)
		var k: float = 2.0 * want[3] * tan(deg_to_rad(fov) * 0.5) / get_viewport().get_visible_rect().size.y; var r := Vector3(cos(yaw), 0, -sin(yaw)); var f := Vector3(-sin(yaw), 0, -cos(yaw)); var s: Vector3 = want[0] - r * (m.x - mid.x) * k + f * (m.y - mid.y) * k; want[0] = Vector3(clampf(s.x, -9, 9), clampf(s.y, 0.2, 2.4), clampf(s.z, -9, 9)); gap = g; mid = m; return
	if not moved and at.distance_to(from) < 14: return
	if not moved:
		moved = true
		if drag in ["piece", "opening"]: hud.quiet(true)
	if drag == "piece" and chosen:
		if not grab.get("turn"): grab.turn = at.distance_to(from) > 60
		var g := put(chosen, at, grab); chosen.transform = Transform3D(Basis(Vector3.UP, g.rot), g.pos); chosen.it.rot = g.rot; grab.last = g
		for q in house.items: if q.get("on", "") == chosen.it.id: var c: Piece = stage.pieces[q.id]; c.transform = chosen.transform * grab.old.affine_inverse() * Transform3D(Basis(Vector3.UP, q.rot), Vector3(q.pos[0], q.pos[1], q.pos[2]))
	elif drag == "opening" and opening:
		var q := opening_at(cam.project_ray_origin(at), cam.project_ray_normal(at), opening)
		if q: grab.x = q.x - grab.from.x; grab.y = q.y - grab.from.y if grab.from.rect.position.y > 0.05 else 0.0
	elif drag == "look": want[1] -= by.x * 0.0052; want[2] = clampf(want[2] - by.y * 0.0044, -1.45, 0.35)
func _let_go() -> void:
	hud.quiet(false)
	if drag == "opening" and opening and grab.has("from"):
		var f := House.opening(house, opening); var g := grab; grab = {}
		if f: var wl := House.wall(f[0], f[1].wall); var a := House.corner(f[0], wl.a); var u := (House.corner(f[0], wl.b) - a).normalized(); var way := 1.0 if Vector2(g.from.wall.u.x, g.from.wall.u.z).dot(u) > 0 else -1.0; refit(opening, {"at": f[1].at + g.x * way, "sill": maxf(0.1, snappedf(f[1].sill + g.y, 0.05)) if f[1].sill > 0.05 else 0.0})
		return
	if not chosen or not grab.has("last"): return
	var p := chosen; var g: Dictionary = grab.last; var old: Transform3D = grab.old; p.it.rot = old.basis.get_euler().y; edit(func(): _set_place(p, g, old)); grab = {}; air.play("place")
func _up(e: InputEventScreenTouch) -> void:
	if mode != "design":
		if e.index == stick: stick = -1; stick_v = Vector2.ZERO; hud.stick_show(Vector2.ZERO, Vector2.ZERO)
		elif e.index == look_id:
			look_id = -1
			if not moved and mode == "walk" and Time.get_ticks_msec() - t0 < 400: _tap_walk(e.position)
		return
	if drag in ["piece", "opening"] and moved: _let_go()
	elif not moved and drag != "two" and Time.get_ticks_msec() - t0 < 450: tap(e.position)
	if touches.size() <= 1: drag = ""
	elif drag == "two": drag = "rest"
func tap(at: Vector2) -> void:
	var h := hand.pick(cam.project_ray_origin(at), cam.project_ray_normal(at))
	var q := opening_at(cam.project_ray_origin(at), cam.project_ray_normal(at))
	if q and not (h.has("piece") and cam.position.distance_to(h.pos) < q.t):
		if chosen or q.id == opening: drop()
		else: choose_opening(q.id)
		return
	if opening and not h.has("piece"): drop(); return
	if h.has("piece"): choose(h.piece)
	elif h.has("key") and not chosen: choose_surface(h.key)
	else: drop()

# ---- walking about
func walk() -> void:
	drop(); mode = "walk"; back_mode = "walk"; var s := hand.room_at(Vector2(cam.position.x, cam.position.z)); var q := Vector2(cam.position.x, cam.position.z).clamp(s.lo + Vector2(0.5, 0.5), s.hi - Vector2(0.5, 0.5)); body.position = Vector3(q.x, s.y + 0.02, q.y); head = Vector2(yaw, clampf(pitch, -0.2, 0.1)); seat = null; stage.peeking = false; stage.shell.peek(false); hud.walk(); _free_spot()
func _free_spot() -> void: # not inside a sofa
	var s := hand.room_at(Vector2(body.position.x, body.position.z)); var start := body.position
	for r in 40:
		if not body.test_move(body.transform.translated(Vector3.UP * 0.05), Vector3(0.001, 0, 0)): return
		var a := r * 2.4; var q := Vector2(start.x, start.z) + Vector2(cos(a), sin(a)) * 0.12 * r; q = q.clamp(s.lo + Vector2(0.4, 0.4), s.hi - Vector2(0.4, 0.4)); body.position = Vector3(q.x, start.y, q.y)
func _tap_walk(at: Vector2) -> void:
	var h := hand.pick(cam.project_ray_origin(at), cam.project_ray_normal(at)); var p: Piece = h.get("piece")
	if p and (p.info.get("kind", "") in ["lamp", "light"] or p.it.key == "k_wall"): var l: Dictionary = p.it.get("lamp", {}).duplicate(); l["on"] = not l.get("on", true); var it := p.it; edit(func(): it["lamp"] = l)
	elif p and can_sit(p): sit(p)
func can_sit(p: Piece) -> bool: return SEAT.has(p.info.get("kind", "")) and not p.it.key.begins_with("dine")
func sit(p: Piece) -> void: seat = p; head = Vector2(p.rotation.y + PI, -0.05); hud.walk()
func stand_up() -> void:
	if seat: var q := seat.transform * Vector3(0, 0, seat.box.end.z + 0.4); body.position = Vector3(q.x, 0.02, q.z)
	seat = null; _free_spot(); hud.walk()
func design() -> void:
	if mode == "walk" or mode == "photo" and back_mode == "walk": want = [cam.position - cam.global_basis.z * 2.0, head.x, clampf(head.y, -0.6, 0.2), 2.0]; target = want[0]; yaw = want[1]; pitch = want[2]; dist = 2.0
	body.position.y = -50; seat = null; stick = -1; look_id = -1; mode = "design"; back_mode = "design"; hud.design()
func photo() -> void:
	drop(); back_mode = mode
	if mode == "design": head = Vector2(yaw, pitch)
	mode = "photo"; hud.photo()
func shoot() -> void:
	hud.visible = false
	for i in 3: await get_tree().process_frame
	await RenderingServer.frame_post_draw; var im := Glow.grab(get_viewport().get_texture().get_image()); hud.visible = true; hud.flash(); var name := "HouseProud_%s.jpg" % Time.get_datetime_string_from_system().replace(":", "").replace("T", "_")
	hud.toast("Photo saved to your gallery" if Album.keep(im, name) else "Photo kept inside the game: the gallery refused it.")
func snapshot() -> void: # the little picture on the first screen
	var im := Glow.grab(get_viewport().get_texture().get_image())
	if not im: return
	var s := im.get_size(); var w := mini(s.x, int(s.y * 1.6)); im = im.get_region(Rect2i((s.x - w) / 2, 0, w, s.y)); im.resize(480, 300, Image.INTERPOLATE_BILINEAR); im.save_jpg("%s/%s.jpg" % [Store.DIR, house.id], 0.85)
func leave() -> void:
	if busy: return
	drop(); hud.hush(); hud.visible = false; await get_tree().process_frame; await get_tree().process_frame; await RenderingServer.frame_post_draw; snapshot(); hud.visible = true; save_now(); home()
func back() -> void: # the phone's own Back button
	if busy: return
	if hud.close_top(): return
	match mode:
		"photo":
			if back_mode == "walk": mode = "walk"; hud.walk()
			else: design()
		"walk":
			if seat: stand_up()
			else: design()
		"design":
			if chosen: drop()
			else: leave()
		"home": get_tree().quit()
func _notification(n: int) -> void:
	if n == NOTIFICATION_WM_GO_BACK_REQUEST: back()
	elif n in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_WINDOW_FOCUS_OUT, NOTIFICATION_APPLICATION_FOCUS_OUT] and is_inside_tree() and mode in ["design", "walk", "photo"]: save_now(); touches.clear(); drag = ""; stick = -1; look_id = -1; stick_v = Vector2.ZERO
	elif n == NOTIFICATION_WM_CLOSE_REQUEST: save_now(); get_tree().quit()

# ---- every picture
func _process(dt: float) -> void:
	if mode in ["design", "photo", "walk"] and not busy:
		if dirty > 0: dirty -= dt; if dirty <= 0: save_now()
		_camera(dt); _mark(); _pace(dt); hud.tick(dt)
## Puts the marker round the chosen piece, on the floor, the ceiling or the wall
func _mark() -> void:
	var on := chosen != null and is_instance_valid(chosen) and mode == "design"; ring.visible = on
	if opening and mode == "design":
		var f := House.opening(house, opening); if f.is_empty(): return
		for w in stage.shell.walls.values(): for h in w.holes: if h.o.id == opening:
			var r: Rect2 = h.rect; var g := Vector2(grab.x, grab.y) if drag == "opening" and grab.has("from") else Vector2.ZERO; var z := Vector2(r.size.x + 0.16, r.size.y + 0.16); ring.visible = true; (ring.mesh as PlaneMesh).size = z; ring.material_override.set_shader_parameter("size", z); var m := r.get_center() + g; ring.global_transform = Transform3D(Basis(w.u, Vector3.UP, w.n), w.a + w.u * m.x + Vector3.UP * m.y + w.n * 0.03) * Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3.ZERO)
		return
	if not on: return
	var b := chosen.box; var pl := hand.place_of(chosen); var flat := pl in ["wall", "drop"]; var m := 0.14 if not flat else 0.10; var s := Vector2(b.size.x + m, (b.size.y if flat else b.size.z) + m); var c := b.get_center()
	(ring.mesh as PlaneMesh).size = s; ring.material_override.set_shader_parameter("size", s)
	if hud.pop_kind == "units" and chosen.it.has("units"): # round the one unit being changed
		var sp: Dictionary = Kitchen.spans(chosen.it)[clampi(hud.unit, 0, chosen.it.units.size() - 1)]; var hi: float = chosen.it.h; var z := Vector2(sp.x1 - sp.x0 + 0.05, hi + 0.05); (ring.mesh as PlaneMesh).size = z; ring.material_override.set_shader_parameter("size", z); ring.global_transform = chosen.global_transform * Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3((sp.x0 + sp.x1) * 0.5, hi * 0.5, b.end.z + 0.02)); return
	if flat: ring.global_transform = chosen.global_transform * Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(c.x, c.y, b.position.z + 0.012))
	else: ring.global_transform = chosen.global_transform * Transform3D(Basis.IDENTITY, Vector3(c.x, b.end.y - 0.02 if pl == "ceil" else b.end.y + 0.02 if pl == "rug" else b.position.y + 0.03, c.z))
func _camera(dt: float) -> void:
	if dt < 1.0: dt = minf(dt, 0.1)
	if mode == "walk" or mode == "photo" and back_mode == "walk":
		var e: Vector3
		if seat and is_instance_valid(seat): e = seat.transform * Vector3(0, 0, 0.05); e.y = seat.position.y + SEAT[seat.info.kind]
		else:
			var v := Basis(Vector3.UP, head.x) * Vector3(stick_v.x, 0, stick_v.y) * 1.9; body.velocity = body.velocity.lerp(v, 1.0 - exp(-dt * 9.0)); body.velocity.y = 0; body.move_and_slide(); e = body.position + Vector3.UP * 1.62
		cam.position = cam.position.lerp(e, 1.0 - exp(-dt * 14.0)); cam.basis = Basis.from_euler(Vector3(head.y, head.x, 0)); cam.fov = fov + 4; stage.peeking = false; return
	if mode == "photo": want[1] = head.x; want[2] = head.y
	var k := 1.0 - exp(-dt * 16.0) if dt < 1.0 else 1.0; target = target.lerp(want[0], k); yaw = lerpf(yaw, want[1], k); pitch = lerpf(pitch, want[2], k); dist = lerpf(dist, want[3], k); var b := Basis.from_euler(Vector3(pitch, yaw, 0)); var p := target + b.z * dist; p.y = maxf(p.y, 0.12); cam.transform = Transform3D(b, p); cam.fov = fov; stage.look_at = Vector3(target.x, 1.3, target.z); var out := true
	for s in stage.shell.shape: if p.y < s.y + s.h - 0.03 and Geometry2D.is_point_in_polygon(Vector2(p.x, p.z), s.poly): out = false
	if out != stage.peeking: stage.peeking = out; stage.shell.peek(out)
## Sharpness follows what the phone can do: down soon when it struggles, up again when it has had room to spare for a while.
func _pace(dt: float) -> void:
	frames += 1; if frames < 30 or stage.rig.working() or int(Store.prefs.quality) >= 0 or tests: return
	if dt > 1.0 / 50.0: slow += dt; quick = 0.0
	else: slow = maxf(0.0, slow - dt * 0.7); quick += dt
	if slow > 1.2 and level > 0: level -= 1; _level(); slow = 0.0; quick = -6.0
	elif quick > 14.0 and level < 3: level += 1; _level(); quick = -20.0
## Times this phone behind the loading screen and starts from what it can do, instead of making it struggle first.
func _measure() -> void:
	var v := get_viewport().get_viewport_rid()
	for i in 4: await get_tree().process_frame
	if tests or int(Store.prefs.quality) >= 0: return
	RenderingServer.viewport_set_measure_render_time(v, true); var a := []
	for i in 9: var t := Time.get_ticks_usec(); await get_tree().process_frame; var g := RenderingServer.viewport_get_measured_render_time_gpu(v); a.append(g if g > 0.05 else (Time.get_ticks_usec() - t) / 1000.0)
	RenderingServer.viewport_set_measure_render_time(v, false); a = a.slice(4); a.sort(); timed = a[a.size() / 2]; var cost := [0.36, 0.55, 0.78, 1.0]; var full: float = timed / cost[level]; level = 0
	for i in 4: if full * cost[i] < 13.0: level = i
	_level(); print("one picture: %.1f ms, sharpness %d of 3" % [timed, level]); slow = 0.0; quick = 0.0; frames = 0
var timed := 0.0
func _level() -> void:
	var v := get_viewport(); v.scaling_3d_scale = [0.55, 0.7, 0.85, 1.0][level]; v.msaa_3d = Viewport.MSAA_2X if level < 2 else Viewport.MSAA_4X; Mirror.best = [320, 480, 700, 900][level]; stage.rig.quality = 0 if level < 2 else 1; RenderingServer.directional_shadow_atlas_set_size([2048, 3072, 4096, 4096][level], false)
