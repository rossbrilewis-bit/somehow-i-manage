class_name Blind extends RefCounted
## What hangs in or in front of a window. Blinds and shutters sit in the hole itself and take its size; curtains hang in front.
const FALL := {"1": "Down", "0.55": "Half way", "0.14": "Up"}
const TILT := {"15": "Open", "45": "Half", "78": "Shut"}
const HEAD := {"wave": "Wave", "pinch": "Pinch pleat", "eyelet": "Eyelets", "gather": "Gathered"}
const HEM := {"floor": "To the floor", "pool": "Pools on the floor", "sill": "To the sill"}
const INFO := {
	"drape": {"name": "Heavy drapes", "kind": "blind", "place": "drop", "icon": "blinds", "price": 220, "set": {"w": 1.0, "h": 2.6, "tint": "#93a08d", "rod": "#b08d57", "head": "pinch", "hem": "pool", "tie": "no", "top": "rod"}, "lim": {"w": [0.4, 4.0], "h": [0.8, 2.72]}, "opts": {"head": ["Heading", HEAD], "hem": ["Length", HEM], "tie": ["Tied back", {"no": "No", "left": "To the left", "right": "To the right"}], "top": ["On top", {"rod": "A rail", "pelmet": "A pelmet"}]}},
	"blind_roller": {"name": "Roller blind", "kind": "blind", "place": "wall", "icon": "blinds", "price": 110, "set": {"w": 1.2, "h": 1.4, "tint": "#e9e3d6", "down": "0.55", "cloth": "filter"}, "lim": {"w": [0.3, 6.5], "h": [0.3, 3.4]}, "opts": {"down": ["Position", FALL], "cloth": ["Cloth", {"block": "Blockout", "filter": "Lets light in", "sun": "See-through screen"}]}},
	"blind_roman": {"name": "Roman blind", "kind": "blind", "place": "wall", "icon": "blinds", "price": 190, "set": {"w": 1.2, "h": 1.4, "tint": "#d9cdb8", "down": "0.55", "cloth": "block"}, "lim": {"w": [0.3, 3.2], "h": [0.3, 3.4]}, "opts": {"down": ["Position", FALL], "cloth": ["Cloth", {"block": "Lined", "filter": "Lets light in"}]}},
	"blind_ven": {"name": "Venetian blind", "kind": "blind", "place": "wall", "icon": "blinds", "price": 150, "set": {"w": 1.2, "h": 1.4, "down": "1", "tilt": "15", "slat": "wide", "fin": {"f": "v_oak"}}, "lim": {"w": [0.3, 3.2], "h": [0.3, 3.4]}, "opts": {"down": ["Position", FALL], "tilt": ["Slats", TILT], "slat": ["Width", {"wide": "Wide", "thin": "Narrow"}]}},
	"blind_vert": {"name": "Vertical blind", "kind": "blind", "place": "wall", "icon": "blinds", "price": 170, "set": {"w": 2.4, "h": 2.2, "tint": "#ece7dc", "tilt": "45", "down": "1"}, "lim": {"w": [0.3, 6.5], "h": [0.3, 3.4]}, "opts": {"down": ["Position", {"1": "Across", "0.14": "To one side"}], "tilt": ["Slats", TILT]}},
	"shutters": {"name": "Plantation shutters", "kind": "blind", "place": "wall", "icon": "blinds", "price": 480, "set": {"w": 1.2, "h": 1.4, "tilt": "15", "mid": "yes", "fin": {"f": "satin", "c": "#f2f0ea"}}, "lim": {"w": [0.3, 6.5], "h": [0.3, 3.4]}, "opts": {"tilt": ["Slats", TILT], "mid": ["Middle rail", {"yes": "Yes", "no": "No"}]}}}
const FITTED := ["blind_roller", "blind_roman", "blind_ven", "blind_vert", "shutters"] ## these take the size of their window
const CLOTHS := ["curtain", "sheer", "drape"]
const ALL := ["curtain", "sheer", "drape", "blind_roller", "blind_roman", "blind_ven", "blind_vert", "shutters"]

