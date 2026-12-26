class_name Craft
## Things made to measure instead of modelled: curtains, wall panels, throws. w and h are saved with the piece.
## place: drop: stands against a wall. set: what a new one starts as. lim: how far each size may go. lum: brightness of each bulb.
static var INFO := OWN.merged(Bath.INFO)
const OWN := {
	"curtain": {"name": "Curtain", "kind": "made", "place": "drop", "icon": "blinds", "price": 95, "set": {"w": 0.9, "h": 2.6, "tint": "#efe9dd"}, "lim": {"w": [0.4, 4.0], "h": [0.8, 2.72]}},
	"sheer": {"name": "Sheer curtain", "kind": "made", "place": "drop", "icon": "blinds", "price": 60, "set": {"w": 0.9, "h": 2.6, "tint": "#efe9dd"}, "lim": {"w": [0.4, 4.0], "h": [0.8, 2.72]}},
	"panel": {"name": "Wall panel", "kind": "made", "place": "drop", "icon": "grid-2x2", "price": 145, "set": {"w": 1.6, "h": 2.2, "fin": {"f": "ribbed", "c": "#d6c4a6"}}, "lim": {"w": [0.4, 4.0], "h": [0.8, 2.72]}},
	"arch": {"name": "Arched wall panel", "kind": "made", "place": "drop", "icon": "shapes", "price": 165, "set": {"w": 1.6, "h": 2.2, "fin": {"f": "ribbed", "c": "#d6c4a6"}}, "lim": {"w": [0.4, 2.8], "h": [1.4, 2.72]}},
	"cab_low": {"name": "Low cabinet", "kind": "joinery", "place": "drop", "icon": "archive", "price": 620, "set": {"w": 2.0, "h": 0.55, "d": 0.42, "front": "flat", "lay": "doors", "knob": "none", "metal": "#2a2826", "fin": {"f": "v_oak"}, "top": {"f": "v_oak"}}, "lim": {"w": [0.4, 5.0], "h": [0.3, 1.2], "d": [0.28, 0.7]}},
	"cab_tall": {"name": "Tall cupboards", "kind": "joinery", "place": "drop", "icon": "archive", "price": 980, "set": {"w": 1.8, "h": 2.75, "d": 0.5, "front": "shaker", "lay": "doors", "knob": "bar", "metal": "#2a2826", "fin": {"f": "satin", "c": "#e4dccb"}}, "lim": {"w": [0.4, 5.0], "h": [1.4, 2.75], "d": [0.28, 0.7]}},
	"cab_wall": {"name": "Wall cupboards", "kind": "joinery", "place": "wall", "icon": "archive", "price": 480, "set": {"w": 1.8, "h": 0.42, "d": 0.34, "front": "flat", "lay": "doors", "knob": "none", "metal": "#2a2826", "fin": {"f": "v_oak"}}, "lim": {"w": [0.4, 5.0], "h": [0.25, 1.2], "d": [0.2, 0.5]}},
	"bookcase": {"name": "Built-in bookcase", "kind": "joinery", "place": "drop", "icon": "archive", "price": 1100, "set": {"w": 1.8, "h": 2.75, "d": 0.36, "front": "shaker", "lay": "doors", "knob": "knob", "metal": "#b08d57", "fin": {"f": "satin", "c": "#4d5b52"}, "top": {"f": "satin", "c": "#4d5b52"}}, "lim": {"w": [0.4, 5.0], "h": [1.2, 2.75], "d": [0.24, 0.6]}},
	"shelves": {"name": "Floating shelves", "kind": "joinery", "place": "wall", "icon": "archive", "price": 180, "set": {"w": 1.4, "h": 0.75, "d": 0.24, "fin": {"f": "v_oak"}}, "lim": {"w": [0.3, 4.0], "h": [0.04, 2.0], "d": [0.12, 0.45]}},
	"seat": {"name": "Window seat", "kind": "joinery", "place": "drop", "icon": "archive", "price": 760, "set": {"w": 1.6, "h": 0.46, "d": 0.52, "front": "shaker", "lay": "drawers", "knob": "none", "metal": "#2a2826", "fin": {"f": "satin", "c": "#e4dccb"}, "tint": "#c9bda8"}, "lim": {"w": [0.6, 5.0], "h": [0.35, 0.6], "d": [0.38, 0.8]}},
	"books": {"name": "Row of books", "kind": "decor", "place": "top", "icon": "library", "price": 180, "set": {"w": 0.5, "h": 0.3, "d": 0.19, "mix": "mixed", "seed": 1, "loose": false}, "lim": {"w": [0.05, 1.6], "h": [0.12, 0.34], "d": [0.08, 0.26]}},
	"downlight": {"name": "Downlights", "kind": "light", "place": "ceil", "icon": "lamp-ceiling", "price": 45, "lum": 520.0, "down": true, "set": {"w": 0.1, "d": 0.1, "metal": "#f2f0ea"}, "lim": {"w": [0.1, 6.0], "d": [0.1, 5.0]}},
	"track": {"name": "Track lights", "kind": "light", "place": "ceil", "icon": "lamp-ceiling", "price": 240, "lum": 480.0, "down": true, "set": {"w": 1.5, "metal": "#2a2826"}, "lim": {"w": [0.4, 4.0]}},
	"pend_linear": {"name": "Linear pendant", "kind": "light", "place": "ceil", "icon": "lamp-ceiling", "price": 520, "lum": 420.0, "down": true, "set": {"w": 1.3, "h": 1.1, "metal": "#2a2826"}, "lim": {"w": [0.5, 2.6], "h": [0.2, 2.0]}},
	"pend_opal": {"name": "Opal globes", "kind": "light", "place": "ceil", "icon": "lamp-ceiling", "price": 260, "lum": 700.0, "set": {"w": 0.1, "h": 1.1, "d": 0.24, "metal": "#b08d57"}, "lim": {"w": [0.1, 2.4], "h": [0.3, 2.0], "d": [0.12, 0.5]}},
	"flush": {"name": "Flush disc", "kind": "light", "place": "ceil", "icon": "lamp-ceiling", "price": 190, "lum": 1700.0, "set": {"d": 0.4, "metal": "#b08d57"}, "lim": {"d": [0.2, 0.9]}},
	"wall_updown": {"name": "Up and down wall light", "kind": "light", "place": "wall", "icon": "lamp", "price": 140, "lum": 380.0, "down": true, "set": {"metal": "#2a2826"}},
	"wall_opal": {"name": "Opal wall light", "kind": "light", "place": "wall", "icon": "lamp", "price": 160, "lum": 550.0, "set": {"d": 0.16, "metal": "#b08d57"}, "lim": {"d": [0.1, 0.3]}},
	"wall_pic": {"name": "Picture light", "kind": "light", "place": "wall", "icon": "lamp", "price": 120, "lum": 130.0, "down": true, "set": {"w": 0.4, "metal": "#b08d57"}, "lim": {"w": [0.2, 1.0]}},
	"k_base": {"name": "Cupboards and worktop", "kind": "kitchen", "place": "drop", "icon": "cooking-pot", "price": 1, "set": {"w": 2.4, "h": 0.9, "d": 0.6, "units": [{"k": "doors", "w": 0.6}, {"k": "sink", "w": 0.6}, {"k": "dish_in", "w": 0.6}, {"k": "drawers", "w": 0.6}], "front": "shaker", "knob": "bar", "metal": "#b08d57", "fin": {"f": "satin", "c": "#ebe6db"}, "top": {"f": "top_calacatta"}, "th": 0.03, "splash": {"f": "top_calacatta"}, "sh": 0.55, "tap": "#b08d57", "tapk": "arc", "app": "steel"}, "lim": {"w": [0.3, 6.5], "h": [0.8, 1.0], "d": [0.35, 0.8], "th": [0.012, 0.1], "sh": [0.0, 1.8]}},
	"k_island": {"name": "Island", "kind": "kitchen", "place": "floor", "icon": "cooking-pot", "price": 1, "set": {"w": 2.4, "h": 0.9, "d": 0.6, "over": 0.3, "falls": true, "units": [{"k": "drawers", "w": 0.8}, {"k": "doors", "w": 0.8}, {"k": "drawers", "w": 0.8}], "front": "shaker", "knob": "bar", "metal": "#b08d57", "fin": {"f": "satin", "c": "#ebe6db"}, "top": {"f": "top_calacatta"}, "th": 0.04, "tap": "#b08d57", "tapk": "arc", "app": "steel"}, "lim": {"w": [0.8, 4.0], "h": [0.8, 1.05], "d": [0.45, 1.1], "over": [0.02, 0.5], "th": [0.012, 0.1]}},
	"k_tall": {"name": "Tall units", "kind": "kitchen", "place": "drop", "icon": "refrigerator", "price": 1, "set": {"w": 1.54, "h": 2.35, "d": 0.6, "units": [{"k": "fridge", "w": 0.94}, {"k": "tower", "w": 0.6}], "front": "shaker", "knob": "bar", "metal": "#b08d57", "fin": {"f": "satin", "c": "#ebe6db"}, "app": "steel"}, "lim": {"w": [0.6, 5.0], "h": [1.95, 2.75], "d": [0.5, 0.75]}},
	"k_wall": {"name": "Wall units", "kind": "kitchen", "place": "wall", "icon": "panels-top-left", "price": 1, "lum": 150.0, "down": true, "set": {"w": 2.4, "h": 0.9, "d": 0.34, "units": [{"k": "doors", "w": 0.8}, {"k": "hood", "w": 0.8}, {"k": "doors", "w": 0.8}], "led": true, "front": "shaker", "knob": "bar", "metal": "#b08d57", "fin": {"f": "satin", "c": "#ebe6db"}, "app": "steel"}, "lim": {"w": [0.3, 6.5], "h": [0.3, 1.3], "d": [0.25, 0.45]}}}
