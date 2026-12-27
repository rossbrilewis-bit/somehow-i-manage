class_name Stage extends Node3D
## The house on its plot: shell, furniture, light, view and the camera's exposure. Everything on the screen hangs from here.
signal ready_to_see; signal changed
var rig := Rig.new(); var world := World.new(); var shell := Shell.new(); var pieces := {}; var house := {}; var we := WorldEnvironment.new(); var mir_env: Environment; var cam: Camera3D; var lens := 1.0; var lens_want := 1.0; var bal := 1.0; var bal_want := 1.0; var lamps_on := 1.0; var probe_at := 0.0; var snap := true; var bright := 1.0; var wb_want := Vector3.ONE; var peeking := false; var envs := {}
## How much a lamp counts at each hour: daylight is far stronger than any bulb.
const LAMP := {"morning": 0.55, "day": 0.35, "evening": 1.0, "night": 1.0}

func lamp() -> float: var k: float = LAMP[house.time]; var w: Dictionary = World.WET.get(house.get("sky", ""), {}); return minf(1.0, k + float(w.get("dim", 0.0))) if w else k
var world_sky := ""
func _ready() -> void:
	add_child(rig); add_child(world); add_child(shell); shell.rig = rig; shell.world = world; we.environment = world.env; add_child(we); mir_env = world.env.duplicate(); mir_env.tonemap_mode = Environment.TONE_MAPPER_LINEAR; mir_env.glow_enabled = false; mir_env.adjustment_enabled = false; rig.settled.connect(_settled); rig.meter = even; rig.lift_at = lift_at
	shell.lens_now = func() -> float: return lens
	rig.around = _around; rig.finished.connect(_finished)

## The finished light is kept in a file beside the house, so that opening it again needs no working out
const LIGHT := 1 # raise this when light is worked out in another way
var keep_in := 0.0; var writing := -1
static func light_file(id: String) -> String: return "user://light/%s.bin" % id.validate_filename()
func _mark() -> String: return ("%d " % LIGHT) + JSON.stringify([house.storeys, house.items, house.get("site", {}), house.location, house.time, house.get("sky", "")]).sha256_text()
func keep() -> void:
	keep_in = 0.0; if house.is_empty() or not house.get("id", "") or not rig.done() or rig.first: return
	var name := light_file(house.id); var mark := _mark(); if kept == name + mark: return
	kept = name + mark; if writing >= 0: WorkerThreadPool.wait_for_task_completion(writing)
	var b: PackedByteArray = rig.g.save_light(); writing = WorkerThreadPool.add_task(_write.bind(name, mark, b), false, "light")
var kept := ""
static func _write(name: String, mark: String, b: PackedByteArray) -> void:
	DirAccess.make_dir_recursive_absolute("user://light"); var f := FileAccess.open(name + ".new", FileAccess.WRITE); if not f: return
	var c := b.compress(FileAccess.COMPRESSION_ZSTD); f.store_pascal_string(mark); f.store_64(b.size()); f.store_64(c.size()); f.store_buffer(c); var ok := f.get_error() == OK; f.close(); if ok: DirAccess.rename_absolute(name + ".new", name)
	var l := Array(DirAccess.get_files_at("user://light")).map(func(n): return "user://light/" + n); l.sort_custom(func(a, z): return FileAccess.get_modified_time(a) > FileAccess.get_modified_time(z)) # the last eight houses
	for n in l.slice(8): DirAccess.remove_absolute(n)
func _kept_light() -> PackedByteArray:
	if writing >= 0: WorkerThreadPool.wait_for_task_completion(writing); writing = -1
	var f := FileAccess.open(light_file(house.get("id", "")), FileAccess.READ) if house.get("id", "") else null; if not f or f.get_pascal_string() != _mark(): return PackedByteArray()
	var n := f.get_64(); var c := f.get_buffer(f.get_64()); return c.decompress(n, FileAccess.COMPRESSION_ZSTD) if n > 0 and n < 400000000 else PackedByteArray()
func _exit_tree() -> void: if writing >= 0: WorkerThreadPool.wait_for_task_completion(writing); writing = -1

