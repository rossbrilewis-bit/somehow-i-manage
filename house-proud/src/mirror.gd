class_name Mirror extends Node3D
## A real mirror: the room drawn a second time from behind the glass, only while the mirror can be seen.
var view := SubViewport.new(); var cam := Camera3D.new(); var piece: Piece; var lo: Vector3; var hi: Vector3; static var best := 900
func make(p: Piece) -> void:
	piece = p; lo = p.box.position; hi = p.box.end; view.render_target_update_mode = SubViewport.UPDATE_DISABLED; view.use_hdr_2d = true; view.msaa_3d = Viewport.MSAA_2X; view.positional_shadow_atlas_size = 0; view.size = Vector2i(64, 64); add_child(view); view.add_child(cam); cam.cull_mask = 0b00111 | Person.HIDDEN; cam.far = 80000
	for n in p.nodes: n.layers = 8; var m: ShaderMaterial = n.material_override.duplicate(); m.shader = load("res://src/fx/item_mirror.gdshader"); m.set_shader_parameter("refl", view.get_texture()); m.set_shader_parameter("area", Vector4(p.raw.position.x, p.raw.position.y, p.raw.end.x, p.raw.end.y)); n.material_override = m
var last := []
static var tick := 0 ## counts on while somebody moves in front of the mirrors
func see(eye: Camera3D, env: Environment) -> void:
	var e := piece.global_transform.affine_inverse() * eye.global_position; var z := hi.z; var on := e.z > z + 0.05 and piece.visible and eye.is_position_in_frustum(piece.to_global((lo + hi) * 0.5)) or e.z > z + 0.05 and e.length() < 2.5
	var now := [on, eye.global_transform, eye.fov, piece.global_transform, best, tick, env.get_instance_id(), eye.get_viewport().get_visible_rect().size]; if now == last: return
	last = now; view.render_target_update_mode = SubViewport.UPDATE_ALWAYS if on else SubViewport.UPDATE_DISABLED
	if not on: return
	var w := hi.x - lo.x; var h := hi.y - lo.y; var d := e.z - z; var px := clampf(h / maxf(0.2, e.length()) / (2.0 * tan(deg_to_rad(eye.fov) * 0.5)) * eye.get_viewport().get_visible_rect().size.y * 2.0, 64, best); var s := Vector2i(int(px * w / h), int(px)); s = (s / 32 + Vector2i.ONE) * 32
	if absi(view.size.y - s.y) > view.size.y / 4: view.size = s
	cam.environment = env; cam.global_transform = piece.global_transform * Transform3D(Basis(Vector3.LEFT, Vector3.UP, Vector3.FORWARD), Vector3(e.x, e.y, 2.0 * z - e.z)); cam.keep_aspect = Camera3D.KEEP_HEIGHT; cam.set_frustum(h, Vector2(-((lo.x + hi.x) * 0.5 - e.x), (lo.y + hi.y) * 0.5 - e.y), d, 80000)
