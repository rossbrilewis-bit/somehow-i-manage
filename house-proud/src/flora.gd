class_name Flora extends RefCounted
## Garden plants, hedges and trees: twigs from the picture leaves.webp on stems made here. Every plant is one mesh.
const N := 4 ## squares along one side of the picture
enum {BOX, BROAD, NARROW, MAPLE, ROUND, BIG, FERN, PALM, DAISY, DOME, SPIKE, BRUSH, SEED, GLOBE, HEART, ROSE}
static var _mat: ShaderMaterial
static func mat() -> ShaderMaterial:
	if not _mat:
		_mat = ShaderMaterial.new(); _mat.shader = load("res://src/fx/plant.gdshader"); _mat.set_shader_parameter("leaves", load("res://assets/surf/leaves.webp"))
	return _mat

## name, height, how leaves look, what flowers. f: colour of its flowers when none was chosen
const PLANTS := {
	"ball": ["Clipped ball", 0.6], "cone": ["Clipped cone", 1.3], "hydrangea": ["Hydrangea", 1.0, "#7f95cf"], "rose": ["Rose bush", 0.95, "#c9506a"], "lavender": ["Lavender", 0.55, "#7a68b8"], "agapanthus": ["Agapanthus", 0.95, "#5f76c8"],
	"flax": ["Flax (harakeke)", 1.6], "tussock": ["Red tussock", 0.8], "grass": ["Feather grass", 1.1], "fern": ["Fern", 0.7], "canna": ["Bird of paradise", 1.5, "#e07a2c"], "hosta": ["Hosta", 0.45], "daisy": ["Daisies", 0.45, "#f7f4ea"], "hebe": ["Hebe", 0.7, "#a98bc9"], "succulent": ["Succulents", 0.2], "veg": ["Vegetables", 0.35]}
const TREES := {
	"pohutukawa": ["Pōhutukawa", 5.0, "#b5202c"], "kowhai": ["Kōwhai", 4.5, "#e0a91e"], "cabbage": ["Cabbage tree", 4.2], "nikau": ["Nīkau palm", 5.0], "ponga": ["Tree fern (ponga)", 3.2], "olive": ["Olive", 3.0], "maple": ["Japanese maple", 3.0], "lemon": ["Lemon", 2.2, "#e8c62e"], "magnolia": ["Magnolia", 4.5, "#f3dfe2"], "birch": ["Silver birch", 6.0], "beech": ["Beech", 7.0]}
const HEDGES := {"box": ["Box", "#4f6b2c", BOX, 0.17], "griselinia": ["Griselinia", "#7d9a3e", BROAD, 0.24], "corokia": ["Corokia", "#6a705c", BOX, 0.17], "olive": ["Olive", "#7f8f6e", NARROW, 0.24], "photinia": ["Photinia (red tips)", "#5d7434", BROAD, 0.24], "beech": ["Copper beech", "#6e4334", ROUND, 0.22]}
const BEDS := {"cottage": ["Cottage garden", ["rose", "lavender", "daisy", "hydrangea", "daisy", "grass"]], "native": ["New Zealand natives", ["flax", "tussock", "hebe", "fern", "tussock"]], "tropical": ["Tropical", ["canna", "fern", "hosta", "canna"]], "lavender": ["All lavender", ["lavender"]], "hydrangea": ["All hydrangeas", ["hydrangea"]], "roses": ["Rose bed", ["rose", "rose", "lavender"]], "white": ["White garden", ["hydrangea", "daisy", "ball", "agapanthus"]], "grasses": ["Grasses", ["grass", "tussock", "grass"]], "agapanthus": ["Agapanthus", ["agapanthus"]], "veg": ["Kitchen garden", ["veg"]], "dry": ["Dry garden", ["succulent", "tussock", "succulent"]]}