signal step(done: float, words: String)
func open(h: Dictionary) -> void:
	rig.quiet()
	for p in pieces.values(): p.gone()
	pieces.clear(); house = {}; step.emit(0.03, "Opening the view"); await _rest(); world.open(h.location); step.emit(0.18, "Building the walls"); await _rest(); rig.first = true; shell.build(h); house = h; enter(h.get("at", ""), false); rig.first = true; snap = true; var n := 0; var last := Time.get_ticks_msec()
	for i in h.items:
		_add(i); n += 1
		if Time.get_ticks_msec() - last > 60: step.emit(0.25 + 0.3 * n / h.items.size(), "Bringing in the furniture"); await _rest(); last = Time.get_ticks_msec()
	for u in pieces.values(): # a furnished home comes with the wish to have its shelves filled, not with every book
		if u.it.get("fill") is Dictionary and Shelf.holds(u) and not h.items.any(func(i): return i.get("on", "") == u.it.id): var l := Shelf.fill(u, u.it.fill, range(Shelf.places(u).size())); h.items.append_array(l); for i in l: _add(i)
	shell.spare_plants(pieces); world.light_yard()
	step.emit(0.58, "Working out the light"); await _rest(); time(h.time); shell.moved = false; looks.clear(); touched.clear(); fixed = {}; ref = 0.0; lift = {}; kept = ""; rig.first_time = true; rig.everything = true
	for st in h.storeys: for r in st.rooms: looks[r.id] = hash(r.finish)
	_finishes(h)
	if rig.again(_kept_light()): kept = light_file(h.id) + _mark()
## The room being worked on: it gets its light first. again: work its light out now.
var room := {}
func enter(id: String, again := true) -> void:
	var was: String = room.get("id", ""); room = shell.shape[0]
	for s in shell.shape: if s.id == id: room = s
	_focus()
	if again and was != room.id and rig.rest and not rig.g.is_busy(): rig.ask(true, 0.02)
## Draws only what can be seen from the camera. cut: looking into the room from outside it
func sight(cut: bool, from: String) -> void:
	peeking = cut; var see := {}; world.reach(not cut and from == ""); if from == "" and not cut and rig.rest: rig.idle = 0.0
	if cut: var q := shell.into(cam, room.id, cam.global_basis.z.y < 0.55); see = q[1]; shell.show_rooms(true, room.id, see, q[0])
	else: see = shell.seen(cam, from); shell.show_rooms(false, room.id, see)
	for p: Piece in pieces.values(): p.near = see.has(p.home)
	var mask := 0xfffff if from == "" or (cut or see.has("")) and Store.prefs.get("land", true) else 0xffffd; if cam.cull_mask != mask: cam.cull_mask = mask # no window in view: the land, the town, the sea and the rain need not be drawn
func floor_at(q: Vector2, y := 0.0) -> float: # how high feet stand at this place on the plan
	for s in shell.steps:
		var l: Vector3 = s.inv * Vector3(q.x, 0, q.y); if l.x < -0.05 or l.x > s.o.W + 0.05 or l.z < -0.1 or l.z > s.o.L + 0.05: continue
		var up: float = s.y + Stairs.high(s.o, Vector2(l.x, l.z)); if absf(up - y) < 0.9: return up
	for s in shell.shape: if absf(s.y - y) < 1.6 and Geometry2D.is_point_in_polygon(q, s.poly): return s.y
	for l in shell.links: # in a doorway one is in no room, but still on the floor of the two beside it
		var c: Vector3 = l.c[0]; var d: Vector3 = l.c[1]; if l.n.y != 0.0 or absf(c.y - y) > 1.6: continue
		var a := Vector2(c.x, c.z); if Geometry2D.get_closest_point_to_segment(q, a, Vector2(d.x, d.z)).distance_to(q) > 0.3: continue
		for s in shell.shape: if s.id == l.a and absf(c.y - s.y) < 0.12: return s.y
	return outside(q)
## Which part of the light comes first: the room being worked on, or everything when the camera is in the garden
var airy := false
func in_air(on: bool) -> void:
	if on == airy: return
	airy = on; _focus(); if on and house and rig.everything and rig.rest: rig.idle = 0.0
func _focus() -> void:
	if airy and rig.everything: rig.focus = AABB(); return
	rig.focus = _box(room) if shell.shape.size() > 1 else AABB()
