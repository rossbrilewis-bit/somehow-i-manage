class_name Bath extends Kitchen
## Bathrooms and laundries. Everything stands with its back at z = 0 and its middle at x = 0, like the kitchen runs, and borrows their fronts, taps and basins.
const INFO := {
	"b_vanity": {"name": "Vanity", "kind": "bath", "place": "drop", "icon": "bath", "price": 1290, "set": {"w": 1.2, "h": 0.86, "d": 0.48, "basin": "set", "hung": "yes", "front": "flat", "lay": "drawers", "knob": "none", "metal": "#b08d57", "tapk": "arc", "fin": {"f": "v_oak"}, "top": {"f": "top_calacatta"}}, "lim": {"w": [0.5, 2.6], "h": [0.75, 0.95], "d": [0.38, 0.6]}, "opts": {"basin": ["Basin", {"set": "Set in", "bowl": "Bowl on top", "two": "Two basins", "bowls": "Two bowls"}], "hung": ["Stands", {"yes": "Floating", "no": "On the floor"}], "tapk": ["Tap", {"arc": "Arched", "square": "Square", "pillar": "Bridge"}]}},
	"b_toilet": {"name": "Toilet", "kind": "bath", "place": "drop", "icon": "toilet", "price": 690, "set": {"d": 0.56, "model": "hung", "metal": "#c9c9c6", "fin": {"f": "glaze", "c": "#f4f2ec"}}, "lim": {"d": [0.48, 0.66]}, "opts": {"model": ["Shape", {"hung": "Floating", "tank": "With a cistern"}]}},
	"b_tub": {"name": "Freestanding bath", "kind": "bath", "place": "floor", "icon": "bath", "price": 2690, "set": {"w": 1.7, "h": 0.58, "d": 0.78, "model": "oval", "spout": "yes", "metal": "#b08d57", "fin": {"f": "glaze", "c": "#f4f2ec"}}, "lim": {"w": [1.3, 1.95], "h": [0.48, 0.68], "d": [0.65, 0.95]}, "opts": {"model": ["Shape", {"oval": "Oval", "slip": "High back", "square": "Soft square"}], "spout": ["Tap", {"yes": "Standing tap", "no": "No tap"}]}},
	"b_inset": {"name": "Built-in bath", "kind": "bath", "place": "drop", "icon": "bath", "price": 1190, "set": {"w": 1.7, "h": 0.55, "d": 0.76, "metal": "#c9c9c6", "fin": {"f": "zellige", "c": "#e8e4d8"}}, "lim": {"w": [1.3, 2.4], "h": [0.45, 0.65], "d": [0.68, 1.1]}, "opts": {}},
	"b_shower": {"name": "Walk-in shower", "kind": "bath", "place": "drop", "icon": "shower-head", "price": 1890, "set": {"w": 1.4, "h": 2.05, "d": 0.95, "glass": "left", "head": "arm", "metal": "#b08d57", "fin": {"f": "zellige", "c": "#e8e4d8"}, "top": {"f": "hextile"}}, "lim": {"w": [0.8, 2.6], "h": [1.9, 2.5], "d": [0.75, 1.5]}, "opts": {"glass": ["Glass", {"left": "Left side", "right": "Right side", "both": "Both sides", "front": "All round", "none": "None"}], "head": ["Shower", {"arm": "Rain head", "rail": "On a rail", "two": "Both"}]}},
	"b_rail": {"name": "Heated towel rail", "kind": "bath", "place": "wall", "icon": "shower-head", "price": 390, "set": {"w": 0.55, "h": 0.9, "metal": "#b08d57", "tint": "#e9e2d4", "cloths": "two"}, "lim": {"w": [0.4, 0.9], "h": [0.06, 1.5]}, "opts": {"cloths": ["Towels", {"none": "None", "one": "One", "two": "Two"}]}},
	"b_paper": {"name": "Paper holder", "kind": "bath", "place": "wall", "icon": "toilet", "price": 45, "set": {"metal": "#b08d57", "tint": "#f7f5f0"}, "opts": {}},
	"b_stack": {"name": "Folded towels", "kind": "bath", "place": "top", "icon": "shirt", "price": 60, "set": {"w": 0.36, "h": 0.24, "d": 0.26, "tint": "#e9e2d4"}, "lim": {"w": [0.2, 0.6], "h": [0.06, 0.5], "d": [0.16, 0.4]}},
	"b_bottles": {"name": "Bottles", "kind": "bath", "place": "top", "icon": "droplet", "price": 48, "set": {"w": 0.2, "metal": "#2a2826", "fin": {"f": "glaze", "c": "#6b4527"}}, "lim": {"w": [0.07, 0.4]}, "opts": {}},
	"b_mat": {"name": "Bath mat", "kind": "bath", "place": "floor", "icon": "bath", "price": 55, "set": {"w": 0.8, "d": 0.5, "tint": "#e9e2d4"}, "lim": {"w": [0.5, 1.4], "d": [0.4, 0.9]}},
	"l_washer": {"name": "Washing machine", "kind": "laundry", "place": "drop", "icon": "washing-machine", "price": 1290, "set": {"model": "one", "fin": {"f": "satin", "c": "#f1f0ec"}}, "opts": {"model": ["How many", {"one": "Washer", "side": "Washer and dryer", "stack": "Stacked"}]}},
	"l_iron": {"name": "Drying rack", "kind": "laundry", "place": "floor", "icon": "shirt", "price": 75, "set": {"w": 1.1, "h": 0.95, "metal": "#f2f0ea", "tint": "#cfd8dc"}, "lim": {"w": [0.7, 1.6], "h": [0.8, 1.2]}, "opts": {}},
	"bunk": {"name": "Bunk beds", "kind": "bed", "place": "drop", "icon": "bed-double", "price": 640, "set": {"w": 2.06, "h": 1.72, "d": 1.0, "ladder": "right", "fin": {"f": "v_pale"}, "tint": "#dfe5e3"}, "lim": {"w": [1.8, 2.2], "h": [1.5, 1.9], "d": [0.9, 1.2]}, "opts": {"ladder": ["Ladder", {"left": "Left", "right": "Right"}]}},
	"pool": {"name": "Pool table", "kind": "tech", "place": "floor", "icon": "circle-dot", "price": 2100, "set": {"w": 2.5, "h": 0.82, "d": 1.4, "legs": "square", "fin": {"f": "v_walnut"}, "tint": "#2f6b4f", "metal": "#b08d57"}, "lim": {"w": [2.0, 2.8], "h": [0.78, 0.86], "d": [1.1, 1.55]}, "opts": {"legs": ["Legs", {"square": "Square", "slab": "Solid ends"}]}}}

