class_name Shelf
## Books, and the places in bookcases, open cabinets and shelves where things can stand.

const MIX := {"mixed": "Mixed", "soft": "Soft neutrals", "bright": "Bright", "dark": "Dark and gold", "earth": "Earthy"}
const INKS := {"mixed": ["#7a2e2a", "#22415c", "#d8cdb4", "#2f5a48", "#c48a3a", "#efe8d8", "#3a3a3d", "#8c5a3c", "#5d7f8c", "#b5543c", "#1f2a33", "#7d8c6a", "#8c3f4a", "#33506e", "#caa9a0"], "soft": ["#e9e1d0", "#d9ccb4", "#f3eee2", "#c9bba4", "#b8b2a4", "#dcd8cf", "#a99c88", "#cfd2cb", "#e4d5c4"], "bright": ["#d8432f", "#f0b429", "#1f7a8c", "#2c5fa8", "#e8e3d6", "#e07a3c", "#3b8c5a", "#d6608a", "#f4efe2", "#22314a"], "dark": ["#28374c", "#5a2626", "#2c463b", "#3d3029", "#5e4128", "#26282e", "#6a2c3c", "#3d4a66"], "earth": ["#8c5a3c", "#a8693f", "#6b4a33", "#c49a6c", "#7a7a52", "#53604a", "#b5543c", "#d9c4a0", "#5a4634"]}

## A row of books: some upright, one leaning, a few lying flat. Their backs face +z.
static func books(it: Dictionary) -> Array:
	var w: float = it.w; var h: float = it.h; var d: float = it.d; var b := Buf.new(); var col := PackedColorArray(); var r := RandomNumberGenerator.new(); r.seed = int(it.get("seed", 1)) * 7919 + 13; var x := 0.0; var loose: bool = it.get("loose", false); var set_left := 0; var last := [Color.WHITE, 0.0, 0.0, 0.03, 0.5]; var flat := false
	while w - x > 0.012:
		var left := w - x
		if loose and left > 0.24 and x > w * 0.25 and not flat and r.randf() < 0.10: # a few lying flat
			var l := r.randf_range(0.19, 0.235); var y := 0.0; var n := r.randi_range(2, 5); flat = true
			for k in n:
				var t := r.randf_range(0.018, 0.045); var hh := l - k * 0.008 - r.randf() * 0.012; if y + t > h * 0.8: break
				_book(b, col, Transform3D(Basis(Vector3.BACK, PI / 2) * Basis(Vector3.UP, r.randf_range(-0.05, 0.05)), Vector3(x + l * 0.5 + hh * 0.5, y, 0)), t, hh, minf(d - 0.012, 0.16), d * 0.5 - 0.006, _colour(it, r), r); y += t + 0.0004
			x += l + 0.006; continue
		if set_left <= 0:
			last = [_colour(it, r), minf(h - 0.012, r.randf_range(0.185, 0.30) if h > 0.24 else r.randf_range(h * 0.72, h - 0.012)), minf(d - 0.006, r.randf_range(0.13, 0.21)), r.randf_range(0.016, 0.046), 0.0]; set_left = r.randi_range(2, 5) if r.randf() < 0.24 else 1
		var t: float = last[3] if set_left > 1 else clampf(last[3] * r.randf_range(0.8, 1.2), 0.014, 0.052); set_left -= 1
		if left < t + 0.004: t = left - 0.002; if t < 0.012: break
		if loose and not flat and x > w * 0.45 and left > t + 0.12 and r.randf() < 0.16: # the last one leans, and the rest of the shelf is free
			var a := r.randf_range(0.16, 0.26); _book(b, col, Transform3D(Basis(Vector3.BACK, a), Vector3(x + sin(a) * last[1] + 0.001, 0.0, 0)), t, last[1], last[2], d * 0.5 - 0.006, last[0], r); x += sin(a) * last[1] + t / cos(a) + 0.004
			if r.randf() < 0.6: break
			set_left = 0; continue
		_book(b, col, Transform3D(Basis.IDENTITY, Vector3(x, 0, 0)), t, last[1] - (r.randf() * 0.003), last[2], d * 0.5 - 0.004 - r.randf() * 0.007, last[0], r); x += t + 0.0006
	var used := x
	for i in b.p.size(): b.p[i].x -= w * 0.5 if loose else used * 0.5 # full rows are put in the middle of their shelf
	var m := ShaderMaterial.new(); m.shader = load("res://src/fx/book.gdshader"); m.set_shader_parameter("ink", Cat.pic("res://assets/surf/spines.webp"))
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = b.p; a[Mesh.ARRAY_NORMAL] = b.n; a[Mesh.ARRAY_TANGENT] = b.t; a[Mesh.ARRAY_TEX_UV] = b.uv; a[Mesh.ARRAY_COLOR] = col; a[Mesh.ARRAY_INDEX] = Cat._flip(b.i); var me := ArrayMesh.new(); me.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a)
	var bytes := PackedByteArray(); bytes.resize(b.p.size() * 4)
	for i in b.p.size(): var c := Color(0.54, 0.44, 0.30) if b.uv[i].x > 2.0 else col[i]; bytes[i * 4] = int(c.r * 255); bytes[i * 4 + 1] = int(c.g * 255); bytes[i * 4 + 2] = int(c.b * 255); bytes[i * 4 + 3] = 0
	return [{"mesh": me, "mat": m, "surf": [b.p, b.n, b.t, b.uv, bytes, null, b.i]}]
