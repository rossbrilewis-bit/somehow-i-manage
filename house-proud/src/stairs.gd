class_name Stairs
## Stairs from one storey to the next: how much room they take, how high a foot stands on them, the hole they need in the floor above, and what they look like.
## Saved as {"id", "x", "z" (the middle on the plan), "turn" (quarter turns), "kind": "straight" or "u", "look": "solid" or "open", "fin", "metal"}. In its own frame a stair climbs towards +z from z = 0.
const GO := 0.26; const WIDE := 0.95; const KINDS := {"straight": "Straight", "u": "Turning back"}; const LOOKS := {"solid": "Closed", "open": "Open treads"}
static func shape(s: Dictionary, H: float) -> Dictionary:
	var rise := H + House.SLAB; var n := ceili(rise / 0.187); var rh := rise / n; var w := WIDE; var o := {"rise": rise, "n": n, "rh": rh, "w": w, "u": s.get("kind", "straight") == "u"}
	if o.u: o.n1 = ceili(n / 2.0); o.n2 = n - o.n1; o.zl = (o.n1 - 1) * GO; o.W = w * 2.0 + 0.08; o.L = o.zl + w; o.zb = o.zl - (o.n2 - 1) * GO; o.hole = Rect2(0, o.zb, o.W, o.L - o.zb)
	else: o.W = w; o.L = (n - 1) * GO; o.zb = maxf(0.0, ((H - 2.08) / rh - 1.0) * GO); o.hole = Rect2(0, o.zb, o.W, o.L - o.zb)
	return o
static func frame(s: Dictionary, o: Dictionary, y := 0.0) -> Transform3D: return Transform3D(Basis(Vector3.UP, int(s.get("turn", 0)) * PI * 0.5), Vector3(s.x, y, s.z)) * Transform3D(Basis.IDENTITY, Vector3(-o.W * 0.5, 0, -o.L * 0.5))
static func on_plan(t: Transform3D, r: Rect2) -> Rect2: var a := t * Vector3(r.position.x, 0, r.position.y); var b := t * Vector3(r.end.x, 0, r.end.y); return Rect2(Vector2(a.x, a.z), Vector2.ZERO).expand(Vector2(b.x, b.z))
static func hole(s: Dictionary, H: float) -> Rect2: var o := shape(s, H); return on_plan(frame(s, o), o.hole)
static func foot(s: Dictionary, H: float) -> Rect2: var o := shape(s, H); return on_plan(frame(s, o), Rect2(0, 0, o.W, o.L))
## How high a foot stands at this place in the stair's own frame
static func high(o: Dictionary, q: Vector2) -> float:
	if not o.u: return clampf((q.y / GO + 0.6) * o.rh, 0.0, o.rise)
	var top: float = o.n1 * o.rh
	if q.x <= o.w + 0.04: return clampf((q.y / GO + 0.6) * o.rh, 0.0, top)
	return clampf(top + maxf(0.0, (o.zl - q.y) / GO + 0.6) * o.rh, top, o.rise) if q.y < o.zl else top