static func _box(s: Dictionary) -> AABB: return AABB(Vector3(s.lo.x - 0.15, s.y - 0.1, s.lo.y - 0.15), Vector3(s.hi.x - s.lo.x + 0.3, s.top - s.y + 0.3, s.hi.y - s.lo.y + 0.3))
## The rooms where something changed since the light was last finished, and those that get light from them through an open way or glass
var touched := {}
func _around() -> Array:
	for i in rig.g.unlit(): var n: Node = rig.things.get(i); if is_instance_valid(n): for r in n.get_meta("rooms", []): if r: touched[r] = 1
	var ids := touched.duplicate()
	for l in shell.links: if l.a and l.b and not l.solid: if touched.has(l.a): ids[l.b] = 1
	for l in shell.links: if l.a and l.b and not l.solid: if touched.has(l.b): ids[l.a] = 1
	return shell.shape.filter(func(s): return ids.has(s.id)).map(func(s): return _box(s))
func in_open(i: Dictionary) -> bool:
	var p := Vector3(i.pos[0], i.pos[1], i.pos[2]); if Craft.INFO.has(i.key) and Craft.INFO[i.key].place == "yard": return true
	return i.get("room", "") == "" and p.y < 1.5 and p != Vector3.ZERO and not shell.shape.is_empty() and not shell.shape.any(func(s): return Rect2(s.lo, s.hi - s.lo).grow(0.2).has_point(Vector2(p.x, p.z)))
func outside(q: Vector2, but: Piece = null, solid := false) -> float: # solid: what furniture can stand on, so not the floor of a pool
	var on := NAN
	for p: Piece in pieces.values():
		if p == but or p.info.get("place", "") != "yard" or not is_instance_valid(p) or solid and p.it.key in ["y_pool", "y_steps"]: continue
		var l: Vector3 = p.transform.affine_inverse() * Vector3(q.x, p.position.y, q.y); var t := Yard.high(p.it, Vector2(l.x, l.z)); if is_nan(t): continue
		var up: float = p.position.y + t; if is_nan(on) or p.it.key == "y_pool" or up > on: on = up
		if p.it.key == "y_pool" and t < -0.2: return up
	if not is_nan(on): return on
	return 0.0 if shell.decked(q) else world.garden.foot(q.x, q.y) if world.garden else -0.3
func _rest() -> void: await get_tree().process_frame
## Makes the room match the saved house again, touching only what differs. Used by every edit, and by undo.
func sync(h: Dictionary) -> void:
	house = h; shell.h = h; var want := {}
	for i in h.items: want[i.id] = i
	var new := {}; for id in pieces.keys(): if not want.has(id): new[pieces[id].home] = 1; pieces[id].gone(); pieces.erase(id)
	if shell.planned != House.words(shell.plan(h)): shell.build(h); _finishes(h); enter(room.get("id", ""), false); new[""] = 1
	else:
		for st in h.storeys: for r in st.rooms:
			var fh := hash(r.finish); if looks.get(r.id, fh) != fh: new[r.id] = 1
			looks[r.id] = fh
		_finishes(h)
	for i in h.items:
		var p: Piece = pieces.get(i.id)
		if not p: new[_add(i).home] = 1; continue
		var a: Dictionary = p.was; p.it = i
		if a.key != i.key or Craft.INFO.has(i.key) and (not Craft.same(a, i) or p.cuts != shell.cuts_for(i)) or p.out != in_open(i): new[p.home] = 1; p.gone(); new[_add(i).home] = 1; continue
		if a != i: new[p.home] = 1; new[i.get("room", p.home)] = 1
		p.place(); p.paint(); p.was = i.duplicate(true)
	shell.h = h; if shell.dig_again(): rig.first = false
	shell.spare_plants(pieces); world.light_yard()
	if shell.moved: shell.moved = false; time(h.time)
	elif world.tod + world.sky != h.time + h.get("sky", "") and pending + world_sky != h.time + h.get("sky", ""): time(h.time, false)
	elif new: touched.merge(new); lamps(); rig.ask()
	else: still.emit()
func _finishes(h: Dictionary) -> void: # the shell leaves alone what already looks that way
	for st in h.storeys: for r in st.rooms:
		shell.refinish("floor:" + r.id, r.finish.floor); shell.refinish("ceiling:" + r.id, r.finish.ceiling)
		for w in st.walls:
			var fin: Dictionary = r.finish.walls.get(w.id, r.finish.walls.all); var k := "%s:%s" % [r.id, w.id]; shell.refinish("wall:" + k, fin); shell.refinish("mould:" + k, Shell.wood(fin, r.finish.trim))
			if fin.has("low"): shell.refinish("wall:" + k + ":low", fin.low); shell.refinish("mould:" + k + ":low", Shell.wood(fin.low, r.finish.trim)); shell.refinish("dado:" + k, Shell.wood(fin.low, r.finish.trim))
