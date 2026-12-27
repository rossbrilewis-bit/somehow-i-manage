class_name Cool extends Node
## Keeps the phone cool: how sharp and how often pictures are drawn. While something moves, a steady middle sharpness that leaves the phone room to spare;
## as soon as nothing moves, one picture at full sharpness, which then simply stays on the screen. It asks Android how warm the phone is and eases off before Android has to.
const SCALE := [0.55, 0.7, 0.85, 1.0]
const COST := [0.36, 0.55, 0.78, 1.0] ## what a picture costs at each sharpness, beside the sharpest
const ROOM := 10.0 ## milliseconds a picture may take: 16.7 would be all the phone has
var main: Main; var level := 3; var crisp := false; var warm := 0; var drawn := 0; var quiet := 0.0; var patience := 0.5; var crisp_at := 0; var slow := 0.0; var quick := 0.0; var ask_in := 5.0; var time_in := 25.0; var times := []; var timed := 0.0; var frames := 0
var power = null; var head := -1.0
func _init(m: Main) -> void: main = m; name = "Cool"
func auto() -> bool: return int(Store.prefs.quality) < 0
func saver() -> bool: return bool(Store.prefs.get("saver", false))
## The sharpness while things move
func now() -> int: return clampi(mini(level, [3, 1, 0][warm] if not saver() else [1, 1, 0][warm]), 0, 3)
func rate() -> int: # as many pictures a second as the screen can show evenly
	if not saver() and warm < 2: return 60
	return 40 if DisplayServer.screen_get_refresh_rate() > 110.0 else 30
## Everything that belongs to a level. Smoothing of edges builds shaders anew, so it is only set here: at the start, or when somebody picks another quality.
func set_level(l: int) -> void:
	level = l; crisp = false; var v := main.get_viewport(); v.msaa_3d = Viewport.MSAA_2X if l < 2 else Viewport.MSAA_4X; Mirror.best = [320, 480, 700, 900][l]; RenderingServer.directional_shadow_atlas_set_size([2048, 3072, 4096, 4096][l], false); _scale()
func _scale() -> void:
	var s: float = 1.0 if crisp else SCALE[now()]; var v := main.get_viewport(); if absf(v.scaling_3d_scale - s) > 0.001: v.scaling_3d_scale = s
	if Engine.max_fps != rate(): Engine.max_fps = rate()
## Times this phone behind the loading screen and starts from what it can do, instead of making it struggle first.
func measure() -> void:
	if main.tests or not auto(): return
	var v := main.get_viewport().get_viewport_rid(); RenderingServer.viewport_set_measure_render_time(v, true); var a := []
	for i in 9: var t := Time.get_ticks_usec(); await main.get_tree().process_frame; var g := RenderingServer.viewport_get_measured_render_time_gpu(v); a.append(g if g > 0.05 else (Time.get_ticks_usec() - t) / 1000.0)
	RenderingServer.viewport_set_measure_render_time(v, false); a = a.slice(4); a.sort(); timed = a[a.size() / 2]; set_level(fits(timed / COST[level])); print("one picture: %.1f ms, sharpness %d of 3" % [timed, level]); slow = 0.0; quick = 0.0; frames = 0
static func fits(full: float) -> int: # the sharpest that leaves room to spare
	var l := 0
	for i in 3: if full * COST[i] < ROOM: l = i # never the sharpest while moving: nobody sees it, and it is what makes a phone hot
	return l
func step(dt: float) -> void:
	var n := Engine.get_frames_drawn(); var moved := n != drawn; drawn = n; _heat(dt); if main.tests and not trying: return
	quiet = 0.0 if moved else quiet + dt; var held := not main.touches.is_empty()
	if held: patience = 0.5
	if crisp and (held or n > crisp_at + 3): crisp = false; _scale(); patience = 0.5 if held else minf(patience * 2.0, 16.0) # something else on the screen moves: wait longer next time
	elif not crisp and quiet > patience and not held and now() < 3 and main.mode != "home" and main.stage.rig.done(): crisp = true; crisp_at = n; _scale(); main.wake()
	if moved and not crisp: _pace(dt)
var trying := false ## a test of this
## Sharpness follows what the phone can do: down soon when it struggles, up again when it has had room to spare for a while.
func _pace(dt: float) -> void:
	frames += 1; if frames < 30 or main.stage.rig.working() or not auto(): return
	if dt > 1.25 / rate(): slow += dt; quick = 0.0
	else: slow = maxf(0.0, slow - dt * 0.7); quick += dt
	if slow > 1.2 and level > 0: level -= 1; _scale(); slow = 0.0; quick = -30.0; return
	if quick < 14.0 or level >= 2: return
	var v := main.get_viewport().get_viewport_rid() # it runs smoothly, but is there room to spare? Ask the graphics chip
	if times.is_empty(): RenderingServer.viewport_set_measure_render_time(v, true)
	times.append(RenderingServer.viewport_get_measured_render_time_gpu(v)); if times.size() < 14: return
	RenderingServer.viewport_set_measure_render_time(v, false); var a := times.slice(5); a.sort(); times = []; quick = -10.0; var t: float = a[a.size() / 2]
	if t > 0.05 and t / COST[now()] * COST[level + 1] < ROOM * 0.95: level += 1; _scale()
## How warm the phone is. 1.0 is where Android starts to hold it back.
func _heat(dt: float) -> void:
	ask_in -= dt; if ask_in > 0.0: return
	ask_in = 12.0; if not OS.has_feature("android") or not Engine.has_singleton("AndroidRuntime"): return
	if power == null: var ctx = Engine.get_singleton("AndroidRuntime").getApplicationContext(); power = ctx.getSystemService("power") if ctx else null
	if power == null: return
	var h = power.getThermalHeadroom(10); var st = power.getCurrentThermalStatus(); var e = JavaClassWrapper.get_exception(); if e: ask_in = 1e9; return
	feel(float(h) if h != null and is_finite(float(h)) else -1.0, int(st) if st != null else 0)
func feel(h: float, status := 0) -> void: # it changes back only when it is clearly cooler, or it would go to and fro
	head = h; var w := warm
	if status >= 2 or h > 0.93: w = 2
	elif status >= 1 or h > 0.80: w = maxi(1, mini(warm, 2 if h > 0.86 else 1))
	elif h >= 0.0 and h < 0.72 or h < 0.0 and status == 0: w = 0
	elif warm == 2: w = 1
	if w != warm: print("warmth %d (%.2f, %d)" % [w, h, status]); warm = w; _scale()
