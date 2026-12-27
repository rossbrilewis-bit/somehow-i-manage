class_name Stage extends Node3D
## The house on its plot: shell, furniture, light, view and the camera's exposure. Everything on the screen hangs from here.
signal ready_to_see; signal changed
var rig := Rig.new(); var world := World.new(); var shell := Shell.new(); var pieces := {}; var house := {}; var we := WorldEnvironment.new(); var mir_env: Environment; var cam: Camera3D; var lens := 1.0; var lens_want := 1.0; var bal := 1.0; var bal_want := 1.0; var lamps_on := 1.0; var probe_lens := 1.0; var probe_at := 0.0; var check := 0.0; var snap := true; var bright := 1.0; var wb_want := Vector3.ONE; var peeking := false; var envs := {}
## How much a lamp counts at each hour: daylight is far stronger than any bulb.
const LAMP := {"morning": 0.55, "day": 0.35, "evening": 1.0, "night": 1.0}

func lamp() -> float: var k: float = LAMP[house.time]; var w: Dictionary = World.WET.get(house.get("sky", ""), {}); return minf(1.0, k + float(w.get("dim", 0.0))) if w else k
var world_sky := ""
func _ready() -> void:
	add_child(rig); add_child(world); add_child(shell); shell.rig = rig; shell.world = world; we.environment = world.env; add_child(we); mir_env = world.env.duplicate(); mir_env.tonemap_mode = Environment.TONE_MAPPER_LINEAR; mir_env.glow_enabled = false; mir_env.adjustment_enabled = false; rig.settled.connect(_settled); rig.meter = even; rig.lift_at = lift_at

signal step(done: float, words: String)
func open(h: Dictionary) -> void:
	for p in pieces.values(): p.gone()
	pieces.clear(); house = {}; step.emit(0.03, "Opening the view"); await _rest(); world.open(h.location); step.emit(0.18, "Building the walls"); await _rest(); shell.build(h); house = h; enter(h.get("at", ""), false); rig.first = true; snap = true; var n := 0; var last := Time.get_ticks_msec()
	for i in h.items:
		_add(i); n += 1
		if Time.get_ticks_msec() - last > 60: step.emit(0.25 + 0.3 * n / h.items.size(), "Bringing in the furniture"); await _rest(); last = Time.get_ticks_msec()
	for u in pieces.values(): # a furnished home comes with the wish to have its shelves filled, not with every book
		if u.it.get("fill") is Dictionary and Shelf.holds(u) and not h.items.any(func(i): return i.get("on", "") == u.it.id): var l := Shelf.fill(u, u.it.fill, range(Shelf.places(u).size())); h.items.append_array(l); for i in l: _add(i)
	shell.spare_plants(pieces); world.light_yard()
	step.emit(0.58, "Working out the light"); await _rest(); time(h.time)
## The room being worked on: it gets its light first. again: work its light out now.
var room := {}
func enter(id: String, again := true) -> void:
	var was: String = room.get("id", ""); room = shell.shape[0]
	for s in shell.shape: if s.id == id: room = s
	_focus()
	if again and was != room.id and rig.rest: rig.ask(true, 0.02)
## Draws only what can be seen from the camera. cut: looking into the room from outside it
func sight(cut: bool, from: String) -> void:
	peeking = cut; var see := {}; world.reach(not cut and from == ""); if from == "" and not cut and rig.rest: rig.idle = 0.0
	if cut: var q := shell.into(cam, room.id, cam.global_basis.z.y < 0.55); see = q[1]; shell.show_rooms(true, room.id, see, q[0])
	else: see = shell.seen(cam, from); shell.show_rooms(false, room.id, see)
	for p: Piece in pieces.values(): p.near = see.has(p.home)
func floor_at(q: Vector2, y := 0.0) -> float: # how high feet stand at this place on the plan
	for s in shell.steps:
		var l: Vector3 = s.inv * Vector3(q.x, 0, q.y); if l.x < -0.05 or l.x > s.o.W + 0.05 or l.z < -0.1 or l.z > s.o.L + 0.05: continue
		var up: float = s.y + Stairs.high(s.o, Vector2(l.x, l.z)); if absf(up - y) < 0.9: return up
	for s in shell.shape: if absf(s.y - y) < 1.6 and Geometry2D.is_point_in_polygon(q, s.poly): return s.y
	return outside(q)
## Which part of the light comes first: the room being worked on, or everything when the camera is in the garden
var airy := false
func in_air(on: bool) -> void:
	if on == airy: return
	airy = on; _focus(); if on and house and not house.items.is_empty(): relight()
