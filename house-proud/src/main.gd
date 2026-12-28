class_name Main extends Node3D
## The app: which screen is showing, the camera, the fingers, and every change to the house.
const SEAT := {"sofa": 1.12, "armchair": 1.1, "dining": 1.18, "stool": 1.36}
var stage := Stage.new(); var cam := Camera3D.new(); var hand: Hand; var hud: Hud; var house := {}; var mode := "home"; var chosen: Piece; var surface := ""; var opening := ""
var past: Array[String] = []; var future: Array[String] = []; var dirty := 0.0; var touches := {}; var held := 0.0; var from := Vector2.ZERO; var drag := ""; var moved := false; var grab := {}; var gap := 0.0; var mid := Vector2.ZERO
var target := Vector3(0.6, 0.95, 0.9); var yaw := 0.0; var pitch := -0.1; var dist := 4.7; var want := [Vector3(0.6, 0.95, 0.9), 0.0, -0.1, 4.7]; var fov := 62.0
var body := CharacterBody3D.new(); var head := Vector2.ZERO; var stick := -1; var stick_from := Vector2.ZERO; var stick_v := Vector2.ZERO; var look_id := -1; var seat: Piece; var back_mode := "design"
var ring := MeshInstance3D.new(); var busy := false; var tests := false; var blind := false; ## blind: a test that needs no pictures
var air := Air.new()

func _ready() -> void:
	print("House Proud ", ProjectSettings.get_setting("application/config/version"), " starts")
	if "--probe" in OS.get_cmdline_args() or "--probe" in OS.get_cmdline_user_args(): var pr := Probe.new(); pr.main = self; add_child(pr)
	get_tree().auto_accept_quit = false; get_tree().quit_on_go_back = false; Engine.max_fps = 60; OS.low_processor_usage_mode = true; OS.low_processor_usage_mode_sleep_usec = 1000; add_child(stage); add_child(cam); cam.near = 0.05; cam.far = 90000; cam.cull_mask = 0xfffff; stage.cam = cam; air.main = self; add_child(air); hand = Hand.new(stage); var c := CollisionShape3D.new(); var s := CapsuleShape3D.new(); s.radius = 0.24; s.height = 1.5; c.shape = s; c.position.y = 0.95; body.add_child(c); add_child(body); body.position = Vector3(0, -50, 0)
	var pm := PlaneMesh.new(); var rm := ShaderMaterial.new(); rm.shader = load("res://src/fx/ring.gdshader"); rm.render_priority = 2; ring.mesh = pm; ring.material_override = rm; ring.layers = 4; ring.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; ring.visible = false; add_child(ring); add_child(Piece.seeds())
	var layer := CanvasLayer.new(); add_child(layer); hud = Hud.new(); hud.main = self; layer.add_child(hud); stage.step.connect(hud.loading); stage.turning.connect(hud.fade_over); cool = Cool.new(self); add_child(cool); cool.set_level(int(Store.prefs.quality) if int(Store.prefs.quality) >= 0 else 2); home()
func home() -> void:
	mode = "home"; drop(); if stage: stage.rig.quiet()
	hud.desk.leave(); get_viewport().disable_3d = true
	if house.has("duel"): hud.duel.page.front()
	elif house.has("brief") and hud.which in ["design", "result", "show", "walk"]: hud.desk.board()
	else: hud.home()

func enter(h: Dictionary) -> void:
	if busy: return
	busy = true; house = h; past.clear(); future.clear(); mode = "loading"; hud.show_loading(h.name); await get_tree().process_frame; _start_view(); _meet(); await stage.open(h)
	var all := maxi(1, Cat.left()); var was_packed: int = Cat.packed
	while stage.rig.last_pass < 1 or Cat.left() > 0:
		await get_tree().process_frame; hud.loading(0.62 + 0.24 * (1.0 - float(Cat.left()) / all) + 0.1 * minf(1.0, stage.rig.g.pass_count() / 4.0), "Preparing the materials. This is only slow the first time." if Cat.packed - was_packed > 3 and Cat.left() > 0 else "Working out the light")
	get_viewport().disable_3d = tests; hud.loading(0.97, "Opening the curtains")
	await _measure(); await _rehearse() # the first pictures are drawn behind the loading screen
	mode = "design"; busy = false
	if h.has("visit"): walk(); return
	hud.design(); save_now()
	if h.get("at", "") == "garden": to_garden(13.0)
## The same house in another place: everything outside is fetched again, behind the loading screen
func move_to(k: String) -> void:
	if busy or k == house.location or not Places.ALL.has(k): return
	drop(); house.location = k; if house.get("sky", "") not in Places.skies(k): house.sky = ""
	save_now(); await enter(house); hud.toast("Your house now stands at %s." % Places.about(k)[0])
func _start_view() -> void:
	var c: Dictionary = house.camera; want = [Vector3(c.x, c.y, c.z), c.yaw, c.pitch, c.dist] if c.has("dist") else [Vector3(0.35, 0.95, 0.75), deg_to_rad(-133), deg_to_rad(-6), 4.4]; target = want[0]; yaw = want[1]; pitch = want[2]; dist = want[3]; view = "free"; home_view = want.duplicate(); free_view = []; _camera(1.0)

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
	var out := view == "out" and mode == "design"; var near := 1e9
	if out: var f := hand.pick(o, d); if f: near = o.distance_to(f.pos) + 0.6
	for w in stage.shell.walls.values():
		var k: float = w.n.dot(d); if k > -0.02 and not out or out and (k < 0.02 or not w.outer): continue
		var t: float = (w.a - o).dot(w.n) / k; if t < 0 or best and t > best.t or t > near and id == "": continue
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
	var l := _blinds(f[1]); edit(func(): f[1].merge(n, true)); if l: _refit_blinds(l, id)
	return true
## Blinds go with their window
func _blinds(o: Dictionary) -> Array:
	return house.items.filter(func(i): return i.key in Blind.FITTED and Blind.near(stage.shell, Vector3(i.pos[0], i.pos[1] + float(i.h) * 0.5, i.pos[2]), "", 0.4).get("o", {}).get("id", "") == o.id)
func _refit_blinds(l: Array, id: String) -> void:
	for i in l: for w in stage.shell.walls.values(): for h in w.holes: if h.o.id == id and w.key.get_slice(":", 1) == i.room: Blind.fit(i, {"wall": w, "rect": h.rect})
	stage.sync(house)
## Another kind of window or door in the same place
func restyle(id: String, type: String, model := "") -> bool:
	var f := House.opening(house, id)
	if f.is_empty(): return false
	var o: Dictionary = f[1]; var d := {"type": type}
	if model == "gap" and House.outer(f[0], House.wall(f[0], o.wall)): hud.toast("An open doorway needs a room on the other side"); return false
	if type == "door":
		d.model = model; d.sill = 0.0; if o.type != "door": d.merge({"w": Joinery.WIDE.get(model, 0.86), "h": 2.05, "swing": 1, "gx": 1, "gy": 4})
		elif Joinery.WIDE.get(model, 0.86) != Joinery.WIDE.get(o.get("model", ""), 0.86): d.w = Joinery.WIDE.get(model, 0.86)
	else:
		var k: Dictionary = Joinery.OPEN[type]
		if o.type == "door" or (o.sill < 0.06) != (k.sill < 0.06) and type not in ["picture", "steel"]: d.merge({"h": k.h, "sill": k.sill}); d.w = k.w if o.type == "door" else o.w
	return refit(id, d, type != "door")
