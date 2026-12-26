class_name Demo
## The first living room as it comes: a finished design to look at, and to pull apart.
static func room() -> Dictionary:
	var h := House.starter(); var n := 0; var r: Dictionary = h.storeys[0].rooms[0]; r.finish.walls.all = {"f": "paint", "c": "#e6dfd0"}; r.finish.walls["back"] = {"f": "paint", "c": "#d8cbb4"}
	var add := func(key: String, x: float, y: float, z: float, deg := 0.0, more := {}) -> void: var i := {"id": "i%d" % h.items.size(), "key": key, "room": "living", "pos": [x, y, z], "rot": deg_to_rad(deg)}; i.merge(more); h.items.append(i)
	add.call("arch", 0.55, 0.0, 2.9, 180, {"w": 2.7, "h": 2.45, "fin": {"f": "ribbed", "c": "#d6c4a6"}})
	add.call("rug_ivory", 0.45, 0.0, 0.65, 0)
	add.call("sofa_dune", 0.55, 0.0, 2.35, 180, {"tint": "#e6dcc8"}); add.call("table_pebble", 0.5, 0.02, 0.85, 0); add.call("chair_curl", -1.55, 0.0, 0.55, 70, {"tint": "#d9c9ae"}); add.call("chair_pod", 2.35, 0.0, 0.1, -55, {"tint": "#8a9a7b"})
	add.call("side_three", 2.0, 0.0, 2.45); add.call("lamp_stone", 2.0, 0.46, 2.45); add.call("pend_dome", -1.35, 2.75, 1.9); add.call("lamp_arc", -1.3, 0.0, 2.35, 0) if false else null
	add.call("plant_palm", 3.05, 0.0, 2.30); add.call("plant_pot_a", -3.0, 0.0, -2.3); add.call("cush_knit", 1.25, 0.42, 2.45, 180) ; add.call("mir_round", 3.6, 1.6, 1.2, -90)
	add.call("board_scandi", 3.33, 0.0, -0.55, -90); add.call("vase_drop", 3.3, 0.78, -1.1); add.call("books_set", 3.3, 0.78, 0.0, -90); add.call("art_dusk", 3.6, 1.65, -0.55, -90)
	add.call("curtain", 3.15, 0.0, -2.9, 0, {"w": 0.75, "h": 2.6, "tint": "#e9e0d0"}); add.call("curtain", -2.95, 0.0, -2.9, 0, {"w": 0.7, "h": 2.6, "tint": "#e9e0d0"})
	add.call("vase_facet", 0.7, 0.40, 0.8)
	return h
