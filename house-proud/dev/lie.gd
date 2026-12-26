extends SceneTree
# Prints the height of the ground round the house, in the house's own directions (house floor = 0)
func _initialize() -> void:
	var cat = load("res://src/cat.gd").new(); root.add_child(cat); await process_frame
	var m: Dictionary = cat.model("queenstown_0", "land"); var a: PackedVector3Array = m.mesh[0].surface_get_arrays(0)[0]; var f := deg_to_rad(128); var best := {}
	for p in a: var q := p.rotated(Vector3.UP, f); if absf(q.x) < 41 and absf(q.z) < 41: best[Vector2i(roundi(q.x / 5.0), roundi(q.z / 5.0))] = q.y
	for z in range(-8, 9):
		var s := "z%4d " % (z * 5)
		for x in range(-8, 9): s += "%7.1f" % best.get(Vector2i(x, z), 99.0)
		print(s)
	quit()