static func _lit(c: Color) -> Color: var l := c.srgb_to_linear(); return Color(l.r * 0.8, l.g * 0.8, l.b * 0.8)
static func stuff(it: Dictionary, thin: bool) -> ShaderMaterial:
	var m := ShaderMaterial.new(); m.shader = load("res://src/fx/sheer.gdshader") if thin else load("res://src/fx/drape.gdshader"); m.set_shader_parameter("weave", Cat.pic("res://assets/surf/linen_a.webp")); m.set_shader_parameter("weave_n", Cat.pic("res://assets/surf/linen_n.webp")); m.set_shader_parameter("col", Color(it.get("tint", "#efe9dd"))); return m
static func _cloth(b: Buf, it: Dictionary, how: String) -> Dictionary: var through: float = {"block": 0.0, "filter": 0.3, "sun": 0.55}[how]; return Craft._pack(b, stuff(it, how == "sun"), _lit(Color(it.get("tint", "#efe9dd"))), through)
static func _metal(b: Buf, c: String) -> Dictionary: return Craft._pack(b, Cat.surface({"f": "satin", "c": c}), _lit(Color(c)))
static func craft(it: Dictionary) -> Array:
	var w: float = float(it.w) - 0.012; var h: float = float(it.h) - 0.006; var x := w * 0.5; var one := Transform3D.IDENTITY; var b := Buf.new(); var f := Buf.new(); var fall := float(it.get("down", "1")); var y0 := maxf(0.004, h - h * fall)
	match it.key:
		"blind_roller":
			b.sheet(Vector3(-x + 0.012, y0 + 0.02, 0.012), Vector3.RIGHT, Vector3.UP, Buf.lines(0, w - 0.024, [], 0.14), Buf.lines(0, h - 0.03 - y0, [], 0.14)); _roll(b, x - 0.012, h - 0.028, 0.0215)
			f.box(one, Vector3(-x + 0.012, y0, 0.004), Vector3(x - 0.012, y0 + 0.024, 0.019), "xXyYzZ", 0.2)
			for s in [-1.0, 1.0]: f.box(one, Vector3(minf(s * x, s * (x - 0.01)), h - 0.055, -0.024), Vector3(maxf(s * x, s * (x - 0.01)), h, 0.024), "xXyYzZ", 0.2)
			return [_cloth(b, it, it.cloth), _metal(f, "#d9d8d3")]
		"blind_roman": # flat below, gathered in folds above
			var up := h - 0.03; var each := 0.24; var n := maxi(1, roundi(h / each)); var kept := int(roundf(n * (1.0 - fall))); var pts := [Vector2(0.012, y0)]; var flat := up - 0.05 * kept - y0; var m := maxi(1, n - kept)
			for i in m: var y := y0 + flat * (i + 1) / m; pts.append(Vector2(0.012, y - 0.012)); pts.append(Vector2(0.021, y - 0.006)); pts.append(Vector2(0.012, y))
			for i in kept: var y := up - 0.05 * (kept - i); pts.append(Vector2(0.034, y - 0.035)); pts.append(Vector2(0.040, y - 0.022)); pts.append(Vector2(0.030, y + 0.008)); pts.append(Vector2(0.012, y + 0.03))
			pts.append(Vector2(0.012, h)); _run(b, pts, x); f.box(one, Vector3(-x, h - 0.03, -0.022), Vector3(x, h, 0.008), "xXyYzZ", 0.2); return [_cloth(b, it, it.cloth), _metal(f, "#d9d8d3")]
		"blind_ven":
			var s := 0.05 if it.slat == "wide" else 0.026; var step := s * 0.86; var top := h - 0.05; var n := maxi(2, int((top - 0.02) / step)); var a := deg_to_rad(float(it.tilt)); var bottom := top - n * step
			for i in n: # raised, the slats lie on one another under the head rail
				var y := maxf(top - (i + 0.7) * step, y0 + 0.025 + (n - 1 - i) * 0.0045) if fall < 1.0 else top - (i + 0.7) * step; var lying := fall < 1.0 and y > top - (i + 0.7) * step + 0.001
				b.box(Transform3D(Basis(Vector3.RIGHT, 0.0 if lying else a), Vector3(0, y, 0)), Vector3(-x + 0.006, -0.0014, -s * 0.5), Vector3(x - 0.006, 0.0014, s * 0.5), "xXyYzZ", 0.22)
			b.box(one, Vector3(-x, h - 0.05, -0.028), Vector3(x, h, 0.028), "xXyYzZ", 0.22); var low := y0 + 0.004 if fall < 1.0 else maxf(0.004, bottom); b.box(one, Vector3(-x + 0.006, low, -s * 0.5), Vector3(x - 0.006, low + 0.016, s * 0.5), "xXyYzZ", 0.22)
			var cords := maxi(2, roundi(w / 0.6)); for i in cords: var cx := lerpf(-x + 0.12, x - 0.12, i / float(cords - 1)); for z in [-s * 0.52, s * 0.52]: f.box(one, Vector3(cx - 0.0012, low, z - 0.0012), Vector3(cx + 0.0012, top, z + 0.0012), "xXzZ", 0.3)
			return [Craft._pack(b, Cat.surface(it.fin), Cat.average(it.fin)), _metal(f, "#e4e1d8")]
		"blind_vert":
			var n := maxi(3, roundi(w / 0.078)); var a := deg_to_rad(float(it.tilt) if fall > 0.5 else 8.0); var wide := w * fall if fall < 1.0 else w
			for i in n: var cx := -x + 0.03 + (wide - 0.06) * i / (n - 1.0); var u := Vector3(sin(a), 0, cos(a)); b.sheet(Vector3(cx, 0.012, 0) - u * 0.042, u, Vector3.UP, PackedFloat32Array([0, 0.084]), Buf.lines(0, h - 0.052, [], 0.16))
			f.box(one, Vector3(-x, h - 0.04, -0.02), Vector3(x, h, 0.02), "xXyYzZ", 0.2); return [_cloth(b, it, "filter"), _metal(f, "#e9e7e1")]
		"shutters":
			var n := maxi(1, roundi(w / 0.55)); var a := deg_to_rad(float(it.tilt)); var s := 0.048; var gap := 0.003; var z0 := -0.014; var z1 := 0.014
			for i in n:
				var xa := -x + w * i / n + gap; var xe := -x + w * (i + 1) / n - gap; var r := Rect2(xa, 0.004, xe - xa, h - 0.008); var cells := Joinery.cells(r, s, 0.07, 0.09, 1, 2 if it.mid == "yes" and h > 1.0 else 1, 0.06); Joinery.leaf(b, one, r, z0, z1, cells, 0.0, true, true, 0.2)
				for c: Rect2 in cells: var k := maxi(1, roundi(c.size.y / 0.062)); var pitch := c.size.y / k; for j in k: b.box(Transform3D(Basis(Vector3.RIGHT, a), Vector3(c.get_center().x, c.position.y + pitch * (j + 0.5), 0)), Vector3(-c.size.x * 0.5 + 0.001, -0.0045, -0.034), Vector3(c.size.x * 0.5 - 0.001, 0.0045, 0.034), "yYzZ", 0.25)
			return [Craft._pack(b, Cat.surface(it.fin), Cat.average(it.fin))]
	return []
