class_name Buf extends RefCounted
## Builds meshes with many small squares, so that light has corners to rest on.
var p := PackedVector3Array(); var n := PackedVector3Array(); var t := PackedFloat32Array(); var uv := PackedVector2Array(); var i := PackedInt32Array()

func point(at: Vector3, m: Vector3, w: Vector2) -> void: p.append(at); n.append(m); t.append_array([1.0, 0.0, 0.0, 1.0]); uv.append(w)
func quad(A: int, B: int, C: int, D: int) -> void: i.append_array([A, B, C, A, C, D])
## Lines from a to b, close together near every stop and at most `most` apart
static func lines(a: float, b: float, stops: Array, most: float, near := 0.0) -> PackedFloat32Array:
	var s: Array[float] = [a, b]
	for x in stops: if x > a + 0.002 and x < b - 0.002: s.append(x)
	s.sort(); var o := PackedFloat32Array([a])
	for k in s.size() - 1:
		var l := s[k + 1] - s[k]
		if l < 0.0005: continue
		var c := maxi(1, ceili(l / most)); var inner: Array[float] = []
		for q in range(1, c): inner.append(s[k] + l * q / c)
		if near > 0 and l > near * 5: for q in [near, near * 2.5]: if q < l / c * 0.8: inner.append(s[k] + q); inner.append(s[k + 1] - q)
		inner.sort()
		for q in inner: if q - o[-1] > 0.004: o.append(q)
		o.append(s[k + 1])
	return o

## A flat sheet: corner o, along u and v (each one metre long), cut at xs and ys. holes: Rect2 in the same measure. uv0 shifts the pattern.
func sheet(o: Vector3, u: Vector3, v: Vector3, xs: PackedFloat32Array, ys: PackedFloat32Array, holes: Array = [], inside := Callable(), uv0 := Vector2.ZERO) -> void:
	var nn := u.cross(v).normalized(); var W := xs.size(); var base := p.size(); var used := PackedInt32Array(); used.resize(W * ys.size()); used.fill(-1); var cells := PackedInt32Array()
	for y in ys.size() - 1:
		for x in W - 1:
			var c := Vector2((xs[x] + xs[x + 1]) * 0.5, (ys[y] + ys[y + 1]) * 0.5); var skip := false
			for h: Rect2 in holes: if h.has_point(c): skip = true; break
			if skip or (inside.is_valid() and not inside.call(c)): continue
			cells.append(y * W + x)
	for c in cells:
		var q := [c, c + 1, c + W + 1, c + W]
		for k in 4: if used[q[k]] < 0: used[q[k]] = p.size(); var X := xs[q[k] % W]; var Y := ys[q[k] / W]; p.append(o + u * X + v * Y); n.append(nn); t.append_array([u.x, u.y, u.z, 1.0]); uv.append(Vector2(X, Y) + uv0)
		var A := used[q[0]]; var B := used[q[1]]; var C := used[q[2]]; var D := used[q[3]]; i.append_array([A, B, C, A, C, D])

## A box from lo to hi in the frame f. faces: which of -x +x -y +y -z +z to make. most: longest square.
func box(f: Transform3D, lo: Vector3, hi: Vector3, faces := "xXyYzZ", most := 0.16) -> void:
	var s := hi - lo; var X := f.basis.x; var Y := f.basis.y; var Z := f.basis.z; var c := func(x: float, y: float, z: float) -> Vector3: return f * Vector3(x, y, z)
	var lx := lines(0, s.x, [], most); var ly := lines(0, s.y, [], most); var lz := lines(0, s.z, [], most)
	for w in faces:
		match w:
			"Z": sheet(c.call(lo.x, lo.y, hi.z), X, Y, lx, ly, [], Callable(), Vector2(lo.x, lo.y))
			"z": sheet(c.call(hi.x, lo.y, lo.z), -X, Y, lx, ly, [], Callable(), Vector2(-hi.x, lo.y))
			"X": sheet(c.call(hi.x, lo.y, hi.z), -Z, Y, lz, ly, [], Callable(), Vector2(-hi.z, lo.y))
			"x": sheet(c.call(lo.x, lo.y, lo.z), Z, Y, lz, ly, [], Callable(), Vector2(lo.z, lo.y))
			"Y": sheet(c.call(lo.x, hi.y, hi.z), X, -Z, lx, lz, [], Callable(), Vector2(lo.x, -hi.z))
			"y": sheet(c.call(lo.x, lo.y, lo.z), X, Z, lx, lz, [], Callable(), Vector2(lo.x, lo.z))

