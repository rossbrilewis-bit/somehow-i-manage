class_name Kitchen extends RefCounted
## Fitted kitchens. A run is a row of units, saved from left to right in "units"; its width is their sum. The back is at z = 0 and the middle at x = 0.
## on: which runs it can go in (b under the worktop, t tall, w on the wall). w: usual width. lim: how narrow and wide. flex: takes up the slack when the run changes size.
const UNITS := {
	"doors": {"name": "Cupboard", "on": "btw", "w": 0.6, "lim": [0.25, 2.4], "flex": true, "price": 420, "icon": "archive"},
	"drawers": {"name": "Drawers", "on": "b", "w": 0.8, "lim": [0.3, 2.4], "flex": true, "price": 640, "icon": "layout-list"},
	"open": {"name": "Open shelves", "on": "btw", "w": 0.4, "lim": [0.2, 1.6], "flex": true, "price": 300, "icon": "layout-grid"},
	"corner": {"name": "Corner", "on": "bw", "w": 0.64, "lim": [0.35, 1.2], "price": 380, "icon": "corner-down-right"},
	"sink": {"name": "Sink", "on": "b", "w": 0.6, "lim": [0.55, 1.2], "price": 890, "icon": "droplet"},
	"sink2": {"name": "Double sink", "on": "b", "w": 0.9, "lim": [0.8, 1.4], "price": 1240, "icon": "droplets"},
	"butler": {"name": "Butler sink", "on": "b", "w": 0.7, "lim": [0.6, 1.0], "price": 1390, "icon": "droplet"},
	"hob": {"name": "Induction hob", "on": "b", "w": 0.8, "lim": [0.6, 1.2], "price": 1790, "icon": "circle-dot"},
	"gas": {"name": "Gas hob", "on": "b", "w": 0.8, "lim": [0.6, 1.2], "price": 1490, "icon": "flame"},
	"cook": {"name": "Oven and hob", "on": "b", "w": 0.6, "lim": [0.6, 0.9], "price": 2890, "icon": "cooking-pot"},
	"range": {"name": "Range cooker", "on": "b", "w": 0.9, "lim": [0.9, 1.2], "price": 5400, "icon": "chef-hat"},
	"dish": {"name": "Dishwasher", "on": "b", "w": 0.6, "lim": [0.6, 0.6], "price": 1390, "icon": "washing-machine"},
	"dish_in": {"name": "Hidden dishwasher", "on": "b", "w": 0.6, "lim": [0.6, 0.6], "price": 1690, "icon": "washing-machine"},
	"washer": {"name": "Washing machine", "on": "b", "w": 0.6, "lim": [0.6, 0.66], "price": 1290, "icon": "washing-machine"},
	"dryer": {"name": "Dryer", "on": "b", "w": 0.6, "lim": [0.6, 0.66], "price": 1490, "icon": "wind"},
	"wine": {"name": "Wine fridge", "on": "b", "w": 0.4, "lim": [0.3, 0.6], "price": 1590, "icon": "wine"},
	"fridge": {"name": "Fridge", "on": "t", "w": 0.94, "lim": [0.8, 1.1], "price": 3490, "icon": "refrigerator"},
	"fridge_in": {"name": "Hidden fridge", "on": "t", "w": 0.7, "lim": [0.6, 0.9], "price": 4200, "icon": "refrigerator"},
	"tower": {"name": "Oven tower", "on": "t", "w": 0.6, "lim": [0.6, 0.7], "price": 4650, "icon": "microwave"},
	"glass": {"name": "Glass doors", "on": "w", "w": 0.8, "lim": [0.25, 2.4], "flex": true, "price": 520, "icon": "panels-top-left"},
	"hood": {"name": "Hidden hood", "on": "w", "w": 0.8, "lim": [0.6, 1.2], "price": 980, "icon": "wind"},
	"chimney": {"name": "Chimney hood", "on": "w", "w": 0.9, "lim": [0.6, 1.2], "price": 1290, "icon": "wind"},
	"mantel": {"name": "Mantel hood", "on": "w", "w": 1.1, "lim": [0.8, 1.6], "price": 1890, "icon": "wind"},
	"gap": {"name": "Nothing here", "on": "w", "w": 0.6, "lim": [0.1, 2.4], "flex": true, "price": 0, "icon": "x"}}
const SINKS := ["sink", "sink2", "butler"]; const HOBS := ["hob", "gas", "cook", "range"]; const HOODS := ["hood", "chimney", "mantel"]; const COLD := ["fridge", "fridge_in"]
const RUN := {"k_base": "b", "k_island": "b", "k_tall": "t", "k_wall": "w"}
const TAPS := {"arc": "Arched", "square": "Square", "pull": "Spring", "pillar": "Bridge"}
const APPS := {"steel": "Steel", "black": "Black", "white": "White"}
const SPLASH := {"0": "None", "0.1": "Upstand", "0.55": "Half height", "1.45": "To the top"}
const FOOT := 0.1; const G := 0.0018

## Whole looks, one tap each: every run takes the same fronts, stone and metal
const LOOKS := {
	"marble": {"name": "Soft white and marble", "styles": "cl co", "d": {"front": "shaker", "knob": "bar", "metal": "#b08d57", "tap": "#b08d57", "fin": {"f": "satin", "c": "#ebe6db"}, "top": {"f": "top_calacatta"}, "splash": {"f": "top_calacatta"}, "app": "steel"}},
	"oak": {"name": "Pale oak and quartz", "styles": "sc mi", "d": {"front": "flat", "knob": "none", "metal": "#2a2826", "tap": "#2a2826", "fin": {"f": "v_pale"}, "top": {"f": "top_quartz"}, "splash": {"f": "zellige", "c": "#ece7dc"}, "app": "black"}},
	"sage": {"name": "Sage and handmade tile", "styles": "cs cl", "d": {"front": "shaker", "knob": "knob", "metal": "#b08d57", "tap": "#b08d57", "fin": {"f": "satin", "c": "#8d9a84"}, "top": {"f": "top_marble"}, "splash": {"f": "zellige", "c": "#f0ebdf"}, "app": "steel"}},
	"viola": {"name": "Walnut and viola", "styles": "ad mc", "d": {"front": "flat", "knob": "lip", "metal": "#b08d57", "tap": "#b08d57", "fin": {"f": "v_walnut"}, "top": {"f": "top_viola"}, "splash": {"f": "top_viola"}, "app": "black"}},
	"night": {"name": "Black oak and soapstone", "styles": "mo in", "d": {"front": "flat", "knob": "none", "metal": "#2a2826", "tap": "#2a2826", "fin": {"f": "v_black"}, "top": {"f": "top_soap"}, "splash": {"f": "top_soap"}, "app": "black"}},
	"navy": {"name": "Navy and brass", "styles": "cl ad", "d": {"front": "shaker", "knob": "bar", "metal": "#b08d57", "tap": "#b08d57", "fin": {"f": "satin", "c": "#2f3e50"}, "top": {"f": "top_marble"}, "splash": {"f": "subway", "c": "#f2efe8"}, "app": "steel"}},
	"slat": {"name": "Slatted oak and travertine", "styles": "co mi", "d": {"front": "slat", "knob": "none", "metal": "#8c5a3c", "tap": "#8c5a3c", "fin": {"f": "v_oak"}, "top": {"f": "top_travertine"}, "splash": {"f": "top_travertine"}, "app": "black"}},
	"steel": {"name": "Smoke and steel", "styles": "in mo", "d": {"front": "flat", "knob": "bar", "metal": "#c9c9c6", "tap": "#c9c9c6", "fin": {"f": "v_smoked"}, "top": {"f": "top_steel"}, "splash": {"f": "subway", "c": "#d9d8d2"}, "app": "steel"}},
	"confetti": {"name": "Terracotta and terrazzo", "styles": "ab mc", "d": {"front": "flat", "knob": "knob", "metal": "#f2f0ea", "tap": "#c9c9c6", "fin": {"f": "satin", "c": "#a9654c"}, "top": {"f": "terrazzo"}, "splash": {"f": "zellige", "c": "#e8d8c4"}, "app": "white"}},
	"beach": {"name": "Shiplap white and oak block", "styles": "cs sc", "d": {"front": "groove", "knob": "knob", "metal": "#2a2826", "tap": "#c9c9c6", "fin": {"f": "satin", "c": "#dfe5e3"}, "top": {"f": "top_oak"}, "splash": {"f": "subway", "c": "#f4f2ec"}, "app": "white"}}}