const FRONTS := {"flat": "Plain", "shaker": "Shaker", "groove": "Grooved", "slat": "Slatted"}
const LAYS := {"doors": "Doors", "drawers": "Drawers", "mixed": "Both", "open": "Open"}
const KNOBS := {"none": "None", "bar": "Bars", "knob": "Knobs", "lip": "Edge pulls"}
static func price(it: Dictionary) -> float: # what one costs at its size, in New Zealand dollars
	var i: Dictionary = INFO[it.key]; var s: Dictionary = i.set
	if i.kind == "kitchen": return Kitchen.price(it.merged(s))
	if i.has("lum"): return i.price * maxi(1, bulbs(it).size()) if it.key in ["downlight", "pend_opal"] else i.price * lerpf(0.5, 1.0, minf(3.0, it.get("w", 1.0) / s.get("w", 1.0)))
	return i.price * maxf(0.3, float(it.get("w", 1.0))) * (0.4 + 0.6 * float(it.get("h", 1.0)) / float(s.get("h", 1.0)))
static func same(a: Dictionary, b: Dictionary) -> bool: # nothing that needs building again
	for k in INFO[b.key].set.keys() + ["key", "rod", "tint"]: if a.get(k) != b.get(k) and House.words(a.get(k)) != House.words(b.get(k)): return false
	return true