var P := PackedVector3Array(); var M := PackedVector3Array(); var C := PackedColorArray(); var U := PackedVector2Array(); var I := PackedInt32Array(); var rng := RandomNumberGenerator.new(); var xf := Transform3D.IDENTITY; var k := 1.0 ## xf: where the plant being drawn stands; k: how many of its leaves are drawn
func r(a: float, b: float) -> float: return rng.randf_range(a, b)
func col(c: String, more := 0.12) -> Color: var q := Color(c).srgb_to_linear(); var v := 1.0 + r(-more, more); return Color(q.r * v * (1.0 + r(-0.05, 0.05)), q.g * v, q.b * v)
func pt(p: Vector3, n: Vector3, c: Color, a: float, u: Vector2) -> void:
	P.append(xf * p); M.append((xf.basis * n).normalized()); c.a = clampf(a, 0.05, 1.0); C.append(c); U.append(u)
func uv(tile: int, x: float, y: float) -> Vector2: return Vector2((tile % N + clampf(x, 0.004, 0.996)) / N, (tile / N + clampf(y, 0.004, 0.996)) / N)
## A twig from its foot along d. soft: which way it faces for the light, a0 and a1: how much sky at foot and tip, segs over 1: it bends down
func leaf(at: Vector3, d: Vector3, long: float, wide: float, tile: int, c: Color, soft: Vector3, a0: float, a1: float, segs := 1, droop := 0.0, spin := 0.0) -> void:
	d = d.normalized(); var side := d.cross(Vector3.UP); side = side.normalized() if side.length() > 0.05 else Vector3.RIGHT
	side = side.rotated(d, spin); var p := at; var b := P.size()
	for i in segs + 1:
		var t := float(i) / segs; var n := soft if soft != Vector3.ZERO else side.cross(d).normalized()
		pt(p - side * wide * 0.5, n, c, lerpf(a0, a1, t), uv(tile, 0, 1.0 - t)); pt(p + side * wide * 0.5, n, c, lerpf(a0, a1, t), uv(tile, 1, 1.0 - t))
		if i < segs: I.append_array([b, b + 1, b + 2, b + 1, b + 3, b + 2]); b += 2
		p += d * long / segs; d = (d + Vector3.DOWN * droop * (0.4 + 1.6 * t) / segs).normalized()
func strap(at: Vector3, d: Vector3, long: float, wide: float, droop: float, segs: int, c: Color, tip: Color, a0 := 0.25) -> void:
	d = d.normalized(); var side := d.cross(Vector3.UP); side = side.normalized() if side.length() > 0.05 else Vector3.RIGHT; var p := at; var b := P.size()
	for i in segs + 1:
		var t := float(i) / segs; var w := wide * 0.5 * (1.0 - pow(t, 3.0)) * (0.55 + 0.45 * minf(1.0, t * 4.0)); var n := side.cross(d).normalized(); var q := c.lerp(tip, t * t)
		pt(p - side * w, (n - side * 0.4).normalized(), q, lerpf(a0, 1.0, minf(1.0, t * 1.6)), Vector2(2, 0)); pt(p + side * w, (n + side * 0.4).normalized(), q, lerpf(a0, 1.0, minf(1.0, t * 1.6)), Vector2(2, 0))
		if i < segs: I.append_array([b, b + 1, b + 2, b + 1, b + 3, b + 2]); b += 2
		p += d * long / segs; d = (d + Vector3.DOWN * droop * (0.4 + 1.6 * t) / segs).normalized()
func stem(a: Vector3, b: Vector3, r0: float, r1: float, c: Color, dark := 0.7, n := 7) -> void:
	var d := (b - a).normalized(); var x := d.cross(Vector3.RIGHT if absf(d.x) < 0.8 else Vector3.UP).normalized(); var z := x.cross(d); var o := P.size()
	for i in n + 1:
		var g := TAU * i / n; var m := x * cos(g) + z * sin(g); var q := c * (0.86 + 0.28 * absf(sin(i * 2.3))); pt(a + m * r0, m, q, dark, Vector2(2, 0)); pt(b + m * r1, m, q, dark, Vector2(2, 0))
	for i in n: var q := o + i * 2; I.append_array([q, q + 1, q + 2, q + 1, q + 3, q + 2])
