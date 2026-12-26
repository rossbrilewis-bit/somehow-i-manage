class_name Demo
## The first living room as it comes: a finished design to look at, and to pull apart.
static func room() -> Dictionary:
	var h := House.starter(); var n := 0; var r: Dictionary = h.storeys[0].rooms[0]; r.finish.walls.all = {"f": "paint", "c": "#e6dfd0"}; r.finish.walls["back"] = {"f": "paint", "c": "#d8cbb4"}
	var add := func(key: String, x: float, y: float, z: float, deg := 0.0, more := {}) -> void: var i := {"id": "i%d" % h.items.size(), "key": key, "room": "living", "pos": [x, y, z], "rot": deg_to_rad(deg)}; i.merge(more); h.items.append(i)
	add.call("arch", 0.55, 0.0, 2.9, 180, {"w": 2.7, "h": 2.45, "fin": {"f": "ribbed", "c": "#d6c4a6"}})
	add.call("rug_ivory", 0.45, 0.0, 0.65, 0)
	add.call("sofa_dune", 0.55, 0.0, 2.35, 180, {"tint": "#e6dcc8"}); add.call("cush_knit", 1.28, 0.42, 2.45, 180); add.call("cush_linen", 0.93, 0.42, 2.38, 172); add.call("cush_round", -0.15, 0.42, 2.42, 186, {"tint": "#a65f45"})
	add.call("table_pebble", 0.5, 0.02, 0.85, 0); add.call("vase_facet", 0.72, 0.40, 0.8); add.call("bowl_grey", 0.3, 0.40, 0.82); add.call("pouf_ring", 1.75, 0.02, 0.98, 20, {"tint": "#d8cdb8"})
	add.call("chair_curl", -1.0, 0.0, -0.55, 32, {"tint": "#d9c9ae"}); add.call("chair_pod", 2.15, 0.0, -0.55, -38, {"tint": "#6f7f63"})
	add.call("side_three", 2.0, 0.0, 2.45); add.call("lamp_stone", 2.0, 0.46, 2.45); add.call("side_ceramic", -0.88, 0.0, 2.45); add.call("vase_ridge", -0.88, 0.39, 2.45, 0, {"tint": "#8c8272"})
	add.call("dine_round", -2.35, 0.0, 1.55); add.call("seat_wishbone", -2.35, 0.0, 2.28, 180); add.call("seat_wishbone", -2.35, 0.0, 0.82, 0); add.call("seat_wishbone", -1.62, 0.0, 1.55, -90); add.call("seat_wishbone", -3.08, 0.0, 1.55, 90)
	add.call("pend_drum", -2.35, 2.75, 1.55); add.call("vase_dot", -2.35, 0.76, 1.55); add.call("art_slope", -3.6, 1.55, 1.75, 90)
	add.call("plant_palm", 3.05, 0.0, 2.30); add.call("plant_pot_a", -3.0, 0.0, -2.3); add.call("mir_round", 3.6, 1.6, 1.2, -90)
	add.call("board_scandi", 3.33, 0.0, -0.55, -90); add.call("vase_drop", 3.3, 0.78, -1.35); add.call("books_set", 3.3, 0.78, 0.15, -90); add.call("candles", 3.3, 0.78, -1.05, -90); add.call("art_dusk", 3.6, 1.65, -0.55, -90)
	add.call("curtain", 3.15, 0.0, -2.9, 0, {"w": 0.75, "h": 2.6, "tint": "#e9e0d0"}); add.call("curtain", -2.95, 0.0, -2.9, 0, {"w": 0.7, "h": 2.6, "tint": "#e9e0d0"})
	return h

## The kitchen as it comes. All the runs carry one look, so that it can be changed in one tap.
static func kitchen(look := "marble") -> Dictionary:
	var h := House.kitchen(); var L: Dictionary = Kitchen.LOOKS[look].d
	var add := func(key: String, x: float, y: float, z: float, deg := 0.0, more := {}) -> void: var i := {"id": "i%d" % h.items.size(), "key": key, "room": "kitchen", "pos": [x, y, z], "rot": deg_to_rad(deg)}; i.merge(more); h.items.append(i)
	var run := func(key: String, units: Array, x: float, y: float, z: float, deg: float, more := {}) -> void:
		var d: Dictionary = Craft.INFO[key].set.duplicate(true); d.merge(more, true); d.units = units.map(func(u): return {"k": u[0], "w": u[1]}); d.w = Kitchen.total(d.units)
		for k in L: if d.has(k): d[k] = L[k].duplicate() if L[k] is Dictionary else L[k]
		add.call(key, x, y, z, deg, d)
	run.call("k_tall", [["fridge", 0.94], ["tower", 0.6], ["doors", 0.6]], 3.599, 0.0, 1.83, -90)
	run.call("k_base", [["corner", 0.64], ["drawers", 0.72], ["hob", 0.9], ["drawers", 0.8], ["doors", 0.6]], 3.599, 0.0, -1.07, -90)
	run.call("k_wall", [["corner", 0.36], ["doors", 0.9], ["mantel", 1.1], ["glass", 0.65], ["doors", 0.65]], 3.599, 1.45, -1.07, -90)
	run.call("k_base", [["dish_in", 0.6], ["doors", 0.25], ["sink", 0.8], ["doors", 0.378]], 1.964, 0.0, -2.899, 0, {"tapk": "arc"})
	run.call("k_island", [["drawers", 0.8], ["doors", 0.8], ["drawers", 0.8]], 1.44, 0.0, 0.0, 90)
	for z in [-0.72, 0.0, 0.72]: add.call("stool_open", 0.72, 0.0, z, 90, {"tint": "#d8cbb4"})
	for z in [-0.6, 0.6]: add.call("pend_opal", 1.35, 2.75, z, 0, {"w": 0.1, "h": 0.95, "d": 0.26, "metal": "#b08d57"})
	add.call("dine_round", -1.85, 0.0, 0.75); add.call("seat_wishbone", -1.85, 0.0, 1.48, 180); add.call("seat_wishbone", -1.85, 0.0, 0.02, 0); add.call("seat_wishbone", -1.12, 0.0, 0.75, -90); add.call("seat_wishbone", -2.58, 0.0, 0.75, 90); add.call("pend_wicker", -1.85, 2.75, 0.75)
	for x in [2.45, 0.2, -1.85]: for z in [-1.9, 1.95]: if x != 2.45 or z < 0: add.call("downlight", x, 2.75, z)
	add.call("downlight", 2.45, 2.75, 0.1); add.call("downlight", 2.45, 2.75, 1.9)
	add.call("ck_bowl", 1.3, 0.9, 0.45, 20); add.call("ck_pear", 1.27, 0.93, 0.44, 70); add.call("ck_lemon", 1.36, 0.945, 0.40, 40); add.call("vase_facet", 1.35, 0.9, -0.62)
	add.call("ck_board", 3.32, 0.9, -0.22, 90); add.call("ck_canister", 3.40, 0.9, 0.62); add.call("ck_canister", 3.38, 0.9, 0.44, 40); add.call("ck_pot", 3.28, 0.906, -1.27, 200); add.call("ck_enamel", 3.35, 0.9, 0.18, -90)
	add.call("ck_jug", 1.25, 0.9, -2.62, 30); add.call("plant_pot_c", 2.75, 0.9, -2.62); add.call("plant_palm", -3.05, 0.0, -2.35); add.call("art_peak", 1.0, 1.6, 2.899, 180); add.call("vase_dot", -1.85, 0.76, 0.75)
	Planner.settle(h); return h

static func whole() -> Dictionary: return House.whole()
