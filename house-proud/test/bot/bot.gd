extends SceneTree
# A second player without a phone, for the emulator test. It speaks the game's own WiFi words (src/link.gd is copied beside it) and plays one duel with whoever has opened a room.
# godot --headless --path test/bot --script res://bot.gd -- <address> [port]
var l: Node; var going := {}
func _initialize() -> void:
	var a := OS.get_cmdline_user_args(); l = load("res://link.gd").new(); l.me = {"id": "bot", "name": "Bot", "app": a[2] if a.size() > 2 else "?"}; root.add_child(l)
	var port := int(a[1]) if a.size() > 1 else 48020; l.refused.connect(func(why, v): print("BOT refused ", why, " ", v); l.me.app = v if why == "version" else l.me.app; await create_timer(1.0).timeout; l.join(a[0], port))
	l.joined.connect(func(w): print("BOT joined ", w.name)); l.lost.connect(func(): print("BOT lost")); l.heard.connect(hear); l.join.call_deferred(a[0], port)
func hear(m: Dictionary) -> void:
	match m.t:
		"table": print("BOT table ", m.job, " ", m.minutes)
		"start": if going.is_empty(): going = m; print("BOT start ", m.job.id, " with ", m.house.items.size(), " things"); sync(false)
		"sync": if going and not m.done: sync(false)
		"go": print("BOT go"); l.say({"t": "how", "id": going.id, "rooms": 0, "of": going.job.scope.size(), "spent": 1200.0, "wishes": 1}); hand()
		"done": print("BOT done ", m.res.stars, " stars, ", m.house.items.size(), " things"); going["got"] = true
		"pic": print("BOT pic ", m.k, " ", m.b.size()); if not pics.has(m.k): pics.append(m.k)
		"again": print("BOT again")
var pics := []
func sync(done: bool) -> void: l.say({"t": "sync", "id": going.id, "ready": true, "end": 0.0, "have": going.has("got"), "pics": pics, "done": done})
func hand() -> void:
	if going.has("handed"): return
	going["handed"] = true; await create_timer(4.0).timeout; var cats := []
	for k in [["budget", "Budget"], ["style", "Style"], ["needs", "What they asked for"], ["use", "Easy to live in"], ["own", "One of a kind"]]: cats.append({"k": k[0], "name": k[1], "s": 0.5, "why": "The bot did very little."})
	l.say({"t": "done", "id": going.id, "res": {"stars": 0.1, "cats": cats, "part": 0.1, "lacks": [], "cost": 1200.0, "met": 0}, "house": going.house}); var im := Image.create(1200, 555, false, Image.FORMAT_RGB8)
	for y in 555: for x in 1200: im.set_pixel(x, y, Color(x / 1200.0, y / 555.0, 0.4))
	for r in going.job.scope: for k in ["day0", "day1", "evening0"]: l.say({"t": "pic", "id": going.id, "k": "%s_%s" % [r, k], "b": im.save_jpg_to_buffer(0.8)})
	print("BOT handed in")
