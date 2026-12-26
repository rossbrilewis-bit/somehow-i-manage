extends Node3D
# A light meter in every room, at every time of day: how bright it is, and how far the camera has to open for it. gdx --path . res://dev/dim.tscn -- [whole|empty|both]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var s := Stage.new(); var c := Camera3D.new(); add_child(s); add_child(c); s.cam = c; c.fov = 66.0; get_viewport().disable_3d = true
	for kind in (["whole", "empty"] if a.is_empty() or a[0] == "both" else [a[0]]):
		var h: Dictionary = Demo.whole() if kind == "whole" else House.whole(); h.id = "dim"; h.time = "day"; await s.open(h)
		for t in World.ORDER:
			if t != "day": s.time(t)
			var t0 := Time.get_ticks_msec(); await get_tree().create_timer(0.3).timeout
			while s.rig.working() or s.rig.rest: await get_tree().process_frame
			print("== ", kind, " ", t, "  ready after ", Time.get_ticks_msec() - t0, " ms")
			for r in s.shell.shape:
				var m: Vector3 = s.middle(r); var l := []; var w := []
				for k in 4: var e: float = s.rig.g.view_light(Transform3D(Basis(Vector3.UP, k * PI / 2), m), deg_to_rad(66), 2.16, s.rig.day, s.rig.lamp, 220); l.append(e); w.append(0.43 / pow(e, 0.94) if e > 0 else -1.0)
				print("  %-9s before %.4f  lifted x%.1f   camera opens %s" % [r.id, s.rig.g.meter(s.middle(r), s.rig.day, s.rig.lamp, 260, false), s.lift.get(r.id, 1.0), " ".join(w.map(func(x): return "%.1f" % x))])
	get_tree().quit()