func add_opening(type: String, model := "") -> void:
	var o := cam.global_position; var d := -cam.global_basis.z; var w: Dictionary = stage.shell.walls.get(surface, {}); var t := 0.0
	if w.is_empty():
		for q in stage.shell.walls.values(): if q.n.dot(d) < -0.05 and (w.is_empty() or q.n.dot(d) < w.n.dot(d)): w = q
	if w.is_empty(): return
	t = (w.a - o).dot(w.n) / minf(-0.05, d.dot(w.n)); var p: Vector3 = o + d * clampf(t, 0.0, 30.0); var st: Dictionary = House.floor_of(house, stage.room.id); var wl := House.wall(st, w.wall); var a := House.corner(st, wl.a); var n := {"id": "o%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000], "wall": w.wall, "type": type, "at": (Vector2(p.x, p.z) - a).dot((House.corner(st, wl.b) - a).normalized()), "frame": "#f2f0ea" if type == "door" else "#1f1f1f"}
	if type == "door": n.merge({"w": Joinery.WIDE.get(model, 0.86), "h": 2.05, "sill": 0.0, "model": model, "swing": 1, "gx": 1, "gy": 4})
	else: n.merge(Joinery.OPEN[type]); n.erase("name"); House.panes(n)
	if not House.settle(st, n): n.w = minf(n.w, 0.9)
	if not House.settle(st, n): hud.toast("There is no room for that on this wall. Tap another wall first."); return
	if model == "gap" and House.outer(st, wl): hud.toast("An open doorway needs a room on the other side"); return
	edit(func(): st.openings.append(n)); choose_opening(n.id)
## Takes out the wall you look at, all of it or a part, and puts something lighter there if asked
func open_wall(fill: String, whole: bool) -> void:
	var o := cam.global_position; var d := -cam.global_basis.z; var w: Dictionary = stage.shell.walls.get(surface, {})
	if w.is_empty() or w.outer:
		for q in stage.shell.walls.values(): if not q.outer and q.key.get_slice(":", 1) == stage.room.id and q.n.dot(d) < -0.05 and (w.is_empty() or w.outer or q.n.dot(d) < w.n.dot(d)): w = q
	if w.is_empty() or w.outer: hud.toast("That is an outside wall. Only a wall between two rooms can go."); return
	var t: float = (w.a - o).dot(w.n) / minf(-0.05, d.dot(w.n)); var p: Vector3 = o + d * clampf(t, 0.0, 30.0); var st: Dictionary = House.floor_of(house, stage.room.id); var at := {}
	for e in stage.room.edges: for x in e.walls: if x and x.id == w.wall: at = e
	var by := House.part(st, at, clampf((p - w.a).dot(w.u), 0.05, w.len - 0.05)) if at else [House.wall(st, w.wall), 0.5]; open_part(st, by[0], by[1], fill, whole)
func open_part(st: Dictionary, wl: Dictionary, at: float, fill := "", whole := true) -> bool:
	var r := [[]]; edit(func(): r[0] = Draft.open_up(house, st, wl, at, fill, whole)); if r[0][0]: hud.toast(r[0][0]); return false
	surface = ""; var n: Dictionary = r[0][2]
	if r[0][1]: hud.toast("%d %s hung or stood on that wall and went to storage." % [r[0][1], "piece" if r[0][1] == 1 else "pieces"])
	if mode == "design" and hud.which == "design": choose_opening(n.id)
	return true

# ---- ceilings and skylights
func _floor_no() -> int: return house.storeys.find(House.floor_of(house, stage.room.id))
func lay_garden() -> void: # a garden to start from, in the style of the house
	drop(); air.play("place"); edit(func(): Plot.new(house, house.get("style", "co"), 0.4, randi() % 1000).furnish()); stage.relight(true, 0.05); hud.open_tab(-1); hud.toast("A garden to start from. Change anything, or press Undo.")
func ceil_shape(on: bool) -> void:
	var r := House.room(house, stage.room.id); var t := Vault.roof(house, _floor_no(), r)
	if on and t.is_empty(): hud.toast("There is another floor above this room."); return
	if on and t.flat: hud.toast("This house has a flat roof. Give it a sloping one first: Walls and floors, from outside, Roof."); return
	edit(func(): r["slope"] = 1 if on else 0)
func add_sky() -> void:
	var r := House.room(house, stage.room.id); var n := _floor_no(); var st: Dictionary = house.storeys[n]; var o := cam.global_position; var d := -cam.global_basis.z; var m := Vector2(stage.room.lo + stage.room.hi) * 0.5
	if d.y > 0.1: var t: float = (stage.room.y + stage.room.h - o.y) / d.y; m = Vector2(o.x + d.x * t, o.z + d.z * t).clamp(stage.room.lo, stage.room.hi)
	var k := {"id": "s%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000], "room": r.id, "x": snappedf(m.x, 0.01), "z": snappedf(m.y, 0.01), "w": 0.9, "l": 1.4, "n": 1, "frame": "#1f1f1f"}
	if Vault.roof(house, n, r).is_empty(): hud.toast("There is another floor above this room, so no light can come in from the roof."); return
	for z in [[0.9, 1.4], [0.7, 1.0], [0.5, 0.6]]:
		k.w = z[0]; k.l = z[1]
		if Vault.settle(house, n, k): edit(func(): st.get_or_add("sky", []).append(k)); return
	hud.toast("There is no room for a skylight in this ceiling.")
func set_sky(id: String, d: Dictionary) -> void:
	var n := _floor_no(); for k: Dictionary in house.storeys[n].get("sky", []): if k.id == id:
		var m := k.duplicate(); m.merge(d, true)
		if Vault.settle(house, n, m): edit(func(): k.merge(m, true))
		else: hud.toast("It does not fit there. A skylight must stay clear of the walls and the ridge.")
		return
func drop_sky(id: String) -> void: var l: Array = house.storeys[_floor_no()].get("sky", []); edit(func(): for k in l.duplicate(): if k.id == id: l.erase(k))
func remove_opening() -> void:
	var f := House.opening(house, opening); if f.is_empty(): return
	var l := _blinds(f[1]); drop(); edit(func(): f[0].openings.erase(f[1]); for i in l: house.items.erase(i); house.storage.append(i)); hud.toast("Removed. Undo brings it back.")
func undo() -> void: _swap(past, future)
func redo() -> void: _swap(future, past)
func _swap(a: Array[String], b: Array[String]) -> void:
	if a.is_empty() or busy: return
	b.append(JSON.stringify(house)); var id: String = chosen.it.id if chosen else ""; var on := sizing; drop(); house = Store.mend(JSON.parse_string(a.pop_back())); stage.sync(house); dirty = 0.8
	if id and stage.pieces.has(id): sized_id = id; sizing = on; choose(stage.pieces[id]) # Resize stays on through an undo
	hud.refresh()
func save_now() -> void:
	if house.is_empty() or mode == "home" or house.has("visit"): return
	var h := house if laying.is_empty() else Store.mend(JSON.parse_string(laying.was)) # a kitchen that is only being tried is not saved
	dirty = 0.0; var w: Array = want if view == "free" or free_view.is_empty() else free_view; h.camera = {"x": w[0].x, "y": w[0].y, "z": w[0].z, "yaw": w[1], "pitch": w[2], "dist": w[3]}
	if not Store.save(h): hud.toast("Could not save. Is the phone full?")
func item(id: String) -> Dictionary:
	for i in house.items: if i.id == id: return i
	return {}

# ---- choosing and changing pieces
var sizing := false ## two fingers change the chosen piece, instead of zooming. Switched on in the bar at the bottom
var sized_id := ""
func choose(p: Piece) -> void:
	if chosen and is_instance_valid(chosen): chosen.pick(false)
	if not p or p.it.id != sized_id: sizing = false # a newly chosen piece is always there to be moved
	sized_id = p.it.id if p else ""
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
	var best := {}; var near := 1e9
	for w in stage.shell.walls.values():
		var x: float = (p.position - w.a).dot(w.u); var off := absf((p.position - w.a).dot(w.n)); var up: float = p.position.y - w.a.y
		if w.n.dot(p.transform.basis.z) < 0.9 or off > 0.25 or x < -0.05 or x > w.len + 0.05 or up < -0.4 or up > w.h: continue
		var far := off + maxf(0.0, maxf(-x, x - w.len)) + (0.0 if w.key.get_slice(":", 1) == p.it.get("room", "") else 0.1) # not the room next door, whose wall lies in the same line
		if far < near: near = far; best = w
	return best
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
## A ready-made kitchen: shows it at the best wall of this room, and waits until somebody says that this is the wall
var laying := {}
func lay_out(shape: String) -> bool:
	var now := kitchen_look(); var look: Dictionary = now if now else Kitchen.LOOKS.marble.d; drop(); var was := JSON.stringify(house); var poly: PackedVector2Array = stage.room.poly
	laying = {"shape": shape, "was": was, "i": 0, "opts": []}; _lay_bare(poly); stage.sync(house); laying.opts = Planner.options(shape, stage.shell, look, stage.room.id)
	if laying.opts.is_empty(): _lay_back(); laying = {}; hud.toast("That shape does not fit in the %s. Moving a door or a window can make space." % hud._room_name().to_lower()); return false
	lay_show(0); return true
func _lay_bare(poly: PackedVector2Array) -> void: # the kitchen that is in this room goes, with what stands on it
	var gone := {}
	for i in house.items: if (Kitchen.is_run(i.key) or Cat.items.get(i.key, {}).get("kind", "") in ["stool", "cookware"]) and Geometry2D.is_point_in_polygon(Vector2(i.pos[0], i.pos[2]), poly) and absf(House.level(house, i) - stage.room.y) < 0.1: gone[i.id] = 1
	house.items = house.items.filter(func(i): return not gone.has(i.id) and not gone.has(i.get("on", "")))
func _lay_back() -> void: house = Store.mend(JSON.parse_string(laying.was)); stage.sync(house)
func lay_show(n: int) -> void:
	var l: Array = laying.opts; n = posmod(n, l.size()); laying.i = n; var w: Dictionary = l[n].wall; house = Store.mend(JSON.parse_string(laying.was)); _lay_bare(stage.room.poly); laying["away"] = 0
	var foot: Array = l[n].items.filter(func(i): return i.has("units") and i.key != "k_wall").map(func(i): var hw: float = Kitchen.total(i.units) * 0.5; var z0: float = -i.d * 0.5 if i.key == "k_island" else 0.0; return PackedVector2Array([Planner._where(i, -hw, z0), Planner._where(i, hw, z0), Planner._where(i, hw, z0 + i.d), Planner._where(i, -hw, z0 + i.d)]))
	for i in house.items.duplicate(): # what stood there goes to storage
		if i.get("room", "") != stage.room.id or i.has("on") and i.on or Draft._flat(i) or House.over(house, i) > 0.9: continue
		var f := Auto.foot(i).grow(-0.04); if f.size.x <= 0.0 or f.size.y <= 0.0: continue
		var box := PackedVector2Array([f.position, Vector2(f.end.x, f.position.y), f.end, Vector2(f.position.x, f.end.y)]); if not foot.any(func(q): return Planner._hit(q, box)): continue
		for z in house.items.filter(func(z): return z == i or z.get("on", "") == i.id): house.items.erase(z); z.erase("on"); house.storage.append(z); laying.away += 1
	for i in l[n].items: var c: Dictionary = i.duplicate(true); c["id"] = "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000000]; c["room"] = stage.room.id; house.items.append(c)
	stage.sync(house); for p: Piece in stage.pieces.values(): if p.it.get("room", "") == stage.room.id and Kitchen.is_run(p.it.key): for m in p.nodes: stage.rig.flat(m, p.global_transform * p.box.get_center() + p.global_basis.z * 0.5)
	var c: Vector3 = w.a + w.u * w.len * 0.5; view = "free"; want = [Vector3(c.x, stage.room.y + 1.15, c.z) + w.n * 0.9, atan2(w.n.x, w.n.z), -0.16, 3.6]; hud.laying(n, l.size())
func lay_end(yes: bool) -> void:
	if laying.is_empty(): return
	var away: int = laying.get("away", 0)
	if not yes: _lay_back()
	else:
		past.append(laying.was); future.clear(); dirty = 0.8
		if past.size() > 80: past.pop_front()
	laying = {}; stage.relight(); hud.design(); hud.open_tab(2)
	if yes: hud.toast("The kitchen is in place. Undo brings the old one back." if away == 0 else "The kitchen is in place. %d %s stood there and went to storage." % [away, "piece" if away == 1 else "pieces"])
## Which wall is under the finger? The kitchen goes there, if it can
func _lay_tap(at: Vector2) -> void:
	var o := cam.project_ray_origin(at); var d := cam.project_ray_normal(at); var best := -1; var bd := 1e9
	for w in stage.shell.walls.values():
		if w.key.get_slice(":", 1) != stage.room.id or w.n.dot(d) > -0.02: continue
		var t: float = (w.a - o).dot(w.n) / d.dot(w.n); var x: float = (o + d * t - w.a).dot(w.u); if t < 0.0 or x < -0.05 or x > w.len + 0.05 or t > bd: continue
		bd = t; best = -2; for i in laying.opts.size(): if laying.opts[i].wall.key == w.key: best = i
	if best >= 0 and best != laying.i: lay_show(best)
	elif best == -2: hud.toast("It does not fit on that wall.")
## What is put on a wall, or stands with its back to one, makes itself narrower where a door, a window, a corner or another cupboard is in the way
const FITS := ["storage", "shelf", "dresser"]
func fit_in(p: Piece, anywhere := false) -> void: # anywhere: the player did not say where, so a wall in view that has room for all of it comes first
	var it := p.it; var kind: String = p.info.get("kind", ""); var run: bool = Kitchen.is_run(it.key) and it.key != "k_island"; var made: bool = kind == "joinery" and Craft.INFO.has(it.key); if not run and not made and not kind in FITS or it.get("on", ""): return
	var w := wall_of(p) if run or made else _behind(p); if w.is_empty(): return
	var wide: float = Kitchen.total(it.units) if run else p.box.size.x; var x: float = (p.position - w.a).dot(w.u); var low: float = p.position.y + p.box.position.y - w.a.y; var least: float = Planner.least(it.units) if run else float(Craft.INFO[it.key].lim.w[0]) if made else wide * maxf(0.7, float(p.info.get("least", 0.7)))
	var deep: float = p.box.end.z if run or made else p.box.size.z + 0.05; var l := hand.gaps(p, w, low, low + p.box.size.y, deep); var q := Hand.stretch_at(l, x, wide, least); if q.is_empty() and anywhere and (run or made) and _elsewhere(p, w, low, deep, wide): return
	if q.is_empty(): hud.toast("There is no free wall for it here. It can stand, but it is in the way."); return
	var L: float = q[1] - q[0]; var now := minf(wide, floorf(L * 100.0) / 100.0); var d := {}
	if anywhere and now < wide - 0.02 and (run or made) and _elsewhere(p, w, low, deep, wide): return
	if now < wide - 0.004:
		if run: d["units"] = Planner.squeeze(it.units, now); now = Kitchen.total(d.units); d["w"] = now
		elif made: d["w"] = now
		else: var s: float = floorf(float(it.get("s", 1.0)) * now / wide * 100.0) / 100.0; d["s"] = s
	var to := clampf(x, q[0] + now * 0.5, maxf(q[0] + now * 0.5, q[1] - now * 0.5)); if d.is_empty() and absf(to - x) < 0.004: return
	var at: Vector3 = p.position + w.u * (to - x); if d.has("s"): at -= w.n * p.box.size.z * 0.5 * (1.0 - now / wide)
	d["pos"] = [at.x, at.y, at.z]; edit(func(): it.merge(d, true)); past.pop_back(); var id: String = it.id; if stage.pieces.has(id): var n: Piece = stage.pieces[id]; n.place(); n.was = it.duplicate(true); choose(n)
	if now < wide - 0.02: hud.toast("Made to fit the wall: %.2f m wide." % now)
func _elsewhere(p: Piece, but: Dictionary, low: float, deep: float, wide: float) -> bool:
	var best := []; var near := 1e9
	for w in stage.shell.walls.values():
		if w.key == but.key or absf(w.a.y - but.a.y) > 0.3 or w.key.get_slice(":", 1) != but.key.get_slice(":", 1) or w.len < wide: continue
		var x := clampf((p.position - w.a).dot(w.u), wide * 0.5, w.len - wide * 0.5); var q := Hand.stretch_at(hand.gaps(p, w, low, low + p.box.size.y, deep), x, wide, wide); if q.is_empty() or q[1] - q[0] < wide: continue
		x = clampf(x, q[0] + wide * 0.5, q[1] - wide * 0.5); var at: Vector3 = w.a + w.u * x + w.n * 0.001; at.y = p.position.y
		if [-0.4, 0.4].any(func(k): return not cam.is_position_in_frustum(at + w.u * wide * k + Vector3.UP * p.box.size.y * 0.5)) or at.distance_to(p.position) >= near: continue
		near = at.distance_to(p.position); best = [at, atan2(w.n.x, w.n.z)]
	if best.is_empty(): return false
	var it := p.it; edit(func(): it.pos = [best[0].x, best[0].y, best[0].z]; it.rot = best[1]); past.pop_back(); var n: Piece = stage.pieces.get(it.id)
	if n: n.place(); n.was = it.duplicate(true); choose(n)
	return true
func _behind(p: Piece) -> Dictionary: # the wall a cupboard on the floor stands against
	for w in stage.shell.walls.values():
		if w.n.dot(p.global_basis.z.normalized()) < 0.99 or absf(w.a.y - p.position.y) > 0.3: continue
		var back: Vector3 = p.transform * Vector3(0, 0, p.box.position.z); var x: float = (p.position - w.a).dot(w.u); if x > -0.3 and x < w.len + 0.3 and absf((back - w.a).dot(w.n)) < 0.22: return w
	return {}
func add(key: String) -> void: # key may be a kind of something, such as y_plant~rose
	var it := {"id": "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000], "room": "", "pos": [0, 0, 0], "rot": 0.0}; it.merge(Yard.fresh(key)); key = it.key
	if Kitchen.is_run(key): Planner.dress(it, kitchen_look())
	if key in Blind.FITTED:
		var c := cam.global_position - cam.global_basis.z * 3.0; var n := Blind.near(stage.shell, c, stage.room.id)
		if n.is_empty(): hud.toast("This room has no window for it. Blinds and shutters go in a window."); return
		Blind.fit(it, n); air.play("place"); edit(func(): house.items.append(it)); choose(stage.pieces[it.id]); stage.relight(true, 0.05); return
	air.play("place"); var s := get_viewport().get_visible_rect().size * Vector2(0.40, 0.56); edit(func(): house.items.append(it)); var p: Piece = stage.pieces[it.id]; it.rot = snappedf(want[1], PI / 4) if hand.place_of(p) in ["floor", "rug", "top", "yard"] else 0.0; var g := _new_spot(p, s)
	if g.has("none"): _too_big(it); return
	if g.has("s"): it["s"] = g.s
	it.pos = [g.pos.x, g.pos.y, g.pos.z]; it.rot = g.rot; it["on"] = g.get("on", ""); it.room = g.get("room", stage.room.id if hand.place_of(p) != "yard" and not hand.outdoors else ""); p.place(); p.was = it.duplicate(true); choose(p); stage.relight(true, 0.05)
	if g.has("tight"): _narrow(p, g); p = stage.pieces[it.id]
	_small(p, g); fit_in(p, true)
## What is new goes where nothing stands yet, as near to this place on the glass as it can
func _new_spot(p: Piece, s: Vector2) -> Dictionary:
	var g := put(p, s, {"in": stage.room.id})
	if g.has("none") or hand.outdoors or not hand.place_of(p) in ["floor", "top"] or not _taken(p, g): return g
	var glass := get_viewport().get_visible_rect().size.y
	for r in [0.08, 0.16, 0.26, 0.38]: for k in 8:
		var t := put(p, s + Vector2.RIGHT.rotated(k * PI / 4) * r * glass, {"in": stage.room.id}); if not t.has("none") and not _taken(p, t): return t
	return g
func _taken(p: Piece, g: Dictionary) -> bool:
	var b: AABB = (p.frame(g.rot, g.pos) * p.box).grow(-0.02)
	for q: Piece in stage.pieces.values(): if q != p and q.home == stage.room.id and q.it.id != g.get("on", "") and hand.place_of(q) in ["floor", "top"] and (q.transform * q.box).intersects(b): return true
	return false
func _too_big(it: Dictionary) -> void: # it was just put in the house, and goes out again
	drop(); house.items.erase(it); past.pop_back(); stage.sync(house); hud.refresh(); hud.toast("There is no room for it in the %s." % hud._room_name().to_lower())
func _small(p: Piece, g: Dictionary, was := 1.0) -> void: if p.info.get("kind", "") == "rug" and g.has("s") and g.s < was - 0.005: hud.toast("Made smaller to lie flat here: %d%%." % roundi(g.s * 100))
## A piece that comes out of the catalogue under a finger. It is in the room while it is carried, and in the history only once it is let go
var carried: Piece; var carried_was := ""; var carried_g := {}
func carry(key: String, at: Vector2) -> void:
	if carried == null or not is_instance_valid(carried):
		drop(); carried_was = JSON.stringify(house); var it := {"id": "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000], "room": "", "pos": [0, -50, 0], "rot": 0.0}; it.merge(Yard.fresh(key)); key = it.key
		if Kitchen.is_run(key): Planner.dress(it, kitchen_look())
		if key in Blind.FITTED:
			var n := _window_at(at)
			if n.is_empty(): return
			Blind.fit(it, n)
		house.items.append(it); stage.sync(house); carried = stage.pieces[it.id]; carried_g = {}; carried.home = stage.room.id; carried.near = true # shown and lit as a thing of this room
		if hand.place_of(carried) in ["floor", "rug", "top"]: carried.it.rot = snappedf(want[1], PI / 4)
	var p := carried; wake()
	if key in Blind.FITTED:
		var n := _window_at(at); if n.is_empty() or absf(float(p.it.w) - n.rect.size.x) < 0.01 and absf(p.position.x - (n.wall.a + n.wall.u * n.rect.get_center().x).x) + absf(p.position.z - (n.wall.a + n.wall.u * n.rect.get_center().x).z) < 0.01: return
		var id: String = p.it.id; Blind.fit(p.it, n); stage.sync(house); carried = stage.pieces[id]; carried_g = {"pos": carried.position, "rot": carried.it.rot}; return
	var g := put(p, at, {"turn": true, "in": stage.room.id}); p.visible = not g.has("none"); carried_g = g; if g.has("none"): return
	p.ghost(true); p.resize(float(g.get("s", p.it.get("s", 1.0)))); p.transform = p.frame(g.rot, g.pos); _tight(p, g); p.it.rot = g.rot
func _window_at(at: Vector2) -> Dictionary:
	var o := cam.project_ray_origin(at); var d := cam.project_ray_normal(at); var best := {}; var bd := 1e9
	for w in stage.shell.walls.values():
		if w.n.dot(d) > -0.05 or w.key.get_slice(":", 1) != stage.room.id: continue
		var t: float = (w.a - o).dot(w.n) / d.dot(w.n); if t < 0.0: continue
		var n := Blind.near(stage.shell, o + d * t, w.key.get_slice(":", 1), 1.2); if n and n.wall.key == w.key and t < bd: bd = t; best = n
	return best
func carry_hide() -> void: if carried and is_instance_valid(carried): carried.visible = false; wake()
func carry_end(out: bool, _at: Vector2) -> void:
	if carried == null or not is_instance_valid(carried): carried = null; if out: hud.toast("Let go over a window: blinds and shutters sit in one.")
	if carried == null: return
	var it := carried.it; var g := carried_g; carried.ghost(false); carried = null; if out and g.has("none"): hud.toast("There is no room for it in the %s." % hud._room_name().to_lower()); g = {}
	if not out or g.is_empty(): house.items.erase(it); stage.sync(house); stage.relight(true, 0.05); return
	it.pos = [g.pos.x, g.pos.y, g.pos.z]; it.rot = g.rot; it["on"] = g.get("on", ""); if g.has("room"): it.room = g.room
	if g.has("s"): it["s"] = floorf(float(g.s) * 100) / 100
	past.append(carried_was); future.clear(); if past.size() > 80: past.pop_front()
	stage.sync(house); dirty = 0.8; hud.refresh(); air.play("place"); var p: Piece = stage.pieces[it.id]; choose(p); stage.relight(true, 0.05)
	if g.has("tight"): _narrow(p, g); p = stage.pieces[it.id]
	_small(p, g); fit_in(p)
	if not g.has("bay") or not stage.pieces.has(it.id): return
	if it.key in ["books", "books_set"]: _shelved(stage.pieces[it.id], g)
	elif stage.pieces.has(g.on): _make_way(stage.pieces[it.id], stage.pieces[g.on])
func patch(p: Piece, d: Dictionary) -> void:
	if p.it.get("lock", false) and ["w", "h", "d", "s"].any(func(k): return d.has(k)): _is_locked(); return
	var it := p.it; if d.get("hem", "") == "sill": var n := Blind.near(stage.shell, p.position + Vector3.UP * 1.2, "", 1.2); d["up"] = snappedf(clampf(n.rect.position.y - 0.1, 0.0, 1.6), 0.01) if n else 0.85
	edit(func(): it.merge(d, true)); if stage.pieces.has(it.id) and (not is_instance_valid(p) or chosen != stage.pieces[it.id]): choose(stage.pieces[it.id])
	if Craft.INFO.has(it.key) and stage.pieces.has(it.id): _tidy(stage.pieces[it.id])
	if it.has("fill") and it.fill is Dictionary and ["w", "h", "d", "lay", "s"].any(func(k): return d.has(k)): _refill(it.id)
func turn(by: float) -> void:
	if not chosen: return
	var p := chosen; var pl := hand.place_of(p); if p.it.get("lock", false): _is_locked(); return
	if pl in ["wall", "drop"]: return
	var old := p.transform; var r := wrapf(float(p.it.rot) + by, -PI, PI); var g := {"pos": p.position, "rot": r}
	if pl in ["floor", "rug"]: g = hand.stand(p, Vector2(p.position.x, p.position.z), r, false)
	if g.has("none"): hud.toast("There is no room to turn it here."); return
	edit(func(): _set_place(p, g, old))
## A locked piece stays where it is, as it is
func lock(on: bool) -> void:
	if not chosen: return
	var it := chosen.it; edit(func():
		it.erase("lock")
		if on:
			it["lock"] = true
			if it.get("fill") is bool: it.erase("fill"))
	sizing = false; var p: Piece = stage.pieces.get(it.id); if chosen != p: choose(p)
	hud.toast("Locked: it cannot be moved, turned or resized." if on else "Unlocked. You can move it again.")
func _is_locked() -> void: hud.toast("This is locked. Tap the lock in the bar to move or resize it.")
func _set_place(p: Piece, g: Dictionary, old: Transform3D, grown := 1.0) -> void: # and everything standing on it
	p.it.erase("fill") if p.it.get("fill") is bool else null
	if g.has("s") and absf(float(g.s) - float(p.it.get("s", 1.0))) > 0.001: p.it["s"] = floorf(float(g.s) * 100) / 100
	var new := Transform3D(Basis(Vector3.UP, g.rot).scaled_local(Vector3.ONE * grown), g.pos); p.it.pos = [g.pos.x, g.pos.y, g.pos.z]; p.it.rot = g.rot
	if p.it.key in Blind.FITTED: var n := Blind.near(stage.shell, g.pos + Vector3.UP * float(p.it.h) * 0.5); if n: Blind.fit(p.it, n)
	if g.has("on"): p.it["on"] = g.on
	if g.has("room"): p.it.room = g.room
	for i in house.items: if i.get("on", "") == p.it.id and i.id != p.it.id: var t := new * old.affine_inverse() * Transform3D(Basis(Vector3.UP, i.rot), Vector3(i.pos[0], i.pos[1], i.pos[2])); i.pos = [t.origin.x, t.origin.y, t.origin.z]; i.rot = t.basis.orthonormalized().get_euler().y
## Something else in the place of the chosen piece
func swap(key: String) -> void:
	var whole := key; key = key.get_slice("~", 0)
	if not chosen: return
	if chosen.it.get("lock", false): _is_locked(); return
	if chosen.it.get("keep", false): hud.toast("This has to stay. The client asked for it."); return
	var old := chosen.it; var pl: String = chosen.info.place; var info: Dictionary = Cat.items.get(key, Craft.INFO.get(key, {}))
	if info.is_empty() or info.place != pl: add(key); return
	var i: int = house.items.find(old); if i < 0: return
	var it := {"id": old.id, "key": key, "room": old.get("room", ""), "pos": old.pos.duplicate(), "rot": old.rot}
	for k in ["on", "lamp"]: if old.has(k): it[k] = old[k]
	if Craft.INFO.has(key):
		it.merge(Yard.fresh(whole))
		for k in ["metal", "fin", "top", "front", "knob"]: if old.has(k) and it.has(k): it[k] = old[k]
	edit(func(): house.items[i] = it); choose(stage.pieces[it.id]); _tidy(chosen)
## After a change of size: back inside the walls
func _tidy(p: Piece) -> void:
	var g := {}; var pl := hand.place_of(p)
	if pl in ["wall", "drop"]:
		for w in stage.shell.walls.values(): if w.n.dot(p.transform.basis.z) > 0.9 and absf((p.position - w.a).dot(w.n)) < 0.25 and _along(w, p.position) and w.key.get_slice(":", 1) == hand.home_of(p).id: g = hand.hang(p, w, p.position, pl == "drop")
	elif pl == "floor": g = hand.stand(p, Vector2(p.position.x, p.position.z), p.it.rot, false)
	elif pl == "ceil": g = {"pos": _under(p, hand.home_of(p), p.position, p.it.rot), "rot": p.it.rot}
	if g and not g.has("none") and g.pos.distance_to(p.position) > 0.001: p.it.pos = [g.pos.x, g.pos.y, g.pos.z]; p.place(); p.was = p.it.duplicate(true); stage.relight(true, 0.05)
## Is a place in front of this wall, and not of the next one in line with it or of the one upstairs?
func _along(w: Dictionary, q: Vector3) -> bool: var x: float = (q - w.a).dot(w.u); return x > -0.02 and x < w.len + 0.02 and q.y > w.a.y - 0.1 and q.y < w.a.y + w.h + 0.1
func _under(p: Piece, s: Dictionary, q: Vector3, rot: float) -> Vector3:
	var f := Hand.room_in(s, p.box, rot, Vector2(q.x, q.z), 0.05); if f: return Vector3(f.at.x, stage.shell.over(s, f.at), f.at.y)
	var o := Vector3(_within(q.x, s.lo.x + Hand.half(p.box, rot, Vector2(1, 0)), s.hi.x - Hand.half(p.box, rot, Vector2(-1, 0))), 0.0, _within(q.z, s.lo.y + Hand.half(p.box, rot, Vector2(0, 1)), s.hi.y - Hand.half(p.box, rot, Vector2(0, -1)))); o.y = stage.shell.over(s, Vector2(o.x, o.z)); return o
func copy() -> void:
	if not chosen: return
	var it := chosen.it.duplicate(true); it.erase("lock"); var in_ := hand.home_of(chosen); it.id = "i%d_%d" % [int(Time.get_unix_time_from_system() * 1000) % 100000000, randi() % 1000]; var side := chosen.transform.basis.x * (chosen.box.size.x + 0.08); var pl := hand.place_of(chosen); var q := chosen.position + side; edit(func(): house.items.append(it)); var p: Piece = stage.pieces[it.id]; var g := {"pos": q, "rot": it.rot}
	if pl in ["floor", "rug"]: g = hand.stand(p, Vector2(q.x, q.z), it.rot, false, in_)
	elif pl == "ceil": g.pos = _under(p, in_, q, it.rot)
	elif pl == "top":
		var f := Hand.room_in(in_, p.box, it.rot, Vector2(q.x, q.z), 0.0)
		if f and chosen.home and not hand.outdoors: g.pos = Vector3(f.at.x, q.y, f.at.y)
	elif pl in ["wall", "drop"]:
		for w in stage.shell.walls.values(): if w.key.get_slice(":", 1) == in_.id and w.n.dot(chosen.transform.basis.z) > 0.9 and absf((q - w.a).dot(w.n)) < 0.2 and _along(w, chosen.position): g = hand.hang(p, w, q, pl == "drop")
	if g.has("none"): _too_big(it); return
	if g.has("s"): it["s"] = g.s
	it.pos = [g.pos.x, g.pos.y, g.pos.z]; p.place(); p.was = it.duplicate(true); choose(p); stage.relight(true, 0.05)
func remove(keep: bool) -> void:
	if not chosen: return
	if chosen.it.get("keep", false): hud.toast("This has to stay. The client asked for it."); return
	var it := chosen.it; drop(); edit(func():
		house.items.erase(it)
		if keep: it.erase("on"); house.storage.append(it))
	hud.toast("Put in storage" if keep else "Removed. Undo brings it back.")
func unstore(n: int) -> void:
	var it: Dictionary = house.storage[n]; edit(func(): house.storage.remove_at(n); house.items.append(it)); var p: Piece = stage.pieces.get(it.id); var pl := hand.place_of(p) if p else "yard"
	if pl != "yard" and not hand.outdoors and not it.key in Blind.FITTED and p.home != stage.room.id: # it came from another room, and is wanted here
		var g := put(p, get_viewport().get_visible_rect().size * Vector2(0.40, 0.56), {"in": stage.room.id})
		if g.has("none"): var room: String = hud._room_name().to_lower(); undo(); future.pop_back(); hud.refresh(); hud.toast("There is no room for it in the %s." % room); return
		if g.has("s"): it["s"] = g.s
		it.pos = [g.pos.x, g.pos.y, g.pos.z]; it.rot = g.rot; it["on"] = g.get("on", ""); it.room = g.get("room", stage.room.id); p.place(); p.was = it.duplicate(true); stage.relight(true, 0.05); choose(p); if g.has("tight"): _narrow(p, g); p = stage.pieces[it.id]
		_small(p, g); fit_in(p, true); return
	choose(p)
func finish(key: String, fin: Dictionary, all := false) -> void:
	var a := key.split(":", true, 2); var r := House.room(house, a[1]); if r.is_empty(): return
	edit(func():
		if a[0] == "wall":
			if all: r.finish.walls = {"all": fin}
			else: r.finish.walls[a[2]] = fin
		else: r.finish[a[0]] = fin)
	surface = key; stage.shell.mark("")
## Cladding, roof and the rest of the outside
func outer(d: Dictionary) -> void: edit(func(): house.exterior.merge(d, true))
func time(t: String) -> void: if t != house.time: edit(func(): house.time = t)

func _within(x: float, a: float, b: float) -> float: return clampf(x, a + 0.05, b - 0.05) if a + 0.05 < b - 0.05 else (a + b) * 0.5
## Where a piece would go for a finger at this place on the glass
func put(p: Piece, at: Vector2, g: Dictionary) -> Dictionary:
	var o := cam.project_ray_origin(at); var d := cam.project_ray_normal(at); var pl := hand.place_of(p); var rot: float = p.it.rot; var s := hand.shape_of(g.get("in", "")); if s.is_empty(): s = hand.home_of(p) # never through a wall into the room next door
	if pl == "yard" or hand.outdoors and pl in ["floor", "rug", "top"]: # where the finger meets the lawn, or the deck that lies higher
		var into := _into(p, o, d) if pl == "top" else {}; if into: return into
		if d.y > -0.03: return {"pos": p.position, "rot": rot}
		var y1 := p.position.y if p.position.y > -10.0 else -0.3; var q1 := Vector3.ZERO
		for k in 3: q1 = o + d * minf((y1 - o.y) / d.y, 45.0) + g.get("off", Vector3.ZERO); y1 = stage.outside(Vector2(q1.x, q1.z), p, true) if p.info.get("kind", "") != "ground" and p.it.key != "y_pool" else -0.3
		if pl == "top": var h1 := hand.pick(o, d, p, "top"); if h1.has("piece"): return {"pos": h1.pos, "rot": rot, "on": h1.piece.it.id}
		return hand.stand(p, Vector2(q1.x, q1.z), rot, false)
	match pl:
		"floor", "rug":
			var y: float = g.get("y", s.y); var t := (y - o.y) / d.y if absf(d.y) > 0.02 else -1.0; if t < 0: t = 30.0 # above the horizon: as far as the room goes
			var q: Vector3 = o + d * minf(t, 30.0) + g.get("off", Vector3.ZERO); return hand.stand(p, Vector2(q.x, q.z), rot, g.get("turn", true), s)
		"wall", "drop":
			var h := hand.pick(o, d, p, "wall", s.id); var w: Dictionary = {}; var least := _least(p)
			if h: w = stage.shell.walls[h.key]
			if w.is_empty() or w.len < least: # past the end of the walls, at a window, or at too short a wall: the one of this room that is nearest to the finger and can take it
				var bd := 1e9; w = {}
				for q in stage.shell.walls.values():
					if q.key.get_slice(":", 1) != s.id or q.n.dot(d) > -0.05 or q.len < least: continue
					var t1: float = (q.a - o).dot(q.n) / d.dot(q.n); if t1 < 0.0: continue
					var v: Vector3 = o + d * t1 - q.a; var x1: float = v.dot(q.u); var far := maxf(0.0, maxf(-x1, x1 - q.len)) + maxf(0.0, maxf(-v.y, v.y - q.h)); if far < bd: bd = far; w = q
			if w.is_empty(): return {"none": true, "pos": p.position, "rot": rot}
			var t: float = (w.a - o).dot(w.n) / d.dot(w.n); var place := hand.hang(p, w, o + d * t + g.get("off", Vector3.ZERO), pl == "drop"); place["room"] = s.id
			if p.box.size.x > w.len - 0.02: place["tight"] = (w.len - 0.03) / p.box.size.x; var m: Vector3 = w.a + w.u * (w.len * 0.5 - p.box.get_center().x * place.tight); place.pos = Vector3(m.x, place.pos.y, m.z) + w.n * (place.pos - w.a).dot(w.n)
			return place
		"ceil":
			var y: float = g.get("y", s.y + 1.7); var t := (y - o.y) / (d.y if absf(d.y) > 0.02 else 0.02); if t < 0 or t > 25: t = 3.0
			var q: Vector3 = o + d * t + g.get("off", Vector3.ZERO); return {"pos": _under(p, s, q, rot), "rot": rot, "room": s.id}
		_:
			var into := _into(p, o, d, s.id); if into: return into
			var h := hand.pick(o, d, p, "top", s.id); var q: Vector3
			if h: q = h.pos
			else: # the finger is past the walls: the floor at their foot
				var t: float = (s.y - o.y) / d.y if d.y < -0.02 else 30.0; q = o + d * minf(t, 30.0); q.y = s.y
			var f := Hand.room_in(s, p.box, rot, Vector2(q.x, q.z), 0.0); if f: q.x = f.at.x; q.z = f.at.y
			return {"pos": q, "rot": rot, "room": s.id, "on": h.piece.it.id if h.has("piece") else ""}

## The shortest wall it can go on: what is made to measure can become narrower
func _least(p: Piece) -> float:
	if Kitchen.is_run(p.it.key) and p.it.has("units"): return Planner.least(p.it.units) + 0.03
	return (float(p.info.lim.w[0]) if p.info.get("lim", {}).has("w") else p.box.size.x) + 0.02
static func _tight(p: Piece, g: Dictionary) -> void: if g.has("tight"): p.transform.basis = p.transform.basis.scaled_local(Vector3(g.tight, 1, 1))
## Is the finger at the shelves of a bookcase? Then the piece goes on the board there, made smaller if it is too big.
func _into(p: Piece, o: Vector3, d: Vector3, in_ := "") -> Dictionary:
	var h := hand.pick(o, d, p, "", in_); var u: Piece = h.get("piece"); if u and u.it.get("on", "") and stage.pieces.has(u.it.on): u = stage.pieces[u.it.on]
	if u == null or u == p or not Shelf.holds(u) or p.info.get("kind", "") == "cushion": return {}
	var i := Shelf.at(u, h.pos); if i < 0: return {}
	var b: Dictionary = Shelf.places(u)[i]; var s := u.size; var q := u.transform.affine_inverse() * (h.pos as Vector3) / s; var g := {"on": u.it.id, "bay": i, "rot": p.it.rot if p.it.get("on", "") == u.it.id else u.it.rot, "room": u.it.get("room", "")}; var w: float; var z: float = (b.z0 + b.z1) * 0.5
	if p.it.key == "books": w = minf(p.box.size.x, (b.x1 - b.x0) * s); z = maxf(z, b.z1 - (0.03 + p.box.size.z * 0.5) / s)
	else:
		var turn := Transform3D(Basis(Vector3.UP, g.rot - u.it.rot)); var lie: AABB = turn * p.raw; var own := float(p.it.get("s", 1.0)); var k := minf(own, minf((b.h * s - 0.012) / lie.size.y, minf((b.x1 - b.x0) * s / lie.size.x, ((b.z1 - b.z0) * s + 0.03) / lie.size.z))); if k < 0.3: return {}
		w = lie.size.x * k; g.s = k; var c := lie.get_center() * k / s; var x2 := _gap(u, i, p, q.x, w * 0.5 / s); g.pos = u.transform * (Vector3(x2 - c.x, b.y + 0.0005, z - c.z) * s); return g
	var x := clampf(q.x, b.x0 + w * 0.5 / s, maxf(b.x0 + w * 0.5 / s, b.x1 - w * 0.5 / s)); g.pos = u.transform * (Vector3(x, b.y + 0.0005, z) * s); return g
## The nearest spot to x on a board where something this wide (half: h) touches nothing the player put there. Things that came with a quick fill make way.
func _gap(u: Piece, bay: int, p: Piece, x: float, h: float) -> float:
	var b: Dictionary = Shelf.places(u)[bay]; var lo: float = b.x0 + h; var hi: float = maxf(lo, b.x1 - h); var ins := u.transform.affine_inverse(); var no := []; var tries := [clampf(x, lo, hi)]
	for o: Piece in stage.pieces.values():
		if o == p or o.it.get("on", "") != u.it.id or o.it.has("fill") or Shelf.at(u, o.position + Vector3.UP * 0.02) != bay: continue
		var r: AABB = ins * o.transform * o.box; no.append([r.position.x / u.size - h - 0.004, r.end.x / u.size + h + 0.004])
	for r in no: tries.append_array([r[0], r[1]])
	var best := INF; var at: float = tries[0]
	for t: float in tries: if t >= lo - 0.001 and t <= hi + 0.001 and absf(t - x) < best and not no.any(func(r): return t > r[0] + 0.0005 and t < r[1] - 0.0005): best = absf(t - x); at = t
	return at
## What a quick fill put where the player now stands something of their own goes away
func _make_way(p: Piece, u: Piece) -> void:
	var ins := u.transform.affine_inverse(); var mine: AABB = ins * p.transform * p.box; var gone := []
	for o: Piece in stage.pieces.values(): if o != p and o.it.has("fill") and not o.it.get("lock", false) and o.it.get("on", "") == u.it.id and (ins * o.transform * o.box as AABB).grow(-0.002).intersects(mine): gone.append(o.it.id)
	if gone.is_empty(): return
	var n := past.size(); edit(func(): house.items = house.items.filter(func(i): return i.id not in gone)); while past.size() > n: past.pop_back()

## Fills the shelves of a unit. Compartments with something of the player's own in them are left as they are.
func fill(u: Piece, how: Dictionary, only := []) -> void:
	var id: String = u.it.id; var it := u.it; var free := range(Shelf.places(u).size()) if only.is_empty() else only
	for i in house.items: if i.get("on", "") == id and not i.has("fill") and i.has("pos"): free.erase(Shelf.at(u, Vector3(i.pos[0], i.pos[1] + 0.03, i.pos[2])))
	var add_ := [] if how.get("k", "") == "none" else Shelf.fill(u, how, free)
	edit(func():
		house.items = house.items.filter(func(i): return not (i.get("on", "") == id and i.has("fill") and Shelf.at(u, Vector3(i.pos[0], i.pos[1] + 0.03, i.pos[2])) in (free if only else range(99)))); house.items.append_array(add_)
		if only.is_empty(): it["fill"] = how.duplicate(true)
		if how.get("k", "") == "none": it.erase("fill"))
	if chosen == null or not is_instance_valid(chosen): choose(stage.pieces.get(id))
	air.play("place"); stage.relight(true, 0.05)
## After a unit has another size, its shelves are in other places: fill them again, as part of the same step
func _refill(id: String) -> void:
	var u: Piece = stage.pieces.get(id); if not u or not u.it.has("fill") or not Shelf.holds(u): return
	var n := past.size(); fill(u, u.it.fill); while past.size() > n: past.pop_back()

# ---- fingers
func _unhandled_input(e: InputEvent) -> void:
	if busy or mode not in ["design", "walk", "photo"]: return
	if e is InputEventScreenTouch:
		if e.pressed: touches[e.index] = e.position; _down(e)
		elif touches.has(e.index): _move(e.index, e.position, e.position - touches[e.index]); _up(e); touches.erase(e.index)
	elif e is InputEventScreenDrag and touches.has(e.index): var by: Vector2 = e.position - touches[e.index]; touches[e.index] = e.position; _move(e.index, e.position, by)
	elif e is InputEventMouseButton and e.pressed and e.button_index in [MOUSE_BUTTON_WHEEL_UP, MOUSE_BUTTON_WHEEL_DOWN]: _wheel(0.9 if e.button_index == MOUSE_BUTTON_WHEEL_UP else 1.1)
func _wheel(by: float) -> void:
	if orbits(): want[3] = _far(want[3] * by)
	else: _look_two(by, Vector2.ZERO)
func _down(e: InputEventScreenTouch) -> void:
	if mode != "design":
		if e.position.x < get_viewport().get_visible_rect().size.x * 0.42 and stick < 0 and not seat and mode == "walk": stick = e.index; stick_from = e.position; stick_v = Vector2.ZERO
		elif look_id < 0: look_id = e.index; from = e.position; held = 0.0; moved = false
		return
	if touches.size() == 1:
		from = e.position; held = 0.0; moved = false; drag = "look"
		if chosen:
			var h := hand.pick(cam.project_ray_origin(from), cam.project_ray_normal(from))
			if h.get("piece") == chosen: drag = "piece"; var pl := hand.place_of(chosen); grab = {"y": h.pos.y, "off": chosen.position - h.pos, "old": chosen.transform, "turn": false, "in": hand.home_of(chosen).id}; if pl in ["wall"]: grab.off = chosen.position - h.pos
			if drag == "piece" and hand.place_of(chosen) == "top": grab.off = Vector3.ZERO
			if drag == "piece" and chosen.it.get("lock", false): drag = "look"; grab = {"locked": true}
		elif opening:
			var ray_o := cam.project_ray_origin(from); var q := opening_at(ray_o, cam.project_ray_normal(from)); var h := hand.pick(ray_o, cam.project_ray_normal(from))
			if q.get("id") == opening and not (h.has("piece") and ray_o.distance_to(h.pos) < q.t): drag = "opening"; grab = {"from": q, "x": 0.0, "y": 0.0}
	elif touches.size() == 2:
		if drag in ["piece", "opening"] and moved: _let_go()
		drag = "two"; moved = true; var a: Array = touches.values(); gap = a[0].distance_to(a[1]); mid = (a[0] + a[1]) * 0.5
		if chosen and sizing and not chosen.it.get("lock", false) and _held(a[0], a[1]): _take_hold(a[0], a[1])
func _move(i: int, at: Vector2, by: Vector2) -> void:
	if mode != "design":
		if i == stick: stick_v = (at - stick_from).limit_length(70) / 70.0; hud.stick_show(stick_from, stick_v)
		elif i == look_id: if at.distance_to(from) > 12: moved = true
		if i == look_id and moved: head.x -= by.x * 0.0042; head.y = clampf(head.y - by.y * 0.0036, -1.3, 1.3)
		return
	if drag == "pinch" and touches.size() >= 2: var t: Array = touches.values(); _pinch(t[0], t[1]); return
	if drag == "two" and touches.size() >= 2:
		var a: Array = touches.values(); var g: float = a[0].distance_to(a[1]); var m: Vector2 = (a[0] + a[1]) * 0.5
		if not orbits(): _look_two(gap / maxf(g, 10) if gap > 10 else 1.0, m - mid); gap = g; mid = m; return
		if gap > 10: want[3] = _far(want[3] * gap / maxf(g, 10))
		var k: float = 2.0 * want[3] * tan(deg_to_rad(fov) * 0.5) / get_viewport().get_visible_rect().size.y; var r := Vector3(cos(yaw), 0, -sin(yaw)); var f := Vector3(-sin(yaw), 0, -cos(yaw)); var s: Vector3 = want[0] - r * (m.x - mid.x) * k + f * (m.y - mid.y) * k; want[0] = _held_in(s); gap = g; mid = m; return
	if not moved and at.distance_to(from) < 14: return
	if not moved:
		moved = true
		if drag in ["piece", "opening"]: hud.quiet(true)
		if drag == "look" and grab.has("locked"): grab = {}; _is_locked()
	if drag == "piece" and chosen:
		if not grab.get("turn"): grab.turn = at.distance_to(from) > 60
		var g := put(chosen, at, grab); if g.has("none"): return
		_ghosts(true); chosen.resize(float(g.get("s", chosen.it.get("s", 1.0)))); chosen.transform = chosen.frame(g.rot, g.pos); _tight(chosen, g); chosen.it.rot = g.rot; grab.last = g
		for q in house.items: if q.get("on", "") == chosen.it.id: var c: Piece = stage.pieces[q.id]; c.transform = chosen.transform * grab.old.affine_inverse() * Transform3D(Basis(Vector3.UP, q.rot), Vector3(q.pos[0], q.pos[1], q.pos[2]))
	elif drag == "opening" and opening:
		var q := opening_at(cam.project_ray_origin(at), cam.project_ray_normal(at), opening)
		if q: grab.x = q.x - grab.from.x; grab.y = q.y - grab.from.y if grab.from.rect.position.y > 0.05 else 0.0
	elif drag == "look" and view == "top": _look_two(1.0, by)
	elif drag == "look" and view == "corner": _look_two(1.0, by)
	elif drag == "look": want[1] -= by.x * 0.0052; want[2] = clampf(want[2] - by.y * 0.0044, -1.45, 0.35 if view == "free" else -0.01)
func _ghosts(on: bool) -> void: # the chosen piece, and what stands on it
	if not chosen or not is_instance_valid(chosen): return
	if on == chosen.ghostly: return
	chosen.ghost(on); for q in house.items: if q.get("on", "") == chosen.it.id and stage.pieces.has(q.id): stage.pieces[q.id].ghost(on)
func _let_go() -> void:
	hud.quiet(false); _ghosts(false)
	if drag == "opening" and opening and grab.has("from"):
		var f := House.opening(house, opening); var g := grab; grab = {}
		if f: var wl := House.wall(f[0], f[1].wall); var a := House.corner(f[0], wl.a); var u := (House.corner(f[0], wl.b) - a).normalized(); var way := 1.0 if Vector2(g.from.wall.u.x, g.from.wall.u.z).dot(u) > 0 else -1.0; refit(opening, {"at": f[1].at + g.x * way, "sill": maxf(0.1, snappedf(f[1].sill + g.y, 0.05)) if f[1].sill > 0.05 else 0.0})
		return
	if not chosen or not grab.has("last"): return
	var p := chosen; var s0 := float(p.it.get("s", 1.0)); var stood: String = p.it.get("on", ""); var g: Dictionary = grab.last; var old: Transform3D = grab.old; p.it.rot = old.basis.get_euler().y; edit(func(): _set_place(p, g, old)); grab = {}; air.play("place"); var in_ := g.has("bay"); var id: String = p.it.id; if in_ and stage.pieces.has(id) and p.it.key in ["books", "books_set"]: _shelved(stage.pieces[id], g)
	elif in_ and stage.pieces.has(id) and stage.pieces.has(g.on): _make_way(stage.pieces[id], stage.pieces[g.on])
	if chosen and chosen.it.id == id and (in_ or stood): choose(stage.pieces.get(id)) # its buttons are others on a shelf
	if stage.pieces.has(id) and g.has("tight"): _narrow(stage.pieces[id], g)
	if stage.pieces.has(id): _small(stage.pieces[id], g, s0)
## Books were put on a shelf: they fill it. When the rest of the unit is empty they fill that as well.
func _narrow(p: Piece, g: Dictionary) -> void: # it was put on a wall shorter than itself
	var it := p.it; var w: float = p.box.size.x * g.tight; var d := {"w": floorf(w * 100.0) / 100.0}
	if it.has("units"): d["units"] = Planner.squeeze(it.units, w); d.w = Kitchen.total(d.units)
	var n := past.size(); edit(func(): it.merge(d, true)); while past.size() > n: past.pop_back()
	if stage.pieces.has(it.id) and chosen != stage.pieces[it.id]: choose(stage.pieces[it.id])
	hud.toast("Made to fit the wall: %.2f m wide." % d.w)
func _shelved(p: Piece, g: Dictionary) -> void:
	var u: Piece = stage.pieces.get(g.on); if not u: return
	var id: String = p.it.id; var how := {"k": "books", "mix": p.it.get("mix", "mixed"), "tint": p.it.get("tint", ""), "seed": randi() % 9999 + 1}; var others: Array = house.items.filter(func(i): return i.get("on", "") == u.it.id and i.id != id); var here: bool = others.any(func(i): return Shelf.at(u, Vector3(i.pos[0], i.pos[1] + 0.03, i.pos[2])) == g.bay)
	if here: return # there is something beside them already
	var n := past.size(); var it := p.it; edit(func(): house.items.erase(it)); fill(u, how, [] if others.is_empty() else [g.bay]); while past.size() > n: past.pop_back()
	choose(stage.pieces.get(u.it.id)); hud.toast("The shelves are full of books. Undo empties them." if others.is_empty() else "That shelf is full of books")
func _up(e: InputEventScreenTouch) -> void:
	if mode != "design":
		if e.index == stick: stick = -1; stick_v = Vector2.ZERO; hud.stick_show(Vector2.ZERO, Vector2.ZERO)
		elif e.index == look_id:
			look_id = -1
			if not moved and mode == "walk" and held < 0.4: _tap_walk(e.position)
		return
	if drag == "pinch": _unhand()
	elif drag in ["piece", "opening"] and moved: _let_go()
	elif not moved and drag != "two" and held < 0.45: _lay_tap(e.position) if laying else tap(e.position)
	if touches.size() <= 1: drag = ""
	elif drag in ["two", "pinch"]: drag = "rest"
# ---- two fingers on a piece: apart and together for its size, round for its angle
## Are two fingers meant for the chosen piece, and not for the camera?
func _held(a: Vector2, b: Vector2) -> bool:
	for q in [a, b, (a + b) * 0.5]: if hand.pick(cam.project_ray_origin(q), cam.project_ray_normal(q)).get("piece") == chosen: return true
	var r := Rect2(); var n := 0
	for k in 8:
		var p := chosen.global_transform * (chosen.box.position + chosen.box.size * Vector3(k & 1, k >> 1 & 1, k >> 2 & 1)); if cam.is_position_behind(p): return false
		var s := cam.unproject_position(p); r = r.expand(s) if n else Rect2(s, Vector2.ZERO); n += 1
	return r.grow(36).has_point((a + b) * 0.5)
func _take_hold(a: Vector2, b: Vector2) -> void:
	var p := chosen; drag = "pinch"; hud.quiet(true); grab = {"gap": maxf(20.0, a.distance_to(b)), "ang": (b - a).angle(), "turned": 0.0, "f": 1.0, "by": 0.0, "wide": false, "round": false, "old": p.frame(p.it.rot, p.position, 0.0), "rot": float(p.it.rot), "s": float(p.it.get("s", 1.0)), "lean": float(p.it.get("lean", 0.0)), "pos": p.position}
func _pinch(a: Vector2, b: Vector2) -> void:
	var p := chosen; if not p or not is_instance_valid(p): return
	var g: float = maxf(20.0, a.distance_to(b)); var an := (b - a).angle(); grab.turned += wrapf(an - grab.ang, -PI, PI); grab.ang = an; var pl := hand.place_of(p)
	if not grab.wide and absf(g / grab.gap - 1.0) > 0.07: grab.wide = true; grab.gap0 = g # neither starts until it is clearly meant, so turning does not also resize
	if not grab.round and absf(grab.turned) > 0.12 and (pl not in ["wall", "drop"] or leans(p)): grab.round = true; grab.t0 = grab.turned
	if grab.wide: grab.f = g / grab.gap0
	if grab.round: grab.by = (grab.t0 - grab.turned) * (-1.0 if pl == "ceil" and pitch > 0 else 1.0)
	var d := sized(p, grab.f); var rot: float = grab.rot; var lean: float = grab.lean; var words := ""
	if d.has("s"): p.resize(d.s); words = "%d%%" % roundi(d.s * 100)
	else:
		var k := Vector3(float(d.get("w", 1.0)) / maxf(0.01, float(_dim(p, "w"))) if d.has("w") else 1.0, float(d.get("h", 1.0)) / maxf(0.01, float(_dim(p, "h"))) if d.has("h") else 1.0, float(d.get("d", 1.0)) / maxf(0.01, float(_dim(p, "d"))) if d.has("d") else 1.0); grab.k = k; var o := PackedStringArray(); for q in ["w", "h", "d"]: if d.has(q): o.append("%.2f" % d[q])
		words = " × ".join(o) + " m"
	if grab.round:
		if leans(p): lean = _soft(grab.lean + grab.by, 0.05); words += "   %d°" % roundi(rad_to_deg(lean))
		else: rot = _soft(grab.rot + grab.by, 0.035); words += "   %d°" % posmod(roundi(rad_to_deg(rot)), 360)
	grab.d = d; grab.rot1 = rot; grab.lean1 = lean; var t := p.frame(rot, grab.pos, lean); if not d.has("s") and grab.has("k"): t.basis = t.basis.scaled_local(grab.k)
	p.transform = t; var grown: float = p.size / grab.s; var now := Transform3D(Basis(Vector3.UP, rot).scaled_local(Vector3.ONE * grown), grab.pos)
	for q in house.items: if q.get("on", "") == p.it.id and stage.pieces.has(q.id): var c: Piece = stage.pieces[q.id]; var u: Transform3D = now * (grab.old as Transform3D).affine_inverse() * Transform3D(Basis(Vector3.UP, q.rot), Vector3(q.pos[0], q.pos[1], q.pos[2])); c.transform = Transform3D(u.basis.orthonormalized(), u.origin)
	hud.measure(words, (a + b) * 0.5)
func _soft(a: float, near: float) -> float: var q := snappedf(a, PI / 2); return q if absf(a - q) < near else a # straight is easy to find again
static func leans(p: Piece) -> bool: return p.info.get("kind", "") in ["art", "mirror"] or p.it.key == "clock_black"
func _dim(p: Piece, k: String) -> float: return Kitchen.total(p.it.units) if k == "w" and p.it.has("units") else float(p.it.get(k, p.info.set.get(k, 1.0)))
## What a piece would measure if it were f times as big: s for a modelled one, or its own width and height when it is made to measure
func sized(p: Piece, f: float) -> Dictionary:
	if not p.info.has("lim"): var s := clampf(float(p.it.get("s", 1.0)) * f, 0.35, 3.0); return {"s": 1.0 if absf(s - 1.0) < 0.025 else snappedf(s, 0.01)}
	var o := {}; var lit: bool = p.info.get("lum", 0.0) > 0
	for k in ["w", "h", "d"]:
		if not p.info.lim.has(k) or lit and k == "h" or not lit and k == "d" and p.info.lim.has("w") or p.it.has("units") and k == "h": continue
		o[k] = clampf(snappedf(_dim(p, k) * f, 0.01), p.info.lim[k][0], p.info.lim[k][1])
	return o
func _unhand() -> void:
	hud.quiet(false); hud.measure("", Vector2.ZERO); var p := chosen; var g := grab; grab = {}
	if not p or not is_instance_valid(p): return
	p.resize(g.s); p.place()
	for q in house.items: if q.get("on", "") == p.it.id and stage.pieces.has(q.id): stage.pieces[q.id].place()
	if g.has("d") and (g.wide or g.round): resize_to(p, g.d if g.wide else {}, g.rot1, g.lean1); air.play("place")
## A new size and angle for a piece in one step. It keeps its feet on the floor and its back on the wall.
func resize_to(p: Piece, d: Dictionary, rot: float, lean := NAN) -> void:
	var it := p.it; var id: String = it.id; d = d.duplicate(); if it.get("lock", false): _is_locked(); p.place(); return
	if it.has("units"):
		if d.has("w") and absf(d.w - Kitchen.total(it.units)) > 0.01: units(p, Kitchen.stretch(it.units, d.w)); p = stage.pieces[id]; it = p.it
		d = {}
	var old := p.frame(it.rot, p.position, 0.0); var was := p.size; var pl := hand.place_of(p)
	if d.has("s"): p.resize(d.s)
	var grown := p.size / was; var g := {"pos": p.position, "rot": rot}
	if pl in ["floor", "rug"]:
		if p.info.get("kind", "") == "rug" and d.has("s"): var s0 = it.get("s", 1.0); it["s"] = d.s; g = hand.stand(p, Vector2(p.position.x, p.position.z), rot, false); it["s"] = s0 # a rug knows itself how big it can be
		else: g = hand.stand(p, Vector2(p.position.x, p.position.z), rot, false)
		while g.has("none") and d.has("s") and d.s > 0.4: d.s = snappedf(d.s * 0.95, 0.01); p.resize(d.s); grown = p.size / was; g = hand.stand(p, Vector2(p.position.x, p.position.z), rot, false)
		if g.has("none"): p.resize(was); p.place(); hud.toast("There is no room for that here."); hud.refresh(); return
		if g.has("s") and d.has("s"): d.s = g.s; p.resize(d.s); grown = p.size / was
	elif pl == "ceil": g.pos = _under(p, hand.home_of(p), p.position, rot)
	elif pl in ["wall", "drop"]: var w := wall_of(p); if w: g = hand.hang(p, w, p.position, pl == "drop")
	p.resize(was)
	edit(func():
		it.merge(d, true); if not is_nan(lean): it["lean"] = lean
		_set_place(p, g, old, grown))
	if Craft.INFO.has(it.key) and stage.pieces.has(id): var n: Piece = stage.pieces[id]; if chosen != n: choose(n)
	if Craft.INFO.has(it.key) and stage.pieces.has(id): _tidy(stage.pieces[id])
	if d.size(): _refill(id)
	stage.relight(true, 0.05); hud.refresh()

# ---- where the camera is: free, up in a corner, or over the room
var view := "free"; var spot := 0; var eye := Vector3.ZERO; var eye_now := Vector3.ZERO; var wide := 62.0; var wide_now := 62.0; var home_view := []; var free_view := []; var glide := 0.0
## The upper corners of the room the camera is in, each moved out of the way of anything tall that stands there
func corners() -> Array:
	var s: Dictionary = stage.room; if s.is_empty(): return []
	var p: PackedVector2Array = s.poly; var o := []; var c: Vector2 = (s.lo + s.hi) * 0.5; var y: float = s.y + s.h - 0.28; var m := Vector3(c.x, y, c.y)
	for i in p.size():
		var a := p[(i + p.size() - 1) % p.size()]; var b := p[i]; var e := p[(i + 1) % p.size()]; if (b - a).cross(e - b) <= 0.0: continue # only corners that point outwards
		var to := Vector3(b.x, y, b.y); var d := (to - m).normalized(); var far := m.distance_to(to) - 0.5; var at := m; var t := far
		for n in 12: # as far into the corner as nothing is in the way
			var h := stage.rig.g.ray(at, d, t, -1); if h.is_empty(): break
			var node: Node = stage.rig.things.get(h.inst); if node and node.has_meta("piece") and (node.get_meta("piece") as Piece).info.place != "ceil": far = minf(far, m.distance_to(h.pos) - 0.3); break
			at = h.pos + d * 0.01; t = far - m.distance_to(at); if t <= 0.0: break
		o.append({"eye": m + d * maxf(0.4, far), "look": Vector3(c.x, s.y + 0.75, c.y)})
	return o
func orbits() -> bool: return view in ["free", "out"]
func _far(d: float) -> float: return clampf(d, 0.4, 16.0) if view == "free" else clampf(d, 7.0, 60.0)
func bounds() -> Rect2:
	var r := Rect2(); var n := 0
	for s in stage.shell.shape: var q := Rect2(s.lo, s.hi - s.lo); r = r.merge(q) if n else q; n += 1
	return r
func _held_in(s: Vector3) -> Vector3: var r := bounds().grow(14.0 if view == "out" else 3.0 if stage.shell.shape.size() > 1 else 5.0); var y: float = stage.room.get("y", 0.0); return Vector3(clampf(s.x, r.position.x, r.end.x), clampf(s.y, y + 0.2, y + (2.4 if view == "free" else 5.0)), clampf(s.z, r.position.y, r.end.y))
## To another room, seen the same way as this one
func to_garden(far: float) -> void: # over the lawn, with the front of the house behind it
	if view != "out": look_from("out")
	var g := Plot.new(house); want = [Vector3((g.left + g.right) * 0.5, 0.4, g.front - 3.2), deg_to_rad(148), deg_to_rad(-15), far]; home_eye = want.duplicate(); target = want[0]; yaw = want[1]; pitch = want[2]; dist = want[3]; house["at"] = "garden"; stage.snap = true; _camera(1.0); hud.refresh(); hud.views()
func go(id: String) -> void:
	if id == "garden": to_garden(13.0); return
	for s in stage.shell.shape:
		if s.id != id: continue
		drop(); stage.enter(id); house["at"] = id; var was := view if view in ["corner", "top"] else "free"; view = "free"; want = _first_look(s); home_view = want.duplicate(); free_view = []; target = want[0]; yaw = want[1]; pitch = want[2]; dist = want[3]
		if was != "free": look_from(was)
		else: _camera(1.0)
		stage.snap = true; dirty = 0.8; hud.refresh()
		hud.views()
## From the back of a room towards its biggest window or doorway
func _first_look(s: Dictionary) -> Array:
	var big := Rect2()
	for q: Rect2 in Roof.rects(s.poly): if q.get_area() > big.get_area(): big = q
	if minf(big.size.x, big.size.y) < 2.0: # a hall: stand at one end and look along it
		var wide_ := big.size.x > big.size.y; var a := big.get_center() + (Vector2(-big.size.x * 0.5 + 0.35, 0) if wide_ else Vector2(0, big.size.y * 0.5 - 0.35)); var to := Vector2(1, 0) if wide_ else Vector2(0, -1); return [Vector3(a.x + to.x * 1.5, s.y + 1.45, a.y + to.y * 1.5), atan2(-to.x, -to.y), deg_to_rad(-4), 1.5]
	var c: Vector2 = (s.lo + s.hi) * 0.5; var best := 0.0; var y := 0.0
	if big.get_area() < (s.hi - s.lo).x * (s.hi - s.lo).y * 0.95: # a room that goes round a corner
		c = big.get_center()
	for l in stage.shell.links:
		if l.a != s.id and l.b != s.id: continue
		var a: float = (l.c[1] as Vector3).distance_to(l.c[0]) * (l.c[2] as Vector3).distance_to(l.c[1]) * (3.0 if l.b == "" else 0.4 if l.solid else 1.0); if a > best: best = a; var m: Vector3 = (l.c[0] + l.c[2]) * 0.5; y = atan2(-(m.x - c.x), -(m.z - c.y))
	var z := big.size; return [Vector3(c.x, s.y + 0.95, c.y), y + 0.42, deg_to_rad(-9), clampf(z.length() * 0.52, 1.6, 5.2)]
func look_from(k: String) -> void:
	if k == "out":
		if view == "out": want = home_eye.duplicate(); glide = 0.8; want[1] = yaw + wrapf(want[1] - yaw, -PI, PI); return
		if view == "free": free_view = [want[0], want[1], want[2], want[3]]
		drop(); view = "out"; var r := bounds(); var c := r.get_center(); var v := get_viewport().get_visible_rect().size; var y := deg_to_rad(148); want = [Vector3(c.x, 1.3, c.y), y, deg_to_rad(-13), clampf(r.size.length() * 1.15, 12.0, 40.0)]; home_eye = want.duplicate(); target = want[0]; yaw = want[1]; pitch = want[2]; dist = want[3]; stage.snap = true; _camera(1.0); hud.refresh(); hud.views(); return
	if view == "out": # indoors again
		drop(); view = "free"; want = free_view.duplicate() if free_view else home_view.duplicate(); target = want[0]; yaw = want[1]; pitch = want[2]; dist = want[3]; stage.snap = true; _camera(1.0); hud.refresh()
		if k == "free": hud.views(); return
	if view == "free": free_view = [want[0], want[1], want[2], want[3]]
	if k == "free":
		if view == "free" and home_view: want = home_view.duplicate()
		elif free_view: want = free_view.duplicate()
		view = "free"; glide = 0.8; want[1] = yaw + wrapf(want[1] - yaw, -PI, PI); hud.views(); return
	var y := 0.0; var pi_ := 0.0
	if k == "corner":
		var c := corners(); if c.is_empty(): return
		spot = (spot + 1) % c.size() if view == "corner" else _nearest(c); eye = c[spot].eye; var d: Vector3 = c[spot].look - eye; y = atan2(-d.x, -d.z); pi_ = atan2(d.y, Vector2(d.x, d.z).length()); wide = 64.0
	else:
		var s: Dictionary = stage.room; if s.is_empty(): return
		var z: Vector2 = (s.hi - s.lo) * 0.5; var v := get_viewport().get_visible_rect().size; wide = 50.0; var t := tan(deg_to_rad(wide * 0.5)); var high := maxf(z.y / t, z.x / (t * v.x / v.y)) * 1.1; eye = Vector3((s.lo.x + s.hi.x) * 0.5, s.y + maxf(s.h - 0.1, high), (s.lo.y + s.hi.y) * 0.5); pi_ = -PI / 2 + 0.0005
	view = k; glide = 0.8; want[1] = yaw + wrapf(y - yaw, -PI, PI); want[2] = pi_; home_eye = [eye, y, pi_, wide]; eye_now = cam.position; wide_now = cam.fov; hud.views()
var home_eye := []
func _nearest(c: Array) -> int: # the corner most nearly behind the camera, so that the first one does not turn everything round
	var b := 0; var d := 1e9
	for i in c.size(): var q: float = (c[i].eye as Vector3).distance_to(cam.position); if q < d: d = q; b = i
	return b
func reset_view() -> void:
	glide = 0.8
	if view == "out": look_from("out"); return
	if view == "free":
		if home_view: want = home_view.duplicate(); want[1] = yaw + wrapf(want[1] - yaw, -PI, PI)
	else: eye = home_eye[0]; want[1] = yaw + wrapf(home_eye[1] - yaw, -PI, PI); want[2] = home_eye[2]; wide = home_eye[3]
func strayed() -> bool: # has the camera been moved since this view was chosen?
	if view == "out": return ((want[0] as Vector3).distance_to(home_eye[0]) > 0.3 or absf(wrapf(want[1] - home_eye[1], -PI, PI)) > 0.06 or absf(want[2] - home_eye[2]) > 0.05 or absf(want[3] - home_eye[3]) > 0.5)
	if view == "free": return home_view and ((want[0] as Vector3).distance_to(home_view[0]) > 0.15 or absf(wrapf(want[1] - home_view[1], -PI, PI)) > 0.06 or absf(want[2] - home_view[2]) > 0.05 or absf(want[3] - home_view[3]) > 0.15)
	return eye.distance_to(home_eye[0]) > 0.05 or absf(wrapf(want[1] - home_eye[1], -PI, PI)) > 0.03 or absf(want[2] - home_eye[2]) > 0.03 or absf(wide - home_eye[3]) > 1.0
## Two fingers while the camera is fixed: zoom, and from above also sliding across the room
func _look_two(by: float, slide: Vector2) -> void:
	wide = clampf(wide * by, 16.0, 88.0); var h: float = get_viewport().get_visible_rect().size.y
	if view == "top": var k := 2.0 * eye.y * tan(deg_to_rad(wide) * 0.5) / h; eye.x = clampf(eye.x - slide.x * k, -12, 12); eye.z = clampf(eye.z - slide.y * k, -12, 12)
	else: want[1] -= slide.x * 0.0052 * wide / 64.0; want[2] = clampf(want[2] - slide.y * 0.0044 * wide / 64.0, -1.5, 0.6)
func tap(at: Vector2) -> void:
	var painting: bool = hud.tab == hud.T_WALLS and view != "out"; var h := hand.pick(cam.project_ray_origin(at), cam.project_ray_normal(at), null, "surface" if painting else "")
	var q := opening_at(cam.project_ray_origin(at), cam.project_ray_normal(at))
	if painting: # walls are being painted: a tap means the wall, also where a picture, a cupboard or a window is
		if q and not (h.has("pos") and cam.position.distance_to(h.pos) < q.t): choose_surface(q.wall.key); return
		if h.has("key"): choose_surface(h.key); return
	if q and not (h.has("piece") and cam.position.distance_to(h.pos) < q.t):
		if chosen or q.id == opening: drop()
		else: choose_opening(q.id)
		return
	if opening and not h.has("piece"): drop(); return
	if h.has("piece"): choose(h.piece)
	elif view == "out": choose_surface(h.key) if h.has("key") else drop()
	elif h.has("key") and not chosen: choose_surface(h.key)
	else: drop()

# ---- walking about
func walk() -> void:
	drop(); var garden := view == "out"; mode = "walk"; back_mode = "walk"; var s := hand.room_at(Vector2(cam.position.x, cam.position.z)); var q := Vector2(cam.position.x, cam.position.z).clamp(s.lo + Vector2(0.5, 0.5), s.hi - Vector2(0.5, 0.5)); body.position = Vector3(q.x, s.y + 0.02, q.y); head = Vector2(yaw, clampf(pitch, -0.2, 0.1)); seat = null;
	if garden: # from outside you start in the garden, between the camera and the house
		for i in range(2, 60): var g := Vector2(target.x, target.z) + Vector2(sin(yaw), cos(yaw)) * i * 0.4; if not stage.shell.shape.any(func(r): return Rect2(r.lo, r.hi - r.lo).grow(0.8).has_point(g)) and stage.floor_at(g) > -0.6: body.position = Vector3(g.x, stage.floor_at(g) + 0.02, g.y); break
	back_off = 0.0; _meet(); hud.walk(); _free_spot(); if third: _room_behind()
## The person you are. In third person the camera follows them; in first person only the mirrors show them.
var me: Person; var third := false; var back_off := 0.0; var facing := 0.0
func _meet() -> void:
	third = Store.prefs.get("third", false); facing = head.x + PI
	if not me: me = Person.new(); add_child(me)
	me.be(Store.prefs.get("who", "ella")); me.sat = 0.0; me.visible = false; me.unseen(not third)
func outside_me() -> void:
	third = not third; Store.prefs["third"] = third; Store.keep_prefs(); back_off = 0.0; me.unseen(not third); if third: _room_behind()
	hud.walk()
func someone_else() -> void: Store.prefs["who"] = Person.WHO[(Person.WHO.find(me.who) + 1) % Person.WHO.size()]; Store.keep_prefs(); me.be(Store.prefs.who); me.unseen(not third)
## With a wall close behind there is nowhere to watch from: look the nearest way that has room
func _room_behind() -> void:
	var e := body.position + Vector3.UP * 1.5; var best := head.x; var most := 0.0; var ball := SphereShape3D.new(); ball.radius = 0.15; var q := PhysicsShapeQueryParameters3D.new(); q.shape = ball; q.transform.origin = e; q.exclude = [body.get_rid()]
	for i in 12:
		var a := head.x + (i + 1) / 2 * (1 if i % 2 else -1) * PI / 6.0; q.motion = Basis(Vector3.UP, a) * Vector3(0.28, 0.0, 2.4); var hit := get_world_3d().direct_space_state.cast_motion(q); var free: float = hit[0] if hit else 1.0
		if free > most + 0.12: most = free; best = a
		if free > 0.8: break
	head.x = best
## Moves the person, and gives the place for the eye that watches them
func _follow(dt: float, e: Vector3) -> Vector3:
	var v := Vector2(body.velocity.x, body.velocity.z); var fast := v.length() if not seat else 0.0; var k := 1.0 - exp(-dt * 10.0)
	if seat and is_instance_valid(seat):
		var sp := Yard.seat(seat.it); facing = lerp_angle(facing, seat.rotation.y + sp.yaw, k); var z := maxf(seat.box.end.z - 0.42, 0.0) if sp.hip == 0.0 else 0.0; var p: Vector3 = seat.transform * (sp.at + Vector3(0, 0, z)); p.y = (stage.room.get("y", 0.0) if stage.room else 0.0) if sp.hip == 0.0 else seat.position.y; var top := stage.rig.g.ray(seat.transform * Vector3(0, 0, z + 0.08) + Vector3.UP * 0.95, Vector3.DOWN, 1.2, -1)
		me.seat_y = clampf(seat.position.y + 0.95 - float(top.get("t", 0.5)) - p.y, 0.28, 0.85) if sp.hip == 0.0 else float(sp.hip); me.floor_y = p.y; me.position = me.position.lerp(p, k) if me.sat > 0.0 else p; me.sat = move_toward(me.sat, 1.0, dt * 1.8)
	else:
		me.sat = move_toward(me.sat, 0.0, dt * 2.5); if not third: facing = head.x + PI
		elif fast > 0.12: facing = lerp_angle(facing, atan2(v.x, v.y), 1.0 - exp(-dt * 8.0))
		var under := stage.rig.g.ray(body.position + Vector3.UP * 0.3, Vector3.DOWN, 0.6, -1); var fl: float = body.position.y - 0.02; if under: fl = clampf(body.position.y + 0.3 - float(under.t), fl, fl + 0.05) # a rug lifts the feet
		me.floor_y = lerpf(me.floor_y, fl, k) if absf(me.floor_y - fl) < 0.3 else fl; me.position = Vector3(body.position.x, me.floor_y, body.position.z)
	me.rotation.y = facing; me.visible = Cat.left() == 0; me.shade.visible = me.visible and third; if me.visible: me.act(dt, fast); me.feel(stage.rig, dt); Mirror.tick += 1
	if not third: return e
	var b := Basis.from_euler(Vector3(head.y, head.x, 0)); var from_ := Vector3(e.x, e.y - 0.12, e.z); var way := b.x * 0.28 + b.z * 2.4 + Vector3.UP * 0.05; var ball := SphereShape3D.new(); ball.radius = 0.15
	var q := PhysicsShapeQueryParameters3D.new(); q.shape = ball; q.transform.origin = from_; q.motion = way; q.exclude = [body.get_rid()]; var hit := get_world_3d().direct_space_state.cast_motion(q); var free: float = hit[0] if hit else 1.0
	var w := stage.rig.g.ray(from_, way.normalized(), way.length() + 0.2, -1); if w: free = minf(free, maxf(0.0, (float(w.t) - 0.18) / way.length())) # ceilings, and what has no body of its own
	back_off = free if free < back_off or dt >= 1.0 else lerpf(back_off, free, 1.0 - exp(-dt * 4.0)); me.body.visible = back_off * way.length() > 0.55; return from_ + way * back_off
func _free_spot() -> void: # not inside a sofa
	var s := hand.room_at(Vector2(body.position.x, body.position.z)); var start := body.position
	for r in 40:
		if not body.test_move(body.transform.translated(Vector3.UP * 0.05), Vector3(0.001, 0, 0)): return
		var a := r * 2.4; var q := Vector2(start.x, start.z) + Vector2(cos(a), sin(a)) * 0.12 * r; if _room_of(start + Vector3.UP * 0.5): q = q.clamp(s.lo + Vector2(0.4, 0.4), s.hi - Vector2(0.4, 0.4))
		body.position = Vector3(q.x, start.y, q.y)
## Doors open as you come to them and close behind you
## Doors open for whoever comes near and shut behind them. One that was tapped stays as it is until you have walked away from it, whichever way you go.
func _doors(dt: float) -> void:
	var tap: bool = Store.prefs.get("doors", "auto") == "tap" # they stay as they were left
	var me_at := seat.position if seat and is_instance_valid(seat) else body.position
	for d in stage.shell.doors.values():
		if mode == "design": d.want = 0.0; d.erase("held")
		else:
			var q: Vector3 = me_at - d.at; var up := absf(q.y) > 1.6; q.y = 0; var side: float = absf(q.dot(d.n)); var along: float = maxf(0.0, absf(q.dot((d.fr as Transform3D).basis.x)) - d.w * 0.5); var away := 99.0 if up else Vector2(side, along).length()
			if tap: d.held = true
			elif d.has("held") and (away > 2.4 or d.want < 0.5 and away < 0.7 and stick_v.length() > 0.4 and body.velocity.dot(-q) > 0.0): d.erase("held") # walked off, or walked into one that was shut by hand
			if not d.has("held"): d.want = 1.0 if away < (1.35 if d.want < 0.5 else 1.7) and along < (0.1 if d.want < 0.5 else 0.9) else 0.0
			if d.want < d.k and side < 0.45 and along < 0.25 and not up: continue # somebody stands in the doorway
		if d.k != d.want: stage.shell.ajar(d, move_toward(d.k, d.want, dt * 1.7) if dt < 1.0 else d.want)
	if mode == "design": return
	look_t -= dt
	if look_t > 0.0: return
	look_t = 0.2; var c := get_viewport().get_visible_rect().size * 0.5; reach = {} if seat or mode != "walk" else _reach(cam.project_ray_origin(c), cam.project_ray_normal(c), 2.6); hud.door_button(reach)
	for p: Piece in stage.pieces.values(): if p.fronts and p.fronts.is_open() and p.position.distance_to(me_at) > 4.5: p.fronts.shut()
var look_t := 0.0; var reach := {}
## The door or cupboard a ray meets first, where it stands now: open ones too. {door} or {piece, i}, with t and open
func _reach(o: Vector3, d: Vector3, most: float) -> Dictionary:
	var h := hand.pick(o, d); var far := float(h.get("t", 99.0)); var best := {"t": most}
	for x in stage.shell.doors.values():
		if (x.at as Vector3).distance_to(o) > most + 3.0: continue
		var fr: Transform3D = x.fr; var inv := fr.affine_inverse(); var hit := inv * (o + d * far); var own: bool = absf(hit.z) < 0.25 and (x.R as Rect2).grow(0.1).has_point(Vector2(hit.x, hit.y)) # the light still sees every door shut: that must not hide the open leaf behind it
		var t := 99.0
		for i in x.leaves.size(): var l: Dictionary = x.leaves[i]; var m := (fr * Joinery.moved(x.o, x.leaves.size(), i, l.x0, l.x1, l.z, smoothstep(0.0, 1.0, x.k), x.R)).affine_inverse(); t = minf(t, _meets(m * o, m.basis * d, l.z, Rect2(l.x0, x.R.position.y, l.x1 - l.x0, x.R.size.y)))
		if t > 90.0 and x.k > 0.5: t = _meets(inv * o, inv.basis * d, 0.0, x.R) # the open doorway itself
		if t < best.t and (own or t < far + 0.3): best = {"t": t, "door": x, "open": x.want > 0.5}
	for p: Piece in stage.pieces.values():
		if not p.fronts or p.position.distance_to(o) > most + 4.0: continue
		var f := p.fronts.meets(o, d)
		if f and f[0] < best.t and f[0] < far + 0.12: best = {"t": f[0], "piece": p, "i": f[1], "open": p.fronts.wanted(f[1])}
	return best if best.size() > 1 else {}
func _meets(o: Vector3, d: Vector3, z: float, r: Rect2) -> float:
	if absf(d.z) < 1e-4: return 99.0
	var t := (z - o.z) / d.z; return t if t > 0.0 and r.grow(0.03).has_point(Vector2(o.x + d.x * t, o.y + d.y * t)) else 99.0
func swing(r: Dictionary) -> void: # opens or shuts what _reach found
	if r.has("door"): r.door.held = true; r.door.want = 0.0 if r.door.want > 0.5 else 1.0
	elif r.has("piece") and is_instance_valid(r.piece): (r.piece as Piece).fronts.toggle(r.i)
	look_t = 0.0; wake()
func _tap_walk(at: Vector2) -> void:
	var o := cam.project_ray_origin(at); var d := cam.project_ray_normal(at); var r := _reach(o, d, 6.0); var h := hand.pick(o, d); var p: Piece = h.get("piece")
	if r.has("piece") or r.has("door") and (not p or r.t < float(h.get("t", 99.0)) - 0.05): swing(r)
	elif p and (p.info.get("kind", "") in ["lamp", "light"] or p.it.key == "k_wall"): var l: Dictionary = p.it.get("lamp", {}).duplicate(); l["on"] = not l.get("on", true); var it := p.it; edit(func(): it["lamp"] = l)
	elif p and can_sit(p): sit(p)
	elif r: swing(r)
func can_sit(p: Piece) -> bool: return p.info.has("sit") or p.it.key == "y_spa" or SEAT.has(p.info.get("kind", "")) and not p.it.key.begins_with("dine")
func sit(p: Piece) -> void: seat = p; head = Vector2(p.rotation.y + PI + Yard.seat(p.it).yaw, -0.05); hud.walk()
func stand_up() -> void:
	if seat: var q := seat.transform * Vector3(0, 0, seat.box.end.z + 0.4); body.position = Vector3(q.x, stage.floor_at(Vector2(q.x, q.z), seat.position.y) + 0.02, q.z)
	seat = null; _free_spot(); hud.walk()
func design() -> void:
	if mode == "walk" or mode == "photo" and back_mode == "walk": view = "free"; want = [cam.position - cam.global_basis.z * 2.0, head.x, clampf(head.y, -0.6, 0.2), 2.0]; target = want[0]; yaw = want[1]; pitch = want[2]; dist = 2.0
	body.position.y = -50; seat = null; mode = "design"
	if me: me.visible = false; me.shade.visible = false
	for p: Piece in stage.pieces.values(): if p.fronts and p.fronts.live: p.fronts.shut(true)
	_doors(1.0); stick = -1; look_id = -1; mode = "design"; back_mode = "design"; hand.on = -1.0; hud.desk.leave()
	if house.has("visit"): hud.duel.out()
	else: hud.design()
## The camera at once where it is going
func settle() -> void: eye_now = eye; wide_now = wide; target = want[0]; yaw = want[1]; pitch = want[2]; dist = want[3]; stage.snap = true; _camera(1.0); wake()
func photo() -> void:
	drop(); back_mode = mode
	if mode == "design": head = Vector2(yaw, pitch)
	mode = "photo"; hud.photo()
func shoot() -> void:
	hud.visible = false
	for i in 3: await get_tree().process_frame
	wake(); await RenderingServer.frame_post_draw; var im := Glow.grab(get_viewport().get_texture().get_image()); hud.visible = true; hud.flash(); var name := "HouseProud_%s.jpg" % Time.get_datetime_string_from_system().replace(":", "").replace("T", "_")
	hud.toast("Photo saved to your gallery" if Album.keep(im, name) else "Photo kept inside the game: the gallery refused it.")
func snapshot() -> void: # the little picture on the first screen
	var im := Glow.grab(get_viewport().get_texture().get_image())
	if not im: return
	var s := im.get_size(); var w := mini(s.x, int(s.y * 1.6)); im = im.get_region(Rect2i((s.x - w) / 2, 0, w, s.y)); im.resize(480, 300, Image.INTERPOLATE_BILINEAR); im.save_jpg("%s/%s.jpg" % [Store.DIR, house.id], 0.85)
func look_again() -> void: # what is drawn may have changed though nothing moved
	if mode in ["design", "walk"]: _camera(1.0)
	wake()
func leave() -> void:
	if busy: return
	stage.keep(); drop(); hud.hush(); hud.visible = false; await get_tree().process_frame; await get_tree().process_frame; wake(); await RenderingServer.frame_post_draw; snapshot(); hud.visible = true; save_now(); home()
func back() -> void: # the phone's own Back button
	if busy: return
	if hud.close_top(): return
	if hud.which.begins_with("duel"): hud.duel.page.back(); return
	match hud.which:
		"show": hud.desk.skip = true; return
		"result": design(); return
		"brief": hud.desk.board(); return
		"board", "build": hud.home(); return
		"plans": hud.builder.ask(); return
		"section": hud.section.close(); return
		"laying": lay_end(false); return
		"architect":
			if hud.architect.sel: hud.architect.pick({})
			else: hud.architect.cancel()
			return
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
	if n in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_APPLICATION_RESUMED] and stage and stage.rig: stage.rig.g.sleep(n == NOTIFICATION_APPLICATION_PAUSED) # no work while another app is on the screen
	if n == NOTIFICATION_WM_GO_BACK_REQUEST: back()
	elif n in [NOTIFICATION_APPLICATION_PAUSED, NOTIFICATION_WM_WINDOW_FOCUS_OUT, NOTIFICATION_APPLICATION_FOCUS_OUT] and is_inside_tree() and mode in ["design", "walk", "photo"]: save_now(); touches.clear(); drag = ""; stick = -1; look_id = -1; stick_v = Vector2.ZERO
	elif n == NOTIFICATION_WM_CLOSE_REQUEST: save_now(); get_tree().quit()

# ---- every picture
## A picture is only drawn when something in it has changed (low_processor_usage_mode): nothing here may set again what is already so.
## The hand and the buttons are still looked at sixty times a second, so the first touch counts at once. The water and the leaves have a clock of their own, which runs while walking.
var cool: Cool; var clock := 0.0;
func wake() -> void: RenderingServer.global_shader_parameter_set("clock", clock)
func _process(dt: float) -> void:
	held += minf(dt, 0.08) # how long the finger has been down; a stutter does not make a quick tap a long one
	if mode == "walk" or mode == "photo" and back_mode == "walk": clock += minf(dt, 0.1); wake()
	if mode in ["design", "photo", "walk"] and not busy:
		if stage.shell.polish(cam): wake()
		if hud.desk.step(dt): wake()
		if dirty > 0: dirty -= dt; if dirty <= 0: save_now()
		_camera(dt); _in_the_way(); _mark(); cool.step(dt); hud.tick(dt)
## From a corner under the ceiling, a tall plant or curtain beside the camera would fill the picture: it is not drawn from there
func _in_the_way() -> void:
	for p: Piece in stage.pieces.values():
		var show_ := true
		if view == "corner" and mode == "design" and p != chosen: var b: AABB = p.transform * p.box; show_ = eye.distance_to(eye.clamp(b.position, b.end)) > 0.95
		elif view == "free" and mode == "design" and p != chosen and p.box.size.y > 1.3: # the same for a cupboard right between the camera and the room
			var b: AABB = p.transform * p.box; show_ = cam.position.distance_to(cam.position.clamp(b.position, b.end)) > 1.3 or not b.grow(0.1).intersects_segment(cam.position, target)
		var on := show_ and p.near or trying; if p.visible != on: p.visible = on
## Puts the marker round the chosen piece, on the floor, the ceiling or the wall
var marked := []
func _mark() -> void:
	var who: Piece = carried if carried != null and is_instance_valid(carried) and carried.visible else chosen if chosen != null and is_instance_valid(chosen) else null
	var now := [who.get_instance_id() if who else 0, who.transform if who else Transform3D(), who.ghostly if who else false, who.box if who else AABB(), chosen.get_instance_id() if chosen != null and is_instance_valid(chosen) else 0, chosen.transform if chosen != null and is_instance_valid(chosen) else Transform3D(), chosen.box if chosen != null and is_instance_valid(chosen) else AABB(), mode, opening, drag, str(grab) if drag else "", hud.pop_kind, hud.unit, past.size(), future.size()]
	if now == marked: return
	marked = now
	var on := who != null and mode == "design"; ring.visible = on; ring.material_override.set_shader_parameter("wash", (0.06 if hand.place_of(who) in ["wall", "drop"] else 0.26) if on and who.ghostly else 0.10)
	if opening and mode == "design":
		var f := House.opening(house, opening); if f.is_empty(): return
		for w in stage.shell.walls.values(): for h in w.holes: if h.o.id == opening:
			var r: Rect2 = h.rect; var g := Vector2(grab.x, grab.y) if drag == "opening" and grab.has("from") else Vector2.ZERO; var z := Vector2(r.size.x + 0.16, r.size.y + 0.16); ring.visible = true; ring.material_override.set_shader_parameter("wash", 0.02 if h.o.get("model", "") == "gap" else 0.10); (ring.mesh as PlaneMesh).size = z; ring.material_override.set_shader_parameter("size", z); var m := r.get_center() + g; ring.global_transform = Transform3D(Basis(w.u, Vector3.UP, w.n), w.a + w.u * m.x + Vector3.UP * m.y + w.n * 0.03) * Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3.ZERO)
		return
	if not on: return
	var b := who.box; var pl := hand.place_of(who); var flat := pl in ["wall", "drop"]; var m := 0.14 if not flat else 0.10; var s := Vector2(b.size.x + m, (b.size.y if flat else b.size.z) + m); var c := b.get_center()
	(ring.mesh as PlaneMesh).size = s; ring.material_override.set_shader_parameter("size", s)
	if hud.pop_kind == "units" and who == chosen and chosen.it.has("units"): # round the one unit being changed
		var sp: Dictionary = Kitchen.spans(chosen.it)[clampi(hud.unit, 0, chosen.it.units.size() - 1)]; var hi: float = chosen.it.h; var z := Vector2(sp.x1 - sp.x0 + 0.05, hi + 0.05); (ring.mesh as PlaneMesh).size = z; ring.material_override.set_shader_parameter("size", z); ring.global_transform = chosen.global_transform * Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3((sp.x0 + sp.x1) * 0.5, hi * 0.5, b.end.z + 0.02)); return
	if flat: ring.global_transform = who.global_transform * Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(c.x, c.y, b.position.z + 0.012))
	else: ring.global_transform = who.global_transform * Transform3D(Basis.IDENTITY, Vector3(c.x, b.end.y - 0.02 if pl == "ceil" else b.end.y + 0.02 if pl == "rug" else b.position.y + 0.03, c.z))
