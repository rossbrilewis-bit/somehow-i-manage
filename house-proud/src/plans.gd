class_name Plans
## Ready-made houses for what the player asks for: how many bedrooms and bathrooms, one floor or two, a garage, extra rooms, how big, and which look.
## A plan is two rows of rooms with a hall between them; the front row looks at the view. In a house of two floors the stairs climb beside the front door.
const LOOKS := {
	"modern": {"name": "Modern", "ext": {"wall": {"f": "cedar"}, "roof": "flat", "eave": 0.7, "deck": {"f": "deck"}}, "win": "casement", "wide": "slider", "frame": "#1f1f1f", "door": "flush", "front": ["groove", "#1f1f1f"], "h": 2.7},
	"brick": {"name": "Brick", "ext": {"wall": {"f": "brickred"}, "roof": "hip", "pitch": 22, "eave": 0.55, "roofc": {"f": "tileroof", "c": "#4a4543"}, "deck": {"f": "paving"}}, "win": "casement", "wide": "slider", "frame": "#f2f0ea", "door": "shaker", "front": ["four", "#2c3a4a"], "h": 2.6},
	"plaster": {"name": "Plaster", "ext": {"wall": {"f": "render", "c": "#e8e4da"}, "roof": "mono", "pitch": 6, "eave": 0.5, "roofc": {"f": "seamroof", "c": "#3a3d3f"}, "deck": {"f": "paving"}}, "win": "picture", "wide": "slider", "frame": "#4a4641", "door": "flush", "front": ["plank", "#6b4a30"], "h": 2.7},
	"weatherboard": {"name": "Weatherboard", "ext": {"wall": {"f": "weatherboard", "c": "#e9e6dd"}, "roof": "gable", "pitch": 28, "eave": 0.5, "roofc": {"f": "steelroof", "c": "#3c4248"}, "deck": {"f": "deck"}}, "win": "casement", "wide": "bifold", "frame": "#f2f0ea", "door": "three", "front": ["half", "#2f4038"], "h": 2.6},
	"villa": {"name": "Villa", "ext": {"wall": {"f": "weatherboard", "c": "#f1eee4"}, "roof": "hip", "pitch": 30, "eave": 0.45, "roofc": {"f": "steelroof", "c": "#6e2f28"}, "deck": {"f": "deck"}}, "win": "sash", "wide": "french", "frame": "#f2f0ea", "door": "four", "front": ["half", "#6e2f28"], "h": 3.0},
	"chalet": {"name": "Chalet", "ext": {"wall": {"f": "cedarnat"}, "roof": "gable", "pitch": 36, "eave": 1.0, "roofc": {"f": "seamroof", "c": "#2b2d2e"}, "deck": {"f": "deck"}}, "win": "casement", "wide": "slider", "frame": "#6b4a30", "door": "groove", "front": ["groove", "#6b4a30"], "h": 2.6}}
const SIZES := ["Small", "Medium", "Large"]; const EXTRAS := {"study": "Study", "rumpus": "Rumpus room", "laundry": "Laundry"}
const NAMES := {"middle": "Living in the middle", "end": "Living at the end", "corner": "Kitchen on the corner", "apart": "Main bedroom apart"}
const FRONT := {"living": 6.2, "kitchen": 5.6, "master": 4.3, "bed": 3.6, "rumpus": 5.0, "study": 3.0}
const BACK := {"bed": 3.4, "bath": 2.5, "laundry": 2.0, "study": 2.9, "rumpus": 4.6, "wc": 1.7}
const LEAST := {"living": 4.6, "kitchen": 4.4, "master": 3.9, "bed": 2.9, "bath": 2.1, "laundry": 1.8, "study": 2.4, "rumpus": 3.9, "wc": 1.5}
const DEEP := 1.3 # the hall

static func ask() -> Dictionary: return {"look": "weatherboard", "size": 1, "storeys": 1, "beds": 3, "baths": 2, "garage": "attached", "extras": ["laundry"]}
## Every plan that suits, each as [name, house]
static func offers(q: Dictionary) -> Array:
	var o := []
	for way in NAMES:
		for flip in [false, true]:
			var h := make(q, way, flip); if h: o.append([NAMES[way] + (", mirrored" if flip else ""), h])
	return o