func ball(c: Vector3, s: float, q: Color, a := 0.8) -> void:
	var o := P.size()
	for y in 5:
		for x in 7: var t := PI * y / 4.0; var g := TAU * x / 6.0; var n := Vector3(sin(t) * cos(g), cos(t), sin(t) * sin(g)); pt(c + n * s, n, q, a, Vector2(2, 0))
	for y in 4:
		for x in 6: var e := o + y * 7 + x; I.append_array([e, e + 1, e + 7, e + 1, e + 8, e + 7])
## A cloud of twigs pointing out from the middle, dark inside
func cloud(c: Vector3, s: Vector3, n: int, size: float, tile: int, hue: String, floor_a := 0.35, tips := "") -> void:
	n = maxi(6, int(n * k)); size *= lerpf(1.25, 1.0, minf(1.0, k))
	for i in n:
		var t := (i + 0.5) / n; var y := 1.0 - 2.0 * t; var g := i * 2.399963 + r(-0.2, 0.2); var f := sqrt(maxf(0.0, 1.0 - y * y)); var d := Vector3(cos(g) * f, y, sin(g) * f); var deep := r(0.45, 0.95) if i % 3 else 0.4
		var out := (d + Vector3(r(-0.45, 0.45), 0.35 + r(-0.3, 0.3), r(-0.45, 0.45))).normalized(); var a := lerpf(floor_a, 1.0, clampf(deep * (0.55 + 0.45 * y), 0.0, 1.0)); var q := col(tips if tips and deep > 0.75 and y > -0.1 else hue)
		leaf(c + d * s * deep - out * size * 0.55, out, size, size, tile, q, (d + Vector3.UP * 0.4).normalized(), a * 0.55, a, 1, 0.0, r(0, TAU))
func blooms(c: Vector3, s: Vector3, n: int, size: float, tile: int, hue: String, face := 0.6) -> void:
	for i in maxi(2, int(n * minf(1.0, k * 1.3))):
		var g := i * 2.399963 + r(-0.5, 0.5); var y := r(-0.05, 1.0); var f := sqrt(1.0 - y * y * 0.98); var d := Vector3(cos(g) * f, y, sin(g) * f); var at := c + d * s * r(0.90, 1.02); var z := (d + Vector3.UP * face).normalized()
		flat(at, z, size * r(0.8, 1.15), tile, col(hue, 0.1))
func flat(at: Vector3, z: Vector3, size: float, tile: int, c: Color) -> void: # a flower that looks along z, a little cupped
	var x := z.cross(Vector3.UP if absf(z.y) < 0.9 else Vector3.RIGHT).normalized().rotated(z, r(0, TAU)); var y := z.cross(x); var o := P.size()
	pt(at + z * size * 0.10, z, c, 1.0, uv(tile, 0.5, 0.5))
	for i in 8: var g := TAU * i / 8.0; var u := Vector2(cos(g), sin(g)); u /= maxf(absf(u.x), absf(u.y)); pt(at + (x * u.x + y * u.y) * size * 0.5 - z * size * 0.10 * u.length(), (z + (x * u.x + y * u.y) * 0.4).normalized(), c, 0.95, uv(tile, 0.5 + u.x * 0.5, 0.5 + u.y * 0.5))
	for i in 8: I.append_array([o, o + 1 + i, o + 1 + (i + 1) % 8])

