extends Node
## What the game has to offer: furniture, finishes and paints, and the materials made from them.

const STYLES := {"mi": "Minimalist", "mo": "Modern", "co": "Contemporary", "ad": "Art Deco", "ab": "Abstract", "sc": "Scandinavian", "mc": "Mid-century", "in": "Industrial", "cs": "Coastal", "cl": "Classic"}
const FABRIC := {"boucle": ["shag", 0.30, 0.55, 0.12], "velvet": ["velvet", 0.28, 0.35, 0.55], "linen": ["linen", 0.27, 0.6, 0.08], "leather": ["leather", 0.5, 0.45, 0.0]}
var items := {}; var finishes := {}; var paint: Array = []; var sets := {}; var order: Array = []
var _models := {}; var _mats := {}; var _surf := {}

func _init() -> void:
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://assets/catalog.json"))
	for i in d.items:
		items[i.key] = i; order.append(i.key); i.price = Craft.fair(i.price)
		if i.kind == "bed": i["opts"] = {"made": ["Bedding", {"full": "Duvet and throw", "duvet": "Duvet", "bare": "None"}]}
	for f in d.finishes: finishes[f.key] = f; f.price = Craft.fair(f.price)
	paint = d.paint; sets = d.sets

## Pictures travel as small WebP files. The first time one is needed the phone turns it into ASTC, which its graphics chip draws straight from,
## and keeps that for next time. Until it is ready the texture is one plain colour, so nothing ever waits for it but the loading screen.
const PACK := 1 # raise this when the way pictures are kept changes
var _pics := {}; var _done := []; var _lock := Mutex.new(); var _jobs := {}; var asked := 0; var packed := 0; var astc := OS.has_feature("mobile") and RenderingServer.has_os_feature("astc"); var box := OS.get_cache_dir() + "/house-proud-pictures"
func pic(path: String) -> Texture2D:
	if path.ends_with(".jpg"): return load(path) if ResourceLoader.exists(path) else null
	if _pics.has(path): return _pics[path]
	if not FileAccess.file_exists(path): return null
	var im := Image.create(4, 4, false, Image.FORMAT_RGBA8); im.fill(Color(0.5, 0.5, 1.0) if path.contains("_n.") else Color(1, 0.75, 0) if path.contains("_r.") else Color(0.6, 0.58, 0.55)); var t := ImageTexture.create_from_image(im); _pics[path] = t; asked += 1
	_jobs[path] = WorkerThreadPool.add_task(_fetch.bind(path), false, "picture"); return t
func left() -> int: return _jobs.size()
func _fetch(path: String) -> void: # on another thread
	var im := make(path); _lock.lock(); _done.append([path, im]); _lock.unlock()
func make(path: String, always := false) -> Image:
	var b := FileAccess.get_file_as_bytes(path); var kept := "%s/%s_%d_%d.astc" % [box, path.get_file().get_basename(), b.size(), PACK]
	if astc and not always and FileAccess.file_exists(kept):
		var f := FileAccess.open(kept, FileAccess.READ); var w := f.get_32(); var h := f.get_32(); var n := f.get_32(); var d := f.get_buffer(n)
		if d.size() == n and n > 0 and f.get_32() == 0x4b4f: return Image.create_from_data(w, h, true, Image.FORMAT_ASTC_4x4, d)
	var im := Image.new()
	if (im.load_png_from_buffer(b) if path.ends_with(".png") else im.load_webp_from_buffer(b)) != OK: push_error("bad picture " + path); return Image.create(4, 4, false, Image.FORMAT_RGBA8)
	im.convert(Image.FORMAT_RGBA8)
	if not astc and not always:
		if im.get_width() > 4096: im.resize(im.get_width() / 2, im.get_height() / 2, Image.INTERPOLATE_BILINEAR)
		im.generate_mipmaps(); return im
	im.resize_to_po2(false, Image.INTERPOLATE_BILINEAR); im.generate_mipmaps(path.contains("_n.")); im = Glow.pack(im, path.contains("_a."), OS.get_processor_count() if im.get_width() >= 4096 else 1); packed += 1
	if not always and im.get_format() == Image.FORMAT_ASTC_4x4:
		DirAccess.make_dir_recursive_absolute(box); var f := FileAccess.open(kept + ".new", FileAccess.WRITE) # a full phone only means doing it again next time
		if f: var d := im.get_data(); f.store_32(im.get_width()); f.store_32(im.get_height()); f.store_32(d.size()); f.store_buffer(d); f.store_32(0x4b4f); f.close(); DirAccess.rename_absolute(kept + ".new", kept)
	return im
