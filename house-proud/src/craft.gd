class_name Craft
## Things made to measure instead of modelled: curtains, wall panels, throws. w and h are saved with the piece.
const KINDS := {"curtain": "Curtain", "sheer": "Sheer curtain", "panel": "Wall panel", "arch": "Arched wall panel"}
static func make(it: Dictionary) -> Array:
	match it.key:
		"curtain", "sheer": return _curtain(it)
		_: return _panel(it)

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
		var R := w * 0.5; var ins := func(c: Vector2) -> bool: return true; var xs := Buf.lines(0, w, [], 0.03); var top := func(x: float) -> float: return h - R + sqrt(maxf(0.0, R * R - (x - R) * (x - R))); var rows := 28
		for x in xs: for j in rows + 1: var y: float = top.call(x) * j / rows; b.p.append(Vector3(x - R, y, d)); b.n.append(Vector3.BACK); b.t.append_array([1.0, 0.0, 0.0, 1.0]); b.uv.append(Vector2(x, y))
		for i in xs.size() - 1: for j in rows: var q := i * (rows + 1) + j; var e := q + rows + 1; b.i.append_array([q, e, e + 1, q, e + 1, q + 1])
		var seg := 48; var last := Vector2(R, 0); var pts := [Vector2(R, 0)]
		for k in seg + 1: var a := PI * k / seg; pts.append(Vector2(cos(a) * R, h - R + sin(a) * R))
		pts.append(Vector2(-R, 0))
		for k in pts.size() - 1: var p: Vector2 = pts[k]; var q: Vector2 = pts[k + 1]; var n2 := Vector2(q.y - p.y, p.x - q.x).normalized(); var o := b.p.size(); for v in [Vector3(p.x, p.y, 0), Vector3(q.x, q.y, 0), Vector3(q.x, q.y, d), Vector3(p.x, p.y, d)]: b.p.append(v); b.n.append(Vector3(n2.x, n2.y, 0)); b.t.append_array([0.0, 0.0, 1.0, 1.0]); b.uv.append(Vector2(v.z, p.distance_to(Vector2(v.x, v.y)))); 
		for k in pts.size() - 1: var o := b.p.size() - (pts.size() - 1 - k) * 4; b.i.append_array([o, o + 1, o + 2, o, o + 2, o + 3])
	return [_pack(b, Cat.surface(fin), Cat.average(fin))]
