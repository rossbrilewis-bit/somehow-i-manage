class_name Career
## The designer's career: reputation, which clients are waiting, and the stars given. Kept in its own file beside the houses.
const PATH := "user://career.json"
static var d := {}
static func _blank() -> Dictionary: return {"v": 1, "rep": 0.0, "done": {}, "open": {}, "made": [], "n": 0, "seen": 0, "rooms": {}}
static func wake() -> void:
	if d: return
	d = _blank(); var j = Store._read(PATH); if j is Dictionary: d.merge(j, true)
## From a backup: the one with the better name stays
static func bring(c: Dictionary) -> void:
	wake()
	if float(c.get("rep", 0.0)) > float(d.rep) or d.open.is_empty() and d.done.is_empty(): d = _blank(); d.merge(c, true); keep()
static func keep() -> void: Store._write(PATH, JSON.stringify(d))
static func level() -> int:
	wake(); var l := 0; for i in Jobs.LEVELS.size(): if float(d.rep) >= Jobs.LEVELS[i][1]: l = i
	return l
static func towards() -> float: # how far to the next level, 0 to 1
	var l := level(); if l == Jobs.LEVELS.size() - 1: return 1.0
	return (float(d.rep) - Jobs.LEVELS[l][1]) / float(Jobs.LEVELS[l + 1][1] - Jobs.LEVELS[l][1])
static func worth(job: Dictionary) -> float: return 1.0 + float(job.level) * 0.8 ## reputation for each star
static func best(id: String) -> float: wake(); return float(d.done.get(id, {}).get("stars", 0.0))
static func find(id: String) -> Dictionary:
	wake(); var j := Jobs.find(id); if j: return j
	for q in d.made: if q.id == id: return q
	return {}
## Everyone who is waiting now: first those begun, then new ones the biggest first, then those done, to be done better
static func board() -> Dictionary:
	wake(); var l := level(); var begun := []; var fresh := []; var done := []
	for j in Jobs.ALL + d.made:
		if d.open.has(j.id) and not d.done.has(j.id): begun.append(j)
		elif d.done.has(j.id): done.append(j)
		elif int(j.level) <= l: fresh.append(j)
	while fresh.size() < 4: var j := invent(maxi(0, l - fresh.size() % 2)); d.made.append(j); fresh.append(j); keep()
	fresh.sort_custom(func(a, b): return int(a.level) > int(b.level)); done.sort_custom(func(a, b): return best(a.id) < best(b.id)); return {"begun": begun, "fresh": fresh, "done": done}
## The job as it is played: numbers come back from a file as decimals
static func play(job: Dictionary) -> Dictionary:
	wake(); if d.open.has(job.id): var h := Store.load_house(d.open[job.id]); if h: return h
	var h := Jobs.start(job); h.id = "j%d_%s" % [int(Time.get_unix_time_from_system()), job.id]; h.created = int(Time.get_unix_time_from_system()); h["brief"] = job.duplicate(true); h["was"] = {"storeys": h.storeys.duplicate(true)}; h["at"] = job.scope[0]; h["split"] = split(job)
	d.open[job.id] = h.id; keep(); return h
## The money room by room, more for what the client cares about
static func split(job: Dictionary) -> Dictionary:
	var o := {}; if not job.get("budget", 0): return o
	var w := {}; var all := 0.0; var h := Homes.make(job.plan)
	for r in job.scope: var k: String = House.room(h, r).kind; w[r] = float({"kitchen": 3.0, "living": 2.2, "bedroom": 1.6, "bath": 1.5, "ensuite": 1.5, "study": 1.2, "hall": 0.6, "laundry": 1.0, "garden": 2.6}.get(k, 1.0)) * (1.35 if r == job.scope[0] else 1.0); all += w[r]
	var left: int = int(job.budget)
	for r in job.scope: var s := int(roundf(job.budget * w[r] / all / 100.0) * 100.0); o[r] = s; left -= s
	o[job.scope[0]] += left; return o
