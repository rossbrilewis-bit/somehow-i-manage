class_name World extends Node3D
## The land outside: real ground, water and sky. Turned so that the front of the house (-z) faces the view.

## sky, sun: brightness. c: colour of the sun. k: extra brightness of the picture of the sky. Written for each time of day.
const TOD := {
	"morning": {"sky": 0.62, "sun": 2.3, "c": Color(1.0, 0.72, 0.46), "haze": Color(0.86, 0.80, 0.78), "far": 30000.0, "reach": Vector4(1, 0, 0, 0)},
	"day": {"sky": 1.0, "sun": 3.6, "c": Color(1.0, 0.94, 0.85), "haze": Color(0.60, 0.72, 0.92), "far": 60000.0, "reach": Vector4(0, 1, 0, 0)},
	"evening": {"sky": 0.42, "sun": 1.9, "c": Color(1.0, 0.56, 0.30), "haze": Color(0.86, 0.72, 0.68), "far": 42000.0, "reach": Vector4(0, 0, 1, 0)},
	"night": {"sky": 0.008, "sun": 0.009, "c": Color(0.62, 0.76, 1.0), "haze": Color(0.50, 0.62, 0.95), "far": 50000.0, "reach": Vector4(0, 0, 0, 1)}}
## The weather. sky, sun: how much is left of each. far: how far one sees. dim: how much more the lamps count
const WET := {"cloud": {"sky": 0.52, "sun": 0.05, "far": 26000.0, "dim": 0.25}, "mist": {"sky": 0.50, "sun": 0.04, "far": 420.0, "dim": 0.3}, "rain": {"sky": 0.34, "sun": 0.01, "far": 4200.0, "dim": 0.5}, "snow": {"sky": 0.50, "sun": 0.02, "far": 1500.0, "dim": 0.35}}
var sky := ""; var drops: Drops ## the weather that is showing
static func now(t: String, w: String) -> Dictionary:
	if not WET.has(w): return TOD[t]
	var d: Dictionary = TOD[t].duplicate(); var k: Dictionary = WET[w]; d.sky *= k.sky; d.sun *= k.sun; d.far = minf(d.far, k.far); d.haze = (d.haze as Color).lerp(Color(0.80, 0.83, 0.87), 0.75); return d