static func is_run(key: String) -> bool: return RUN.has(key)
## Windows and doors behind a run, measured from its own middle: the splashback goes round them
static func holes(shell: Shell, item: Dictionary) -> Array:
	var o := []
	if item.key != "k_base" or not item.get("splash", {}).has("f"): return o
	var f := Transform3D(Basis(Vector3.UP, float(item.rot)), Vector3(item.pos[0], item.pos[1], item.pos[2])); var done := {}
	for v in shell.walls.values():
		if done.has(v.wall) or v.n.dot(f.basis.z) < 0.9 or absf((f.origin - v.a).dot(v.n)) > 0.2: continue
		var x: float = (f.origin - v.a).dot(v.u); done[v.wall] = 1
		if x < -0.1 or x > v.len + 0.1: continue
		for r: Rect2 in v.rects: o.append(Rect2(snappedf(r.position.x - x, 0.001), r.position.y, r.size.x, r.size.y))
	return o
static func total(units: Array) -> float:
	var s := 0.0
	for u in units: s += float(u.w)
	return s
static func price(it: Dictionary) -> float:
	var s := 0.0; var d: float = float(it.get("d", 0.6))
	for u in it.units: var q: Dictionary = UNITS[u.k]; s += q.price * (float(u.w) / q.w if q.get("flex", false) else 1.0) * (1.5 if it.key == "k_tall" and q.has("flex") else 1.0)
	if it.key in ["k_base", "k_island"]: s += float(Cat.finishes.get(it.top.f, {"price": 430}).price) * total(it.units) * (d + float(it.get("over", 0.0)))
	return s
## The units made to fill a width: only the stretchy ones change
static func stretch(units: Array, to: float) -> Array:
	var o := units.duplicate(true)
	for n in 6:
		var need := to - total(o); var room := 0.0
		if absf(need) < 0.002: break
		for u in o: if UNITS[u.k].get("flex", false) and (need > 0 and u.w < UNITS[u.k].lim[1] or need < 0 and u.w > UNITS[u.k].lim[0]): room += float(u.w)
		if room <= 0: break
		for u in o: var l: Array = UNITS[u.k].lim; if UNITS[u.k].get("flex", false) and (need > 0 and u.w < l[1] or need < 0 and u.w > l[0]): u.w = clampf(float(u.w) * (1.0 + need / room), l[0], l[1])
	for u in o: u.w = snappedf(u.w, 0.001)
	return o
## Where each unit starts and ends along the run
static func spans(it: Dictionary) -> Array:
	var x: float = -total(it.units) * 0.5; var o := []
	for u in it.units: o.append({"k": u.k, "x0": x, "x1": x + float(u.w)}); x += float(u.w)
	return o

# ---- building
var it := {}; var s := {}; var w := 0.0; var h := 0.0; var d := 0.0; var x0 := 0.0; var x1 := 0.0
const ONE := Transform3D.IDENTITY
func b(k: String) -> Buf:
	if not s.has(k): s[k] = Buf.new()
	return s[k]
static func make(item: Dictionary, holes := []) -> Array: var k := Kitchen.new(); return k._make(item, holes)
var keeps := "any" ## what the cupboards being built hold
func _make(item: Dictionary, holes: Array) -> Array:
	it = item; w = total(it.units); h = it.h; d = it.d; x0 = -w * 0.5; x1 = w * 0.5
	match it.key:
		"k_wall": _wall()
		"k_tall": _tall()
		_: _base(holes)
	var fins := {"fin": it.fin, "top": it.get("top", it.fin), "splash": it.get("splash", {"f": "paint"}), "hand": {"f": "metal", "c": it.metal}, "tap": {"f": "metal", "c": it.get("tap", "#c9c9c6")}, "dark": {"f": "paint", "c": "#1d1b19"}, "steel": {"f": "metal", "c": "#8f9091"}, "app": {"steel": {"f": "metal", "c": "#8c8d8f"}, "black": {"f": "metal", "c": "#3a3a3c"}, "white": {"f": "glaze", "c": "#efeee9"}}[it.get("app", "steel")], "black": {"f": "glaze", "c": "#0c0c0d"}, "china": {"f": "glaze", "c": "#f2f0ea"}, "iron": {"f": "satin", "c": "#1c1c1d"}, "mark": {"f": "satin", "c": "#6b6e70"}, "drum": {"f": "metal", "c": "#6f7174"}, "wood": {"f": "v_oak"}}
	var o := []; var mid := (float(it.d) + 0.035 - float(it.get("over", 0.0))) * 0.5
	if it.key == "k_island": for f in Fronts.log: f.z -= mid
	for k in s:
		var q: Buf = s[k]
		if q.empty(): continue
		if it.key == "k_island": for i in q.p.size(): q.p[i].z -= mid
		match k:
			"lit": var g := ShaderMaterial.new(); g.shader = load("res://src/fx/lit.gdshader"); g.set_shader_parameter("bright", 4.0); o.append(Craft._pack(q, g, Color(0.75, 0.74, 0.72)))
			"see": o.append({"mesh": q.mesh(), "mat": Shell.glass_mat(), "see": true, "buf": q})
			_: o.append(Craft._pack(q, Cat.surface(fins[k]), Cat.average(fins[k])).merged({"k": k}))
	return o

## A cupboard front with its handle. base: how high the bottom of the unit is, which decides where the handle goes
func _front(x: float, y: float, W: float, H: float, drawer := false, left := false, base := 0.1, pull := true, z := -1.0) -> void:
	var deep := (d if z < 0 else z) - 0.02; var what := keeps; if what == "pots": what = "drawer_pans" if H > 0.2 else "drawer"
	if not pull: _panel(x, y, W, H, drawer, left, base, pull, z)
	else: Fronts.note(s, Rect2(x + G, y + G, W - G * 2, H - G * 2), (d if z < 0 else z) + 0.0005, "down" if what == "dish" else "drawer" if drawer else "right" if left else "left", what, deep, _panel.bind(x, y, W, H, drawer, left, base, pull, z))
