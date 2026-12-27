class_name World extends Node3D
## The land outside: real ground, water and sky. Turned so that the front of the house (-z) faces the view.

## sky, sun: brightness. c: colour of the sun. k: extra brightness of the picture of the sky. Written for each time of day.
const TOD := {
	"morning": {"sky": 0.62, "sun": 2.3, "c": Color(1.0, 0.72, 0.46), "haze": Color(0.86, 0.80, 0.78), "far": 30000.0, "reach": Vector4(1, 0, 0, 0)},
	"day": {"sky": 1.0, "sun": 3.6, "c": Color(1.0, 0.94, 0.85), "haze": Color(0.60, 0.72, 0.92), "far": 60000.0, "reach": Vector4(0, 1, 0, 0)},
	"evening": {"sky": 0.42, "sun": 1.9, "c": Color(1.0, 0.56, 0.30), "haze": Color(0.86, 0.72, 0.68), "far": 42000.0, "reach": Vector4(0, 0, 1, 0)},
	"night": {"sky": 0.008, "sun": 0.009, "c": Color(0.62, 0.76, 1.0), "haze": Color(0.50, 0.62, 0.95), "far": 50000.0, "reach": Vector4(0, 0, 0, 1)}}
const ORDER := ["morning", "day", "evening", "night"]
const SUNNY := 0.55 # patches of sun are held back a little, as they are when several exposures are put together
var place := ""; var info := {}; var tod := "day"; var face := 0.0; var env := Environment.new(); var sky_mat := ShaderMaterial.new(); var sun := DirectionalLight3D.new(); var lands: Array[ShaderMaterial] = []; var water: ShaderMaterial; var out_k := 1.0; var lens := 1.0; var skies := {}; var trees: Array = []; var sun_c := Color.WHITE; var wb := Vector3.ONE

func _init() -> void:
	sky_mat.shader = load("res://src/fx/sky.gdshader"); var s := Sky.new(); s.sky_material = sky_mat; s.radiance_size = Sky.RADIANCE_SIZE_256; s.process_mode = Sky.PROCESS_MODE_INCREMENTAL
	env.background_mode = Environment.BG_SKY; env.sky = s; env.ambient_light_source = Environment.AMBIENT_SOURCE_DISABLED; env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_AGX; env.tonemap_agx_white = 12.0; env.tonemap_agx_contrast = 1.8; env.glow_enabled = true; env.glow_intensity = 0.35; env.glow_strength = 1.0; env.glow_bloom = 0.0; env.glow_hdr_threshold = 1.6; env.glow_blend_mode = Environment.GLOW_BLEND_MODE_ADDITIVE
	env.adjustment_enabled = true; env.adjustment_saturation = 1.02
	sun.shadow_enabled = true; sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS; sun.directional_shadow_split_1 = 0.36; sun.directional_shadow_blend_splits = true; sun.directional_shadow_max_distance = 13.0; sun.shadow_blur = 0.9; sun.shadow_bias = 0.03; sun.shadow_normal_bias = 2.0; sun.light_angular_distance = 0.0; sun.directional_shadow_fade_start = 0.95; sun.sky_mode = DirectionalLight3D.SKY_MODE_LIGHT_ONLY; add_child(sun)

