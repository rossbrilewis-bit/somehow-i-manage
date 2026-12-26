class_name Joinery
## What a joiner makes: wall panelling, windows, doors and cupboard fronts, to any size.
const MOULDS := {"": "Plain", "shaker": "Shaker", "batten": "Board and batten", "picture": "Picture frame", "raised": "Raised panels", "grid": "Square grid", "flute": "Fluted"}
## Windows and doors: what each starts as. bars: how many leaves side by side; gx, gy: small panes in each leaf.
const OPEN := {
	"slider": {"name": "Ranch slider", "w": 2.6, "h": 2.4, "sill": 0.0, "bars": 2, "gx": 1, "gy": 1}, "bifold": {"name": "Bifold doors", "w": 3.2, "h": 2.4, "sill": 0.0, "bars": 4, "gx": 1, "gy": 1}, "french": {"name": "French doors", "w": 1.6, "h": 2.2, "sill": 0.0, "bars": 2, "gx": 2, "gy": 5},
	"picture": {"name": "Picture window", "w": 2.0, "h": 1.5, "sill": 0.7, "bars": 1, "gx": 1, "gy": 1}, "casement": {"name": "Casement", "w": 1.4, "h": 1.2, "sill": 0.95, "bars": 2, "gx": 1, "gy": 1}, "awning": {"name": "Awning window", "w": 1.2, "h": 0.6, "sill": 1.5, "bars": 1, "gx": 1, "gy": 1},
	"sash": {"name": "Sash window", "w": 0.95, "h": 1.6, "sill": 0.6, "bars": 1, "gx": 2, "gy": 2}, "steel": {"name": "Steel grid", "w": 2.4, "h": 2.3, "sill": 0.0, "bars": 1, "gx": 5, "gy": 4}}
const DOORS := {"flush": "Flush", "shaker": "Shaker", "three": "Three panel", "four": "Four panel", "six": "Six panel", "groove": "Cottage", "half": "Half glazed", "glazed": "Glazed", "pair": "Double glazed", "barn": "Barn door", "plank": "Plank front door", "garage": "Garage door", "gap": "Open doorway"}
const WIDE := {"pair": 1.5, "garage": 4.8, "gap": 1.2, "plank": 1.0}
const FRAMES := ["#1f1f1f", "#f2f0ea", "#8a8d8c", "#4a4641", "#6b4a30", "#2f4038", "#2c3a4a", "#b7a284"]
const METALS := ["#2a2826", "#b08d57", "#c9c9c6", "#8c5a3c", "#f2f0ea"]

## What is left of a wall between its holes: upright pieces, from top to bottom
static func spare(holes: Array, x0: float, x1: float, y0: float, y1: float) -> Array:
	var xs := [x0, x1]; var o := []
	for h: Rect2 in holes: if h.end.y > y0 + 0.01 and h.position.y < y1 - 0.01: for x in [h.position.x, h.end.x]: if x > x0 and x < x1: xs.append(x)
	xs.sort()
	for i in xs.size() - 1:
		if xs[i + 1] - xs[i] < 0.03: continue
		var c: float = (xs[i] + xs[i + 1]) * 0.5; var ys := [[y0, y1]]
		for h: Rect2 in holes:
			if c < h.position.x or c > h.end.x: continue
			var n := []
			for q in ys:
				if h.end.y <= q[0] or h.position.y >= q[1]: n.append(q); continue
				if h.position.y - q[0] > 0.03: n.append([q[0], h.position.y])
				if q[1] - h.end.y > 0.03: n.append([h.end.y, q[1]])
			ys = n
		for q in ys: o.append(Rect2(xs[i], q[0], xs[i + 1] - xs[i], q[1] - q[0]))
	return o
static func strip(b: Buf, fr: Transform3D, xa: float, ya: float, xb: float, yb: float, d: float, z := 0.0) -> void: if xb - xa > 0.004 and yb - ya > 0.004: b.box(fr, Vector3(xa, ya, z), Vector3(xb, yb, z + d), "xXyYZ", 0.2)
static func frame(b: Buf, fr: Transform3D, r: Rect2, w: float, d: float) -> void: # four strips round the inside of r
	var a := r.position; var e := r.end; strip(b, fr, a.x, a.y, a.x + w, e.y, d); strip(b, fr, e.x - w, a.y, e.x, e.y, d); strip(b, fr, a.x + w, a.y, e.x - w, a.y + w, d); strip(b, fr, a.x + w, e.y - w, e.x - w, e.y, d)