## A row of rooms from x0 to x1: widths stretched or squeezed until they fill it. Rooms are [kind, id, name, width]
static func _fit(row: Array, x0: float, x1: float) -> bool:
	var want := 0.0; var low := 0.0; for r in row: want += r[3]; low += LEAST[r[0]]
	var w := x1 - x0; if row.is_empty(): return w < 0.1
	if low > w + 0.01: return false
	var give := 0.0; for r in row: give += 1.0 if r[0] in ["bath", "laundry", "wc"] and w > want else 3.0 if w > want else r[3] - LEAST[r[0]]
	for r in row: r[3] += (w - want) * (1.0 if r[0] in ["bath", "laundry", "wc"] and w > want else 3.0 if w > want else r[3] - LEAST[r[0]]) / maxf(give, 0.001)
	var x := x0; for r in row: r.append(snappedf(x, 0.05)); x += r[3]; r.append(snappedf(x, 0.05))
	row[-1][5] = x1; return true
static func _low(row: Array) -> float: return row.reduce(func(s, r): return s + float(LEAST[r[0]]), 0.0)
## Something to do with a stretch of wall that the rooms asked for would not fill
static func _full(row: Array, w: float, id: String, name: String) -> Array:
	var o := row.duplicate(); var over := w - _sum(row); var soft := row.any(func(r): return r[0] not in ["bath", "laundry", "wc"])
	if w > 0.1 and over > (3.4 if soft else 2.0) and _low(row) + 2.4 <= w or w > 0.1 and row.is_empty(): o.append(["study", id, name, 2.6])
	return o
## Where to part a row so that both ends fit: [how many go left, how good], or nothing
static func _split(row: Array, a: float, b: float) -> Array:
	var o := []; var top := -1e9
	for i in row.size() + 1:
		var l := row.slice(0, i); var r := row.slice(i); if _low(l) > a + 0.01 or _low(r) > b + 0.01: continue
		if l.is_empty() and a > 0.1 and a < 2.4 or r.is_empty() and b > 0.1 and b < 2.4: continue # too narrow for a room of its own
		var s := -absf(_sum(l) - a) - absf(_sum(r) - b); if s > top: top = s; o = [i, s]
	return o