func open(name: String) -> void:
	if name == place: return
	for c in get_children(): if c != sun: c.queue_free()
	lands.clear(); water = null; place = name; info = JSON.parse_string(FileAccess.get_file_as_string("res://assets/land/%s.json" % name)); face = deg_to_rad(info.face); stands = {}; var turn := Node3D.new(); turn.rotation.y = face; add_child(turn); land = turn
	for r in info.rings.size():
		var m: Dictionary = Cat.model("%s_%d" % [name, r], "land"); var mi := MeshInstance3D.new(); mi.mesh = m.mesh[0]; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.layers = 2; var q := ShaderMaterial.new(); q.shader = load("res://src/fx/land.gdshader"); var p := "res://assets/land/%s_%d" % [name, r]
		q.set_shader_parameter("ta", Cat.pic(p + "_a.webp")); q.set_shader_parameter("tn", Cat.pic(p + "_n.webp")); q.set_shader_parameter("ts", Cat.pic(p + "_s.png")); q.set_shader_parameter("snow_line", info.snow); mi.material_override = q; lands.append(q); turn.add_child(mi)
		if r == 0: q.set_shader_parameter("near_k", 1.0); near = q; q.set_shader_parameter("lawn", Cat.pic("res://assets/surf/lawn_a.webp")); ground = ShaderMaterial.new(); ground.shader = load("res://src/fx/ground.gdshader"); ground.set_shader_parameter("lawn", Cat.pic("res://assets/surf/lawn_a.webp")); lands.append(ground); garden = Garden.new(); garden.survey(mi.mesh, face); add_child(garden)
	town = Town.new(); turn.add_child(town); town.make(name)
	if info.has("water"):
		var w := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(90000, 90000); pm.subdivide_width = 40; pm.subdivide_depth = 40; w.mesh = pm; w.position.y = info.water; w.layers = 2; w.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; water = ShaderMaterial.new(); water.shader = load("res://src/fx/water.gdshader"); w.material_override = water; turn.add_child(w)

## Puts the house somewhere else on its section, turned another way: the land goes round and past the house, which stays where it is.
var land: Node3D; var stands := {}
func settle(site: Dictionary) -> bool:
	var s := {"x": float(site.get("x", 0.0)), "z": float(site.get("z", 0.0)), "turn": float(site.get("turn", 0.0))}
	if not land or s == stands or stands.is_empty() and s == {"x": 0.0, "z": 0.0, "turn": 0.0}: return false
	stands = s; var a := deg_to_rad(s.turn); face = deg_to_rad(info.face) + a; var by := -Vector2(s.x, s.z).rotated(-a); if garden: garden.turn = a; garden.by = by; garden.lift = 0.0; garden.lift = garden.raw(by.x, by.y) - garden.raw(0.0, 0.0)
	land.rotation.y = face; land.position = Vector3(by.x, garden.lift if garden else 0.0, by.y); return true
var lit := []
func light_yard() -> void:
	if lit: for m in yard(): m.set_shader_parameter("sun_dir", lit[0]); m.set_shader_parameter("sun_col", lit[1]); m.set_shader_parameter("sky_col", lit[2]); m.set_shader_parameter("out_k", lens * out_k)
var garden: Garden; var town: Town; var near: ShaderMaterial; var ground: ShaderMaterial
func reach(out: bool) -> void: # how far off things still throw a shadow
	var d := 70.0 if out else 13.0
	if sun.directional_shadow_max_distance != d: sun.directional_shadow_max_distance = d; sun.directional_shadow_split_1 = 0.3 if out else 0.36
func level(r: Rect2) -> void: # the ground is made flat here, and slopes back to what it was over eleven metres
	var c := r.get_center(); for m in [near, ground]: if m: m.set_shader_parameter("pad", Vector4(c.x, c.y, r.size.x * 0.5, r.size.y * 0.5))
	if garden: garden.pad = r
var green := []
func light_green(dir: Vector3, c: Vector3, sc: Vector3) -> void:
	green = [dir, c, sc]
	if garden: for m in garden.mats: m.set_shader_parameter("sun_dir", dir); m.set_shader_parameter("sun_col", c); m.set_shader_parameter("sky_col", sc * (2.5 if tod == "night" else 1.0)); m.set_shader_parameter("home", Vector4(1.0, 0.72, 0.44, 4.2) * Vector4(1, 1, 1, 0) * {"night": 0.55, "evening": 0.10}.get(tod, 0.0) + Vector4(0, 0, 0, 4.2))
