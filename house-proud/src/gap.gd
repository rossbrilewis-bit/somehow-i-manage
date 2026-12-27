class_name Gap extends RefCounted
## What can stand in a wide opening instead of a wall: something to see over, through or past.
const KINDS := {"": "Open", "half": "Half wall", "slats": "Timber slats", "glass": "Steel and glass", "shelf": "Open shelves", "columns": "Columns", "arch": "Arch"}
const SIDES := {"left": "Left", "right": "Right", "both": "Both sides", "mid": "Middle"}
const OWN := {"half": {"f": "paint", "c": "#ece6da"}, "slats": {"f": "v_oak"}, "glass": {"f": "satin", "c": "#1f1f1f"}, "shelf": {"f": "v_oak"}, "columns": {"f": "satin", "c": "#f2f0ea"}, "arch": {"f": "paint", "c": "#ece6da"}}
static func most(o: Dictionary) -> float: return maxf(0.3, float(o.w) - 0.75) if o.w > 1.6 else float(o.w)
static func span(o: Dictionary) -> float: return clampf(float(o.get("span", float(o.w) * 0.5)), 0.2, most(o))
## The stretches that are filled, from the left end of the opening
static func parts(o: Dictionary, W: float) -> Array:
	var s := minf(span(o), W)
	match o.get("side", "left"):
		"right": return [[W - s, W]]
		"both": return [[0.0, s * 0.5], [W - s * 0.5, W]]
		"mid": return [[(W - s) * 0.5, (W + s) * 0.5]]
	return [[0.0, s]]
static func build(sh: Shell, o: Dictionary, fr: Transform3D, R: Rect2, t: float, r: Dictionary) -> void:
	var k: String = o.get("fill", ""); if k == "": return
	var fin: Dictionary = o.get("fin", OWN[k]); var b := Buf.new(); var cap := Buf.new(); var x0 := R.position.x; var W := R.size.x; var H := R.end.y; var turn := -atan2(fr.basis.x.z, fr.basis.x.x); var mid := -t * 0.5
	if k == "arch": _arch(b, fr, R, t); sh.put(b, fin, "gap:" + str(o.id)); return
	if k == "columns":
		var n := clampi(int(o.get("n", 2)), 1, 6)
		for i in n:
			var x := x0 + W * (i + 0.5) / n if n > 2 or n == 1 else x0 + (0.22 if i == 0 else W - 0.22); var c := fr * Vector3(x, 0, mid)
			if o.get("round", true): b.lathe(Transform3D(Basis.IDENTITY, c), [Vector2(0.135, 0), Vector2(0.135, 0.05), Vector2(0.115, 0.08), Vector2(0.095, 0.1), Vector2(0.095, H * 0.5), Vector2(0.088, H - 0.12), Vector2(0.105, H - 0.1), Vector2(0.13, H - 0.05), Vector2(0.13, H)], 28)
			else: b.box(fr, Vector3(x - 0.09, 0, mid - 0.09), Vector3(x + 0.09, H, mid + 0.09), "xXzZ", 0.14)
			sh._block(c + Vector3.UP * H * 0.5, Vector3(0.22, H, 0.22), turn)
		sh.put(b, fin, "gap:" + str(o.id)); return
	for q in parts(o, W):
		var a: float = x0 + q[0]; var e: float = x0 + q[1]; var hi := H; var deep := t
		match k:
			"half":
				hi = clampf(float(o.get("fh", 1.05)), 0.4, H - 0.3); b.box(fr, Vector3(a, 0, -t), Vector3(e, hi, 0), "xXzZ", 0.1); Form.soft(cap, fr, Vector3(a - 0.02, hi, -t - 0.025), Vector3(e + 0.02, hi + 0.032, 0.025), 0.004, "xXyYzZ", 0.12)
			"slats":
				var n := maxi(2, roundi((e - a) / 0.09)); b.box(fr, Vector3(a, 0, mid - 0.045), Vector3(e, 0.03, mid + 0.045), "xXYzZ", 0.12); b.box(fr, Vector3(a, H - 0.03, mid - 0.045), Vector3(e, H, mid + 0.045), "xXyzZ", 0.12)
				for i in n: var x := lerpf(a + 0.016, e - 0.016, i / maxf(1.0, n - 1.0)); b.box(fr, Vector3(x - 0.016, 0.03, mid - 0.04), Vector3(x + 0.016, H - 0.03, mid + 0.04), "xXzZ", 0.16)
				deep = 0.1
			"glass":
				var n := maxi(1, roundi((e - a) / 0.55)); var m := maxi(2, roundi(H / 0.62)); var s := 0.018
				for i in n + 1: var x := lerpf(a + s, e - s, float(i) / n); b.box(fr, Vector3(x - s, 0, mid - 0.025), Vector3(x + s, H, mid + 0.025), "xXzZ", 0.16)
				for j in m + 1: var y := lerpf(s, H - s, float(j) / m); for i in n: var xa := lerpf(a + s, e - s, float(i) / n) + s; var xe := lerpf(a + s, e - s, float(i + 1) / n) - s; b.box(fr, Vector3(xa, y - s, mid - 0.02), Vector3(xe, y + s, mid + 0.02), "yYzZ", 0.16)
				sh._pane(fr, a, 0.0, e, H, mid); deep = 0.06
			"shelf":
				hi = clampf(float(o.get("fh", 2.1)), 0.6, H); if H - hi < 0.12: hi = H
				deep = 0.3; var n := maxi(1, roundi((e - a) / 0.7)); var m := maxi(1, roundi(hi / 0.38)); var s := 0.011
				for i in n + 1: var x := lerpf(a + s, e - s, float(i) / n); b.box(fr, Vector3(x - s, 0, mid - 0.15), Vector3(x + s, hi, mid + 0.15), "xXzZY", 0.14)
				for j in m + 1: var y := lerpf(0.05, hi - s, float(j) / m); for i in n: var xa := lerpf(a + s, e - s, float(i) / n) + s; var xe := lerpf(a + s, e - s, float(i + 1) / n) - s; b.box(fr, Vector3(xa, y - s, mid - 0.148), Vector3(xe, y + s, mid + 0.148), "yYzZ", 0.14)
				_things(sh, o, fr, a, e, hi, n, m, mid)
		sh._block(fr * Vector3((a + e) * 0.5, hi * 0.5, mid), Vector3(e - a, hi, deep), turn)
	sh.put(b, fin, "gap:" + str(o.id)); sh.put(cap, o.get("cap", {"f": "v_oak"}), "gap:" + str(o.id))
