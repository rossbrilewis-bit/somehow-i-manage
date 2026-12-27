class_name Garden extends Node3D
## What grows round the house: harakeke, red tussock, cabbage trees, beeches and long grass, all made here from bent strips.
## None of it stands in the way of the view, which is towards -z.
const N := 72; var ground := PackedFloat32Array(); var mats: Array[ShaderMaterial] = []; var rng := RandomNumberGenerator.new()

## The height of the land on a grid one metre apart, from its own triangles
func survey(bits: Array, face: float) -> void: # the land in squares, see Cat.land
	ground.resize((N * 2 + 1) * (N * 2 + 1)); ground.fill(-1e4)
	for k in bits: _survey(k[0], k[3], face)
func _survey(p: PackedVector3Array, ix: PackedInt32Array, face: float) -> void:
	var b := Basis(Vector3.UP, face); var far := float(N * 2); var all := AABB(p[0], Vector3.ZERO)
	for q in range(0, p.size(), 7): all = all.expand(p[q])
	if not all.grow(8.0).intersects(AABB(Vector3(-far, -1e4, -far), Vector3(far * 2, 2e4, far * 2))): return
	for t in range(0, ix.size(), 3):
		var q := p[ix[t]]
		if absf(q.x) > far or absf(q.z) > far: continue
		var A := b * q; var B := b * p[ix[t + 1]]; var C := b * p[ix[t + 2]]; var x0 := maxi(-N, ceili(minf(A.x, minf(B.x, C.x)))); var x1 := mini(N, floori(maxf(A.x, maxf(B.x, C.x)))); var z0 := maxi(-N, ceili(minf(A.z, minf(B.z, C.z)))); var z1 := mini(N, floori(maxf(A.z, maxf(B.z, C.z)))); var d := (B.z - C.z) * (A.x - C.x) + (C.x - B.x) * (A.z - C.z)
		if absf(d) < 1e-6: continue
		for z in range(z0, z1 + 1):
			for x in range(x0, x1 + 1):
				var u := ((B.z - C.z) * (x - C.x) + (C.x - B.x) * (z - C.z)) / d; var v := ((C.z - A.z) * (x - C.x) + (A.x - C.x) * (z - C.z)) / d
				if u >= -0.001 and v >= -0.001 and u + v <= 1.001: ground[(z + N) * (N * 2 + 1) + x + N] = u * A.y + v * B.y + (1.0 - u - v) * C.y
var turn := 0.0; var by := Vector2.ZERO; var lift := 0.0; var clear: Array[PackedVector2Array] = [] ## how the land lies under the house now (World.settle), and what has to stay free of plants
func raw(x: float, z: float) -> float:
	if turn != 0.0 or by != Vector2.ZERO: var q := (Vector2(x, z) - by).rotated(turn); x = q.x; z = q.y
	return grid(x, z) + lift
func grid(x: float, z: float) -> float:
	var i := clampi(floori(x), -N, N - 1); var k := clampi(floori(z), -N, N - 1); var u := x - i; var v := z - k; var w := N * 2 + 1; var at := (k + N) * w + i + N
	return lerpf(lerpf(ground[at], ground[at + 1], u), lerpf(ground[at + w], ground[at + w + 1], u), v)
## The land as it is seen: level round the house (the same sum as in land.gdshader)
var pad := Rect2(-9, -8, 18, 16)
func out(x: float, z: float) -> float: var q := (Vector2(x, z) - pad.get_center()).abs() - pad.size * 0.5; return Vector2(maxf(q.x, 0.0), maxf(q.y, 0.0)).length() + minf(maxf(q.x, q.y), 0.0)
func up(x: float, z: float) -> float: var d := out(x, z); return lerpf(lerpf(-0.36, -0.27, smoothstep(-4.0, -0.8, d)), raw(x, z), smoothstep(0.0, 11.0, d))
func foot(x: float, z: float) -> float: return maxf(up(x, z), -0.3) if out(x, z) < 0.0 else up(x, z) # where feet stand

