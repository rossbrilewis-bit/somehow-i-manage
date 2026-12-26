extends Node3D
# The light on the floor seen from straight above, on its own. godot --headless --path . res://dev/map.tscn -- quality tod out.png [height]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var s := Stage.new(); add_child(s); var h := Demo.room(); h.time = a[1]; s.rig.quality = int(a[0]); await s.open(h)
	while s.rig.working(): await get_tree().process_frame
	var fb: PackedByteArray = s.rig.g.light_bytes(1.0, s.rig.lamp); var im := Image.create(760, 620, false, Image.FORMAT_RGB8); var top := PackedFloat32Array(); top.resize(760 * 620); top.fill(-9.0); var n := 0; var ls := []
	for node in s.rig.things.values():
		if not node is MeshInstance3D: continue
		var key: String = node.get_meta("piece").it.key if node.has_meta("piece") else node.get_meta("key", "")
		if not (key.begins_with("rug") or key.begins_with("floor")): continue
		var at: int = node.get_instance_shader_parameter("bake_at"); var g: Transform3D = node.global_transform
		for su in node.mesh.get_surface_count():
			var P: PackedVector3Array = node.mesh.surface_get_arrays(su)[0]; var N: PackedVector3Array = node.mesh.surface_get_arrays(su)[1]
			for i in P.size():
				if N[i].y < 0.7: continue
				var p := g * P[i]; var x := int((p.x + 3.8) * 100); var y := int((p.z + 3.1) * 100)
				if x < 2 or y < 2 or x > 757 or y > 617: continue
				var l := fb.decode_half((at + i) * 8 + 2); ls.append(l); n += 1; var r := 2 if key.begins_with("rug") else 3
				for v in range(-r, r + 1):
					for u in range(-r, r + 1):
						if p.y >= top[clampi(y + v, 0, 619) * 760 + clampi(x + u, 0, 759)] - 0.001: top[clampi(y + v, 0, 619) * 760 + clampi(x + u, 0, 759)] = p.y; var c := clampf(pow(l * float(a[3]), 0.45), 0, 1); im.set_pixel(clampi(x + u, 0, 759), clampi(y + v, 0, 619), Color(c, c, c))
	ls.sort(); print(n, " corners, light: least %.4f, middle %.4f, most %.4f" % [ls[0], ls[ls.size() / 2], ls[-1]]); im.save_png(a[2]); get_tree().quit()
