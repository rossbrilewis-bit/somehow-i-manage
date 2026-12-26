class_name Hud extends Control
## Every button and sheet. It only asks Main to do things; it never changes the house itself.
const TABS := [["sofa", "Furniture", ["sofa", "armchair", "ottoman", "coffee table", "side table", "storage", "shelf", "dining", "tech"]], ["lamp", "Lighting", ["lamp", "light"]], ["flower-2", "Decor", ["plant", "decor", "cushion", "mirror", "art"]], ["blinds", "Rugs and curtains", ["rug", "made"]], ["paint-roller", "Walls, floor and ceiling", []], ["archive", "Storage", []]]
const NAMES := {"sofa": "Sofas", "armchair": "Armchairs", "ottoman": "Ottomans", "coffee table": "Coffee tables", "side table": "Side tables", "storage": "Cabinets", "shelf": "Shelves", "dining": "Dining", "tech": "Tech", "lamp": "Lamps", "light": "Pendants and wall lights", "plant": "Plants", "decor": "Objects", "cushion": "Cushions", "mirror": "Mirrors", "art": "Art", "rug": "Rugs", "made": "Curtains and panels"}
const HOURS := {"morning": "sunrise", "day": "sun", "evening": "sunset", "night": "moon"}
var main: Main; var safe := MarginContainer.new(); var page := Control.new(); var over := Control.new(); var shade: TextureRect; var veil: Control; var bar: ColorRect; var bar_full: Control; var words: Label; var toast_l: PanelContainer; var tw: Tween; var drawer: PanelContainer; var tab := -1; var kind := ""; var style := ""; var tools: PanelContainer; var pop: PanelContainer; var pop_kind := ""; var hours := {}; var b_undo: Button; var b_redo: Button; var busy_l: Control; var ring: Control; var stick_n := Vector2.ZERO; var stick_v := Vector2.ZERO; var tabs := []; var which := ""; var wall_all := false; var body: Control; var group := "walls"

func _ready() -> void:
	set_anchors_and_offsets_preset(PRESET_FULL_RECT); mouse_filter = MOUSE_FILTER_IGNORE; theme = UI.theme(); shade = TextureRect.new(); shade.set_anchors_and_offsets_preset(PRESET_FULL_RECT); shade.mouse_filter = MOUSE_FILTER_IGNORE; shade.stretch_mode = TextureRect.STRETCH_SCALE; shade.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; shade.visible = false; add_child(shade)
	ring = Control.new(); ring.set_anchors_and_offsets_preset(PRESET_FULL_RECT); ring.mouse_filter = MOUSE_FILTER_IGNORE; ring.draw.connect(_ring); add_child(ring); safe.set_anchors_and_offsets_preset(PRESET_FULL_RECT); safe.mouse_filter = MOUSE_FILTER_IGNORE; add_child(safe); page.mouse_filter = MOUSE_FILTER_IGNORE; safe.add_child(page); over.set_anchors_and_offsets_preset(PRESET_FULL_RECT); over.mouse_filter = MOUSE_FILTER_IGNORE; add_child(over); get_viewport().size_changed.connect(_edges); _edges()
func _edges() -> void: # clear of the camera hole and the rounded corners
	var s := Vector2(DisplayServer.window_get_size()); var r := Rect2(DisplayServer.get_display_safe_area()); var k := get_viewport().get_visible_rect().size.x / maxf(1.0, s.x); var l := 16.0; var t := 14.0; var ri := 16.0
	if OS.has_feature("mobile") and r.size.x > 0: l = maxf(l, r.position.x * k + 6); ri = maxf(ri, (s.x - r.end.x) * k + 6); t = maxf(t, minf(r.position.y * k, 40.0))
	safe.add_theme_constant_override("margin_left", int(maxf(l, ri))); safe.add_theme_constant_override("margin_right", int(maxf(l, ri))); safe.add_theme_constant_override("margin_top", int(t)); safe.add_theme_constant_override("margin_bottom", 14)
func _wipe(name: String) -> void:
	UI.clear(page); which = name; drawer = null; tools = null; pop = null; pop_kind = ""; tab = -1; hours = {}; tabs = []; b_undo = null; busy_l = null
	if veil: veil.queue_free(); veil = null
