class_name Drops extends MeshInstance3D
## Rain or snow round the camera: a box full of drops that goes along with it. They hang still while somebody is decorating, as everything outside does.
var mat := ShaderMaterial.new(); var kind := ""
func _init() -> void:
	mat.shader = load("res://src/fx/drops.gdshader"); material_override = mat; layers = 2; cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; custom_aabb = AABB(Vector3.ONE * -500, Vector3.ONE * 1000); var r := RandomNumberGenerator.new(); r.seed = 3
	var P := PackedVector3Array(); var U := PackedVector2Array(); var I := PackedInt32Array(); var N := 3600
	for i in N:
		var p := Vector3(r.randf(), r.randf(), r.randf()); var b := P.size()
		for c in [Vector2(-1, -1), Vector2(1, -1), Vector2(1, 1), Vector2(-1, 1)]: P.append(p); U.append(c)
		I.append_array([b, b + 1, b + 2, b, b + 2, b + 3])
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = P; a[Mesh.ARRAY_TEX_UV] = U; a[Mesh.ARRAY_INDEX] = I; var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); mesh = m
func fall(w: String, light: Vector3, dry: Array) -> void: kind = w; mat.set_shader_parameter("snow", 1.0 if w == "snow" else 0.0); mat.set_shader_parameter("sky_col", light); keep(dry)
func keep(dry: Array) -> void:
	var a := PackedVector4Array(); var t := PackedFloat32Array(); for q in dry.slice(0, 24): a.append(Vector4(q[0].x - 0.15, q[0].y - 0.15, q[1].x + 0.15, q[1].y + 0.15)); t.append(q[2] + 0.3)
	mat.set_shader_parameter("many", a.size())
	while a.size() < 24: a.append(Vector4.ZERO); t.append(-100.0)
	mat.set_shader_parameter("rooms", a); mat.set_shader_parameter("tops", t)
