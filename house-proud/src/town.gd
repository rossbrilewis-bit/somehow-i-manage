class_name Town extends Node3D
## The trees and houses that really stand on the land in view (from the airborne survey), drawn as simple shapes far away.
var mats: Array[ShaderMaterial] = []

func _many(m: Mesh, q: ShaderMaterial, n: int, far: float) -> MultiMesh:
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_colors = true; mm.use_custom_data = true; mm.mesh = m; mm.instance_count = n
	var i := MultiMeshInstance3D.new(); i.multimesh = mm; i.layers = 2; i.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; i.material_override = q; i.extra_cull_margin = far; add_child(i); mats.append(q); return mm
func make(name: String) -> void:
	var rng := RandomNumberGenerator.new(); rng.seed = 3
	var a := FileAccess.get_file_as_bytes("res://assets/land/%s_trees.bin" % name).to_float32_array(); var huts := FileAccess.get_file_as_bytes("res://assets/land/%s_huts.bin" % name).to_float32_array(); var b := PackedFloat32Array()
	for k in range(0, huts.size(), 14): # a simple house looks like clay from close by: trees stand there instead
		if Vector2(huts[k], huts[k + 2]).length() > 135.0: b.append_array(huts.slice(k, k + 14)); continue
		for t in 5: var u := rng.randf() * TAU; var r := huts[k + 3] * rng.randf_range(0.1, 0.6); a.append_array([huts[k] + cos(u) * r, huts[k + 1] - 0.5, huts[k + 2] + sin(u) * r, rng.randf_range(6.0, 12.0), huts[k + 10], huts[k + 11], huts[k + 12], huts[k + 13]])
	huts = b; var q := ShaderMaterial.new(); q.shader = load("res://src/fx/fir.gdshader"); q.set_shader_parameter("card", _cards()); var mm := _many(_cross(), q, a.size() / 8, 10.0)
	for i in a.size() / 8:
		var h := a[i * 8 + 3]; var w := h * rng.randf_range(0.36, 0.5); mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, rng.randf() * TAU) * Basis.from_scale(Vector3(w, h, w)), Vector3(a[i * 8], a[i * 8 + 1] - 0.3, a[i * 8 + 2]))); mm.set_instance_color(i, Color(a[i * 8 + 4], a[i * 8 + 5], a[i * 8 + 6], a[i * 8 + 7])); mm.set_instance_custom_data(i, Color(rng.randf(), rng.randf(), 0, 0))
	a = huts; q = ShaderMaterial.new(); q.shader = load("res://src/fx/hut.gdshader"); mm = _many(_hut(), q, a.size() / 14, 10.0)
	for i in a.size() / 14:
		var k := i * 14; mm.set_instance_transform(i, Transform3D(Basis(Vector3.UP, a[k + 5]) * Basis.from_scale(Vector3(minf(a[k + 3], 19.0), a[k + 6], minf(a[k + 4], 13.0))), Vector3(a[k], a[k + 1], a[k + 2]))); mm.set_instance_color(i, Color(a[k + 10], a[k + 11], a[k + 12], a[k + 13])); mm.set_instance_custom_data(i, Color(a[k + 7], a[k + 8], a[k + 9], rng.randf()))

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
static func _cards() -> Texture2D: # a conifer on the left, a leafy tree on the right
	if _card: return _card
	var im := Image.create(128, 128, false, Image.FORMAT_RGBA8); im.fill(Color(0.4, 0.4, 0.4, 0)); var r := RandomNumberGenerator.new(); r.seed = 9
	for y in range(3, 124):
		var t := y / 124.0; var tier := fposmod(t * 11.0, 1.0); var w := 30.0 * pow(t, 0.85) * (0.55 + 0.45 * tier) * r.randf_range(0.86, 1.05) + 0.8; var w2 := 30.0 * pow(t, 0.85) * (0.55 + 0.45 * tier) * r.randf_range(0.86, 1.05) + 0.8
		for x in range(int(32 - w), int(32 + w2) + 1): var k := r.randf_range(0.45, 0.85) * (0.62 + 0.38 * (1.0 - tier)); im.set_pixel(clampi(x, 0, 63), y, Color(k, k, k, 1))
	for i in 260:
		var g := r.randf() * TAU; var d := sqrt(r.randf()); var c := Vector2(96 + cos(g) * d * 24, 56 + sin(g) * d * 44); var k := r.randf_range(0.4, 0.75) + 0.25 * (1.0 - c.y / 110.0); var s := r.randf_range(2.5, 6.0)
		for y in range(maxi(0, int(c.y - s)), mini(127, int(c.y + s)) + 1): for x in range(maxi(66, int(c.x - s)), mini(126, int(c.x + s)) + 1): if Vector2(x, y).distance_to(c) < s: im.set_pixel(x, y, Color(k, k, k, 1))
	for y in range(96, 128): for x in range(94, 99): im.set_pixel(x, y, Color(0.4, 0.4, 0.4, 1))
	im.generate_mipmaps(); _card = ImageTexture.create_from_image(im); return _card