static func pin(c: Control, x: float, y: float, dx := 0.0, dy := 0.0) -> void: # x, y: 0 left or top, .5 middle, 1 right or bottom
	c.anchor_left = x; c.anchor_right = x; c.anchor_top = y; c.anchor_bottom = y; c.grow_horizontal = GROW_DIRECTION_END if x == 0 else GROW_DIRECTION_BEGIN if x == 1 else GROW_DIRECTION_BOTH; c.grow_vertical = GROW_DIRECTION_END if y == 0 else GROW_DIRECTION_BEGIN if y == 1 else GROW_DIRECTION_BOTH; c.offset_left = dx; c.offset_right = dx; c.offset_top = dy; c.offset_bottom = dy

# ---- first screen
func home() -> void:
	_wipe("home"); var bg := TextureRect.new(); bg.texture = Cat.pic("res://assets/ui/home.jpg"); bg.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; bg.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; bg.set_anchors_and_offsets_preset(PRESET_FULL_RECT); bg.mouse_filter = MOUSE_FILTER_IGNORE; bg.name = "Backdrop"; veil = bg; add_child(bg); move_child(bg, 0)
	var left := UI.sheet(30, 24); left.name = "Welcome"; left.set_anchors_and_offsets_preset(PRESET_LEFT_WIDE); left.custom_minimum_size.x = 440; page.add_child(left); var c := UI.col(6); left.add_child(c); c.add_child(UI.label("House Proud", 58, UI.INK, UI.serif)); var sub := UI.label("Fernhill, Queenstown", 19, UI.SOFT); c.add_child(sub); var gap := Control.new(); gap.size_flags_vertical = SIZE_EXPAND_FILL; gap.mouse_filter = MOUSE_FILTER_IGNORE; c.add_child(gap)
	var l: Array = Store.list(); var b1: Button
	if l: b1 = UI.pill("Carry on with " + str(l[0].name).left(22), func(): main.enter(Store.load_house(l[0].id)), true, "", 60); b1.name = "CarryOn"; c.add_child(b1)
	var b2 := UI.pill("Decorate a new living room", func(): ask_new(), l.is_empty(), "", 60); b2.name = "New"; c.add_child(b2); var r := UI.row(8); c.add_child(r); r.add_child(UI.pill("Backup", ask_backup, false, "save")); r.add_child(UI.pill("Settings", ask_settings, false, "settings"))
	if l:
		var right := UI.scroll(); right.anchor_left = 0; right.anchor_right = 1; right.anchor_bottom = 1; right.offset_left = 470; right.name = "Houses"; page.add_child(right); var g := HFlowContainer.new(); g.size_flags_horizontal = SIZE_EXPAND_FILL; g.add_theme_constant_override("h_separation", 14); g.add_theme_constant_override("v_separation", 14); g.mouse_filter = MOUSE_FILTER_PASS; right.add_child(g)
		for h in l: g.add_child(_card(h))
func _card(h: Dictionary) -> Control:
	var b := Button.new(); b.custom_minimum_size = Vector2(268, 232); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, UI.PAPER, 18); b.name = "House_" + str(h.id); b.pressed.connect(func(): main.enter(Store.load_house(h.id))); var v := UI.col(4); v.set_anchors_and_offsets_preset(PRESET_FULL_RECT); v.offset_left = 8; v.offset_top = 8; v.offset_right = -8; v.offset_bottom = -8; b.add_child(v); var im := TextureRect.new(); im.custom_minimum_size = Vector2(252, 158); im.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; im.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; im.mouse_filter = MOUSE_FILTER_IGNORE; var f := "%s/%s.jpg" % [Store.DIR, h.id]
	if FileAccess.file_exists(f): var i := Image.load_from_file(f); if i: im.texture = ImageTexture.create_from_image(i)
	v.add_child(im); var r := UI.row(4); v.add_child(r); var t := UI.col(0); t.size_flags_horizontal = SIZE_EXPAND_FILL; r.add_child(t); var n := UI.label(h.name, 18, UI.INK, UI.bold); n.clip_text = true; t.add_child(n); t.add_child(UI.label("%d pieces" % int(h.items), 15, UI.SOFT)); var m := UI.round("pencil", "Name or delete", func(): ask_house(h), 46); m.mouse_filter = MOUSE_FILTER_PASS; UI.skin(m, UI.MIST, 23); r.add_child(m); return b

# ---- small windows
func _ask(title: String, wide := 520) -> VBoxContainer:
	close_ask(); var d := ColorRect.new(); d.color = Color(0.05, 0.08, 0.07, 0.45); d.set_anchors_and_offsets_preset(PRESET_FULL_RECT); d.name = "Ask"; over.add_child(d); d.gui_input.connect(func(e): if e is InputEventMouseButton and not e.pressed: close_ask()); var p := UI.sheet(24, 22); p.custom_minimum_size.x = wide; pin(p, 0.5, 0.42); d.add_child(p); var c := UI.col(12); p.add_child(c); c.add_child(UI.label(title, 28, UI.INK, UI.serif)); return c
