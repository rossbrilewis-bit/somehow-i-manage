extends Node3D
# A picture of everything made to measure, and of windows and doors, for the catalogue. gdx --path . res://dev/thumbs.tscn --resolution 64x64 -- outdir part parts [keys]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var rig := Rig.new(); add_child(rig); var v := SubViewport.new(); v.size = Vector2i(448, 448); v.msaa_3d = Viewport.MSAA_4X; v.own_world_3d = false; v.render_target_update_mode = SubViewport.UPDATE_DISABLED; add_child(v); var c := Camera3D.new(); c.fov = 20; v.add_child(c); c.current = true; var e := Environment.new(); e.background_mode = Environment.BG_COLOR; e.background_color = Color("#f1f0ec"); e.ambient_light_source = Environment.AMBIENT_SOURCE_DISABLED; e.tonemap_mode = Environment.TONE_MAPPER_LINEAR; c.environment = e
	var s := Sky.new(); var pm := PanoramaSkyMaterial.new(); pm.panorama = load("res://assets/sky/overcast.hdr"); s.sky_material = pm; e.sky = s; e.reflected_light_source = Environment.REFLECTION_SOURCE_SKY; e.background_energy_multiplier = 1.0
	var env := PackedFloat32Array(); for y in 16: for x in 32: var u := (x + 0.5) / 32.0 * TAU - PI; var t := (y + 0.5) / 16.0 * PI; var d := Vector3(sin(u) * sin(t), cos(t), -cos(u) * sin(t)); var l := 0.55 + 0.35 * d.y + 1.6 * pow(maxf(0, d.dot(Vector3(-0.6, 0.6, 0.55).normalized())), 3.0); env.append_array([l * 1.02, l, l * 0.97])
	rig.g.set_env(env, 32, 16, 1.0); rig.quality = 0; var white := ShaderMaterial.new(); white.shader = Shader.new(); white.shader.code = "shader_type spatial; render_mode unshaded;\n#include \"res://src/fx/bake.gdshaderinc\"\nvoid vertex() { vec3 a, b; bake_fetch(VERTEX_ID, a, b); bake_e = a; bake_d = b; }\nvoid fragment() { float l = dot(bake_e, vec3(0.333)); ALBEDO = vec3(0.876, 0.869, 0.842) * clamp(l / 0.86, 0.0, 1.0); }"
	RenderingServer.global_shader_parameter_set("lamp_glow", 0.6); RenderingServer.global_shader_parameter_set("expo", 1.0); var n := 0
	for m in [Flora.mat(), Yard._grass()]: m.set_shader_parameter("sun_dir", Vector3.UP); m.set_shader_parameter("sun_col", Vector3.ONE * 0.6); m.set_shader_parameter("sky_col", Vector3(0.9, 0.9, 0.88)); m.set_shader_parameter("out_k", 1.0)
	var jobs := []
	for k in Craft.INFO:
		jobs.append(["", k]); for q in Yard.kin(k): if q: jobs.append(["", k + "~" + q])
	for k in Joinery.OPEN: jobs.append(["o_", k])
	for k in Joinery.DOORS: jobs.append(["d_", k])
	for k in Kitchen.LOOKS: jobs.append(["look_", k])
	for job in jobs:
		n += 1
		if n % int(a[2]) != int(a[1]) or (a.size() > 3 and job[0] + job[1] not in a[3].split(",")): continue
		var k: String = job[1]; var root := Node3D.new(); add_child(root); var ids := []; var box := AABB(); var parts := []; var fl := Buf.new(); var place := "wall"; var ang := Vector3(-0.10, 0.42, 0); var lum := false; var name_: String = job[0] + k
		if job[0] == "":
			var it := Yard.fresh(k); var file := k; k = it.key; it.id = "x"; name_ = file; place = Craft.INFO[k].place; lum = Craft.INFO[k].has("lum")
			if k in ["cab_tall", "bookcase", "panel", "arch"]: it.h = 2.2
			if k == "pend_opal": it.w = 0.9; it.h = 0.6
			if k in ["pend_linear"]: it.h = 0.6
			if k == "downlight": it.w = 0.0; it.d = 0.0
			for q in Craft.make(it): if q.has("surf") or q.has("raw") and (not q.has("air") or q.has("flame")): parts.append(q)
			if place == "yard": ang = Vector3(-0.40 if Craft.INFO[k].kind in ["ground", "water"] else -0.24, 0.55, 0)
			if place == "ceil": ang = Vector3(0.22, 0.5, 0)
		elif job[0] == "look_": # a corner of a kitchen in that look: cupboards, tap, tiles and a wall unit
			for q in [["k_base", [["drawers", 0.6], ["sink", 0.6]], 0.0, {"sh": 0.55}], ["k_wall", [["doors", 0.8], ["open", 0.4]], 1.45, {"h": 0.5, "led": false}]]:
				var it: Dictionary = Craft.INFO[q[0]].set.duplicate(true); Planner.dress(it, Kitchen.LOOKS[k].d); it.merge(q[3], true); it.key = q[0]; it.id = "x"; it.units = q[1].map(func(z): return {"k": z[0], "w": z[1]})
				for z in Craft.make(it): if z.has("surf"): z["up"] = q[2]; parts.append(z)
			place = "drop"; ang = Vector3(-0.12, 0.30, 0)
		else:
			var o: Dictionary = {"type": "door", "model": k, "w": Joinery.WIDE.get(k, 0.86), "h": 2.05, "sill": 0.0, "frame": "#3c4a42", "metal": "#b08d57", "swing": 1} if job[0] == "d_" else Joinery.OPEN[k].duplicate(); var b := Buf.new(); var h := Buf.new(); var R := Rect2(-o.w * 0.5, o.sill, o.w, o.h)
			if job[0] == "d_": Joinery.door(b, h, Transform3D.IDENTITY, R, o)
			else: o.type = k; o.frame = "#1f1f1f"; House.panes(o); Joinery.window(b, h, Transform3D.IDENTITY, R, o, 0.2)
			parts = [Craft._pack(b, Cat.surface({"f": "satin", "c": o.frame}), Cat.average({"f": "satin", "c": o.frame}))]
			if not h.empty(): var q := {"f": "metal", "c": o.get("metal", "#8c8c8a")}; parts.append(Craft._pack(h, Cat.surface(q), Cat.average(q)))
		for q in parts:
			var mi := MeshInstance3D.new(); mi.mesh = q.mesh; mi.material_override = q.mat; mi.position = q.get("at", Vector3(0, q.get("up", 0.0), 0)); root.add_child(mi)
			if q.has("surf"): ids.append(rig.add(mi, rig.add_mesh(q.surf), mi.transform)); mi.set_instance_shader_parameter("tint", Color(1, 1, 1, 0))
			elif not q.has("air") and not q.has("water"): mi.set_instance_shader_parameter("tall", q.mesh.get_aabb().end.y)
			mi.set_instance_shader_parameter("lamp", Color(1, 0.86, 0.68, 0.75 if lum else 0.0)); var bb: AABB = mi.transform * q.mesh.get_aabb(); if not q.has("air"): box = bb if box.size == Vector3.ZERO else box.merge(bb)
			if q.has("water") and k == "y_pool": for w in root.get_children(): w.set_instance_shader_parameter("under", q.water)
		var lo := box.position; var hi := box.end; var sz := hi - lo; var mid := (lo + hi) * 0.5; var r := maxf(sz.x, maxf(sz.y, sz.z)) * 0.5
		if place == "floor": ang = Vector3(-0.32, 0.5, 0)
		if place in ["drop", "floor", "top"] or place == "yard" and k != "y_pool": fl.sheet(Vector3(mid.x - r * 5, -0.001, r * 5), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, r * 10, [], r * 0.1), Buf.lines(0, r * (5 if place == "drop" else 10), [], r * 0.1))
		if place not in ["ceil", "floor", "top", "yard"] and job[0] in ["", "look_"]: fl.sheet(Vector3(mid.x - r * 5, minf(0.0, lo.y) - (r * 4 if place == "wall" else 0.0), -0.002), Vector3.RIGHT, Vector3.UP, Buf.lines(0, r * 10, [], r * 0.1), Buf.lines(0, r * 10, [], r * 0.1))
		if not fl.empty(): var f := MeshInstance3D.new(); f.mesh = fl.mesh(); f.material_override = white; root.add_child(f); ids.append(rig.add(f, rig.add_mesh(fl.surf(Color(0.85, 0.85, 0.83))), Transform3D.IDENTITY))
		var b := Basis.from_euler(ang); var need := 0.0
		for q in 8: var p := b.inverse() * (Vector3(lo.x if q & 1 else hi.x, lo.y if q & 2 else hi.y, lo.z if q & 4 else hi.z) - mid); need = maxf(need, maxf(absf(p.x), absf(p.y)) * 1.12 / tan(deg_to_rad(10)) + p.z)
		c.global_transform = Transform3D(b, mid + b.z * need); c.near = need * 0.1; c.far = need * 6; rig.first = true; rig.ask(false)
		while rig.working() or Cat.left() > 0: await get_tree().process_frame
		await get_tree().process_frame; v.render_target_update_mode = SubViewport.UPDATE_ONCE; await get_tree().process_frame; await RenderingServer.frame_post_draw; var im := v.get_texture().get_image(); im.convert(Image.FORMAT_RGBH if false else im.get_format())
		im.linear_to_srgb() if im.get_format() == Image.FORMAT_RGB8 and false else null
		im.resize(224, 224, Image.INTERPOLATE_LANCZOS); im.save_jpg("%s/%s.jpg" % [a[0], name_], 0.9)
		for i in ids: rig.remove(i)
		root.queue_free(); print(k)
	get_tree().quit()