static func picture(t: String, w: String) -> String: return "overcast" if WET.has(w) else t
## The view all round in this weather, for the light in the rooms and the reflections in the water: 256 by 128, worked out from the clear day's picture
static func pano(at_: String, t: String, w: String) -> Image:
	var d := now(t, w); var up: Image = load("res://assets/sky/overcast.hdr").get_image(); if up.is_compressed(): up.decompress()
	up.clear_mipmaps(); up.resize(256, 64, Image.INTERPOLATE_BILINEAR); up.convert(Image.FORMAT_RGBF); var dn: Image = load("res://assets/land/%s_env_day.hdr" % at_).get_image(); if dn.is_compressed(): dn.decompress()
	dn.clear_mipmaps(); dn.resize(256, 128, Image.INTERPOLATE_BILINEAR); dn.convert(Image.FORMAT_RGBF); var a := up.get_data().to_float32_array(); var b := dn.get_data().to_float32_array(); var s: float = d.sky; var g := s * 0.30; var fog := Vector3(0.58, 0.63, 0.71) * s; var thick := clampf(1.0 - float(d.far) / 6000.0, 0.0, 1.0); var o := PackedFloat32Array(); o.resize(256 * 128 * 3); var white := 0.62 * s if w == "snow" else 0.0
	for y in 128:
		var n := thick * (clampf(1.0 - (64.0 - y) / 26.0, 0.0, 1.0) if y < 64 else clampf(1.0 - (y - 64.0) / 9.0, 0.0, 1.0)); var m := 1.0 - n
		for x in 768: var i := y * 768 + x; var v: float = a[i] * s if y < 64 else maxf(b[i] * g, white); o[i] = v * m + fog[x % 3] * n
	return Image.create_from_data(256, 128, false, Image.FORMAT_RGBF, o.to_byte_array())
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
	for c in get_children(): if c != sun and c != drops: c.queue_free()
	if place: Cat.forget(place)
	lands.clear(); water = null; _wets.clear(); place = name; info = JSON.parse_string(FileAccess.get_file_as_string("res://assets/land/%s.json" % name)); face = deg_to_rad(info.face); stands = {}; var turn := Node3D.new(); turn.rotation.y = face; add_child(turn); land = turn
	for r in info.rings.size():
		var bits: Array = Cat.land("%s_%d" % [name, r], 10); var q := ShaderMaterial.new(); q.shader = load("res://src/fx/land.gdshader"); var p := "res://assets/land/%s_%d" % [name, r]
		q.set_shader_parameter("ta", Cat.pic(p + "_a.webp")); q.set_shader_parameter("tn", Cat.pic(p + "_n.webp")); q.set_shader_parameter("ts", Cat.pic(p + "_s.png")); q.set_shader_parameter("snow_line", info.snow); lands.append(q)
		for k in bits:
			var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = k[0]; a[Mesh.ARRAY_NORMAL] = k[1]; a[Mesh.ARRAY_TEX_UV] = k[2]; a[Mesh.ARRAY_INDEX] = k[3]; var am := ArrayMesh.new(); am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
			var mi := MeshInstance3D.new(); mi.mesh = am; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.layers = 2; mi.material_override = q; turn.add_child(mi)
		if r == 0: q.set_shader_parameter("near_k", 1.0); near = q; q.set_shader_parameter("lawn", Cat.pic("res://assets/surf/lawn_a.webp")); ground = ShaderMaterial.new(); ground.shader = load("res://src/fx/ground.gdshader"); ground.set_shader_parameter("lawn", Cat.pic("res://assets/surf/lawn_a.webp")); lands.append(ground); garden = Garden.new(); garden.like = info.get("trees_like", "beech"); garden.survey(bits, face); add_child(garden)
	town = Town.new(); turn.add_child(town); town.make(name, info); if garden: garden.grove(town.near, turn)
	if info.has("water"):
		var tex := func(q: ShaderMaterial) -> void:
			q.set_shader_parameter("surf", info.get("surf", 0.1)); if info.get("rivers", 0): q.set_shader_parameter("shoal", Vector3(0.030, 0.056, 0.050)) # snow water over stones
			for r in 2: if ResourceLoader.exists("res://assets/land/%s_%d_w.png" % [name, r]): q.set_shader_parameter("w%d" % r, load("res://assets/land/%s_%d_w.png" % [name, r])); q.set_shader_parameter("b%d" % r, Vector4(info.rings[r].cx, info.rings[r].cz, info.rings[r].size, 1.0))
		var w := MeshInstance3D.new(); var pm := PlaneMesh.new(); pm.size = Vector2(90000, 90000); pm.subdivide_width = 40; pm.subdivide_depth = 40; w.mesh = pm; w.position.y = info.water; w.layers = 2; w.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; water = ShaderMaterial.new(); water.shader = load("res://src/fx/water.gdshader"); w.material_override = water; tex.call(water); turn.add_child(w)
		for r in int(info.get("rivers", 0)):
			var j: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/land/%s_r%d.json" % [name, r])); var P := PackedVector3Array(); var N := PackedVector3Array(); for k in range(0, j.p.size(), 3): P.append(Vector3(j.p[k], j.p[k + 1], j.p[k + 2])); N.append(Vector3.UP)
			if P.is_empty(): continue
			var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = P; a[Mesh.ARRAY_NORMAL] = N; a[Mesh.ARRAY_INDEX] = PackedInt32Array(j.i); var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); var mi := MeshInstance3D.new(); mi.mesh = m; mi.layers = 2; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.material_override = water; turn.add_child(mi)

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

