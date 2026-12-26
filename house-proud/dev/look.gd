extends Node3D
# godot --path . res://dev/look.tscn -- place tod out yaw pitch fov
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var w := World.new(); add_child(w); var t0 := Time.get_ticks_msec(); w.open(a[0]); var we := WorldEnvironment.new(); we.environment = w.env; add_child(we)
	var c := Camera3D.new(); c.far = 80000; c.near = 0.5; c.position = Vector3(0, 1.6, -3); add_child(c); print("land in ", Time.get_ticks_msec() - t0)
	for t in a[1].split(","):
		w.at(t); w.expose({"morning": 0.8, "day": 0.45, "evening": 0.9, "night": 30.0}[t], 1.0)
		for y in a[3].split(","):
			c.rotation_degrees = Vector3(float(a[4]), float(y), 0); c.fov = float(a[5]); for i in 6: await get_tree().process_frame
			await RenderingServer.frame_post_draw; Glow.grab(get_viewport().get_texture().get_image()).save_png("%s_%s_%s.png" % [a[2], t, y])
	get_tree().quit()