func _panel(x: float, y: float, W: float, H: float, drawer: bool, left: bool, base: float, pull: bool, z: float) -> void:
	var z0 := (d if z < 0 else z) + 0.0005; var z1 := z0 + 0.0195; var q := Rect2(x + G, y + G, W - G * 2, H - G * 2); var e := minf(0.062, minf(q.size.x, q.size.y) * 0.24); var f := b("fin")
	match it.front:
		"shaker": Joinery.leaf(f, ONE, q, z0, z1, Joinery.cells(q, e, e, e, 1, 1, e), 0.008, false, false, 0.1)
		"groove": Joinery.leaf(f, ONE, q, z0, z1, Joinery.grooves(q, 0.075, 0.004), 0.004, false, false, 0.12)
		"slat": Joinery.leaf(f, ONE, q, z0, z1, Joinery.grooves(q, 0.034, 0.012), 0.011, false, false, 0.14)
		_: Joinery.leaf(f, ONE, q, z0, z1, [], 0.0, false, false, 0.1)
	if pull: Craft._pull(it, b("hand"), q, z1, drawer, left, base)
func _doors(x: float, y: float, W: float, H: float, base := 0.1) -> void: var n := maxi(1, roundi(W / 0.5)); for i in n: _front(x + W * i / n, y, W / n, H, false, i % 2 == 1 or n % 2 == 1 and i == n - 1 and n > 1, base)
func _drawers(x: float, y: float, W: float, H: float) -> void:
	var n := maxi(1, roundi(W / 1.1)); var rows := [0.38, 0.38, 0.24] if H > 0.5 else [1.0]
	for i in n: var yy := y; for r in rows: _front(x + W * i / n, yy, W / n, H * r, true); yy += H * r
func _shelves(x: float, y: float, W: float, H: float, deep: float) -> void:
	var f := b("fin"); var t := 0.018; f.box(ONE, Vector3(x, y, 0), Vector3(x + t, y + H, deep), "xXYZ", 0.12); f.box(ONE, Vector3(x + W - t, y, 0), Vector3(x + W, y + H, deep), "xXYZ", 0.12); f.box(ONE, Vector3(x + t, y, 0), Vector3(x + W - t, y + t, deep), "yYZ", 0.12); f.box(ONE, Vector3(x + t, y + H - t, 0), Vector3(x + W - t, y + H, deep), "yYZ", 0.12); f.box(ONE, Vector3(x + t, y + t, 0), Vector3(x + W - t, y + H - t, 0.012), "Z", 0.14); var n := maxi(1, roundi(H / 0.36))
	for j in range(1, n): var yy := y + H * j / n; f.box(ONE, Vector3(x + t, yy - t * 0.5, 0.012), Vector3(x + W - t, yy + t * 0.5, deep - 0.012), "yYZ", 0.12)
func _bar(k: String, a: Vector3, e: Vector3, r := 0.007, out := 0.036) -> void: # a handle on two posts
	Form.tube(b(k), [a + Vector3(0, 0, out), e + Vector3(0, 0, out)], r); var u := (e - a).normalized() * 0.03; for q in [a + u, e - u]: Form.tube(b(k), [q, q + Vector3(0, 0, out)], r * 0.7, 8)

func _base(holes: Array) -> void:
	var th: float = it.get("th", 0.03); var over: float = it.get("over", 0.0); var falls: bool = it.get("falls", false) and it.key == "k_island"; var top := h - th; var H := top - FOOT; var cut := []; var f := b("fin"); var sp := spans(it); var end := 0.018; var solid := [] # solid: stretches without a cooker of their own
	for q in sp:
		var a: float = q.x0; var W: float = q.x1 - q.x0; var c := a + W * 0.5
		if q.k == "range": _range(a, W); cut.append(Rect2(a, -9, W, 18)); continue
		keeps = {"drawers": "pots", "hob": "pots", "gas": "pots", "cook": "pots", "sink": "sink", "sink2": "sink", "butler": "sink", "dish_in": "dish"}.get(q.k, "pans" if q.x1 - q.x0 > 0.7 else "food")
		solid.append([a, q.x1]); b("dark").box(ONE, Vector3(a, 0, 0), Vector3(q.x1, FOOT, d - 0.05), "Z", 0.2)
		if q.k != "open": b("dark").box(ONE, Vector3(a, FOOT, 0), Vector3(q.x1, top, d - 0.001), "Z", 0.3)
		match q.k:
			"doors": _doors(a, FOOT, W, H)
			"drawers": _drawers(a, FOOT, W, H)
			"open": _shelves(a, FOOT, W, H, d + 0.018)
			"corner": _front(a, FOOT, W, H, false, false, 0.1, false)
			"sink", "sink2":
				_doors(a, FOOT, W, H); var n := 2 if q.k == "sink2" else 1; var ww := (W - 0.12 - 0.03 * (n - 1)) / n
				for i in n: var r := Rect2(a + 0.06 + (ww + 0.03) * i, d - 0.50, ww, 0.42); cut.append(r); _basin(r, top, 0.19, "steel")
				_tap(Vector3(c, h, d - 0.545))
			"butler":
				var r := Rect2(a + 0.045, d - 0.47, W - 0.09, 0.62); cut.append(Rect2(a + 0.012, d - 0.485, W - 0.024, 0.9)); var y0 := h - 0.012 - 0.235; _doors(a, FOOT, W, y0 - FOOT); _butler(Rect2(a + 0.012, d - 0.485, W - 0.024, 0.54), h - 0.012, 0.235); _tap(Vector3(c, h, d - 0.535))
			"hob": _drawers(a, FOOT, W, H); _hob(c, minf(W - 0.02, 0.9))
			"gas": _drawers(a, FOOT, W, H); _gas(c, minf(W - 0.02, 0.9), h, d * 0.5 + 0.005, 0.50)
			"cook": _oven(a, FOOT + 0.14, W, H - 0.14); _front(a, FOOT, W, 0.14, true, false, 0.1, false); _hob(c, minf(W - 0.02, 0.9))
			"dish":
				Fronts.note(s, Rect2(a + G, FOOT, W - G * 2, top - 0.004 - FOOT), d - 0.021, "down", "dish", d - 0.05, func():
					Form.soft(b("app"), ONE, Vector3(a + G, FOOT, d - 0.02), Vector3(q.x1 - G, top - 0.004, d + 0.02), 0.004, "xXyYZ", 0.1); Form.soft(b("black"), ONE, Vector3(a + 0.01, top - 0.075, d + 0.018), Vector3(q.x1 - 0.01, top - 0.012, d + 0.0215), 0.002, "xXyYZ", 0.1); _bar("app", Vector3(a + 0.05, top - 0.12, d + 0.02), Vector3(q.x1 - 0.05, top - 0.12, d + 0.02)))
			"dish_in": _front(a, FOOT, W, H, true)
			"wine": _wine(a, W, top)
			"washer", "dryer": _drum(c, 0.0, q.k == "dryer")
	# the two ends, the back of an island, and the stone
	for q in [[x0, "x"], [x1, "X"]]:
		if sp[0 if q[1] == "x" else -1].k == "range": continue
		var a: float = q[0] if q[1] == "x" else q[0] - end; f.box(ONE, Vector3(a, 0.0, 0), Vector3(a + end, top, d + 0.02), "xXZ", 0.12)
	if it.key == "k_island":
		var turn := Transform3D(Basis(Vector3.UP, PI), Vector3.ZERO); var n := maxi(1, roundi(w / 0.62)); b("dark").box(ONE, Vector3(x0, 0, 0.03), Vector3(x1, FOOT, 0.04), "z", 0.2)
		for i in n: var r := Rect2(x0 + w * i / n + G, 0.0 + G, w / n - G * 2, top - G * 2); var e := 0.062; Joinery.leaf(f, turn, r, 0.0, 0.018, Joinery.cells(r, e, e, e, 1, 1, e) if it.front == "shaker" else Joinery.grooves(r, 0.075, 0.004) if it.front == "groove" else Joinery.grooves(r, 0.034, 0.012) if it.front == "slat" else [], 0.008 if it.front == "shaker" else 0.004 if it.front == "groove" else 0.011, false, false, 0.12)
	var ex := 0.0 if it.key == "k_base" else th if falls else 0.02; if falls: _slab(x0, x1, -over, d + 0.035, top, h, cut, true, false)
	else: _slab(x0 - ex, x1 + ex, -over, d + 0.035, top, h, cut, it.key == "k_island")
	if falls: for q in [x0 - ex, x1]: Form.soft(b("top"), ONE, Vector3(q, 0, -over), Vector3(q + ex, h, d + 0.035), 0.003, "xXzZY", 0.12)
	var sh: float = it.get("sh", 0.0)
	if it.key == "k_base" and sh > 0.02 and it.get("splash", {}).has("f"):
		for r: Rect2 in Joinery.spare(holes.map(func(q): return q.grow(0.0)), x0, x1, h, h + sh): b("splash").box(ONE, Vector3(r.position.x, r.position.y, 0), Vector3(r.end.x, r.end.y, 0.012 if sh > 0.2 else 0.02), "xXyYZ", 0.09)