func _camera(dt: float) -> void:
	if dt < 1.0: dt = minf(dt, 0.1)
	var off: float = -aside * 0.5 * 2.0 * dist * tan(deg_to_rad(cam.fov) * 0.5) * get_viewport().get_visible_rect().size.aspect() if aside > 0.0 and mode == "design" else 0.0
	if absf(cam.h_offset - off) > 0.0005: cam.h_offset = off # setting it again, even to the same, draws the whole picture again
	hand.outdoors = view == "out" and mode == "design"; stage.in_air(hand.outdoors or mode == "walk" and _room_of(body.position + Vector3.UP * 0.5).is_empty()); stage.walking = mode == "walk" or mode == "photo" and back_mode == "walk"
	if mode == "walk" or mode == "photo" and back_mode == "walk":
		var e: Vector3
		if seat and is_instance_valid(seat): var sp := Yard.seat(seat.it); e = seat.transform * (sp.at + Vector3(0, 0, 0.05)); e.y = seat.position.y + (sp.eye if sp.eye > 0.0 else float(SEAT.get(seat.info.kind, 1.1))); _doors(dt)
		else:
			var v := Basis(Vector3.UP, head.x) * Vector3(stick_v.x, 0, stick_v.y) * (1.5 if third else 1.9); body.velocity = body.velocity.lerp(v, 1.0 - exp(-dt * 9.0)); body.velocity.y = 0; var stood := body.position; body.move_and_slide(); var fy := stage.floor_at(Vector2(body.position.x, body.position.z), body.position.y)
			if fy < stood.y - 1.5: body.position = stood; fy = stage.floor_at(Vector2(stood.x, stood.z), stood.y) # nobody walks out of a door upstairs into the air
			hand.on = maxf(0.0, _storey(body.position.y)); body.position.y = lerpf(body.position.y, fy + 0.02, 1.0 - exp(-dt * 12.0)); e = body.position + Vector3.UP * 1.62; _doors(dt); var here := _room_of(body.position + Vector3.UP); if here and here != stage.room.id: stage.enter(here); house["at"] = here
		if me: e = _follow(dt, e)
		cam.position = e if third and back_off > 0.0 and cam.position.distance_to(e) < 0.4 else cam.position.lerp(e, 1.0 - exp(-dt * 14.0)); cam.basis = Basis.from_euler(Vector3(head.y, head.x, 0)); cam.fov = fov + 4; stage.sight(false, _room_of(cam.position)); return
	if mode == "photo": want[1] = head.x; want[2] = head.y
	glide = maxf(0.0, glide - dt); var k := 1.0 - exp(-dt * (6.5 if glide > 0 else 16.0)) if dt < 1.0 else 1.0;
	if not orbits():
		eye_now = eye_now.lerp(eye, k); wide_now = lerpf(wide_now, wide, k); want[3] = maxf(1.0, want[3]); want[0] = eye - Basis.from_euler(Vector3(want[2], want[1], 0)).z * want[3]
	target = target.lerp(want[0], k); yaw = lerpf(yaw, want[1], k); pitch = lerpf(pitch, want[2], k); dist = lerpf(dist, want[3], k); var b := Basis.from_euler(Vector3(pitch, yaw, 0)); var p := target + b.z * dist; p.y = maxf(p.y, stage.room.get("y", 0.0) + 0.12) if view != "out" else maxf(p.y, stage.floor_at(Vector2(p.x, p.z)) + 0.5)
	if not orbits(): p = eye_now; b = Basis.from_euler(Vector3(pitch, yaw, 0))
	var to := Transform3D(b, p); var wd := fov if orbits() else wide_now + (fov - 62.0)
	if dt >= 1.0 or absf(cam.fov - wd) > 0.002 or cam.position.distance_squared_to(p) > 1e-8 or cam.basis.z.distance_squared_to(b.z) > 1e-9 or cam.basis.x.distance_squared_to(b.x) > 1e-9: cam.transform = to; cam.fov = wd
	stage.look_at = Vector3(target.x, stage.room.get("y", 0.0) + 1.3, target.z) if view != "top" else Vector3(eye.x, stage.room.get("y", 0.0) + 1.3, eye.z)
	if view == "out": stage.sight(false, ""); return
	if stage.room.is_empty(): return
	if view == "free" and stage.shell.shape.size() > 1: for s in stage.shell.shape: if s.id != stage.room.id and absf(s.y - stage.room.y) < 0.1 and Geometry2D.is_point_in_polygon(Vector2(target.x, target.z), s.poly) and dt < 1.0:
		stage.enter(s.id); house["at"] = s.id; if surface and surface.get_slice(":", 1) != s.id: surface = ""; stage.shell.mark("")
		hud.refresh()
	stage.sight(_room_of(p) != stage.room.id, stage.room.id)
