extends Node3D
# How long the light takes, with nothing drawn: godot --headless --path . res://dev/bench.tscn -- quality tod
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var s := Stage.new(); add_child(s); var h := Demo.room(); h.time = a[1]; s.rig.quality = int(a[0]); var t0 := Time.get_ticks_msec(); await s.open(h); print("built in ", Time.get_ticks_msec() - t0, " corners ", s.rig.g.count()); t0 = Time.get_ticks_msec(); var seen := 0
	while s.rig.working(): await get_tree().process_frame; if s.rig.g.pass_count() != seen: seen = s.rig.g.pass_count(); print("  pass ", seen, " at ", Time.get_ticks_msec() - t0, " ms")
	print("cold ", Time.get_ticks_msec() - t0, " ms"); s.relight(true, 0.001); t0 = Time.get_ticks_msec(); await get_tree().process_frame
	while s.rig.working(): await get_tree().process_frame
	print("after moving something ", Time.get_ticks_msec() - t0, " ms"); get_tree().quit()
