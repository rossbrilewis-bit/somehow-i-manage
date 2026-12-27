class_name Town extends Node3D
## The trees and houses that really stand on the land in view (from the airborne survey), drawn as simple shapes far away.
var mats: Array[ShaderMaterial] = []; var near := []

func _many(m: Mesh, q: ShaderMaterial, n: int, far: float) -> MultiMesh:
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_colors = true; mm.use_custom_data = true; mm.mesh = m; mm.instance_count = n
	var i := MultiMeshInstance3D.new(); i.multimesh = mm; i.layers = 2; i.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; i.material_override = q; i.extra_cull_margin = far; add_child(i); mats.append(q); return mm
func make(name: String, info := {}) -> void:
	var rng := RandomNumberGenerator.new(); rng.seed = 3
	var a := FileAccess.get_file_as_bytes("res://assets/land/%s_trees.bin" % name).to_float32_array(); var huts := FileAccess.get_file_as_bytes("res://assets/land/%s_huts.bin" % name).to_float32_array(); var b := PackedFloat32Array()
	for k in range(0, huts.size(), 14): # a simple house looks like clay from close by: trees stand there instead
		if Vector2(huts[k], huts[k + 2]).length() > 135.0: b.append_array(huts.slice(k, k + 14)); continue
		for t in 5: var u := rng.randf() * TAU; var r := huts[k + 3] * rng.randf_range(0.1, 0.6); a.append_array([huts[k] + cos(u) * r, huts[k + 1] - 0.5, huts[k + 2] + sin(u) * r, rng.randf_range(6.0, 12.0), huts[k + 10], huts[k + 11], huts[k + 12], huts[k + 13]])
	var close: Array = [] # trees within a stone's throw get trunks and leaves of their own
	var far := PackedFloat32Array(); 
	for i in a.size() / 8:
		if Vector2(a[i * 8], a[i * 8 + 2]).length() < 150.0: close.append(a.slice(i * 8, i * 8 + 8))
		else: far.append_array(a.slice(i * 8, i * 8 + 8))
	close.sort_custom(func(p, q): return Vector2(p[0], p[2]).length() < Vector2(q[0], q[2]).length()); for t in close.slice(70): far.append_array(t)
	a = far; near = close.slice(0, 70)
	huts = b; b = PackedFloat32Array(); var tall := PackedFloat32Array()
	for k in range(0, huts.size(), 14):
		if huts[k + 6] > 13.0: tall.append_array(huts.slice(k, k + 14))
		else: b.append_array(huts.slice(k, k + 14))
	huts = b; var q := ShaderMaterial.new(); q.shader = load("res://src/fx/fir.gdshader"); q.set_shader_parameter("card", _cards()); q.set_shader_parameter("firs", {"beech": 0.72, "willow": 0.25, "kanuka": 0.2}.get(info.get("trees_like", "beech"), 0.06)); var mm := _many(_cross(), q, a.size() / 8, 10.0)
	for i in a.size() / 8:
		var h := a[i * 8 + 3]; var w := h * rng.randf_range(0.36, 0.5); mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, rng.randf() * TAU) * Basis.from_scale(Vector3(w, h, w)), Vector3(a[i * 8], a[i * 8 + 1] - 0.3, a[i * 8 + 2]))); mm.set_instance_color(i, Color(a[i * 8 + 4], a[i * 8 + 5], a[i * 8 + 6], a[i * 8 + 7])); mm.set_instance_custom_data(i, Color(rng.randf(), rng.randf(), 0, 0))
	a = huts; q = ShaderMaterial.new(); q.shader = load("res://src/fx/hut.gdshader"); mm = _many(_hut(), q, a.size() / 14, 10.0)
	for i in a.size() / 14:
		var k := i * 14; mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, a[k + 5]) * Basis.from_scale(Vector3(minf(a[k + 3], 19.0), a[k + 6], minf(a[k + 4], 13.0))), Vector3(a[k], a[k + 1], a[k + 2]))); mm.set_instance_color(i, Color(a[k + 10], a[k + 11], a[k + 12], a[k + 13])); mm.set_instance_custom_data(i, Color(a[k + 7], a[k + 8], a[k + 9], rng.randf()))

	if tall: # blocks of flats and offices
		mm = _many(_block(), q, tall.size() / 14, 10.0)
		for i in tall.size() / 14: var k := i * 14; mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, tall[k + 5]) * Basis.from_scale(Vector3(tall[k + 3], tall[k + 6], tall[k + 4])), Vector3(tall[k], tall[k + 1], tall[k + 2]))); mm.set_instance_color(i, Color(tall[k + 10], tall[k + 11], tall[k + 12], tall[k + 13])); mm.set_instance_custom_data(i, Color(tall[k + 7], tall[k + 8], tall[k + 9], rng.randf_range(0.0, 1.0)))
	for m in info.get("marks", []):
		if m[0] == "skytower": var t := MeshInstance3D.new(); t.mesh = _needle(m[3]); t.material_override = _mark(); t.position = Vector3(m[1], 0.0 - float(info.base) + 28.0, m[2]); t.layers = 2; t.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; add_child(t)