var looks := {}; signal still ## nothing changed that the light depends on
func _add(i: Dictionary) -> Piece: var p := Piece.new(); shell.add_child(p); p.make(self, i); pieces[i.id] = p; return p

## now: change the view at once (behind the loading screen). Otherwise the view changes in the same moment as the light in the room, when that is ready.
var pending := ""
signal turning
func _round(a: PackedFloat32Array) -> PackedFloat32Array: # the panorama as it lies round a house that was turned
	var by := posmod(roundi(float(world.stands.get("turn", 0.0)) / 360.0 * 256.0), 256) * 3; if by == 0: return a
	var o := PackedFloat32Array(); for y in 128: var r := y * 768; o.append_array(a.slice(r + by, r + 768)); o.append_array(a.slice(r, r + by))
	return o
func time(t: String, now := true) -> void:
	house.time = t; pending = "" if now else t; world_sky = house.get("sky", "")
	var w: String = house.get("sky", ""); world.shelter(shell.shape)
	if now: world.at(t, w)
	var e := "res://assets/land/%s_env_%s.hdr" % [house.location, t]
	if envs.size() > 8: envs.clear()
	if w: e += w; if not envs.has(e): envs[e] = World.pano(house.location, t, w).get_data().to_float32_array()
	if not envs.has(e) and ResourceLoader.exists(e): var im: Image = load(e).get_image(); im.decompress(); im.clear_mipmaps(); im.resize(256, 128, Image.INTERPOLATE_BILINEAR); im.convert(Image.FORMAT_RGBF); envs[e] = im.get_data().to_float32_array()
	if envs.has(e): rig.g.set_env(_round(envs[e]), 256, 128, 1.0)
	else: rig.g.set_env(PackedFloat32Array([1, 1, 1]), 1, 1, World.now(t, w).sky)
	var d := World.now(t, w); rig.g.set_sun(world.sun_dir(t), d.c, float(d.sun) * PI, 0.0047); rig.lamp = lamp(); lamps(); rig.first = true; rig.ask(false)
	if now: RenderingServer.global_shader_parameter_set("lamp_glow", lamp()); snap = true
func lamps() -> void:
	var a := PackedFloat32Array()
	for p in pieces.values(): a.append_array(p.lamps())
	for s in shell.shape: # a room without any lamp of its own, and without a window or at night, would have no light at all
		if pieces.values().any(func(p): return p.home == s.id and p.info.get("lum", 0.0) > 0) or house.time != "night" and shell.links.any(func(l): return s.id in [l.a, l.b] and "" in [l.a, l.b] and not l.solid): continue
		var m := middle(s); a.append_array([m.x, s.y + s.h - 0.25, m.z, 0.09, 0.22, 0.19, 0.15, 0.0, -1.0, 0.0, -2.0, 0.0])
	rig.g.set_lamps(a)
## Somewhere in the open in a room, at the height of the eyes
func middle(s: Dictionary) -> Vector3:
	var m := Vector2((s.lo.x + s.hi.x) * 0.5, (s.lo.y + s.hi.y) * 0.5); if Geometry2D.is_point_in_polygon(m, s.poly): return Vector3(m.x, s.y + 1.5, m.y)
	var best := 0.0
	for t in range(0, 60): # an L-shaped room: the middle of its widest part
		var q := Vector2(lerpf(s.lo.x, s.hi.x, fmod(t * 0.7549, 1.0)), lerpf(s.lo.y, s.hi.y, fmod(t * 0.5698, 1.0))); if not Geometry2D.is_point_in_polygon(q, s.poly): continue
		var d := INF; for i in s.poly.size(): d = minf(d, q.distance_to(Geometry2D.get_closest_point_to_segment(q, s.poly[i], s.poly[(i + 1) % s.poly.size()])))
		if d > best: best = d; m = q
	return Vector3(m.x, s.y + 1.5, m.y)