class Strips: # collects bent leaves into one mesh
	var P := PackedVector3Array(); var M := PackedVector3Array(); var C := PackedColorArray(); var U := PackedVector2Array(); var I := PackedInt32Array()
	func leaf(at: Vector3, dir: Vector3, long: float, wide: float, droop: float, segs: int, col: Color, tip: Color, dark := 0.35, fold := 0.0) -> void:
		var d := dir.normalized(); var side := d.cross(Vector3.UP); side = side.normalized() if side.length() > 0.05 else Vector3.RIGHT.rotated(Vector3.UP, at.x * 91.7); var p := at; var b := P.size()
		for i in segs + 1:
			var k := float(i) / segs; var w := wide * 0.5 * (1.0 - pow(k, 3.0)) * (0.55 + 0.45 * minf(1.0, k * 4.0)); var n := side.cross(d).normalized(); var c := col.lerp(tip, k * k); c.a = lerpf(dark, 1.0, minf(1.0, k * 1.6))
			P.append(p - side * w); P.append(p + side * w); M.append((n - side * fold).normalized()); M.append((n + side * fold).normalized()); C.append(c); C.append(c); U.append(Vector2(0, k)); U.append(Vector2(1, k))
			if i < segs: I.append_array([b, b + 1, b + 2, b + 1, b + 3, b + 2]); b += 2
			p += d * long / segs; d = (d + Vector3.DOWN * droop * (0.4 + 1.6 * k) / segs).normalized()
	func tube(a: Vector3, b: Vector3, r0: float, r1: float, col: Color, dark := 0.8) -> void:
		var d := (b - a).normalized(); var x := d.cross(Vector3.RIGHT if absf(d.x) < 0.8 else Vector3.UP).normalized(); var z := x.cross(d); var o := P.size()
		for i in 8: var g := TAU * i / 7.0; var n := x * cos(g) + z * sin(g); P.append(a + n * r0); P.append(b + n * r1); M.append(n); M.append(n); var c := col; c.a = dark; C.append(c); C.append(c); U.append(Vector2(-1, 0)); U.append(Vector2(-1, 1))
		for i in 7: var q := o + i * 2; I.append_array([q, q + 1, q + 2, q + 1, q + 3, q + 2])
	func card(at: Vector3, n: Vector3, r: float, soft: Vector3, col: Color, spin: float) -> void: # a square with a twig of leaves drawn on it
		var x := n.cross(Vector3.UP if absf(n.y) < 0.9 else Vector3.RIGHT).normalized().rotated(n, spin); var y := n.cross(x); var o := P.size()
		for q in [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1)]: P.append(at + (x * q.x + y * q.y) * r); M.append(soft); C.append(col); U.append(Vector2(2.0 + (q.x + 1) * 0.5, (q.y + 1) * 0.5))
		I.append_array([o, o + 1, o + 2, o + 1, o + 3, o + 2])
	func mesh() -> ArrayMesh: var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = P; a[Mesh.ARRAY_NORMAL] = M; a[Mesh.ARRAY_COLOR] = C; a[Mesh.ARRAY_TEX_UV] = U; a[Mesh.ARRAY_INDEX] = I; var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m