func pits(l: Array) -> void:
	var a := PackedVector4Array(); var b := PackedVector2Array(); for p in l: a.append(Vector4(p[0], p[1], p[2] - 0.02, p[3] - 0.02)); b.append(Vector2(p[4], p[5]))
	while a.size() < 6: a.append(Vector4(0, 0, -1, -1)); b.append(Vector2.ZERO)
	for m in [near, ground]: if m: m.set_shader_parameter("pit", a); m.set_shader_parameter("pit_turn", b)
func yard() -> Array: return [Flora.mat(), Yard._grass()] + ([Yard._fx.steam] if Yard._fx.has("steam") else []) # what is planted in the garden is lit like the hillside
func plant(lo: Vector2, hi: Vector2, deck: float) -> void:
	if not garden: return
	garden.plant(lo, hi, deck); expose(lens, out_k)
	if green: light_green(green[0], green[1], green[2])

func sun_dir(t: String) -> Vector3: # towards the sun, in the house's own directions
	var a: Array = info.sun[t]; var az := deg_to_rad(a[0]) - face; var el := deg_to_rad(a[1]); return Vector3(sin(az) * cos(el), sin(el), -cos(az) * cos(el))

func at(t: String) -> void:
	tod = t; var d: Dictionary = TOD[t]; var pic: Texture2D = load("res://assets/sky/%s.hdr" % t); var h: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/sky/%s.json" % t)); var hor := Vector3(h.horizon[0], h.horizon[1], h.horizon[2]) * float(d.sky); var dir := sun_dir(t)
	sky_mat.set_shader_parameter("pic", pic); sky_mat.set_shader_parameter("sun_az", deg_to_rad(info.sun[t][0]) - face); sky_mat.set_shader_parameter("low", hor / d.sky * 0.6)
	sun.look_at_from_position(dir * 10.0, Vector3.ZERO, Vector3.UP); sun_c = d.c
	var c := Vector3(d.c.r, d.c.g, d.c.b) * float(d.sun); var sc := Vector3(h.sky[0], h.sky[1], h.sky[2]) * float(d.sky); var hz := Color(d.haze); var hl := hz.srgb_to_linear(); var hv := Vector3(hl.r, hl.g, hl.b); hv *= maxf(0.0001, hor.dot(Vector3(0.21, 0.72, 0.07))) / hv.dot(Vector3(0.21, 0.72, 0.07)) * 0.8
	light_green(dir, c, sc); lit = [dir, c, sc]; light_yard()
	for m in lands + (town.mats if town else []) + ([water] if water else []): m.set_shader_parameter("tod", d.reach); m.set_shader_parameter("sun_dir", dir); m.set_shader_parameter("sun_col", c); m.set_shader_parameter("sky_col", sc); m.set_shader_parameter("haze", hv); m.set_shader_parameter("haze_far", d.far)
	if water: var e := "res://assets/land/%s_env_%s.hdr" % [place, t]; if ResourceLoader.exists(e): water.set_shader_parameter("env", load(e)); water.set_shader_parameter("turn", deg_to_rad(float(stands.get("turn", 0.0))))
	expose(lens, out_k)

## e: the camera's exposure. o: how the view outside is balanced against the room, as photographers do with a second picture.
func expose(e: float, o: float) -> void:
	lens = e; out_k = o; sun.shadow_opacity = 0.55 if tod == "night" else 1.0; var d: Dictionary = TOD[tod]; sky_mat.set_shader_parameter("k", d.sky * e * o); var q := Color(sun_c.r * wb.x, sun_c.g * wb.y, sun_c.b * wb.z); var top := maxf(q.r, maxf(q.g, q.b)); sun.light_color = Color(q.r / top, q.g / top, q.b / top).linear_to_srgb(); sun.light_energy = d.sun * e * top * SUNNY; RenderingServer.global_shader_parameter_set("balance", wb); RenderingServer.global_shader_parameter_set("expo", e); RenderingServer.global_shader_parameter_set("bal", o)
	for m in lands + yard() + (town.mats if town else []): m.set_shader_parameter("out_k", e * o)
	if water: water.set_shader_parameter("out_k", e * o)