func plant(kind: String, h: float, tint := "") -> void:
	var fc: String = tint if tint else PLANTS[kind][2] if PLANTS[kind].size() > 2 else ""; var w := h
	match kind:
		"ball": cloud(Vector3(0, h * 0.5, 0), Vector3.ONE * h * 0.47, 330, 0.17, BOX, "#4f6b2c", 0.3)
		"cone":
			for i in 7: var t := i / 6.0; cloud(Vector3(0, h * (0.10 + 0.80 * t), 0), Vector3(h * 0.27 * (1.05 - t), h * 0.12, h * 0.27 * (1.05 - t)), int(110 * (1.15 - t)), 0.16, BOX, "#48642a", 0.4)
		"hydrangea": cloud(Vector3(0, h * 0.45, 0), Vector3(h * 0.6, h * 0.42, h * 0.6), 110, 0.34, ROUND, "#58762f"); blooms(Vector3(0, h * 0.45, 0), Vector3(h * 0.62, h * 0.5, h * 0.62), 26, 0.21, DOME, fc)
		"rose": cloud(Vector3(0, h * 0.48, 0), Vector3(h * 0.42, h * 0.42, h * 0.42), 90, 0.27, ROUND, "#4a6a2f"); blooms(Vector3(0, h * 0.5, 0), Vector3(h * 0.44, h * 0.48, h * 0.44), 22, 0.105, ROSE, fc)
		"lavender":
			for i in int(46 * k): var g := r(0, TAU); strap(Vector3(cos(g), 0, sin(g)) * r(0, 0.08), Vector3(cos(g) * 0.8, 1.0, sin(g) * 0.8), h * r(0.5, 0.7), 0.012, 0.3, 2, col("#8d9a7a"), col("#a3ad8f"))
			for i in int(14 * k) + 2: var g := i * 2.4; leaf(Vector3(cos(g), 0.4, sin(g)) * 0.10, Vector3(cos(g) * 0.55, 1.0, sin(g) * 0.55), h * r(0.75, 0.98), h * 0.62, SPIKE, col(fc), Vector3(cos(g) * 0.5, 0.8, sin(g) * 0.5), 0.5, 1.0, 1, 0.0, r(0, TAU))
		"agapanthus":
			for i in int(60 * k): var g := r(0, TAU); strap(Vector3(cos(g), 0, sin(g)) * r(0, 0.12), Vector3(cos(g) * 0.8, 1.0, sin(g) * 0.8), h * r(0.5, 0.75), 0.032, 1.9, 5, col("#4f7a35"), col("#7a9a4c"))
			for i in maxi(2, int(6 * k)): var g := i * 2.4; var t := Vector3(cos(g) * 0.2, h * r(0.85, 1.05), sin(g) * 0.2); stem(Vector3(cos(g) * 0.05, 0, sin(g) * 0.05), t, 0.006, 0.005, col("#6b8f45"), 0.8, 4); for q in 3: flat(t, Vector3(cos(q * 2.1), 0.5, sin(q * 2.1)).normalized(), 0.19, DOME, col(fc))
		"flax":
			for i in int(64 * k): var g := r(0, TAU); var lean := pow(rng.randf(), 0.8) * 0.75; var c := Color(0.13, 0.17, 0.07).lerp(Color(0.22, 0.25, 0.10), rng.randf()); strap(Vector3(cos(g), 0, sin(g)) * r(0.02, 0.2) * h * 0.6, Vector3(cos(g) * lean, 1.0, sin(g) * lean), h * r(0.7, 1.15), r(0.05, 0.08), r(0.5, 2.0) * (0.4 + lean), 6, c, c.lerp(Color(0.42, 0.33, 0.16), 0.3))
			for i in 2: var g := r(0, TAU); var t := Vector3(cos(g) * 0.3, h * r(1.25, 1.5), sin(g) * 0.3); stem(Vector3.ZERO, t, 0.013, 0.008, Color(0.10, 0.06, 0.04)); for q in 6: strap(t - t.normalized() * q * 0.11, Vector3(r(-1, 1), 0.7, r(-1, 1)), 0.12, 0.03, 0.0, 2, Color(0.20, 0.07, 0.04), Color(0.3, 0.1, 0.05), 0.8)
		"tussock":
			for i in int(170 * k): var g := r(0, TAU); var lean := pow(rng.randf(), 0.6); var c := Color(0.36, 0.23, 0.10).lerp(Color(0.52, 0.40, 0.20), rng.randf()); strap(Vector3(cos(g), 0, sin(g)) * r(0, 0.1), Vector3(cos(g) * lean, 1.0, sin(g) * lean), h * r(0.6, 1.1), 0.009, r(0.9, 2.2), 4, c, c.lightened(0.15))
		"grass":
			for i in int(120 * k): var g := r(0, TAU); var c := col("#7f9a4e"); strap(Vector3(cos(g), 0, sin(g)) * r(0, 0.1), Vector3(cos(g) * r(0.1, 0.8), 1.0, sin(g) * r(0.1, 0.8)), h * r(0.45, 0.75), 0.009, 1.2, 4, c, c.lightened(0.2))
			for i in int(9 * k) + 2: var g := i * 2.4; leaf(Vector3.ZERO, Vector3(cos(g) * 0.3, 1.0, sin(g) * 0.3), h * r(0.9, 1.1), h * 0.6, SEED, col("#d8c292"), Vector3.UP, 0.5, 1.0, 2, 0.3, r(0, TAU))
		"fern":
			for i in int(24 * k) + 3: var g := i * 2.4; leaf(Vector3(cos(g), 0, sin(g)) * 0.04, Vector3(cos(g) * r(0.5, 0.9), 1.0, sin(g) * r(0.5, 0.9)), h * r(1.15, 1.6), h * 0.42, FERN, col("#557538"), Vector3.ZERO, 0.35, 1.0, 6, 1.7)
		"canna":
			for i in int(16 * k) + 4: var g := i * 2.4; var e := Vector3(cos(g) * r(0.1, 0.35), r(0.35, 0.72), sin(g) * r(0.1, 0.35)) * h; stem(Vector3(cos(g), 0, sin(g)) * 0.05, e, 0.012, 0.008, col("#5b7a3a"), 0.5, 4); leaf(e, Vector3(cos(g) * 0.7, 1.0, sin(g) * 0.7), h * r(0.42, 0.55), h * 0.30, BIG, col("#4c7434"), Vector3.ZERO, 0.6, 1.0, 3, 0.8)
			for i in 3: var g := i * 2.1 + 0.5; var e := Vector3(cos(g) * 0.16, 0.95, sin(g) * 0.16) * h; stem(Vector3.ZERO, e, 0.009, 0.008, col("#5b7a3a"), 0.5, 4); for q in 5: strap(e, Vector3(cos(g) * 0.7 + r(-0.3, 0.3), r(0.2, 1.0), sin(g) * 0.7 + r(-0.3, 0.3)), 0.16, 0.035, 0.0, 2, col(fc), col(fc if q % 2 else "#3f58b0"), 0.9)
		"hosta":
			for i in int(30 * k) + 5: var g := i * 2.4; var ring := 0.35 + 0.65 * i / 30.0; var e := Vector3(cos(g) * ring * 0.45, 0.45 - 0.2 * ring, sin(g) * ring * 0.45) * h; leaf(e, Vector3(cos(g), 0.75 - 0.6 * ring, sin(g)), h * 0.62, h * 0.52, HEART, col("#6d9150"), Vector3.ZERO, 0.5, 1.0, 3, 0.9)
		"daisy": cloud(Vector3(0, h * 0.35, 0), Vector3(h * 0.7, h * 0.35, h * 0.7), 70, 0.19, BOX, "#6b8a46"); blooms(Vector3(0, h * 0.35, 0), Vector3(h * 0.72, h * 0.55, h * 0.72), 40, 0.062, DAISY, fc, 1.6)
		"hebe":
			cloud(Vector3(0, h * 0.45, 0), Vector3(h * 0.5, h * 0.42, h * 0.5), 130, 0.2, NARROW, "#6c8a4e")
			for i in int(26 * k): var g := i * 2.4; var y := r(0.1, 1.0); var d := Vector3(cos(g) * sqrt(1.0 - y * y * 0.9), y, sin(g) * sqrt(1.0 - y * y * 0.9)); leaf(Vector3(0, h * 0.45, 0) + d * h * 0.42, d + Vector3.UP * 0.5, 0.12, 0.10, SPIKE, col(fc), d, 0.8, 1.0, 1, 0.0, r(0, TAU))
		"succulent":
			for i in int(9 * k) + 3: var g := i * 2.4; var q := 0.09 * sqrt(i); flat(Vector3(cos(g) * q, 0.05 + r(0, 0.03), sin(g) * q), Vector3(r(-0.2, 0.2), 1, r(-0.2, 0.2)).normalized(), h * r(0.7, 1.2), ROSE, col(["#8fae95", "#a8b79c", "#b08a92", "#7f9e6b"][i % 4]))
		"veg":
			for i in int(12 * k) + 5: var g := i * 2.4; var t := i / 16.0; leaf(Vector3(cos(g), 0, sin(g)) * 0.03, Vector3(cos(g), 0.5 + 1.3 * (1.0 - t), sin(g)), h * r(0.6, 0.9), h * 0.55, HEART if rng.seed % 3 else BIG, col(["#7fa748", "#5f7f56", "#7a3f4c"][rng.seed % 3]), Vector3.ZERO, 0.5, 1.0, 3, 0.5)

