class_name Duel extends Node
## Design Duel: two phones, one client, one budget, one clock. Everything that has happened is kept in a file, so a phone that is locked, closed or out of reach takes it up where it was.
## The two phones tell each other what they have ("sync"), and each sends what the other lacks. Nothing depends on a message having arrived the first time.
const PATH := "user://duel.json"; const DIR := "user://duels"; const TIMES := [5, 10, 15, 30, 0]
const SHOTS := [["day", 0], ["day", 1], ["evening", 0]] ## what the photographer takes of every room, the same for both houses
var main: Main; var hud: Hud; var link := Link.new(); var page: DuelPage; var d := {"me": {"id": "", "name": ""}, "duels": {}, "record": {}}
var cur := {} ## the duel being played: see begin()
var table := {} ## what the one who opened the room has chosen so far: {job, minutes}
var pal := {} ## how far the other is: {done, rooms, spent, wishes, of, ready}
var warned := 1e9; var told := 0.0; var said := ""; var hold_t := 0.0; var taking := false; var again_me := false; var again_pal := false; var visiting := ""

func _init(h: Hud) -> void: hud = h; main = h.main; page = DuelPage.new(self)
func _ready() -> void:
	var p = Store._read(PATH); if p: d.merge(p, true)
	if d.me.id == "": d.me.id = "%x%x" % [randi(), randi()]
	if OS.get_environment("HP_NAME"): d.me.name = OS.get_environment("HP_NAME") # two copies on one computer, for the tests
	if OS.get_environment("HP_NEAR"): link.also = [OS.get_environment("HP_NEAR")]
	DirAccess.make_dir_recursive_absolute(DIR); add_child(link); _me(); link.joined.connect(_joined); link.lost.connect(_lost); link.heard.connect(_heard); link.found.connect(page.rooms); link.refused.connect(_refused)
func _me() -> void: link.me = {"id": d.me.id, "name": d.me.name if d.me.name else "Player", "app": str(ProjectSettings.get_setting("application/config/version"))}
func keep() -> void: Store._write(PATH, JSON.stringify(d))
func rename(s: String) -> void: d.me.name = s.strip_edges().left(16); _me(); keep()
func friend() -> String: return str(cur.pal.name) if cur else str(link.pal.get("name", "your friend"))
func path(what: String) -> String: return "%s/%s_%s" % [DIR, cur.id, what]
func on() -> bool: return not cur.is_empty() ## is there a duel?
func mine_done() -> bool: return on() and cur.mine.has("res")
func theirs_done() -> bool: return on() and cur.theirs.has("res")

# ---- the lobby
func open_room() -> void: _me(); cur = {}; pal = {}; again_me = false; again_pal = false; link.host({"duel": ""}); if table.is_empty(): choose(15)
## The clients a given time has room for: one room in five minutes, a home in thirty
func clients(minutes: int) -> Array:
	var span: Array = {5: [1, 1], 10: [1, 2], 15: [2, 3], 30: [3, 9], 0: [1, 99]}[minutes]; return Jobs.ALL.filter(func(j): return "garden" not in j.scope and j.scope.size() >= span[0] and j.scope.size() <= span[1])
func choose(minutes: int, id := "") -> void:
	var l := clients(minutes); if l.is_empty(): l = Jobs.ALL.duplicate()
	if id == "": id = table.job if table and l.any(func(j): return j.id == table.job) else str(l[randi() % l.size()].id)
	table = {"minutes": minutes, "job": id}; link.say({"t": "table", "minutes": minutes, "job": id})
func start() -> void: # the one who opened the room says go
	if not link.up or on(): return
	var job := Jobs.find(table.job).duplicate(true); var h := Jobs.start(job); begin({"id": "%x" % (randi() & 0xffffff) + str(int(Time.get_unix_time_from_system()) % 100000), "host": true, "pal": {"id": link.pal.id, "name": link.pal.name}, "job": job, "minutes": int(table.minutes), "end": 0.0, "skew": 0.0, "made": Link.now(), "mine": {}, "theirs": {}, "ip": "", "port": 0, "counted": false}, h); link.say(_start())