static func _roll(b: Buf, x: float, y: float, r: float) -> void:
	var at := b.p.size(); var xs := Buf.lines(0, x * 2.0, [], 0.16)
	for v in xs: for k in 17: var a := TAU * k / 16.0; b.p.append(Vector3(v - x, y + cos(a) * r, sin(a) * r)); b.n.append(Vector3(0, cos(a), sin(a))); b.t.append_array([1.0, 0.0, 0.0, 1.0]); b.uv.append(Vector2(v, a * r))
	for i in xs.size() - 1: for k in 16: var q := at + i * 17 + k; b.i.append_array([q, q + 1, q + 18, q, q + 18, q + 17])
static func _run(b: Buf, pts: Array, x: float) -> void: # a sheet that follows a line seen from the side: (out from the wall, up)
	var xs := Buf.lines(0, x * 2.0, [], 0.14); var line := []; for i in pts.size() - 1: var n := maxi(1, ceili(pts[i].distance_to(pts[i + 1]) / 0.13)); for k in n: line.append((pts[i] as Vector2).lerp(pts[i + 1], float(k) / n))
	line.append(pts[-1]); var at := b.p.size(); var run := 0.0; var m := line.size()
	for i in m:
		var t: Vector2 = (line[mini(i + 1, m - 1)] - line[maxi(i - 1, 0)]).normalized(); var N := Vector3(0, -t.x, t.y); if i: run += line[i].distance_to(line[i - 1])
		for v in xs: b.p.append(Vector3(v - x, line[i].y, line[i].x)); b.n.append(N); b.t.append_array([1.0, 0.0, 0.0, 1.0]); b.uv.append(Vector2(v, run))
	var w := xs.size(); for i in m - 1: for k in w - 1: var q := at + i * w + k; b.i.append_array([q, q + 1, q + w + 1, q, q + w + 1, q + w])