static func craft(item: Dictionary) -> Array: var k := Bath.new(); return k._all(item)
func _all(item: Dictionary) -> Array:
	it = item; w = float(it.get("w", 0.6)); h = float(it.get("h", 0.85)); d = float(it.get("d", 0.6)); x0 = -w * 0.5; x1 = w * 0.5
	match it.key:
		"b_vanity": _vanity()
		"b_toilet": _toilet()
		"b_tub": _tub()
		"b_inset": _inset()
		"b_shower": _shower()
		"b_rail": _rail()
		"b_paper": _paper()
		"b_stack": _stack()
		"b_bottles": _bottles()
		"b_mat": _mat()
		"l_washer": _laundry()
		"l_iron": _airer()
		"bunk": _bunk()
		"pool": _pool()
	var m: String = it.get("metal", "#c9c9c6"); var tone := {"f": "metal", "c": m} if Color(m).get_luminance() < 0.75 else {"f": "satin", "c": m}
	var fins := {"fin": it.get("fin", {"f": "paint"}), "top": it.get("top", {"f": "paint"}), "hand": tone, "tap": tone, "dark": {"f": "paint", "c": "#1d1b19"}, "steel": {"f": "metal", "c": "#8f9091"}, "app": {"steel": {"f": "metal", "c": "#8c8d8f"}, "black": {"f": "metal", "c": "#3a3a3c"}, "white": {"f": "satin", "c": "#f1f0ec"}}[it.get("app", "white")] if it.key != "l_washer" else it.fin, "black": {"f": "glaze", "c": "#0c0c0d"}, "china": {"f": "glaze", "c": "#f4f2ec"}, "drum": {"f": "metal", "c": "#6f7174"}, "mark": {"f": "satin", "c": "#b9bbbc"}, "red": {"f": "glaze", "c": "#a5281f"}, "blue": {"f": "glaze", "c": "#1f3f7d"}, "gold": {"f": "glaze", "c": "#d9a21f"}, "linen": {"f": "paint", "c": "#f3f1ea"}, "label": {"f": "satin", "c": "#ece6d8"}, "roll": {"f": "paint", "c": it.get("tint", "#f7f5f0")}}
	var o := []
	for k in s:
		var q: Buf = s[k]
		if q.empty(): continue
		if it.key == "b_tub": for i in q.p.size(): q.p[i].z += 0.0
		match k:
			"see": o.append({"mesh": q.mesh(), "mat": Shell.glass_mat(), "see": true, "buf": q})
			"cloth": o.append(Craft._pack(q, Cat.cloth(it.tint), Color(it.tint)))
			_: o.append(Craft._pack(q, Cat.surface(fins[k]), Cat.average(fins[k])).merged({"k": k}))
	return o

func _vanity() -> void:
	var hung: bool = it.hung == "yes"; var y0 := h - 0.5 if hung else 0.08; var top := h - 0.03; var two: bool = it.basin in ["two", "bowls"] and w >= 1.1; var bowl: bool = it.basin in ["bowl", "bowls"]; var n := 2 if two else 1; var f := b("fin"); var cut := []
	f.box(ONE, Vector3(x0, y0, 0), Vector3(x0 + 0.018, top, d + 0.02), "xXyZ", 0.1); f.box(ONE, Vector3(x1 - 0.018, y0, 0), Vector3(x1, top, d + 0.02), "xXyZ", 0.1); f.box(ONE, Vector3(x0 + 0.018, y0, 0), Vector3(x1 - 0.018, y0 + 0.018, d), "yZ", 0.1); b("dark").box(ONE, Vector3(x0 + 0.018, y0 + 0.018, 0), Vector3(x1 - 0.018, top, d - 0.001), "Z", 0.2)
	if not hung: b("dark").box(ONE, Vector3(x0 + 0.02, 0, 0.02), Vector3(x1 - 0.02, y0, d - 0.05), "xXZ", 0.2)
	var W := (w - 0.036) / maxi(1, roundi(w / 0.62)); var H := top - y0; keeps = "sink" if it.lay == "doors" else "drawer_cloth"
	for i in maxi(1, roundi(w / 0.62)):
		var x := x0 + 0.018 + W * i
		match it.lay:
			"doors": _doors(x, y0, W, H, 0.4)
			"open": f.box(ONE, Vector3(x, y0 + H * 0.5 - 0.009, 0), Vector3(x + W, y0 + H * 0.5 + 0.009, d + 0.018), "yYZ", 0.1); b("dark").i.clear()
			_: _front(x, y0, W, H * 0.5, true); _front(x, y0 + H * 0.5, W, H * 0.5, true)
	var each := w / n; var bw := clampf(each - 0.16, 0.34, 0.54); var bd := minf(d - 0.17, 0.34); var zc := 0.125 + bd * 0.5
	if not bowl: for i in n: var c := x0 + each * (i + 0.5); var r := Rect2(c - bw * 0.5, zc - bd * 0.5, bw, bd); cut.append(r); _bowl("china", Vector3(c, top, zc), bw * 0.5 + 0.007, bd * 0.5 + 0.007, 0.13, 0.06)
	_slab(x0 - 0.004, x1 + 0.004, 0.0, d + 0.03, top, h, cut, false)
	for i in n:
		var c := x0 + each * (i + 0.5)
		if bowl:
			var o := []; var R := minf(0.2, bd * 0.56); for q in [[0.0, 0.55], [0.012, 0.66], [0.05, 0.84], [0.10, 0.96], [0.128, 1.0], [0.132, 0.985]]: o.append(Form.ring(Vector3(c, h + q[0], zc + 0.02), R * q[1], R * q[1], R * q[1] - 0.002, 9, 1))
			Form.loft(b("china"), o, Vector3(c, h + 0.1, zc), false, true); o = []; for q in [[0.132, 0.985], [0.128, 0.965], [0.09, 0.90], [0.045, 0.74], [0.018, 0.45], [0.012, 0.14]]: o.append(Form.ring(Vector3(c, h + q[0], zc + 0.02), R * q[1], R * q[1], R * q[1] - 0.002, 9, 1))
			Form.loft(b("china"), o, Vector3(c, h + 5, zc), true); b("steel").lathe(Transform3D(Basis.IDENTITY, Vector3(c, h + 0.0125, zc + 0.02)), [Vector2(0.024, 0), Vector2(0.021, 0.003), Vector2(0.0001, 0.003)], 20); _mixer(Vector3(c, h, 0.055), 0.24)
		else: _mixer(Vector3(c, h, 0.06), 0.11)