func _start() -> Dictionary: return {"t": "start", "id": cur.id, "job": cur.job, "minutes": cur.minutes, "end": cur.end, "house": Store._read(path("start.json"))}
func begin(c: Dictionary, h: Dictionary) -> void:
	cur = c; d.duels[c.id] = c; pal = {}; warned = 1e9; said = ""; again_me = false; again_pal = false; table = {}; link.only = c.pal.id; link.info = {"duel": c.id}
	Store._write(path("start.json"), JSON.stringify(h)); var j: Dictionary = c.job; var o: Dictionary = Store.mend(JSON.parse_string(JSON.stringify(h))); o.id = "w" + str(c.id); o.created = int(Link.now()); o.name = "%s, against %s" % [str(j.client), str(c.pal.name)]
	o["brief"] = j.duplicate(true); o["was"] = {"storeys": o.storeys.duplicate(true)}; o["at"] = j.scope[0]; o["split"] = Career.split(j); o["duel"] = c.id; Store.save(o); keep(); resume(c.id)
func resume(id: String) -> void: # goes on with a duel: decorating, waiting or looking at how it ended
	cur = d.duels[id]; link.only = cur.pal.id; _hold(true)
	if mine_done(): page.show(); return
	var h: Dictionary = Store.load_house("w" + id)
	if h.is_empty(): drop_duel(id); page.front(); return
	main.enter(h)
func drop_duel(id: String) -> void:
	d.duels.erase(id); Store.forget("w" + id); for f in DirAccess.get_files_at(DIR): if f.begins_with(id + "_"): DirAccess.remove_absolute(DIR + "/" + f)
	if on() and cur.id == id: cur = {}
	keep()
func close() -> void: # back to the first screen: the line stays open only while a duel runs
	if not on() or theirs_done() and mine_done(): link.stop(); cur = {}
	link.unscan()

# ---- the clock. It runs by the clock of the phone that opened the room, and goes on while a phone is locked.
func _long() -> float: return float(OS.get_environment("HP_SECONDS")) if OS.get_environment("HP_SECONDS") else cur.minutes * 60.0 # shorter, for the tests
func here() -> float: return Link.now() if not on() or cur.host else Link.now() + float(cur.skew)
func left() -> float: return float(cur.end) - here() if on() and cur.minutes and float(cur.end) > 0.0 else INF
func open_house() -> bool: return on() and main.house.get("duel", "") == cur.id and not main.busy and main.mode in ["design", "walk", "photo"]
static func clock(s: float) -> String: s = maxf(0.0, ceilf(s)); return "%d:%02d" % [int(s) / 60, int(s) % 60]
func _process(dt: float) -> void:
	hold_t -= dt; if hold_t <= 0.0: hold_t = 3.0; _hold(false)
	page.tick()
	if visiting: _see(dt)
	if not on(): return
	if not cur.host and link.up and link.trip < 1e8 and absf(link.skew - float(cur.skew)) > 0.05: cur.skew = link.skew
	if mine_done() or taking: return
	var l := left()
	if open_house():
		if not cur.get("ready", false): cur["ready"] = true; _go(); sync()
		ask_t -= dt
		if cur.minutes and not float(cur.end) and ask_t <= 0.0: ask_t = 4.0; sync() # whichever home opened first, and whatever got lost
		for w in [300.0, 60.0, 10.0]: if l < w and warned >= w and w < _long() and l > 1.0: hud.toast({300.0: "Five minutes left", 60.0: "One minute left", 10.0: "Ten seconds"}[w])
		warned = minf(warned, l) if l < 1e8 else warned
		told -= dt; if told <= 0.0: told = 2.5; _tell()
		if l <= 0.0: hand_in(true)
var ask_t := 0.0
func _go() -> void: # the clock starts when both homes are open, whichever was first
	if not cur.host or not cur.minutes or not pal.get("ready", false) or not (cur.get("ready", false) or mine_done()): return
	if not float(cur.end): cur.end = Link.now() + _long() + 2.0; keep()
	link.say({"t": "go", "id": cur.id, "end": cur.end})
func _tell() -> void: # how far I am, never what it looks like
	var h := main.house; var j: Dictionary = cur.job; var m := {"t": "how", "id": cur.id, "rooms": j.scope.filter(func(r): return Score.finished(h, r).part >= 1.0).size(), "of": j.scope.size(), "spent": Score.total(h, j, h.was), "wishes": j.needs.filter(func(w): return Score.met(h, w, j)).size()}
	var s := JSON.stringify(m); if s != said and link.say(m): said = s

