extends Node3D
# Takes pictures of a room. godot --path . res://dev/shot.tscn --resolution WxH -- out tods passes x,y,z,yaw,pitch,fov[;more]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var s := Stage.new(); add_child(s); var c := Camera3D.new(); c.far = 90000; c.near = 0.05; add_child(c); c.make_current(); s.cam = c; var looks := a[4].split(";") if a.size() > 4 else PackedStringArray([""]); var t0 := Time.get_ticks_msec(); var h := Demo.room() if OS.get_environment("TRY") == "" else Demo.kitchen(OS.get_environment("TRY").trim_prefix("kitchen_")) if OS.get_environment("TRY").begins_with("kitchen_") else Tries.room(OS.get_environment("TRY")); h.time = a[1].split(",")[0]; get_viewport().disable_3d = true; s.step.connect(func(k, w): print("  %5d ms %s" % [Time.get_ticks_msec(), w])); await s.open(h)
	if OS.get_environment("FILL"): # fills every shelf there is: FILL=both,mixed
		var f := OS.get_environment("FILL").split(","); var n := 3
		for p in s.pieces.values(): if Shelf.holds(p): n += 1; var l := Shelf.places(p); print(p.it.key, " ", l.map(func(b): return "%.2f..%.2f at %.2f h %.2f z %.2f..%.2f%s" % [b.x0, b.x1, b.y, b.h, b.z0, b.z1, " top" if b.top else ""])); h.items.append_array(Shelf.fill(p, {"k": f[0], "mix": f[1], "seed": n}, range(l.size())))
		s.sync(h)
	print("built in ", Time.get_ticks_msec() - t0, " ms, corners ", s.rig.g.count(), " rows ", s.rig.g.rows()); get_viewport().msaa_3d = Viewport.MSAA_4X if "fine" in a else Viewport.MSAA_DISABLED; Mirror.best = 900 if "fine" in a else 320; s.rig.quality = int(a[2]) if a.size() > 2 else 1
	for t in a[1].split(","):
		s.time(t); t0 = Time.get_ticks_msec()
		var q := a[3].split(";"); var f := q[0].split(","); c.position = Vector3(float(f[0]), float(f[1]), float(f[2])); c.rotation_degrees = Vector3(float(f[4]), float(f[3]), 0); c.fov = float(f[5]); get_viewport().get_camera_3d()
		get_viewport().disable_3d = true
		while s.rig.working() or Cat.left() > 0: await get_tree().process_frame
		print("  the first room took ", Time.get_ticks_msec() - t0, " ms"); while s.rig.working() or s.rig.rest: await get_tree().process_frame
		await get_tree().process_frame; print(t, " baked in ", Time.get_ticks_msec() - t0, " ms, last pass ", s.rig.g.pass_ms(), " ms"); get_viewport().disable_3d = false
		for one in OS.get_environment("PEOPLE").split(";", false): # PEOPLE=name,x,y,z,yaw,walk|stand|sit,moment;...
			var e := one.split(","); var who := Person.new(); s.add_child(who); who.be(e[0]); who.position = Vector3(float(e[1]), float(e[2]), float(e[3])); who.rotation_degrees.y = float(e[4]); who.floor_y = who.position.y; who.visible = true
			if e[5] == "sit": who.sat = 1.0; who.seat_y = float(e[6]); who.act(1.0, 0.0)
			else: who.act(10.0, 0.0 if e[5] == "stand" else 1.4); who.stride = float(e[6]); who.act(0.0, 0.0 if e[5] == "stand" else 1.4)
			if e[6] == "face": # the moment they look straight ahead
				var best := 0.0; var least := 9.0
				for m in 60:
					who.still = m / 6.0; who.act(0.0, 0.0); var z: Vector3 = Basis(who._where(Vector3.ZERO)[0][who.bone["Head"]]) * Vector3(0, 0, 1); if 1.0 - z.z < least: least = 1.0 - z.z; best = who.still
				who.still = best; who.act(0.0, 0.0)
			who.feel(s.rig, 1.0)
		while Cat.left() > 0: await get_tree().process_frame
		for v in q.size():
			f = q[v].split(","); c.position = Vector3(float(f[0]), float(f[1]), float(f[2])); c.rotation_degrees = Vector3(float(f[4]), float(f[3]), 0); c.fov = float(f[5]); s.check = 0; s.snap = true; await get_tree().process_frame; s.snap = true; s._probes(); for i in 2: await get_tree().process_frame
			for lk in looks.size(): # a[4]: brightness,contrast,white,saturation;... to compare several settings in one go
				var k: PackedStringArray = looks[lk].split(","); if k.size() > 3: s.bright = float(k[0]); s.world.env.tonemap_agx_contrast = float(k[1]); s.world.env.tonemap_agx_white = float(k[2]); s.world.env.adjustment_saturation = float(k[3]); s.world.env.tonemap_mode = int(k[4]) if k.size() > 4 else Environment.TONE_MAPPER_AGX; s.world.env.adjustment_contrast = float(k[5]) if k.size() > 5 else 1.0; s.check = 0; s.snap = true
				for i in 2: await get_tree().process_frame
				await RenderingServer.frame_post_draw; Glow.grab(get_viewport().get_texture().get_image()).save_png("%s_%s_%d%s.png" % [a[0], t, v, "" if looks.size() == 1 else "_" + str(lk)])
			print("  lens %.2f balance %.2f" % [s.lens, s.bal])
	if "mirror" in a: for p in s.pieces.values(): if p.mirror: Glow.grab(p.mirror.view.get_texture().get_image()).save_png(a[0] + "_glass.png"); print("mirror ", p.mirror.view.size, " ", p.mirror.cam.global_transform, " near ", p.mirror.cam.near, " size ", p.mirror.cam.size, " off ", p.mirror.cam.frustum_offset, " cur ", p.mirror.cam.current)
	get_tree().quit()