func _process(_dt: float) -> void: # hands a few finished pictures to the graphics chip with each frame
	var t := Time.get_ticks_usec()
	while _jobs and Time.get_ticks_usec() - t < 6000:
		_lock.lock(); var d: Array = _done.pop_front() if _done else []; _lock.unlock()
		if d.is_empty(): return
		WorkerThreadPool.wait_for_task_completion(_jobs[d[0]]); _jobs.erase(d[0]); if _pics.has(d[0]): (_pics[d[0]] as ImageTexture).set_image(d[1])

## The shape of a piece of furniture: {head, surf: [arrays], mesh: [ArrayMesh]}
func forget(land: String) -> void: # another place is on its way: the pictures of the old one, some 200 MB, are let go
	for k in _pics.keys(): if k.begins_with("res://assets/land/%s_" % land): _pics.erase(k)
	for k in _models.keys(): if k.begins_with(land + "_"): _models.erase(k)
func model(key: String, folder := "items") -> Dictionary:
	if _models.has(key): return _models[key]
	var b := FileAccess.get_file_as_bytes("res://assets/%s/%s.hpm" % [folder, key]); var n := b.decode_u32(4); var head: Dictionary = JSON.parse_string(b.slice(8, 8 + n).get_string_from_utf8()); var s := Glow.new().read_model(b, head.surf, 8 + n); var out := {"head": head, "surf": s, "mesh": []}
	for k in s.size():
		var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = s[k][0]; a[Mesh.ARRAY_NORMAL] = s[k][1]; a[Mesh.ARRAY_TANGENT] = s[k][2]; a[Mesh.ARRAY_TEX_UV] = s[k][3]; a[Mesh.ARRAY_COLOR] = s[k][5]; a[Mesh.ARRAY_INDEX] = _flip(s[k][6]); var lods := {}
		for q in head.surf[k].lods.size(): lods[head.surf[k].lods[q].e] = _flip(s[k][7 + q])
		var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a, [], lods); out.mesh.append(m)
	_models[key] = out; return out

## The land, cut into squares, so that only those in view are drawn
func land(key: String, side: int) -> Array:
	var b := FileAccess.get_file_as_bytes("res://assets/land/%s.hpm" % key); var n := b.decode_u32(4); var head: Dictionary = JSON.parse_string(b.slice(8, 8 + n).get_string_from_utf8()); return Glow.new().read_land(b, head.surf[0], 8 + n, side)
static func _flip(i: PackedInt32Array) -> PackedInt32Array: # Godot wants the front of a triangle clockwise
	var o := i.duplicate()
	for k in range(0, o.size(), 3): var t := o[k + 1]; o[k + 1] = o[k + 2]; o[k + 2] = t
	return o

func item_mat(key: String, k: int) -> ShaderMaterial:
	var id := "%s_%d" % [key, k]
	if _mats.has(id): return _mats[id]
	var it: Dictionary = items.get(key, {}); var h: Dictionary = model(key).head.surf[k]; var m := ShaderMaterial.new(); var fab: String = {"duvet": "linen", "sheet": "linen", "pillow": "linen", "throw": "boucle"}.get(h.get("part", ""), it.get("fabric", "")); m.shader = load("res://src/fx/leaf.gdshader") if h.cut else load("res://src/fx/item_weave.gdshader") if fab else load("res://src/fx/item.gdshader"); var p := "res://assets/items/" + id
	m.set_shader_parameter("ta", pic(p + "_a.webp"))
	if h.nmap: m.set_shader_parameter("tn", pic(p + "_n.webp")); m.set_shader_parameter("has_n", 1.0)
	if h.rmap: m.set_shader_parameter("tr", pic(p + "_r.webp")); m.set_shader_parameter("has_r", 1.0)
	m.set_shader_parameter("rough", h.rough); m.set_shader_parameter("metal", h.metal if h.rmap else minf(h.metal, 0.0)); m.set_shader_parameter("main_lum", maxf(0.02, h.main[0] * 0.2126 + h.main[1] * 0.7152 + h.main[2] * 0.0722))
	var tn := tones(key); m.set_shader_parameter("whole", tn.whole[k]); m.set_shader_parameter("leafy", 1.0 if items.get(key, {}).get("kind", "") == "plant" and tn.whole[k] < 0.5 else 0.0); m.set_shader_parameter("rest_lum", maxf(0.02, _lum(tn.sum[k][1], tn.n[k][1]))); if tn.whole[k] > 0.5 or items.get(key, {}).get("kind", "") == "plant": m.set_shader_parameter("main_lum", maxf(0.02, _lum(tn.sum[k][0], tn.n[k][0])))
	if fab: var f: Array = FABRIC[fab]; m.set_shader_parameter("weave", pic("res://assets/surf/%s_a.webp" % f[0])); m.set_shader_parameter("weave_n", pic("res://assets/surf/%s_n.webp" % f[0])); m.set_shader_parameter("weave_w", f[1]); m.set_shader_parameter("weave_k", f[2]); m.set_shader_parameter("sheen", f[3])
	_mats[id] = m; return m