static func make(it: Dictionary, holes := []) -> Array:
	it = it.merged(INFO[it.key].set)
	if INFO[it.key].kind == "kitchen": return Kitchen.make(it, holes)
	if Bath.INFO.has(it.key): return Bath.craft(it)
	if INFO[it.key].has("lum"): return _fitting(it)
	match it.key:
		"curtain", "sheer": return _curtain(it)
		"panel", "arch": return _panel(it)
		"books": return Shelf.books(it)
		_: return _joinery(it)

static func _pack(b: Buf, mat: Material, avg: Color, through := 0.0) -> Dictionary: return {"mesh": b.mesh(), "mat": mat, "surf": b.surf(avg, through)}

static func _curtain(it: Dictionary) -> Array:
	var sheer: bool = it.key == "sheer"; var w: float = it.get("w", 0.9); var h: float = it.get("h", 2.55); var b := Buf.new(); var full: float = 2.0 if sheer else 2.3; var folds := maxi(3, roundi(w / (0.085 if sheer else 0.115))); var nx := folds * 10; var ny := 14; var depth := 0.030 if sheer else 0.047; var r := RandomNumberGenerator.new(); r.seed = hash(it.get("id", 0)); var ph := r.randf() * TAU
	for j in ny + 1:
		var y := h * (1.0 - float(j) / ny); var loose := float(j) / ny
		for i in nx + 1:
			var s := float(i) / nx; var a := s * folds * TAU; var wob := sin(s * 9.0 + ph) * 0.35 + sin(s * 23.0 + ph * 2.0) * 0.2; var k := depth * lerpf(0.75, 1.15, loose) * (1.0 + 0.25 * sin(s * 17.0 + ph + loose * 1.3)); var x := (s - 0.5) * w + sin(a * 2.0) * w / folds * 0.10 * loose + sin(s * 11.0 + ph) * 0.012 * loose; var z := 0.07 + sin(a + wob * loose) * k
			b.p.append(Vector3(x, y, z)); b.uv.append(Vector2(s * w * full, y))
	for j in ny: for i in nx: var q := j * (nx + 1) + i; b.i.append_array([q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2])
	b.n.resize(b.p.size())
	for k in range(0, b.i.size(), 3): var n := (b.p[b.i[k + 1]] - b.p[b.i[k]]).cross(b.p[b.i[k + 2]] - b.p[b.i[k]]); for e in 3: b.n[b.i[k + e]] += n
	for k in b.n.size(): b.n[k] = b.n[k].normalized(); var t := Vector3.UP.cross(b.n[k]).normalized(); b.t.append_array([t.x, t.y, t.z, 1.0])
	var c := Color(it.get("tint", "#efe9dd")); var m := ShaderMaterial.new(); m.shader = load("res://src/fx/sheer.gdshader") if sheer else load("res://src/fx/drape.gdshader"); m.set_shader_parameter("weave", Cat.pic("res://assets/surf/linen_a.webp")); m.set_shader_parameter("weave_n", Cat.pic("res://assets/surf/linen_n.webp")); m.set_shader_parameter("col", c); var l := c.srgb_to_linear()
	var rod := Buf.new(); var rl := w * 0.5 + 0.06; rod.box(Transform3D(Basis.IDENTITY, Vector3(0, h, 0.07)), Vector3(-rl, 0.0, -0.012), Vector3(rl, 0.024, 0.012), "xXyYzZ", 0.3)
	return [_pack(b, m, Color(l.r * 0.8, l.g * 0.8, l.b * 0.8) if not sheer else Color(l.r, l.g, l.b), 0.58 if sheer else 0.0), _pack(rod, Cat.surface({"f": "satin", "c": it.get("rod", "#2a2826")}), Color(0.03, 0.03, 0.03))]