## A basin tap: smaller than a kitchen one
func _mixer(p: Vector3, up: float) -> void:
	var t := b("tap"); t.lathe(Transform3D(Basis.IDENTITY, p), [Vector2(0.024, 0), Vector2(0.024, 0.005), Vector2(0.0205, 0.008), Vector2(0.0001, 0.008)], 24)
	match str(it.get("tapk", "arc")):
		"square": Form.soft(t, ONE, p + Vector3(-0.016, 0, -0.016), p + Vector3(0.016, up, 0.016), 0.002, "xXyYzZ", 0.1); Form.soft(t, ONE, p + Vector3(-0.016, up - 0.018, 0.0), p + Vector3(0.016, up, 0.135), 0.002, "xXyYzZ", 0.1); Form.soft(t, ONE, p + Vector3(-0.006, up + 0.004, -0.014), p + Vector3(0.006, up + 0.012, 0.055), 0.002, "xXyYzZ", 0.1)
		"pillar":
			for x in [-0.1, 0.1]: t.lathe(Transform3D(Basis.IDENTITY, p + Vector3(x, 0, 0)), [Vector2(0.022, 0), Vector2(0.022, 0.005), Vector2(0.012, 0.012), Vector2(0.010, 0.04), Vector2(0.014, 0.046), Vector2(0.0001, 0.052)], 20, true); for a in [0.0, PI * 0.5]: Form.tube(t, [p + Vector3(x - cos(a) * 0.026, 0.056, -sin(a) * 0.026), p + Vector3(x + cos(a) * 0.026, 0.056, sin(a) * 0.026)], 0.0045, 8)
			_neck(p, up * 0.7 + 0.03, 0.06, 0.02, 0.009)
		_: t.lathe(Transform3D(Basis.IDENTITY, p), [Vector2(0.017, 0.0), Vector2(0.017, 0.055), Vector2(0.011, 0.062)], 22); _neck(p + Vector3(0, 0.05, 0), up * 0.72, 0.058, 0.015, 0.0095); Form.tube(t, [p + Vector3(0.013, 0.034, 0), p + Vector3(0.032, 0.036, 0)], 0.008); Form.tube(t, [p + Vector3(0.031, 0.036, 0), p + Vector3(0.036, 0.085, 0)], 0.0035, 10)
## A ring round a toilet bowl: flat at the wall, round at the front. half: half its width, z0 to z1: how deep
func _egg(y: float, half: float, z0: float, z1: float, n := 44) -> PackedVector3Array:
	var o := PackedVector3Array(); var c := z1 - half * 1.18; if c < z0 + 0.02: c = z0 + 0.02
	for k in n: # the back is a soft square, the front half an ellipse
		var a := TAU * k / n; var x := cos(a); var z := sin(a)
		if z >= 0: o.append(Vector3(x * half, y, c + z * (z1 - c)))
		else: o.append(Vector3(signf(x) * pow(absf(x), 0.35) * half, y, c + signf(z) * pow(absf(z), 0.45) * (c - z0)))
	return o