func at(t: String, w := "") -> void:
	tod = t; sky = w; var d := now(t, w); var p := picture(t, w); var pic: Texture2D = load("res://assets/sky/%s.hdr" % p); var h: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/sky/%s.json" % p)); var hor := Vector3(h.horizon[0], h.horizon[1], h.horizon[2]) * float(d.sky); var dir := sun_dir(t)
	sky_mat.set_shader_parameter("pic", pic); sky_mat.set_shader_parameter("sun_az", deg_to_rad(info.sun[t][0]) - face); sky_mat.set_shader_parameter("low", hor / d.sky * 0.6)
	sun.look_at_from_position(dir * 10.0, Vector3.ZERO, Vector3.UP); sun_c = d.c
	var c := Vector3(d.c.r, d.c.g, d.c.b) * float(d.sun); var sc := Vector3(h.sky[0], h.sky[1], h.sky[2]) * float(d.sky); var hz := Color(d.haze); var hl := hz.srgb_to_linear(); var hv := Vector3(hl.r, hl.g, hl.b); hv *= maxf(0.0001, hor.dot(Vector3(0.21, 0.72, 0.07))) / hv.dot(Vector3(0.21, 0.72, 0.07)) * (0.8 if w == "" else 1.0)
	sky_mat.set_shader_parameter("fog", hv / float(d.sky)); sky_mat.set_shader_parameter("thick", clampf(1.0 - float(d.far) / 6000.0, 0.0, 1.0)); RenderingServer.global_shader_parameter_set("snowed", 1.0 if w == "snow" else 0.0)
	if w in ["rain", "snow"]:
		if not drops: drops = Drops.new(); add_child(drops)
		drops.fall(w, sc, dry)
	elif drops: drops.queue_free(); drops = null
	light_green(dir, c, sc); lit = [dir, c, sc]; light_yard()
	for m in lands + (town.mats if town else []) + ([water] if water else []): m.set_shader_parameter("tod", d.reach); m.set_shader_parameter("sun_dir", dir); m.set_shader_parameter("sun_col", c); m.set_shader_parameter("sky_col", sc); m.set_shader_parameter("haze", hv); m.set_shader_parameter("haze_far", d.far)
	if water:
		var e := "res://assets/land/%s_env_%s.hdr" % [place, t]
		if not ResourceLoader.exists(e): e = "res://assets/land/queenstown_env_%s.hdr" % t
		water.set_shader_parameter("env", load(e) if w == "" else _wet(t, w)); water.set_shader_parameter("deep", Vector3(0.012, 0.045, 0.062) if w == "" else Vector3(0.022, 0.044, 0.050)); water.set_shader_parameter("turn", deg_to_rad(float(stands.get("turn", 0.0))))
	expose(lens, out_k)

var _wets := {}
func _wet(t: String, w: String) -> Texture2D:
	var k := "%s %s %s" % [place, t, w]
	if not _wets.has(k): _wets.clear(); var im := pano(place, t, w); im.convert(Image.FORMAT_RGBH); im.generate_mipmaps(); _wets[k] = ImageTexture.create_from_image(im)
	return _wets[k]
var dry := [] ## the rooms, where no rain falls: [low corner, high corner, top]
func shelter(shape: Array) -> void:
	dry = shape.map(func(s): return [s.lo, s.hi, s.top]); if drops: drops.keep(dry)
## e: the camera's exposure. o: how the view outside is balanced against the room, as photographers do with a second picture.
func expose(e: float, o: float) -> void:
	lens = e; out_k = o; sun.shadow_opacity = 0.55 if tod == "night" else 1.0; var d := now(tod, sky); sky_mat.set_shader_parameter("k", d.sky * e * o); var q := Color(sun_c.r * wb.x, sun_c.g * wb.y, sun_c.b * wb.z); var top := maxf(q.r, maxf(q.g, q.b)); sun.light_color = Color(q.r / top, q.g / top, q.b / top).linear_to_srgb(); sun.light_energy = d.sun * e * top * SUNNY; RenderingServer.global_shader_parameter_set("balance", wb); RenderingServer.global_shader_parameter_set("expo", e); RenderingServer.global_shader_parameter_set("bal", o)
	for m in lands + yard() + (town.mats if town else []): m.set_shader_parameter("out_k", e * o)
	if water: water.set_shader_parameter("out_k", e * o)
	if drops: drops.mat.set_shader_parameter("out_k", e * o)