## Evens out the light between the rooms, as photographers do when they put several exposures together. A dim room gets more, so that none looks black from the doorway and the camera has next to nothing to adjust when you walk in.
const EVEN := {"morning": 0.9, "day": 0.9, "evening": 0.78, "night": 0.75}
var lift := {}; var ref := 0.0
func _light_in(s: Dictionary, lifted := false) -> float: # how bright a room is, from a few places: one of them may be inside a cupboard
	var a := []; var m := middle(s); var d: Vector2 = (s.hi - s.lo) * 0.27
	for o in [Vector2.ZERO, d, -d, Vector2(d.x, -d.y), Vector2(-d.x, d.y)]:
		if not Geometry2D.is_point_in_polygon(Vector2(m.x, m.z) + o, s.poly): continue
		var e: float = rig.g.meter(m + Vector3(o.x, 0, o.y), rig.day, rig.lamp, 110, lifted); if e > 0.0: a.append(e)
	if a.is_empty(): return -1.0
	a.sort(); return a[a.size() * 2 / 3]
func even() -> void:
	if house.is_empty(): return
	var l := {}
	for s in shell.shape: var e := _light_in(s); if e > 0.0: l[s.id] = e
	if l.is_empty(): return
	if rig.everything or ref <= 0.0: ref = l.values().max()
	for s in shell.shape: # a room that gives no answer counts as the darkest: better too much light than a black room
		var e: float = l.get(s.id, l.values().min()); var w: float = pow(ref / maxf(e, ref / 400.0), EVEN[house.time]); if not lift.has(s.id) or absf(w / float(lift[s.id]) - 1.0) > 0.06: lift[s.id] = w
	rig.plenty = ref * 4.0; rig.g.set_plenty(rig.plenty)
	for i in rig.things:
		var n: Node = rig.things[i]; if not is_instance_valid(n): continue
		var k := 0.0; var m := 0
		if n.has_meta("rooms"):
			for r in n.get_meta("rooms"): if r: k += log(lift.get(r, 1.0)); m += 1
		elif n.get_parent() is Piece: k = log(lift.get((n.get_parent() as Piece).home, 1.0)); m = 1
		rig.g.set_lift(i, exp(k / m) if m else 1.0)
	for p: Piece in pieces.values(): if p.stand_in >= 0: p.feel()
## The light the camera is set for. Walking, it goes mostly by the light all round, which changes little by little through a doorway, and less by where one happens to look.
var walking := false
func seen(eye: Transform3D, aspect: float) -> float:
	var e: float = rig.g.view_light(eye, deg_to_rad(cam.fov), aspect, rig.day, rig.lamp, 220); if not walking or not room_at(eye.origin): return e
	var a: float = rig.g.meter(eye.origin, rig.day, rig.lamp, 160, true); return a if e <= 0.0 else e if a <= 0.0 else pow(e, 0.35) * pow(a, 0.65)
func room_at(at: Vector3) -> String:
	for s in shell.shape: if at.y > s.y - 0.2 and at.y < s.top + 0.1 and Geometry2D.is_point_in_polygon(Vector2(at.x, at.z), s.poly): return s.id
	return ""
func lift_at(at: Vector3) -> float: return lift.get(room_at(at), 1.0)
func relight(warm := true, soon := 0.12) -> void: touched[room.id] = 1; lamps(); rig.ask(warm, soon)

func _settled() -> void:
	if house.is_empty(): return
	probe_at = 0.25
	if pending: turning.emit(); world.at(pending, house.get("sky", "")); RenderingServer.global_shader_parameter_set("lamp_glow", lamp()); pending = ""; snap = true
	if snap or fixed.is_empty() or rig.everything: _fix()
	if rig.last_pass == 1 and snap: ready_to_see.emit()