static func _panel(it: Dictionary) -> Array:
	var w: float = it.get("w", 1.6); var h: float = it.get("h", 2.2); var fin: Dictionary = it.get("fin", {"f": "ribbed", "c": "#d9c7a8"}); var b := Buf.new(); var d := 0.03
	if it.key == "panel": b.box(Transform3D(Basis.IDENTITY, Vector3(-w * 0.5, 0, 0)), Vector3.ZERO, Vector3(w, h, d), "xXyYZ", 0.08)
	else:
		var R := w * 0.5; var xs := Buf.lines(0, w, [], 0.03); var rows := 28
		for x in xs: for j in rows + 1: var y: float = (h - R + sqrt(maxf(0.0, R * R - (x - R) * (x - R)))) * j / rows; b.p.append(Vector3(x - R, y, d)); b.n.append(Vector3.BACK); b.t.append_array([1.0, 0.0, 0.0, 1.0]); b.uv.append(Vector2(x, y))
		for i in xs.size() - 1: for j in rows: var q := i * (rows + 1) + j; var e := q + rows + 1; b.i.append_array([q, e, e + 1, q, e + 1, q + 1])
		var seg := 48; var last := Vector2(R, 0); var pts := [Vector2(R, 0)]
		for k in seg + 1: var a := PI * k / seg; pts.append(Vector2(cos(a) * R, h - R + sin(a) * R))
		pts.append(Vector2(-R, 0))
		for k in pts.size() - 1: var p: Vector2 = pts[k]; var q: Vector2 = pts[k + 1]; var n2 := Vector2(q.y - p.y, p.x - q.x).normalized(); var o := b.p.size(); for v in [Vector3(p.x, p.y, 0), Vector3(q.x, q.y, 0), Vector3(q.x, q.y, d), Vector3(p.x, p.y, d)]: b.p.append(v); b.n.append(Vector3(n2.x, n2.y, 0)); b.t.append_array([0.0, 0.0, 1.0, 1.0]); b.uv.append(Vector2(v.z, p.distance_to(Vector2(v.x, v.y)))); 
		for k in pts.size() - 1: var o := b.p.size() - (pts.size() - 1 - k) * 4; b.i.append_array([o, o + 1, o + 2, o, o + 2, o + 3])
	return [_pack(b, Cat.surface(fin), Cat.average(fin))]