func close_ask() -> bool:
	var had := over.get_child_count() > 0; UI.clear(over); return had
func _say(c: Control, s: String) -> Label: var l := UI.label(s, 17, UI.SOFT); l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; c.add_child(l); return l
func ask_new() -> void:
	var c := _ask("A new living room", 660); _say(c, "Start with the finished room and change it, or with an empty one. The house stands at Fernhill, above Lake Wakatipu."); var e := LineEdit.new(); e.text = "Fernhill House"; e.max_length = 32; e.name = "NameBox"; e.select_all_on_focus = true; c.add_child(e); var r := UI.row(); c.add_child(r)
	r.add_child(UI.pill("Furnished", func(): _make(Demo.room(), e.text), true)); r.add_child(UI.pill("Empty", func(): _make(House.starter(), e.text)))
func _make(h: Dictionary, n: String) -> void: h.name = n.strip_edges() if n.strip_edges() else "My house"; close_ask(); main.enter(h)
func ask_house(h: Dictionary) -> void:
	var c := _ask(h.name); var e := LineEdit.new(); e.text = h.name; e.max_length = 32; c.add_child(e); var r := UI.row(); c.add_child(r); r.add_child(UI.pill("Save name", func(): var x: Dictionary = Store.load_house(h.id); x.name = e.text.strip_edges() if e.text.strip_edges() else h.name; Store.save(x); close_ask(); home(), true)); var d := UI.pill("Delete house", func(): ask_delete(h)); r.add_child(d)
func ask_delete(h: Dictionary) -> void:
	var c := _ask("Delete %s?" % h.name); _say(c, "Its rooms and furniture go with it. This cannot be undone here."); var r := UI.row(); c.add_child(r); var d := UI.pill("Delete", func(): Store.forget(h.id); close_ask(); home()); UI.skin(d, UI.RED, 23, Color.WHITE); r.add_child(d); r.add_child(UI.pill("Keep it", close_ask, true))
func ask_backup() -> void:
	var c := _ask("Back up your houses", 620); _say(c, "Save every house to one file, somewhere you choose: Google Drive or the phone's Download folder. Bring it back on this phone or another."); var r := UI.row(); c.add_child(r)
	r.add_child(UI.pill("Save a backup", func(): DisplayServer.file_dialog_show("Save a backup", "", "house-proud-backup.json", false, DisplayServer.FILE_DIALOG_MODE_SAVE_FILE, ["*.json;Backup;application/json"], func(ok, paths, _i): _backup_to.call_deferred(ok, paths)), true, "upload")); r.add_child(UI.pill("Bring one back", func(): DisplayServer.file_dialog_show("Choose a backup", "", "", false, DisplayServer.FILE_DIALOG_MODE_OPEN_FILE, ["*.json;Backup;application/json"], func(ok, paths, _i): _backup_from.call_deferred(ok, paths)), false, "download"))
func _backup_to(ok: bool, paths: PackedStringArray) -> void:
	if not ok or paths.is_empty(): return
	var f := FileAccess.open(paths[0], FileAccess.WRITE)
	if f: f.store_string(Store.pack()); f.close(); close_ask(); toast("Backup saved")
	else: toast("Could not write there. Try another folder.")
func _backup_from(ok: bool, paths: PackedStringArray) -> void:
	if not ok or paths.is_empty(): return
	var n: int = Store.unpack(FileAccess.get_file_as_string(paths[0])); close_ask(); home(); toast("That file is not a House Proud backup" if n < 0 else "%d house%s brought back" % [n, "" if n == 1 else "s"])
func ask_settings() -> void:
	var c := _ask("Settings", 640); _say(c, "Picture quality. Automatic keeps things smooth and is best for most phones."); var r := UI.row(8); c.add_child(r)
	for q in [["Automatic", -1], ["Light", 1], ["High", 2], ["Highest", 3]]: r.add_child(UI.pill(q[0], func(): Store.prefs.quality = q[1]; Store.keep_prefs(); main.level = q[1] if q[1] >= 0 else 3; main._level(); ask_settings(), int(Store.prefs.quality) == q[1]))
	_say(c, "Version %s. Furniture from Amazon Berkeley Objects (CC BY 4.0) and Poly Haven, surfaces from Poly Haven and ambientCG, land from LINZ (CC BY 4.0)." % ProjectSettings.get_setting("application/config/version"))
	if main.mode != "home": c.add_child(UI.pill("Back to my houses", func(): close_ask(); main.leave(), false, "house"))

