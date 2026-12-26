extends Node3D
# Which things have the most corners for the light. gdx --headless not possible: gdx --path . res://dev/count.tscn --resolution 64x64 [-- whole]
func _ready() -> void:
	var s := Stage.new(); add_child(s); await s.open(Demo.whole()); var by := {}
	for id in s.pieces:
		var p: Piece = s.pieces[id]; var n := 0
		for m in p.nodes: n += (m.mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
		var q: Array = by.get(p.it.key, [0, 0]); by[p.it.key] = [q[0] + n, q[1] + 1]
	var walls := 0; for m in s.shell.made: if m[0] and m[0].mesh: walls += (m[0].mesh.surface_get_arrays(0)[Mesh.ARRAY_VERTEX] as PackedVector3Array).size()
	var l := by.keys(); l.sort_custom(func(a, b): return by[a][0] > by[b][0]); print("COUNT all ", s.rig.g.count(), " walls ", walls)
	for k in l.slice(0, 40): print("COUNT ", k, " ", by[k])
	s.rig.quality = 0; var t := Time.get_ticks_msec(); s.time("day")
	while s.rig.last_pass < 1 or not s.rig.g.is_busy() == false and s.rig.last_pass < 5: await get_tree().process_frame
	print("COUNT first room ", Time.get_ticks_msec() - t, " ms, last pass ", s.rig.g.pass_ms(), " focus ", s.rig.focus)
	get_tree().quit()