func tree(kind: String, h: float, tint := "") -> void:
	var fc: String = tint if tint else TREES[kind][2] if TREES[kind].size() > 2 else ""
	if kind == "cabbage":
		var bark := Color(0.23, 0.19, 0.15); var fork := Vector3(0.05, h * 0.62, 0.03); stem(Vector3.ZERO, fork, 0.13, 0.10, bark, 0.8)
		for i in 5:
			var g := TAU * i / 5.0 + r(-0.3, 0.3); var e := fork + Vector3(cos(g) * r(0.35, 0.8), h * r(0.18, 0.34), sin(g) * r(0.35, 0.8)); stem(fork, e, 0.075, 0.055, bark, 0.7)
			for q in 100: var a := r(0, TAU); var y := r(-0.75, 1.0); var c := Color(0.15, 0.20, 0.07).lerp(Color(0.27, 0.31, 0.12), rng.randf()) if y > -0.4 else Color(0.40, 0.31, 0.19); strap(e, Vector3(cos(a) * sqrt(1.0 - y * y * 0.98), y, sin(a) * sqrt(1.0 - y * y * 0.98)), r(0.55, 0.85), 0.042, 0.7, 4, c, c.lightened(0.1))
		return
	if kind in ["nikau", "ponga"]:
		var nik := kind == "nikau"; var top := Vector3(0.06, h * (0.66 if nik else 0.78), 0.0); var L := h * (0.42 if nik else 0.5)
		for i in 8: var a := top * (i / 8.0); var e := top * ((i + 1) / 8.0); stem(a, e, 0.115 if nik else 0.10 + 0.012 * (i % 2), 0.108 if nik else 0.095, col("#7c7a6c" if nik else "#4a3a2c", 0.1), 0.75)
		if nik: stem(top, top + Vector3.UP * h * 0.12, 0.10, 0.15, col("#7f9a52"), 0.9); top += Vector3.UP * h * 0.12
		for i in 17: var g := i * 2.399963; var lift := r(0.75, 1.5) if i % 3 else 2.2; leaf(top, Vector3(cos(g), lift, sin(g)), L * r(0.9, 1.1), L * (0.42 if nik else 0.34), PALM if nik else FERN, col("#5d8038" if nik else "#4c6c36"), Vector3.ZERO, 0.4, 1.0, 8, 1.25 if nik else 2.1)
		if not nik:
			for i in 14: var g := i * 2.4; leaf(top - Vector3.UP * 0.05, Vector3(cos(g), 0.1, sin(g)), L * 0.6, L * 0.2, FERN, col("#6b4a2e"), Vector3.ZERO, 0.3, 0.6, 5, 2.6)
		return
	var L: Array = {"pohutukawa": [BROAD, "#4d6137", 1.25, 0.34], "kowhai": [NARROW, "#6f8f47", 0.95, 0.42], "olive": [NARROW, "#8b987a", 0.95, 0.36], "maple": [MAPLE, "#a2432c", 1.15, 0.38], "lemon": [BROAD, "#4f7a2c", 0.9, 0.27], "magnolia": [BROAD, "#5b7a3c", 0.9, 0.42], "birch": [ROUND, "#6f8a42", 0.62, 0.38], "beech": [ROUND, "#4f6a30", 0.85, 0.42]}[kind]
	if kind == "maple" and tint: L = [L[0], tint, L[2], L[3]]
	var bark: String = {"birch": "#d5d0c4", "olive": "#7d7364", "maple": "#6a5a50", "kowhai": "#6d6152"}.get(kind, "#5f5347"); var wide: float = h * 0.36 * L[2]; var up := h * (0.24 if kind not in ["birch", "lemon"] else 0.16); var multi := kind in ["pohutukawa", "olive", "birch"]; var limbs := 7 if kind != "birch" else 9
	var foot := h * 0.021 + 0.02; var fork := Vector3(r(-0.06, 0.06), up, r(-0.06, 0.06)); var crown := Vector3(0, up + (h - up) * 0.55, 0); stem(Vector3(0, -0.05, 0), Vector3(0, up * 0.3, 0), foot * 1.5, foot, col(bark), 0.55); stem(Vector3(0, up * 0.3, 0), fork, foot, foot * 0.85, col(bark), 0.6)
	if kind == "birch": stem(fork, Vector3(0, h * 0.9, 0), foot * 0.85, foot * 0.2, col(bark), 0.7)
	for i in limbs:
		var g := i * 2.399963 + r(-0.25, 0.25); var y := lerpf(0.10, 0.92, (i + 0.5) / limbs); var out := wide * sqrt(maxf(0.08, 1.0 - pow((y - 0.42) / 0.62, 2.0))) * 0.62; var e := Vector3(cos(g) * out, up + (h - up) * y * 0.86, sin(g) * out); var from := fork if not multi or i % 2 else fork * 0.6
		if kind == "birch": from = Vector3(0, up + (h - up) * y * 0.6, 0)
		var mid := from.lerp(e, 0.5) + Vector3(0, (h - up) * 0.05, 0); stem(from, mid, foot * 0.6, foot * 0.38, col(bark), 0.5, 6); stem(mid, e, foot * 0.38, foot * 0.14, col(bark), 0.5, 5)
		var s := Vector3(wide * 0.50, (h - up) * 0.21, wide * 0.50) * r(0.9, 1.1); cloud(e, s, int(84.0 * clampf(h / 4.0, 0.7, 1.3)), L[3] * clampf(h / 4.0, 0.75, 1.35), L[0], L[1], 0.28)
		if fc and kind != "maple":
			match kind:
				"pohutukawa": for q in int(17 * k): var d := Vector3(r(-1, 1), r(0.0, 1.2), r(-1, 1)).normalized(); leaf(e + d * s * 0.76, d + Vector3.UP * 0.6, 0.17, 0.17, BRUSH, col(fc), d, 0.9, 1.0, 1, 0.0, r(0, TAU))
				"kowhai": for q in int(60 * k): var d := Vector3(r(-1, 1), r(-0.6, 1.0), r(-1, 1)).normalized(); leaf(e + d * s * 0.85, Vector3(d.x * 0.3, -1.0, d.z * 0.3), 0.21, 0.15, SPIKE, col(fc), d, 1.0, 1.0, 1, 0.0, r(0, TAU))
				"lemon": for q in 4: var d := Vector3(r(-1, 1), r(-0.5, 0.6), r(-1, 1)).normalized(); ball(e + d * s * 0.95, 0.038, col(fc))
				"magnolia": blooms(e, s, 7, 0.24, ROSE, fc)

