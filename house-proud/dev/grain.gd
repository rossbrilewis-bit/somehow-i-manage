extends Node3D
# The same picture with several shadow settings, to look for grain. godot --path . res://dev/grain.tscn --resolution WxH -- out tod x,y,z,yaw,pitch,fov quality,blur,bias,normal;...
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var s := Stage.new(); add_child(s); var c := Camera3D.new(); c.far = 90000; c.near = 0.05; add_child(c); c.make_current(); s.cam = c; s.rig.quality = 0; get_viewport().msaa_3d = Viewport.MSAA_4X; get_viewport().disable_3d = true; var h := Demo.room() if OS.get_environment("TRY") == "" else Tries.room(OS.get_environment("TRY")); if OS.get_environment("BARE"): h.items = h.items.filter(func(i): return i.key in OS.get_environment("BARE").split(","))
	h.time = a[1]; await s.open(h)
	while s.rig.working() or Cat.left() > 0: await get_tree().process_frame
	var f := a[2].split(","); c.position = Vector3(float(f[0]), float(f[1]), float(f[2])); c.rotation_degrees = Vector3(float(f[4]), float(f[3]), 0); c.fov = float(f[5]); get_viewport().disable_3d = false; s.check = 0; s.snap = true
	for i in 4: await get_tree().process_frame
	var n := 0
	for q in a[3].split(";"):
		var k := q.split(","); RenderingServer.directional_soft_shadow_filter_set_quality(int(k[0])); s.world.sun.shadow_blur = float(k[1]); s.world.sun.shadow_bias = float(k[2]); s.world.sun.shadow_normal_bias = float(k[3]); get_viewport().scaling_3d_scale = float(k[5]); get_viewport().msaa_3d = Viewport.MSAA_4X if float(k[5]) > 0.8 else Viewport.MSAA_2X; for i in 2: await get_tree().process_frame
		await RenderingServer.frame_post_draw; var t := Time.get_ticks_msec(); Glow.grab(get_viewport().get_texture().get_image()).save_png("%s_%d.png" % [a[0], n]); n += 1
	get_tree().quit()