## A curtain with its rail. Folds, heading and hem as chosen
static func curtain(it: Dictionary) -> Array:
	var sheer: bool = it.key == "sheer"; var heavy: bool = it.key == "drape"; var w: float = it.get("w", 0.9); var h: float = it.get("h", 2.55); var head: String = it.get("head", "wave"); var hem: String = it.get("hem", "floor"); var tie: String = it.get("tie", "no")
	var b := Buf.new(); var each: float = {"wave": 0.115, "pinch": 0.13, "eyelet": 0.17, "gather": 0.062}[head] * (0.74 if sheer else 1.15 if heavy else 1.0); var folds := maxi(3, roundi(w / each)); var nx := folds * 10; var ny := 14 if tie == "no" and hem != "pool" else 22; var depth: float = {"wave": 0.047, "pinch": 0.045, "eyelet": 0.05, "gather": 0.026}[head] * (0.64 if sheer else 1.12 if heavy else 1.0); var full := 2.0 if sheer else 2.3
	var r := RandomNumberGenerator.new(); r.seed = hash(it.get("id", 0)); var ph := r.randf() * TAU; var z0 := 0.07 if not heavy else 0.085; var y0: float = clampf(float(it.get("up", 0.85)), 0.0, h - 0.4) if hem == "sill" else 0.0; var top := h + (0.035 if head == "eyelet" else 0.0); var side := -1.0 if tie == "left" else 1.0
	for j in ny + 1:
		var v := float(j) / ny; var y := lerpf(top, y0, v); var spread := 0.0
		if hem == "pool": var last := 0.12; var q := clampf((v - (1.0 - last)) / last, 0.0, 1.0); y = lerpf(top, 0.0, minf(1.0, v / (1.0 - last))) + 0.012 * q + 0.018 * sin(q * PI); spread = q
		var amp: float = {"wave": lerpf(0.75, 1.15, v), "pinch": lerpf(0.28, 1.2, smoothstep(0.0, 0.3, v)), "eyelet": 1.0, "gather": lerpf(0.6, 1.9, v)}[head]; var tied := 0.0
		if tie != "no": var a := (top - y) / maxf(0.1, top - 1.02); tied = smoothstep(0.0, 1.0, a) if a < 1.0 else lerpf(1.0, 0.72, smoothstep(1.0, 1.7, a))
		for i in nx + 1:
			var s := float(i) / nx; var a := s * folds * TAU; var wob := sin(s * 9.0 + ph) * 0.35 + sin(s * 23.0 + ph * 2.0) * 0.2; if head == "gather": wob = sin(s * 31.0 + ph) * 0.9 + sin(s * 67.0 + ph * 2.0) * 0.6
			var k := depth * amp * (1.0 + 0.25 * sin(s * 17.0 + ph + v * 1.3)); var x := (s - 0.5) * w + sin(a * 2.0) * w / folds * 0.10 * v + sin(s * 11.0 + ph) * 0.012 * v; var f := sin(a + wob * (v if head != "gather" else 1.0)); if head == "pinch": f = signf(f) * pow(absf(f), 0.7)
			if tied > 0.0: x = lerpf(x, side * (w * 0.5 - 0.09) + (s - 0.5) * 0.17, tied); f *= lerpf(1.0, 0.75, tied)
			b.p.append(Vector3(x + spread * sin(s * 13.0 + ph) * 0.03, y, z0 + f * k + spread * (0.03 + 0.05 * absf(sin(s * folds * PI * 0.5 + ph))))); b.uv.append(Vector2(s * w * full, y))
	for j in ny: for i in nx: var q := j * (nx + 1) + i; b.i.append_array([q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2])
	b.n.resize(b.p.size())
	for k in range(0, b.i.size(), 3): var n := (b.p[b.i[k + 1]] - b.p[b.i[k]]).cross(b.p[b.i[k + 2]] - b.p[b.i[k]]); for e in 3: b.n[b.i[k + e]] += n
	for k in b.n.size(): b.n[k] = b.n[k].normalized(); var t := Vector3.UP.cross(b.n[k]).normalized(); b.t.append_array([t.x, t.y, t.z, 1.0])
	var l := Color(it.get("tint", "#efe9dd")).srgb_to_linear(); var rod := Buf.new(); var rl := w * 0.5 + 0.06; var out := [Craft._pack(b, stuff(it, sheer), Color(l.r * 0.8, l.g * 0.8, l.b * 0.8) if not sheer else Color(l.r, l.g, l.b), 0.58 if sheer else 0.0)]; var one := Transform3D.IDENTITY
	if it.get("top", "rod") == "pelmet": var pb := Buf.new(); pb.box(one, Vector3(-rl, h - 0.13, z0 + 0.075), Vector3(rl, h + 0.05, z0 + 0.095), "xXyYzZ", 0.14); pb.box(one, Vector3(-rl, h + 0.032, 0.0), Vector3(rl, h + 0.05, z0 + 0.075), "yY", 0.14); for s in [-1.0, 1.0]: pb.box(one, Vector3(minf(s * rl, s * (rl - 0.018)), h - 0.13, 0.0), Vector3(maxf(s * rl, s * (rl - 0.018)), h + 0.032, z0 + 0.075), "xXy", 0.14); out.append(Craft._pack(pb, stuff(it, false), Color(l.r * 0.8, l.g * 0.8, l.b * 0.8)))
	elif head == "eyelet" or heavy:
		_roll(rod, rl, h + 0.0, 0.013); for v in rod.p.size(): rod.p[v].z += z0
		for s in [-1.0, 1.0]: Form.soft(rod, one, Vector3(s * rl - 0.022, h - 0.022, z0 - 0.022), Vector3(s * rl + 0.022, h + 0.022, z0 + 0.022), 0.014, "xXyYzZ", 0.1); rod.box(one, Vector3(s * (rl - 0.05) - 0.006, h - 0.006, 0.0), Vector3(s * (rl - 0.05) + 0.006, h + 0.006, z0), "xXyY", 0.2)
	else: rod.box(Transform3D(Basis.IDENTITY, Vector3(0, h, z0)), Vector3(-rl, 0.0, -0.012), Vector3(rl, 0.024, 0.012), "xXyYzZ", 0.3)
	if tie != "no": var c := side * (w * 0.5 - 0.09); Form.soft(rod, one, Vector3(c - 0.10, 1.0, z0 - 0.055), Vector3(c + 0.10, 1.045, z0 + 0.06), 0.02, "xXyYzZ", 0.1)
	if rod.p.size(): out.append(Craft._pack(rod, Cat.surface({"f": "satin", "c": it.get("rod", "#2a2826")}), Color(0.03, 0.03, 0.03)))
	return out

