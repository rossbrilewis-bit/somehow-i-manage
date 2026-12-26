extends Node3D
# Changes furnished houses at random, hundreds of times, and looks for anything lost, overlapping or impossible. godot --headless --path . res://dev/draft.tscn -- [seed]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var rng := RandomNumberGenerator.new(); rng.seed = int(a[0]) if a else 1; var bad := {}; var did := {}; var t0 := Time.get_ticks_msec(); var houses := 0; var away := 0; var gone := 0; var most := 0
	while Time.get_ticks_msec() - t0 < 40000:
		var q := Plans.ask(); q.look = Plans.LOOKS.keys()[rng.randi() % 6]; q.beds = rng.randi_range(1, 6); q.baths = rng.randi_range(1, 3); q.storeys = rng.randi_range(1, 2); q.size = rng.randi_range(0, 2); q.garage = ["none", "attached", "detached"][rng.randi() % 3]
		var h := Plans.make(q, Plans.NAMES.keys()[rng.randi() % 4], rng.randf() < 0.5); houses += 1
		for r in House.rooms(h): Auto.new(h, r.id, "co", 0.5).furnish()
		var f0 := Draft.faults(h); if f0: bad["a new house has faults"] = [q, f0]
		for turn in 8:
			var n: int = rng.randi() % h.storeys.size(); var l := Draft.rooms(h.storeys[n]); var r: Dictionary = l[rng.randi() % l.size()]; var other: Dictionary = l[rng.randi() % l.size()]; var o := []; var into := {}; var what: String = ["pull", "pull", "pull", "part", "split", "merge", "swap", "add", "remove"][rng.randi() % 9]
			match what:
				"pull", "part":
					var e := Draft.side(r, rng.randi() % r.poly.size()); if what == "pull": e = Draft.whole(l, e)
					o = Draft.pull(l, e, snappedf(rng.randf_range(-1.5, 1.5), 0.1)); if not Draft.sound(o, l): o = []
				"split": o = Draft.split(l, r.id, Draft.fresh(h))
				"merge": if r != other: o = Draft.merge(l, r.id, other.id); into = {other.id: r.id}
				"swap": if r != other: o = Draft.swap(l, r.id, other.id)
				"add": o = Draft.add(l, r.id, rng.randi() % r.poly.size(), Draft.fresh(h), "bedroom", "New bedroom")
				"remove": if l.size() > 3: o = l.filter(func(x): return x != r)
			if o.is_empty(): continue
			did[what] = did.get(what, 0) + 1; var was := h.duplicate(true); var many: int = h.items.filter(func(i): return i.key not in ["downlight", "curtain", "sheer"]).size() + h.storage.size(); var ops: int = h.storeys[n].openings.size(); var ms := Time.get_ticks_msec(); var res := Draft.apply(h, n, o, into); most = maxi(most, Time.get_ticks_msec() - ms); away += res.away; gone += res.gone
			var note := func(k: String, x: Variant) -> void: if not bad.has(k): bad[k] = [what, x, q]
			if h.items.filter(func(i): return i.key not in ["downlight", "curtain", "sheer"]).size() + h.storage.size() != many: note.call("furniture was lost", many)
			if h.storeys[n].openings.size() + res.gone != ops: note.call("openings do not add up", ops)
			var ids := {}; for i in h.items: if ids.has(i.id): note.call("two pieces with one name", i.id)
			else: ids[i.id] = 1
			for i in h.items: if i.has("on") and i.on != "" and not h.items.any(func(z): return z.id == i.on): note.call("a thing stands on nothing", i)
			for w in h.storeys[n].walls: if House.sides(h.storeys[n], w).size() not in [1, 2]: note.call("a wall belongs to %d rooms" % House.sides(h.storeys[n], w).size(), w)
			for x in h.storeys[n].rooms: if House.outline(h.storeys[n], x).poly.size() < 4: note.call("a room without shape", x.id)
			for i in h.items: if i.key == "sofa" or Score.info(i).get("kind", "") in ["sofa", "bed"]: var hr := House.room(h, i.room); if hr.is_empty() or not Score._in(i, House.outline(House.floor_of(h, i.room), hr).poly): note.call("a piece is outside its room", i)
			Draft.faults(h)
	for k in bad: print("FAILED ", k, " ", str(bad[k]).left(420))
	print("%d houses, %s, %d pieces to storage, %d openings lost, slowest %d ms, %d kinds of trouble" % [houses, did, away, gone, most, bad.size()]); get_tree().quit(1 if bad else 0)