# ---- loading
func show_loading(n: String) -> void:
	_wipe("loading"); var p := ColorRect.new(); p.color = UI.PAPER; p.set_anchors_and_offsets_preset(PRESET_FULL_RECT); p.name = "Loading"; veil = p; add_child(p); var c := UI.col(16); c.custom_minimum_size.x = 420; pin(c, 0.5, 0.5); p.add_child(c); var t := UI.label(n, 44, UI.INK, UI.serif); t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; c.add_child(t); bar_full = Control.new(); bar_full.custom_minimum_size = Vector2(420, 5); c.add_child(bar_full); var b0 := ColorRect.new(); b0.color = UI.LINE; b0.set_anchors_and_offsets_preset(PRESET_FULL_RECT); bar_full.add_child(b0); bar = ColorRect.new(); bar.color = UI.GREEN; bar.size = Vector2(0, 5); bar_full.add_child(bar); words = UI.label("Opening the front door", 17, UI.SOFT); words.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; c.add_child(words)
func loading(k: float, s: String) -> void: if which == "loading" and bar: bar.size.x = maxf(bar.size.x, 420.0 * clampf(k, 0, 1)); words.text = s
func fade_over() -> void: # the last picture melts into the new hour
	if which == "loading" or DisplayServer.get_name() == "headless": return
	var im := get_viewport().get_texture().get_image()
	if not im: return
	shade.texture = ImageTexture.create_from_image(im); shade.visible = false; shade.modulate.a = 0.0; _busy(false)
	var m := shade.material as ShaderMaterial
	if not m: m = ShaderMaterial.new(); m.shader = Shader.new(); m.shader.code = "shader_type canvas_item; uniform float k = 1.0; void fragment() { COLOR = vec4(texture(TEXTURE, UV).rgb, k); }"; shade.material = m
	shade.modulate.a = 1.0; shade.visible = true; m.set_shader_parameter("k", 1.0); var t := create_tween(); t.tween_interval(0.1); t.tween_method(func(x): m.set_shader_parameter("k", x), 1.0, 0.0, 0.7); t.tween_callback(func(): shade.visible = false; shade.texture = null)
func flash() -> void: var c := ColorRect.new(); c.color = Color.WHITE; c.set_anchors_and_offsets_preset(PRESET_FULL_RECT); c.mouse_filter = MOUSE_FILTER_IGNORE; add_child(c); var t := create_tween(); t.tween_property(c, "color:a", 0.0, 0.35); t.tween_callback(c.queue_free)
func toast(s: String) -> void:
	if toast_l: remove_child(toast_l); toast_l.queue_free()
	toast_l = PanelContainer.new(); toast_l.add_theme_stylebox_override("panel", UI.box(UI.INK, 20, 14)); toast_l.mouse_filter = MOUSE_FILTER_IGNORE; toast_l.add_child(UI.label(s, 17, Color.WHITE)); toast_l.name = "Toast"; pin(toast_l, 0.5, 0.0, 0, 92); add_child(toast_l)
	if tw: tw.kill()
	tw = create_tween(); tw.tween_interval(2.6); tw.tween_property(toast_l, "modulate:a", 0.0, 0.4)

# ---- decorating
func design() -> void:
	_wipe("design"); var l := UI.row(10); pin(l, 0, 0); page.add_child(l); l.add_child(UI.round("chevron-left", "My houses", main.leave)); b_undo = UI.round("undo-2", "Undo", main.undo); l.add_child(b_undo); b_redo = UI.round("redo-2", "Redo", main.redo); l.add_child(b_redo)
	var m := UI.sheet(5, 34); pin(m, 0.5, 0); page.add_child(m); m.name = "Hours"; var hr := UI.row(2); m.add_child(hr)
	for t in World.ORDER: var b := UI.round(HOURS[t], t.capitalize(), func(): _busy(true); main.time(t); _hours(), 50); hr.add_child(b); hours[t] = b
	busy_l = UI.sheet(10, 16); busy_l.name = "Busy"; busy_l.mouse_filter = MOUSE_FILTER_IGNORE; busy_l.add_child(UI.label("Changing the light", 15, UI.SOFT)); pin(busy_l, 0.5, 0, 0, 72); busy_l.visible = false; page.add_child(busy_l)
	var r := UI.row(10); pin(r, 1, 0); page.add_child(r); r.add_child(UI.round("footprints", "Walk around", main.walk)); r.add_child(UI.round("camera", "Photo", main.photo)); r.add_child(UI.round("settings", "Settings", ask_settings))
	var rail := UI.sheet(5, 34); pin(rail, 1, 1); rail.name = "Rail"; page.add_child(rail); var rv := UI.col(2); rail.add_child(rv)
	for i in TABS.size(): var b := UI.round(TABS[i][0], TABS[i][1], func(): open_tab(-1 if tab == i else i), 56); rv.add_child(b); tabs.append(b)
	refresh()