## One kind of panelling over one free piece of wall
static func mould(b: Buf, fr: Transform3D, kind: String, r: Rect2) -> void:
	var a := r.position; var e := r.end; var W := r.size.x; var H := r.size.y
	match kind:
		"shaker":
			var s := minf(0.09, minf(W, H) * 0.3); frame(b, fr, r, s, 0.012); var n := maxi(1, roundi((W - s) / 0.62))
			for i in range(1, n): var x := a.x + s * 0.5 + (W - s) * i / n; strip(b, fr, x - s * 0.5, a.y + s, x + s * 0.5, e.y - s, 0.012)
			if H > 1.7: for q in spare([], a.x + s, e.x - s, a.y, e.y): strip(b, fr, a.x + s, a.y + H * 0.42, e.x - s, a.y + H * 0.42 + s, 0.0119)
		"batten":
			strip(b, fr, a.x, e.y - 0.09, e.x, e.y, 0.018); var n := maxi(1, roundi(W / 0.42))
			for i in n + 1: var x := a.x + 0.0225 + (W - 0.045) * i / n; strip(b, fr, x - 0.0225, a.y, x + 0.0225, e.y - 0.09, 0.015)
		"picture", "raised":
			var rows := [[a.y, e.y]] if H < 1.75 else [[a.y, a.y + 0.86], [a.y + 0.80, e.y]]; var n := maxi(1, roundi(W / (0.72 if H < 1.75 else 0.86))); var g := 0.10
			for q in rows:
				for i in n:
					var x := a.x + W * i / n + (g if i == 0 else g * 0.5); var y: float = q[0] + g; var p := Rect2(x, y, a.x + W * (i + 1) / n - (g if i == n - 1 else g * 0.5) - x, q[1] - g - y)
					if p.size.x < 0.12 or p.size.y < 0.12: continue
					frame(b, fr, p, 0.030, 0.009); frame(b, fr, p.grow(-0.008), 0.013, 0.017)
					if kind == "raised" and minf(p.size.x, p.size.y) > 0.24: var c := p.grow(-0.075); strip(b, fr, c.position.x, c.position.y, c.end.x, c.end.y, 0.010)
		"grid":
			var n := maxi(1, roundi(W / 0.6)); var m := maxi(1, roundi(H / 0.6)); var s := 0.045
			for i in n + 1: var x := a.x + s * 0.5 + (W - s) * i / n; strip(b, fr, x - s * 0.5, a.y, x + s * 0.5, e.y, 0.018)
			for j in m + 1: var y := a.y + s * 0.5 + (H - s) * j / m; for i in n: strip(b, fr, a.x + s + (W - s) * i / n, y - s * 0.5, a.x + (W - s) * (i + 1) / n, y + s * 0.5, 0.0178)
		"flute":
			var n := maxi(1, roundi(W / 0.05)); var s := W / n
			for i in n: var x := a.x + s * i; strip(b, fr, x + s * 0.16, a.y, x + s * 0.84, e.y, 0.010); strip(b, fr, x + s * 0.30, a.y, x + s * 0.70, e.y, 0.015)