## The worktop: stone with a soft edge and holes in it. A hole that reaches past the front opens the front too.
func _slab(a: float, e: float, z0: float, z1: float, y0: float, y1: float, holes: Array, back: bool, ends := true) -> void:
	var t := b("top"); var r := 0.003; var xs := []; var zs := []; var flat := []; var open := []
	for q: Rect2 in holes: xs.append_array([q.position.x, q.end.x]); zs.append_array([-q.position.y, -q.end.y]); flat.append(q); if q.end.y > z1: open.append(Rect2(q.position.x, -9, q.size.x, 18))
	var lx := Buf.lines(a, e, xs + ([a + r, e - r] if ends else []), 0.1); var lz := Buf.lines(-z1 + r, -z0 - (r if back else 0.0), zs, 0.1); t.sheet(Vector3(0, y1, 0), Vector3.RIGHT, Vector3.FORWARD, lx, lz, flat.map(func(q): return Rect2(q.position.x, -q.end.y, q.size.x, q.size.y)))
	for q: Rect2 in Joinery.spare(open, a, e, 0.0, 1.0):
		var x: float = q.position.x; var X: float = q.end.x; Form.soft(t, ONE, Vector3(x, y0, z1 - 0.05), Vector3(X, y1, z1), r, "Zy" + ("x" if x > a or back and ends else "") + ("X" if X < e or back and ends else ""), 0.1); var k := t.p.size(); t.sheet(Vector3(x, y1 - r * 0.293, z1 - r * 0.293), Vector3.RIGHT, Vector3(0, 0.293, -0.707).normalized(), Buf.lines(0, X - x, [], 0.1), PackedFloat32Array([0.0, r * 0.765])) # the join between top and front
		for i in range(k, t.p.size()): t.uv[i] += Vector2(x, -z1)
	if ends: for q in [[a, "x"], [e, "X"]]: t.box(ONE, Vector3(minf(q[0], q[0] + (0.02 if q[1] == "x" else -0.02)), y0, z0), Vector3(maxf(q[0], q[0] + (0.02 if q[1] == "x" else -0.02)), y1, z1 - 0.05), q[1], 0.12)
	if back: Form.soft(t, ONE, Vector3(a, y0, z0), Vector3(e, y1, z0 + 0.05), r, "z", 0.1); t.box(ONE, Vector3(a, y0, z0), Vector3(e, y1, 0.0), "y", 0.15)
	for q: Rect2 in holes: # the cut faces inside each hole
		if q.size.y > 5: continue
		var zz := minf(q.end.y, z1); var u := Vector2(q.position.x, q.position.y); t.sheet(Vector3(u.x, y0, zz), Vector3.FORWARD, Vector3.UP, Buf.lines(0, zz - u.y, [], 0.1), PackedFloat32Array([0, y1 - y0])); t.sheet(Vector3(q.end.x, y0, u.y), Vector3.BACK, Vector3.UP, Buf.lines(0, zz - u.y, [], 0.1), PackedFloat32Array([0, y1 - y0])); t.sheet(Vector3(u.x, y0, u.y), Vector3.RIGHT, Vector3.UP, Buf.lines(0, q.size.x, [], 0.1), PackedFloat32Array([0, y1 - y0]))
		if q.end.y < z1: t.sheet(Vector3(q.end.x, y0, zz), Vector3.LEFT, Vector3.UP, Buf.lines(0, q.size.x, [], 0.1), PackedFloat32Array([0, y1 - y0]))
func _bowl(k: String, c: Vector3, hx: float, hz: float, deep: float, r: float) -> void:
	var o := []
	for q in [[0.0, 0.0], [0.0, 0.3], [0.001, 0.7], [0.004, 0.90], [0.013, 0.975], [0.032, 1.0], [0.08, 1.004]]: o.append(Form.ring(c - Vector3(0, deep * q[1], 0), hx - q[0], hz - q[0], maxf(0.02, r - q[0] * 0.3)))
	Form.loft(b(k), o, c + Vector3.UP * 3, true); b("steel").lathe(Transform3D(Basis.IDENTITY, c - Vector3(0, deep * 1.004, 0)), [Vector2(0.044, 0.0005), Vector2(0.040, 0.003), Vector2(0.026, 0.001)], 24); b("dark").lathe(Transform3D(Basis.IDENTITY, c - Vector3(0, deep * 1.004, 0)), [Vector2(0.027, 0.0015), Vector2(0.0001, 0.0015)], 20)
func _basin(r: Rect2, y: float, deep: float, k: String) -> void: _bowl(k, Vector3(r.get_center().x, y, r.get_center().y), r.size.x * 0.5 + 0.007, r.size.y * 0.5 + 0.007, deep, 0.022)
func _butler(r: Rect2, y: float, tall: float) -> void:
	var c := r.get_center(); var t := 0.024; var hx := r.size.x * 0.5; var hz := r.size.y * 0.5; var o := []
	for q in [[tall, 0.0], [tall * 0.5, 0.0], [0.012, 0.0], [0.004, 0.003], [0.0, 0.010]]: o.append(Form.ring(Vector3(c.x, y - q[0], c.y), hx - q[1], hz - q[1], 0.03))
	Form.loft(b("china"), o, Vector3(c.x, y + 0.2, c.y + 30)); o = [] # outside
	for q in [0.010, 0.017, t]: o.append(Form.ring(Vector3(c.x, y - (0.0 if q < 0.02 else 0.006), c.y), hx - q, hz - q, 0.026))
	Form.loft(b("china"), o, Vector3(c.x, y + 9, c.y)); _bowl("china", Vector3(c.x, y - 0.006, c.y), hx - t, hz - t, tall - 0.035, 0.024)