## A turned shape round the y axis of f. prof: Vector2(radius, height), from the bottom up along the outside. smooth: rounds it off
func lathe(f: Transform3D, prof: Array, seg := 24, smooth := false) -> void:
	var ns := []
	for k in prof.size() - 1: var d: Vector2 = prof[k + 1] - prof[k]; ns.append(Vector2(d.y, -d.x).normalized())
	for k in prof.size() - 1:
		var base := p.size()
		for e in 2:
			var q: Vector2 = prof[k + e]; var m: Vector2 = ns[k]
			if smooth: m = (ns[maxi(0, k + e - 1)] + ns[mini(ns.size() - 1, k + e)]).normalized()
			for s in seg + 1: var a := TAU * s / seg; p.append(f * Vector3(cos(a) * q.x, q.y, -sin(a) * q.x)); n.append((f.basis * Vector3(cos(a) * m.x, m.y, -sin(a) * m.x)).normalized()); var g := f.basis * Vector3(-sin(a), 0, -cos(a)); t.append_array([g.x, g.y, g.z, 1.0]); uv.append(Vector2(a * maxf(q.x, 0.01), q.y))
		for s in seg: var A := base + s; var B := A + 1; var C := B + seg + 1; var D := A + seg + 1; i.append_array([A, B, C, A, C, D])
func ball(c: Vector3, r: float, seg := 24) -> void:
	var o := []
	for k in 13: var a := PI * k / 12 - PI / 2; o.append(Vector2(maxf(0.0001, cos(a)) * r, sin(a) * r))
	lathe(Transform3D(Basis.IDENTITY, c), o, seg, true)

func surf(c: Color, through := 0.0) -> Array:
	var col := PackedByteArray(); col.resize(4); col[0] = int(clampf(c.r, 0, 1) * 255); col[1] = int(clampf(c.g, 0, 1) * 255); col[2] = int(clampf(c.b, 0, 1) * 255); col[3] = int(through * 255); var all := PackedByteArray()
	while all.size() < p.size() * 4 and all.size() < 1024: all.append_array(col)
	while all.size() < p.size() * 4: all.append_array(all)
	all.resize(p.size() * 4); return [p, n, t, uv, all, null, i]
func mesh() -> ArrayMesh:
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = p; a[Mesh.ARRAY_NORMAL] = n; a[Mesh.ARRAY_TANGENT] = t; a[Mesh.ARRAY_TEX_UV] = uv; a[Mesh.ARRAY_INDEX] = Cat._flip(i); var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m
func empty() -> bool: return i.is_empty()

## Corners at the same place that face the same way become one, so that light runs smoothly over a surface made of odd pieces
func weld() -> void:
	var seen := {}; var to := PackedInt32Array(); var P := PackedVector3Array(); var N := PackedVector3Array(); var T := PackedFloat32Array(); var U := PackedVector2Array()
	for k in p.size():
		var key := [Vector3i((p[k] * 1000.0).round()), Vector3i((n[k] * 50.0).round())]; var at: int = seen.get(key, -1)
		if at < 0: at = P.size(); seen[key] = at; P.append(p[k]); N.append(n[k]); T.append_array(t.slice(k * 4, k * 4 + 4)); U.append(uv[k])
		to.append(at)
	var I := PackedInt32Array(); for k in range(0, i.size(), 3): var a := to[i[k]]; var b := to[i[k + 1]]; var c := to[i[k + 2]]; if a != b and b != c and a != c: I.append_array([a, b, c])
	p = P; n = N; t = T; uv = U; i = I