## Builds it into the house. low and up: the rooms it joins; walls: the outlines of both, to leave the rail out along a wall
static func build(sh: Shell, s: Dictionary, st: Dictionary, y: float, low: String, up: String, lines: Array) -> Dictionary:
	var H: float = st.height; var o := shape(s, H); var t := frame(s, o, y); var tread := Buf.new(); var body := Buf.new(); var rail := Buf.new(); var bars := Buf.new(); var open: bool = s.get("look", "solid") == "open"; var w: float = o.w
	var by_wall := func(a: Vector2, b: Vector2) -> bool: # is there a wall along this side?
		var p := t * Vector3((a.x + b.x) * 0.5, 0, (a.y + b.y) * 0.5); var q := Vector2(p.x, p.z)
		for l in lines: for i in l.size(): if Geometry2D.get_closest_point_to_segment(q, l[i], l[(i + 1) % l.size()]).distance_to(q) < 0.16: return true
		return false
	var step := func(x0: float, x1: float, z0: float, z1: float, h: float, back: bool) -> void:
		var nose := 0.022; tread.box(t, Vector3(x0, h - 0.042, z0 - (nose if not back else 0.0)), Vector3(x1, h, z1 + (nose if back else 0.0)), "xXyYzZ", 0.2)
		if not open: body.box(t, Vector3(x0 + 0.004, 0, z0), Vector3(x1 - 0.004, h - 0.042, z1), "xXzZ", 0.25)
	var beam := func(a: Vector3, b: Vector3, wide: float, tall: float, to: Buf) -> void:
		var d := b - a; var f := Transform3D(Basis.looking_at(d.normalized(), Vector3.UP), a); to.box(t * f, Vector3(-wide * 0.5, -tall * 0.5, -d.length()), Vector3(wide * 0.5, tall * 0.5, 0), "xXyYzZ", 0.3)
	var side := func(x: float, z0: float, z1: float, h0: float, h1: float, every: float) -> void: # a rail with bars beneath it
		var n := maxi(1, roundi(absf(z1 - z0) / every))
		beam.call(Vector3(x, h0 + 0.94, z0), Vector3(x, h1 + 0.94, z1), 0.045, 0.06, rail)
		for k in n + 1: var f := float(k) / n; var z := lerpf(z0, z1, f); var h := lerpf(h0, h1, f); var g := 0.02 if k in [0, n] else 0.007; bars.box(t, Vector3(x - g, h - 0.05, z - g), Vector3(x + g, h + 0.92, z + g), "xXzZ", 0.5)
	if o.u:
		for k in o.n1 - 1: step.call(0.0, w, k * GO, (k + 1) * GO, (k + 1) * o.rh, false)
		var hl: float = o.n1 * o.rh; tread.box(t, Vector3(0, hl - 0.042, o.zl), Vector3(o.W, hl, o.L), "xXyYzZ", 0.2); body.box(t, Vector3(0.004, 0 if not open else hl - 0.2, o.zl), Vector3(o.W - 0.004, hl - 0.042, o.L), "xXzZy", 0.25)
		for k in o.n2 - 1: step.call(o.W - w, o.W, o.zl - (k + 1) * GO, o.zl - k * GO, hl + (k + 1) * o.rh, true)
		if open: for x in [0.06, w - 0.06]: beam.call(Vector3(x, 0.02, -0.02), Vector3(x, hl - 0.16, o.zl), 0.05, 0.2, bars)
		if open: for x in [o.W - w + 0.06, o.W - 0.06]: beam.call(Vector3(x, hl - 0.16, o.zl + 0.02), Vector3(x, o.rise - 0.18, o.zb), 0.05, 0.2, bars)
		if not by_wall.call(Vector2(0, 0), Vector2(0, o.zl)): side.call(0.03, 0.05, o.zl, o.rh, hl, 0.13)
		side.call(w - 0.02, 0.05, o.zl - 0.02, o.rh, hl, 0.13); side.call(o.W - w + 0.02, o.zl - 0.02, o.zb + 0.02, hl + o.rh * 0.6, o.rise, 0.13)
		if not by_wall.call(Vector2(o.W, 0), Vector2(o.W, o.zl)): side.call(o.W - 0.03, o.zl, o.zb + 0.02, hl, o.rise, 0.13)
	else:
		for k in o.n - 1: step.call(0.0, w, k * GO, (k + 1) * GO, (k + 1) * o.rh, false)
		if open: for x in [0.06, w - 0.06]: beam.call(Vector3(x, 0.02, -0.02), Vector3(x, o.rise - 0.24, o.L), 0.05, 0.2, bars)
		for x in [0.03, w - 0.03]: if not by_wall.call(Vector2(0.0 if x < 0.1 else w, 0), Vector2(0.0 if x < 0.1 else w, o.L)): side.call(x, 0.05, o.L - 0.03, o.rh, o.rise, 0.13)
	# round the hole upstairs: every side but the way out, and none along a wall
	var r: Rect2 = o.hole; var R: float = o.rise; var fence := []
	if o.u: fence = [[Vector2(0, r.position.y), Vector2(0, r.end.y)], [Vector2(o.W, r.position.y), Vector2(o.W, r.end.y)], [Vector2(0, r.end.y), Vector2(o.W, r.end.y)], [Vector2(0, r.position.y), Vector2(w + 0.04, r.position.y)]]
	else: fence = [[Vector2(0, r.position.y), Vector2(0, r.end.y)], [Vector2(o.W, r.position.y), Vector2(o.W, r.end.y)], [Vector2(0, r.position.y), Vector2(o.W, r.position.y)]]
	for f in fence:
		var a: Vector2 = f[0]; var b: Vector2 = f[1]; var m := (a + b) * 0.5; var across := absf(a.x - b.x) > 0.01; var blk := Vector3(absf(b.x - a.x) + 0.05, 1.0, 0.05) if across else Vector3(0.05, 1.0, absf(b.y - a.y) + 0.05); sh._block(t * Vector3(m.x, R + 0.5, m.y), blk, t.basis.get_euler().y)
		if by_wall.call(a, b): continue
		var out := (m - r.get_center()).normalized() * 0.03; out = Vector2(0, signf(out.y) * 0.03) if across else Vector2(signf(out.x) * 0.03, 0); a += out; b += out; var n := maxi(1, roundi(a.distance_to(b) / 0.11)); beam.call(Vector3(a.x, R + 0.98, a.y), Vector3(b.x, R + 0.98, b.y), 0.045, 0.06, rail)
		for k in n + 1: var q := a.lerp(b, float(k) / n); var g := 0.02 if k in [0, n] else 0.007; bars.box(t, Vector3(q.x - g, R - 0.02, q.y - g), Vector3(q.x + g, R + 0.96, q.y + g), "xXzZ", 0.5)
	# the edge of the floor round the hole, facing into it: the other way round one looked between the storeys into the garden
	var lip := Buf.new(); var c := [Vector2(r.position.x, r.position.y), Vector2(r.end.x, r.position.y), Vector2(r.end.x, r.end.y), Vector2(r.position.x, r.end.y)]
	for k in 4: var a: Vector2 = c[k]; var b: Vector2 = c[(k + 1) % 4]; var pa := t * Vector3(a.x, H, a.y); var pb := t * Vector3(b.x, H, b.y); lip.sheet(pa, (pb - pa).normalized(), Vector3.UP, Buf.lines(0, pa.distance_to(pb), [], 0.3), Buf.lines(0, House.SLAB, [], 0.15))
	var white := {"f": "satin", "c": s.get("side", "#f3f0e8")}; var metal := {"f": "satin", "c": s.get("metal", "#1f1f1f")}; var fin: Dictionary = s.get("fin", {"f": "v_walnut"}); sh.rooms = [low, up]
	for q in [[tread, fin], [body, white], [rail, fin], [bars, metal], [lip, white]]: sh.put(q[0], q[1], "stairs:" + str(s.id))
	# what a body bumps into: the sides all the way up, and under the top
	var tall := func(x0: float, x1: float, z0: float, z1: float, h0: float, h1: float) -> void: sh._block(t * Vector3((x0 + x1) * 0.5, (h0 + h1) * 0.5, (z0 + z1) * 0.5), Vector3(maxf(0.05, x1 - x0), h1 - h0, maxf(0.05, z1 - z0)), t.basis.get_euler().y)
	for x in [0.0, o.W]: tall.call(x, x, 0.0, o.L, 0.0, H); tall.call(x, x, r.position.y, r.end.y, H, R)
	if o.u: tall.call(0.0, o.W, o.L, o.L, 0.0, R); tall.call(w + 0.04, w + 0.04, 0.0, o.zl, 0.0, R + 0.9); tall.call(w + 0.04, o.W, o.zb, o.zb, 0.0, H - 0.4)
	else: tall.call(0.0, o.W, o.L, o.L, 0.0, H - 0.25)
	sh.rooms = [low]; var k := []; for q in c: k.append(t * Vector3(q.x, H + 0.15, q.y))
	sh.links.append({"id": s.id, "a": low, "b": up, "c": k, "n": Vector3.DOWN, "solid": false}); var m := t * Vector3(r.get_center().x, H + 0.15, r.get_center().y); var hu := t.basis.x * r.size.x * 0.5; var hv := t.basis.z * r.size.y * 0.5; sh.ports.append_array([m.x, m.y, m.z, hu.x, hu.y, hu.z, hv.x, hv.y, hv.z])
	return {"id": s.id, "o": o, "inv": t.affine_inverse(), "y": y, "low": low, "up": up, "hole": on_plan(t, r)}