var aside := 0.0 ## how much of the screen, from the left, is covered by the plan
func storey_of(y: float) -> int: return clampi(roundi(y / (float(house.storeys[0].height) + House.SLAB)), 0, house.storeys.size() - 1)
func _storey(y: float) -> float: # the floor this height belongs to
	var b := 0.0
	for s in stage.shell.shape: if s.y < y + 0.9 and s.y > b: b = s.y
	return b
func _room_of(p: Vector3) -> String:
	for s in stage.shell.shape: if p.y > s.y - 0.05 and p.y < s.top + (0.27 if stage.shell.steps else -0.03) and Geometry2D.is_point_in_polygon(Vector2(p.x, p.z), s.poly): return s.id
	return ""
## Draws the person once, close by and as mirrors see them, while the loading screen is still up. Otherwise their shaders are built when Walk is pressed, and a phone freezes.
var trying := false ## everything is shown, behind the loading screen
func _rehearse() -> void:
	if get_viewport().disable_3d: return
	var d := -cam.global_basis.z; d.y = 0.0; d = d.normalized() if d.length() > 0.1 else Vector3.FORWARD; me.position = cam.position + d * 1.7; me.position.y = stage.room.get("y", 0.0); me.floor_y = me.position.y; me.rotation.y = atan2(-d.x, -d.z); me.visible = true; me.act(0.1, 0.0); me.feel(stage.rig, 1.0)
	for own in [false, true]: me.unseen(own); for i in 2: wake(); await get_tree().process_frame
	me.visible = false
	var all := stage.pieces.values() # and what is moved, as a shadow of itself, also what stands behind the camera
	var wide := func(p: Piece, on: bool) -> void: for c: MeshInstance3D in p.find_children("*", "MeshInstance3D", true, false): c.extra_cull_margin = 100.0 if on else 0.0
	trying = true
	for p in all: p.visible = true; p.ghost(true); wide.call(p, true)
	for i in 2: wake(); await get_tree().process_frame
	trying = false
	for p in all: if is_instance_valid(p): p.ghost(false); wide.call(p, false)
func _measure() -> void:
	for i in 4: await get_tree().process_frame
	await cool.measure(); stage.rig.quality = 0 if cool.level < 1 else 1