# ---- keeping the line open
func _hold(at_once: bool) -> void:
	if not on() or link.up: return
	if cur.host:
		if not link.hosting: link.host({"duel": cur.id}); link.only = cur.pal.id
		return
	link.scan(); if link.sock and link.aim: return
	if link.rooms.has(cur.pal.id): cur.ip = link.rooms[cur.pal.id].ip; cur.port = link.rooms[cur.pal.id].port
	if cur.ip and (at_once or not link.sock): link.join(cur.ip, int(cur.port))
func _joined(who: Dictionary) -> void:
	given.clear()
	said = ""; at_was = ""
	if on(): cur.pal.name = who.name if who.id == cur.pal.id else cur.pal.name; sync()
	elif link.hosting: link.say({"t": "table", "minutes": table.get("minutes", 15), "job": table.get("job", "")})
	page.changed()
func _lost() -> void: pal["ready"] = false; page.changed()
func _refused(why: String, app: String) -> void: if not on() or why == "version" and not cur.host: page.refused(why, app) # a stranger at the door must not disturb a duel
func sync() -> void:
	if not on(): link.say({"t": "sync", "id": ""}); return
	link.say({"t": "sync", "id": cur.id, "ready": cur.get("ready", false) or mine_done(), "end": cur.end, "have": cur.theirs.has("res"), "pics": cur.theirs.get("pics", []), "done": mine_done()})
func _heard(m: Dictionary) -> void:
	match m.t:
		"table":
			if not on() and not link.hosting or on() and not cur.host and mine_done() and theirs_done(): # a new round, or the first
				if on(): cur = {}; link.only = ""
				table = {"minutes": int(m.minutes), "job": str(m.job)}; page.lobby()
		"start":
			if link.hosting or not m.get("house") is Dictionary or not m.get("job") is Dictionary: return
			if d.duels.has(m.id):
				if not on() or cur.id != m.id: resume(m.id)
			elif not main.busy:
				begin({"id": str(m.id).validate_filename(), "host": false, "pal": {"id": link.pal.id, "name": link.pal.name}, "job": m.job, "minutes": int(m.minutes), "end": float(m.end), "skew": link.skew, "made": Link.now(), "mine": {}, "theirs": {}, "ip": link.aim[0], "port": link.aim[1], "counted": false}, m.house)
		"sync":
			if not on(): return
			if m.id != cur.id:
				if cur.host and not theirs_done(): link.say(_start())
				return
			pal["ready"] = m.ready
			_go()
			if mine_done(): _give(m)
		"go": if on() and m.id == cur.id and float(m.end) != float(cur.end): cur.end = float(m.end); keep()
		"how": if on() and m.id == cur.id: pal.merge(m, true)
		"done":
			if not on() or m.id != cur.id or not m.get("house") is Dictionary or theirs_done(): return
			Store._write(path("theirs.json"), JSON.stringify(m.house)); cur.theirs = {"res": m.res, "pics": []}; keep(); hud.toast("%s has handed in" % friend()); page.changed()
		"pic":
			if not theirs_done() or m.id != cur.id or cur.theirs.pics.has(m.k): return
			var f := FileAccess.open(path("theirs_%s.jpg" % str(m.k).validate_filename()), FileAccess.WRITE); if f: f.store_buffer(m.b); f.close(); cur.theirs.pics.append(m.k); keep(); page.changed()
		"at": _pal_at(m)
		"again":
			again_pal = true
			if again_me: rematch()
			else: hud.toast("%s wants to play again" % friend()); page.changed()
		"bye": page.gone()
var given := {}
func _once(what: String) -> bool: # big things are not sent again while they are still on their way, however often the other phone asks
	var t := Time.get_ticks_msec(); if t - int(given.get(what, -99999)) < 15000: return false
	given[what] = t; return true
func _give(m: Dictionary) -> void: # what the other does not have yet
	if not m.have: link.say({"t": "done", "id": cur.id, "res": cur.mine.res, "house": Store._read(path("mine.json"))})
	for k in cur.mine.get("pics", []): if not m.pics.has(k) and _once(str(cur.id) + k): var b := FileAccess.get_file_as_bytes(path("mine_%s.jpg" % k)); if b.size(): link.say({"t": "pic", "id": cur.id, "k": k, "b": b})

