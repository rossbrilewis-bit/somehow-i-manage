extends Node3D
# A picture of every piece for the catalogue. gdx --path . res://dev/thumbs.tscn --resolution 64x64 -- outdir part parts [keys]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var rig := Rig.new(); add_child(rig); var v := SubViewport.new(); v.size = Vector2i(448, 448); v.msaa_3d = Viewport.MSAA_4X; v.own_world_3d = false; v.render_target_update_mode = SubViewport.UPDATE_DISABLED; add_child(v); var c := Camera3D.new(); c.fov = 20; v.add_child(c); c.current = true; var e := Environment.new(); e.background_mode = Environment.BG_COLOR; e.background_color = Color("#f1f0ec"); e.ambient_light_source = Environment.AMBIENT_SOURCE_DISABLED; e.tonemap_mode = Environment.TONE_MAPPER_LINEAR; c.environment = e
	var s := Sky.new(); var pm := PanoramaSkyMaterial.new(); pm.panorama = load("res://assets/sky/overcast.hdr"); s.sky_material = pm; e.sky = s; e.reflected_light_source = Environment.REFLECTION_SOURCE_SKY; e.background_energy_multiplier = 1.0
	var env := PackedFloat32Array(); for y in 16: for x in 32: var u := (x + 0.5) / 32.0 * TAU - PI; var t := (y + 0.5) / 16.0 * PI; var d := Vector3(sin(u) * sin(t), cos(t), -cos(u) * sin(t)); var l := 0.55 + 0.35 * d.y + 1.6 * pow(maxf(0, d.dot(Vector3(-0.6, 0.6, 0.55).normalized())), 3.0); env.append_array([l * 1.02, l, l * 0.97])
	rig.g.set_env(env, 32, 16, 1.0); rig.quality = 0; var white := ShaderMaterial.new(); white.shader = Shader.new(); white.shader.code = "shader_type spatial; render_mode unshaded;\n#include \"res://src/fx/bake.gdshaderinc\"\nvoid vertex() { vec3 a, b; bake_fetch(VERTEX_ID, a, b); bake_e = a; bake_d = b; }\nvoid fragment() { float l = dot(bake_e, vec3(0.333)); ALBEDO = vec3(0.876, 0.869, 0.842) * clamp(l / 0.86, 0.0, 1.0); }"
	RenderingServer.global_shader_parameter_set("lamp_glow", 0.6); RenderingServer.global_shader_parameter_set("expo", 1.0); var n := 0
	for k in Cat.order:
		n += 1
		if n % int(a[2]) != int(a[1]) or (a.size() > 3 and k not in a[3].split(",")): continue
		var it: Dictionary = Cat.items[k]; var m := Cat.model(k); var root := Node3D.new(); add_child(root); var ids := []; var lo := Vector3(it.lo[0], it.lo[1], it.lo[2]); var hi := Vector3(it.hi[0], it.hi[1], it.hi[2]); var sz := hi - lo; var mid := (lo + hi) * 0.5; var flat: bool = it.place in ["wall", "rug"]
		for j in m.mesh.size(): var mi := MeshInstance3D.new(); mi.mesh = m.mesh[j]; mi.material_override = Cat.item_mat(k, j); root.add_child(mi); ids.append(rig.add(mi, rig.add_mesh(m.surf[j]), Transform3D.IDENTITY)); mi.set_instance_shader_parameter("tint", Color(1, 1, 1, 0)); mi.set_instance_shader_parameter("lamp", Color(1, 0.86, 0.68, 0.75 if it.lum > 0 else 0.0))
		var r := maxf(sz.x, maxf(sz.y, sz.z)) * 0.5; var fl := Buf.new()
		if it.place == "wall": fl.sheet(Vector3(mid.x - r * 4, mid.y - r * 4, lo.z - 0.001), Vector3.RIGHT, Vector3.UP, Buf.lines(0, r * 8, [], r * 0.12), Buf.lines(0, r * 8, [], r * 0.12))
		elif it.place != "ceil": fl.sheet(Vector3(mid.x - r * 5, lo.y - 0.001, mid.z + r * 5), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, r * 10, [], r * 0.1), Buf.lines(0, r * 10, [], r * 0.1))
		if not fl.empty(): var f := MeshInstance3D.new(); f.mesh = fl.mesh(); f.material_override = white; root.add_child(f); ids.append(rig.add(f, rig.add_mesh(fl.surf(Color(0.85, 0.85, 0.83))), Transform3D.IDENTITY))
		var ang := Vector3(-0.32, 0.12, 0) if it.place == "wall" else Vector3(-0.95, 0.5, 0) if it.place == "rug" else Vector3(0.12, 0.5, 0) if it.place == "ceil" else Vector3(-0.27, 0.55, 0); if it.place == "wall": ang = Vector3(-0.08, 0.25, 0)
		var b := Basis.from_euler(ang); var need := 0.0
		for q in 8: var p := b.inverse() * (Vector3(lo.x if q & 1 else hi.x, lo.y if q & 2 else hi.y, lo.z if q & 4 else hi.z) - mid); need = maxf(need, maxf(absf(p.x), absf(p.y)) * 1.12 / tan(deg_to_rad(10)) + p.z)
		c.global_transform = Transform3D(b, mid + b.z * need); c.near = need * 0.1; c.far = need * 6; rig.first = true; rig.ask(false)
		while rig.working() or Cat.left() > 0: await get_tree().process_frame
		await get_tree().process_frame; v.render_target_update_mode = SubViewport.UPDATE_ONCE; await get_tree().process_frame; await RenderingServer.frame_post_draw; var im := v.get_texture().get_image(); im.convert(Image.FORMAT_RGBH if false else im.get_format())
		im.linear_to_srgb() if im.get_format() == Image.FORMAT_RGB8 and false else null
		im.resize(224, 224, Image.INTERPOLATE_LANCZOS); im.save_jpg("%s/%s.jpg" % [a[0], k], 0.9)
		for i in ids: rig.remove(i)
		root.queue_free(); print(k)
	get_tree().quit()