func _r(a: float, b: float) -> float: return rng.randf_range(a, b)
func flax() -> ArrayMesh:
	var s := Strips.new()
	for i in 64:
		var g := _r(0, TAU); var lean := pow(rng.randf(), 0.8) * 0.75; var d := Vector3(cos(g) * lean, 1.0, sin(g) * lean); var c := Color(0.13, 0.17, 0.07).lerp(Color(0.22, 0.25, 0.10), rng.randf())
		if rng.randf() < 0.12: c = Color(0.36, 0.29, 0.15)
		s.leaf(Vector3(cos(g), 0, sin(g)) * _r(0.02, 0.22), d, _r(1.1, 1.9), _r(0.055, 0.085), _r(0.5, 2.0) * (0.4 + lean), 6, c, c.lerp(Color(0.42, 0.33, 0.16), 0.3), 0.18, 0.5)
	for i in 2:
		var g := _r(0, TAU); var top := Vector3(cos(g) * 0.35, _r(2.1, 2.6), sin(g) * 0.35); s.tube(Vector3.ZERO, top, 0.014, 0.008, Color(0.10, 0.06, 0.04))
		for k in 7: s.leaf(top - top.normalized() * k * 0.12, Vector3(_r(-1, 1), 0.7, _r(-1, 1)), 0.12, 0.035, 0.0, 2, Color(0.20, 0.07, 0.04), Color(0.30, 0.10, 0.05), 0.8)
	return s.mesh()
func tussock() -> ArrayMesh:
	var s := Strips.new()
	for i in 150: var g := _r(0, TAU); var lean := pow(rng.randf(), 0.6) * 1.0; var c := Color(0.36, 0.23, 0.10).lerp(Color(0.52, 0.40, 0.20), rng.randf()); s.leaf(Vector3(cos(g), 0, sin(g)) * _r(0, 0.10), Vector3(cos(g) * lean, 1.0, sin(g) * lean), _r(0.45, 0.85), 0.011, _r(1.2, 2.6), 4, c.darkened(0.25), c.lightened(0.15), 0.15)
	return s.mesh()
func tuft() -> ArrayMesh:
	var s := Strips.new()
	for i in 34: var g := _r(0, TAU); var q := Vector3(_r(-0.32, 0.32), 0, _r(-0.32, 0.32)); var c := Color(0.17, 0.24, 0.07).lerp(Color(0.38, 0.36, 0.15), pow(rng.randf(), 1.5)); s.leaf(q, Vector3(cos(g) * 0.45, 1.0, sin(g) * 0.45), _r(0.10, 0.30), 0.010, _r(0.6, 1.8), 2, c, c.lightened(0.12), 0.35)
	return s.mesh()
func cabbage(tall: float) -> ArrayMesh: # ti kouka
	var s := Strips.new(); var bark := Color(0.23, 0.19, 0.15); var fork := Vector3(0.05, tall * 0.62, 0.03); s.tube(Vector3.DOWN * 0.3, fork, 0.13, 0.10, bark, 0.8); var heads := []
	for i in 5: var g := TAU * i / 5.0 + _r(-0.3, 0.3); var e := fork + Vector3(cos(g) * _r(0.35, 0.8), tall * _r(0.24, 0.42), sin(g) * _r(0.35, 0.8)); s.tube(fork, e, 0.075, 0.055, bark, 0.7); heads.append(e)
	for e in heads:
		for i in 110:
			var g := _r(0, TAU); var h := _r(-0.75, 1.0); var d := Vector3(cos(g) * sqrt(1.0 - h * h * 0.98), h, sin(g) * sqrt(1.0 - h * h * 0.98)); var c := Color(0.15, 0.20, 0.07).lerp(Color(0.27, 0.31, 0.12), rng.randf())
			if h < -0.4: c = Color(0.40, 0.31, 0.19)
			s.leaf(e, d, _r(0.55, 0.85), 0.042, 0.7, 4, c, c.lightened(0.1), 0.25 if h < 0.2 else 0.45, 0.35)
	return s.mesh()