static func finish(h: Dictionary, res: Dictionary) -> Dictionary: # hands the house over; what it did for the name
	wake(); var id: String = h.brief.id; var old := best(id); var l := level(); var gain := maxf(0.0, res.stars - old) * worth(h.brief)
	d.rep = snappedf(float(d.rep) + gain, 0.01); if res.stars >= old: d.done[id] = {"stars": res.stars, "house": h.id, "when": int(Time.get_unix_time_from_system()), "marks": res.cats.map(func(c): return [c.k, c.s])}
	var friend := {}
	if old == 0.0 and res.stars >= 4.3: friend = invent(level(), h.brief); d.made.append(friend)
	keep(); return {"gain": gain, "up": level() > l, "level": level(), "friend": friend, "best": res.stars > old}
# ---- clients made up on the way, so that the work never ends
const FIRST := ["Aroha", "Ben", "Chloe", "Daniel", "Elena", "Finn", "Grace", "Henry", "Isla", "Jack", "Kiri", "Liam", "Mei", "Noah", "Olive", "Pita", "Quentin", "Rua", "Sofia", "Tama", "Uma", "Victor", "Willa", "Zoe"]
const LAST := ["Walker", "Tamatea", "Chen", "O'Brien", "Patel", "Sinclair", "Rangi", "Larsen", "Moreau", "Kapoor", "Fraser", "Novak", "Hughes", "Paki", "Silva", "Byrne"]
const WORK := ["Teacher", "Vet", "Chef", "Pilot", "Musician", "Gardener", "Engineer", "Potter", "Ski instructor", "Baker", "Lawyer", "Fisher", "Writer", "Doctor", "Winemaker", "Photographer"]
const TELLS := {"garden": "looks out at a bare lawn and dreams of eating outside", "bedroom": "sleeps badly and blames the room", "living": "has friends over every weekend and nowhere for them to sit", "kitchen": "cooks every night in a kitchen that fights back", "bath": "wants one room in the house with a lock and some peace", "ensuite": "is tired of queueing for the shower", "study": "works at the end of the ironing board", "hall": "trips over shoes at the front door", "laundry": "has been to the laundrette for a year"}
const SAYS := ["I trust you. Mostly.", "A friend showed me your work. I want that, but mine.", "Please no beige. Or only good beige.", "I know what I like when I see it.", "Make it look as if it had always been like this.", "I have three weeks before my sister visits.", "Nothing I have to be careful with.", "Surprise me, within reason."]
const PLANS := [["flat", "unit", "bach"], ["unit", "family", "bach", "loft"], ["villa", "loft", "lake", "bach"], ["lake", "villa", "estate"], ["estate", "lake", "villa"]]
static func invent(lv: int, from := {}) -> Dictionary:
	d.n = int(d.n) + 1; var g := RandomNumberGenerator.new(); g.seed = hash("client %d %d" % [int(d.n), int(d.get("luck", 7))]); var any := func(l: Array) -> Variant: return l[g.randi() % l.size()]
	var plan: String = any.call(PLANS[lv]); var h := Homes.make(plan); var rooms: Array = House.rooms(h).filter(func(r): return r.kind not in ["garage", "hall", "laundry"] or lv > 1 and r.kind == "hall"); var scope := []; var many := mini(rooms.size(), g.randi_range(1, 1 + lv))
	if g.randf() < 0.24: scope.append("garden")
	while scope.size() < many: var r: Dictionary = any.call(rooms); if r.id not in scope: scope.append(r.id)
	var style: String = any.call(Cat.STYLES.keys()); var who: String = any.call(Person.WHO); var name := "%s %s" % [any.call(FIRST), any.call(LAST)]; var k0: String = House.room(h, scope[0]).kind; var short: String = name.get_slice(" ", 0); var job: String = any.call(WORK)
	var o := {"id": "m%d" % int(d.n), "client": name, "about": "%s, %d" % [job, g.randi_range(24, 74)], "who": who, "level": lv, "hard": g.randi_range(1, 3), "tag": "practical" if g.randf() < 0.5 else "style", "style": style, "also": [], "plan": plan, "scope": scope, "lux": clampf(0.1 + lv * 0.2 + g.randf_range(-0.1, 0.1), 0.0, 1.0), "ask": any.call(SAYS), "needs": []}
	var glad := []; for q in d.done: if d.done[q].stars >= 4.3 and find(q) and find(q).client != from.get("client", ""): glad.append(find(q))
	if from.is_empty() and glad and g.randf() < 0.4: # somebody who was happy comes back
		var q: Dictionary = glad[g.randi() % glad.size()]; name = q.client; short = name.get_slice(" ", 0) if not name.begins_with("The ") else name; o.client = name; o.about = q.about; o.who = q.who; o.style = q.style; o["back"] = true
	o["story"] = "%s %s." % [short, TELLS.get(k0, "wants a home to be proud of")]; if from: o.story += " %s said there was only one person to call: you." % from.client; o["friend"] = from.client
	if o.has("back"): o.story = "%s has never stopped talking about what you did last time. Now there is another place, and nobody else was asked." % short
	var pool := []
	for r in scope: pool += _wishes(r, House.room(h, r), g)
	while o.needs.size() < mini(1 + o.hard + scope.size() / 2, 5) and pool: var w: Array = pool.pop_at(g.randi() % pool.size()); o.needs.append(w)
	var at_: Array = Places.ALL.keys(); o["place"] = at_[g.randi() % at_.size()]; o.story += " The house is at %s." % Places.about(o.place)[0]
	o["means"] = snappedf(g.randf_range(0.96, 1.12), 0.01); o["budget"] = Jobs.worth(o); return o # some clients count every dollar, some do not