func _busy(on: bool) -> void: if busy_l and is_instance_valid(busy_l): busy_l.visible = on
func _hours() -> void: for t in hours: UI.lit(hours[t], main.house.time == t); var s: StyleBoxFlat = hours[t].get_theme_stylebox("normal"); s.shadow_size = 0
func quiet(on: bool) -> void: page.modulate.a = 0.25 if on else 1.0 # while a piece is being dragged
func refresh() -> void:
	if which != "design" or not b_undo: return
	b_undo.disabled = main.past.is_empty(); b_redo.disabled = main.future.is_empty(); b_undo.modulate.a = 0.45 if b_undo.disabled else 1.0; b_redo.modulate.a = 0.45 if b_redo.disabled else 1.0; _hours()
	for i in tabs.size(): UI.lit(tabs[i], i == tab); for q in ["normal", "hover", "pressed"]: tabs[i].get_theme_stylebox(q).shadow_size = 0
	_tools()
	if tab == 5: _fill()
func _tools() -> void:
	var p: Piece = main.chosen; var id: String = p.it.id if p else ""
	if tools and is_instance_valid(tools) and tools.get_meta("for", "") == id and id: return
	if tools and is_instance_valid(tools): tools.queue_free(); page.remove_child(tools)
	tools = null; close_pop()
	if not p: return
	tools = UI.sheet(8, 40); tools.set_meta("for", id); tools.name = "Tools"; pin(tools, 0.0, 1.0); page.add_child(tools); var r := UI.row(4); tools.add_child(r); var pl := main.hand.place_of(p); var t := UI.col(0); t.alignment = BoxContainer.ALIGNMENT_CENTER; var name: String = p.info.get("name", Craft.KINDS.get(p.it.key, "")); var pad := MarginContainer.new(); pad.add_theme_constant_override("margin_left", 18); pad.add_theme_constant_override("margin_right", 10); pad.mouse_filter = MOUSE_FILTER_IGNORE; pad.add_child(t); r.add_child(pad); t.add_child(UI.label(name, 18, UI.INK, UI.bold)); t.add_child(UI.label(UI.money(p.info.price) if p.info.has("price") else "Made to measure", 15, UI.SOFT))
	var put := func(ic: String, tip: String, does: Callable) -> void: var b := UI.round(ic, tip, does, 56); UI.skin(b, UI.MIST, 28); r.add_child(b)
	if pl not in ["wall", "drop"]: put.call("rotate-ccw", "Turn left", func(): main.turn(PI / 8)); put.call("rotate-cw", "Turn right", func(): main.turn(-PI / 8))
	if p.info.get("recolour", false) or Craft.KINDS.has(p.it.key): put.call("palette", "Colour", func(): _pop("colour"))
	if p.info.get("lum", 0) > 0: put.call("lightbulb", "Light", func(): _pop("lamp"))
	if Craft.KINDS.has(p.it.key): put.call("maximize", "Size", func(): _pop("size"))
	put.call("copy", "Copy", main.copy); put.call("package", "Put in storage", func(): main.remove(true)); put.call("trash-2", "Remove", func(): main.remove(false))
func close_pop() -> bool:
	if pop and is_instance_valid(pop): page.remove_child(pop); pop.queue_free(); pop = null; pop_kind = ""; return true
	pop = null; pop_kind = ""; return false