var like := "beech" ## which trees grow wild here: beech, pohutukawa, kanuka or willow
const LIKE := {"beech": [Color(0.12, 0.17, 0.06), Color(0.24, 0.29, 0.10), 1.25, 0.7, 7.5], "pohutukawa": [Color(0.075, 0.115, 0.05), Color(0.17, 0.20, 0.09), 1.75, 0.62, 6.2], "kanuka": [Color(0.13, 0.14, 0.055), Color(0.26, 0.26, 0.11), 1.0, 0.8, 5.2], "willow": [Color(0.16, 0.21, 0.07), Color(0.33, 0.37, 0.14), 1.35, 0.95, 8.0]}
func beech(tall: float) -> ArrayMesh:
	var s := Strips.new(); s.tube(Vector3.DOWN * 0.5, Vector3(0.1, tall * 0.8, 0), 0.02 * tall, 0.006 * tall, Color(0.15, 0.13, 0.12), 0.7); var blobs := []
	for i in 13: var h := _r(0.24, 0.92); var g := i * 2.4; var out := tall * 0.27 * sqrt(maxf(0.05, 1.0 - pow(absf(h - 0.45) / 0.56, 2.0))); var e := Vector3(cos(g) * out * _r(0.5, 1.0), tall * h, sin(g) * out * _r(0.5, 1.0)); blobs.append([e, tall * _r(0.11, 0.17)]); s.tube(Vector3(0.05, tall * h * 0.8, 0), e, 0.006 * tall, 0.002 * tall, Color(0.15, 0.13, 0.12), 0.5)
	for q in blobs:
		var own := rng.randf()
		for i in 76:
			var d := Vector3(rng.randfn(), rng.randfn() * 0.62, rng.randfn()).normalized() * pow(rng.randf(), 0.4); var p: Vector3 = q[0] + d * q[1] * Vector3(LIKE[like][2], LIKE[like][3], LIKE[like][2]); var soft := (d + (p - Vector3(0, tall * 0.5, 0)).normalized() * 0.8 + Vector3.UP * 0.35).normalized(); var c := (LIKE[like][0] as Color).lerp(LIKE[like][1], clampf(own * 0.5 + rng.randf() * 0.5, 0.0, 1.0)); if like == "pohutukawa" and d.y > 0.15 and rng.randf() < 0.16: c = Color(0.125, 0.018, 0.022) # in flower on the sunny top
			c.a = clampf(0.30 + 0.5 * d.length() * (0.6 + 0.4 * d.y) + 0.25 * d.y, 0.15, 1.0); s.card(p, Vector3(rng.randfn(), rng.randfn(), rng.randfn()).normalized(), tall * _r(0.040, 0.062), soft, c, _r(0, TAU))
	return s.mesh()

static var twig: Texture2D
static func _twig() -> Texture2D: # a sprig: thin stems with small leaves on both sides and sky between them, drawn once
	if twig: return twig
	var n := 256; var im := Image.create(n, n, false, Image.FORMAT_RGBA8); im.fill(Color(0.6, 0.6, 0.6, 0)); var r := RandomNumberGenerator.new(); r.seed = 5; var stems := []
	for k in 7: var g := TAU * k / 7.0 + r.randf_range(-0.3, 0.3); stems.append([Vector2(128, 128), g, r.randf_range(78, 116), 0.0])
	for k in 7: var q: Array = stems[k]; for m in 2: var t := r.randf_range(0.3, 0.7); stems.append([q[0] + Vector2.from_angle(q[1]) * q[2] * t, q[1] + r.randf_range(0.45, 0.95) * (1.0 if m else -1.0), q[2] * r.randf_range(0.35, 0.55), 1.0])
	for q in stems: # the wood first, the leaves over it
		for v in int(q[2]): var c: Vector2 = q[0] + Vector2.from_angle(q[1]) * v; im.set_pixelv(Vector2i(c.clamp(Vector2.ONE, Vector2.ONE * (n - 2))), Color(0.22, 0, 0, 1)); im.set_pixelv(Vector2i((c + Vector2(1, 0)).clamp(Vector2.ONE, Vector2.ONE * (n - 2))), Color(0.22, 0, 0, 1))
	for q in stems:
		var v := 9.0
		while v < q[2]:
			for side in [-1.0, 1.0]:
				var x := Vector2.from_angle(q[1] + side * r.randf_range(0.5, 1.15)); var L := r.randf_range(7.0, 11.0); var W := L * r.randf_range(0.42, 0.6); var c: Vector2 = q[0] + Vector2.from_angle(q[1]) * v + x * L * 0.95; var l := r.randf_range(0.30, 1.0)
				for y in range(maxi(1, int(c.y - L)), mini(n - 2, int(c.y + L)) + 1):
					for u in range(maxi(1, int(c.x - L)), mini(n - 2, int(c.x + L)) + 1):
						var o := Vector2(u, y) - c; var a := o.dot(x) / L; var b := o.dot(x.orthogonal()) / (W * (1.0 - 0.35 * a))
						if a * a + b * b < 1.0: im.set_pixel(u, y, Color(l * (0.80 + 0.20 * signf(b) + (0.10 if absf(b) < 0.14 else 0.0)), 0, 0, 1))
			v += r.randf_range(11.0, 17.0)
	im.generate_mipmaps(); twig = ImageTexture.create_from_image(im); return twig

