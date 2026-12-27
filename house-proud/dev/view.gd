extends Node3D
# What each place looks like, without a house. gdx --path . res://dev/view.tscn --resolution 1200x560 -- outprefix place tod [place tod ...]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var we := WorldEnvironment.new(); add_child(we); var c := Camera3D.new(); c.far = 90000; c.near = 0.1; c.fov = 55; add_child(c); RenderingServer.global_shader_parameter_set("clock", 3.0)
	for i in range(1, a.size(), 2):
		var w := World.new(); add_child(w); we.environment = w.env; w.open(a[i]); w.level(Rect2(-14, -12, 28, 24)); w.pits([]); w.reach(true); w.plant(Vector2(-6, -4), Vector2(6, 4), 3.0); var tw: PackedStringArray = a[i + 1].split("+"); var wet: String = tw[1] if tw.size() > 1 else ""; w.at(tw[0], wet); w.expose(1.0, {"morning": 0.75, "day": 0.45, "evening": 1.0, "night": 26.0}[tw[0]] * float(World.TOD[tw[0]].sky) / float(World.now(tw[0], wet).sky) * (0.8 if wet else 1.0))
		var g := MeshInstance3D.new(); var gb := Buf.new(); gb.sheet(Vector3(-14, -0.3, 12), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, 28, [], 0.7), Buf.lines(0, 24, [], 0.7)); g.mesh = gb.mesh(); g.material_override = w.ground; w.add_child(g)
		for v in [["eye", Vector3(0, 1.6, -4), Vector3(0, 0.6, -30)], ["high", Vector3(16, 16, 30), Vector3(0, -4, -20)], ["card", Vector3(0, 5, -17), Vector3(0, 2.4, -60)]]:
			c.position = v[1]; c.look_at(v[2]); while Cat.left() > 0: await get_tree().process_frame
			for f in 4: await get_tree().process_frame
			await RenderingServer.frame_post_draw; Glow.grab(get_viewport().get_texture().get_image()).save_png("%s%s_%s_%s.png" % [a[0], a[i], a[i + 1], v[0]])
		w.queue_free(); await get_tree().process_frame
	get_tree().quit()