func _pop(k: String) -> void:
	var same := pop_kind == k; close_pop()
	if same: return
	pop_kind = k; pop = UI.sheet(16, 22); pop.name = "Pop"; pin(pop, 0.0, 1.0, 0, -86); page.add_child(pop); var c := UI.col(12); pop.add_child(c); var p: Piece = main.chosen; var id: String = p.it.id
	match k:
		"colour":
			var ribbed := p.it.has("fin"); var g := _swatches(func(col): _recolour(id, col, ribbed)); c.add_child(g)
			if not Craft.KINDS.has(p.it.key): c.add_child(UI.pill("Original colour", func(): _recolour(id, "", false)))
		"lamp":
			var l: Dictionary = p.it.get("lamp", {}); var on := UI.row(); c.add_child(on); on.add_child(UI.pill("On", func(): _lamp(id, {"on": true}), l.get("on", true))); on.add_child(UI.pill("Off", func(): _lamp(id, {"on": false}), not l.get("on", true))); _slider(c, "Brightness", 0.1, 2.0, l.get("p", 1.0), func(v): _lamp(id, {"p": v})); _slider(c, "Warm to cool", 2200, 6500, l.get("k", 2700), func(v): _lamp(id, {"k": v, "c": null})); var r := UI.row(6); c.add_child(r)
			for col in ["#ff7a5c", "#ffb04a", "#ff8fb8", "#b48cff", "#6fa8ff", "#66e0c8", "#8fe06a"]: r.add_child(_dot(col, func(): _lamp(id, {"c": col}), 46))
		"size": _slider(c, "Width", 0.4, 4.0, p.it.w, func(v): _size(id, {"w": snappedf(v, 0.05)})); _slider(c, "Height", 0.8, 2.72, p.it.h, func(v): _size(id, {"h": snappedf(v, 0.05)}))
func _size(id: String, d: Dictionary) -> void: var p: Piece = main.stage.pieces.get(id); if p: main.patch(p, d)
func _recolour(id: String, col: String, fin: bool) -> void:
	var p: Piece = main.stage.pieces.get(id)
	if not p: return
	if fin: main.patch(p, {"fin": {"f": p.it.fin.f, "c": col}})
	elif col: main.patch(p, {"tint": col})
	else: main.edit(func(): p.it.erase("tint"))
func _lamp(id: String, d: Dictionary) -> void:
	var p: Piece = main.stage.pieces.get(id)
	if not p: return
	var l: Dictionary = p.it.get("lamp", {}).duplicate(); l.merge(d, true)
	if l.get("c") == null: l.erase("c")
	main.patch(p, {"lamp": l})
	if d.has("on"): pop_kind = ""; _pop("lamp")
func _slider(c: Control, s: String, a: float, b: float, v: float, does: Callable) -> void:
	var r := UI.row(14); c.add_child(r); var l := UI.label(s, 16, UI.SOFT); l.custom_minimum_size.x = 120; r.add_child(l); var h := HSlider.new(); h.min_value = a; h.max_value = b; h.step = (b - a) / 60.0; h.value = v; h.custom_minimum_size = Vector2(300, 48); h.name = s.to_pascal_case(); r.add_child(h); h.drag_ended.connect(func(ch): if ch: does.call(h.value))
func _dot(col: String, does: Callable, size := 48) -> Button: var b := Button.new(); b.custom_minimum_size = Vector2(size, size); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, Color(col), size / 2, UI.INK, 0, Color(0, 0, 0, 0.14)); b.pressed.connect(does); b.name = "C" + col.trim_prefix("#"); return b
func _swatches(does: Callable, wide := 10) -> Control:
	var g := GridContainer.new(); g.columns = wide; g.mouse_filter = MOUSE_FILTER_PASS; g.add_theme_constant_override("h_separation", 6); g.add_theme_constant_override("v_separation", 6)
	for q in Cat.paint: var b := _dot(q.c, func(): does.call(q.c)); b.tooltip_text = q.name; g.add_child(b)
	return g

# ---- the catalogue
func open_tab(i: int) -> void:
	tab = i; close_pop()
	if drawer: page.remove_child(drawer); drawer.queue_free(); drawer = null
	if i < 0: main.stage.shell.mark(""); refresh(); return
	kind = TABS[i][2][0] if TABS[i][2] else ""; drawer = UI.sheet(14, 22); drawer.name = "Drawer"; drawer.anchor_left = 1; drawer.anchor_right = 1; drawer.anchor_bottom = 1; drawer.offset_left = -78 - 400; drawer.offset_right = -78; drawer.offset_top = 74; page.add_child(drawer); body = UI.col(8); drawer.add_child(body); _fill()
	if i != 5: refresh.call_deferred()