## A leaf with sunk panels or openings: the front is at z1. through: the cells are holes (for glass)
static func leaf(b: Buf, fr: Transform3D, r: Rect2, z0: float, z1: float, cells: Array, sink: float, through := false, back := true, most := 0.14) -> void:
	var X := fr.basis.x; var Y := fr.basis.y; var Z := fr.basis.z; var hx := []; var hy := []; var P := func(x: float, y: float, z: float) -> Vector3: return fr * Vector3(x, y, z)
	for c: Rect2 in cells:
		hx.append_array([c.position.x, c.end.x]); hy.append_array([c.position.y, c.end.y])
		if not through and c.size.x > 0.03: hx.append_array([c.position.x + 0.008, c.end.x - 0.008])
		if not through and c.size.y > 0.03: hy.append_array([c.position.y + 0.008, c.end.y - 0.008])
	# Every surface that meets another shares its corners. Where they differ, the sky shows through as white dots.
	var xs := Buf.lines(r.position.x, r.end.x, hx, most); var ys := Buf.lines(r.position.y, r.end.y, hy, most); var part := func(l: PackedFloat32Array, a: float, e: float) -> PackedFloat32Array:
		var o := PackedFloat32Array()
		for v in l: if v > a - 0.0004 and v < e + 0.0004: o.append(v - a)
		return o
	b.sheet(P.call(0, 0, z1), X, Y, xs, ys, cells); var ax: PackedFloat32Array = part.call(xs, r.position.x, r.end.x); var ay: PackedFloat32Array = part.call(ys, r.position.y, r.end.y); var th := PackedFloat32Array([0, z1 - z0])
	if back: var bx := PackedFloat32Array(Array(xs).map(func(v): return -v)); bx.reverse(); b.sheet(P.call(0, 0, z0), -X, Y, bx, ys, cells.map(func(c): return Rect2(-c.end.x, c.position.y, c.size.x, c.size.y)) if through else [])
	b.sheet(P.call(r.position.x, r.position.y, z0), Z, Y, th, ay); b.sheet(P.call(r.end.x, r.position.y, z1), -Z, Y, th, ay); b.sheet(P.call(r.position.x, r.position.y, z0), X, Z, ax, th); b.sheet(P.call(r.position.x, r.end.y, z1), X, -Z, ax, th); var d := z1 - z0 if through else sink
	for c: Rect2 in cells:
		var w: PackedFloat32Array = part.call(xs, c.position.x, c.end.x); var h: PackedFloat32Array = part.call(ys, c.position.y, c.end.y); var k := PackedFloat32Array([0, d]); var a := c.position; var e := c.end
		b.sheet(P.call(a.x, a.y, z1), -Z, Y, k, h); b.sheet(P.call(e.x, a.y, z1 - d), Z, Y, k, h); b.sheet(P.call(a.x, a.y, z1), X, -Z, w, k); b.sheet(P.call(a.x, e.y, z1 - d), X, Z, w, k)
		if not through: b.sheet(P.call(a.x, a.y, z1 - d), X, Y, w, h)
static func cells(r: Rect2, side: float, top: float, bottom: float, nx: int, ny: int, mid: float) -> Array:
	var o := []; var i0 := Rect2(r.position + Vector2(side, bottom), r.size - Vector2(side * 2, top + bottom)); var w := (i0.size.x - mid * (nx - 1)) / nx; var h := (i0.size.y - mid * (ny - 1)) / ny
	if w < 0.02 or h < 0.02: return o
	for j in ny: for i in nx: o.append(Rect2(i0.position + Vector2(i * (w + mid), j * (h + mid)), Vector2(w, h)))
	return o
static func grooves(r: Rect2, every: float, w: float) -> Array:
	var o := []; var n := maxi(2, roundi(r.size.x / every))
	for i in range(1, n): o.append(Rect2(r.position.x + r.size.x * i / n - w * 0.5, r.position.y, w, r.size.y))
	return o