## From outside looking in, judge the light from where the camera is pointing, inside the room
var look_at := Vector3(0, 1.2, 0)
func eye_for() -> Transform3D: return Transform3D(cam.global_basis, look_at + cam.global_basis.z * 1.2) if peeking else cam.global_transform
## The brightness and the colour of the picture are worked out with the light, one for the house and one for the open air, and then stay as they are.
## The rooms are made alike in `even`, so nothing changes when one walks from room to room; only going out of doors or in does it.
var fixed := {}
func _fix() -> void:
	var d := World.now(house.time, house.get("sky", "")); var l := []; var c := Vector3.ZERO; var lo := Vector2(1e9, 1e9); var hi := -lo
	for s in shell.shape:
		var e := _light_in(s, true); if e > 0.0: l.append(e)
		lo = lo.min(s.lo); hi = hi.max(s.hi); var m := middle(s); for k in 4: var t: Color = rig.g.view_tint(Transform3D(Basis(Vector3.UP, k * PI * 0.5), m), 1.4, 1.0, rig.day, rig.lamp, 40); c += Vector3(t.r, t.g, t.b)
	if l.is_empty(): return
	l.sort(); var e: float = l[l.size() / 2]; var lens_ := minf(0.43 / pow(e, 0.94) * float({"evening": 0.80, "night": 0.78}.get(house.time, 1.0)), 60.0 / d.sky); fixed["in"] = [lens_, clampf(pow(0.30 / (lens_ * maxf(0.02, d.sky)), 0.72), 0.045, 1.0), _white(c)]
	var o := []; c = Vector3.ZERO; var mid := Vector3((lo.x + hi.x) * 0.5, 1.6, (lo.y + hi.y) * 0.5)
	for k in 4: # from the garden, looking at the house from all sides
		var b := Basis(Vector3.UP, k * PI * 0.5); var eye := Transform3D(b, mid + b.z * (((hi.y - lo.y) if k % 2 == 0 else (hi.x - lo.x)) * 0.5 + 6.0)); var x: float = rig.g.view_light(eye, 1.0, 1.8, rig.day, rig.lamp, 220); if x > 0.0: o.append(x)
		var t: Color = rig.g.view_tint(eye, 1.0, 1.8, rig.day, rig.lamp, 100); c += Vector3(t.r, t.g, t.b)
	o.sort(); lens_ = 0.25 / d.sky; var bal_ := 1.0
	if o: lens_ = minf(0.43 / pow(o[o.size() / 2], 0.94) * float({"evening": 0.80, "night": 0.78}.get(house.time, 1.0)), 60.0 / d.sky); bal_ = clampf(pow(0.30 / (lens_ * maxf(0.02, d.sky)), 0.72), 0.045, 1.0)
	if house.time != "night": var g: float = 0.25 / d.sky * (1.45 if house.get("sky", "") else 1.0); var q: Array = {"morning": [1.2, 3.4, 0.70], "evening": [1.8, 5.5, 1.0]}.get(house.time, [1.0, 2.4, 0.47]); lens_ = clampf(lens_, g * q[0], g * q[1]); bal_ = clampf(q[2] / (lens_ * d.sky), 0.045, 1.0) # in the open it goes by the sky
	fixed["out"] = [lens_, bal_, _white(c)]
func _white(c: Vector3) -> Vector3:
	c /= maxf(1e-6, c.dot(Vector3(0.2126, 0.7152, 0.0722))); var w: float = {"morning": 0.62, "day": 0.82, "evening": 0.42, "night": 0.55}[house.time]; c = Vector3(pow(c.x, -w), pow(c.y, -w), pow(maxf(c.z, 0.05), -w)); return c / c.dot(Vector3(0.2126, 0.7152, 0.0722))
func outdoors() -> bool: return airy and not peeking
func _expose(dt: float) -> void:
	if not cam or pending or fixed.is_empty(): return
	var f: Array = fixed["out" if outdoors() else "in"]; lens_want = f[0] * bright; bal_want = f[1]; wb_want = f[2]
	if not snap and lens == lens_want and bal == bal_want and world.wb.is_equal_approx(wb_want): return
	var k := 1.0 if snap or absf(log(lens / lens_want)) + absf(log(bal / bal_want)) < 0.004 else 1.0 - exp(-dt * 3.5)
	lens = lens_want if k == 1.0 else lens * pow(lens_want / lens, k); bal = bal_want if k == 1.0 else bal * pow(bal_want / bal, k); world.wb = world.wb.lerp(wb_want, k); world.expose(lens, bal); for p in shell.probes: p.at.intensity = clampf(lens / p.lens, 0.05, 20.0)
	if rig.last_pass > 0: snap = false
func _finished() -> void: touched.clear(); _fix(); keep_in = 3.0
func _process(dt: float) -> void:
	if house.is_empty(): return
	_expose(dt)
	if keep_in > 0.0 and rig.done(): keep_in -= dt; if keep_in <= 0.0: keep()
	if probe_at > 0: probe_at -= dt; if probe_at <= 0: _probes()
	if cam: for p in pieces.values(): if p.mirror: p.mirror.see(cam, mir_env)
func _probes() -> void: # the pictures of the room that shiny things reflect
	shell.fresh_mirrors()