static func _lum(c: Vector3, n: int) -> float: return (c.x * 0.2126 + c.y * 0.7152 + c.z * 0.0722) / maxi(1, n)
## What each surface of a piece is made up of: how many corners belong to the part that is coloured first, the rest and the lampshade, and their own colours added up
var _tones := {}
func tones(key: String) -> Dictionary:
	if _tones.has(key): return _tones[key]
	var m := model(key); var any := false; var plant: bool = items.get(key, {}).get("kind", "") == "plant" and key != "plant_palm"; var o := {"whole": [], "n": [], "sum": []}
	for k in m.surf.size():
		var x: PackedColorArray = m.surf[k][5]; if m.head.surf[k].has("part"): continue
		for i in range(0, x.size(), 7): if x[i].r > 0.5: any = true; break
	for k in m.surf.size():
		var x: PackedColorArray = m.surf[k][5]; var c: PackedByteArray = m.surf[k][4]; var w := 0.0 if (any or plant) and not m.head.surf[k].has("part") else 1.0; var n := [0, 0, 0]; var s := [Vector3.ZERO, Vector3.ZERO, Vector3.ZERO]
		for i in range(0, x.size(), maxi(1, x.size() / 3000)): var v := Vector3(c[i * 4], c[i * 4 + 1], c[i * 4 + 2]) / 255.0; var q := 2 if x[i].g > 0.5 else 0 if w > 0.5 or x[i].r > 0.5 or plant and v.y < maxf(v.x * 0.96, v.z) else 1; n[q] += 1; s[q] += v
		o.whole.append(w); o.n.append(n); o.sum.append(s)
	_tones[key] = o; return o
## The parts of a piece that can have a colour of their own: [[where it is saved, what it is called]]
## Towelling, coloured
var _cloth := {}
func cloth(c: String) -> ShaderMaterial:
	if not _cloth.has(c): var m := ShaderMaterial.new(); m.shader = load("res://src/fx/drape.gdshader"); m.set_shader_parameter("weave", pic("res://assets/surf/shag_a.webp")); m.set_shader_parameter("weave_n", pic("res://assets/surf/shag_n.webp")); m.set_shader_parameter("col", Color(c)); _cloth[c] = m
	return _cloth[c]
func parts(it: Dictionary) -> Array:
	var info: Dictionary = items.get(it.key, {}); var o := []
	if info.is_empty():
		var s: Dictionary = Craft.INFO[it.key].set
		if s.has("fin"): o.append(["fin", "Colour"])
		if s.has("tint") or it.key == "books": o.append(["tint", "Cloth" if it.key in Blind.ALL else "Books" if it.key == "books" else "Paper" if it.key == "b_paper" else "Towels" if Bath.INFO.has(it.key) else "Cushion"])
		if s.has("rod") or it.key in ["curtain", "sheer"]: o.append(["rod", "Rail"])
		if s.has("metal"): o.append(["metal", "Fitting" if info.is_empty() and Craft.INFO[it.key].has("lum") else "Metal"])
		return o
	var t := tones(it.key); var all := [0, 0, 0]; var kind: String = info.kind; var soft: bool = t.whole[0] < 0.5
	var made: Array = model(it.key).head.surf.map(func(s): return s.get("part", ""))
	for k in t.n.size(): if not made[k]: for q in 3: all[q] += t.n[k][q]
	var sum: int = all[0] + all[1] + all[2]; var lit: bool = info.lum > 0
	if all[0] > sum * 0.01: o.append(["tint", "Stand" if lit and all[2] > 0 else "Pot" if kind == "plant" and all[1] > 0 else "Cover" if soft and info.get("fabric", "") else "Colour"])
	if all[1] > sum * 0.01: o.append(["tint2", "Leaves" if kind == "plant" else "Legs and frame"])
	if all[2] > sum * 0.01: o.push_front(["tint3", "Shade"])
	if "duvet" in made: var how: String = it.get("made", "full"); if how != "bare": if how == "full": o.push_front(["throw", "Throw"])
	if "duvet" in made and it.get("made", "full") != "bare": o.push_front(["duvet", "Duvet"]); o.insert(1, ["sheet", "Sheet and pillows" if "pillow" in made else "Sheet"])
	return o