static func _wishes(r: String, room: Dictionary, g: RandomNumberGenerator) -> Array:
	var n: String = str(room.name).to_lower(); var hue: String = ["blue", "green", "yellow", "red", "orange"][g.randi() % 5]; var all := [["colour", r, hue, 1, "Something %s in the %s" % [hue, n]]]
	match room.kind:
		"garden": all += [["seats", r, 4, 1, "Four seats outside"], ["have", r, ["y_tree"], 3, "Three trees"], ["have", r, ["fire"], 1, "A fire for cold evenings"], ["have", r, ["y_hedge", "y_wall"], 1, "A hedge or a fence"], ["have", r, ["y_bed", "y_pot"], 3, "Three beds or pots full of flowers"], ["have", r, ["shade"], 1, "Some shade"]]
		"bedroom": all += [["have", r, ["lamp"], 2, "Two lamps in the %s" % n], ["have", r, ["plant"], 1, "A plant in the %s" % n], ["have", r, ["rug"], 1, "A rug to step out onto"], ["have", r, ["mirror"], 1, "A mirror in the %s" % n], ["few", r, ["decor"], 2, "No clutter in the %s" % n]]
		"living": all += [["seats", r, 5, 1, "Seats for five"], ["have", r, ["art"], 2, "Two pieces of art"], ["have", r, ["lamp"], 2, "Lamps, not just ceiling lights"], ["have", r, ["shelf", "shelf_steel", "shelf_tower", "shelf_ladder", "shelf_tall", "bookcase"], 1, "Shelves"], ["have", r, ["plant"], 1, "A big plant"]]
		"kitchen": all += [["have", r, ["cookware"], 3, "Pots, boards and bowls on show"], ["seats", r, 4, 1, "Four places to eat"], ["have", r, ["light"], 1, "A lamp over the table"]]
		"bath", "ensuite": all += [["have", r, ["b_shower"], 1, "A shower"], ["have", r, ["plant"], 1, "Something green by the basin"], ["have", r, ["b_rail"], 1, "A towel rail"]]
	return all
