extends Node3D
# Takes pictures of a room. godot --path . res://dev/shot.tscn --resolution WxH -- out tods passes x,y,z,yaw,pitch,fov[;more]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var s := Stage.new(); add_child(s); var c := Camera3D.new(); c.far = 90000; c.near = 0.05; add_child(c); c.make_current(); s.cam = c; var t0 := Time.get_ticks_msec(); var h := Demo.room(); h.time = a[1].split(",")[0]; s.open(h); print("built in ", Time.get_ticks_msec() - t0, " ms, corners ", s.rig.g.count(), " rows ", s.rig.g.rows()); s.rig.quality = int(a[2]) if a.size() > 2 else 1
	for t in a[1].split(","):
		s.time(t); t0 = Time.get_ticks_msec()
		var q := a[3].split(";"); var f := q[0].split(","); c.position = Vector3(float(f[0]), float(f[1]), float(f[2])); c.rotation_degrees = Vector3(float(f[4]), float(f[3]), 0); c.fov = float(f[5]); get_viewport().get_camera_3d()
		RenderingServer.viewport_set_disable_3d(get_viewport().get_viewport_rid(), true)
		while s.rig.working(): await get_tree().process_frame
		await get_tree().process_frame; print(t, " baked in ", Time.get_ticks_msec() - t0, " ms, last pass ", s.rig.g.pass_ms(), " ms"); RenderingServer.viewport_set_disable_3d(get_viewport().get_viewport_rid(), false)
		for v in q.size():
			f = q[v].split(","); c.position = Vector3(float(f[0]), float(f[1]), float(f[2])); c.rotation_degrees = Vector3(float(f[4]), float(f[3]), 0); c.fov = float(f[5]); s.check = 0; s.snap = true; await get_tree().process_frame; s.snap = true; s._probes(); for i in 10: await get_tree().process_frame
			await RenderingServer.frame_post_draw; get_viewport().get_texture().get_image().save_png("%s_%s_%d.png" % [a[0], t, v]); print("  lens %.2f balance %.2f" % [s.lens, s.bal])
	get_tree().quit()