## A clipped hedge, w long, h high, d deep, standing in the middle
func hedge(kind: String, w: float, h: float, d: float, tint := "") -> void:
	var q: Array = HEDGES[kind]; var size: float = q[3]; var hue: String = tint if tint else q[1]; var each: float = 1.0 / (size * size * 0.17); var half := Vector3(w * 0.5, h, d * 0.5)
	for f in [[Vector3.UP, Vector3.RIGHT, Vector3.BACK, w, d, Vector3(0, h, 0)], [Vector3.BACK, Vector3.RIGHT, Vector3.UP, w, h, Vector3(0, h * 0.5, half.z)], [Vector3.FORWARD, Vector3.RIGHT, Vector3.UP, w, h, Vector3(0, h * 0.5, -half.z)], [Vector3.RIGHT, Vector3.BACK, Vector3.UP, d, h, Vector3(half.x, h * 0.5, 0)], [Vector3.LEFT, Vector3.BACK, Vector3.UP, d, h, Vector3(-half.x, h * 0.5, 0)]]:
		for i in int(f[3] * f[4] * each * k):
			var x := r(-0.5, 0.5) * float(f[3]); var y := r(-0.5, 0.5) * float(f[4]); var at: Vector3 = f[5] + f[1] * x + f[2] * y; var way: Vector3 = (f[0] * r(0.35, 0.8) + f[1] * r(-0.8, 0.8) + Vector3.UP * r(0.0, 0.9)).normalized(); var a := lerpf(0.55, 1.0, clampf(at.y / h, 0, 1)) if f[0].y < 0.5 else 1.0
			var c := col("#a5412f" if kind == "photinia" and not tint and at.y > h * 0.82 and rng.randf() < 0.6 else hue, 0.16); leaf(at - way * size * 0.72 - f[0] * size * 0.10, way, size, size, q[2], c, (f[0] + Vector3.UP * 0.25).normalized(), a * 0.45, a, 1, 0.0, r(0, TAU))