func _toilet() -> void:
	var f := b("fin"); var tank: bool = it.model == "tank"; var back := 0.17 if tank else 0.0; var front := d + (0.1 if tank else 0.0); var rim := 0.40; var o := []
	if tank: for q in [[0.0, 0.115, 0.10, -0.10], [0.012, 0.118, 0.10, -0.095], [0.14, 0.120, 0.10, -0.09], [0.26, 0.145, 0.08, -0.05], [0.34, 0.172, 0.06, -0.012], [rim - 0.01, 0.180, 0.05, -0.004], [rim, 0.176, 0.05, -0.008]]: o.append(_egg(q[0], q[1], q[2], front + q[3]))
	else: for q in [[0.085, 0.10, 0.0, -0.26], [0.10, 0.125, 0.0, -0.20], [0.16, 0.150, 0.0, -0.11], [0.25, 0.170, 0.0, -0.045], [0.33, 0.179, 0.0, -0.012], [rim - 0.01, 0.180, 0.0, -0.004], [rim, 0.176, 0.0, -0.008]]: o.append(_egg(q[0], q[1], q[2], front + q[3]))
	Form.loft(f, o, Vector3(0, 0.27, back + 0.2), false, true); if not tank: Form.loft(f, [_egg(0.085, 0.10, 0.0, front - 0.26), _egg(0.085, 0.05, 0.03, front - 0.32)], Vector3(0, -5, 0.2), true)
	for q in [[rim + 0.003, rim + 0.016, 0.0], [rim + 0.019, rim + 0.040, 0.002]]: # the seat and the lid
		var a := back + 0.055; o = []; for z in [[q[0], 0.004], [q[0] + 0.003, 0.0], [q[1] - 0.005, 0.0], [q[1] - 0.001, 0.004], [q[1], 0.010]]: o.append(_egg(z[0], 0.183 - z[1] - q[2], a + z[1], front + 0.004 - z[1] - q[2]))
		Form.loft(b("china") if it.fin.f != "glaze" else f, o, Vector3(0, (q[0] + q[1]) * 0.5, back + 0.25), false, true); Form.loft(f, [o[-1], _egg(q[1] + 0.0003, 0.160, a + 0.022, front - 0.020), _egg(q[1] + 0.0004, 0.10, a + 0.08, front - 0.09), _egg(q[1] + 0.0004, 0.03, a + 0.15, front - 0.19)], Vector3(0, 9, 0.3), true)
	for x in [-0.075, 0.075]: Form.tube(b("steel"), [Vector3(x - 0.02, rim + 0.02, back + 0.045), Vector3(x + 0.02, rim + 0.02, back + 0.045)], 0.010, 12)
	if tank:
		Form.soft(f, ONE, Vector3(-0.185, rim - 0.01, 0.004), Vector3(0.185, 0.80, back), 0.025, "xXyzZ", 0.08); Form.soft(f, ONE, Vector3(-0.192, 0.80, 0.0), Vector3(0.192, 0.832, back + 0.008), 0.010, "xXyYzZ", 0.08); b("hand").lathe(Transform3D(Basis.IDENTITY, Vector3(0, 0.832, back * 0.5)), [Vector2(0.026, 0), Vector2(0.024, 0.004), Vector2(0.0001, 0.005)], 24)
	else: Form.soft(b("hand"), ONE, Vector3(-0.115, 0.98, 0), Vector3(0.115, 1.13, 0.010), 0.003, "xXyYZ", 0.1); for x in [-0.045, 0.05]: b("hand").lathe(Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(x, 1.055, 0.010)), [Vector2(0.034 if x < 0 else 0.024, 0), Vector2(0.032 if x < 0 else 0.022, 0.003), Vector2(0.0001, 0.0035)], 28)
func _tub() -> void:
	var hx := w * 0.5; var hz := d * 0.5; var slip: bool = it.model == "slip"; var sq: bool = it.model == "square"; var o := []
	var hoop := func(y: float, a: float, c: float) -> PackedVector3Array:
		var r := Form.ring(Vector3(0, y, 0), a, c, minf(a, c) * (0.45 if sq else 0.985), 12, 7)
		if not sq: for i in r.size(): var k := i * TAU / r.size(); var v := Vector2(r[i].x / a, r[i].z / c); var l := pow(pow(absf(v.x), 2.35) + pow(absf(v.y), 2.35), 1.0 / 2.35); r[i].x = v.x / l * a; r[i].z = v.y / l * c # rounder than a race track
		if slip: for i in r.size(): r[i].y += pow(maxf(0.0, r[i].x / a * 0.5 + 0.5), 2.2) * 0.17 * clampf(y / h, 0.0, 1.0) ** 2
		return r
	for q in [[0.0, 0.80, 0.72], [0.008, 0.815, 0.735], [0.10, 0.85, 0.79], [0.25, 0.895, 0.86], [0.40, 0.94, 0.93], [h - 0.03, 0.985, 0.98], [h - 0.008, 1.0, 1.0], [h, 0.992, 0.985]]: o.append(hoop.call(q[0], hx * q[1], hz * q[2]))
	Form.loft(b("fin"), o, Vector3(0, h * 0.5, 0), false, true); o = []
	for q in [[h, 0.992, 0.985], [h, 0.968, 0.935], [h - 0.012, 0.952, 0.902], [h - 0.12, 0.915, 0.84], [h - 0.28, 0.85, 0.75], [h - 0.38, 0.77, 0.63], [h - 0.415, 0.64, 0.46], [h - 0.42, 0.3, 0.2]]: o.append(hoop.call(q[0], hx * q[1], hz * q[2]))
	Form.loft(b("china"), o, Vector3(0, 9, 0), true); b("hand").lathe(Transform3D(Basis.IDENTITY, Vector3(-hx * 0.42, h - 0.4185, 0)), [Vector2(0.032, 0), Vector2(0.028, 0.003), Vector2(0.0001, 0.003)], 24)
	if it.spout == "yes":
		var t := b("tap"); var p := Vector3(-hx * 0.25, 0, -hz - 0.10); t.lathe(Transform3D(Basis.IDENTITY, p), [Vector2(0.045, 0), Vector2(0.045, 0.008), Vector2(0.0001, 0.009)], 28); Form.tube(t, [p, p + Vector3(0, 0.45, 0), p + Vector3(0, 0.86, 0)], 0.016, 18); var c := []; for k in 9: var a := PI * 0.5 * k / 8; c.append(p + Vector3(0, 0.86 + sin(a) * 0.05, 0.05 - cos(a) * 0.05))
		c.append(p + Vector3(0, 0.91, 0.22)); c.append(p + Vector3(0, 0.90, 0.24)); c.append(p + Vector3(0, 0.875, 0.245)); Form.tube(t, c, 0.014, 16); Form.tube(t, [p + Vector3(-0.05, 0.74, 0), p + Vector3(0.05, 0.74, 0)], 0.017, 16)
		for x in [-0.055, 0.055]: t.lathe(Transform3D(Basis(Vector3.BACK, -PI / 2 * signf(x)), p + Vector3(x, 0.74, 0)), [Vector2(0.021, 0), Vector2(0.021, 0.026), Vector2(0.0001, 0.028)], 20)
		Form.tube(t, [p + Vector3(0.05, 0.60, 0.03), p + Vector3(0.05, 0.80, 0.045)], 0.010, 14); Form.tube(t, [p + Vector3(0, 0.70, 0.0), p + Vector3(0.05, 0.70, 0.036)], 0.006, 8)
