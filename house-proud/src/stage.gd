class_name Stage extends Node3D
## The house on its plot: shell, furniture, light, view and the camera's exposure. Everything on the screen hangs from here.
signal ready_to_see; signal changed
var rig := Rig.new(); var world := World.new(); var shell := Shell.new(); var pieces := {}; var house := {}; var we := WorldEnvironment.new(); var mir_env: Environment; var cam: Camera3D; var lens := 1.0; var lens_want := 1.0; var bal := 1.0; var bal_want := 1.0; var lamps_on := 1.0; var probe_lens := 1.0; var probe_at := 0.0; var check := 0.0; var snap := true; var bright := 1.0; var wb_want := Vector3.ONE; var peeking := false; var envs := {}
## How much a lamp counts at each hour: daylight is far stronger than any bulb.
const LAMP := {"morning": 0.55, "day": 0.35, "evening": 1.0, "night": 1.0}

func _ready() -> void:
	add_child(rig); add_child(world); add_child(shell); shell.rig = rig; shell.world = world; we.environment = world.env; add_child(we); mir_env = world.env.duplicate(); mir_env.tonemap_mode = Environment.TONE_MAPPER_LINEAR; mir_env.glow_enabled = false; mir_env.adjustment_enabled = false; rig.settled.connect(_settled)

func open(h: Dictionary) -> void:
	for p in pieces.values(): p.gone()
	pieces.clear(); house = h; world.open(h.location); shell.build(h); rig.first = true; snap = true
	for i in h.items: _add(i)
	time(h.time)
func _add(i: Dictionary) -> Piece: var p := Piece.new(); shell.add_child(p); p.make(self, i); pieces[i.id] = p; return p

func time(t: String) -> void:
	house.time = t; world.at(t); var e := "res://assets/land/%s_env_%s.hdr" % [house.location, t]
	if not envs.has(e) and ResourceLoader.exists(e): var im: Image = load(e).get_image(); im.decompress(); im.clear_mipmaps(); im.resize(256, 128, Image.INTERPOLATE_BILINEAR); im.convert(Image.FORMAT_RGBF); envs[e] = im.get_data().to_float32_array()
	if envs.has(e): rig.g.set_env(envs[e], 256, 128, 1.0)
	else: rig.g.set_env(PackedFloat32Array([1, 1, 1]), 1, 1, World.TOD[t].sky)
	var d: Dictionary = World.TOD[t]; rig.g.set_sun(world.sun_dir(t), d.c, float(d.sun) * PI, 0.0047); rig.lamp = LAMP[t]; RenderingServer.global_shader_parameter_set("lamp_glow", LAMP[t]); lamps(); rig.first = true; snap = true; rig.ask(false)
func lamps() -> void:
	var a := PackedFloat32Array()
	for p in pieces.values(): a.append_array(p.lamps())
	rig.g.set_lamps(a)
func relight(warm := true, soon := 0.12) -> void: lamps(); rig.ask(warm, soon)

func _settled() -> void:
	check = 0.0; probe_at = 0.25
	if rig.last_pass == 1 and snap: ready_to_see.emit()
## Sets the camera's exposure for what it looks at, and calms the bright view outside like a second exposure would.
func _expose(dt: float) -> void:
	check -= dt
	if check <= 0 and cam:
		check = 0.25; var s := get_viewport().get_visible_rect().size; var e := rig.g.view_light(cam.global_transform, deg_to_rad(cam.fov), s.x / s.y, rig.day, rig.lamp, 220); var d: Dictionary = World.TOD[house.time]
		if e > 0: lens_want = 0.62 / pow(e, 0.94) * bright; bal_want = clampf(pow(0.62 / (lens_want * maxf(0.02, d.sky)), 0.72), 0.08, 1.0)
		var t := rig.g.view_tint(cam.global_transform, deg_to_rad(cam.fov), s.x / s.y, rig.day, rig.lamp, 160); var w: float = {"morning": 0.62, "day": 0.82, "evening": 0.55, "night": 0.6}[house.time]; wb_want = Vector3(pow(t.r, -w), pow(t.g, -w), pow(maxf(t.b, 0.05), -w)); wb_want /= wb_want.dot(Vector3(0.2126, 0.7152, 0.0722))
		if e <= 0: lens_want = 0.42 / d.sky * bright; bal_want = 1.0
	var k := 1.0 if snap else 1.0 - exp(-dt * 3.0); var a := lerpf(log(lens), log(lens_want), k); var b := lerpf(log(bal), log(bal_want), k)
	if absf(exp(a) / lens - 1.0) > 0.002 or absf(exp(b) / bal - 1.0) > 0.002 or snap: lens = exp(a); bal = exp(b); world.wb = world.wb.lerp(wb_want, k); world.expose(lens, bal); for p in shell.probes: p.intensity = clampf(lens / probe_lens, 0.05, 20.0)
	if rig.last_pass > 0: snap = false
func _process(dt: float) -> void:
	if house.is_empty(): return
	_expose(dt)
	if probe_at > 0: probe_at -= dt; if probe_at <= 0: _probes()
	if cam: for p in pieces.values(): if p.mirror: p.mirror.see(cam, mir_env)
func _probes() -> void: # the pictures of the room that shiny things reflect
	probe_lens = lens; for p in shell.probes: p.intensity = 1.0; p.position.x += 0.0001 if int(p.position.x * 10000) % 2 == 0 else -0.0001; p.update_mode = ReflectionProbe.UPDATE_ALWAYS; p.update_mode = ReflectionProbe.UPDATE_ONCE