func _tap(p: Vector3) -> void:
	var t := b("tap"); var foot := func(q: Vector3, r: float) -> void: t.lathe(Transform3D(Basis.IDENTITY, q), [Vector2(r, 0), Vector2(r, 0.006), Vector2(r * 0.86, 0.010), Vector2(0.0001, 0.010)], 24)
	match str(it.get("tapk", "arc")):
		"square": foot.call(p, 0.026); Form.soft(t, ONE, p + Vector3(-0.012, 0, -0.012), p + Vector3(0.012, 0.31, 0.012), 0.002, "xXyYzZ", 0.1); Form.soft(t, ONE, p + Vector3(-0.012, 0.288, 0.0), p + Vector3(0.012, 0.31, 0.215), 0.002, "xXyYzZ", 0.1); Form.soft(t, ONE, p + Vector3(0.012, 0.05, -0.006), p + Vector3(0.075, 0.062, 0.006), 0.002, "xXyYzZ", 0.1)
		"pillar":
			for x in [-0.09, 0.09]: foot.call(p + Vector3(x, 0, 0), 0.024); t.lathe(Transform3D(Basis.IDENTITY, p + Vector3(x, 0, 0)), [Vector2(0.013, 0.01), Vector2(0.011, 0.05), Vector2(0.016, 0.06), Vector2(0.016, 0.085), Vector2(0.008, 0.095), Vector2(0.0001, 0.10)], 20, true); for a in [0.0, PI * 0.5]: Form.tube(t, [p + Vector3(x - cos(a) * 0.027, 0.105, -sin(a) * 0.027), p + Vector3(x + cos(a) * 0.027, 0.105, sin(a) * 0.027)], 0.0045, 8)
			Form.tube(t, [p + Vector3(-0.09, 0.066, 0), p + Vector3(0.09, 0.066, 0)], 0.009); _neck(p + Vector3(0, 0.066, 0), 0.20, 0.085, 0.05, 0.009)
		"pull":
			for k in 34: t.lathe(Transform3D(Basis.IDENTITY, p + Vector3(0, 0.16 + k * 0.0078, 0)), [Vector2(0.0105, 0), Vector2(0.0135, 0.002), Vector2(0.0135, 0.004), Vector2(0.0105, 0.006)], 12)
			foot.call(p, 0.028); _neck(p, 0.42, 0.095, 0.17, 0.007); t.lathe(Transform3D(Basis.IDENTITY, p), [Vector2(0.017, 0.0), Vector2(0.017, 0.155), Vector2(0.0001, 0.16)], 20); t.lathe(Transform3D(Basis.IDENTITY, p + Vector3(0, 0.235, 0.19)), [Vector2(0.0001, 0), Vector2(0.018, 0.0), Vector2(0.015, 0.05), Vector2(0.012, 0.09), Vector2(0.0001, 0.095)], 18); Form.tube(t, [p + Vector3(0, 0.265, 0.0), p + Vector3(0, 0.265, 0.185)], 0.005, 8); Form.tube(t, [p + Vector3(0.01, 0.10, 0), p + Vector3(0.075, 0.115, 0)], 0.005, 10)
		_: foot.call(p, 0.026); t.lathe(Transform3D(Basis.IDENTITY, p), [Vector2(0.019, 0.0), Vector2(0.019, 0.10), Vector2(0.013, 0.112)], 22); _neck(p + Vector3(0, 0.10, 0), 0.20, 0.10, 0.055, 0.0125); Form.tube(t, [p + Vector3(0.015, 0.06, 0), p + Vector3(0.036, 0.062, 0)], 0.011); Form.tube(t, [p + Vector3(0.034, 0.062, 0), p + Vector3(0.05, 0.13, 0)], 0.0045, 10)
func _neck(p: Vector3, up: float, r: float, down: float, thick: float) -> void: # up, round and down again
	var o := [p]; o.append(p + Vector3(0, up * 0.5, 0)); for k in 15: var a := PI * k / 14.0; o.append(p + Vector3(0, up + sin(a) * r, r - cos(a) * r))
	o.append(p + Vector3(0, up - down, r * 2)); Form.tube(b("tap"), o, thick)

func _hob(c: float, W: float) -> void:
	var z := d * 0.5 + 0.005; Form.soft(b("black"), ONE, Vector3(c - W * 0.5, h, z - 0.255), Vector3(c + W * 0.5, h + 0.005, z + 0.255), 0.0022, "xXYzZ", 0.05); var y := h + 0.0054; var m := b("mark"); var zones := [[-0.25, -0.115, 0.085], [-0.25, 0.115, 0.105], [0.25, -0.115, 0.105], [0.25, 0.115, 0.085]]
	if W > 0.72: zones.append([0.0, -0.02, 0.125]); for q in zones: if q[0] != 0.0: q[0] *= 1.18
	for q in zones: m.lathe(Transform3D(Basis.IDENTITY, Vector3(c + q[0] * W * 0.94, y, z + q[1])), [Vector2(q[2], 0), Vector2(q[2] - 0.0016, 0)], 44)
	for k in 5: m.lathe(Transform3D(Basis.IDENTITY, Vector3(c - 0.08 + k * 0.04, y, z + 0.235)), [Vector2(0.004, 0), Vector2(0.0001, 0)], 12)
func _burner(p: Vector3, r: float) -> void: b("steel").lathe(Transform3D(Basis.IDENTITY, p), [Vector2(r * 1.25, 0), Vector2(r * 1.2, 0.004), Vector2(r, 0.006), Vector2(r, 0.013)], 24); b("iron").lathe(Transform3D(Basis.IDENTITY, p), [Vector2(r * 0.96, 0.013), Vector2(r * 0.96, 0.019), Vector2(r * 0.8, 0.022), Vector2(0.0001, 0.022)], 24)
func _gas(c: float, W: float, y: float, z: float, D: float, knobs := true) -> void:
	Form.soft(b("app"), ONE, Vector3(c - W * 0.5, y, z - D * 0.5), Vector3(c + W * 0.5, y + 0.008, z + D * 0.5), 0.003, "xXYzZ", 0.06); var y1 := y + 0.0085; var n := 3 if W > 0.72 else 2; var zb := z - (0.03 if knobs else 0.0); var g := W / n
	for i in n:
		var x := c - W * 0.5 + g * (i + 0.5)
		if n == 3 and i == 1: _burner(Vector3(x, y1, zb), 0.062)
		else: _burner(Vector3(x, y1, zb - 0.115), 0.036); _burner(Vector3(x, y1, zb + 0.11), 0.046)
		var a := Vector3(x - g * 0.46, y1, zb - 0.205); var e := Vector3(x + g * 0.46, y1, zb + 0.195); var f := b("iron"); var t := 0.0055; var yy := y1 + 0.036 # cast-iron pan supports
		for q in [[Vector3(a.x, yy, a.z), Vector3(e.x, yy + t * 2, a.z + t * 2)], [Vector3(a.x, yy, e.z - t * 2), Vector3(e.x, yy + t * 2, e.z)], [Vector3(a.x, yy, a.z), Vector3(a.x + t * 2, yy + t * 2, e.z)], [Vector3(e.x - t * 2, yy, a.z), Vector3(e.x, yy + t * 2, e.z)], [Vector3(x - t, yy, a.z), Vector3(x + t, yy + t * 2, zb - 0.035)], [Vector3(x - t, yy, zb + 0.03), Vector3(x + t, yy + t * 2, e.z)], [Vector3(a.x, yy, zb - t), Vector3(e.x, yy + t * 2, zb + t)]]: Form.soft(f, ONE, q[0], q[1], 0.002, "xXyYzZ", 0.08)
		for q in [a, Vector3(e.x - t * 2, y1, a.z), Vector3(a.x, y1, e.z - t * 2), Vector3(e.x - t * 2, y1, e.z - t * 2)]: f.box(ONE, q, q + Vector3(t * 2, 0.037, t * 2), "xXzZ", 0.1)
	if knobs: for k in 5 if n == 3 else 4: _knob(Transform3D(Basis.IDENTITY, Vector3(c - 0.13 + k * 0.065, y1, z + D * 0.5 - 0.035)), 0.016)