# ---- cupboards and shelves. The back is at z = 0, the middle at x = 0.
static func _joinery(it: Dictionary) -> Array:
	var w: float = it.w; var h: float = it.h; var d: float = it.d; var x0 := -w * 0.5; var x1 := w * 0.5; var one := Transform3D.IDENTITY; var fb := Buf.new(); var tb := Buf.new(); var hb := Buf.new(); var dark := Buf.new(); var soft := Buf.new(); var th := 0.022
	match it.key:
		"shelves":
			var n := maxi(1, 1 + roundi((h - 0.04) / 0.36)); for k in n: var y := (h - 0.036) * k / maxi(1, n - 1); fb.box(one, Vector3(x0, y, 0), Vector3(x1, y + 0.036, d), "xXyYZ", 0.10)
		"cab_wall": _bay(it, fb, hb, dark, Rect2(x0, 0, w, h), d, it.lay, true)
		"seat":
			dark.box(one, Vector3(x0 + 0.02, 0, 0), Vector3(x1 - 0.02, 0.07, d - 0.05), "Z", 0.2); _bay(it, fb, hb, dark, Rect2(x0, 0.07, w, h - 0.10 - 0.07), d, it.lay, false); fb.box(one, Vector3(x0, h - 0.10, 0), Vector3(x1, h - 0.075, d + 0.012), "xXyYZ", 0.1)
			var n := maxi(1, roundi(w / 1.1)); for k in n: _pad(soft, Vector3(x0 + w * k / n + 0.004, h - 0.075, 0.012), Vector3(w / n - 0.008, 0.085, d - 0.008))
		"bookcase":
			var low := minf(0.72, h * 0.34); dark.box(one, Vector3(x0 + 0.02, 0, 0), Vector3(x1 - 0.02, 0.08, d - 0.03), "Z", 0.2); _bay(it, fb, hb, dark, Rect2(x0, 0.08, w, low - 0.08), d + 0.05, it.lay, false); tb.box(one, Vector3(x0 - 0.0, low, 0), Vector3(x1, low + 0.03, d + 0.065), "xXyYZ", 0.1); _bay(it, fb, hb, dark, Rect2(x0, low + 0.03, w, h - low - 0.03 - 0.05), d, "open", true); fb.box(one, Vector3(x0 - 0.0, h - 0.05, 0), Vector3(x1, h, d + 0.02), "xXyYZ", 0.1)
		_:
			var tall: bool = it.key == "cab_tall"; var foot := 0.08 if tall else 0.055; var top := 0.0 if tall else 0.028; dark.box(one, Vector3(x0 + 0.02, 0, 0), Vector3(x1 - 0.02, foot, d - 0.05), "xXZ", 0.2); var body := Rect2(x0, foot, w, h - foot - top)
			if tall and h > 2.15: _bay(it, fb, hb, dark, Rect2(x0, foot, w, 1.95 - foot), d, it.lay, true); _bay(it, fb, hb, dark, Rect2(x0, 1.95, w, h - 1.95), d, "open" if it.lay == "open" else "doors", true)
			else: _bay(it, fb, hb, dark, body, d, it.lay, tall)
			if top > 0: tb.box(one, Vector3(x0 - 0.008, h - top, 0), Vector3(x1 + 0.008, h, d + 0.014), "xXyYZ", 0.1)
	var o := [_pack(fb, Cat.surface(it.fin), Cat.average(it.fin))]
	if not tb.empty(): o.append(_pack(tb, Cat.surface(it.get("top", it.fin)), Cat.average(it.get("top", it.fin))))
	if not hb.empty(): var m := {"f": "metal", "c": it.get("metal", "#2a2826")}; o.append(_pack(hb, Cat.surface(m), Cat.average(m)))
	if not dark.empty(): o.append(_pack(dark, Cat.surface({"f": "paint", "c": "#1d1b19"}), Color(0.012, 0.011, 0.01)))
	if not soft.empty(): var c := Color(it.get("tint", "#c9bda8")); var m := ShaderMaterial.new(); m.shader = load("res://src/fx/drape.gdshader"); m.set_shader_parameter("weave", Cat.pic("res://assets/surf/linen_a.webp")); m.set_shader_parameter("weave_n", Cat.pic("res://assets/surf/linen_n.webp")); m.set_shader_parameter("col", c); var l := c.srgb_to_linear(); o.append(_pack(soft, m, Color(l.r * 0.85, l.g * 0.85, l.b * 0.85)))
	return o
## A seat cushion with rounded edges
static func _pad(b: Buf, lo: Vector3, s: Vector3) -> void:
	var r := minf(0.032, s.y * 0.42); var nx := maxi(8, ceili(s.x / 0.09)); var nz := 8; var base := b.p.size(); var xs := [0.0, r * 0.12, r * 0.5, r]; var zs := [0.0, r * 0.12, r * 0.5, r]
	for k in range(1, nx): xs.append(r + (s.x - 2 * r) * k / nx)
	for k in range(1, nz): zs.append(r + (s.z - 2 * r) * k / nz)
	for q in [1.0, 0.5, 0.12, 0.0]: xs.append(s.x - r * q); zs.append(s.z - r * q)
	var f := func(u: float, l: float) -> float: var e := minf(u, l - u); return 0.0 if e >= r else 1.0 - e / r # 0 on the flat, 1 at the edge
	for z in zs:
		for x in xs:
			var a: float = f.call(x, s.x); var c: float = f.call(z, s.z); var e := minf(1.0, sqrt(a * a + c * c)); var y := s.y - r + r * sqrt(maxf(0.0, 1.0 - e * e)) + 0.008 * sin(PI * x / s.x) * sin(PI * z / s.z)
			b.p.append(lo + Vector3(x, y, z)); b.n.append(Vector3((-a if x < s.x * 0.5 else a), sqrt(maxf(0.02, 1.0 - e * e)), (-c if z < s.z * 0.5 else c)).normalized()); b.t.append_array([1.0, 0.0, 0.0, 1.0]); b.uv.append(Vector2(x, z))
	var W := xs.size()
	for j in zs.size() - 1: for i in W - 1: var q := base + j * W + i; b.i.append_array([q + W, q + W + 1, q + 1, q + W, q + 1, q])
	b.box(Transform3D(Basis.IDENTITY, lo), Vector3.ZERO, Vector3(s.x, s.y - r, s.z), "xXyZ", 0.12)