func _inset() -> void:
	var top := h; var f := b("fin"); var c := Vector3(0, top, d * 0.5); var hx := w * 0.5 - 0.055; var hz := d * 0.5 - 0.055; var W := b("china")
	f.box(ONE, Vector3(x0, 0, 0), Vector3(x1, top - 0.02, d), "xXZ", 0.09); Form.soft(W, ONE, Vector3(x0 - 0.004, top - 0.02, 0), Vector3(x1 + 0.004, top + 0.008, d + 0.01), 0.006, "xXyZ", 0.1)
	var o := []; for q in [[0.008, x1 + 0.004, d * 0.5 + 0.004, 0.012], [0.008, hx + 0.012, hz + 0.012, 0.13], [0.004, hx, hz, 0.12], [-0.10, hx - 0.025, hz - 0.022, 0.12], [-0.28, hx - 0.07, hz - 0.055, 0.12], [-0.37, hx - 0.13, hz - 0.10, 0.12], [-0.395, hx - 0.22, hz - 0.17, 0.10]]: o.append(Form.ring(c + Vector3(0, q[0], 0), q[1], q[2], q[3], 7, 8))
	Form.loft(W, o, c + Vector3.UP * 9, true); b("hand").lathe(Transform3D(Basis.IDENTITY, c + Vector3(x0 * 0.5, -0.394, 0)), [Vector2(0.032, 0), Vector2(0.028, 0.003), Vector2(0.0001, 0.003)], 24)
	var t := b("tap"); var p := Vector3(x0 * 0.45, top + 0.25, 0); var back := Basis(Vector3.RIGHT, PI / 2)
	t.lathe(Transform3D(back, p), [Vector2(0.032, 0), Vector2(0.032, 0.006), Vector2(0.0001, 0.007)], 24); Form.tube(t, [p, p + Vector3(0, 0, 0.17), p + Vector3(0, -0.008, 0.185), p + Vector3(0, -0.03, 0.19)], 0.014, 16); for x in [-0.12, 0.12]: t.lathe(Transform3D(back, p + Vector3(x, 0, 0)), [Vector2(0.028, 0), Vector2(0.028, 0.006), Vector2(0.018, 0.008), Vector2(0.018, 0.045), Vector2(0.0001, 0.047)], 24)
func _shower() -> void:
	var tile := b("fin"); var fl := b("top"); var t := b("tap"); var back := Basis(Vector3.RIGHT, PI / 2); tile.box(ONE, Vector3(x0, 0, 0), Vector3(x1, h + 0.3 if h < 2.4 else h, 0.012), "xXYZ", 0.09)
	fl.box(ONE, Vector3(x0, 0, 0.012), Vector3(x1, 0.016, d), "xXYZ", 0.09); b("hand").box(ONE, Vector3(-0.25, 0.016, 0.05), Vector3(0.25, 0.0185, 0.11), "xXzZY", 0.1); b("dark").box(ONE, Vector3(-0.235, 0.0186, 0.062), Vector3(0.235, 0.0188, 0.098), "Y", 0.1)
	if it.head in ["arm", "two"]:
		var y := minf(h + 0.08, 2.2); t.lathe(Transform3D(back, Vector3(0, y, 0.012)), [Vector2(0.03, 0), Vector2(0.03, 0.006), Vector2(0.0001, 0.007)], 24); Form.tube(t, [Vector3(0, y, 0.012), Vector3(0, y, 0.33), Vector3(0, y - 0.006, 0.352), Vector3(0, y - 0.025, 0.36), Vector3(0, y - 0.05, 0.36)], 0.011, 16)
		t.lathe(Transform3D(Basis.IDENTITY, Vector3(0, y - 0.066, 0.36)), [Vector2(0.0001, 0.0), Vector2(0.118, 0.0), Vector2(0.12, 0.002), Vector2(0.12, 0.007), Vector2(0.03, 0.012), Vector2(0.018, 0.022), Vector2(0.0001, 0.022)], 40)
	if it.head in ["rail", "two"]:
		var x := 0.0 if it.head == "rail" else 0.24; Form.tube(t, [Vector3(x, 1.15, 0.06), Vector3(x, 1.85, 0.06)], 0.010, 16); for y in [1.18, 1.82]: Form.tube(t, [Vector3(x, y, 0.012), Vector3(x, y, 0.06)], 0.008, 12)
		Form.tube(t, [Vector3(x, 1.68, 0.06), Vector3(x, 1.69, 0.10)], 0.013, 12); Form.tube(t, [Vector3(x, 1.56, 0.105), Vector3(x, 1.74, 0.135), Vector3(x, 1.77, 0.15)], 0.0115, 14); t.lathe(Transform3D(Basis(Vector3.RIGHT, -PI * 0.36), Vector3(x, 1.775, 0.15)), [Vector2(0.0001, -0.014), Vector2(0.052, -0.014), Vector2(0.054, -0.008), Vector2(0.02, 0.012), Vector2(0.0001, 0.014)], 28)
		var hose := []; for k in 19: var a := k / 18.0; hose.append(Vector3(x - 0.13 * sin(PI * a) * (1 - a * 0.4) - a * (x if it.head == "two" else 0.0), lerpf(1.56, 1.04, a) - 0.34 * sin(PI * a), 0.105 - 0.055 * a))
		Form.tube(b("steel"), hose, 0.006, 10)
	Form.soft(t, ONE, Vector3(-0.055, 0.98, 0.012), Vector3(0.055, 1.2, 0.019), 0.003, "xXyYZ", 0.1); for y in [1.045, 1.135]: t.lathe(Transform3D(back, Vector3(0, y, 0.019)), [Vector2(0.024, 0), Vector2(0.024, 0.034), Vector2(0.0001, 0.036)], 26)
	var g := func(a: Vector3, e: Vector3) -> void: # one sheet of glass with its thin rail
		var u := (e - a).normalized(); var L := a.distance_to(e); b("see").sheet(a, u, Vector3.UP, PackedFloat32Array([0, L]), PackedFloat32Array([0, h - 0.016])); var up := Vector3(0, h - 0.016, 0); var e1 := 0.006
		for z in [[a, a + up], [e, e + up], [a + up, e + up], [a, e]]: Form.tube(b("hand"), [z[0], z[1]], e1, 8)
	var z0 := 0.012; var y := 0.016; var L := Vector3(x0 + 0.008, y, z0); var R := Vector3(x1 - 0.008, y, z0); var out := Vector3(0, 0, d - z0 - 0.008)
	if it.glass in ["left", "both", "front"]: g.call(L, L + out)
	if it.glass in ["right", "both", "front"]: g.call(R + out, R)
	if it.glass == "front": g.call(L + out, L + out + Vector3(w * 0.48, 0, 0)); g.call(L + out + Vector3(w * 0.485, 0, 0.012), R + out + Vector3(0, 0, 0.012)); Form.tube(b("hand"), [L + out + Vector3(w * 0.54, 0.85, 0.05), L + out + Vector3(w * 0.54, 1.25, 0.05)], 0.008, 12); for v in [0.88, 1.22]: Form.tube(b("hand"), [L + out + Vector3(w * 0.54, v, 0.012), L + out + Vector3(w * 0.54, v, 0.05)], 0.006, 10)