var grown := []; var cut := []
func trim(polys: Array) -> void: # everything wild that stands in one of these goes away
	if str(polys) == str(cut): return
	cut = polys; var boxes := polys.map(func(p): return Rect2(p[0], Vector2.ZERO).expand(p[1]).expand(p[2]).expand(p[3]))
	for g in grown:
		var kept: Array = g[1].filter(func(q: Array) -> bool:
			var at := Vector2(q[0], q[1])
			for k in polys.size():
				if boxes[k].has_point(at) and Geometry2D.is_point_in_polygon(at, polys[k]): return false
			return true)
		if kept.size() != g[0].instance_count: g[0].instance_count = 0; _sow(g[0], kept)
func _sow(mm: MultiMesh, spots: Array) -> void:
	mm.instance_count = spots.size()
	for i in spots.size(): var q: Array = spots[i]; mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, q[3]).scaled(Vector3.ONE * q[2]), Vector3(q[0], up(q[0], q[1]) - 0.02, q[1]))); mm.set_instance_custom_data(i, Color(fposmod(q[0] * 7.31, 1.0), fposmod(q[1] * 5.17, 1.0), 0, 0))
func many(m: Mesh, spots: Array, wind: float, shine: float) -> void: # spots: [x, z, size, turn]
	if clear: spots = spots.filter(func(q): return not clear.any(func(p): return Geometry2D.is_point_in_polygon(Vector2(q[0], q[1]), p)))
	var q := ShaderMaterial.new(); q.shader = load("res://src/fx/strap.gdshader"); q.set_shader_parameter("sway", wind); q.set_shader_parameter("shine", shine); q.set_shader_parameter("twig", _twig()); mats.append(q); var beds := {} # in squares, so that only the plants in view are drawn
	for z in spots: var k := Vector2i(floori(z[0] / 12.0), floori(z[1] / 12.0)); if beds.has(k): beds[k].append(z)
	else: beds[k] = [z]
	for l in beds.values(): var mm := _crowd(m, q, self); _sow(mm, l); grown.append([mm, l])
func _crowd(m: Mesh, q: Material, under_: Node3D) -> MultiMesh:
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = m; var n := MultiMeshInstance3D.new(); n.multimesh = mm; n.layers = 2; n.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; n.material_override = q; under_.add_child(n); return mm
var wood: ShaderMaterial
func grove(near: Array, turn_: Node3D) -> void: # trees that really stand close by, as the survey saw them
	if near.is_empty(): return
	rng.seed = 23; var tall: float = LIKE[like][4]; var m := beech(tall); wood = ShaderMaterial.new(); wood.shader = load("res://src/fx/strap.gdshader"); wood.set_shader_parameter("sway", 0.012); wood.set_shader_parameter("shine", 0.1); wood.set_shader_parameter("twig", _twig()); var beds := {}
	for t: PackedFloat32Array in near:
		var k := clampf(t[3] / tall, 0.35, 2.2); var c := Vector2i(floori(t[0] / 45.0), floori(t[2] / 45.0)); if not beds.has(c): beds[c] = []
		beds[c].append([Transform3D(Basis(Vector3.UP, _r(0, TAU)).scaled(Vector3(k, k * _r(0.9, 1.1), k)), Vector3(t[0], t[1] - 0.25, t[2])), Color(rng.randf(), rng.randf(), 0, 0)])
	for l in beds.values():
		var mm := _crowd(m, wood, turn_); mm.instance_count = l.size()
		for i in l.size(): mm.set_instance_transform(i, l[i][0]); mm.set_instance_custom_data(i, l[i][1])