static func _colour(it: Dictionary, r: RandomNumberGenerator) -> Color:
	if it.get("tint", ""): var q := Color(it.tint); return Color.from_hsv(fposmod(q.h + r.randf_range(-0.025, 0.025), 1.0), clampf(q.s * r.randf_range(0.7, 1.15), 0, 1), clampf(q.v * r.randf_range(0.72, 1.16) + 0.01, 0.03, 0.96))
	var l: Array = INKS.get(it.get("mix", "mixed"), INKS.mixed); var c := Color(l[r.randi() % l.size()]); return Color.from_hsv(c.h, c.s * r.randf_range(0.85, 1.0), clampf(c.v * r.randf_range(0.88, 1.08), 0, 0.96))
## One book. Its left foot is at the origin of f, t thick, h high, d deep, with its back at z.
static func _book(b: Buf, col: PackedColorArray, f: Transform3D, t: float, h: float, d: float, z: float, c: Color, r: RandomNumberGenerator) -> void:
	var from := b.p.size(); var hard := t > 0.02 and r.randf() < 0.65; var lin := c.srgb_to_linear() * 0.86; var l := c.get_luminance(); lin.a = (1.0 if r.randf() < 0.5 else 0.5) if l < 0.42 else 0.5 if l < 0.6 and r.randf() < 0.5 else 0.0; var no := r.randi() % 96; var u0 := (no / 32) / 3.0; var v0 := (no % 32) / 32.0; var z0 := z - d; var bulge := minf(t * 0.2, 0.0055) if hard else minf(t * 0.08, 0.0015); var lip := 0.003 if hard else 0.0; var th := 0.0022 if hard else 0.0
	for j in 4:
		for i in 5:
			var s := i / 4.0; var e := s * 2.0 - 1.0; b.p.append(Vector3(t * s, h * j / 3.0, z - bulge * e * e * e * e - bulge * 0.6 * e * e)); b.n.append(Vector3(e * (0.75 if hard else 0.35), 0, 1).normalized()); b.t.append_array([0.0, 1.0, 0.0, 1.0]); b.uv.append(Vector2(u0 + (0.996 - 0.992 * j / 3.0) / 3.0, v0 + (0.97 - 0.94 * s) / 32.0))
	for j in 3: for i in 4: var q := from + j * 5 + i; b.i.append_array([q, q + 1, q + 6, q, q + 6, q + 5])
	var quad := func(o: Vector3, u: Vector3, v: Vector3, uv0: Vector2, across: float) -> void: # o: a corner, u and v along its sides
		var k := b.p.size(); var n := u.cross(v).normalized(); var ud := u.normalized()
		for q in [[0, 0], [1, 0], [1, 1], [0, 1]]: b.p.append(o + u * q[0] + v * q[1]); b.n.append(n); b.t.append_array([ud.x, ud.y, ud.z, 1.0]); b.uv.append(uv0 + Vector2(across * q[0], 0))
		b.i.append_array([k, k + 1, k + 2, k, k + 2, k + 3])
	var zb := z - bulge * 1.6; var plain := Vector2(-1, 0); var page := Vector2(2.1 + r.randf(), 0)
	quad.call(Vector3(0, 0, z0), Vector3(0, 0, zb - z0), Vector3(0, h, 0), plain, 0.0); quad.call(Vector3(t, 0, zb), Vector3(0, 0, z0 - zb), Vector3(0, h, 0), plain, 0.0)
	quad.call(Vector3(th, h - lip, zb), Vector3(t - th * 2, 0, 0), Vector3(0, 0, z0 - zb + lip), page, t); quad.call(Vector3(t - th, 0, z0 + lip), Vector3(th * 2 - t, 0, 0), Vector3(0, h - lip, 0), page, t)
	if hard:
		quad.call(Vector3(0, h, zb), Vector3(th, 0, 0), Vector3(0, 0, z0 - zb), plain, 0.0); quad.call(Vector3(t - th, h, zb), Vector3(th, 0, 0), Vector3(0, 0, z0 - zb), plain, 0.0)
		quad.call(Vector3(th, h, z0), Vector3(0, 0, zb - z0), Vector3(0, -lip, 0), plain, 0.0); quad.call(Vector3(t - th, h, zb), Vector3(0, 0, z0 - zb), Vector3(0, -lip, 0), plain, 0.0)
	for i in range(from, b.p.size()): b.p[i] = f * b.p[i]; b.n[i] = f.basis * b.n[i]; col.append(lin)
	for i in range(from * 4, b.t.size(), 4): var q := f.basis * Vector3(b.t[i], b.t[i + 1], b.t[i + 2]); b.t[i] = q.x; b.t[i + 1] = q.y; b.t[i + 2] = q.z