func _chips(list: Array, now: String, does: Callable) -> Control:
	var s := UI.scroll(false); s.custom_minimum_size.y = 44; var r := UI.row(6); s.add_child(r)
	for q in list:
		var b := UI.pill(q[1], func(): does.call(q[0]), now == q[0], "", 42); b.mouse_filter = MOUSE_FILTER_PASS; b.add_theme_font_size_override("font_size", 15)
		for z in ["normal", "hover", "pressed"]: b.get_theme_stylebox(z).content_margin_left = 13; b.get_theme_stylebox(z).content_margin_right = 13
		r.add_child(b)
	return s
func _fill() -> void:
	if not drawer or tab < 0: return
	UI.clear(body); body.add_child(UI.label(TABS[tab][1], 24, UI.INK, UI.serif))
	if tab == 4: _surfaces(); return
	if tab == 5: _store(); return
	var ks := []
	for k in TABS[tab][2]: ks.append([k, NAMES[k]])
	body.add_child(_chips(ks, kind, func(k): kind = k; _fill())); var st := [["", "All styles"]]
	for s in Cat.STYLES: st.append([s, Cat.STYLES[s]])
	if kind != "made": body.add_child(_chips(st, style, func(s): style = s; _fill()))
	var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; s.name = "Goods"; body.add_child(s); var g := GridContainer.new(); g.columns = 3; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); g.mouse_filter = MOUSE_FILTER_PASS; s.add_child(g); var n := 0
	if kind == "made":
		for k in Craft.KINDS: g.add_child(_ware(k, Craft.KINDS[k], "Any size", null, {"curtain": "blinds", "sheer": "blinds", "panel": "grid-2x2", "arch": "shapes"}[k]))
	else:
		for k in Cat.order:
			var it: Dictionary = Cat.items[k]
			if it.kind != kind or style and style not in it.styles: continue
			g.add_child(_ware(k, it.name, UI.money(it.price), Cat.pic("res://assets/thumbs/%s.jpg" % k), "")); n += 1
		if n == 0: _say(body, "Nothing in this style yet. Try All styles.")
func _ware(k: String, name: String, under: String, pic: Texture2D, ic: String) -> Button:
	var b := Button.new(); b.custom_minimum_size = Vector2(118, 158); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, Color("#f1f0ec"), 12); b.name = "Add_" + k; b.pressed.connect(func(): main.add(k)); var t := TextureRect.new(); t.texture = pic if pic else UI.icon(ic, 40) if ic else null; t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED if pic else TextureRect.STRETCH_KEEP_CENTERED; t.position = Vector2(5, 4); t.size = Vector2(108, 106); t.mouse_filter = MOUSE_FILTER_IGNORE; b.add_child(t)
	var l := UI.label(name, 14, UI.INK); l.position = Vector2(8, 111); l.size = Vector2(102, 20); l.clip_text = true; l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS; b.add_child(l); var m := UI.label(under, 13, UI.SOFT); m.position = Vector2(8, 131); b.add_child(m); return b
func _store() -> void:
	if main.house.storage.is_empty(): _say(body, "Pieces you put away wait here, with their colours."); return
	var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; body.add_child(s); var g := GridContainer.new(); g.columns = 3; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); g.mouse_filter = MOUSE_FILTER_PASS; s.add_child(g)
	for i in main.house.storage.size():
		var k: String = main.house.storage[i].key; var b := _ware(k, Cat.items[k].name if Cat.items.has(k) else Craft.KINDS.get(k, ""), "Bring back", Cat.pic("res://assets/thumbs/%s.jpg" % k), "blinds")
		for c in b.pressed.get_connections(): b.pressed.disconnect(c.callable)
		b.pressed.connect(func(): main.unstore(i)); g.add_child(b)
func surface(key: String) -> void: # a wall, the floor or the ceiling was tapped
	group = {"wall": "walls", "floor": "floor", "ceiling": "ceiling"}.get(key.get_slice(":", 0), "walls")
	if tab != 4: open_tab(4); main.stage.shell.mark(key)
	else: _fill()
func _target() -> String:
	var k := main.surface; var r: String = main.stage.shell.shape[0].id; var w: Array = main.stage.shell.walls.keys()
	if group == "walls": return k if k.begins_with("wall") else "wall:" + w[0]
	return ("floor:" if group == "floor" else "ceiling:") + r
func _now() -> Dictionary:
	var a := _target().split(":"); var f: Dictionary = House.room(main.house, a[1]).finish; return f.walls.get(a[2], f.walls.all) if a[0] == "wall" else f[a[0]]