## One stretch of cupboards, drawers or open shelves. r: across and up.
static func _bay(it: Dictionary, b: Buf, hb: Buf, dark: Buf, r: Rect2, d: float, lay: String, tops: bool) -> void:
	var one := Transform3D.IDENTITY; var t := 0.02; var a := r.position; var e := r.end; var n := maxi(1, roundi(r.size.x / (0.52 if lay != "drawers" else 0.8)))
	b.box(one, Vector3(a.x, a.y, 0), Vector3(a.x + t, e.y, d), "xXYZ", 0.12); b.box(one, Vector3(e.x - t, a.y, 0), Vector3(e.x, e.y, d), "xXYZ", 0.12)
	b.box(one, Vector3(a.x + t, a.y, 0), Vector3(e.x - t, a.y + t, d), "yYZ", 0.12); b.box(one, Vector3(a.x + t, e.y - t, 0), Vector3(e.x - t, e.y, d), "yYZ" if tops else "yZ", 0.12)
	if lay == "open":
		b.box(one, Vector3(a.x + t, a.y + t, 0), Vector3(e.x - t, e.y - t, 0.012), "Z", 0.14); var cols := maxi(1, roundi(r.size.x / 0.8)); var rows := maxi(1, roundi(r.size.y / 0.36)); var W := (r.size.x - t) / cols
		for c in range(1, cols): b.box(one, Vector3(a.x + W * c, a.y + t, 0.012), Vector3(a.x + W * c + t, e.y - t, d - 0.004), "xXZ", 0.12)
		for j in range(1, rows): var y := a.y + t * 0.5 + (r.size.y - t) * j / rows - t * 0.5; for c in cols: b.box(one, Vector3(a.x + W * c + t, y, 0.012), Vector3(a.x + W * (c + 1), y + t, d - 0.012), "yYZ", 0.12)
		return
	dark.box(one, Vector3(a.x + t, a.y + t, 0), Vector3(e.x - t, e.y - t, d - 0.001), "Z", 0.3); var gap := 0.0018; var z0 := d + 0.0005; var z1 := d + 0.020; var W := r.size.x / n
	for c in n:
		var drawers := lay == "drawers" or lay == "mixed" and (c % 3 == 1 or n < 3 and c == 0); var rows := maxi(1, roundi(r.size.y / 0.21)) if drawers else 1; var H := r.size.y / rows
		for j in rows:
			var q := Rect2(a.x + W * c + gap, a.y + H * j + gap, W - gap * 2, H - gap * 2); var s := minf(0.062, minf(q.size.x, q.size.y) * 0.24)
			match it.front:
				"shaker": Joinery.leaf(b, one, q, z0, z1, Joinery.cells(q, s, s, s, 1, 1, s), 0.008, false, false, 0.1)
				"groove": Joinery.leaf(b, one, q, z0, z1, Joinery.grooves(q, 0.075, 0.004), 0.004, false, false, 0.12)
				"slat": Joinery.leaf(b, one, q, z0, z1, Joinery.grooves(q, 0.034, 0.012), 0.011, false, false, 0.14)
				_: Joinery.leaf(b, one, q, z0, z1, [], 0.0, false, false, 0.1)
			_pull(it, hb, q, z1, drawers, c % 2 == 1 or c == n - 1 and c > 0 and n % 2 == 1, a.y)
static func _pull(it: Dictionary, h: Buf, q: Rect2, z: float, drawer: bool, left: bool, base: float) -> void:
	var one := Transform3D.IDENTITY; var c := q.get_center(); var x := q.position.x + 0.035 if left else q.end.x - 0.035; var y := q.end.y - 0.05 if base < 0.5 and q.end.y < 1.2 else q.position.y + 0.05 if base > 1.0 else 1.05
	match it.knob:
		"bar":
			if drawer: var l := minf(0.16, q.size.x * 0.3); h.box(one, Vector3(c.x - l * 0.5, q.end.y - 0.045, z + 0.022), Vector3(c.x + l * 0.5, q.end.y - 0.035, z + 0.032), "xXyYzZ", 0.2); for s in [-1, 1]: h.box(one, Vector3(c.x + s * l * 0.4 - 0.004, q.end.y - 0.044, z), Vector3(c.x + s * l * 0.4 + 0.004, q.end.y - 0.036, z + 0.022), "xXyY", 0.2)
			else: var l := minf(0.22, q.size.y * 0.4); var y0 := clampf(y - l * (1.0 if base < 0.5 and q.end.y < 1.2 else 0.0 if base > 1.0 else 0.5), q.position.y + 0.02, q.end.y - l - 0.02); h.box(one, Vector3(x - 0.005, y0, z + 0.022), Vector3(x + 0.005, y0 + l, z + 0.032), "xXyYzZ", 0.2); for s in [0.1, 0.9]: h.box(one, Vector3(x - 0.004, y0 + l * s - 0.004, z), Vector3(x + 0.004, y0 + l * s + 0.004, z + 0.022), "xXyY", 0.2)
		"knob": h.lathe(Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(c.x if drawer else x, q.end.y - 0.05 if drawer else y, z)), [Vector2(0.006, 0), Vector2(0.006, 0.014), Vector2(0.0145, 0.018), Vector2(0.0145, 0.026), Vector2(0.0001, 0.028)], 16)
		"lip": h.box(one, Vector3(c.x - q.size.x * 0.2, q.end.y - 0.004 if base < 1.0 else q.position.y - 0.002, z - 0.018), Vector3(c.x + q.size.x * 0.2, q.end.y + 0.0 if base < 1.0 else q.position.y + 0.002, z + 0.016), "xXyYZ", 0.2)

