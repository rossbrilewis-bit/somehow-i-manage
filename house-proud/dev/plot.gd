extends Node3D
# Pictures of garden things, on a lawn under the real sky. gdx --path . res://dev/plot.tscn --resolution 1200x560 -- outprefix tod key[:model][,key...] [more groups]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var w := World.new(); add_child(w); w.open("queenstown"); var we := WorldEnvironment.new(); we.environment = w.env; add_child(we); var rig := Rig.new(); add_child(rig); w.level(Rect2(-14, -14, 28, 28)); w.pits([]); w.reach(true); w.at(a[1])
	var env: Image = load("res://assets/land/queenstown_env_%s.hdr" % a[1]).get_image(); env.decompress(); env.clear_mipmaps(); env.resize(256, 128); env.convert(Image.FORMAT_RGBF); rig.g.set_env(env.get_data().to_float32_array(), 256, 128, 1.0); var d: Dictionary = World.TOD[a[1]]; rig.g.set_sun(w.sun_dir(a[1]), d.c, float(d.sun) * PI, 0.0047); rig.quality = 0; rig.lamp = 1.0
	RenderingServer.global_shader_parameter_set("lamp_glow", 1.0); var c := Camera3D.new(); c.far = 80000; c.near = 0.1; c.fov = 40; add_child(c); w.expose({"morning": 0.8, "day": 0.45, "evening": 0.9, "night": 14.0}[a[1]], 1.0); RenderingServer.global_shader_parameter_set("clock", 3.0)
	var n := 0
	for group in a.slice(2):
		var root := Node3D.new(); add_child(root); var x := 0.0; var ids := []; var lamps := PackedFloat32Array(); var box := AABB(); var pits := []; var i := 0; var t0 := Time.get_ticks_msec(); var tris := 0
		for q in group.split(","):
			var k: PackedStringArray = q.split(":"); var it: Dictionary = Craft.INFO[k[0]].set.duplicate(true); it.key = k[0]; it.id = "p%d" % i; i += 1
			for e in k.slice(1): var kv := e.split("="); it[kv[0] if kv.size() > 1 else "model"] = {"f": kv[-1].split("/")[0], "c": kv[-1].split("/")[-1]} if kv[0] in ["fin", "top"] else kv[-1].to_float() if kv[-1].is_valid_float() and kv[0] not in ["down"] else kv[-1]
			var parts := Craft.make(it); var b := AABB(); var m := 0
			for p in parts: var bb: AABB = p.mesh.get_aabb(); b = b.merge(bb) if m else bb; m += 1; for s in p.mesh.get_surface_count(): tris += (p.mesh.surface_get_arrays(s)[Mesh.ARRAY_INDEX] as PackedInt32Array).size() / 3
			var at := Transform3D(Basis.IDENTITY, Vector3(x - b.position.x, -0.3, 0)); x += b.size.x + 0.5; var level := NAN; box = box.merge(at * b) if box.size != Vector3.ZERO else at * b
			if it.key == "y_pool": pits.append([at.origin.x, 0.0, it.w * 0.5 + 0.1, it.d * 0.5 + 0.1, 0.0, 1.0 if it.model == "round" else 0.0])
			for p in parts: if p.has("water") and it.key == "y_pool": level = -0.3 + p.water
			for p in parts:
				var mi := MeshInstance3D.new(); mi.mesh = p.mesh; mi.material_override = p.mat; mi.transform = at * Transform3D(Basis.IDENTITY, p.get("at", Vector3.ZERO)); root.add_child(mi); mi.set_instance_shader_parameter("lamp", Color(1, 0.8, 0.6, 1.2))
				if p.has("surf"): ids.append(rig.add(mi, rig.add_mesh(p.surf), at)); if not is_nan(level): mi.set_instance_shader_parameter("under", level)
				elif not p.has("air") and not p.has("water"): mi.set_instance_shader_parameter("tall", b.size.y)
				else: mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			for l in Craft.bulbs(it): var p: Vector3 = at * Vector3(l.p[0], l.p[1], l.p[2]); var q2: Array = l.get("dir", [0, -1, 0]); var pw: float = Craft.INFO[it.key].lum / 4000.0; lamps.append_array([p.x, p.y, p.z, l.r, pw, pw * 0.8, pw * 0.55, q2[0], q2[1], q2[2], l.get("cone", -2.0), l.get("clear", 0.0)])
		print(group, "  ", Time.get_ticks_msec() - t0, " ms  ", tris, " triangles"); w.pits(pits); w.at(a[1]); w.light_yard(); w.expose({"morning": 0.8, "day": 0.45, "evening": 0.9, "night": 14.0}[a[1]], 1.0); rig.g.set_lamps(lamps); rig.first = true; rig.ask(false)
		var g := MeshInstance3D.new(); var gb := Buf.new(); gb.sheet(Vector3(-15, -0.3, 15), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, 30, [], 0.7), Buf.lines(0, 30, [], 0.7)); g.mesh = gb.mesh(); g.material_override = w.ground; root.add_child(g)
		var mid := box.get_center(); var r := maxf(box.size.x * 0.5, box.size.y * 1.1); c.position = Vector3(mid.x - r * 0.45, mid.y + r * 0.42 + 0.3, box.end.z + r * 1.05 + 0.4); c.look_at(mid); var t := Time.get_ticks_msec()
		RenderingServer.render_loop_enabled = false # needs --fixed-fps 60; take out if the game ever gets GPU particles
		while rig.working() or rig.last_pass < 1: await get_tree().process_frame; if Time.get_ticks_msec() - t > 5000: break
		RenderingServer.render_loop_enabled = true; for f in 5: await get_tree().process_frame
		await RenderingServer.frame_post_draw; Glow.grab(get_viewport().get_texture().get_image()).save_png("%s%d.png" % [a[0], n]); n += 1; for id in ids: rig.remove(id)
		root.queue_free(); await get_tree().process_frame
	get_tree().quit()