## A towel folded over a bar, hanging a little unevenly. y: the bar, z: how far out
func _towel(x: float, W: float, y: float, z: float, front: float, back: float) -> void:
	var c := b("cloth"); var nx := maxi(10, ceili(W / 0.025)); var way := []; var t := 0.011; var r := 0.017
	for k in 9: way.append([Vector2(z - r, y - back + back * k / 9.0), back - back * k / 9.0])
	for k in 9: var a := PI * k / 8; way.append([Vector2(z - cos(a) * r, y + sin(a) * r), 0.0])
	for k in 12: way.append([Vector2(z + r, y - front * (k + 1) / 12.0), front * (k + 1) / 12.0])
	for side in 2: # the outside, and the inside a towel's thickness further in
		var base := c.p.size(); var run := 0.0
		for j in way.size():
			var q: Vector2 = way[j][0]; var p0: Vector2 = way[maxi(0, j - 1)][0]; var p1: Vector2 = way[mini(way.size() - 1, j + 1)][0]; var dir := (p1 - p0).normalized(); var m := Vector2(-dir.y, dir.x); if side == 1: q -= m * t; m = -m
			if j > 0: run += (way[j][0] as Vector2).distance_to(way[j - 1][0])
			for i in nx + 1: var u := float(i) / nx; var wob: float = 0.010 * way[j][1] / 0.4 * sin(u * TAU * 1.5 + 0.7) * (1.0 if q.x > z else -0.35); var s0 := 0.0; c.p.append(Vector3(x - W * 0.5 + W * u, q.y, q.x + wob)); c.n.append(Vector3(-cos(u * TAU * 1.5 + 0.7) * 0.15 * way[j][1] * m.x, m.y, m.x).normalized()); c.t.append_array([1.0, 0.0, 0.0, 1.0]); c.uv.append(Vector2(W * u, run))
		for j in way.size() - 1: for i in nx: var q := base + j * (nx + 1) + i; var e := q + nx + 1; c.i.append_array([q, e, e + 1, q, e + 1, q + 1] if side == 0 else [q, e + 1, e, q, q + 1, e + 1])
	var n := (nx + 1) * way.size(); var b0 := c.p.size() - n * 2 # close the edges
	for j in way.size() - 1: for q in [[0, true], [nx, false]]: var a: int = b0 + j * (nx + 1) + int(q[0]); var e := a + nx + 1; c.i.append_array([a, e, e + n, a, e + n, a + n] if not q[1] else [a, e + n, e, a, a + n, e + n])
	for j in [0, way.size() - 1]: for i in nx: var a: int = b0 + j * (nx + 1) + i; c.i.append_array([a, a + n, a + n + 1, a, a + n + 1, a + 1] if j > 0 else [a, a + n + 1, a + n, a, a + 1, a + n + 1])
func _rail() -> void:
	var t := b("hand"); var z := 0.085
	if h < 0.2: Form.tube(t, [Vector3(x0, 0.03, z), Vector3(x1, 0.03, z)], 0.009, 16); for x in [x0 + 0.02, x1 - 0.02]: Form.tube(t, [Vector3(x, 0.03, 0), Vector3(x, 0.03, z)], 0.008, 12)
	else:
		for x in [x0, x1]: Form.tube(t, [Vector3(x, 0, z), Vector3(x, h, z)], 0.0125, 16); for y in [0.08, h - 0.08]: Form.tube(t, [Vector3(x, y, 0), Vector3(x, y, z)], 0.008, 12)
		var n := maxi(2, roundi(h / 0.13)); for k in n: var y := 0.045 + (h - 0.09) * k / (n - 1); Form.tube(t, [Vector3(x0, y, z), Vector3(x1, y, z)], 0.008, 14)
	if it.cloths == "none": return
	var top := 0.03 if h < 0.2 else h - 0.045; var two: bool = it.cloths == "two"; var W := w * (0.42 if two else 0.7)
	_towel(-w * 0.235 if two else 0.0, W, top, z, 0.46, 0.42); if two: _towel(w * 0.235, W, top, z, 0.40, 0.45)
