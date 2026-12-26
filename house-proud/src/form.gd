class_name Form
## Shapes a box and a lathe cannot make: soft-edged boxes, bent tubes, basins.

## A box whose edges are rounded by r, so that they catch the light
static func soft(b: Buf, f: Transform3D, lo: Vector3, hi: Vector3, r: float, faces := "xXyYzZ", most := 0.16) -> void:
	var s := hi - lo; r = minf(r, minf(s.x, minf(s.y, s.z)) * 0.49); var from := b.p.size(); var ls := []
	for k in 3: var l: float = s[k]; var q := Buf.lines(r, l - r, [], most); var o := PackedFloat32Array([0.0]); o.append_array(q); o.append(l); ls.append(o)
	var X := Vector3.RIGHT; var Y := Vector3.UP; var Z := Vector3.BACK
	for w in faces:
		match w:
			"Z": b.sheet(Vector3(lo.x, lo.y, hi.z), X, Y, ls[0], ls[1], [], Callable(), Vector2(lo.x, lo.y))
			"z": b.sheet(Vector3(hi.x, lo.y, lo.z), -X, Y, ls[0], ls[1], [], Callable(), Vector2(-hi.x, lo.y))
			"X": b.sheet(Vector3(hi.x, lo.y, hi.z), -Z, Y, ls[2], ls[1], [], Callable(), Vector2(-hi.z, lo.y))
			"x": b.sheet(Vector3(lo.x, lo.y, lo.z), Z, Y, ls[2], ls[1], [], Callable(), Vector2(lo.z, lo.y))
			"Y": b.sheet(Vector3(lo.x, hi.y, hi.z), X, -Z, ls[0], ls[2], [], Callable(), Vector2(lo.x, -hi.z))
			"y": b.sheet(Vector3(lo.x, lo.y, lo.z), X, Z, ls[0], ls[2], [], Callable(), Vector2(lo.x, lo.z))
	var a := lo + Vector3.ONE * r; var e := hi - Vector3.ONE * r
	for i in range(from, b.p.size()):
		var q := b.p[i].clamp(a, e); var d := (b.p[i] - q).normalized(); b.p[i] = f * (q + d * r); b.n[i] = (f.basis * d).normalized()
		if f.basis != Basis.IDENTITY: var t := f.basis * Vector3(b.t[i * 4], b.t[i * 4 + 1], b.t[i * 4 + 2]); b.t[i * 4] = t.x; b.t[i * 4 + 1] = t.y; b.t[i * 4 + 2] = t.z
## A round tube along points, closed at both ends
static func tube(b: Buf, pts: Array, r: float, seg := 14) -> void:
	var base := b.p.size(); var n := pts.size(); var side := Vector3.ZERO; var len := 0.0
	for k in n:
		var d: Vector3 = ((pts[mini(k + 1, n - 1)] as Vector3) - (pts[maxi(k - 1, 0)] as Vector3)).normalized()
		if side == Vector3.ZERO: side = d.cross(Vector3.FORWARD if absf(d.z) < 0.9 else Vector3.RIGHT).normalized()
		side = (side - d * side.dot(d)).normalized(); var up := d.cross(side)
		if k > 0: len += (pts[k] as Vector3).distance_to(pts[k - 1])
		for s in seg + 1: var a := TAU * s / seg; var m := side * cos(a) + up * sin(a); b.p.append((pts[k] as Vector3) + m * r); b.n.append(m); b.t.append_array([d.x, d.y, d.z, 1.0]); b.uv.append(Vector2(a * r, len))
	for k in n - 1: for s in seg: var q := base + k * (seg + 1) + s; var e := q + seg + 1; b.i.append_array([q, q + 1, e + 1, q, e + 1, e])
	for end in 2:
		var c: Vector3 = pts[0] if end == 0 else pts[n - 1]; var d: Vector3 = ((pts[0] as Vector3) - (pts[1] as Vector3)).normalized() if end == 0 else ((pts[n - 1] as Vector3) - (pts[n - 2] as Vector3)).normalized(); var o := b.p.size(); var from := base + (0 if end == 0 else (n - 1) * (seg + 1)); b.p.append(c); b.n.append(d); b.t.append_array([1, 0, 0, 1]); b.uv.append(Vector2.ZERO)
		for s in seg + 1: b.p.append(b.p[from + s]); b.n.append(d); b.t.append_array([1, 0, 0, 1]); b.uv.append(Vector2.ZERO)
		for s in seg: b.i.append_array([o, o + 2 + s, o + 1 + s] if end == 0 else [o, o + 1 + s, o + 2 + s])