## Builds a window in its hole. b: the frame, h: handles. Gives back the panes of glass: [x0, y0, x1, y1, z]
static func window(b: Buf, h: Buf, fr: Transform3D, R: Rect2, o: Dictionary, t: float, leaves := []) -> Array:
	var kind: String = o.type; var n := clampi(int(o.get("bars", 1)), 1, 8); var gx := clampi(int(o.get("gx", 1)), 1, 8); var gy := clampi(int(o.get("gy", 1)), 1, 8); var x0 := R.position.x; var x1 := R.end.x; var y0 := R.position.y; var y1 := R.end.y; var z0 := -t * 0.5 - 0.045; var panes := []; var cur := [b]
	var fw: float = {"steel": 0.026, "picture": 0.045}.get(kind, 0.035); var low := 0.025 if y0 < 0.05 else fw; var bar := func(ax: float, ay: float, bx: float, by: float, za: float, zb: float) -> void: cur[0].box(fr, Vector3(ax, ay, za), Vector3(bx, by, zb), "xXyYzZ", 0.16)
	bar.call(x0, y0, x0 + fw, y1, z0 - 0.02, z0 + 0.11); bar.call(x1 - fw, y0, x1, y1, z0 - 0.02, z0 + 0.11); bar.call(x0 + fw, y1 - fw, x1 - fw, y1, z0 - 0.02, z0 + 0.11); bar.call(x0 + fw, y0, x1 - fw, y0 + low, z0 - 0.02, z0 + 0.11)
	if y0 > 0.3: bar.call(x0 - 0.04, y0 - 0.024, x1 + 0.04, y0, -t * 0.5 + 0.06, 0.035) # the sill board
	var ix0 := x0 + fw - 0.005; var ix1 := x1 - fw + 0.005; var iy0 := y0 + low - 0.005; var iy1 := y1 - fw + 0.005; var W := ix1 - ix0
	var glaze := func(r: Rect2, z: float, bw: float) -> void: # the panes of one leaf, with its glazing bars
		for i in range(1, gx): var x := r.position.x + r.size.x * i / gx; bar.call(x - bw * 0.5, r.position.y, x + bw * 0.5, r.end.y, z - 0.012, z + 0.012)
		for j in range(1, gy): var y := r.position.y + r.size.y * j / gy; for i in gx: bar.call(r.position.x + r.size.x * i / gx + (bw * 0.5 if i else 0.0), y - bw * 0.5, r.position.x + r.size.x * (i + 1) / gx - (bw * 0.5 if i < gx - 1 else 0.0), y + bw * 0.5, z - 0.0118, z + 0.0118)
		panes.append([r.position.x, r.position.y, r.end.x, r.end.y, z])
	var sash := func(r: Rect2, s: float, bottom: float, z: float, d: float) -> void: var c := Rect2(r.position + Vector2(s, bottom), r.size - Vector2(s * 2, s + bottom)); leaf(cur[0], fr, r, z, z + d, [c], 0.0, true, true, 0.16); glaze.call(c, z + d * 0.5, 0.022)
	for i in n:
		var a := ix0 + W * i / n; var e := ix0 + W * (i + 1) / n; var had := panes.size()
		if leaves: cur[0] = leaves[i].b; h = leaves[i].h; leaves[i].x0 = a; leaves[i].x1 = e; leaves[i].z = z0 + 0.0425
		match kind:
			"slider": var s := 0.05; sash.call(Rect2(a - (s * 0.5 if i else 0.0), iy0, e - a + (s * 0.5 if i else 0.0) + (s * 0.5 if i < n - 1 else 0.0), iy1 - iy0), s, s * 1.3, z0 + (0.045 if i % 2 else 0.0), 0.04); if i == n - 1 or i == 1: bolt(h, fr, a + (0.0 if i else s), 0.95, z0 + (0.085 if i % 2 else 0.04), 0.22)
			"bifold": sash.call(Rect2(a + 0.0015, iy0, e - a - 0.003, iy1 - iy0), 0.062, 0.085, z0 + 0.02, 0.045); if i == n / 2: bolt(h, fr, a + 0.03, 0.95, z0 + 0.065, 0.24)
			"french": sash.call(Rect2(a + 0.0015, iy0, e - a - 0.003, iy1 - iy0), 0.085, 0.19, z0 + 0.02, 0.045); lever(h, fr, a + 0.042 if i % 2 else e - 0.042, y0 + 1.0, z0 + 0.065, 1 if i % 2 else -1)
			"casement": sash.call(Rect2(a + 0.0015, iy0, e - a - 0.003, iy1 - iy0), 0.05, 0.05, z0 + 0.03, 0.045); bolt(h, fr, a + 0.03 if i % 2 else e - 0.03, (iy0 + iy1) * 0.5 - 0.06, z0 + 0.075, 0.12)
			"awning": sash.call(Rect2(a + 0.0015, iy0, e - a - 0.003, iy1 - iy0), 0.05, 0.05, z0 + 0.03, 0.045); h.box(fr, Vector3((a + e) * 0.5 - 0.07, iy0 + 0.012, z0 + 0.075), Vector3((a + e) * 0.5 + 0.07, iy0 + 0.030, z0 + 0.10), "xXyYZ", 0.2)
			"sash":
				var m := (iy0 + iy1) * 0.5; sash.call(Rect2(a + 0.0015, m - 0.02, e - a - 0.003, iy1 - m + 0.02), 0.045, 0.04, z0 + 0.0, 0.036); sash.call(Rect2(a + 0.0015, iy0, e - a - 0.003, m + 0.02 - iy0), 0.045, 0.075, z0 + 0.038, 0.036); h.box(fr, Vector3((a + e) * 0.5 - 0.03, m + 0.02, z0 + 0.03), Vector3((a + e) * 0.5 + 0.03, m + 0.036, z0 + 0.065), "xXyYZ", 0.2)
			_: # picture and steel
				var s: float = 0.045 if kind == "picture" else 0.032
				if i: bar.call(a - s * 0.5, iy0, a + s * 0.5, iy1, z0 + 0.01, z0 + 0.08)
				glaze.call(Rect2(a + (s * 0.5 if i else 0.0), iy0, e - a - (s * 0.5 if i else 0.0) - (s * 0.5 if i < n - 1 else 0.0), iy1 - iy0), z0 + 0.045, 0.020 if kind == "steel" else 0.03)
		if leaves: leaves[i].panes = range(had, panes.size())
	return panes