# ---- the places on a shelf unit
static func holds(p: Piece) -> bool: return p != null and is_instance_valid(p) and (p.info.get("kind", "") in ["storage", "shelf"] or p.it.key in ["bookcase", "cab_low", "cab_tall", "cab_wall", "shelves"]) and places(p).any(func(b): return not b.top)
static var _found := {}
## Every open compartment, found by feeling for boards with rays: [{x0, x1, y, h, z0, z1}] in the piece's own measure
static func places(p: Piece) -> Array:
	var made := Craft.INFO.has(p.it.key)
	if made and p.has_meta("places"): return p.get_meta("places")
	if not made and _found.has(p.it.key): return _found[p.it.key]
	var g = p.stage.rig.g; var t := p.transform * Transform3D(Basis.from_scale(Vector3.ONE * p.size), Vector3.ZERO); var hit := func(a: Vector3, b: Vector3) -> Vector3: # the first thing of its own between a and b, or b
		var o := t * a; var e := t * b; var d := (e - o).normalized(); var far := o.distance_to(e)
		for n in 40:
			if far <= 0.0: break
			var h: Dictionary = g.ray(o, d, far, -1); if h.is_empty(): break
			if h.inst in p.insts: return t.affine_inverse() * h.pos
			o = h.pos + d * 0.0006; far = o.distance_to(e) if (e - o).dot(d) > 0 else 0.0
		return b
	var lo := p.raw.position; var hi := p.raw.end; var mid := lerpf(lo.z, hi.z, 0.55); var nx := maxi(8, ceili((hi.x - lo.x) / 0.025)); var cols := []
	for i in nx:
		var x := lerpf(lo.x, hi.x, (i + 0.5) / nx); var y := hi.y + 0.02; var a := []
		for n in 40:
			var q: Vector3 = hit.call(Vector3(x, y, mid), Vector3(x, lo.y - 0.01, mid)); if q.y <= lo.y - 0.009: break
			var up: Vector3 = hit.call(Vector3(x, q.y + 0.004, mid), Vector3(x, hi.y + 0.5, mid)); var clear := up.y - q.y
			if up.y >= hi.y + 0.49: clear = 0.34 if q.y > lo.y + 0.25 and (lo.y == 0.0 and q.y < 1.95 or p.info.place == "wall") else 0.0 # the top of it
			if clear > 0.135:
				var see: Vector3 = hit.call(Vector3(x, q.y + minf(clear * 0.5, 0.15), hi.z + 0.04), Vector3(x, q.y + minf(clear * 0.5, 0.15), mid)); if see.z < mid + 0.01: a.append([q.y, clear])
			y = q.y - 0.004
		cols.append(a)
	var o := []; var w := (hi.x - lo.x) / nx
	for i in nx:
		for c in cols[i]:
			var on := false
			for b in o: if b.last == i - 1 and absf(b.y - c[0]) < 0.004 and absf(b.h - c[1]) < 0.03: b.last = i; b.x1 = lo.x + w * (i + 1); b.h = minf(b.h, c[1]); on = true; break
			if not on: o.append({"last": i, "x0": lo.x + w * i, "x1": lo.x + w * (i + 1), "y": c[0], "h": c[1]})
	var cut := [] # an upright thinner than a step can stand between two of them, unseen: feel along every board
	for b in o:
		var x: float = b.x0 + w * 0.5; var y: float = b.y + 0.05; var left: float = b.x0
		while x < b.x1 - w * 0.4:
			var e: Vector3 = hit.call(Vector3(x, y, mid), Vector3(b.x1 - w * 0.5, y, mid)); if e.x > b.x1 - w * 0.5 - 0.001: break
			cut.append({"last": 0, "x0": left, "x1": e.x, "y": b.y, "h": b.h}); left = e.x; x = lo.x + w * (floorf((e.x - lo.x) / w - 0.5) + 1.5)
		cut.append({"last": 0, "x0": left, "x1": b.x1, "y": b.y, "h": b.h})
	o = cut
	o.sort_custom(func(a, b): return a.y < b.y - 0.004 or absf(a.y - b.y) <= 0.004 and a.x0 < b.x0); var j := 0
	while j < o.size() - 1: # one board under several heights is one place, unless something stands in between
		var a: Dictionary = o[j]; var b: Dictionary = o[j + 1]; var y: float = a.y + 0.05; var e: Vector3 = hit.call(Vector3(a.x0 + 0.03, y, mid), Vector3(b.x1 - 0.03, y, mid)) if absf(a.y - b.y) < 0.004 and b.x0 < a.x1 + 0.03 else Vector3(-1e6, 0, 0)
		if e.x > b.x1 - 0.04: a.x1 = maxf(a.x1, b.x1); a.h = minf(a.h, b.h); o.remove_at(j + 1)
		else: j += 1
	var ok := []
	for b in o:
		if b.x1 - b.x0 < 0.10: continue
		var x: float = (b.x0 + b.x1) * 0.5; var y: float = b.y + minf(0.06, b.h * 0.4); var l: Vector3 = hit.call(Vector3(x, y, mid), Vector3(b.x0 - 0.06, y, mid)); var r: Vector3 = hit.call(Vector3(x, y, mid), Vector3(b.x1 + 0.06, y, mid)); if l.x > b.x0 - 0.05: b.x0 = l.x
		if r.x < b.x1 + 0.05: b.x1 = r.x
		var zs := []
		for k in 24: var z := lerpf(lo.z, hi.z, (k + 0.5) / 24.0); var q: Vector3 = hit.call(Vector3(x, b.y + 0.05, z), Vector3(x, b.y - 0.03, z)); if absf(q.y - b.y) < 0.006: zs.append(z)
		if zs.is_empty(): continue
		var s := (hi.z - lo.z) / 48.0; var back: Vector3 = hit.call(Vector3(x, y, mid), Vector3(x, y, lo.z - 0.01)); b.z0 = maxf(zs[0] - s, back.z); b.z1 = zs[-1] + s; b.erase("last"); b["top"] = absf(b.h - 0.34) < 0.0001; if b.z1 - b.z0 > 0.085 and b.x1 - b.x0 > 0.10: ok.append(b)
	if made: p.set_meta("places", ok)
	else: _found[p.it.key] = ok
	return ok