func _mark() -> ShaderMaterial: var q := ShaderMaterial.new(); q.shader = load("res://src/fx/mark.gdshader"); mats.append(q); return q
func _block() -> ArrayMesh: # a box one metre each way with a flat roof
	var P := PackedVector3Array(); var U := PackedVector2Array(); var N := PackedVector3Array(); var I := PackedInt32Array()
	for f in [[Vector3(0, 0, 1), Vector3(1, 0, 0)], [Vector3(0, 0, -1), Vector3(-1, 0, 0)], [Vector3(1, 0, 0), Vector3(0, 0, -1)], [Vector3(-1, 0, 0), Vector3(0, 0, 1)]]:
		var b := P.size(); var c: Vector3 = f[0] * 0.5; var s: Vector3 = f[1] * 0.5
		for v in [c - s + Vector3.DOWN * 0.1, c + s + Vector3.DOWN * 0.1, c + s + Vector3.UP, c - s + Vector3.UP]: P.append(v); U.append(Vector2.ZERO); N.append(f[0])
		I.append_array([b, b + 2, b + 1, b, b + 3, b + 2])
	var o := P.size(); for v in [Vector3(-0.5, 1, 0.5), Vector3(0.5, 1, 0.5), Vector3(0.5, 1, -0.5), Vector3(-0.5, 1, -0.5)]: P.append(v); U.append(Vector2(1, 0)); N.append(Vector3.UP)
	I.append_array([o, o + 2, o + 1, o, o + 3, o + 2]); return _mesh(P, U, N, I)
func _needle(high: float) -> ArrayMesh: # the Sky Tower: a thin shaft, a drum near the top, a mast
	var P := PackedVector3Array(); var U := PackedVector2Array(); var N := PackedVector3Array(); var I := PackedInt32Array(); var k := high / 328.0
	var ring := [[0.0, 9.0], [30.0, 6.2], [176.0, 6.0], [182.0, 11.0], [186.0, 15.5], [194.0, 15.5], [197.0, 12.5], [205.0, 13.0], [213.0, 13.0], [216.0, 8.0], [226.0, 6.5], [232.0, 5.5], [234.0, 2.6], [270.0, 2.2], [271.0, 1.3], [328.0, 0.5]]
	for r in ring.size(): for s in 13: var g := TAU * s / 12.0; P.append(Vector3(cos(g) * ring[r][1], ring[r][0], sin(g) * ring[r][1]) * k); N.append(Vector3(cos(g), 0, sin(g))); U.append(Vector2(1.0 if ring[r][0] > 180.0 and ring[r][0] < 214.0 else 0.0, 0))
	for r in ring.size() - 1: for s in 12: var a := r * 13 + s; I.append_array([a, a + 13, a + 1, a + 1, a + 13, a + 14])
	return _mesh(P, U, N, I)
func _cross() -> ArrayMesh:
	var P := PackedVector3Array(); var U := PackedVector2Array(); var I := PackedInt32Array()
	for k in 3:
		var d := Vector3(cos(k * PI / 3), 0, sin(k * PI / 3)) * 0.5; var b := P.size(); P.append_array([-d, d, d + Vector3.UP, -d + Vector3.UP]); U.append_array([Vector2(0, 1), Vector2(1, 1), Vector2(1, 0), Vector2(0, 0)]); I.append_array([b, b + 1, b + 2, b, b + 2, b + 3])
	return _mesh(P, U, PackedVector3Array(), I)