# ---- light fittings. Ceiling ones hang down from y = 0; wall ones come out from z = 0.
static func _spread(w: float, every: float, least := 1) -> Array: # places along a width, evenly
	var n := maxi(least, 1 + int(w / every + 0.3)) if w > 0.25 else least; var o := []
	for k in n: o.append(0.0 if n == 1 else -w * 0.5 + w * k / (n - 1))
	return o
static func bulbs(it: Dictionary) -> Array:
	if not INFO[it.key].has("lum"): return []
	it = it.merged(INFO[it.key].set); var o := []
	if it.key == "k_wall": return Kitchen.bulbs(it)
	match it.key:
		"downlight": for x in _spread(it.w, 1.15): for z in _spread(it.d, 1.15): o.append({"p": [x, -0.014, z], "r": 0.03, "cone": 0.42, "clear": 0.0})
		"track": for x in _spread(it.w - 0.2, 0.42, 2): o.append({"p": [x, -0.155, 0.068], "r": 0.022, "dir": [0, -0.86, 0.51], "cone": 0.72, "clear": 0.0})
		"pend_linear": for x in _spread(it.w - 0.12, 0.3, 2): o.append({"p": [x, -it.h - 0.05, 0], "r": 0.03, "cone": 0.02, "clear": 0.0})
		"pend_opal": for x in _spread(it.w, 0.42): o.append({"p": [x, -it.h - it.d * 0.5, 0], "r": it.d * 0.45, "clear": it.d * 0.5 + 0.01})
		"flush": o.append({"p": [0, -0.075, 0], "r": it.d * 0.4, "cone": -0.15, "clear": 0.02})
		"wall_updown": o = [{"p": [0, 0.185, 0.085], "r": 0.025, "dir": [0, 1, 0], "cone": 0.60, "clear": 0.0}, {"p": [0, -0.005, 0.085], "r": 0.025, "cone": 0.60, "clear": 0.0}]
		"wall_opal": o.append({"p": [0, 0.05 + it.d * 0.5, 0.075 + it.d * 0.5], "r": it.d * 0.45, "clear": it.d * 0.5 + 0.01})
		"wall_pic": for x in _spread(it.w - 0.06, 0.2, 2): o.append({"p": [x, -0.004, 0.165], "r": 0.015, "dir": [0, -0.88, -0.47], "cone": 0.2, "clear": 0.0})
	return o