static func _sum(row: Array) -> float: return row.reduce(func(s, r): return s + float(r[3]), 0.0)
static func make(q: Dictionary, way := "middle", flip := false) -> Dictionary:
	var L: Dictionary = LOOKS[q.look]; var k: float = [0.88, 1.0, 1.16][int(q.size)]; var H: float = L.h; var F := snappedf(5.2 * k, 0.1); var B := snappedf(3.7 * maxf(k, 0.95), 0.1); var two: bool = int(q.storeys) == 2 and int(q.beds) > 1; var beds := int(q.beds); var baths := mini(int(q.baths), beds + 1); var ex: Array = q.extras
	var ens := baths > 1; var more := baths - (2 if ens else 1); var g := func(t: Dictionary, kind: String, id: String, name: String) -> Array: return [kind, id, name, float(t[kind]) * k]
	var fr := [g.call(FRONT, "living", "living", "Living room"), g.call(FRONT, "kitchen", "kitchen", "Kitchen and dining")]; var bk := []; var ufr := []; var ubk := []; var bay := 2.15 if two else 0.0
	if "rumpus" in ex: (bk if not two and beds < 3 else fr).append(g.call(FRONT, "rumpus", "rumpus", "Rumpus room"))
	if "laundry" in ex: bk.append(g.call(BACK, "laundry", "laundry", "Laundry"))
	if "study" in ex: bk.append(g.call(BACK, "study", "study", "Study"))
	var master: Array = g.call(FRONT, "master", "master", "Main bedroom"); var nth := ["", "", "Second bedroom", "Third bedroom", "Fourth bedroom", "Fifth bedroom", "Sixth bedroom"]; var rest := []; for i in range(2, beds + 1): rest.append(g.call(BACK, "bed", "bed%d" % i, nth[i]))
	var bath := func(i: int) -> Array: return g.call(BACK, "bath", "bath" if i == 0 else "bath%d" % (i + 1), "Bathroom" if i == 0 else "Guest bathroom" if i == 1 else "Third bathroom")
	if two:
		ufr = [master]; bk.append(bath.call(1) if more > 0 else ["wc", "wc", "Toilet", 1.8]); ubk.append(bath.call(0)); if more > 1: ubk.append(bath.call(2))
		if beds > 4: bk.append(rest.pop_back())
		while rest: # onto whichever side is shorter
			var r: Array = rest.pop_front()
			if _sum(ufr) + 0.5 < _sum(ubk) + bay: r[3] = FRONT.bed * k; ufr.append(r)
			else: ubk.append(r)
	else:
		for i in more + 1: bk.append(bath.call(i))
		fr.append(master)
		while rest:
			var r: Array = rest.pop_back()
			if _sum(fr) + 1.2 < _sum(bk) + 2.0: r[3] = FRONT.bed * k; fr.append(r)
			else: bk.append(r)
	# the order from left to right
	var at := func(row: Array, id: String) -> Array: return row.filter(func(r): return r[1] == id)[0]
	var lv: Array = at.call(fr, "living"); var ki: Array = at.call(fr, "kitchen"); var others := fr.filter(func(r): return r[1] not in ["living", "kitchen", "master"])
	if two:
		fr = {"middle": others + [lv, ki], "end": [lv, ki] + others, "corner": others + [ki, lv], "apart": [ki, lv] + others}[way]
		ufr = [master] + ufr.filter(func(r): return r != master)
	else: fr = {"middle": [master, lv, ki] + others, "end": [master] + others + [ki, lv], "corner": [master] + others + [lv, ki], "apart": [master, ki, lv] + others}[way]
	var entry := 2.0; var W := maxf(_sum(fr), _sum(bk) + entry + bay); if two: W = maxf(W, maxf(_sum(ufr), _sum(ubk) + bay))
	W = snappedf(W, 0.1); var half := []
	var wet := func(r): return r[0] in ["bath", "laundry", "wc"]
	bk.sort_custom(func(a, b): return (1 if wet.call(a) else 0) < (1 if wet.call(b) else 0)) # bedrooms at the left, away from the door
	# where the way in goes, and which rooms lie on either side of it, on both floors: the widest choice that lets every room be big enough
	var pick := []; var most := -1e9
	for more_w in 10:
		var w := W + more_w * 0.5; var room_ := w - entry - bay; var n := roundi(room_ / 0.1)
		for e in range(0, n + 1, 2):
			var x := e * 0.1; if x > 0.05 and x < 1.4 or room_ - x > 0.05 and room_ - x < 1.4: continue
			var a := _split(bk, x, room_ - x); if a.is_empty(): continue
			var u := [0, 0.0]; if two: u = _split(ubk, x + entry, room_ - x); if u.is_empty(): continue
			var good: float = a[1] + u[1] - absf(x + entry * 0.5 - w * 0.5) * 0.15; if good > most: most = good; pick = [w, x, a[0], u[0]]
		if pick: break
	if pick.is_empty(): return {}
	W = snappedf(pick[0], 0.1); var ex0 := snappedf(pick[1], 0.1); var ex1 := snappedf(ex0 + entry + bay, 0.05); var left := _full(bk.slice(0, pick[2]), ex0, "den", "Den"); half = _full(bk.slice(pick[2]), W - ex1, "den2", "Storeroom")
	if not _fit(fr, 0.0, W) or not _fit(left, 0.0, ex0) or not _fit(half, ex1, W): return {}
	var rooms := []; var open := []; var uopen := []; var z1 := DEEP; var z2 := DEEP + B; var ew := 2.4 * minf(k, 1.05); var eh := 1.9
	var hall := func(id: String, name: String, a: float, b: float, w: float) -> Array: # the hall and the part of it that goes to the back wall
		var p := [0.0, 0.0, w, 0.0] + ([w, z1, b, z1, b, z2] if b < w - 0.01 else [w, z2]) + ([a, z2, a, z1, 0.0, z1] if a > 0.01 else [0.0, z2])
		return [id, "hall", name, p]
	var lay_ := func(front: Array, back: Array, o: Array, hid: String, w: float) -> void:
		for r in front:
			var kind: String = {"master": "bedroom", "bed": "bedroom", "rumpus": "living"}.get(r[0], r[0]); var m: float = (r[4] + r[5]) * 0.5; var wd: float = r[5] - r[4]
			if r[0] == "master" and ens and r[4] < 0.01:
				rooms.append([r[1], kind, r[2], [r[4], -F, r[5], -F, r[5], 0.0, ew, 0.0, ew, -eh, r[4], -eh]]); rooms.append(["ensuite", "ensuite", "Ensuite", [r[4], -eh, ew, -eh, ew, 0.0, r[4], 0.0]])
				o.append(["master", "ensuite", ew * 0.5, -eh, "door", {"w": 0.76}]); o.append(["ensuite", "", 0.0, -eh * 0.5, "awning", {"w": 0.9, "h": 0.6, "sill": 1.55}]); o.append([r[1], hid, (ew + r[5]) * 0.5, 0.0, "door", {}])
			else:
				rooms.append([r[1], kind, r[2], [r[4], -F, r[5], -F, r[5], 0.0, r[4], 0.0]])
				if r[0] == "living": o.append([r[1], hid, m, 0.0, "gap", {"w": minf(1.6, wd * 0.3), "h": minf(2.2, H - 0.2)}])
				else: o.append([r[1], hid, r[4] + 0.75 if r[0] != "kitchen" else m, 0.0, "door", {}])
			if r[0] == "kitchen" and wd > 4.9: o.append([r[1], "", r[4] + 1.75, -F, "wide", {"w": 2.6 if wd < 6.0 else 3.2}]); o.append([r[1], "", r[5] - 1.05, -F, "win", {"w": 1.3, "h": 1.15, "sill": 1.05}])
			else: o.append([r[1], "", m, -F, "wide", {"w": clampf(wd * 0.68, 1.8, 5.4)}])
			if r[4] < 0.01 and r[0] in ["living", "rumpus", "bed"] or r[4] < 0.01 and r[0] == "master" and not ens: o.append([r[1], "", 0.0, -F * 0.5, "win", {"w": 1.6, "h": 1.4, "sill": 0.8}])
			if absf(r[5] - w) < 0.01 and r[0] in ["living", "rumpus", "bed"]: o.append([r[1], "", w, -F * 0.5, "win", {"w": 1.6, "h": 1.4, "sill": 0.8}])
		for i in front.size() - 1: if [front[i][0], front[i + 1][0]] in [["living", "kitchen"], ["kitchen", "living"]]: o.append([front[i][1], front[i + 1][1], front[i][5], -F * 0.55, "gap", {"w": minf(2.8, F * 0.5), "h": minf(2.35, H - 0.2)}])
		for r in back:
			var m: float = (r[4] + r[5]) * 0.5; rooms.append([r[1], {"bed": "bedroom", "wc": "bath", "rumpus": "living"}.get(r[0], r[0]), r[2], [r[4], z1, r[5], z1, r[5], z2, r[4], z2]]); o.append([r[1], hid, r[5] - 0.62 if r[0] != "bath" else r[4] + 0.62, z1, "door", {"w": 0.76} if r[0] in ["bath", "wc", "laundry"] else {}])
			if r[0] in ["bath", "wc"]: o.append([r[1], "", m, z2, "awning", {"w": 0.9, "h": 0.6, "sill": 1.55}])
			else: o.append([r[1], "", m, z2, "win", {"w": 0.9 if r[0] == "laundry" else minf(1.8, (r[5] - r[4]) * 0.55), "h": 1.0 if r[0] == "laundry" else 1.35, "sill": 1.1 if r[0] == "laundry" else 0.85}])
	rooms.append(hall.call("hall", "Entry" if two else "Hall and entry", ex0, ex1, W)); lay_.call(fr, left + half, open, "hall", W); open.append(["hall", "", ex0 + entry * 0.5, z2, "front", {}])
	if q.garage == "attached": var gd := 6.0; rooms.append(["garage", "garage", "Garage", [W, z2 - gd, W + 3.8 + (2.2 if int(q.size) else 0.0), z2 - gd, W + 3.8 + (2.2 if int(q.size) else 0.0), z2, W, z2]]); open.append(["garage", "hall", W, z1 * 0.5, "door", {}]); open.append(["garage", "", W + (6.0 if int(q.size) else 3.8) * 0.5, z2, "garage", {"w": 4.8 if int(q.size) else 2.7, "h": 2.15}])
	elif q.garage == "detached": var gx := W + 3.0; var gw := 6.0 if int(q.size) else 3.8; rooms.append(["garage", "garage", "Garage", [gx, z2 - 6.0, gx + gw, z2 - 6.0, gx + gw, z2, gx, z2]]); open.append(["garage", "", gx + gw * 0.5, z2, "garage", {"w": 4.8 if int(q.size) else 2.7, "h": 2.15}]); open.append(["garage", "", gx, z2 - 3.6, "door", {}])
	var lower := rooms.duplicate(); var upper := []; var bx := ex0 + entry
	if two:
		rooms.clear(); var wide := W; var al := _full(ubk.slice(0, pick[3]), bx, "store", "Upstairs study"); var ar := ubk.slice(pick[3]); var need := maxf(bx + bay + _sum(ar), _sum(ufr))
		if need < W - 1.8 and (ar.is_empty() or _low(ar) < need - bx - bay): wide = snappedf(maxf(need, bx + bay), 0.1)
		if ar.is_empty() and wide - bx - bay < 1.4: wide = snappedf(bx + bay, 0.05)
		if _low(ar) > wide - bx - bay + 0.01 or _low(ufr) > wide + 0.01: wide = W
		ar = _full(ar, wide - bx - bay, "nook", "Reading room")
		if not _fit(ufr, 0.0, wide) or not _fit(al, 0.0, bx) or not _fit(ar, bx + bay, wide): return {}
		rooms.append(hall.call("landing", "Landing", bx, bx + bay, wide)); lay_.call(ufr, al + ar, uopen, "landing", wide); uopen.append(["landing", "", bx + bay * 0.5, z2, "win", {"w": 1.0, "h": 1.5, "sill": 0.7}]); upper = rooms
	# onto the plot: the middle of the living room at x = 0, turned over for the mirrored one
	var cx: float = snappedf((lv[4] + lv[5]) * 0.5, 0.1); var s := -1.0 if flip else 1.0
	var X := func(x: float) -> float: return snappedf((x - cx) * s, 0.01)
	var Z := func(z: float) -> float: return snappedf(z + 1.6, 0.01)
	var h := House.starter(); h.items = []; h.storeys = []; h.exterior = L.ext.duplicate(true); h["look"] = q.look; h["asked"] = q.duplicate(true); h["way"] = [way, flip]; h.name = "%s house" % L.name
	for n in [[lower, open, ""], [upper, uopen, "u"]]:
		if n[0].is_empty(): continue
		for r in n[0]:
			var p: Array = r[3]; var o := []; var m := p.size() / 2
			for i in m: var j := (m - i) % m if flip else i; o += [X.call(p[j * 2]), Z.call(p[j * 2 + 1])]
			r[3] = o
		var st := House.lay(n[0], H, n[2]); h.storeys.append(st)
		for a in n[1]:
			var o := {"type": "door"}
			match a[4]:
				"gap": o["model"] = "gap"
				"wide": o = {"type": L.wide, "frame": L.frame, "h": minf(2.4, H - 0.2)}
				"win": o = {"type": L.win, "frame": L.frame}
				"awning": o = {"type": "awning", "frame": L.frame}
				"front": o.merge({"model": L.front[0], "frame": L.front[1], "w": 1.0, "h": 2.15})
				"garage": o.merge({"model": "garage", "frame": L.front[1] if q.look != "modern" else "#2b2d2e"})
				_: o["model"] = L.door
			o.merge(a[5], true); if o.type == "sash": o.w = clampf(o.get("w", 1.0), 0.8, 1.0) if o.get("w", 1.0) < 1.5 else 1.7; o.h = 1.6; o.sill = 0.7
			House.open_up(st, a[0], a[1], Vector2(X.call(a[2]), Z.call(a[3])), o)
	if two: var u := Stairs.shape({"kind": "u"}, H); h.storeys[0].stairs = [{"id": "s1", "x": X.call(bx + 1.06), "z": Z.call(z2 - 0.1 - u.L * 0.5), "turn": 0, "kind": "u", "look": "open" if q.look in ["modern", "plaster"] else "solid", "fin": {"f": "v_walnut" if q.look in ["modern", "villa", "chalet"] else "v_oak"}, "metal": "#1f1f1f"}]
	for st in h.storeys: for r in st.rooms: Homes.spots(h, r)
	h["site"] = Section.first(h); h["at"] = "living"; return h