func _surfaces() -> void:
	body.add_child(_chips([["walls", "Walls"], ["floor", "Floor"], ["ceiling", "Ceiling"]], group, func(k): group = k; main.surface = ""; main.stage.shell.mark(""); _fill()))
	var now := _now(); var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; s.name = "Goods"; body.add_child(s); var c := UI.col(10); c.size_flags_horizontal = SIZE_EXPAND_FILL; c.mouse_filter = MOUSE_FILTER_PASS; s.add_child(c)
	if group == "walls":
		var one := main.surface.begins_with("wall"); var r := UI.row(6); c.add_child(r); r.add_child(UI.pill("All walls", func(): wall_all = true; _fill(), wall_all or not one, "", 42)); r.add_child(UI.pill("Only this one" if one else "Tap a wall to choose it", func(): wall_all = false; _fill(), one and not wall_all, "", 42))
	if Cat.finishes.get(now.f, {"o": {}}).o.has("own"): c.add_child(_swatches(func(col): _finish({"f": now.f, "c": col}), 7))
	var g := GridContainer.new(); g.columns = 3; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); g.mouse_filter = MOUSE_FILTER_PASS; c.add_child(g); var use: String = {"walls": "w", "floor": "f", "ceiling": "w"}[group]
	for k in Cat.finishes:
		var f: Dictionary = Cat.finishes[k]; if use not in f.use or group == "ceiling" and k not in ["paint", "lime", "satin", "beadboard", "concrete", "oakslat", "walnutslat"]: continue
		var b := _ware(k, f.name, UI.money(f.price) + " a m²", Cat.pic("res://assets/thumbs/f_%s.jpg" % k), "paint-roller")
		for x in b.pressed.get_connections(): b.pressed.disconnect(x.callable)
		b.name = "Finish_" + k; b.pressed.connect(func(): _finish({"f": k, "c": now.c} if f.o.has("own") and now.has("c") else {"f": k, "c": "#ece5d8"} if f.o.has("own") else {"f": k})); if k == now.f: UI.skin(b, UI.MIST, 12, UI.INK, 0, UI.GREEN)
		g.add_child(b)
func _finish(fin: Dictionary) -> void: main.finish(_target(), fin, group == "walls" and (wall_all or not main.surface.begins_with("wall"))); _fill()

# ---- walking and photographs
func walk() -> void:
	_wipe("walk"); var l := UI.row(); pin(l, 0, 0); page.add_child(l); l.add_child(UI.round("armchair", "Decorate", main.design)); var r := UI.row(); pin(r, 1, 0); page.add_child(r); r.add_child(UI.round("camera", "Photo", main.photo)); var hint := "Drag on the left to walk, on the right to look. Tap a seat to sit down, or a lamp to switch it."
	if main.seat: var b := UI.pill("Stand up", main.stand_up, true, "person-standing", 56); pin(b, 0.5, 1); page.add_child(b)
	elif not Store.prefs.hints.has("walk"): Store.prefs.hints["walk"] = 1; Store.keep_prefs(); toast(hint)
func photo() -> void:
	_wipe("photo"); var l := UI.row(); pin(l, 0, 0); page.add_child(l); l.add_child(UI.round("x", "Close", main.back)); var b := UI.round("camera", "Take the photo", main.shoot, 84, true); pin(b, 1, 0.5); page.add_child(b); var z := UI.sheet(8, 30); pin(z, 0.5, 1); page.add_child(z); var c := UI.row(10); z.add_child(c); var ic := TextureRect.new(); ic.texture = UI.icon("search", 24); ic.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED; ic.custom_minimum_size.x = 40; c.add_child(ic); var h := HSlider.new(); h.name = "Zoom"; h.min_value = -85; h.max_value = -28; h.step = 0.5; h.value = -main.fov; h.custom_minimum_size = Vector2(320, 46); h.value_changed.connect(func(v): main.fov = -v); c.add_child(h)
func close_top() -> bool: # Back closes the topmost thing first
	if close_ask(): return true
	if close_pop(): return true
	if tab >= 0: open_tab(-1); return true
	return false
func stick_show(a: Vector2, v: Vector2) -> void: stick_n = a; stick_v = v; ring.queue_redraw()
func _ring() -> void:
	if stick_n == Vector2.ZERO: return
	ring.draw_circle(stick_n, 72, Color(1, 1, 1, 0.16)); ring.draw_arc(stick_n, 72, 0, TAU, 48, Color(1, 1, 1, 0.55), 2.0, true); ring.draw_circle(stick_n + stick_v * 70, 30, Color(1, 1, 1, 0.75))
func tick(_dt: float) -> void: pass