## The window nearest to a place in a room: {key, rect, wall}. Blinds fit doors with glass as well
static func near(sh: Shell, at: Vector3, room := "", most := 1e9) -> Dictionary:
	var best := {}; var bd := most
	for w in sh.walls.values():
		if room and w.key.get_slice(":", 1) != room: continue
		for q in w.holes:
			if q.o.type == "door" and q.o.get("model", "") not in ["glazed", "pair", "half"]: continue
			var r: Rect2 = q.rect; var m: Vector3 = w.a + w.u * r.get_center().x + Vector3.UP * r.get_center().y; var v := at - m; var d := Vector3(maxf(0.0, absf(v.dot(w.u)) - r.size.x * 0.5), maxf(0.0, absf(v.y) - r.size.y * 0.5), v.dot(w.n)).length() + v.length() * 0.01
			if d < bd: bd = d; best = {"wall": w, "rect": r, "o": q.o}
	return best
static func fit(it: Dictionary, n: Dictionary) -> void:
	var r: Rect2 = n.rect; var w: Dictionary = n.wall; var low := 0.01 if r.position.y < 0.05 else 0.0; var p: Vector3 = w.a + w.u * r.get_center().x + Vector3.UP * (r.position.y + low); it.w = r.size.x; it.h = r.size.y - low; it.pos = [p.x, p.y, p.z]; it.rot = atan2(w.n.x, w.n.z); it.room = w.key.get_slice(":", 1)