func _knob(f: Transform3D, r: float) -> void: b("steel").lathe(f, [Vector2(r * 1.15, 0), Vector2(r * 1.15, 0.003), Vector2(r, 0.005), Vector2(r * 0.94, 0.022), Vector2(r * 0.8, 0.025), Vector2(0.0001, 0.025)], 22)
func _oven(x: float, y: float, W: float, H: float, z := -1.0) -> void:
	var z0 := (d if z < 0 else z); var top := y + H - 0.115; Form.soft(b("app"), ONE, Vector3(x + G, top + 0.002, z0 - 0.02), Vector3(x + W - G, y + H - G, z0 + 0.018), 0.003, "xXyYZ", 0.1)
	Form.soft(b("black"), ONE, Vector3(x + 0.004, top + 0.008, z0 + 0.016), Vector3(x + W - 0.004, y + H - 0.006, z0 + 0.0215), 0.002, "xXyYZ", 0.1)
	var turn := Basis(Vector3.RIGHT, PI / 2); for q in [0.16, 0.84]: _knob(Transform3D(turn, Vector3(x + W * q, y + H - 0.058, z0 + 0.0212)), 0.017)
	b("mark").box(ONE, Vector3(x + W * 0.5 - 0.05, y + H - 0.070, z0 + 0.0212), Vector3(x + W * 0.5 + 0.05, y + H - 0.046, z0 + 0.0220), "Z", 0.1)
	Fronts.note(s, Rect2(x + G, y + G, W - G * 2, top - y - G), z0 - 0.021, "down", "oven", z0 - 0.06, func():
		Form.soft(b("app"), ONE, Vector3(x + G, y + G, z0 - 0.02), Vector3(x + W - G, top, z0 + 0.018), 0.003, "xXyYzZ", 0.1); Form.soft(b("black"), ONE, Vector3(x + 0.022, y + 0.03, z0 + 0.016), Vector3(x + W - 0.022, top - 0.055, z0 + 0.0215), 0.002, "xXyYZ", 0.1); _bar("steel", Vector3(x + 0.05, top - 0.024, z0 + 0.018), Vector3(x + W - 0.05, top - 0.024, z0 + 0.018), 0.008, 0.042))
func _range(x: float, W: float) -> void:
	var a := b("app"); var dd := d + 0.03; var top := h - 0.004; Form.soft(a, ONE, Vector3(x + 0.003, 0.1, 0.01), Vector3(x + W - 0.003, top, dd - 0.02), 0.003, "xXY", 0.1); b("dark").box(ONE, Vector3(x + 0.004, 0.1, 0.02), Vector3(x + W - 0.004, top - 0.11, dd - 0.031), "Z", 0.2); b("dark").box(ONE, Vector3(x + 0.03, 0.0, 0.02), Vector3(x + W - 0.03, 0.1, dd - 0.08), "xXZ", 0.2)
	for q in [x + 0.05, x + W - 0.05]: b("steel").lathe(Transform3D(Basis.IDENTITY, Vector3(q, 0, dd - 0.07)), [Vector2(0.022, 0), Vector2(0.018, 0.02), Vector2(0.018, 0.1)], 16)
	Form.soft(a, ONE, Vector3(x + 0.003, top - 0.115, dd - 0.03), Vector3(x + W - 0.003, top - 0.002, dd + 0.02), 0.008, "xXyYZ", 0.1); var n := 6; for k in n: _knob(Transform3D(Basis(Vector3.RIGHT, PI / 2), Vector3(x + W * (k + 0.8) / (n + 0.6), top - 0.06, dd + 0.0195)), 0.021)
	var split := x + W * 0.62; var y0 := 0.255; var y1 := top - 0.125
	for q in [[x + 0.006, split - 0.003, y0, y1], [split + 0.003, x + W - 0.006, y0, y1], [x + 0.006, x + W - 0.006, 0.11, y0 - 0.008]]:
		Fronts.note(s, Rect2(q[0], q[2], q[1] - q[0], q[3] - q[2]), dd - 0.03, "down" if q[3] - q[2] > 0.3 else "drawer", "oven" if q[3] - q[2] > 0.3 else "drawer_pans", dd - 0.06, func():
			Form.soft(a, ONE, Vector3(q[0], q[2], dd - 0.03), Vector3(q[1], q[3], dd + 0.006), 0.005, "xXyYzZ", 0.1)
			if q[3] - q[2] > 0.3: Form.soft(b("black"), ONE, Vector3(q[0] + 0.06, q[2] + 0.09, dd + 0.004), Vector3(q[1] - 0.06, q[3] - 0.13, dd + 0.0085), 0.002, "xXyYZ", 0.1)
			_bar("steel", Vector3(q[0] + 0.03, q[3] - 0.045, dd + 0.005), Vector3(q[1] - 0.03, q[3] - 0.045, dd + 0.005), 0.009, 0.045))
	_gas(x + W * 0.5, W - 0.012, top, dd * 0.5 + 0.0, 0.54, false)