# ---- handing in
func ask() -> void:
	var c := hud._ask("Hand it in?"); hud._say(c, "You cannot change anything afterwards." + ("" if left() == INF else " There is still %s left." % clock(left()))); var r := UI.row(); c.add_child(r); r.add_child(UI.pill("Hand it in", func(): hud.close_ask(); hand_in(false))); r.add_child(UI.pill("Keep working", hud.close_ask, true))
func hand_in(late: bool) -> void:
	if taking or mine_done() or not open_house(): return
	taking = true; hud.close_ask(); if late: hud.toast("Time is up. Your home is handed in as it is.")
	if main.mode != "design": main.design()
	hud.desk.close(); main.drop(); main.save_now(); var h: Dictionary = main.house.duplicate(true); var res := Score.rate(h, h.brief, h.was); Store._write(path("mine.json"), JSON.stringify(h)); await get_tree().create_timer(1.2).timeout; var pics := await _photograph(h)
	cur.mine = {"res": res, "pics": pics}; taking = false; keep(); sync(); page.show(true)
	if link.up: _give({"have": false, "pics": []})
func _photograph(h: Dictionary) -> Array:
	var o := []; var st := main.stage; hud.hush(); hud.close_top(); hud.visible = false; var was: String = h.time; var off := get_viewport().disable_3d; main.busy = true; get_viewport().disable_3d = false
	for t in ["day", "evening"]:
		if st.world.tod != t: st.time(t); main.house.time = t
		for r in h.brief.scope:
			if House.room(h, r).kind == "garage": continue
			for s in SHOTS:
				if s[0] != t: continue
				main.view = "free"; main.go(r); var c := main.corners(); if c.is_empty(): continue
				var i: int = 0 if s[1] == 0 else c.size() / 2; main.view = "corner"; main.spot = (i + c.size() - 1) % c.size(); main.look_from("corner"); main.glide = 0.0; main.settle(); var stop := Time.get_ticks_msec() + 25000; var n := 0
				while (st.rig.working() or n < 6) and Time.get_ticks_msec() < stop: n += 1; main.wake(); st.snap = true; await get_tree().process_frame
				main.wake(); await RenderingServer.frame_post_draw; var im := Glow.grab(get_viewport().get_texture().get_image()); if not im: continue
				if im.get_width() > 1200: im.resize(1200, int(im.get_height() * 1200.0 / im.get_width()), Image.INTERPOLATE_LANCZOS)
				var k := "%s_%s%d" % [r, s[0], s[1]]; im.save_jpg(path("mine_%s.jpg" % k), 0.86); o.append(k)
	main.house.time = was; main.house.at = h.at; main.busy = false; main.dirty = 0.0; hud.visible = true; get_viewport().disable_3d = off; return o

# ---- afterwards
## The one with more stars wins. Level: what the client asked for decides, then the money. -1 they, 0 nobody, 1 I
func winner() -> int: return better(cur.mine.res, cur.theirs.res)
static func better(a: Dictionary, b: Dictionary) -> int:
	for p in [[float(a.stars), float(b.stars)], [mark(a, ["needs"]), mark(b, ["needs"])], [mark(a, ["budget", "wow"]), mark(b, ["budget", "wow"])]]: if absf(p[0] - p[1]) > 0.04: return 1 if p[0] > p[1] else -1
	return 0
static func mark(r: Dictionary, l: Array) -> float:
	for c in r.cats: if c.k in l: return float(c.s)
	return 0.0
func count() -> void: # once for each duel
	if cur.counted: return
	cur.counted = true; var r: Dictionary = d.record.get(cur.pal.id, {"won": 0, "lost": 0, "drawn": 0}); r["name"] = cur.pal.name; r[{1: "won", -1: "lost", 0: "drawn"}[winner()]] += 1; d.record[cur.pal.id] = r; keep()
func save_design(whose: String) -> void:
	var h: Dictionary = Store.mend(Store._read(path(whose + ".json")))
	for k in ["duel", "brief", "was", "split"]: h.erase(k)
	h.id = "h%d_%d" % [int(Time.get_unix_time_from_system()), randi() % 10000]; h.name = "%s by %s" % [str(cur.job.client), "me" if whose == "mine" else friend()]; Store.save(h); var pic := path("%s_%s_day0.jpg" % [whose, cur.job.scope[0]])
	if FileAccess.file_exists(pic): var im := Image.load_from_file(pic); var s := im.get_size(); var w := mini(s.x, int(s.y * 1.6)); im = im.get_region(Rect2i((s.x - w) / 2, 0, w, s.y)); im.resize(480, 300); im.save_jpg("%s/%s.jpg" % [Store.DIR, h.id], 0.85)
	hud.toast("Saved with your houses")
