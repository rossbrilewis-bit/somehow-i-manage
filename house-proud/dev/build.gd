extends Node
# How long each kind of change takes. godot --headless --path . res://dev/build.tscn
func ms(what: String, f: Callable) -> void: var t := Time.get_ticks_usec(); await f.call(); print("%7.1f ms  %s" % [(Time.get_ticks_usec() - t) / 1000.0, what])
func _ready() -> void:
	var s := Stage.new(); add_child(s); var c := Camera3D.new(); add_child(c); s.cam = c; var h := Demo.room(); await ms("open the house", func(): await s.open(h))
	while s.rig.working(): await get_tree().process_frame
	var w: Dictionary = h.storeys[0].rooms[0].finish.walls
	await ms("wall colour", func(): w.all = {"f": "paint", "c": "#aabbcc"}; s.sync(h))
	await ms("same again", func(): s.sync(h))
	await ms("two finishes, panelling", func(): w.all = {"f": "paint", "c": "#aabbcc", "at": 1.0, "low": {"f": "satin", "c": "#ffffff", "m": "batten"}}; s.sync(h))
	await ms("fluted all over", func(): w.all = {"f": "satin", "c": "#aabbcc", "m": "flute"}; s.sync(h))
	await ms("window", func(): h.storeys[0].openings[0].w = 3.0; s.sync(h))
	await ms("only the walls again", func(): s.shell.build(h))
	print("corners ", s.rig.g.count()); var t := Time.get_ticks_msec()
	while s.rig.last_pass < 1: await get_tree().process_frame
	print("first light after ", Time.get_ticks_msec() - t, " ms, one pass ", s.rig.g.pass_ms()); get_tree().quit()
