extends Node3D
# What a picture's time goes on: draws the room with one thing after another switched off. gdx --path . res://dev/slow.tscn --resolution 960x444
func _ready() -> void:
	var s := Stage.new(); add_child(s); var c := Camera3D.new(); c.far = 90000; c.near = 0.05; add_child(c); c.make_current(); s.cam = c; get_viewport().disable_3d = true; var h := Demo.room(); h.time = "day"; await s.open(h); s.rig.quality = 0; c.position = Vector3(2.0, 1.35, 1.75); c.rotation_degrees = Vector3(-4, 40, 0); c.fov = 72
	while s.rig.last_pass < 1: await get_tree().process_frame
	s.rig.g.stop(); s.set_process(false); var ps := s.shell.probes; for p in ps: p.at.visible = false
	var ms := []; for p in s.pieces.values(): if p.mirror: ms.append(p); p.mirror.view.render_target_update_mode = SubViewport.UPDATE_DISABLED
	get_viewport().disable_3d = false; get_viewport().msaa_3d = Viewport.MSAA_DISABLED; await go("first picture, bare"); await go("bare"); s.world.sun.shadow_enabled = false; await go("no sun shadow"); s.world.sun.shadow_enabled = true; get_viewport().msaa_3d = Viewport.MSAA_4X; await go("4x edges"); await go("4x edges"); get_viewport().msaa_3d = Viewport.MSAA_DISABLED
	for q in s.world.get_children(): if q != s.world.sun and q is Node3D: q.visible = false
	await go("no land"); await go("no land"); for p in s.pieces.values(): p.visible = false
	await go("no furniture"); await go("no furniture"); for p in s.pieces.values(): p.visible = true
	for p in ps: p.at.visible = true
	await go("with probes"); await go("probes again"); await go("probes again"); get_tree().quit()
func go(w: String) -> void: await get_tree().process_frame; var t := Time.get_ticks_msec(); await RenderingServer.frame_post_draw; print("%6d ms  %s  (%d triangles)" % [Time.get_ticks_msec() - t, w, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME)])