## The compartment nearest to a point in the room. -1: the point is not at the shelves
static func at(p: Piece, w: Vector3) -> int:
	var q := p.transform.affine_inverse() * w / p.size; var l := places(p); var best := -1; var bd := 0.09
	for i in l.size(): var b: Dictionary = l[i]; var dx := maxf(0.0, maxf(b.x0 - q.x, q.x - b.x1)); var dy := maxf(0.0, maxf(b.y - 0.02 - q.y, q.y - b.y - b.h)); if dx + dy < bd: bd = dx + dy; best = i
	return best

const THINGS := ["vase_facet", "vase_ridge", "vase_teal", "vase_amber", "vase_weave", "vase_black", "vase_drop", "bowl_grey", "jar_lid", "candle_wood", "goblets", "horse", "plant_pot_c", "ck_bowl_small"]
static var _n := 0
static func _new(p: Piece, key: String, at_: Vector3) -> Dictionary:
	_n += 1; var w := p.transform * (at_ * p.size); return {"id": "f%d_%d_%d" % [Time.get_ticks_usec() % 1000000000, _n, randi() % 1000], "key": key, "room": p.it.get("room", ""), "pos": [w.x, w.y, w.z], "rot": p.it.rot, "on": p.it.id, "fill": true}
## Books that take up the shelf b from x0 to x1
static func row(p: Piece, b: Dictionary, x0: float, x1: float, how: Dictionary, seed: int, loose: bool) -> Dictionary:
	var s := p.size; var deep: float = minf(0.21, (b.z1 - b.z0) * s - 0.012); var h: float = minf(0.33, b.h * s - 0.014); var i := _new(p, "books", Vector3((x0 + x1) * 0.5, b.y + 0.0006, minf(b.z1 - (0.02 + deep * 0.5) / s, maxf(b.z0 + (deep * 0.5 + 0.004) / s, b.z1 - (0.03 + deep * 0.5) / s)))); i.merge({"w": snappedf((x1 - x0) * s - 0.006, 0.001), "h": snappedf(h, 0.001), "d": snappedf(deep, 0.001), "mix": how.get("mix", "mixed"), "seed": seed, "loose": loose}); if how.get("tint", ""): i["tint"] = how.tint
	return i