## A finish as saved: {"f": key, "c": "#rrggbb"}. Gives the material.
func surface(fin: Dictionary) -> ShaderMaterial:
	var id := "%s %s %s %s" % [fin.f, fin.get("c", ""), fin.get("c2", ""), fin.get("c3", "")]
	if _surf.has(id): return _surf[id]
	var f: Dictionary = finishes.get(fin.f, finishes.paint); var o: Dictionary = f.o; var s: Dictionary = sets[f.set]; var m := ShaderMaterial.new(); m.shader = load("res://src/fx/surface.gdshader"); var p := "res://assets/surf/%s" % f.set
	m.set_shader_parameter("ta", pic(p + "_a.webp")); m.set_shader_parameter("tn", pic(p + "_n.webp")); m.set_shader_parameter("tr", pic(p + "_r.webp")); m.set_shader_parameter("tex_w", s.w); m.set_shader_parameter("tex_h", s.w); m.set_shader_parameter("grain_x", s.grain == "x" and (int(f.pattern) in [1, 2, 3, 8] or o.has("veneer"))); m.set_shader_parameter("pattern", int(f.pattern))
	if o.has("piece"): var q: PackedStringArray = str(o.piece).split(","); m.set_shader_parameter("piece", Vector2(q[0].to_float(), q[1].to_float()))
	for k in ["gap", "bevel", "vary", "bump", "metal"]: if o.has(k): m.set_shader_parameter(k, str(o[k]).to_float())
	if o.has("turn"): m.set_shader_parameter("turn", deg_to_rad(str(o.turn).to_float()))
	if o.has("rough"): m.set_shader_parameter("rough_k", str(o.rough).to_float())
	var c := base_colour(fin); m.set_shader_parameter("tint", c); m.set_shader_parameter("tint2", Color(o.get("tint2", "#1c1c1d")))
	if int(f.pattern) == 10: var q := inks(fin); m.set_shader_parameter("tint", q[0]); m.set_shader_parameter("tint2", q[1]); m.set_shader_parameter("joint", q[2])
	if o.has("joint"): m.set_shader_parameter("joint", (c * 0.55 if s.g and o.has("own") else c).darkened(0.35) if o.joint == "self" else Color(o.joint))
	_surf[id] = m; return m

## What to multiply the picture by. Grey pictures are half bright, so their colour is doubled.
func base_colour(fin: Dictionary) -> Color:
	var f: Dictionary = finishes.get(fin.f, finishes.paint); var c := Color(1, 1, 1)
	if f.o.has("own"): c = Color(fin.get("c", "#ece5d8"))
	elif f.o.has("tint"): c = Color(f.o.tint)
	if sets[f.set].g: var l := c.srgb_to_linear() * 2.0; l.a = 1; c = l.linear_to_srgb()
	return c
## A wallpaper's three colours: the paper and its two inks
func ways(key: String) -> Array: return str(finishes[key].o.get("ways", "")).split(",", false)
func inks(fin: Dictionary) -> Array[Color]:
	var w: PackedStringArray = str(ways(fin.f)[0]).split("/"); return [Color(fin.get("c", w[0])), Color(fin.get("c2", w[1])), Color(fin.get("c3", w[2]))]
## The colour light picks up when it bounces off, linear.
func average(fin: Dictionary) -> Color:
	var f: Dictionary = finishes.get(fin.f, finishes.paint); var a: Array = sets[f.set].avg
	if int(f.pattern) == 10: var q := inks(fin); return q[0].srgb_to_linear().lerp(q[1].srgb_to_linear(), a[0]).lerp(q[2].srgb_to_linear(), a[1])
	var c := base_colour(fin).srgb_to_linear(); var r := Color(a[0] * c.r, a[1] * c.g, a[2] * c.b)
	if int(f.pattern) == 9: var d := Color(f.o.tint2).srgb_to_linear(); r = r.lerp(Color(d.r * a[0], d.g * a[1], d.b * a[2]), 0.5)
	return Color(minf(r.r, 0.92), minf(r.g, 0.92), minf(r.b, 0.92))

static func kelvin(k: float) -> Color: # colour of a warm or cool bulb, linear, brightness one
	var t := k / 100.0; var r := 255.0 if t <= 66 else 329.7 * pow(t - 60, -0.1332); var g := 99.47 * log(t) - 161.12 if t <= 66 else 288.12 * pow(t - 60, -0.0755); var b := 255.0 if t >= 66 else 0.0 if t <= 19 else 138.52 * log(t - 10) - 305.04
	var c := Color(clampf(r / 255, 0, 1), clampf(g / 255, 0, 1), clampf(b / 255, 0, 1)).srgb_to_linear(); var l := c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722; return Color(c.r / l, c.g / l, c.b / l)