func _focus() -> void:
	if airy: rig.focus = AABB(); return
	rig.focus = AABB(Vector3(room.lo.x - 0.15, room.y - 0.1, room.lo.y - 0.15), Vector3(room.hi.x - room.lo.x + 0.3, room.h + 0.2, room.hi.y - room.lo.y + 0.3)) if shell.shape.size() > 1 else AABB()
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
	for id in pieces.keys(): if not want.has(id): pieces[id].gone(); pieces.erase(id)
	if shell.planned != House.words(shell.plan(h)): shell.build(h); enter(room.get("id", ""), false)
	else:
		for st in h.storeys: for r in st.rooms:
			shell.refinish("floor:" + r.id, r.finish.floor); shell.refinish("ceiling:" + r.id, r.finish.ceiling)
			for w in st.walls:
				var fin: Dictionary = r.finish.walls.get(w.id, r.finish.walls.all); var k := "%s:%s" % [r.id, w.id]; shell.refinish("wall:" + k, fin); shell.refinish("mould:" + k, Shell.wood(fin, r.finish.trim))
				if fin.has("low"): shell.refinish("wall:" + k + ":low", fin.low); shell.refinish("mould:" + k + ":low", Shell.wood(fin.low, r.finish.trim)); shell.refinish("dado:" + k, Shell.wood(fin.low, r.finish.trim))
	for i in h.items:
		var p: Piece = pieces.get(i.id)
		if not p: _add(i); continue
		var a: Dictionary = p.was; p.it = i
		if a.key != i.key or Craft.INFO.has(i.key) and (not Craft.same(a, i) or p.cuts != shell.cuts_for(i)) or p.out != in_open(i): p.gone(); _add(i); continue
		p.place(); p.paint(); p.was = i.duplicate(true)
	shell.h = h; if shell.dig_again(): rig.first = false
	shell.spare_plants(pieces); world.light_yard()
	if shell.moved: shell.moved = false; time(h.time)
	elif world.tod + world.sky != h.time + h.get("sky", "") and pending + world_sky != h.time + h.get("sky", ""): time(h.time, false)
	else: relight()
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
var lift := {}
func even() -> void:
	if house.is_empty(): return
	var l := {}; var top := 0.0
	for s in shell.shape: var e: float = rig.g.meter(middle(s), rig.day, rig.lamp, 260, false); if e > 0.0: l[s.id] = e; top = maxf(top, e)
	for id in l: var w: float = pow(top / maxf(l[id], top / 400.0), EVEN[house.time]); if absf(w / float(lift.get(id, 1.0)) - 1.0) > 0.12: lift[id] = w
	if top > 0.0: rig.plenty = top * 4.0; rig.g.set_plenty(rig.plenty)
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
func relight(warm := true, soon := 0.12) -> void: lamps(); rig.ask(warm, soon)

func _settled() -> void:
	check = 0.0; probe_at = 0.25
	if pending: turning.emit(); world.at(pending, house.get("sky", "")); RenderingServer.global_shader_parameter_set("lamp_glow", lamp()); pending = ""; snap = true
	if rig.last_pass == 1 and snap: ready_to_see.emit()
## From outside looking in, judge the light from where the camera is pointing, inside the room
var look_at := Vector3(0, 1.2, 0)
func eye_for() -> Transform3D: return Transform3D(cam.global_basis, look_at + cam.global_basis.z * 1.2) if peeking else cam.global_transform
## Sets the camera's exposure for what it looks at, and calms the bright view outside like a second exposure would.
func _expose(dt: float) -> void:
	check -= dt
	if check <= 0 and cam and not pending and not rig.raw() and (rig.last_pass > 0 or not rig.working()): # never while new walls are still dark: the room would flash white
		check = 0.25; var s := get_viewport().get_visible_rect().size; var eye := eye_for(); var e := seen(eye, s.x / s.y); var d := World.now(house.time, house.get("sky", ""))
		if e > 0: lens_want = 0.43 / pow(e, 0.94) * bright * float({"evening": 0.80, "night": 0.78}.get(house.time, 1.0)); lens_want = minf(lens_want, 60.0 / d.sky); bal_want = clampf(pow(0.30 / (lens_want * maxf(0.02, d.sky)), 0.72), 0.045, 1.0)
		var t := rig.g.view_tint(eye, deg_to_rad(cam.fov), s.x / s.y, rig.day, rig.lamp, 160); var w: float = {"morning": 0.62, "day": 0.82, "evening": 0.42, "night": 0.55}[house.time]; wb_want = Vector3(pow(t.r, -w), pow(t.g, -w), pow(maxf(t.b, 0.05), -w)); wb_want /= wb_want.dot(Vector3(0.2126, 0.7152, 0.0722))
		if e <= 0 and not room_at(eye.origin): lens_want = 0.25 / d.sky * bright; bal_want = 1.0 # out of doors. Indoors, no answer means: as it was
		if e > 0 and house.time != "night" and not peeking and not room_at(eye.origin): var o: float = 0.25 / d.sky * bright * (1.45 if house.get("sky", "") else 1.0); var q: Array = {"morning": [1.2, 3.4, 0.70], "evening": [1.8, 5.5, 1.0]}.get(house.time, [1.0, 2.4, 0.47]); lens_want = clampf(lens_want, o * q[0], o * q[1]); bal_want = clampf(q[2] / (lens_want * d.sky), 0.045, 1.0) # in the open it goes by the sky, not by the one dark doorway in view
	var k := 1.0 if snap else 1.0 - exp(-dt * (9.0 if lens_want > lens else 4.0)); var a := lerpf(log(lens), log(lens_want), k); var b := lerpf(log(bal), log(bal_want), k)
	if absf(exp(a) / lens - 1.0) > 0.002 or absf(exp(b) / bal - 1.0) > 0.002 or snap: lens = exp(a); bal = exp(b); world.wb = world.wb.lerp(wb_want, k); world.expose(lens, bal); for p in shell.probes: p.intensity = clampf(lens / probe_lens, 0.05, 20.0)
	if rig.last_pass > 0: snap = false
func _process(dt: float) -> void:
	if house.is_empty(): return
	_expose(dt)
	if probe_at > 0: probe_at -= dt; if probe_at <= 0: _probes()
	if cam: for p in pieces.values(): if p.mirror: p.mirror.see(cam, mir_env)
func _probes() -> void: # the pictures of the room that shiny things reflect
	probe_lens = lens; for p in shell.probes: p.intensity = 1.0; p.position.x += 0.0001 if int(p.position.x * 10000) % 2 == 0 else -0.0001; p.update_mode = ReflectionProbe.UPDATE_ALWAYS; p.update_mode = ReflectionProbe.UPDATE_ONCE