func _drum(x: float, y: float, dry: bool) -> void: # one machine, 60 cm wide and 85 tall
	var a := b("app"); var z := 0.6; var c := Vector3(x, y + 0.40, z); var turn := Basis(Vector3.RIGHT, PI / 2); a.box(ONE, Vector3(x - 0.2975, y + 0.012, 0.03), Vector3(x + 0.2975, y + 0.85, z), "xXyY", 0.08); a.box(ONE, Vector3(x - 0.2975, y + 0.722, z - 0.01), Vector3(x + 0.2975, y + 0.85, z), "Z", 0.05)
	var o := [] # the front, with a round hole for the door: a corner of the mesh hidden behind the door would be dark and smear
	for q in [0.0, 0.05, 0.15, 0.35, 0.65, 1.0]:
		var hole := Form.ring(Vector3.ZERO, 0.218, 0.218, 0.217, 5, 5); var rim := Form.ring(Vector3(0, 0, -0.033), 0.2975, 0.355, 0.002, 5, 5); var g := PackedVector3Array()
		for i in rim.size(): var v := hole[i].lerp(rim[i], q); g.append(Vector3(x + v.x, y + 0.40 + v.z, z))
		o.append(g)
	Form.loft(a, o, Vector3(x, y + 0.4, z + 5))
	b("dark").box(ONE, Vector3(x - 0.27, y, 0.05), Vector3(x + 0.27, y + 0.012, z - 0.03), "xXZ", 0.2); b("mark").box(ONE, Vector3(x - 0.297, y + 0.7225, z - 0.002), Vector3(x + 0.297, y + 0.7245, z + 0.0006), "Z", 0.2)
	b("dark").box(ONE, Vector3(x - 0.2, y + 0.2, 0.05), Vector3(x + 0.2, y + 0.6, z - 0.005), "Z", 0.2)
	Fronts.note(s, Rect2(x - 0.215, y + 0.185, 0.43, 0.43), z - 0.001, "left", "drum", z - 0.12, func():
		b("drum").lathe(Transform3D(turn, c), [Vector2(0.222, 0), Vector2(0.222, 0.010), Vector2(0.214, 0.022), Vector2(0.186, 0.026), Vector2(0.176, 0.020)], 56, true); b("black").lathe(Transform3D(turn, c), [Vector2(0.177, 0.021), Vector2(0.150, 0.030), Vector2(0.10, 0.034), Vector2(0.0001, 0.036)], 48, true); Form.soft(b("drum"), ONE, c + Vector3(0.178, -0.05, 0.018), c + Vector3(0.206, 0.05, 0.036), 0.006, "xXyYZ", 0.05))
	Form.soft(b("black"), ONE, Vector3(x + 0.06, y + 0.755, z - 0.01), Vector3(x + 0.245, y + 0.812, z + 0.002), 0.002, "xXyYZ", 0.1); b("drum").lathe(Transform3D(turn, Vector3(x, y + 0.785, z)), [Vector2(0.032, 0), Vector2(0.032, 0.004), Vector2(0.027, 0.006), Vector2(0.025, 0.024), Vector2(0.0001, 0.026)], 30)
	if not dry: Form.soft(a, ONE, Vector3(x - 0.285, y + 0.745, z - 0.01), Vector3(x - 0.085, y + 0.83, z + 0.0025), 0.002, "xXyYZ", 0.1)
	else: b("mark").box(ONE, Vector3(x - 0.26, y + 0.04, z), Vector3(x + 0.26, y + 0.085, z + 0.0015), "xXyYZ", 0.1)
func _wine(x: float, W: float, top: float) -> void:
	var a := b("black"); var H := top - FOOT; var y := FOOT; var f := 0.035; b("dark").box(ONE, Vector3(x + 0.01, y, 0.05), Vector3(x + W - 0.01, y + H, d), "Z", 0.2)
	for q in [Rect2(x + G, y, f, H - G), Rect2(x + W - f - G, y, f, H - G), Rect2(x + f, y, W - f * 2, f), Rect2(x + f, y + H - f - G, W - f * 2, f)]: Form.soft(a, ONE, Vector3(q.position.x, q.position.y, d - 0.03), Vector3(q.end.x, q.end.y, d + 0.02), 0.002, "xXyYzZ", 0.1)
	var rows := 6; var n := maxi(2, int((W - f * 2) / 0.095))
	for j in rows:
		var yy := y + f + (H - f * 2) * j / rows; b("wood").box(ONE, Vector3(x + f, yy, 0.06), Vector3(x + W - f, yy + 0.018, d - 0.05), "YZ", 0.1)
		for i in n: var c := Vector3(x + f + (W - f * 2) * (i + 0.5) / n, yy + 0.055, d - 0.10); b("iron").lathe(Transform3D(Basis(Vector3.RIGHT, PI / 2), c), [Vector2(0.036, -0.2), Vector2(0.036, 0.0), Vector2(0.030, 0.004), Vector2(0.0001, -0.004)], 18)
	_glazed(Rect2(x + f, y + f, W - f * 2, H - f * 2), d + 0.012); _bar("steel", Vector3(x + W - 0.02, y + H * 0.35, d + 0.02), Vector3(x + W - 0.02, y + H * 0.8, d + 0.02), 0.006, 0.03)
func _glazed(r: Rect2, z: float) -> void: b("see").sheet(Vector3(r.position.x, r.position.y, z), Vector3.RIGHT, Vector3.UP, PackedFloat32Array([0, r.size.x]), PackedFloat32Array([0, r.size.y]))

func _tall() -> void:
	var f := b("fin"); var t := 0.018; b("dark").box(ONE, Vector3(x0, 0, 0), Vector3(x1, FOOT, d - 0.05), "Z", 0.2)
	for q in [x0, x1 - t]: f.box(ONE, Vector3(q, 0, 0), Vector3(q + t, h, d + 0.02), "xXYZ", 0.12)
	f.box(ONE, Vector3(x0 + t, h - t, 0), Vector3(x1 - t, h, d), "Y", 0.15); var up := 1.95 if h > 2.2 else h; var top := h - G
	for q in spans(it):
		var x: float = q.x0; var W: float = q.x1 - q.x0
		if q.k != "fridge" and q.k != "open": b("dark").box(ONE, Vector3(x, FOOT, 0), Vector3(q.x1, h - t, d - 0.001), "Z", 0.3)
		match q.k:
			"open": _shelves(x, FOOT, W, h - FOOT, d + 0.018)
			"fridge_in": keeps = "fridge"; _doors2(x, 0.80, W, up - 0.80, 0.80); keeps = "freezer"; _doors2(x, FOOT, W, 0.70, 0.1); keeps = "boxes"; if top - up > 0.12: _doors2(x, up, W, top - up, up)
			"tower": keeps = "pots"; _front(x, FOOT, W, 0.30, true); _front(x, FOOT + 0.30, W, 0.24, true); _oven(x, 0.64, W, 0.60); _oven(x, 1.24, W, 0.46); keeps = "boxes"; _doors(x, 1.70, W, top - 1.70, 1.7)
			"fridge": _fridge(x, W); keeps = "boxes"; if h > 1.98: b("dark").box(ONE, Vector3(x, 1.88, 0), Vector3(q.x1, h - t, d - 0.001), "Z", 0.3); _doors(x, 1.89, W, top - 1.89, 1.89)
			_:
				keeps = "food"; _doors(x, FOOT, W, up - FOOT); keeps = "boxes"; if top - up > 0.12: _doors(x, up, W, top - up, up)
func _doors2(x: float, y: float, W: float, H: float, base: float) -> void: _front(x, y, W, H, false, false, base)
func _fridge(x: float, W: float) -> void:
	var a := b("app"); var X := x + 0.022; var E := x + W - 0.022; var c := (X + E) * 0.5; var z := d + 0.045; for q in [x, x + W - 0.018]: b("fin").box(ONE, Vector3(q, 0, 0), Vector3(q + 0.018, 1.88, d + 0.02), "xXZ", 0.12)
	b("dark").box(ONE, Vector3(X, 0.0, 0.03), Vector3(E, 1.84, z - 0.062), "xXYZ", 0.14); var g := 0.003
	for q in [[X, c - g, 0.76, 1.84, "left"], [c + g, E, 0.76, 1.84, "right"], [X, E, 0.42, 0.75, "drawer"], [X, E, 0.06, 0.41, "drawer"]]:
		Fronts.note(s, Rect2(q[0], q[2], q[1] - q[0], q[3] - q[2]), z - 0.061, q[4], "fridge" if q[4] != "drawer" else "drawer_cold", z - 0.1, func():
			Form.soft(a, ONE, Vector3(q[0], q[2], z - 0.06), Vector3(q[1], q[3], z), 0.007, "xXyYzZ", 0.09)
			if q[4] == "drawer": var y: float = q[3] - 0.05; _bar("steel", Vector3(X + 0.1, y, z - 0.001), Vector3(E - 0.1, y, z - 0.001), 0.009, 0.045)
			else: var x_: float = c + (-0.045 if q[4] == "left" else 0.045); _bar("steel", Vector3(x_, 0.98, z - 0.001), Vector3(x_, 1.62, z - 0.001), 0.009, 0.045))