static func bolt(h: Buf, fr: Transform3D, x: float, y: float, z: float, long: float) -> void: h.box(fr, Vector3(x + 0.010, y, z + 0.022), Vector3(x + 0.026, y + long, z + 0.034), "xXyYzZ", 0.2); for q in [y + 0.01, y + long - 0.03]: h.box(fr, Vector3(x + 0.012, q, z), Vector3(x + 0.024, q + 0.02, z + 0.022), "xXyY", 0.2)
static func lever(h: Buf, fr: Transform3D, x: float, y: float, z: float, way: float) -> void: h.box(fr, Vector3(x - 0.022, y - 0.022, z), Vector3(x + 0.022, y + 0.022, z + 0.008), "xXyYZ", 0.2); h.box(fr, Vector3(x - 0.009, y - 0.009, z + 0.008), Vector3(x + 0.009, y + 0.009, z + 0.045), "xXyY", 0.2); h.box(fr, Vector3(minf(x - 0.009 * way, x + 0.115 * way), y - 0.009, z + 0.040), Vector3(maxf(x - 0.009 * way, x + 0.115 * way), y + 0.009, z + 0.054), "xXyYzZ", 0.2)

## A door in its hole. Gives back panes of glass, like window()
static func door(b: Buf, h: Buf, fr: Transform3D, R: Rect2, o: Dictionary, leaves := []) -> Array:
	var m: String = o.get("model", "flush"); var panes := []; var z1 := -0.045; var z0 := z1 - 0.04; var r := Rect2(R.position + Vector2(0.004, 0.006), R.size - Vector2(0.008, 0.010))
	if m == "gap": return panes
	if m == "barn": # slides in front of the wall on a rail
		r = Rect2(R.position.x - 0.05, 0.012, R.size.x + 0.10, R.size.y + 0.05); z0 = 0.028; z1 = 0.066; var c := cells(r, 0.11, 0.11, 0.15, 1, 2, 0.11); leaf(b, fr, r, z0, z1, c, 0.016)
		for q: Rect2 in c: for g: Rect2 in grooves(q, 0.10, 0.004): b.box(fr, Vector3(g.position.x - 0.047, g.position.y, z1 - 0.016), Vector3(g.position.x + 0.047, g.end.y, z1 - 0.011), "xXZ", 0.2)
		h.box(fr, Vector3(r.position.x - 0.12, r.end.y + 0.075, 0.034), Vector3(r.end.x + minf(R.size.x, 1.0), r.end.y + 0.115, 0.042), "xXyYzZ", 0.2)
		for x in [r.position.x + 0.14, r.end.x - 0.18]: h.box(fr, Vector3(x, r.end.y - 0.16, z1), Vector3(x + 0.04, r.end.y + 0.15, z1 + 0.006), "xXyYzZ", 0.2)
		bolt(h, fr, r.end.x - 0.09, 0.9, z1, 0.30); return panes
	var pair := m == "pair"
	for k in 2 if pair else 1:
		if leaves: b = leaves[k].b; h = leaves[k].h
		var q := Rect2(r.position.x + (r.size.x * 0.5 + 0.0015) * k, r.position.y, r.size.x * 0.5 - 0.0015, r.size.y) if pair else r; var c := []; var glass := []; var s := minf(0.11, q.size.x * 0.17)
		match m:
			"shaker": c = cells(q, s, s, s * 1.5, 1, 1, s)
			"three": c = cells(q, s, s, s * 1.4, 1, 3, s * 0.8)
			"four": c = cells(q, s, s, s * 1.6, 2, 2, s * 0.85)
			"six": c = cells(q, s, s, s * 1.6, 2, 3, s * 0.8)
			"groove": c = grooves(q, 0.09, 0.006)
			"plank": c = grooves(q, 0.14, 0.005)
			"garage": for i in range(1, 5): c.append(Rect2(q.position.x, q.position.y + q.size.y * i / 5.0 - 0.006, q.size.x, 0.012))
			"glazed", "pair": glass = cells(q, s, s, s * 1.8, 1, 1, s)
			"half": var a := cells(q, s, s, s * 1.5, 1, 2, s); if a.size() == 2: c = [a[0]]; glass = [a[1]]
		if glass and c: leaf(b, fr, Rect2(q.position, Vector2(q.size.x, glass[0].position.y - q.position.y - s * 0.5)), z0, z1, c, 0.012); leaf(b, fr, Rect2(q.position.x, glass[0].position.y - s * 0.5, q.size.x, q.end.y - glass[0].position.y + s * 0.5), z0, z1, glass, 0.0, true)
		elif glass: leaf(b, fr, q, z0, z1, glass, 0.0, true)
		else: leaf(b, fr, q, z0, z1, c, 0.004 if m in ["groove", "plank"] else 0.008 if m == "garage" else 0.012)
		for g: Rect2 in glass:
			var gx := clampi(int(o.get("gx", 1)), 1, 6); var gy := clampi(int(o.get("gy", 4)), 1, 8); panes.append([g.position.x, g.position.y, g.end.x, g.end.y, (z0 + z1) * 0.5])
			for i in range(1, gx): var x := g.position.x + g.size.x * i / gx; b.box(fr, Vector3(x - 0.011, g.position.y, z0 + 0.008), Vector3(x + 0.011, g.end.y, z1 - 0.008), "xXzZ", 0.2)
			for j in range(1, gy): var y := g.position.y + g.size.y * j / gy; b.box(fr, Vector3(g.position.x, y - 0.011, z0 + 0.0082), Vector3(g.end.x, y + 0.011, z1 - 0.0082), "yYzZ", 0.2)
		if c and m in ["four", "six"]: for p: Rect2 in c: var i := p.grow(-0.035); b.box(fr, Vector3(i.position.x, i.position.y, z1 - 0.012), Vector3(i.end.x, i.end.y, z1 - 0.004), "xXyYZ", 0.2)
		var left := int(o.get("swing", 1)) < 0
		if m == "garage": pass
		elif m == "plank": bolt(h, fr, q.position.x + 0.05 if left else q.end.x - 0.09, 0.75, z1, 0.6); var back := fr * Transform3D(Basis(Vector3.UP, PI), Vector3(0, 0, z0)); bolt(h, back, -(q.position.x + 0.09) if left else -(q.end.x - 0.05), 0.75, 0.0, 0.6)
		else: lever(h, fr, (q.end.x - 0.06 if k == 0 else q.position.x + 0.06) if pair else (q.position.x + 0.065 if left else q.end.x - 0.065), 1.0, z1, (-1 if k == 0 else 1) if pair else (1 if left else -1))
		if leaves: leaves[k].merge({"x0": q.position.x, "x1": q.end.x, "z": z1, "panes": range(k, panes.size())}, true)
	return panes