## A bed w by d full of plants, in rows from low in front (+z) to high behind
func bed(mix: String, w: float, d: float, tint := "") -> void:
	var l: Array = BEDS[mix][1]; var step := 0.42 if mix not in ["hydrangea", "tropical"] else 0.6; var nx := maxi(1, roundi(w / step)); var nz := maxi(1, roundi(d / step)); k = clampf(26.0 / (nx * nz), 0.22, 0.6)
	for z in nz:
		for x in nx:
			var back := 1.0 - (z + 0.5) / nz; var p: String = l[(rng.randi() % l.size() if l.size() > 1 else 0)]; var q := Vector3(((x + 0.5) / nx - 0.5) * w + r(-0.08, 0.08), 0, ((z + 0.5) / nz - 0.5) * d + r(-0.08, 0.08)); var h: float = PLANTS[p][1] * r(0.72, 0.95) * (0.8 + 0.35 * back)
			xf = Transform3D(Basis(Vector3.UP, r(0, TAU)), q.clamp(Vector3(-w * 0.5 + 0.12, 0, -d * 0.5 + 0.12), Vector3(w * 0.5 - 0.12, 0, d * 0.5 - 0.12))); plant(p, h, "#f6f4ee" if mix == "white" else tint if l.size() < 3 else "")
	xf = Transform3D.IDENTITY; k = 1.0
func mesh() -> ArrayMesh:
	var a := []; a.resize(Mesh.ARRAY_MAX); a[Mesh.ARRAY_VERTEX] = P; a[Mesh.ARRAY_NORMAL] = M; a[Mesh.ARRAY_COLOR] = C; a[Mesh.ARRAY_TEX_UV] = U; a[Mesh.ARRAY_INDEX] = I; var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); return m
func done() -> Dictionary: return {"mesh": mesh(), "mat": mat(), "raw": true}
static func make(seed_: int) -> Flora: var f := Flora.new(); f.rng.seed = seed_; return f