## Points round a rectangle with rounded corners, lying flat
static func ring(c: Vector3, hx: float, hz: float, r: float, seg := 5, along := 5) -> PackedVector3Array:
	var o := PackedVector3Array(); r = minf(r, minf(hx, hz) - 0.001)
	for q in 4:
		var m := Vector2([1, -1, -1, 1][q] * (hx - r), [1, 1, -1, -1][q] * (hz - r)); var pts := []
		for k in seg + 1: var a := PI * 0.5 * (q + float(k) / seg); pts.append(m + Vector2(cos(a), sin(a)) * r)
		var z := Vector2([-1, -1, 1, 1][q] * (hx - r), [1, -1, -1, 1][q] * (hz - r)) + Vector2.from_angle(PI * 0.5 * (q + 1)) * r
		for k in range(1, along): pts.append((pts[seg] as Vector2).lerp(z, float(k) / along))
		for v in pts: o.append(c + Vector3(v.x, 0, v.y))
	return o
## A skin over rings of equal count. eye: a point the skin faces
## out: eye is a point inside, and the skin faces away from it
static func loft(b: Buf, rings: Array, eye: Vector3, fill := false, out := false) -> void:
	var base := b.p.size(); var m: int = rings[0].size(); var from := b.i.size(); var run := 0.0
	for k in rings.size():
		if k > 0: run += (rings[k][0] as Vector3).distance_to(rings[k - 1][0])
		var r: PackedVector3Array = rings[k]; var way := 0.0
		for s in m + 1: b.p.append(r[s % m]); b.n.append(Vector3.ZERO); b.t.append_array([1.0, 0.0, 0.0, 1.0]); b.uv.append(Vector2(way, run)); way += r[s % m].distance_to(r[(s + 1) % m])
	for k in rings.size() - 1: for s in m: var q := base + k * (m + 1) + s; var e := q + m + 1; b.i.append_array([q, q + 1, e + 1, q, e + 1, e])
	if fill:
		var c := Vector3.ZERO; var last := base + (rings.size() - 1) * (m + 1); for v in rings[-1]: c += v / m
		var o := b.p.size(); b.p.append(c); b.n.append(Vector3.ZERO); b.t.append_array([1.0, 0.0, 0.0, 1.0]); b.uv.append(Vector2.ZERO); for s in m: b.i.append_array([last + s, last + s + 1, o])
	var way := 0.0
	for k in range(from, b.i.size(), 3): var p0 := b.p[b.i[k]]; var g := (b.p[b.i[k + 1]] - p0).cross(b.p[b.i[k + 2]] - p0); way += g.dot(eye - p0)
	for k in range(from, b.i.size(), 3):
		if (way < 0) != out: var t := b.i[k + 1]; b.i[k + 1] = b.i[k + 2]; b.i[k + 2] = t
		var p0 := b.p[b.i[k]]; var g := (b.p[b.i[k + 1]] - p0).cross(b.p[b.i[k + 2]] - p0); for e in 3: b.n[b.i[k + e]] += g
	for k in rings.size(): var a := base + k * (m + 1); var g := b.n[a] + b.n[a + m]; b.n[a] = g; b.n[a + m] = g
	for k in range(base, b.p.size()): b.n[k] = b.n[k].normalized() if b.n[k].length() > 1e-12 else Vector3.UP; var t := (Vector3.RIGHT - b.n[k] * b.n[k].x); t = t.normalized() if t.length() > 0.05 else Vector3.BACK; b.t[k * 4] = t.x; b.t[k * 4 + 1] = t.y; b.t[k * 4 + 2] = t.z