## lo, hi: the house on the plan; deck: how far the deck reaches past it, in front and on the left
func plant(lo: Vector2, hi: Vector2, deck: float) -> void:
	for c in get_children(): remove_child(c); c.queue_free()
	mats.clear(); grown.clear(); if wood: mats.append(wood)
	cut = []; rng.seed = 11; var x0 := lo.x - deck; var z0 := lo.y - deck - 0.2; var a := []
	for i in 46: a.append([_r(x0 - 1.0, hi.x + 1.0), z0 - _r(0.5, 2.6), _r(0.7, 1.1), _r(0, TAU)])
	for i in 22: a.append([x0 - _r(0.5, 2.4), _r(z0, hi.y + 1.0), _r(0.7, 1.15), _r(0, TAU)])
	for i in 24: a.append([hi.x + _r(1.0, 7.0), _r(z0 - 2.0, hi.y), _r(0.7, 1.15), _r(0, TAU)])
	many(tussock(), a, 0.10, 0.12)
	many(flax(), [[x0 - 1.7, z0 - 1.3, 0.85, 0.3], [x0 - 2.9, z0 + 0.6, 1.0, 2.0], [x0 - 1.9, z0 + 3.4, 0.9, 4.1], [hi.x + 1.6, z0 - 0.9, 0.9, 1.1], [hi.x + 3.0, z0 + 0.7, 1.05, 5.0], [hi.x + 2.0, lo.y + 0.6, 0.8, 2.7], [x0 - 4.8, hi.y - 0.5, 1.1, 0.9], [hi.x + 5.2, z0 - 1.4, 1.0, 3.3]], 0.03, 0.5)
	many(cabbage(4.2), [[x0 - 4.6, z0 - 2.0, 1.0, 0.4], [hi.x + 5.6, z0 + 0.2, 0.86, 2.2], [x0 - 6.4, z0 + 1.6, 0.75, 4.0]], 0.02, 0.35); a = []
	for i in 40:
		var g := _r(-0.15, PI + 0.45); var r := _r(15, 34); var q := Vector2(cos(g) * r, sin(g) * r) # all round the back and the sides
		q += Vector2((x0 + hi.x) * 0.5 + signf(q.x) * maxf(0.0, (hi.x - x0) * 0.5 - 7.0), maxf(0.0, hi.y - 3.0))
		if a.any(func(e): return Vector2(e[0], e[1]).distance_to(q) < 3.6) or Rect2(x0, z0, hi.x - x0, hi.y - z0).grow(4.5).has_point(q): continue
		a.append([q.x, q.y, _r(0.65, 1.15), _r(0, TAU)])
	many(beech(LIKE[like][4]), a, 0.012, 0.1); a = []
	for i in 1500:
		var g := _r(0, TAU); var r := 2.0 + pow(rng.randf(), 0.7) * 13.0; var q := Vector2((x0 + hi.x) * 0.5, (z0 + hi.y) * 0.5) + Vector2(cos(g) * (r + (hi.x - x0) * 0.5 - 1.2), sin(g) * (r + (hi.y - z0) * 0.5 - 1.6))
		if q.x > x0 - 0.35 and q.x < hi.x + 0.4 and q.y > z0 - 0.35 and q.y < hi.y + 0.4: continue
		a.append([q.x, q.y, _r(0.7, 1.3), _r(0, TAU)])
	many(tuft(), a, 0.12, 0.05)