func want_again() -> void:
	again_me = link.say({"t": "again"})
	if not again_me: hud.toast("%s is not there any more" % friend())
	elif again_pal: rematch()
	else: hud.toast("Asked %s for another round" % friend()); page.changed()
func rematch() -> void:
	again_me = false; again_pal = false; if not link.hosting: return # the other phone sets the table and sends it over
	var was: Dictionary = cur; cur = {}; link.info = {"duel": ""}; pal = {}; table = {}; choose(int(was.minutes)); page.lobby()

# ---- walking through the houses, together when both are there
var other: Person; var goal := []; var at_t := 0.0; var at_was := ""; var at_old := 0.0
func visit(whose: String) -> void:
	var h: Dictionary = Store.mend(Store._read(path(whose + ".json"))); h["visit"] = true; h.id = "visit"
	for k in ["brief", "duel"]: h.erase(k)
	visiting = str(d.me.id if whose == "mine" else cur.pal.id); h.name = "%s for %s" % ["Your home" if whose == "mine" else "%s's home" % friend(), str(cur.job.client)]; await main.enter(h)
	if not cur.host and main.mode == "walk": # not where the other one stands, but facing them
		var q := hud.desk.free_spot(main.stage.room.id, main.cam.position); if q != Vector3.INF: main.head = Vector2(atan2(q.x - main.body.position.x, q.z - main.body.position.z), 0.0); main.body.position = q + Vector3.UP * 0.02
func out() -> void: # the walk is over
	visiting = ""; link.say({"t": "at", "in": ""}); main.mode = "home"; get_viewport().disable_3d = true; if other: other.visible = false; other.shade.visible = false
	page.show()
func _see(dt: float) -> void:
	if main.busy or main.mode != "walk": return
	at_t -= dt; at_old += dt
	if at_old > 2.0: at_was = "" # said again now and then, also by somebody who stands still: the last word may have been lost with the WiFi
	if at_t <= 0.0:
		at_t = 0.15; var p: Vector3 = main.body.position; var m := {"t": "at", "in": visiting, "p": [snappedf(p.x, 0.01), snappedf(p.y, 0.01), snappedf(p.z, 0.01)], "yaw": snappedf(main.head.x, 0.02), "who": Store.prefs.get("who", "ella")}; var s := JSON.stringify(m); if s != at_was and link.say(m): at_was = s; at_old = 0.0
	if not other or goal.is_empty(): return
	var close: bool = other.position.distance_to(main.body.position) < 0.45; if other.visible == close: other.visible = not close; other.shade.visible = not close # nobody wants to look at the inside of a head
	if not other.visible: return
	var to: Vector3 = goal[0]; var gap := other.position.distance_to(to); var v := minf(gap / maxf(dt, 0.001), clampf(gap * 4.0, 0.0, 3.0)); if gap > 4.0: other.position = to; v = 0.0
	var step := (to - other.position).limit_length(v * dt); other.position += step; other.floor_y = other.position.y; other.rotation.y = lerp_angle(other.rotation.y, atan2(step.x, step.z) if v > 0.25 else float(goal[1]) + PI, 1.0 - exp(-8.0 * dt)); other.act(dt, v); other.feel(main.stage.rig, dt); main.wake()
func _pal_at(m: Dictionary) -> void:
	if visiting == "" or str(m.get("in", "")) != visiting or main.busy or main.mode != "walk":
		goal = []
		if other: other.visible = false; other.shade.visible = false
		if str(m.get("in", "")): at_was = "" # say again where I am, as soon as I am anywhere
		return
	if not other: other = Person.new(); main.stage.add_child(other)
	other.be(str(m.who) if str(m.who) in Person.WHO else "ben"); var p := Vector3(m.p[0], m.p[1], m.p[2]); if goal.is_empty(): other.visible = true; other.shade.visible = true; other.position = p; at_was = ""; hud.toast("%s is here too" % friend())
	goal = [p, m.yaw]
