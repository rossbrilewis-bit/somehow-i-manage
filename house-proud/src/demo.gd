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

## Every room of the whole house, lived in
static func whole() -> Dictionary:
	var h := House.whole(); var st: Dictionary = h.storeys[0]; var now := ["living"]
	var add := func(key: String, x: float, y: float, z: float, deg := 0.0, more := {}) -> void: var i := {"id": "i%d" % h.items.size(), "key": key, "room": now[0], "pos": [x, y, z], "rot": deg_to_rad(deg)}; i.merge(more); h.items.append(i)
	var spots := func(xs: Array, zs: Array) -> void:
		for x in xs: for z in zs: add.call("downlight", x, 2.75, z)
	var wall := func(room: String, x: float, z: float, fin: Dictionary) -> void: # the wall of a room that is nearest to a place
		var r := House.room(h, room); var best := {}; var bd := 1e9
		for e in House.outline(st, r).edges: var d := Geometry2D.get_closest_point_to_segment(Vector2(x, z), e.a, e.b).distance_to(Vector2(x, z)); if d < bd: bd = d; best = e.wall
		r.finish.walls[best.id] = fin
	var floor_ := func(room: String, f: Dictionary, all := {}) -> void:
		var r := House.room(h, room); r.finish.floor = f
		if all: r.finish.walls.all = all
	# living
	floor_.call("living", {"f": "oakwide"}, {"f": "paint", "c": "#e6dfd0"})
	add.call("arch", 0.55, 0.0, 2.93, 180, {"w": 2.7, "h": 2.45, "fin": {"f": "ribbed", "c": "#d6c4a6"}}); add.call("rug_ivory", 0.45, 0.0, 0.65)
	add.call("sofa_dune", 0.55, 0.0, 2.36, 180, {"tint": "#e6dcc8"}); add.call("cush_knit", 1.28, 0.42, 2.46, 180); add.call("cush_linen", 0.93, 0.42, 2.39, 172); add.call("cush_round", -0.15, 0.42, 2.43, 186, {"tint": "#a65f45"})
	add.call("table_pebble", 0.5, 0.02, 0.85); add.call("vase_facet", 0.72, 0.40, 0.8); add.call("bowl_grey", 0.3, 0.40, 0.82); add.call("pouf_ring", 1.75, 0.02, 0.98, 20, {"tint": "#d8cdb8"})
	add.call("chair_curl", -0.85, 0.0, -0.75, 30, {"tint": "#d9c9ae"}); add.call("chair_pod", 1.95, 0.0, -0.75, -34, {"tint": "#6f7f63"})
	add.call("side_three", 2.05, 0.0, 2.5); add.call("lamp_stone", 2.05, 0.46, 2.5); add.call("side_ceramic", -0.92, 0.0, 2.5); add.call("vase_ridge", -0.92, 0.39, 2.5, 0, {"tint": "#8c8272"})
	add.call("board_scandi", -3.33, 0.0, 0.1, 90); add.call("vase_drop", -3.3, 0.78, 0.85); add.call("books_set", -3.3, 0.78, -0.55, 90); add.call("candles", -3.3, 0.78, 0.45, 90); add.call("art_dusk", -3.63, 1.65, 0.1, 90)
	add.call("plant_palm", -3.0, 0.0, -2.25); add.call("plant_pot_a", 3.1, 0.0, -2.3); add.call("mir_round", 3.63, 1.6, 2.3, -90)
	add.call("curtain", 3.1, 0.0, -2.9, 0, {"w": 0.75, "h": 2.6, "tint": "#e9e0d0"}); add.call("curtain", -3.05, 0.0, -2.9, 0, {"w": 0.7, "h": 2.6, "tint": "#e9e0d0"}); spots.call([-2.4, 0.0, 2.4], [-1.6, 1.3])
	# kitchen: the one from the kitchen home, a little narrower
	now[0] = "kitchen"; floor_.call("kitchen", {"f": "oakwide"}, {"f": "paint", "c": "#ece6d8"})
	for i in kitchen().items:
		var x: float = i.pos[0]; var z: float = i.pos[2]
		if i.key == "downlight": continue
		var dx := 6.44 if x > 0.0 else 7.1
		if i.key in ["plant_palm", "art_peak"]: continue
		var more: Dictionary = i.duplicate(true); more.erase("id"); more.erase("key"); more.erase("pos"); more.erase("rot"); more.erase("room"); add.call(i.key, x + dx, i.pos[1], z - (1.0 if x < 0.0 else 0.0), rad_to_deg(i.rot), more)
	spots.call([5.2, 7.2, 9.0], [-1.9, 0.1, 2.0]); add.call("art_peak", 6.6, 1.6, 2.94, 180, {"s": 1.6})
	# main bedroom
	now[0] = "master"; floor_.call("master", {"f": "loop"}, {"f": "paint", "c": "#e4ddd0"}); wall.call("master", -3.76, -0.7, {"f": "ribbed", "c": "#cfc0a4"})
	add.call("rug_ivory", -5.6, 0.0, -0.7, 90); add.call("bed_channel", -4.95, 0.0, -0.7, -90); add.call("bed_bench", -6.44, 0.02, -0.7, -90); add.call("cush_silk", -4.3, 0.80, -0.75, -90, {"tint": "#b98a4e"})
	for z in [-2.1, 0.7]: add.call("night_dark", -4.02, 0.0, z, -90); add.call("lamp_marble", -4.02, 0.58, z)
	add.call("clock_alarm", -4.2, 0.58, 0.52, -70); add.call("vase_amber", -4.18, 0.58, -1.95); add.call("chest_dark", -6.0, 0.0, 1.27, 180); add.call("mir_deco", -6.0, 1.55, 1.54, 180); add.call("vase_dot", -6.5, 0.89, 1.27); add.call("candles", -5.55, 0.89, 1.3, 180)
	add.call("chair_wing", -7.85, 0.0, -2.0, 52, {"tint": "#8a8f7c"}); add.call("lamp_arc", -8.2, 0.0, 0.7, 120); add.call("art_dusk", -8.6, 1.6, 0.85, 90)
	add.call("curtain", -8.18, 0.0, -2.9, 0, {"w": 0.65, "h": 2.6, "tint": "#ded3bf"}); add.call("curtain", -4.2, 0.0, -2.9, 0, {"w": 0.65, "h": 2.6, "tint": "#ded3bf"}); spots.call([-7.4, -5.0], [-2.1, 0.8])
	# ensuite
	now[0] = "ensuite"; floor_.call("ensuite", {"f": "travertine"}, {"f": "travertine"})
	add.call("b_shower", -5.16, 0.0, 3.53, -90, {"w": 1.4, "d": 0.95, "glass": "left", "fin": {"f": "zellige", "c": "#dcd6c6"}, "top": {"f": "hextile"}}); add.call("b_vanity", -7.45, 0.0, 4.24, 180, {"w": 1.4}); add.call("mir_arch", -7.45, 1.55, 4.24, 180); add.call("b_bottles", -7.95, 0.86, 4.08, 170); add.call("plant_pot_c", -6.95, 0.86, 4.05)
	add.call("b_toilet", -5.16, 0.0, 2.2, -90); add.call("b_paper", -5.75, 0.75, 1.66); add.call("b_rail", -8.6, 0.75, 2.05, 90); add.call("b_mat", -7.45, 0.0, 3.35)
	# hall and entry
	now[0] = "hall"; floor_.call("hall", {"f": "oakwide"}, {"f": "paint", "c": "#ece5d6"})
	add.call("rug_round", -0.4, 0.0, 6.3, 0, {"s": 1.05}); add.call("chest_carved", -1.4, 0.0, 6.0, 90); add.call("mir_wood", -1.64, 1.6, 6.0, 90); add.call("lamp_celadon", -1.4, 1.02, 6.55); add.call("vase_weave", -1.4, 1.02, 5.45); add.call("bed_bench", 0.55, 0.0, 6.2, -90, {"tint": "#8a8272"}); add.call("art_slope", 0.84, 1.6, 6.2, -90); add.call("plant_calathea", 0.45, 0.0, 7.45)
	add.call("art_forest", 2.1, 1.6, 3.06); add.call("art_sea", 8.5, 1.6, 3.06)
	# second bedroom
	now[0] = "bed2"; floor_.call("bed2", {"f": "wool"}, {"f": "paint", "c": "#dfe0d6"}); wall.call("bed2", -6.8, 8.0, {"f": "p_fern"})
	add.call("rug_persian", -6.8, 0.0, 6.1); add.call("bed_panel", -6.8, 0.0, 6.91, 180)
	for x in [-7.92, -5.68]: add.call("night_white", x, 0.0, 7.79, 180); add.call("lamp_link" if x < -7 else "lamp_facet", x, 0.61, 7.8, 180)
	add.call("chest_ash", -7.6, 0.0, 4.6); add.call("art_flower", -7.85, 1.55, 4.36, 0, {"s": 1.3}); add.call("art_fern", -7.3, 1.55, 4.36, 0, {"s": 0.6}); add.call("vase_teal", -7.35, 1.03, 4.58); add.call("plant_pot_b", -5.15, 0.0, 6.0); spots.call([-6.7], [5.4, 7.2])
	# bathroom
	now[0] = "bath"; floor_.call("bath", {"f": "terrazzo"}, {"f": "paint", "c": "#e7e4da"}); wall.call("bath", -3.2, 8.0, {"f": "zellige", "c": "#c9d0c4"})
	add.call("b_tub", -3.2, 0.0, 7.35); add.call("b_vanity", -4.64, 0.0, 5.75, 90, {"w": 1.6, "basin": "bowls", "fin": {"f": "v_walnut"}}); add.call("mir_round", -4.64, 1.6, 5.35, 90); add.call("mir_round", -4.64, 1.6, 6.15, 90); add.call("b_toilet", -1.76, 0.0, 5.2, -90, {"metal": "#b08d57"}); add.call("b_paper", -1.76, 0.75, 5.75, -90); add.call("b_rail", -1.76, 0.7, 6.45, -90); add.call("b_mat", -3.2, 0.0, 6.55)
	add.call("side_ceramic", -2.05, 0.0, 7.35); add.call("b_stack", -2.05, 0.39, 7.35, 10); add.call("plant_pot_a", -4.25, 0.0, 7.5, 0, {"s": 0.85}); add.call("b_bottles", -4.45, 0.86, 5.76, 90); add.call("duck", -2.0, 0.63, 7.33, -60)
	# laundry
	now[0] = "laundry"; floor_.call("laundry", {"f": "porcelain"}, {"f": "paint", "c": "#e9e8e0"}); var L: Dictionary = Kitchen.LOOKS.beach.d
	for run in [["k_base", 0.0, [["doors", 0.7], ["sink", 0.7], ["washer", 0.62], ["dryer", 0.62], ["doors", 0.5]]], ["k_wall", 1.45, [["doors", 0.7], ["doors", 0.7], ["glass", 0.62], ["doors", 0.62], ["doors", 0.5]]]]:
		var d: Dictionary = Craft.INFO[run[0]].set.duplicate(true); d.units = run[2].map(func(u): return {"k": u[0], "w": u[1]}); d.w = Kitchen.total(d.units)
		for k in L: if d.has(k): d[k] = L[k].duplicate() if L[k] is Dictionary else L[k]
		add.call(run[0], 3.04, run[1], 6.35, -90, d)
	add.call("basket_two", 2.75, 0.9, 5.0, -80); add.call("b_bottles", 2.88, 0.9, 7.45, -90, {"w": 0.26}); add.call("b_stack", 2.75, 0.9, 6.9, -90); add.call("l_iron", 1.35, 0.0, 6.9, 90)
	# third bedroom
	now[0] = "bed3"; floor_.call("bed3", {"f": "ashboard"}, {"f": "paint", "c": "#dbe1e2"}); wall.call("bed3", 3.16, 6.3, {"f": "shiplap", "c": "#c3cfd2"})
	add.call("rug_tri", 4.9, 0.0, 6.1, 0, {"s": 0.8}); add.call("bed_spindle", 4.25, 0.0, 6.3, 90, {"throw": "#c47f3e"}); add.call("night_curve", 3.4, 0.0, 5.2, 90); add.call("lamp_globe", 3.4, 0.51, 5.2, 90); add.call("night_curve", 3.4, 0.0, 7.4, 90); add.call("clock_alarm", 3.42, 0.51, 7.35, 80); add.call("books_set", 3.4, 0.51, 7.5, 90, {"s": 0.6})
	add.call("desk_white", 6.1, 0.0, 7.77, 180); add.call("chair_desk", 6.05, 0.0, 7.15, 8); add.call("horse", 6.4, 0.79, 7.8, 200); add.call("rail_clothes", 5.05, 0.0, 4.62); add.call("art_color", 6.94, 1.6, 6.8, -90, {"s": 0.8}); add.call("art_teal", 3.95, 1.55, 4.36, 0, {"s": 0.7}); spots.call([5.05], [5.3, 7.2])
	# study
	now[0] = "study"; floor_.call("study", {"f": "oakherring"}, {"f": "paint", "c": "#6f7b6c"})
	add.call("rug_slate", 8.55, 0.0, 6.1, 0, {"s": 0.8}); add.call("desk_brass", 8.45, 0.0, 6.35, 180); add.call("chair_desk", 8.45, 0.0, 7.15, 176); add.call("lamp_marble", 7.9, 0.76, 6.45); add.call("books_set", 9.0, 0.76, 6.4, 186, {"s": 0.7}); add.call("bookcase", 7.06, 0.0, 6.4, 90, {"w": 2.6, "fill": {"k": "both", "mix": "mixed", "seed": 4}})
	add.call("chair_club", 9.35, 0.0, 5.0, -140); add.call("lamp_reader", 9.75, 0.0, 5.6, -120); add.call("art_ink", 10.04, 1.6, 6.6, -90, {"s": 1.3}); add.call("plant_palm", 9.6, 0.0, 7.5, 0, {"s": 0.85}); spots.call([8.55], [5.2, 7.2])
	# garage
	now[0] = "garage"; spots.call([11.6, 14.9], [3.4, 6.8]); add.call("car_cover", 13.3, 0.0, 5.2, 180, {"tint": "#8f9194"}); add.call("chest_tall", 10.4, 0.0, 6.6, 90); add.call("tool_chest", 10.4, 1.24, 6.6, 90, {"s": 0.8})
	for q in [[15.85, 0.0, 2.6, 85], [15.86, 0.34, 2.62, 96], [15.85, 0.0, 3.2, 92]]: add.call("box_card", q[0], q[1], q[2], q[3])
	Planner.settle(h); return h
