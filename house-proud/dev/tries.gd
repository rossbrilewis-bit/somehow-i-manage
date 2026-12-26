class_name Tries
## Rooms that show one thing each, for checking by eye: every panelling, window, door, cupboard and light.
static func _it(h: Dictionary, k: String, x: float, y: float, z: float, r: float, d := {}) -> void: var i := {"id": "t%d" % h.items.size(), "key": k, "room": "living", "pos": [x, y, z], "rot": deg_to_rad(r)}; i.merge(Craft.INFO[k].set.duplicate(true) if Craft.INFO.has(k) else {}); i.merge(d, true); h.items.append(i)
static func room(what: String) -> Dictionary:
	if what.begins_with("whole"): return whole(what)
	if what.begins_with("plan_"): # plan_look_beds_baths_storeys_garage_size_way
		var b := what.split("_"); var q := Plans.ask(); q.look = b[1]; q.beds = int(b[2]); q.baths = int(b[3]); q.storeys = int(b[4]); q.garage = b[5]; q.size = int(b[6]); return Plans.make(q, b[7])
	if what.begins_with("style_"): # a small home in one style, for the pictures in a brief
		var q := Homes.make("unit"); for k in ["living", "bed", "kitchen"]: Auto.new(q, k, what.trim_prefix("style_"), 0.75, 4).furnish()
		return q
	var h := Demo.room(); var r: Dictionary = h.storeys[0].rooms[0]; var st: Dictionary = h.storeys[0]; h.items = h.items.filter(func(i): return i.key in ["sofa_curve"]); var w: Dictionary = r.finish.walls
	match what:
		"walls":
			h.items = []; w.all = {"f": "p_fern", "at": 1.0, "low": {"f": "satin", "c": "#4d5b52", "m": "shaker"}}; w["back"] = {"f": "p_botanic", "at": 1.1, "rail": "classic", "low": {"f": "satin", "c": "#e8e2d4", "m": "batten"}}; w["right"] = {"f": "satin", "c": "#2c3a44", "m": "picture"}; w["left"] = {"f": "p_kowhai", "at": 0.9, "low": {"f": "satin", "c": "#f2f0ea", "m": "raised"}}
		"walls2":
			h.items = []; w.all = {"f": "p_fans"}; w["back"] = {"f": "satin", "c": "#6f7f72", "m": "grid"}; w["right"] = {"f": "paint", "c": "#e8dfd0", "at": 1.3, "low": {"f": "satin", "c": "#a5694a", "m": "flute"}}; w["left"] = {"f": "p_ogee", "at": 0.9, "rail": "none", "low": {"f": "paint", "c": "#b8703c"}}
		"open":
			h.items = []; st.openings = []; var n := 0
			for q in [["back", 0.95, "sash", {}], ["back", 2.6, "casement", {"frame": "#f2f0ea"}], ["back", 4.5, "french", {"frame": "#2f4038", "metal": "#b08d57"}], ["back", 6.3, "awning", {}], ["right", 2.9, "steel", {}], ["front", 3.6, "bifold", {"w": 4.8}], ["left", 1.4, "picture", {}], ["left", 4.2, "slider", {}]]:
				var o := {"id": "o%d" % n, "wall": q[0], "at": q[1], "type": q[2]}; n += 1; o.merge(Joinery.OPEN[q[2]]); o.merge(q[3], true); st.openings.append(o)
		"doors", "doors2":
			h.items = []; var n := 0; var a := ["flush", "shaker", "three", "four", "six"] if what == "doors" else ["groove", "half", "glazed", "pair", "barn"]; st.openings = st.openings.filter(func(o): return o.wall != "back")
			for m in a: st.openings.append({"id": "d%d" % n, "wall": "back", "at": 0.75 + n * 1.42, "w": 1.3 if m == "pair" else 0.82, "h": 2.05, "sill": 0.0, "type": "door", "model": m, "swing": 1, "frame": ["#f2f0ea", "#2f4038", "#6b4a30", "#e4dccb", "#1f1f1f"][n], "metal": "#b08d57"}); n += 1
		"cabs":
			h.items = []; st.openings = st.openings.filter(func(o): return o.wall != "back"); _it(h, "cab_low", -2.3, 0, 2.9, 180, {"w": 2.4, "front": "slat"}); _it(h, "cab_wall", -2.3, 1.5, 2.9, 180, {"w": 2.4}); _it(h, "bookcase", 0.1, 0, 2.9, 180, {"w": 2.2}); _it(h, "cab_tall", 2.3, 0, 2.9, 180, {"w": 1.9})
			_it(h, "seat", 3.6, 0, 0.6, -90, {"w": 2.0, "knob": "knob", "metal": "#b08d57"}); _it(h, "shelves", 3.6, 1.2, 0.6, -90, {}); _it(h, "cab_low", 3.6, 0, -1.4, -90, {"w": 1.6, "h": 0.85, "lay": "mixed", "knob": "bar", "fin": {"f": "v_walnut"}, "top": {"f": "marblefloor"}, "metal": "#b08d57"})
		"books": # the camera looks at the back wall
			h.items = []; st.openings = st.openings.filter(func(o): return o.wall != "back"); _it(h, "bookcase", -2.2, 0, 2.9, 180, {"w": 2.4}); _it(h, "shelf_tall", -0.2, 0, 2.7, 180); _it(h, "shelf_tower", 0.75, 0, 2.6, 180); _it(h, "shelves", 2.3, 1.4, 2.9, 180, {"w": 1.6}); _it(h, "board_scandi", 2.3, 0, 2.55, 180); _it(h, "books", -0.6, 0.0, 1.2, 180, {"w": 0.6, "loose": true})
		"books2":
			h.items = []; st.openings = st.openings.filter(func(o): return o.wall != "back"); _it(h, "shelf_ladder", -2.3, 0, 2.55, 180); _it(h, "shelf_steel", -0.6, 0, 2.6, 180); _it(h, "media_walnut", 0.7, 0, 2.6, 180); _it(h, "shelf_brass", 0.7, 1.4, 2.9, 180); _it(h, "shelf_halo", 1.6, 1.3, 2.9, 180); _it(h, "cab_low", 2.7, 0, 2.9, 180, {"w": 1.6, "h": 0.8, "lay": "open"})
		"colours":
			h.items = []; _it(h, "lamp_tripod", -2.6, 0, 1.6, 180, {"tint3": "#c8553d", "tint2": "#1f4a48"}); _it(h, "table_tray", -1.0, 0, 0.6, 180, {"tint": "#2f4a7a"}); _it(h, "plant_pot_a", 0.4, 0, 1.6, 180, {"tint": "#d9a441"}); _it(h, "vase_drop", -1.0, 0.45, 0.6, 180, {"tint": "#a8693f"}); _it(h, "sofa_dune", 2.0, 0, 1.8, 180, {"tint": "#5f7a5a", "s": 0.7}); _it(h, "pend_drum", 0.3, 2.75, 0.8, 0, {"tint3": "#3b8c5a", "lamp": {"on": true, "k": 5500}}); _it(h, "chair_dansk", 3.0, 0, 0.0, 120, {"tint": "#d8432f"})
		"thin": # leaves, wires and frames, where dots of light can show
			h.items = []; st.openings = st.openings.filter(func(o): return o.wall != "back"); w.all = {"f": "ribbed", "c": "#7a7a3f"}; _it(h, "plant_pot_a", 1.6, 0, 2.2, 180); _it(h, "mir_deco", 0.7, 1.7, 2.9, 180); _it(h, "shelf_halo", 0.0, 1.7, 2.9, 180); _it(h, "shelf_brass", -0.9, 1.7, 2.9, 180); _it(h, "lamp_tripod", -1.6, 0, 2.2, 180); _it(h, "wall_pic", 1.5, 2.1, 2.9, 180); _it(h, "wall_pic", -0.4, 2.2, 2.9, 180); _it(h, "shelf_ladder", -2.6, 0, 2.5, 180); _it(h, "plant_anthurium", 0.6, 0, 2.0, 180)
		"lights":
			h.items = []; st.openings = st.openings.filter(func(o): return o.wall != "back"); _it(h, "downlight", 0, 2.75, 1.2, 0, {"w": 3.6, "d": 1.4}); _it(h, "track", -2.4, 2.75, 1.4, 0, {}); _it(h, "pend_linear", 0.0, 2.75, 1.0, 0, {}); _it(h, "pend_opal", 2.2, 2.75, 1.0, 0, {"w": 1.0}); _it(h, "flush", -1.2, 2.75, -0.4, 0, {})
			_it(h, "wall_updown", -3.0, 1.6, 2.9, 180); _it(h, "wall_opal", 0.8, 1.6, 2.9, 180); _it(h, "wall_pic", -1.2, 2.0, 2.9, 180); _it(h, "pend_drum", 3.0, 2.75, -1.2, 0)
	return h

static func whole(name: String) -> Dictionary: # whole, whole_hip, whole_flat, whole_mono
	var h := Demo.whole() if name.ends_with("full") else House.whole(); var k := name.get_slice("_", 1) if "_" in name else ""
	if k in Roof.KINDS: h.exterior.roof = k; h.exterior.erase("pitch")
	return h