static func thing(p: Piece, b: Dictionary, key: String, x: float, room_w: float, like := {}) -> Dictionary: # x: its middle. Smaller if it has to be, but not a toy
	var c: Dictionary = Cat.items[key]; var s := p.size; var sz := Vector3(c.hi[0] - c.lo[0], c.hi[1] - c.lo[1], c.hi[2] - c.lo[2]); var k := minf(float(like.get("s", 1.0)), minf((b.h * s - 0.015) / sz.y, minf(((b.z1 - b.z0) * s + 0.02) / sz.z, room_w * s / sz.x)))
	if k < 0.45: return {}
	var i := _new(p, key, Vector3(x, b.y + 0.0004, (b.z0 + b.z1) * 0.5)); if k < 0.999: i["s"] = floorf(k * 100) / 100
	for q in ["tint", "tint2", "tint3", "lamp"]: if like.has(q): i[q] = like[q]
	return i
## Fills shelves. how: {k: both, books, things or a piece to repeat, mix, tint, seed}. only: which compartments; the others are left alone.
static func fill(p: Piece, how: Dictionary, only: Array) -> Array:
	var o := []; var l := places(p); var r := RandomNumberGenerator.new(); r.seed = int(how.get("seed", 1)) * 104729 + 7; var kind: String = how.get("k", "both"); var pool := []; var turn := 0
	for i in l.size():
		var b: Dictionary = l[i]; var w: float = b.x1 - b.x0; var seed := r.randi() % 100000; var pickd := r.randf(); var side := r.randf() < 0.5; var part := r.randf_range(0.55, 0.72); if not i in only: continue
		if kind.begins_with("with:"):
			var key := kind.trim_prefix("with:"); var c: Dictionary = Cat.items.get(key, {}); if c.is_empty(): continue
			var wide: float = (c.hi[0] - c.lo[0]) * float(how.like.get("s", 1.0)) / p.size; var n := clampi(int(w / (wide * 1.45)), 1, 8); for k in n: var t := thing(p, b, key, b.x0 + w * (k + 0.5) / n, w / n * 0.94, how.like); if t: o.append(t)
			continue
		if kind == "books" and not b.top: o.append(row(p, b, b.x0, b.x1, how, seed, pickd < 0.45)); continue
		var things: bool = kind == "things" or b.top or (turn % 4 == 2); turn += 1
		if things or w * p.size < 0.30:
			if kind == "both" and w * p.size < 0.30 and pickd < 0.5 and not b.top: o.append(row(p, b, b.x0, b.x1, how, seed, false)); continue
			var n := clampi(int(w * p.size / 0.34), 1, 3)
			for k in n:
				for tries in 5:
					if pool.is_empty(): pool = THINGS.duplicate(); for z in pool.size(): var y := r.randi() % pool.size(); var q = pool[z]; pool[z] = pool[y]; pool[y] = q
					var t := thing(p, b, pool.pop_back(), b.x0 + w * (k + 0.5 + r.randf_range(-0.10, 0.10)) / n, w / n * 0.9); if t: o.append(t); break
			continue
		var m: float = b.x0 + w * (part if side else 1.0 - part); o.append(row(p, b, b.x0 if side else m, m if side else b.x1, how, seed, pickd < 0.35))
		for tries in 5:
			if pool.is_empty(): pool = THINGS.duplicate(); for z in pool.size(): var y := r.randi() % pool.size(); var q = pool[z]; pool[z] = pool[y]; pool[y] = q
			var a: float = m if side else b.x0; var e: float = b.x1 if side else m; var t := thing(p, b, pool.pop_back(), (a + e) * 0.5, (e - a) * 0.86); if t: o.append(t); break
	return o