## How far open: 0 shut, 1 open. Where one leaf of a door or window stands then, in the directions of its wall.
static func moved(o: Dictionary, n: int, i: int, x0: float, x1: float, z: float, k: float, R: Rect2) -> Transform3D:
	var w := x1 - x0; var wide := deg_to_rad(88.0) * k; var turn := func(x: float, a: float) -> Transform3D: return Transform3D(Basis(Vector3.UP, a), Vector3(x, 0, z)) * Transform3D(Basis.IDENTITY, Vector3(-x, 0, -z))
	match o.type:
		"door":
			if o.get("model", "") == "garage": return Transform3D(Basis.IDENTITY, Vector3(0, (R.size.y - 0.08) * k, 0))
			if o.get("model", "") == "barn": return Transform3D(Basis.IDENTITY, Vector3((R.size.x + 0.04) * k, 0, 0))
			if n == 2: return turn.call(x0 if i == 0 else x1, -wide if i == 0 else wide)
			return turn.call(x1, wide) if int(o.get("swing", 1)) < 0 else turn.call(x0, -wide)
		"slider": return Transform3D(Basis.IDENTITY, Vector3((x0 - x1) * k * 0.96, 0, 0)) if i == 1 else Transform3D.IDENTITY
		"french": return turn.call(x0 if i % 2 == 0 else x1, wide if i % 2 == 0 else -wide)
		"bifold": var a := deg_to_rad(84.0) * k; var at := Vector3(i * w * cos(a) + R.position.x - x0 + 0.03, 0, -(i % 2) * w * sin(a)); return Transform3D(Basis.IDENTITY, at) * (turn.call(x0, a if i % 2 == 0 else -a) as Transform3D)
	return Transform3D.IDENTITY