func _hut() -> ArrayMesh: # one metre each way: walls to 0.68, a gable roof above; it goes down into the slope
	var P := PackedVector3Array(); var U := PackedVector2Array(); var N := PackedVector3Array(); var I := PackedInt32Array(); var e := 0.66
	var face := func(c: Array, n: Vector3, r: float) -> void:
		var b := P.size()
		for p in c: P.append(p); U.append(Vector2(r, 0)); N.append(n)
		for t in range(1, c.size() - 1): I.append_array([b, b + t + 1, b + t])
	face.call([Vector3(-0.5, -0.5, 0.5), Vector3(0.5, -0.5, 0.5), Vector3(0.5, e, 0.5), Vector3(-0.5, e, 0.5)], Vector3(0, 0, 1), 0.0); face.call([Vector3(0.5, -0.5, -0.5), Vector3(-0.5, -0.5, -0.5), Vector3(-0.5, e, -0.5), Vector3(0.5, e, -0.5)], Vector3(0, 0, -1), 0.0)
	face.call([Vector3(0.5, -0.5, 0.5), Vector3(0.5, -0.5, -0.5), Vector3(0.5, e, -0.5), Vector3(0.5, 1, 0), Vector3(0.5, e, 0.5)], Vector3(1, 0, 0), 0.0); face.call([Vector3(-0.5, -0.5, -0.5), Vector3(-0.5, -0.5, 0.5), Vector3(-0.5, e, 0.5), Vector3(-0.5, 1, 0), Vector3(-0.5, e, -0.5)], Vector3(-1, 0, 0), 0.0)
	face.call([Vector3(-0.54, e - 0.03, 0.55), Vector3(0.54, e - 0.03, 0.55), Vector3(0.54, 1.02, 0), Vector3(-0.54, 1.02, 0)], Vector3(0, 0.55, 0.37).normalized(), 1.0); face.call([Vector3(0.54, e - 0.03, -0.55), Vector3(-0.54, e - 0.03, -0.55), Vector3(-0.54, 1.02, 0), Vector3(0.54, 1.02, 0)], Vector3(0, 0.55, -0.37).normalized(), 1.0)
	return _mesh(P, U, N, I)
func _mesh(P: PackedVector3Array, U: PackedVector2Array, N: PackedVector3Array, I: PackedInt32Array) -> ArrayMesh:
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = P; a[Mesh.ARRAY_TEX_UV] = U; a[Mesh.ARRAY_INDEX] = I
	if N: a[Mesh.ARRAY_NORMAL] = N
	var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m
static var _card: Texture2D
static func _cards() -> Texture2D: # a conifer on the left, a leafy tree on the right, built up from many small dabs, light on top of dark
	if _card: return _card
	var n := 256; var im := Image.create(n * 2, n, false, Image.FORMAT_RGBA8); im.fill(Color(0.4, 0.4, 0.4, 0)); var r := RandomNumberGenerator.new(); r.seed = 9
	var dab := func(c: Vector2, w: float, h: float, k: float, x0: int) -> void:
		for y in range(maxi(0, int(c.y - h)), mini(n - 1, int(c.y + h)) + 1): for x in range(maxi(x0 + 1, int(c.x - w)), mini(x0 + n - 2, int(c.x + w)) + 1): if pow((x - c.x) / w, 2.0) + pow((y - c.y) / h, 2.0) < 1.0: var v := k * r.randf_range(0.86, 1.1); im.set_pixel(x, y, Color(v, v, v, 1))
	for y in range(8, 250): for x in range(126, 131): im.set_pixel(x, y, Color(0.3, 0.3, 0.3, 1))
	for i in 3000: # branches of a conifer, drooping, the outer ends lighter
		var t := pow(float(i) / 3000.0, 0.8); t = clampf(t + r.randf_range(-0.03, 0.03), 0.0, 1.0); var tier := fposmod(t * 13.0 + r.randf_range(-0.2, 0.2), 1.0); var w := 60.0 * pow(t, 0.9) * (0.62 + 0.38 * tier); var x := r.randf_range(-1.0, 1.0); dab.call(Vector2(128 + x * w, 6 + t * 236 + absf(x) * 7.0), 3.4, 1.7, 0.34 + 0.34 * absf(x) + 0.22 * (1.0 - tier) + 0.10 * (1.0 - t), 0)
	for y in range(150, 256): for x in range(377 + (256 - y) / 40, 389 - (256 - y) / 40): im.set_pixel(x, y, Color(0.34, 0.34, 0.34, 1))
	var tufts := []
	for i in 34: var g := r.randf() * TAU; var d := pow(r.randf(), 0.6); tufts.append([Vector2(383 + cos(g) * d * 84, 104 + sin(g) * d * 74), r.randf_range(20.0, 36.0) * (1.15 - 0.4 * d)])
	tufts.sort_custom(func(a, b): return a[0].y > b[0].y) # the lower ones first, the sunny tops over them
	for q in tufts:
		for i in 190: var g := r.randf() * TAU; var d := sqrt(r.randf()); var o := Vector2(cos(g) * d, sin(g) * d * 0.72); var up := -o.y; dab.call(q[0] + o * q[1], r.randf_range(1.6, 3.4), r.randf_range(1.2, 2.4), clampf(0.50 + 0.36 * up + 0.12 * (1.0 - q[0].y / 180.0) + r.randf_range(-0.10, 0.10), 0.16, 1.0), 256)
	im.generate_mipmaps(); _card = ImageTexture.create_from_image(im); return _card