static func _rod(b: Buf, p: Vector3, q: Vector3, r: float, seg := 10) -> void: var y := (q - p).normalized(); var x := y.cross(Vector3.FORWARD if absf(y.z) < 0.9 else Vector3.RIGHT).normalized(); var l := p.distance_to(q); b.lathe(Transform3D(Basis(x, y, x.cross(y)), p), [Vector2(0.0001, 0), Vector2(r, 0), Vector2(r, l * 0.5), Vector2(r, l), Vector2(0.0001, l)], seg)
static func _fitting(it: Dictionary) -> Array:
	var b := Buf.new(); var l := Buf.new(); var one := Transform3D.IDENTITY; var k := 1.0; var at := func(x: float, y: float, z: float) -> Transform3D: return Transform3D(Basis.IDENTITY, Vector3(x, y, z))
	match it.key:
		"downlight": k = 5.0; for q in bulbs(it): b.lathe(at.call(q.p[0], 0, q.p[2]), [Vector2(0.037, -0.002), Vector2(0.041, -0.007), Vector2(0.050, -0.006), Vector2(0.052, 0.0)], 28); l.lathe(at.call(q.p[0], 0, q.p[2]), [Vector2(0.0001, -0.003), Vector2(0.038, -0.003)], 28)
		"track":
			k = 5.0; b.box(one, Vector3(-it.w * 0.5, -0.026, -0.018), Vector3(it.w * 0.5, 0, 0.018), "xXyzZ", 0.2)
			for q in bulbs(it): var f := Transform3D(Basis(Vector3.RIGHT, -0.535), Vector3(q.p[0], -0.105, 0.035)); _rod(b, Vector3(q.p[0], -0.02, 0), Vector3(q.p[0], -0.085, 0.018), 0.007); b.lathe(f, [Vector2(0.026, -0.052), Vector2(0.031, -0.056), Vector2(0.031, 0.06), Vector2(0.0001, 0.06)], 22); l.lathe(f, [Vector2(0.0001, -0.050), Vector2(0.027, -0.050)], 22)
		"pend_linear":
			k = 2.2; var W: float = it.w * 0.5; var y: float = -it.h; b.box(one, Vector3(-W, y - 0.034, -0.022), Vector3(W, y, 0.022), "xXYzZ", 0.12); l.box(one, Vector3(-W + 0.004, y - 0.036, -0.018), Vector3(W - 0.004, y - 0.033, 0.018), "xXyzZ", 0.12); b.box(one, Vector3(-W * 0.72, -0.022, -0.03), Vector3(W * 0.72, 0, 0.03), "xXyzZ", 0.2); for s in [-1, 1]: _rod(b, Vector3(s * W * 0.66, -0.02, 0), Vector3(s * W * 0.66, y, 0), 0.0016, 6)
		"pend_opal":
			var R: float = it.d * 0.5; var c := bulbs(it); if c.size() > 1: b.box(one, Vector3(-it.w * 0.5 - 0.06, -0.024, -0.03), Vector3(it.w * 0.5 + 0.06, 0, 0.03), "xXyzZ", 0.2)
			else: b.lathe(one, [Vector2(0.0001, -0.028), Vector2(0.052, -0.026), Vector2(0.055, 0.0)], 24)
			for q in c: _rod(b, Vector3(q.p[0], -0.02, 0), Vector3(q.p[0], -it.h + 0.04, 0), 0.0022, 6); b.lathe(at.call(q.p[0], -it.h, 0), [Vector2(R * 0.34, -R * 0.07), Vector2(R * 0.34, 0.012), Vector2(0.010, 0.03), Vector2(0.008, 0.05), Vector2(0.0001, 0.05)], 20); l.ball(Vector3(q.p[0], -it.h - R, 0), R, 28)
		"flush": var R: float = it.d * 0.5; b.lathe(one, [Vector2(R * 0.9, -0.022), Vector2(R, -0.022), Vector2(R, 0.0)], 40); l.lathe(one, [Vector2(0.0001, -0.062), Vector2(R * 0.5, -0.060), Vector2(R * 0.82, -0.050), Vector2(R * 0.93, -0.035), Vector2(R * 0.95, -0.02)], 40, true)
		"wall_updown": k = 5.0; b.lathe(at.call(0, 0, 0.085), [Vector2(0.033, 0.006), Vector2(0.038, 0.0), Vector2(0.038, 0.09), Vector2(0.038, 0.18), Vector2(0.033, 0.174)], 28); b.box(one, Vector3(-0.024, 0.045, 0), Vector3(0.024, 0.135, 0.05), "xXyY", 0.2); l.lathe(at.call(0, 0.008, 0.085), [Vector2(0.0001, 0), Vector2(0.034, 0)], 28); l.lathe(at.call(0, 0.172, 0.085), [Vector2(0.034, 0), Vector2(0.0001, 0)], 28)
		"wall_opal":
			var R: float = it.d * 0.5; b.lathe(Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(0, 0.0, 0)), [Vector2(0.045, 0), Vector2(0.045, 0.012), Vector2(0.0001, 0.014)], 24); _rod(b, Vector3(0, 0, 0.01), Vector3(0, 0, 0.075 + R), 0.006); _rod(b, Vector3(0, -0.006, 0.075 + R), Vector3(0, 0.045, 0.075 + R), 0.006); b.lathe(at.call(0, 0.036, 0.075 + R), [Vector2(0.0001, 0), Vector2(R * 0.42, 0.0), Vector2(R * 0.45, 0.024)], 20); l.ball(Vector3(0, 0.05 + R, 0.075 + R), R, 28)
		"wall_pic": k = 3.0; var W: float = it.w * 0.5; b.box(one, Vector3(-0.03, 0.02, 0), Vector3(0.03, 0.08, 0.010), "xXyYZ", 0.2); _rod(b, Vector3(0, 0.05, 0.008), Vector3(0, 0.055, 0.16), 0.0045); _rod(b, Vector3(-W, 0.018, 0.165), Vector3(W, 0.018, 0.165), 0.014, 16); _rod(b, Vector3(0, 0.056, 0.16), Vector3(0, 0.02, 0.165), 0.0045); l.box(one, Vector3(-W + 0.01, 0.0025, 0.158), Vector3(W - 0.01, 0.005, 0.172), "xXyzZ", 0.1)
	var m := {"f": "metal", "c": it.get("metal", "#2a2826")} if Color(it.get("metal", "#2a2826")).get_luminance() < 0.75 else {"f": "satin", "c": it.metal}; var g := ShaderMaterial.new(); g.shader = load("res://src/fx/lit.gdshader"); g.set_shader_parameter("bright", k); return [_pack(b, Cat.surface(m), Cat.average(m)), _pack(l, g, Color(0.75, 0.74, 0.72))]
