extends Node3D
# The view all round from the house, for the tracer, the water and reflections. gdx --path . res://dev/env.tscn --resolution 64x64 -- queenstown out; then tools/env.py
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var w := World.new(); add_child(w); w.open(a[0]); var e := w.env.duplicate(); e.tonemap_mode = Environment.TONE_MAPPER_LINEAR; e.glow_enabled = false; e.adjustment_enabled = false; w.sun.shadow_enabled = false
	var v := SubViewport.new(); v.size = Vector2i(512, 512); v.use_hdr_2d = true; v.render_target_update_mode = SubViewport.UPDATE_DISABLED; add_child(v); var c := Camera3D.new(); c.fov = 90; c.near = 0.5; c.far = 90000; c.environment = e; c.position = Vector3(0, 1.6, 0); v.add_child(c)
	var dirs := [[Vector3.FORWARD, Vector3.UP], [Vector3.RIGHT, Vector3.UP], [Vector3.BACK, Vector3.UP], [Vector3.LEFT, Vector3.UP], [Vector3.UP, Vector3.BACK], [Vector3.DOWN, Vector3.FORWARD]]
	for t in World.ORDER:
		w.at(t); w.expose(1.0, 1.0); var f := FileAccess.open("%s_%s.raw" % [a[1], t], FileAccess.WRITE)
		for d in dirs:
			c.look_at_from_position(c.position, c.position + d[0], d[1]); v.render_target_update_mode = SubViewport.UPDATE_ONCE
			for i in 2: await get_tree().process_frame
			await RenderingServer.frame_post_draw; var im := v.get_texture().get_image(); im.convert(Image.FORMAT_RGBF); f.store_buffer(im.get_data())
		f.close(); print("view ", t)
	get_tree().quit()