func _paper() -> void:
	var t := b("hand"); t.lathe(Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(-0.075, 0, 0)), [Vector2(0.022, 0), Vector2(0.022, 0.006), Vector2(0.0001, 0.007)], 22); Form.tube(t, [Vector3(-0.075, 0, 0), Vector3(-0.075, 0, 0.055), Vector3(-0.07, 0, 0.066), Vector3(-0.058, 0, 0.07), Vector3(0.07, 0, 0.07)], 0.007, 12)
	b("roll").lathe(Transform3D(Basis(Vector3.BACK, -PI / 2), Vector3(-0.05, -0.012, 0.07)), [Vector2(0.021, 0), Vector2(0.054, 0.0), Vector2(0.055, 0.001), Vector2(0.055, 0.099), Vector2(0.054, 0.1), Vector2(0.021, 0.1), Vector2(0.021, 0.0)], 32); b("roll").box(ONE, Vector3(-0.05, -0.13, 0.1238), Vector3(0.05, -0.012, 0.1250), "xXyzZ", 0.04)
func _stack() -> void:
	var n := maxi(1, roundi(h / 0.06)); var H := h / n; var c := b("cloth")
	for k in n: var r := float(posmod(k * 7919, 13)) / 13.0 - 0.5; var W := w * (1.0 - 0.05 * absf(r)); for j in 2: Form.soft(c, Transform3D(Basis(Vector3.UP, r * 0.05), Vector3(r * 0.012, H * k + H * 0.5 * j, 0)), Vector3(-W * 0.5, 0.0005, -d * 0.5), Vector3(W * 0.5, H * 0.5 - 0.0005, d * 0.5 - j * 0.004), H * 0.24, "xXyYzZ", 0.05)
func _bottles() -> void:
	var n := maxi(1, roundi(w / 0.085))
	for k in n:
		var x := (k - (n - 1) * 0.5) * 0.082; var H: float = [0.155, 0.13, 0.17, 0.14][k % 4]; var R := 0.031; var o := Transform3D(Basis.IDENTITY, Vector3(x, 0, 0.012 * sin(k * 2.1)))
		b("fin").lathe(o, [Vector2(0.0001, 0), Vector2(R - 0.003, 0), Vector2(R, 0.004), Vector2(R, H - 0.02), Vector2(R * 0.86, H - 0.006), Vector2(0.013, H), Vector2(0.013, H + 0.008)], 30); b("label").lathe(o, [Vector2(R + 0.0004, H * 0.22), Vector2(R + 0.0004, H * 0.68)], 30)
		var q := o.origin + Vector3(0, H + 0.006, 0); b("hand").lathe(Transform3D(Basis.IDENTITY, q), [Vector2(0.0145, 0), Vector2(0.0145, 0.016), Vector2(0.0001, 0.017)], 20); if k % 4 != 1: Form.tube(b("hand"), [q + Vector3(0, 0.016, 0), q + Vector3(0, 0.043, 0)], 0.0035, 10); Form.soft(b("hand"), Transform3D(Basis(Vector3.UP, 0.5 - k), q), Vector3(-0.007, 0.040, -0.008), Vector3(0.007, 0.049, 0.036), 0.003, "xXyYzZ", 0.05)
func _mat() -> void: Form.soft(b("cloth"), ONE, Vector3(x0, 0.0, -d * 0.5), Vector3(x1, 0.016, d * 0.5), 0.007, "xXYzZ", 0.05)
func _laundry() -> void:
	match it.model:
		"side": _drum(-0.302, 0, false); _drum(0.302, 0, true)
		"stack": _drum(0, 0, false); _drum(0, 0.862, true)
		_: _drum(0, 0, false)
func _airer() -> void:
	var t := b("hand"); var D := 0.28; for x in [x0, x1]: for s in [-1, 1]: Form.tube(t, [Vector3(x, 0.008, s * D), Vector3(x, h * 0.93, -s * D * 0.9)], 0.008, 12)
	for s in [-1, 1]: Form.tube(t, [Vector3(x0, 0.008, s * D), Vector3(x1, 0.008, s * D)], 0.008, 12)
	for k in 7: Form.tube(t, [Vector3(x0, h * 0.93, lerpf(-D * 0.9, D * 0.9, k / 6.0)), Vector3(x1, h * 0.93, lerpf(-D * 0.9, D * 0.9, k / 6.0))], 0.004, 10)
	for x in [x0, x1]: Form.tube(t, [Vector3(x, h * 0.93, -D * 0.9), Vector3(x, h * 0.93, D * 0.9)], 0.006, 10)
	_towel(x0 * 0.5, w * 0.4, h * 0.93, -D * 0.6, 0.42, 0.40); _towel(x1 * 0.46, w * 0.38, h * 0.93, D * 0.3, 0.36, 0.45)
