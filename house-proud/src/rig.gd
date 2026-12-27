class_name Rig extends Node
## Runs the light tracer and hands its results to the graphics chip.
signal settled
var g := Glow.new(); var a := ImageTexture.new(); var b := ImageTexture.new(); var da := ImageTexture.new(); var db := ImageTexture.new()
var mixed := 1.0; var things := {}; var new_ones := {}; var rows := 0; var day := 1.0; var lamp := 1.0; var want := 0.0; var warm := false; var fade := 0.35; var quality := 1; var first := true; var last_pass := 0; var passes := 0; var focus := AABB() # the room being worked on. Its light comes first
var rest := false; var idle := 0.0 # the other rooms still wait for theirs

func _ready() -> void:
	RenderingServer.global_shader_parameter_set("bake_mix", 1.0); _fresh(1); process_priority = -5

func _fresh(n: int) -> void:
	rows = n; var h := Image.create_empty(2048, n, false, Image.FORMAT_RGBAH); var d := Image.create_empty(2048, n, false, Image.FORMAT_RGBA8); d.fill(Color(0.5, 0.5, 0.5))
	a = ImageTexture.create_from_image(h); b = ImageTexture.create_from_image(h); da = ImageTexture.create_from_image(d); db = ImageTexture.create_from_image(d); _bind()
func _bind() -> void:
	RenderingServer.global_shader_parameter_set("bake_a", a); RenderingServer.global_shader_parameter_set("bake_b", b); RenderingServer.global_shader_parameter_set("bake_da", da); RenderingServer.global_shader_parameter_set("bake_db", db)

## surf: [positions, normals, tangents, uvs, colours, ...] as the converters and the builder make them; triangles are at 6
func add_mesh(s: Array) -> int: return g.add_mesh(s[0], s[1], s[3], s[6], s[4])
func add(node: MeshInstance3D, mesh: int, xf: Transform3D, tint := Color.WHITE, glass := 0.0) -> int:
	var i := g.add_inst(mesh, xf, node != null)
	if tint != Color.WHITE or glass > 0: g.look_inst(i, tint, glass, true, -1)
	if node: node.set_instance_shader_parameter("bake_at", -1); things[i] = node; new_ones[i] = true
	return i
func remove(i: int) -> void: twins.erase(i); g.free_inst(i); things.erase(i); new_ones.erase(i)
var meter := Callable() ## evens out the light between the rooms, before it is handed over
var plenty := 1.0; var twins := {} ## meshes that borrow the light of another: open cupboard doors
var lift_at := Callable() ## how much was added to the light at a place
func probe(at: Vector3, rays: int) -> PackedFloat32Array:
	var p := g.probe(at, day, lamp, rays); var k: float = lift_at.call(at) if lift_at.is_valid() else 1.0
	if k > 1.0: k = 1.0 + (k - 1.0) / (1.0 + (p[0] + p[1] + p[2]) * 0.667 * k / maxf(0.0001, plenty)) # as Glow.more
	if k != 1.0: for i in p.size(): p[i] *= k
	return p
func flat(node: GeometryInstance3D, at: Vector3) -> void: # a good guess until the real light is ready
	var p := probe(at, 96); node.set_instance_shader_parameter("bake_flat", Vector3(p[0], p[1], p[2]))

## Light is worked out when something changes, for the room that changed and then for those open to it, and after that it stays as it is.
## everything: the whole house needs it (another hour, another sky, a house without saved light)
var everything := true; var around := Callable() ## the rooms open to the one being worked on, as boxes
signal finished ## nothing more will change
func ask(is_warm := true, soon := 0.0) -> void: want = maxf(0.001, soon); warm = is_warm and not first; everything = everything or not warm
## Has something come in whose own light is not worked out yet? Judging the brightness now would make the room flash.
var had_new := false
func raw() -> bool: return not new_ones.is_empty() or warm and had_new and last_pass < 3 and working()
func working() -> bool: return want > 0 or g.is_busy()
func done() -> bool: return not working() and not rest and not going

var going := false
func _go(from_here: bool, second: bool) -> void:
	var q: Array = [[5, 48], [7, 72], [9, 128]][quality]; var near := focus.size.x > 0 and not (second and everything); g.set_focus(focus.position if near else Vector3.ONE, focus.end if near else Vector3.ZERO); var l: Array = around.call() if near and around.is_valid() else []
	if near and not everything:
		g.focus_new(); for b: AABB in l: g.add_focus(b.position, b.end)
	g.set_threads(OS.get_processor_count() if first_time else mini(3, maxi(1, OS.get_processor_count() - 2))); first_time = false
	runs += 1; g.bake(q[0] if not from_here else q[0] - 2, q[1], from_here); passes = q[0]; rest = near and everything and not second; idle = 0.1 if not from_here else 2.5; going = true
	if not second: last_pass = 0
func quiet() -> void: g.stop(); want = 0.0; rest = false; going = false; new_ones.clear() # the house is left: nobody needs its light any more
var hold := false ## something is only being looked at: no work yet
var runs := 0 ## how often light was worked out: the tests count it
var first_time := true ## behind the loading screen it may use all there is; later it goes gently, so that the phone stays cool
func _process(dt: float) -> void:
	if hold: return
	if want > 0:
		want -= dt
		if want <= 0: want = 0.0; had_new = not new_ones.is_empty(); first = false; _go(warm, false)
	elif rest and not g.is_busy() and last_pass > 0: idle -= dt; if idle <= 0: _go(true, true)
	if (want <= 0 or new_ones.is_empty()) and g.take(): _push() # an answer from before the change knows nothing about what has just come in
	if going and not rest and want <= 0 and not g.is_busy():
		going = false; everything = false
		if last_pass > 0: finished.emit()
	if mixed < 1.0: mixed = minf(1.0, mixed + dt / fade); RenderingServer.global_shader_parameter_set("bake_mix", smoothstep(0.0, 1.0, mixed))
func show(left: Dictionary) -> void: _push(); new_ones = left
## Light from before is put back: true if every piece has its own again
func again(b: PackedByteArray) -> bool:
	if b.is_empty() or g.load_light(b) != 0: return false
	first = false; first_time = false; going = false; everything = false; rest = false; want = 0.0; last_pass = 0; new_ones.clear(); _push(); return true

func _push() -> void:
	var n := maxi(1, g.rows())
	if n != rows: _fresh(n); mixed = 1.0
	if meter.is_valid(): meter.call()
	var t := a; a = b; b = t; t = da; da = db; db = t
	b.update(Image.create_from_data(2048, n, false, Image.FORMAT_RGBAH, g.light_bytes(day, lamp))); db.update(Image.create_from_data(2048, n, false, Image.FORMAT_RGBA8, g.dir_bytes(day, lamp))); _bind()
	mixed = 0.0 if new_ones.is_empty() and last_pass > 0 else 1.0; last_pass += 1; RenderingServer.global_shader_parameter_set("bake_mix", 0.0 if mixed == 0.0 else 1.0)
	for i in things: if is_instance_valid(things[i]): things[i].set_instance_shader_parameter("bake_at", g.inst_at(i)); for tw in twins.get(i, []): if is_instance_valid(tw): tw.set_instance_shader_parameter("bake_at", g.inst_at(i))
	new_ones.clear(); settled.emit()