## Books, bowls and vases on open shelves, so that they look lived in from both sides
static func _things(sh: Shell, o: Dictionary, fr: Transform3D, a: float, e: float, hi: float, n: int, m: int, mid: float) -> void:
	if o.get("bare", false): return
	var g := RandomNumberGenerator.new(); g.seed = hash(o.id); var bufs := {}; var cols := ["#c9b79c", "#8a4b3a", "#33473f", "#e7e1d4", "#2f3b4a", "#b98a4e"]
	for j in m: for i in n:
		var y := lerpf(0.05, hi - 0.011, float(j) / m) + 0.011; var x := lerpf(a, e, float(i) / n) + 0.05; var end := lerpf(a, e, float(i + 1) / n) - 0.05; var room := (hi - 0.06) / m - 0.05; var kind := g.randi() % 5
		if kind < 2:
			while x < end - 0.05 and g.randf() < 0.93: var w := g.randf_range(0.016, 0.042); var c: String = cols[g.randi() % cols.size()]; bufs.get_or_add(c, Buf.new()).box(fr, Vector3(x, y, mid - g.randf_range(0.07, 0.1)), Vector3(x + w, y + minf(room, g.randf_range(0.17, 0.27)), mid + g.randf_range(0.07, 0.1)), "xXYzZ", 0.2); x += w + 0.002
		elif kind < 4:
			var c: String = cols[g.randi() % cols.size()]; var s := minf(room, g.randf_range(0.14, 0.28)); var v := g.randf_range(0.05, 0.085); var at := fr * Vector3(g.randf_range(x + v, maxf(x + v, end - v)), y, mid); (bufs.get_or_add(c, Buf.new()) as Buf).lathe(Transform3D(Basis.IDENTITY, at), [Vector2(0.0001, 0.001), Vector2(v * 0.6, 0.0), Vector2(v, s * 0.4), Vector2(v * 0.8, s * 0.7), Vector2(v * 0.35, s * 0.86), Vector2(v * 0.42, s), Vector2(v * 0.3, s), Vector2(0.0001, s * 0.8)], 24, true)
	for c in bufs: sh.put(bufs[c], {"f": "satin", "c": c}, "gap:" + str(o.id))
static func _arch(b: Buf, fr: Transform3D, R: Rect2, t: float) -> void: # the wall over a round head
	var W := R.size.x; var H := R.end.y; var rise := minf(W * 0.5, H - 1.75 if H > 2.3 else 0.45); var n := 28; var x0 := R.position.x; var low := H - rise - 0.02
	var head := func(i: int) -> Vector2: var a := PI - PI * i / n; return Vector2(W * 0.5 + cos(a) * W * 0.5, low + sin(a) * rise)
	for s in 2:
		var z := 0.0 if s == 0 else -t; var N := fr.basis.z * (1.0 if s == 0 else -1.0); var at := b.p.size()
		for i in n + 1: var h: Vector2 = head.call(i); for j in 5: var y := lerpf(h.y, H, j / 4.0); b.p.append(fr * Vector3(x0 + h.x, y, z)); b.n.append(N); b.t.append_array([fr.basis.x.x, fr.basis.x.y, fr.basis.x.z, 1.0]); b.uv.append(Vector2(x0 + h.x, y))
		for i in n: for j in 4: var a := at + i * 5 + j; b.i.append_array([a, a + 5, a + 6, a, a + 6, a + 1] if s == 0 else [a, a + 6, a + 5, a, a + 1, a + 6])
	var at := b.p.size()
	for i in n + 1: var h: Vector2 = head.call(i); var a := PI - PI * i / n; var N := fr.basis * Vector3(-cos(a), -sin(a), 0); for j in 4: b.p.append(fr * Vector3(x0 + h.x, h.y, -t * j / 3.0)); b.n.append(N); b.t.append_array([fr.basis.z.x, 0.0, fr.basis.z.z, 1.0]); b.uv.append(Vector2(i * 0.1, t * j / 3.0))
	for i in n: for j in 3: var a := at + i * 4 + j; b.i.append_array([a, a + 1, a + 5, a, a + 5, a + 4])