## Two beds one above the other: posts, rails, slats, a guard rail and a ladder
func _bunk() -> void:
	var f := b("fin"); var t := 0.06; var y1 := 0.30; var y2 := h - 0.52
	for x in [x0, x1 - t]: for z in [0.0, d - t]: Form.soft(f, ONE, Vector3(x, 0, z), Vector3(x + t, h, z + t), 0.006)
	for y in [y1, y2]:
		for z in [0.012, d - 0.036]: Form.soft(f, ONE, Vector3(x0 + t, y - 0.07, z), Vector3(x1 - t, y + 0.07, z + 0.024), 0.004)
		for x in [x0 + 0.018, x1 - 0.042]: Form.soft(f, ONE, Vector3(x, y - 0.07, t), Vector3(x + 0.024, y + 0.07, d - t), 0.004)
		for k in 9: var x := lerpf(x0 + t + 0.06, x1 - t - 0.06, k / 8.0); f.box(ONE, Vector3(x - 0.045, y - 0.02, 0.036), Vector3(x + 0.045, y, d - 0.036), "yYxX", 0.2)
		Form.soft(b("linen"), ONE, Vector3(x0 + t + 0.01, y, 0.04), Vector3(x1 - t - 0.01, y + 0.15, d - 0.04), 0.045); var side := 1.0 if it.ladder == "right" else -1.0
		Form.soft(b("cloth"), ONE, Vector3(minf(-side * (x1 - 0.62), side * (x1 - t - 0.005)), y + 0.05, 0.036), Vector3(maxf(-side * (x1 - 0.62), side * (x1 - t - 0.005)), y + 0.20, d - 0.036), 0.05)
		Form.soft(b("linen"), ONE, Vector3(minf(-side * (x1 - t - 0.04), -side * (x1 - 0.50)), y + 0.13, d * 0.5 - 0.32), Vector3(maxf(-side * (x1 - t - 0.04), -side * (x1 - 0.50)), y + 0.26, d * 0.5 + 0.32), 0.055)
		for x in [x0 + 0.018, x1 - 0.042]: for k in 2: var yy: float = y + 0.24 + k * 0.13; if yy < h - 0.03: Form.soft(f, ONE, Vector3(x, yy, t), Vector3(x + 0.024, yy + 0.07, d - t), 0.004)
	var lx := x1 - t - 0.46 if it.ladder == "right" else x0 + t + 0.06; var g0 := x0 + t if it.ladder == "right" else lx + 0.40; var g1 := lx if it.ladder == "right" else x1 - t
	for yy in [y2 + 0.24, y2 + 0.38]: Form.soft(f, ONE, Vector3(g0, yy, d - 0.036), Vector3(g1, yy + 0.06, d - 0.012), 0.004); Form.soft(f, ONE, Vector3(x0 + t, yy, 0.012), Vector3(x1 - t, yy + 0.06, 0.036), 0.004)
	for x in [lx, lx + 0.365]: Form.soft(f, ONE, Vector3(x, 0, d - 0.01), Vector3(x + 0.035, h - 0.02, d + 0.03), 0.005)
	for k in 5: var yy := 0.25 + k * (y2 - 0.12) / 4.6; Form.tube(f, [Vector3(lx + 0.03, yy, d + 0.01), Vector3(lx + 0.37, yy, d + 0.01)], 0.015, 14)
## A pool table, its middle at the origin: cloth, cushions, six pockets, and a game just begun
func _pool() -> void:
	var f := b("fin"); var hz := d * 0.5; var r := 0.10; var top := h; var bed := h - 0.035; var c := b("cloth")
	f.box(ONE, Vector3(x0 + 0.06, bed - 0.20, -hz + 0.06), Vector3(x1 - 0.06, bed - 0.03, hz - 0.06), "xXzZy", 0.15); c.box(ONE, Vector3(x0 + r, bed - 0.02, -hz + r), Vector3(x1 - r, bed, hz - r), "Y", 0.12)
	for z in [-hz, hz - r]: for q in [[x0 + 0.13, -0.07], [0.07, x1 - 0.13]]: Form.soft(f, ONE, Vector3(q[0], bed - 0.05, z), Vector3(q[1], top, z + r), 0.012)
	for x in [x0, x1 - r]: Form.soft(f, ONE, Vector3(x, bed - 0.05, -hz + 0.13), Vector3(x + r, top, hz - 0.13), 0.012)
	for s_ in [-1.0, 1.0]:
		for q in [[x0 + 0.17, -0.09], [0.09, x1 - 0.17]]: Form.soft(c, ONE, Vector3(q[0], bed - 0.005, minf(s_ * (hz - r), s_ * (hz - r - 0.045))), Vector3(q[1], top - 0.004, maxf(s_ * (hz - r), s_ * (hz - r - 0.045))), 0.01)
		Form.soft(c, ONE, Vector3(minf(s_ * (x1 - r), s_ * (x1 - r - 0.045)), bed - 0.005, -hz + 0.17), Vector3(maxf(s_ * (x1 - r), s_ * (x1 - r - 0.045)), top - 0.004, hz - 0.17), 0.01)
	for q in [Vector2(x0 + 0.085, -hz + 0.085), Vector2(x0 + 0.085, hz - 0.085), Vector2(x1 - 0.085, -hz + 0.085), Vector2(x1 - 0.085, hz - 0.085), Vector2(0, -hz + 0.06), Vector2(0, hz - 0.06)]:
		var at := Transform3D(Basis.IDENTITY, Vector3(q.x, 0, q.y)); b("dark").lathe(at, [Vector2(0.058, bed - 0.12), Vector2(0.060, top - 0.008), Vector2(0.060, top - 0.006), Vector2(0.052, top - 0.006), Vector2(0.050, bed - 0.10), Vector2(0.0001, bed - 0.115)], 24); b("hand").lathe(at, [Vector2(0.078, bed - 0.05), Vector2(0.080, top - 0.004), Vector2(0.077, top + 0.001), Vector2(0.060, top + 0.001), Vector2(0.058, top - 0.006)], 28)
	if it.legs == "slab": for x in [x0 + 0.30, x1 - 0.42]: Form.soft(f, ONE, Vector3(x, 0, -hz + 0.2), Vector3(x + 0.12, bed - 0.19, hz - 0.2), 0.01)
	else: for x in [x0 + 0.12, x1 - 0.24]: for z in [-hz + 0.12, hz - 0.24]: Form.soft(f, ONE, Vector3(x, 0, z), Vector3(x + 0.12, bed - 0.19, z + 0.12), 0.01)
	var R := 0.0286; var n := 0; var hue := ["red", "gold", "blue", "dark", "china"]
	for k in 5: for j in k + 1: b(hue[(n * 2 + k) % 5] if n != 4 else "dark").ball(Vector3(x1 * 0.5 + k * R * 1.74, bed + R, (j - k * 0.5) * R * 2.02), R, 20); n += 1
	b("china").ball(Vector3(x0 * 0.5, bed + R, 0.06), R, 24)
	for q in [[Vector3(x0 * 0.80, top + 0.012, hz - 0.33), Vector3(x0 * 0.80 + 1.42, top + 0.022, hz - 0.02)]]: Form.tube(b("label"), [q[0], q[0].lerp(q[1], 0.5), q[1]], 0.0085, 12)
