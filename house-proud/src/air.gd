class_name Air extends Node
## What can be heard: birds, wind, the lake and crickets by the hour, softer through closed windows; footsteps, taps, and things being put down.
const LOOPS := ["birds", "song", "wind", "water", "crickets", "rain"]
const HOUR := { # how loud each is, 0 to 1
	"morning": {"birds": 0.7, "song": 0.9, "wind": 0.35, "water": 0.5}, "day": {"birds": 0.5, "song": 0.35, "wind": 0.55, "water": 0.55},
	"evening": {"birds": 0.35, "song": 0.12, "wind": 0.45, "water": 0.6, "crickets": 0.12}, "night": {"wind": 0.4, "water": 0.65, "crickets": 0.5}}
const MOST := 6 # short sounds at once
var main: Main; var loops := {}; var shots: Array[AudioStreamPlayer] = []; var now := {}; var low := AudioEffectLowPassFilter.new(); var bus := -1; var far := 0.0; var foot := 0; var steps := 0; var open := 0.0; var clips := {}; var next := 0

func _ready() -> void:
	bus = AudioServer.bus_count; AudioServer.add_bus(bus); AudioServer.set_bus_name(bus, "Outside"); AudioServer.set_bus_send(bus, "Master"); low.cutoff_hz = 1600; AudioServer.add_bus_effect(bus, low)
	for k in LOOPS:
		var s: AudioStreamOggVorbis = load("res://assets/sound/%s.ogg" % k); s.loop = true; var p := AudioStreamPlayer.new(); p.stream = s; p.bus = "Outside"; p.volume_db = -80; add_child(p); loops[k] = p; now[k] = 0.0
	for i in MOST: var p := AudioStreamPlayer.new(); add_child(p); shots.append(p)
	for k in ["tap", "place", "step0", "step1", "step2", "step3", "soft0", "soft1", "soft2", "soft3"]: clips[k] = load("res://assets/sound/%s.ogg" % k)
	get_tree().node_added.connect(func(n: Node) -> void:
		if n is Button: (n as Button).pressed.connect(func() -> void: play("tap", 0.7)))
func on() -> bool: return bool(Store.prefs.get("sound", true))
func play(k: String, loud := 1.0) -> void:
	if not on(): return
	var p := shots[next]; next = (next + 1) % MOST; p.stream = clips[k]; p.volume_db = linear_to_db(maxf(loud, 0.001)); p.pitch_scale = randf_range(0.95, 1.05); p.play()
## 0: behind closed windows, 1: out on the deck
func outside() -> float:
	var c := main.cam.position; var best := 1.0
	for s in main.stage.shell.shape: if Geometry2D.is_point_in_polygon(Vector2(c.x, c.z), s.poly): best = 0.0
	return best
func _process(dt: float) -> void:
	dt = minf(dt, 0.1); var there: bool = main.mode in ["design", "walk", "photo"]; open = lerpf(open, outside() if there else 0.0, 1.0 - exp(-dt * 3.0)); low.cutoff_hz = lerpf(1500.0, 16000.0, open * open)
	var hour: Dictionary = HOUR.get(main.stage.world.tod, {}); var all := (lerpf(0.34, 0.9, open) if there else 0.0) if on() else 0.0
	for k in LOOPS:
		var wet: bool = main.stage.world.sky in ["rain", "snow"]; var want: float = float(hour.get(k, 0.0)) * all * (0.15 if wet and k in ["birds", "song", "crickets"] else 1.0); if k == "rain": want = 0.9 * all if main.stage.world.sky == "rain" else 0.0
		now[k] = move_toward(now[k], want, dt * (0.5 if on() else 4.0)); var p: AudioStreamPlayer = loops[k]
		if now[k] <= 0.001: p.stop()
		else:
			p.volume_db = linear_to_db(now[k])
			if not p.playing: p.play(randf() * p.stream.get_length())
	if main.mode == "walk" and not main.seat:
		var v := Vector2(main.body.velocity.x, main.body.velocity.z).length(); far += v * dt
		if far > 0.72: far = 0.0; foot = (foot + 1 + randi() % 2) % 4; steps += 1; play(("soft" if _soft() else "step") + str(foot), 0.55)
func _soft() -> bool: # on a rug
	for p: Piece in main.stage.pieces.values(): if p.info.get("kind") == "rug" and p.box.grow(0.02).has_point(Vector3((p.transform.affine_inverse() * main.body.position).x, p.box.get_center().y, (p.transform.affine_inverse() * main.body.position).z)): return true
	return false