func _wall() -> void:
	var f := b("fin"); var t := 0.018; var sp := spans(it); var led: bool = it.get("led", true)
	for q in sp:
		var x: float = q.x0; var W: float = q.x1 - q.x0; var c := x + W * 0.5
		match q.k:
			"gap": continue
			"open": _shelves(x, 0, W, h, d + 0.018)
			"chimney":
				Form.soft(b("app"), ONE, Vector3(x + 0.004, 0.05, 0.0), Vector3(q.x1 - 0.004, 0.105, 0.50), 0.003, "xXyYZ", 0.08); Form.soft(b("app"), ONE, Vector3(c - 0.15, 0.104, 0.0), Vector3(c + 0.15, maxf(h, 0.3), 0.27), 0.003, "xXYZ", 0.1); b("mark").box(ONE, Vector3(x + 0.04, 0.045, 0.05), Vector3(q.x1 - 0.04, 0.0505, 0.44), "yxXzZ", 0.1); _spots(c, W, 0.044, 0.40); continue
			"mantel":
				f.box(ONE, Vector3(x + 0.02, 0.0, 0), Vector3(q.x1 - 0.02, h, 0.46), "xXYZ", 0.1); Form.soft(f, ONE, Vector3(x, 0.0, 0), Vector3(q.x1, 0.10, 0.485), 0.004, "xXYZ", 0.1); Form.soft(f, ONE, Vector3(x + 0.008, 0.10, 0), Vector3(q.x1 - 0.008, 0.122, 0.473), 0.004, "xXYZ", 0.1); f.box(ONE, Vector3(x, 0.0, 0), Vector3(q.x1, 0.002, 0.485), "y", 0.1); b("steel").box(ONE, Vector3(c - W * 0.36, -0.004, 0.07), Vector3(c + W * 0.36, 0.001, 0.42), "yxXzZ", 0.1); _spots(c, W * 0.8, -0.005, 0.38); continue
		keeps = "plates"; var y := 0.0
		if q.k == "hood": y = 0.05; b("app").box(ONE, Vector3(x + 0.004, 0.012, 0.03), Vector3(q.x1 - 0.004, 0.05, d - 0.01), "xXyZ", 0.1); _spots(c, W, 0.0115, d - 0.07)
		if q.k != "open": f.box(ONE, Vector3(x, y, 0), Vector3(q.x1, y + t, d), "yZ", 0.12); f.box(ONE, Vector3(x, h - t, 0), Vector3(q.x1, h, d), "YZ", 0.14); f.box(ONE, Vector3(x, y, 0), Vector3(x + t, h, d), "xXZ", 0.12); f.box(ONE, Vector3(q.x1 - t, y, 0), Vector3(q.x1, h, d), "xXZ", 0.12)
		match q.k:
			"doors", "hood": b("dark").box(ONE, Vector3(x + t, y + t, 0), Vector3(q.x1 - t, h - t, d - 0.001), "Z", 0.3); _doors(x, y, W, h - y, 1.5)
			"corner": b("dark").box(ONE, Vector3(x + t, t, 0), Vector3(q.x1 - t, h - t, d - 0.001), "Z", 0.3); _front(x, 0, W, h, false, false, 1.5, false)
			"glass":
				f.box(ONE, Vector3(x + t, t, 0), Vector3(q.x1 - t, h - t, 0.012), "Z", 0.12); var m := maxi(1, roundi(h / 0.36)); for j in range(1, m): f.box(ONE, Vector3(x + t, h * j / m - 0.009, 0.012), Vector3(q.x1 - t, h * j / m + 0.009, d - 0.02), "yYZ", 0.12)
				var n := maxi(1, roundi(W / 0.45)); for i in n: var r := Rect2(x + W * i / n + G, G, W / n - G * 2, h - G * 2); var e := 0.045; for v in [Rect2(r.position, Vector2(e, r.size.y)), Rect2(Vector2(r.end.x - e, r.position.y), Vector2(e, r.size.y)), Rect2(r.position + Vector2(e, 0), Vector2(r.size.x - e * 2, e)), Rect2(Vector2(r.position.x + e, r.end.y - e), Vector2(r.size.x - e * 2, e))]: Form.soft(f, ONE, Vector3(v.position.x, v.position.y, d), Vector3(v.end.x, v.end.y, d + 0.02), 0.0012, "xXyYzZ", 0.1)
				for i in n: _glazed(Rect2(x + W * i / n + 0.045, 0.045, W / n - 0.09, h - 0.09), d + 0.01); Craft._pull(it, b("hand"), Rect2(x + W * i / n + G, G, W / n - G * 2, h - G * 2), d + 0.02, false, i % 2 == 1, 1.5)
	if led: for q in _dark(sp): b("lit").box(ONE, Vector3(q[0] + 0.03, -0.004, 0.085), Vector3(q[1] - 0.03, -0.0005, 0.097), "yxXzZ", 0.1)
func _spots(c: float, W: float, y: float, z: float) -> void: for q in [-0.3, 0.3]: b("lit").lathe(Transform3D(Basis.IDENTITY, Vector3(c + q * W, y, z)), [Vector2(0.0001, 0), Vector2(0.022, 0), Vector2(0.024, 0.004)], 20)
static func _dark(sp: Array) -> Array: # stretches with a light strip under them
	var o := []
	for q in sp:
		if q.k in HOODS or q.k == "gap": continue
		if o and absf(o[-1][1] - q.x0) < 0.001: o[-1][1] = q.x1
		else: o.append([q.x0, q.x1])
	return o
static func bulbs(it: Dictionary) -> Array:
	var o := []
	if it.key != "k_wall": return o
	var sp := spans(it)
	if it.get("led", true): for q in _dark(sp): var n := maxi(1, roundi((q[1] - q[0]) / 0.34)); for i in n: o.append({"p": [q[0] + (q[1] - q[0]) * (i + 0.5) / n, -0.012, 0.091], "r": 0.03, "cone": 0.0, "clear": 0.0})
	for q in sp: if q.k in HOODS: for v in [-0.3, 0.3]: var W: float = (q.x1 - q.x0) * (0.8 if q.k == "mantel" else 1.0); o.append({"p": [(q.x0 + q.x1) * 0.5 + v * W, {"hood": 0.0, "chimney": 0.03, "mantel": -0.015}[q.k], float(it.d) - 0.07 if q.k == "hood" else 0.40 if q.k == "chimney" else 0.38], "r": 0.022, "cone": 0.25, "clear": 0.0})
	return o
