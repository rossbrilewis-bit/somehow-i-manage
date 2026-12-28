class_name Hud extends Control
## Every button and sheet. It only asks Main to do things; it never changes the house itself.
const TABS := [["sofa", "Furniture", ["sofa", "armchair", "ottoman", "coffee table", "side table", "storage", "joinery", "shelf", "dining", "bed", "bedside", "dresser", "desk", "tech", "garage"]], ["lamp", "Lighting", ["lamp", "light"]], ["cooking-pot", "Kitchen, bathroom, laundry", ["plan", "kitchen", "stool", "cookware", "bath", "laundry"]], ["flower-2", "Decor", ["plant", "decor", "cushion", "mirror", "art"]], ["blinds", "Rugs and curtains", ["rug", "made", "blind"]], ["paint-roller", "Walls, floor and ceiling", []], ["door-open", "Windows and doors", []], ["archive", "Storage", []], ["trees", "Garden", ["ground", "green", "water", "rest", "shade", "fire", "fence", "glow"]]]
const NAMES := {"ground": "Decks and paving", "green": "Planting", "fence": "Fences and walls", "water": "Pools and spas", "fire": "Fire and cooking", "shade": "Shade", "rest": "Outdoor furniture", "glow": "Garden lights", "bed": "Beds", "bedside": "Bedside tables", "dresser": "Bedroom storage", "desk": "Desks", "garage": "Garage", "bath": "Bathroom", "laundry": "Laundry", "sofa": "Sofas", "armchair": "Armchairs", "ottoman": "Ottomans", "coffee table": "Coffee tables", "side table": "Side tables", "storage": "Cabinets", "shelf": "Shelves", "dining": "Dining", "tech": "Screens and games", "lamp": "Lamps", "light": "Ceiling and wall lights", "blind": "Blinds, shutters and drapes", "joinery": "Fitted cabinets", "plant": "Plants", "decor": "Objects", "plan": "Plan", "kitchen": "Units", "stool": "Stools", "cookware": "Pots and food", "cushion": "Cushions", "mirror": "Mirrors", "art": "Art", "rug": "Rugs", "made": "Curtains and panels"}
## What each kind of room wants first. It is the first button on the right, in its own colour, and in the other lists these things come first too.
const ROOMS := {"living": ["armchair", ["sofa", "armchair", "coffee table", "side table", "tech", "storage", "shelf", "joinery", "lamp", "light", "rug", "cushion", "art", "plant", "decor", "made"]],
	"kitchen": ["cooking-pot", ["plan", "kitchen", "dining", "stool", "cookware", "light", "storage", "plant", "art", "made"]],
	"bedroom": ["bed-double", ["bed", "bedside", "dresser", "joinery", "armchair", "lamp", "light", "rug", "made", "mirror", "cushion", "art", "plant"]],
	"bath": ["bath", ["bath", "mirror", "light", "joinery", "plant", "decor", "rug", "made"]],
	"laundry": ["washing-machine", ["laundry", "kitchen", "joinery", "shelf", "light", "decor"]],
	"study": ["lamp-desk", ["desk", "shelf", "joinery", "armchair", "tech", "lamp", "light", "rug", "art", "plant", "made"]],
	"hall": ["door-open", ["storage", "mirror", "rug", "light", "joinery", "art", "plant", "decor", "ottoman"]],
	"store": ["warehouse", ["shelf", "storage", "joinery", "light", "laundry", "garage", "decor"]],
	"garage": ["warehouse", ["garage", "shelf", "storage", "tech", "light", "joinery"]]}
const T_YARD := 8; const T_ROOM := 9; const OUTSIDE := [0, 1, 3, 5, 6, 8]; ## pages of the catalogue that are there in the garden
var b_room: Button; var now_kind := ""
func _room_kind() -> String:
	var r: Dictionary = House.room(main.house, main.stage.room.get("id", "")); var k: String = {"ensuite": "bath", "wc": "bath", "bunk": "bedroom"}.get(r.get("kind", ""), r.get("kind", "")); return k if ROOMS.has(k) else "living"
func _room_name() -> String: return str(House.room(main.house, main.stage.room.get("id", "")).get("name", "This room"))
func _kinds(i: int) -> Array:
	if i < 0: return []
	var mine: Array = ROOMS[_room_kind()][1]; if i == T_ROOM: return mine
	var all: Array = TABS[i][2]; return mine.filter(func(k): return k in all) + all.filter(func(k): return k not in mine)
func _room_tab() -> void:
	if not b_room or not is_instance_valid(b_room): return
	var k := _room_kind(); var id := k + str(main.stage.room.get("id", "")); b_room.visible = main.view != "out"; b_room.tooltip_text = _room_name(); b_room.accessibility_name = _room_name(); b_room.set_meta("icon", ROOMS[k][0]); var on := tab == T_ROOM
	UI.skin(b_room, UI.GREEN if on else UI.ROOM, 28, Color.WHITE if on else UI.GREEN, 0, UI.GREEN); b_room.icon = UI.icon(ROOMS[k][0], 26, Color.WHITE if on else UI.GREEN)
	if now_kind and now_kind != id and tab >= 0 and tab < T_WALLS or now_kind and now_kind != id and on: # another room: the list that is open begins with what belongs there
		if not swapping: kind = _kinds(tab)[0]; _fill.call_deferred()
	now_kind = id
const T_WALLS := 5; const T_OPEN := 6; const T_STORE := 7
const HOURS := {"morning": "sunrise", "day": "sun", "evening": "sunset", "night": "moon"}
var main: Main; var safe := MarginContainer.new(); var page := Control.new(); var over := Control.new(); var shade: TextureRect; var veil: Control; var bar: ColorRect; var bar_full: Control; var words: Label; var toast_l: PanelContainer; var tw: Tween; var drawer: PanelContainer; var tab := -1; var kind := ""; var style := ""; var tools: PanelContainer; var pop: PanelContainer; var pop_kind := ""; var hours := {}; var b_undo: Button; var b_redo: Button; var busy_l: Control; var ring: Control; var stick_n := Vector2.ZERO; var stick_v := Vector2.ZERO; var tabs := []; var which := ""; var wall_all := false; var body: Control; var group := "walls"; var band := ""; var sort := ""; var ink := "c"; var swapping := ""; var face := "fin"; var unit := 0; var whole := true; var room_kind := "living"; var cams: PanelContainer; var plan_: PanelContainer; var b_rooms: Button; var b_cam: Button; var b_reset: Button; var meas: PanelContainer; var mixing := false

var desk: Desk; var builder: Builder; var architect: Architect; var section: Section; var duel: Duel
func _ready() -> void:
	desk = Desk.new(self); builder = Builder.new(self); architect = Architect.new(self); section = Section.new(self); duel = Duel.new(self); add_child(duel)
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
	var left := UI.sheet(30, 24); left.name = "Welcome"; left.set_anchors_and_offsets_preset(PRESET_LEFT_WIDE); left.custom_minimum_size.x = 440; page.add_child(left); var c := UI.col(6); left.add_child(c); c.add_child(UI.label("House Proud", 58, UI.INK, UI.serif)); var sub := UI.label("Homes all over New Zealand", 19, UI.SOFT); c.add_child(sub); var gap := Control.new(); gap.size_flags_vertical = SIZE_EXPAND_FILL; gap.mouse_filter = MOUSE_FILTER_IGNORE; c.add_child(gap)
	var l: Array = Store.list(); var b1: Button
	if Report.crashed(): var bc := UI.pill("It closed by itself. See the report", ask_report, false, "file-text"); bc.name = "SeeCrash"; c.add_child(bc)
	if l: b1 = UI.pill("Carry on with " + str(l[0].name).left(22), func(): main.enter(Store.load_house(l[0].id)), true, "", 60); b1.name = "CarryOn"; c.add_child(b1)
	var b0 := UI.pill("Career", desk.board, false, "star", 60); b0.name = "Career"; var bd := UI.pill("Design Duel", duel.page.front, false, "wifi", 60); bd.name = "Duel"; for b in [b0, bd]: b.size_flags_horizontal = SIZE_EXPAND_FILL
	var two := UI.row(8); two.add_child(b0); two.add_child(bd); c.add_child(two)
	l = l.filter(func(q): return not q.job)
	var b3 := UI.pill("Build a house", builder.ask, false, "house", 60); b3.name = "BuildHouse"; c.add_child(b3)
	var b2 := UI.pill("Decorate a new room", func(): ask_new(), l.is_empty(), "", 60); b2.name = "New"; c.add_child(b2); var r := UI.row(8); c.add_child(r); r.add_child(UI.pill("Backup", ask_backup, false, "save")); r.add_child(UI.pill("Settings", ask_settings, false, "settings"))
	if l:
		var right := UI.scroll(); right.anchor_left = 0; right.anchor_right = 1; right.anchor_bottom = 1; right.offset_left = 470; right.name = "Houses"; page.add_child(right); var g := HFlowContainer.new(); g.size_flags_horizontal = SIZE_EXPAND_FILL; g.add_theme_constant_override("h_separation", 14); g.add_theme_constant_override("v_separation", 14); g.mouse_filter = MOUSE_FILTER_PASS; right.add_child(g)
		for h in l: g.add_child(_card(h))
func _card(h: Dictionary) -> Control:
	var b := Button.new(); b.custom_minimum_size = Vector2(268, 232); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, UI.PAPER, 18); b.name = "House_" + str(h.id); b.pressed.connect(func(): main.enter(Store.load_house(h.id))); var v := UI.col(4); v.set_anchors_and_offsets_preset(PRESET_FULL_RECT); v.offset_left = 8; v.offset_top = 8; v.offset_right = -8; v.offset_bottom = -8; b.add_child(v); var im := TextureRect.new(); im.custom_minimum_size = Vector2(252, 158); im.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; im.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; im.mouse_filter = MOUSE_FILTER_IGNORE; var f := "%s/%s.jpg" % [Store.DIR, h.id]
	if FileAccess.file_exists(f): var i := Image.load_from_file(f); if i: im.texture = ImageTexture.create_from_image(i)
	v.add_child(im); var r := UI.row(4); v.add_child(r); var t := UI.col(0); t.size_flags_horizontal = SIZE_EXPAND_FILL; r.add_child(t); var n := UI.label(h.name, 18, UI.INK, UI.bold); n.clip_text = true; t.add_child(n); var pl := UI.label("%s, %d pieces" % [Places.about(h.location)[0], int(h.items)], 15, UI.SOFT); pl.clip_text = true; t.add_child(pl); var m := UI.round("pencil", "Name or delete", func(): ask_house(h), 46); m.mouse_filter = MOUSE_FILTER_PASS; UI.skin(m, UI.MIST, 23); r.add_child(m); return b

# ---- the place and the weather
var where := "queenstown" ## where the next new house will stand
func place_pill(now: String, done: Callable) -> Button: var b := UI.pill(Places.name(now), func(): ask_place(now, done), false, "map-pin", 48); b.name = "Where"; return b
func ask_place(now: String, done: Callable) -> void:
	var c := _ask("Where shall it stand?", 968); var s := UI.scroll(); s.custom_minimum_size.y = minf(400.0, size.y - 190.0); s.name = "PlaceList"; c.add_child(s); var g := GridContainer.new(); g.columns = 3; g.mouse_filter = MOUSE_FILTER_PASS; g.add_theme_constant_override("h_separation", 12); g.add_theme_constant_override("v_separation", 12); s.add_child(g)
	for k in Places.ALL:
		var a: Array = Places.ALL[k]; var b := Button.new(); b.name = "Place_" + k; b.custom_minimum_size = Vector2(298, 214); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, UI.MIST if k == now else Color("#f1f0ec"), 16, UI.INK, 0, UI.GREEN if k == now else Color(0, 0, 0, 0)); b.pressed.connect(func(): close_ask(); done.call(k)); g.add_child(b)
		var v := UI.col(1); v.set_anchors_and_offsets_preset(PRESET_FULL_RECT); v.offset_left = 7; v.offset_top = 7; v.offset_right = -7; v.offset_bottom = -5; b.add_child(v); var im := TextureRect.new(); im.texture = Cat.pic("res://assets/ui/place_%s.jpg" % k); im.custom_minimum_size = Vector2(284, 116); im.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; im.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_COVERED; im.mouse_filter = MOUSE_FILTER_IGNORE; v.add_child(im)
		v.add_child(UI.label("%s, %s" % [a[0], a[1]] if (a[0] + a[1]).length() < 27 else a[0], 17, UI.INK, UI.bold)); var l := UI.label(a[2], 14, UI.SOFT); l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; v.add_child(l)
var skies_: PanelContainer; var b_sky: Button
func _skies() -> void: # the weather, under its button
	if skies_ and is_instance_valid(skies_): close_skies(); return
	close_pop(); close_cams(); close_rooms(); if tab >= 0: open_tab(-1)
	skies_ = UI.sheet(10, 22); skies_.name = "Weather"; pin(skies_, 0.5, 0, 0, 72); page.add_child(skies_); var c := UI.col(8); skies_.add_child(c); var r := UI.row(6); c.add_child(r); var h: Dictionary = main.house
	for k in Places.skies(h.location): var b := UI.pill(Places.SKIES[k][0], func(): _weather(k), h.get("sky", "") == k, Places.SKIES[k][1], 46); b.name = "Sky_" + (k if k else "clear"); r.add_child(b)
	if not h.has("brief") and not h.has("duel") and not h.has("visit"): var p := UI.pill("Another place: now " + Places.about(h.location)[0], func(): close_skies(); ask_place(h.location, main.move_to), false, "map-pin", 46); p.name = "MoveHouse"; c.add_child(p)
func _weather(k: String) -> void:
	if main.house.get("sky", "") != k: _busy(true); main.edit(func(): main.house.sky = k)
	close_skies(); _hours()
func close_skies() -> bool:
	var had := skies_ != null and is_instance_valid(skies_)
	if had: page.remove_child(skies_); skies_.queue_free()
	skies_ = null; return had
# ---- small windows
func _ask(title: String, wide := 520) -> VBoxContainer:
	close_ask(); var d := ColorRect.new(); d.color = Color(0.05, 0.08, 0.07, 0.45); d.set_anchors_and_offsets_preset(PRESET_FULL_RECT); d.name = "Ask"; over.add_child(d); d.gui_input.connect(func(e): if e is InputEventMouseButton and not e.pressed: close_ask()); var p := UI.sheet(24, 22); p.custom_minimum_size.x = wide; pin(p, 0.5, 0.42); d.add_child(p); var c := UI.col(12); p.add_child(c); c.add_child(UI.label(title, 28, UI.INK, UI.serif)); return c
func close_ask() -> bool:
	var had := over.get_child_count() > 0; UI.clear(over); return had
func _say(c: Control, s: String) -> Label: var l := UI.label(s, 17, UI.SOFT); l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; c.add_child(l); return l
func ask_new() -> void:
	var k := room_kind == "kitchen"; var w := room_kind == "whole"; var c := _ask("A new home", 660); _say(c, "Start with it furnished and change it, or with it empty. %s" % Places.about(where)[2]); var rk := UI.row(); c.add_child(rk)
	for q in [["living", "Living room"], ["kitchen", "Kitchen and dining"], ["whole", "Whole house"]]: rk.add_child(UI.pill(q[1], func(): room_kind = q[0]; ask_new(), room_kind == q[0]))
	var e := LineEdit.new(); e.text = ("Lakeside House" if where == "queenstown" else Places.about(where)[0] + " House") if w else Places.about(where)[0] + (" Kitchen" if k else " House"); e.max_length = 32; e.name = "NameBox"; e.select_all_on_focus = true; c.add_child(e); c.add_child(place_pill(where, func(p): where = p; ask_new())); var r := UI.row(); c.add_child(r)
	r.add_child(UI.pill("Furnished", func(): _make(Demo.whole() if w else Demo.kitchen() if k else Demo.room(), e.text), true)); r.add_child(UI.pill("Empty", func(): _make(House.whole() if w else House.kitchen() if k else House.starter(), e.text)))
func _make(h: Dictionary, n: String) -> void: h.location = where; h.name = n.strip_edges() if n.strip_edges() else "My house"; close_ask(); main.enter(h)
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
	for q in [["Automatic", -1], ["Light", 1], ["High", 2], ["Highest", 3]]: r.add_child(UI.pill(q[0], func(): Store.prefs.quality = q[1]; Store.keep_prefs(); main.cool.set_level(q[1] if q[1] >= 0 else 2); ask_settings(), int(Store.prefs.quality) == q[1]))
	var q4 := UI.row(8); c.add_child(q4); q4.add_child(UI.label("Battery saver", 17, UI.INK))
	for q in [["Off", false], ["On: cooler, a little less smooth", true]]: var sv := UI.pill(q[0], func(): Store.prefs["saver"] = q[1]; Store.keep_prefs(); main.cool.set_level(main.cool.level); ask_settings(), main.cool.saver() == q[1]); sv.name = "Saver" + str(q[1]); q4.add_child(sv)
	var q5 := UI.row(8); c.add_child(q5); q5.add_child(UI.label("Landscape while indoors", 17, UI.INK))
	for q in [["On", true], ["Off: cooler, only sky in the windows", false]]: var lv := UI.pill(q[0], func(): Store.prefs["land"] = q[1]; Store.keep_prefs(); main.look_again(); ask_settings(), bool(Store.prefs.get("land", true)) == q[1]); lv.name = "Land" + str(q[1]); q5.add_child(lv)
	var q2 := UI.row(8); c.add_child(q2); q2.add_child(UI.label("Sound", 17, UI.INK))
	for q in [["Sound on", true], ["Sound off", false]]: q2.add_child(UI.pill(q[0], func(): Store.prefs.sound = q[1]; Store.keep_prefs(); ask_settings(), bool(Store.prefs.get("sound", true)) == q[1]))
	var q3 := UI.row(8); c.add_child(q3); q3.add_child(UI.label("Doors, when you walk", 17, UI.INK))
	for q in [["Open by themselves", "auto"], ["Tap to open and close", "tap"]]: q3.add_child(UI.pill(q[0], func(): Store.prefs["doors"] = q[1]; Store.keep_prefs(); ask_settings(), Store.prefs.get("doors", "auto") == q[1]))
	_say(c, "Version %s. Furniture from Amazon Berkeley Objects (CC BY 4.0) and Poly Haven, surfaces from Poly Haven and ambientCG, land from LINZ (CC BY 4.0)." % ProjectSettings.get_setting("application/config/version"))
	var rp := UI.pill("Crash report", ask_report, false, "file-text"); rp.name = "CrashReport"; c.add_child(rp)
	if main.mode != "home": c.add_child(UI.pill("Back to my houses", func(): close_ask(); main.leave(), false, "house"))

func ask_report() -> void:
	Report.seen(); var s := Report.text(main.house); var c := _ask("Crash report", 760); _say(c, "What Android remembers about how the game was closed, and the last lines the game wrote. Nothing is sent until you choose where.")
	var sc := ScrollContainer.new(); sc.custom_minimum_size = Vector2(0, 230); sc.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED; c.add_child(sc); var l := UI.label(s, 13, UI.INK); l.autowrap_mode = TextServer.AUTOWRAP_ARBITRARY; l.size_flags_horizontal = SIZE_EXPAND_FILL; l.name = "ReportText"; sc.add_child(l)
	var r := UI.row(8); c.add_child(r); var b := UI.pill("Send", func(): if not Report.send(s): DisplayServer.clipboard_set(s); toast("Copied. Paste it where you like."), true); b.name = "SendReport"; r.add_child(b)
	var k := UI.pill("Copy", func(): DisplayServer.clipboard_set(s); toast("Copied.")); k.name = "CopyReport"; r.add_child(k); r.add_child(UI.pill("Close", close_ask))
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
func hush() -> void: if toast_l and is_instance_valid(toast_l): toast_l.visible = false
func toast(s: String) -> void:
	if toast_l: remove_child(toast_l); toast_l.queue_free()
	toast_l = PanelContainer.new(); toast_l.add_theme_stylebox_override("panel", UI.box(UI.INK, 20, 14)); toast_l.mouse_filter = MOUSE_FILTER_IGNORE; toast_l.add_child(UI.label(s, 17, Color.WHITE)); toast_l.name = "Toast"; pin(toast_l, 0.5, 0.0, 0, 92); add_child(toast_l)
	if tw: tw.kill()
	tw = create_tween(); tw.tween_interval(2.6); tw.tween_property(toast_l, "modulate:a", 0.0, 0.4)

# ---- decorating
func design() -> void:
	_wipe("design"); cams = null; plan_ = null; b_rooms = null; var l := UI.row(10); pin(l, 0, 0); page.add_child(l); l.add_child(UI.round("chevron-left", "My houses", main.leave)); b_undo = UI.round("undo-2", "Undo", main.undo); l.add_child(b_undo); b_redo = UI.round("redo-2", "Redo", main.redo); l.add_child(b_redo)
	var m := UI.sheet(5, 34); pin(m, 0.5, 0); page.add_child(m); m.name = "Hours"; var hr := UI.row(2); m.add_child(hr)
	for t in World.ORDER: var b := UI.round(HOURS[t], t.capitalize(), func(): _busy(true); main.time(t); _hours(), 50); hr.add_child(b); hours[t] = b
	b_sky = null
	if not main.house.has("duel"): b_sky = UI.round(Places.SKIES[main.house.get("sky", "")][1] if main.house.get("sky", "") else "cloud", "Weather", _skies, 50); hr.add_child(b_sky)
	busy_l = UI.sheet(10, 16); busy_l.name = "Busy"; busy_l.mouse_filter = MOUSE_FILTER_IGNORE; busy_l.add_child(UI.label("Changing the light", 15, UI.SOFT)); pin(busy_l, 0.5, 0, 0, 72); busy_l.visible = false; page.add_child(busy_l)
	var r := UI.row(10); pin(r, 1, 0); page.add_child(r); r.name = "TopRight"; b_reset = UI.pill("Reset view", main.reset_view, false, "refresh-cw", 58); UI.skin(b_reset, UI.PAPER, 29, UI.INK, 6); for q in ["normal", "hover", "pressed"]: var x: StyleBoxFlat = b_reset.get_theme_stylebox(q); x.content_margin_left = 18; x.content_margin_right = 20
	r.add_child(b_reset); b_reset.visible = false; if main.stage.shell.shape.size() > 1: b_rooms = UI.round("map", "Rooms", _rooms); r.add_child(b_rooms)
	b_cam = UI.round("video", "Camera angle", _cams); r.add_child(b_cam); r.add_child(UI.round("footprints", "Walk around", main.walk)); r.add_child(UI.round("camera", "Photo", main.photo)); r.add_child(UI.round("settings", "Settings", ask_settings))
	var rail := UI.sheet(5, 34); pin(rail, 1, 1); rail.name = "Rail"; page.add_child(rail); var rv := UI.col(2); rail.add_child(rv)
	b_room = UI.round("sofa", "This room", func(): open_tab(-1 if tab == T_ROOM else T_ROOM), 56); b_room.name = "RoomTab"; rv.add_child(b_room); now_kind = ""
	for i in TABS.size(): var b := UI.round(TABS[i][0], TABS[i][1], func(): open_tab(-1 if tab == i else i), 52); b.name = "Kitchen" if i == 2 else b.name; rv.add_child(b); tabs.append(b)
	refresh()
	desk.start_work(); duel.page.work()
## Which wall is the kitchen to go on?
func laying(i: int, n: int) -> void:
	_wipe("laying"); var c := UI.sheet(14, 22); c.name = "KitchenWall"; pin(c, 0.5, 1.0); page.add_child(c); var v := UI.col(8); c.add_child(v); var t := UI.label("Is this the wall for the kitchen?", 20, UI.INK, UI.bold); t.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; v.add_child(t)
	var r := UI.row(8); v.add_child(r); var no := UI.pill("Cancel", func(): main.lay_end(false)); no.name = "LayCancel"; r.add_child(no)
	if n > 1: var o := UI.pill("Another wall (%d of %d)" % [i + 1, n], func(): main.lay_show(main.laying.i + 1), false, "refresh-cw"); o.name = "AnotherWall"; r.add_child(o)
	var y := UI.pill("Yes, put it here", func(): main.lay_end(true), true, "check"); y.name = "LayConfirm"; r.add_child(y); if n > 1: _say(v, "Or tap the wall you want.").horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
## The list of camera angles, under its button. It stays open, so that tapping "Corner view" again goes on to the next corner.
func _cams() -> void:
	desk.close()
	if cams and is_instance_valid(cams): close_cams(); return
	close_pop(); close_rooms(); if tab >= 0: open_tab(-1)
	cams = UI.sheet(8, 22); cams.name = "Cameras"; pin(cams, 1, 0, 0, 70); page.add_child(cams); views()
## The floor plan: tap a room to go there
func _rooms() -> void:
	desk.close()
	if plan_ and is_instance_valid(plan_): close_rooms(); return
	close_pop(); close_cams(); if tab >= 0: open_tab(-1)
	plan_ = UI.sheet(14, 22); plan_.name = "Rooms"; pin(plan_, 1, 0, 0, 70); page.add_child(plan_); var c := UI.col(10); plan_.add_child(c); var r: Rect2 = main.bounds(); var k := minf(520.0 / r.size.x, 300.0 / r.size.y); var m := Plan.new(); m.name = "Plan"; m.main = main; m.k = k; m.lo = r.position; m.floor_ = main.storey_of(main.stage.room.get("y", 0.0)); m.custom_minimum_size = r.size * k; m.size_flags_horizontal = SIZE_SHRINK_CENTER; c.add_child(m); var q := UI.row(8); c.add_child(q)
	q.add_child(UI.pill("From outside", func(): close_rooms(); main.look_from("out"), main.view == "out", "house", 48)); var say := UI.label("Tap a room to go there", 15, UI.SOFT); say.size_flags_vertical = SIZE_SHRINK_CENTER; q.add_child(say); UI.lit(b_rooms, true)
	if main.house.get("job", "") == "": var ch := UI.pill("Change the plan", func(): close_rooms(); architect.open(), false, "", 48); q.add_child(ch); q.add_child(UI.pill("Section", func(): close_rooms(); section.open(), false, "", 48)); say.visible = false
	if main.house.storeys.size() > 1:
		var l := []
		for i in 2: var b := UI.pill(["Ground floor", "Upstairs"][i], Callable(), m.floor_ == i, "", 48); l.append(b); q.add_child(b); b.pressed.connect(func(): m.floor_ = i; m.queue_redraw(); for n in 2: UI.chosen(l[n], n == i))
func close_rooms() -> bool:
	var had := plan_ != null and is_instance_valid(plan_)
	if had: page.remove_child(plan_); plan_.queue_free()
	plan_ = null; if b_rooms and is_instance_valid(b_rooms): UI.lit(b_rooms, false)
	return had
class Plan extends Control:
	var main: Main; var k := 20.0; var lo := Vector2.ZERO; var from := Vector2(-1, -1); var floor_ := 0
	func here() -> Array: return main.stage.shell.shape.filter(func(s): return main.storey_of(s.y) == floor_) # the rooms on the floor that is showing
	func at(id: String) -> Vector2:
		for s in main.stage.shell.shape: if s.id == id: return global_position + (middle(s) - lo) * k
		return Vector2.ZERO
	static func middle(s: Dictionary) -> Vector2: # where the name fits best
		var best: Vector2 = (s.lo + s.hi) * 0.5; var room := -1.0
		for i in 140:
			var q := Vector2(lerpf(s.lo.x, s.hi.x, fposmod(0.5 + i * 0.7549, 1.0)), lerpf(s.lo.y, s.hi.y, fposmod(0.5 + i * 0.5698, 1.0))); if not Geometry2D.is_point_in_polygon(q, s.poly): continue
			var d := 1e9
			for e in s.edges: d = minf(d, Geometry2D.get_closest_point_to_segment(q, e.a, e.b).distance_to(q))
			d -= q.distance_to((s.lo + s.hi) * 0.5) * 0.12
			if d > room: room = d; best = q
		return best
	func _draw() -> void:
		for s in here():
			var p := PackedVector2Array(); for v in s.poly: p.append((v - lo) * k)
			var on: bool = s.id == main.stage.room.id and main.view != "out"; draw_colored_polygon(p, UI.GREEN if on else UI.MIST)
		for s in here(): # each name inside its own room: smaller letters where there is little space
			var on: bool = s.id == main.stage.room.id and main.view != "out"; var n := named(s); var c := (middle(s) - lo) * k; var f := UI.bold
			for i in n[1].size(): var w := f.get_string_size(n[1][i], 0, -1, n[0]).x; draw_string(f, c + Vector2(-w * 0.5, n[0] * 0.36 + (i - (n[1].size() - 1) * 0.5) * n[0] * 1.2), n[1][i], HORIZONTAL_ALIGNMENT_LEFT, -1, n[0], Color.WHITE if on else UI.INK)
	func named(s: Dictionary) -> Array: # [size of the letters, lines]
		var words: PackedStringArray = str(House.room(main.house, s.id).get("name", "")).replace(" and ", " & ").split(" "); var c := middle(s); var lines := PackedStringArray()
		for size in [14, 13, 12, 11, 10, 9]:
			for wide in [70.0, 0.0]: # on one line if it can be, else a word on each
				lines = PackedStringArray([""])
				for w in words:
					if lines[-1] and UI.bold.get_string_size(lines[-1] + " " + w, 0, -1, size).x > maxf(wide, (s.hi.x - s.lo.x) * k - 14.0 if wide else 0.0): lines.append(w)
					else: lines[-1] = (lines[-1] + " " + w).strip_edges()
				if fits(s, c, size, lines): return [size, lines]
		return [9, lines]
	func fits(s: Dictionary, c: Vector2, size: int, lines: PackedStringArray) -> bool:
		var h := size * 1.2 * lines.size() * 0.5 / k; var w := 0.0
		for l in lines: w = maxf(w, UI.bold.get_string_size(l, 0, -1, size).x * 0.5 / k + 2.0 / k)
		return [Vector2(-w, -h), Vector2(w, -h), Vector2(w, h), Vector2(-w, h), Vector2(0, -h), Vector2(0, h)].all(func(q): return Geometry2D.is_point_in_polygon(c + q, s.poly))
	func _gui_input(e: InputEvent) -> void:
		if not (e is InputEventScreenTouch or e is InputEventMouseButton and e.button_index == MOUSE_BUTTON_LEFT): return
		if e.pressed: from = e.position; accept_event(); return
		accept_event(); if from.distance_to(e.position) > 20: return
		for s in here(): if Geometry2D.is_point_in_polygon(lo + e.position / k, s.poly): var id: String = s.id; (func(): main.hud.close_rooms(); main.go(id)).call_deferred(); return
func close_cams() -> bool:
	var had := cams != null and is_instance_valid(cams)
	if had: page.remove_child(cams); cams.queue_free()
	cams = null; if b_cam and is_instance_valid(b_cam): UI.lit(b_cam, main.view != "free")
	return had
func views() -> void:
	if b_cam and is_instance_valid(b_cam): UI.lit(b_cam, main.view != "free" or cams != null)
	if not cams or not is_instance_valid(cams): return
	UI.clear(cams); var c := UI.col(6); c.custom_minimum_size.x = 264; cams.add_child(c); var n: int = main.corners().size()
	for q in [["corner", "cuboid", "Corner %d of %d" % [main.spot + 1, n] if main.view == "corner" else "Corner view"], ["top", "scan", "Top down"], ["free", "move", "Free view"], ["out", "house", "From outside"]]:
		var b := UI.pill(q[2], func(): main.look_from(q[0]), main.view == q[0], q[1], 54); b.name = "View_" + q[0]; b.alignment = HORIZONTAL_ALIGNMENT_LEFT; c.add_child(b)
	var say := UI.label("Tap the corner again for the next one" if main.view == "corner" else "Tap a wall or the roof to change it" if main.view == "out" else "Pinch to zoom, drag to look around", 14, UI.SOFT); say.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; say.custom_minimum_size.y = 26; c.add_child(say)
## Size and angle beside the fingers while a piece is being pinched
func measure(s: String, at: Vector2) -> void:
	if s == "":
		if meas and is_instance_valid(meas): meas.queue_free()
		meas = null; return
	if not meas or not is_instance_valid(meas): meas = PanelContainer.new(); meas.add_theme_stylebox_override("panel", UI.box(UI.INK, 20, 12)); meas.mouse_filter = MOUSE_FILTER_IGNORE; meas.add_child(UI.label("", 20, Color.WHITE, UI.bold)); meas.name = "Measure"; add_child(meas)
	(meas.get_child(0) as Label).text = s; meas.reset_size(); var v := get_viewport().get_visible_rect().size; meas.position = Vector2(clampf(at.x - meas.size.x * 0.5, 20, v.x - meas.size.x - 20), clampf(at.y - 150, 16, v.y - 70))
func _busy(on: bool) -> void: if busy_l and is_instance_valid(busy_l): busy_l.visible = on
func _hours() -> void: for t in hours: UI.lit(hours[t], main.house.time == t); var s: StyleBoxFlat = hours[t].get_theme_stylebox("normal"); s.shadow_size = 0; if b_sky and is_instance_valid(b_sky) and t == "day": UI.lit(b_sky, main.house.get("sky", "") != "")
func quiet(on: bool) -> void: page.modulate.a = 0.25 if on else 1.0 # while a piece is being dragged
func refresh() -> void:
	if which == "section" and section.board and section.board.held == "": section.show.call_deferred(); return
	if which == "architect": return
	if which != "design" or not b_undo: return
	b_undo.disabled = main.past.is_empty(); b_redo.disabled = main.future.is_empty(); b_undo.modulate.a = 0.45 if b_undo.disabled else 1.0; b_redo.modulate.a = 0.45 if b_redo.disabled else 1.0; _hours(); desk.tick()
	if main.view == "out" and tab >= 0 and tab not in OUTSIDE or main.view != "out" and tab == T_YARD: open_tab(-1); return
	for i in tabs.size(): tabs[i].visible = i in OUTSIDE or main.view != "out"; UI.lit(tabs[i], i == tab); for q in ["normal", "hover", "pressed"]: tabs[i].get_theme_stylebox(q).shadow_size = 0
	_room_tab()
	_tools()
	if tab == T_STORE or tab >= 0 and kind == "plan": _fill()
func _tools() -> void:
	var p: Piece = main.chosen; var id: String = p.it.id + " " + str(p.it.get("on", "")) + (" fast" if p.it.get("lock", false) else "") if p else main.opening # on a shelf, or locked, it has other buttons
	if tools and is_instance_valid(tools) and tools.get_meta("for", "") == id and id:
		var pr: Label = tools.find_child("Price", true, false)
		if pr and p and Craft.INFO.has(p.it.key): pr.text = UI.money(Craft.price(p.it))
		return
	if tools and is_instance_valid(tools): tools.queue_free(); page.remove_child(tools)
	tools = null; close_pop(); mixing = false
	if not p and main.opening: _open_tools(); return
	if not p: return
	tools = UI.sheet(8, 40); tools.set_meta("for", id); tools.name = "Tools"; pin(tools, 0.0, 1.0); page.add_child(tools); var r := UI.row(4); tools.add_child(r); var pl := main.hand.place_of(p); var t := UI.col(0); t.alignment = BoxContainer.ALIGNMENT_CENTER; var name: String = p.info.get("name", p.it.key); var pad := MarginContainer.new(); pad.add_theme_constant_override("margin_left", 18); pad.add_theme_constant_override("margin_right", 10); pad.mouse_filter = MOUSE_FILTER_IGNORE; pad.add_child(t); r.add_child(pad); t.add_child(UI.label(name, 18, UI.INK, UI.bold)); var pl2 := UI.label(UI.money(Craft.price(p.it) if Craft.INFO.has(p.it.key) else p.info.price), 15, UI.SOFT); pl2.name = "Price"; t.add_child(pl2)
	var put := func(ic: String, tip: String, does: Callable) -> void: var b := UI.round(ic, tip, does, 56); UI.skin(b, UI.MIST, 28); r.add_child(b)
	var way := UI.row(0); way.name = "Way"; var ways := PanelContainer.new(); ways.add_theme_stylebox_override("panel", UI.box(UI.MIST, 28)); ways.add_child(way); r.add_child(ways)
	var firm: bool = p.it.get("lock", false); ways.visible = not firm; ways.name = "Ways"
	var grab_b := UI.round("move", "Grab", Callable(), 56); var size_b := UI.round("proportions", "Resize", Callable(), 56); way.add_child(grab_b); way.add_child(size_b)
	var show := func() -> void:
		for q in [[grab_b, not main.sizing], [size_b, main.sizing]]: UI.lit(q[0], q[1]); for z in ["normal", "hover", "pressed"]: var x: StyleBoxFlat = q[0].get_theme_stylebox(z); x.shadow_size = 0; x.bg_color = UI.GREEN if q[1] else UI.MIST
	grab_b.pressed.connect(func(): main.sizing = false; show.call())
	size_b.pressed.connect(func(): main.sizing = true; show.call(); toast("Two fingers on it: apart and together for its size%s" % ("" if pl in ["wall", "drop"] and not Main.leans(p) else ", round to turn it"))); show.call()
	put.call("lock" if firm else "lock-open", "Unlock" if firm else "Lock", func(): main.lock(not firm))
	if pl not in ["wall", "drop"] and not firm: put.call("rotate-ccw", "Turn left", func(): main.turn(PI / 8)); put.call("rotate-cw", "Turn right", func(): main.turn(-PI / 8))
	var made: bool = Craft.INFO.has(p.it.key); var parts: Dictionary = p.info.get("set", {})
	if firm: pass
	elif p.it.has("units"): put.call("layout-grid", "Units", func(): unit = 0; _pop("units"))
	else: put.call("replace", "Swap", func(): _swap(p))
	if made and parts.has("metal") or p.info.get("opts", {}): put.call("sliders-horizontal", "Style", func(): _pop("fit"))
	if Cat.parts(p.it) or p.info.get("lum", 0) > 0: put.call("palette", "Colour", func(): _pop("colour"))
	if p.info.get("lum", 0) > 0: put.call("lightbulb", "Light", func(): _pop("lamp"))
	if p.fronts: put.call("door-open", "Open and close", func(): p.fronts.show_all(); main.wake())
	if not firm: put.call("maximize", "Size and angle", func(): _pop("size"))
	if Shelf.holds(p): put.call("library", "Fill the shelves", func(): _pop("fill"))
	elif not made and p.it.get("on", "") and Shelf.holds(main.stage.pieces.get(p.it.on)): put.call("library", "Fill the shelves with these", func(): _repeat(p))
	put.call("copy", "Copy", main.copy); put.call("package", "Put in storage", func(): main.remove(true)); put.call("trash-2", "Remove", func(): main.remove(false))
func close_pop() -> bool:
	if pop and is_instance_valid(pop): page.remove_child(pop); pop.queue_free(); pop = null; pop_kind = ""; return true
	pop = null; pop_kind = ""; return false
func _pop(k: String) -> void:
	var same := pop_kind == k; close_pop()
	if same: return
	pop_kind = k; pop = UI.sheet(16, 22); pop.name = "Pop"; pin(pop, 0.0, 1.0, 0, -86); page.add_child(pop); var c := UI.col(12); pop.add_child(c)
	if not main.chosen: _open_pop(k, c); return
	var p: Piece = main.chosen; var id: String = p.it.id
	match k:
		"colour":
			if p.info.get("set", {}).has("fin") and (p.info.kind in ["joinery", "kitchen"] or p.it.key in ["b_vanity", "b_inset", "b_shower"]): _cabinet(c, p); return
			if p.info.has("mats"): _stuff(c, p); return
			_colours(c, p)
		"units": _units(c, p)
		"fill":
			var how: Dictionary = p.it.fill if p.it.get("fill") is Dictionary else {}; var give := func(d: Dictionary) -> void:
				var u: Piece = main.stage.pieces.get(id); if not u: return
				var h: Dictionary = u.it.fill.duplicate() if u.it.get("fill") is Dictionary else {"k": "both", "mix": "mixed", "seed": 1}; if str(h.k).begins_with("with:"): h.k = "both"
				h.merge(d, true); main.fill(u, h); pop_kind = ""; _pop("fill")
			var r := UI.row(6); r.name = "FillRow"; c.add_child(r); for q in [["both", "Books and objects"], ["books", "Only books"], ["things", "Only objects"]]: r.add_child(UI.pill(q[1], func(): give.call({"k": q[0]}), how.get("k", "") == q[0]))
			if how.get("k", "") not in ["things"]:
				r = UI.row(6); c.add_child(r); for q in Shelf.MIX: r.add_child(UI.pill(Shelf.MIX[q], func(): give.call({"k": how.get("k", "both"), "mix": q, "tint": ""}), how.get("mix", "") == q and not how.get("tint", ""), "", 42))
				r = UI.row(6); c.add_child(r); for q in ["#efe8d8", "#c9b38c", "#a8693f", "#7a2e2a", "#c97f86", "#d9a441", "#5f7a5a", "#1f4a48", "#2c4a6e", "#2a2a2c"]: r.add_child(_dot(q, func(): give.call({"tint": q}), 44))
			r = UI.row(6); c.add_child(r); r.add_child(UI.pill("Shuffle", func(): give.call({"seed": randi() % 9999 + 1}), false, "refresh-cw")); r.add_child(UI.pill("Empty the shelves", func(): main.fill(main.stage.pieces.get(id), {"k": "none"}); close_pop(), false, "trash-2"))
			_say(c, "You can also drag books onto a shelf: they fill it by themselves.")
		"fit":
			var a: Dictionary = p.info.get("set", {})
			if p.it.has("units"): _fit_kitchen(c, p); return
			if a.has("front"): _line(c, "Fronts", Craft.FRONTS, p.it.get("front", a.front), func(q): _fit(id, {"front": q}))
			if a.has("lay"): _line(c, "Inside", Craft.LAYS, p.it.get("lay", a.lay), func(q): _fit(id, {"lay": q}))
			if a.has("knob"): _line(c, "Handles", Craft.KNOBS, p.it.get("knob", a.knob), func(q): _fit(id, {"knob": q}))
			for q in p.info.get("opts", {}): _line(c, p.info.opts[q][0], p.info.opts[q][1], p.it.get(q, a.get(q, "full")), func(v): _fit(id, {q: v}))
			if a.has("metal"): _dots(c, "Metal", Joinery.METALS, p.it.get("metal", a.metal), func(q): _fit(id, {"metal": q}))
		"lamp":
			var l: Dictionary = p.it.get("lamp", {}); var on := UI.row(); c.add_child(on); on.add_child(UI.pill("On", func(): _lamp(id, {"on": true}), l.get("on", true))); on.add_child(UI.pill("Off", func(): _lamp(id, {"on": false}), not l.get("on", true))); _light(c, p)
		"size":
			if p.it.has("units"): _size_kitchen(c, p); return
			if not p.info.has("lim"): _slider(c, "Size", 35, 300, float(p.it.get("s", 1.0)) * 100.0, func(v): _shape({"s": snappedf(v / 100.0, 0.01)}), "%")
			if Main.leans(p): _slider(c, "Lean", -45, 45, rad_to_deg(float(p.it.get("lean", 0.0))), func(v): _shape({}, NAN, deg_to_rad(roundf(v))), "°")
			elif p.info.place not in ["wall", "drop"]: _slider(c, "Angle", 0, 360, fposmod(rad_to_deg(p.it.rot), 360.0), func(v): _shape({}, deg_to_rad(roundf(v))), "°")
			_say(c, "Or tap Resize in the bar below and put two fingers on it: apart and together for the size%s." % ("" if p.info.place in ["wall", "drop"] and not Main.leans(p) else ", round for the angle"))
			if not p.info.has("lim"): return
			var names := {"deep": "Water", "w": "Length" if p.info.place == "yard" and p.info.lim.has("d") else "Width", "h": "Drop" if p.info.place == "ceil" else "Height", "d": "Length" if p.it.key == "downlight" else "Width" if p.info.place == "yard" else "Size" if p.info.get("lum", 0) > 0 else "Depth"}
			for q in p.info.lim: _slider(c, names[q], p.info.lim[q][0], p.info.lim[q][1], p.it.get(q, p.info.set[q]), func(v): _size(id, {q: 2.75 if q == "h" and p.info.place == "drop" and v > 2.6 and p.info.lim.h[1] > 2.7 else snappedf(v, 0.05 if p.info.lim[q][1] > 1 else 0.01)}), "m")
func _repeat(p: Piece) -> void:
	var u: Piece = main.stage.pieces.get(p.it.on); if not u: return
	main.fill(u, {"k": "with:" + p.it.key, "like": p.it.duplicate(true), "seed": 1}); toast("The free shelves have the same on them. Undo takes them away.")
func _shape(d: Dictionary, rot := NAN, lean := NAN) -> void: if main.chosen: main.resize_to(main.chosen, d, main.chosen.it.rot if is_nan(rot) else rot, lean)
## A colour for every part of a piece: cover, legs, shade, light
func _colours(c: Control, p: Piece) -> void:
	var id: String = p.it.id; var list: Array = Cat.parts(p.it); if p.info.get("lum", 0.0) > 0: list.append(["light", "Light"])
	if list.is_empty(): return
	if not list.any(func(q): return q[0] == face): face = list[0][0]
	if list.size() > 1: var ch := _chips(list, face, func(k): face = k; pop_kind = ""; _pop("colour")); ch.name = "PartRow"; ch.custom_minimum_size.x = 500; c.add_child(ch)
	if face == "light": _light(c, p); return
	var now = p.it.get(face, p.info.set.get(face) if p.info.has("set") else null); if now is Dictionary: now = now.get("c")
	c.add_child(_swatches(func(col): _recolour(id, face, col), 10, now if now else ""))
	if p.it.key == "books": var r := UI.row(6); c.add_child(r); for q in Shelf.MIX: r.add_child(UI.pill(Shelf.MIX[q], func(): _mix(id, q), not p.it.get("tint", "") and p.it.get("mix", "") == q, "", 42))
	if not Craft.INFO.has(p.it.key): var b := UI.pill("Original colour", func(): _recolour(id, face, "")); b.name = "Original"; c.add_child(b)
func _mix(id: String, q: String) -> void: var p: Piece = main.stage.pieces.get(id); if p: main.patch(p, {"mix": q, "tint": ""}); pop_kind = ""; _pop("colour")
func _light(c: Control, p: Piece) -> void:
	var id: String = p.it.id; var l: Dictionary = p.it.get("lamp", {}); _slider(c, "Brightness", 0.1, 2.0, l.get("p", 1.0), func(v): _lamp(id, {"p": v})); _slider(c, "Warm to cool", 2200, 6500, l.get("k", 2700), func(v): _lamp(id, {"k": v, "c": null})); var r := UI.row(6); c.add_child(r)
	for q in [["Candle", 2200], ["Warm", 2700], ["Soft white", 3500], ["Daylight", 5500]]: r.add_child(UI.pill(q[0], func(): _lamp(id, {"k": q[1], "c": null}), not l.has("c") and absf(float(l.get("k", 2700)) - q[1]) < 60, "", 42))
	r = UI.row(6); c.add_child(r)
	for col in ["#ff5a4a", "#ff7a5c", "#ffb04a", "#ffd97a", "#8fe06a", "#66e0c8", "#6fa8ff", "#7d7bff", "#b48cff", "#ff8fb8"]: r.add_child(_dot(col, func(): _lamp(id, {"c": col}), 46))
	_mixer(c, l.get("c", "#ffb04a"), func(col): _lamp(id, {"c": col}))
## Any colour at all: three sliders and a dot that shows the result
func _mix_on(on: bool) -> void:
	mixing = on; var k := pop_kind; pop_kind = ""
	if k: _pop(k)
	else: _fill()
func _mixer(c: Control, now: String, does: Callable) -> void:
	if not mixing:
		var b := UI.pill("Mix my own", func(): _mix_on(true), false, "pipette", 44); b.name = "Mix"; c.add_child(b); return
	var q := Color(now if now else "#c9a27a"); var v := [q.h, q.s, q.v]; var r := UI.row(12); c.add_child(r); var d := Panel.new(); d.custom_minimum_size = Vector2(64, 64); d.size_flags_vertical = SIZE_SHRINK_CENTER; d.name = "Mixed"; r.add_child(d); var show := func(): d.add_theme_stylebox_override("panel", UI.box(Color.from_hsv(v[0], v[1], v[2]), 32, 0, UI.LINE))
	show.call(); var a := UI.col(0); r.add_child(a)
	for i in 3:
		var w := UI.row(10); a.add_child(w); var l := UI.label(["Colour", "Strength", "Lightness"][i], 15, UI.SOFT); l.custom_minimum_size.x = 80; w.add_child(l); var h := HSlider.new(); h.min_value = 0.0; h.max_value = 0.995 if i == 0 else 1.0; h.step = 0.005; h.value = v[i]; h.custom_minimum_size = Vector2(230, 42); h.name = "Mix_%d" % i; w.add_child(h)
		h.value_changed.connect(func(x): v[i] = x; show.call()); h.drag_ended.connect(func(_c): does.call("#" + Color.from_hsv(v[0], v[1], v[2]).to_html(false)))
func _fit(id: String, d: Dictionary) -> void: _size(id, d); pop_kind = ""; _pop("fit")
## What a cabinet is made of: the fronts, the top and the cushion each have their own
func _cabinet(c: Control, p: Piece) -> void:
	var id: String = p.it.id; var parts := {"fin": "Cabinet"}
	var fitted := p.it.has("units"); var give := func(d: Dictionary) -> void: _size(id, d)
	if fitted: parts = {"fin": "Cupboards"}; _who(c, "colour"); give = func(d: Dictionary) -> void: _dress(p, d)
	var tiled: bool = p.it.key in ["b_shower", "b_inset"]
	if tiled: parts = {"fin": "Wall" if p.it.key == "b_shower" else "Side"}
	if p.info.set.has("splash") and float(p.it.get("sh", 0.0)) > 0.02: parts["splash"] = "Splashback"
	if p.info.set.has("top"): parts["top"] = "Floor" if tiled else "Worktop" if fitted or p.it.key == "b_vanity" else "Top"
	if p.info.set.has("tint"): parts["tint"] = "Cushion"
	if p.info.set.has("metal"): parts["metal"] = "Metal" if p.it.key.begins_with("b_") else "Handles"
	if not parts.has(face): face = "fin"
	if parts.size() > 1: _line(c, "Part", parts, face, func(k): face = k; pop_kind = ""; _pop("colour"))
	if face in ["tint", "metal"]: c.add_child(_swatches(func(col): give.call({face: col}), 10, p.it.get(face, ""))); return
	var now: Dictionary = p.it.get(face, p.info.set[face]); var list := {"satin": "Painted"}
	if tiled:
		list = {}
		for k in Cat.finishes: if face == "top" and Cat.finishes[k].use.contains("f") and _sort(k) not in ["wood", "carpet"] or face == "fin" and "w" in Cat.finishes[k].use and _sort(k) == "hard": list[k] = Cat.finishes[k].name
	else: for k in Cat.finishes: if face != "splash" and Cat.finishes[k].use == "j" and not (fitted and face == "top") or face in ["top", "splash"] and "c" in Cat.finishes[k].use or face == "splash" and "w" in Cat.finishes[k].use and _sort(k) == "hard": list[k] = Cat.finishes[k].name
	_line(c, "Made of", list, now.f, func(k): give.call({face: {"f": k, "c": now.get("c", "#e4dccb")} if k == "satin" or Cat.finishes[k].o.has("own") else {"f": k}}); pop_kind = ""; _pop("colour"))
	if now.f == "satin" or Cat.finishes.get(now.f, {}).get("o", {}).has("own"): c.add_child(_swatches(func(col): give.call({face: {"f": now.f, "c": col}})))
## What a thing in the garden is made of, and its colours
const STUFF := {"fin": "Made of", "top": "Top and edge", "tint": "Cloth", "metal": "Metal", "light": "Light"}
func _stuff(c: Control, p: Piece) -> void:
	var id: String = p.it.id; var parts := {}; for k in ["fin", "top"]: if p.info.mats.has(k): parts[k] = STUFF[k]
	for k in ["tint", "metal"]: if p.info.set.has(k): parts[k] = "Flowers" if k == "tint" and p.info.kind == "green" else "Shell" if p.it.key == "y_spa" and k == "tint" else STUFF[k]
	if p.info.get("lum", 0.0) > 0: parts["light"] = "Light"
	if not parts.has(face): face = parts.keys()[0]
	if parts.size() > 1: _line(c, "Part", parts, face, func(k): face = k; pop_kind = ""; _pop("colour"))
	if face == "light": _light(c, p); return
	if face in ["tint", "metal"]: c.add_child(_swatches(func(col): _size(id, {face: col}), 10, p.it.get(face, ""))); return
	var now: Dictionary = p.it.get(face, p.info.set[face]); var list := {}; for k in p.info.mats[face]: list[k] = "Painted" if k == "satin" else Cat.finishes[k].name
	_line(c, "Made of", list, now.f, func(k): _size(id, {face: {"f": k, "c": now.get("c", "#e4dccb")} if Cat.finishes[k].o.has("own") else {"f": k}}); pop_kind = ""; _pop("colour"))
	if Cat.finishes.get(now.f, {}).get("o", {}).has("own"): c.add_child(_swatches(func(col): _size(id, {face: {"f": now.f, "c": col}}), 10, now.get("c", "")))
# ---- kitchens
func _who(c: Control, again: String) -> void: # for all of the kitchen, or just the run that was tapped
	c.add_child(_chips([["all", "Whole kitchen"], ["one", "Only this run"]], "all" if whole else "one", func(k): whole = k == "all"; pop_kind = ""; _pop(again)))
func _dress(p: Piece, d: Dictionary) -> void: main.dress(d, null if whole else p)
func _fit_kitchen(c: Control, p: Piece) -> void:
	_who(c, "fit"); var a: Dictionary = p.info.set; var give := func(d: Dictionary) -> void: _dress(p, d); pop_kind = ""; _pop("fit")
	_line(c, "Fronts", Craft.FRONTS, p.it.front, func(q): give.call({"front": q})); _line(c, "Handles", Craft.KNOBS, p.it.knob, func(q): give.call({"knob": q})); _dots(c, "Metal", Joinery.METALS, p.it.metal, func(q): give.call({"metal": q, "tap": q}))
	_line(c, "Appliances", Kitchen.APPS, p.it.get("app", "steel"), func(q): give.call({"app": q}))
	if a.has("tapk"): _line(c, "Tap", Kitchen.TAPS, p.it.get("tapk", "arc"), func(q): give.call({"tapk": q}))
	if a.has("falls"): _line(c, "Ends", {"yes": "Stone to the floor", "no": "Cupboard ends"}, "yes" if p.it.falls else "no", func(q): _fit(p.it.id, {"falls": q == "yes"}))
	if a.has("led"): _line(c, "Light", {"yes": "Lit from below", "no": "No light"}, "yes" if p.it.get("led", true) else "no", func(q): give.call({"led": q == "yes"}))
func _size_kitchen(c: Control, p: Piece) -> void:
	var id: String = p.it.id; var names := {"w": "Length", "h": "Height", "d": "Depth", "over": "Overhang", "th": "Stone thickness", "sh": "Splashback"}
	for q in p.info.lim: _slider(c, names[q], p.info.lim[q][0], p.info.lim[q][1], Kitchen.total(p.it.units) if q == "w" else p.it.get(q, p.info.set[q]), func(v):
		var n: Piece = main.stage.pieces.get(id)
		if not n: return
		if q == "w": main.units(n, Kitchen.stretch(n.it.units, v)); pop_kind = ""; _pop("size")
		else: main.patch(n, {q: snappedf(v, 0.01 if q != "th" else 0.002)}), "m")
## The run as a row of cards. Tap one, then change what it is, where it is or how wide.
func _units(c: Control, p: Piece) -> void:
	var id: String = p.it.id; var list: Array = p.it.units; unit = clampi(unit, 0, list.size() - 1); var on: String = Kitchen.RUN[p.it.key]; var now: Dictionary = list[unit]; var info: Dictionary = Kitchen.UNITS[now.k]
	var give := func(l: Array, at: int) -> void:
		var n: Piece = main.stage.pieces.get(id); if not n: return
		if main.units(n, l): unit = at
		pop_kind = ""; _pop("units")
	var s := UI.scroll(false); s.custom_minimum_size = Vector2(640, 92); s.name = "Run"; c.add_child(s); var r := UI.row(6); s.add_child(r)
	for i in list.size():
		var u: Dictionary = list[i]; var b := Button.new(); b.custom_minimum_size = Vector2(maxf(112, 104 * u.w), 84); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, UI.MIST if i == unit else Color("#f1f0ec"), 12, UI.INK, 0, UI.GREEN if i == unit else Color(0, 0, 0, 0)); b.name = "Unit_%d" % i; b.pressed.connect(func(): unit = i; pop_kind = ""; _pop("units")); r.add_child(b)
		var v := UI.col(0); v.set_anchors_and_offsets_preset(PRESET_FULL_RECT); v.alignment = BoxContainer.ALIGNMENT_CENTER; b.add_child(v); var t := TextureRect.new(); t.texture = UI.icon(Kitchen.UNITS[u.k].icon, 26); t.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED; t.mouse_filter = MOUSE_FILTER_IGNORE; v.add_child(t)
		for q in [[Kitchen.UNITS[u.k].name, 13, UI.INK], ["%d cm" % roundi(u.w * 100), 12, UI.SOFT]]: var l := UI.label(q[0], q[1], q[2]); l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; l.clip_text = true; v.add_child(l)
	var sel: Control = r.get_child(unit); (func(): if is_instance_valid(sel) and sel.is_inside_tree(): await get_tree().process_frame; if is_instance_valid(sel) and sel.is_inside_tree(): s.ensure_control_visible(sel)).call_deferred()
	var ks := []
	for k in Kitchen.UNITS: if on in Kitchen.UNITS[k].on: ks.append([k, Kitchen.UNITS[k].name])
	var ch := _chips(ks, now.k, func(k):
		var l := list.duplicate(true); var lim: Array = Kitchen.UNITS[k].lim; var gap: float = l[unit].w - clampf(l[unit].w, lim[0], lim[1]); l[unit] = {"k": k, "w": clampf(l[unit].w, lim[0], lim[1])}
		if absf(gap) > 0.01: l = Kitchen.stretch(l, Kitchen.total(list)) # the neighbours take up the difference
		give.call(l, unit)); ch.custom_minimum_size.x = 640; ch.name = "Kinds"; c.add_child(ch)
	var a := UI.row(8); c.add_child(a); var put := func(ic: String, tip: String, can: bool, does: Callable) -> void: var b := UI.round(ic, tip, does, 50); UI.skin(b, UI.MIST, 25); b.disabled = not can; b.modulate.a = 1.0 if can else 0.4; a.add_child(b)
	var wide := func(by: float) -> void: var l := list.duplicate(true); l[unit].w = clampf(snappedf(l[unit].w + by, 0.05), info.lim[0], info.lim[1]); give.call(l, unit)
	var move := func(by: int) -> void: var l := list.duplicate(true); var u: Dictionary = l.pop_at(unit); l.insert(unit + by, u); give.call(l, unit + by)
	put.call("arrow-left", "Move left", unit > 0, func(): move.call(-1)); put.call("arrow-right", "Move right", unit < list.size() - 1, func(): move.call(1))
	put.call("minus", "Narrower", now.w > info.lim[0] + 0.001, func(): wide.call(-0.05)); var wl := UI.label("%d cm" % roundi(now.w * 100), 18, UI.INK, UI.bold); wl.custom_minimum_size.x = 66; wl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; wl.size_flags_vertical = SIZE_SHRINK_CENTER; a.add_child(wl); put.call("plus", "Wider", now.w < info.lim[1] - 0.001, func(): wide.call(0.05))
	put.call("trash-2", "Take out", list.size() > 1, func(): var l := list.duplicate(true); l.remove_at(unit); give.call(l, maxi(0, unit - 1)))
	var ad := UI.pill("Add one beside it", func():
		var l := list.duplicate(true); var room := 9.0; var n: Piece = main.stage.pieces.get(id); var w := main.wall_of(n) if n and n.it.key != "k_island" else {}
		if w: var q := main.hand.room_for(n, w); room = q[1] - q[0]
		l.insert(unit + 1, {"k": "doors", "w": clampf(room - Kitchen.total(l), 0.3, 0.6)}); give.call(l, unit + 1), false, "plus", 50); ad.name = "AddUnit"; a.add_child(ad)
func _plan() -> void:
	var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; s.name = "Goods"; body.add_child(s); var c := UI.col(10); c.size_flags_horizontal = SIZE_EXPAND_FILL; c.mouse_filter = MOUSE_FILTER_PASS; s.add_child(c); var any: bool = main.house.items.any(func(i): return Kitchen.is_run(i.key))
	if any:
		c.add_child(UI.label("Does it work?", 17, UI.INK, UI.bold)); var l: Array = Planner.check(main.stage)
		if l.is_empty(): var b := _note("check", "Yes. Doors open, there is room to move, and everything a cook needs is here.", UI.GREEN, Callable()); b.name = "Works"; c.add_child(b)
		for i in l.size(): var q: Dictionary = l[i]; var b := _note("circle-alert" if q.bad else "lightbulb", q.text, UI.RED if q.bad else UI.SOFT, func(): var p: Piece = main.stage.pieces.get(q.id); if p: main.choose(p)); b.name = "Note_%d" % i; c.add_child(b)
	c.add_child(UI.label("Ready-made layouts" if any else "Start with a layout that fits this room", 17, UI.INK, UI.bold)); var g := _grid(c)
	for k in Planner.SHAPES: var b := _ware(k, Planner.SHAPES[k], "Fits itself", _thumb("plan_" + k), "layout-grid"); _then(b, func(): main.lay_out(k)); b.name = "Plan_" + k; g.add_child(b)
	c.add_child(UI.label("Whole looks", 17, UI.INK, UI.bold)); g = _grid(c)
	for k in Kitchen.LOOKS: var q: Dictionary = Kitchen.LOOKS[k]; var b := _ware(k, q.name, Cat.STYLES[q.styles.get_slice(" ", 0)], _thumb("look_" + k), "palette"); _then(b, func(): if any: main.dress(q.d) else: toast("Choose a layout first")); b.name = "Look_" + k; g.add_child(b)
func _note(ic: String, s: String, col: Color, does: Callable) -> Button:
	var b := Button.new(); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, Color("#f1f0ec"), 12); var r := UI.row(10); r.set_anchors_and_offsets_preset(PRESET_FULL_RECT); r.offset_left = 12; r.offset_right = -10; b.add_child(r); var t := TextureRect.new(); t.texture = UI.icon(ic, 24, col); t.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED; t.mouse_filter = MOUSE_FILTER_IGNORE; r.add_child(t); var l := UI.label(s, 15, UI.INK); l.autowrap_mode = TextServer.AUTOWRAP_WORD_SMART; l.size_flags_horizontal = SIZE_EXPAND_FILL; l.size_flags_vertical = SIZE_SHRINK_CENTER; r.add_child(l); b.custom_minimum_size = Vector2(362, 24 + 21 * ceilf(s.length() / 42.0)); if does.is_valid(): b.pressed.connect(does)
	return b
func _size(id: String, d: Dictionary) -> void: var p: Piece = main.stage.pieces.get(id); if p: main.patch(p, d)
func _line(c: Control, title: String, list: Dictionary, now: String, does: Callable) -> void:
	var r := UI.row(10); c.add_child(r); var l := UI.label(title, 16, UI.SOFT); l.custom_minimum_size.x = 84; l.size_flags_vertical = SIZE_SHRINK_CENTER; r.add_child(l); var a := []
	for k in list: a.append([k, list[k]])
	var s := _chips(a, now, does); s.custom_minimum_size.x = 440; s.name = title.to_pascal_case() + "Row"; r.add_child(s)
func _dots(c: Control, title: String, list: Array, now: String, does: Callable) -> void:
	var r := UI.row(8); c.add_child(r); var l := UI.label(title, 16, UI.SOFT); l.custom_minimum_size.x = 86; l.size_flags_vertical = SIZE_SHRINK_CENTER; r.add_child(l)
	for col in list:
		var b := _dot(col, func(): does.call(col), 44); r.add_child(b)
		if col == now: for z in ["normal", "hover", "pressed"]: b.get_theme_stylebox(z).border_color = UI.GREEN; b.get_theme_stylebox(z).set_border_width_all(3)

# ---- windows and doors
func _open_name(o: Dictionary) -> String: return (Gap.KINDS[o.fill] if o.get("fill", "") else "Open doorway" if not o.get("full", 0) else "No wall") if o.get("model", "") == "gap" else Joinery.DOORS.get(o.get("model", ""), "Plain") + " door" if o.type == "door" and not Joinery.DOORS.get(o.get("model", ""), "").ends_with("door") else Joinery.DOORS[o.model] if o.type == "door" else Joinery.OPEN[o.type].name
func _open_tools() -> void:
	var f := House.opening(main.house, main.opening); if f.is_empty(): return
	var o: Dictionary = f[1]; tools = UI.sheet(8, 40); tools.set_meta("for", o.id); tools.name = "Tools"; pin(tools, 0.0, 1.0); page.add_child(tools); var r := UI.row(4); tools.add_child(r); var pad := MarginContainer.new(); pad.add_theme_constant_override("margin_left", 18); pad.add_theme_constant_override("margin_right", 10); pad.mouse_filter = MOUSE_FILTER_IGNORE; r.add_child(pad); var t := UI.col(0); t.alignment = BoxContainer.ALIGNMENT_CENTER; pad.add_child(t); t.add_child(UI.label(_open_name(o), 18, UI.INK, UI.bold)); t.add_child(UI.label("%.2f × %.2f m" % [o.w, o.h], 15, UI.SOFT))
	var put := func(ic: String, tip: String, does: Callable) -> void: var b := UI.round(ic, tip, does, 56); UI.skin(b, UI.MIST, 28); r.add_child(b)
	if o.get("model", "") == "gap": put.call("layers", "What stands here", func(): _pop("fill"))
	put.call("replace", "Swap", func(): group = group; open_tab(T_OPEN)); put.call("palette", "Colour", func(): _pop("frame")); put.call("maximize", "Size", func(): _pop("hole"))
	if o.type != "door" or o.get("model", "") in ["glazed", "half", "pair"]: put.call("grid-2x2", "Panes", func(): _pop("panes"))
	if o.type == "door" and o.get("model", "") not in ["pair", "barn"]: put.call("split", "Other way round", func(): _reopen({"swing": -int(o.get("swing", 1))}))
	put.call("trash-2", "Remove", main.remove_opening)
func _reopen(d: Dictionary, fresh := false) -> void: # changes the chosen window and shows its new size
	var k := pop_kind; main.refit(main.opening, d, fresh)
	if tools and is_instance_valid(tools): tools.set_meta("for", "")
	_tools()
	if k and main.opening: _pop(k)
func _open_pop(k: String, c: Control) -> void:
	var f := House.opening(main.house, main.opening); if f.is_empty(): return
	var o: Dictionary = f[1]; var st: Dictionary = f[0]
	match k:
		"fill":
			var kinds := []; for q in Gap.KINDS: kinds.append([q, Gap.KINDS[q]])
			var now: String = o.get("fill", ""); c.add_child(_chips([["0", "Part of the wall"], ["1", "The whole wall"]], str(int(o.get("full", 0))), func(q): _reopen({"full": int(q), "w": o.w if q == "1" else minf(3.0, o.w * 0.6), "h": 2.3 if q == "0" else o.h}))); c.add_child(_chips(kinds, now, func(q): _reopen({"fill": q, "fin": Gap.OWN.get(q, {})})))
			if now in ["half", "slats", "glass", "shelf"]: _slider(c, "Length", 0.2, Gap.most(o), Gap.span(o), func(v): _reopen({"span": snappedf(v, 0.05)}), "m"); c.add_child(_chips(Gap.SIDES.keys().map(func(q): return [q, Gap.SIDES[q]]), o.get("side", "left"), func(q): _reopen({"side": q})))
			if now in ["half", "shelf"]: _slider(c, "Height", 0.4, st.height, float(o.get("fh", 1.05 if now == "half" else 2.1)), func(v): _reopen({"fh": snappedf(v, 0.05)}), "m")
			if now == "columns": _count(c, "Columns", int(o.get("n", 2)), 1, 6, func(v): _reopen({"n": v})); c.add_child(_chips([["1", "Round"], ["0", "Square"]], "1" if o.get("round", true) else "0", func(q): _reopen({"round": q == "1"})))
			if now == "shelf": c.add_child(_chips([["0", "With things on it"], ["1", "Empty"]], "1" if o.get("bare", false) else "0", func(q): _reopen({"bare": q == "1"})))
			if now: c.add_child(_chips([["v_oak", "Oak"], ["v_walnut", "Walnut"], ["satin", "Painted"]], o.get("fin", Gap.OWN[now]).f, func(q): _reopen({"fin": {"f": q, "c": "#ece6da"}}))); c.add_child(_swatches(func(q): _reopen({"fin": {"f": "satin", "c": q}})))
		"frame":
			_dots(c, "Frame", Joinery.FRAMES, o.get("frame", ""), func(q): _reopen({"frame": q})); _dots(c, "Handles", Joinery.METALS, o.get("metal", "#2a2826"), func(q): _reopen({"metal": q})); c.add_child(_swatches(func(q): _reopen({"frame": q})))
		"hole":
			_slider(c, "Width", 0.5, minf(6.5, House.long(st, House.wall(st, o.wall)) - 0.32), o.w, func(v): _reopen({"w": snappedf(v, 0.05)}, o.type != "door"), "m"); _slider(c, "Height", 0.4, st.height - 0.07, o.h, func(v): _reopen({"h": snappedf(v, 0.05)}, o.type != "door"), "m")
			if o.type != "door": _slider(c, "From the floor", 0.0, 2.0, o.sill, func(v): _reopen({"sill": snappedf(v, 0.05)}), "m")
			_say(c, "Drag it along the wall to move it.")
		"panes":
			if o.type != "door" and o.type != "steel": _count(c, "Leaves", o.get("bars", 1), 1, 8, func(v): _reopen({"bars": v}))
			_count(c, "Panes across", o.get("gx", 1), 1, 8, func(v): _reopen({"gx": v})); _count(c, "Panes up", o.get("gy", 1), 1, 8, func(v): _reopen({"gy": v}))
func _count(c: Control, title: String, now: int, a: int, b: int, does: Callable) -> void:
	var r := UI.row(10); c.add_child(r); var l := UI.label(title, 16, UI.SOFT); l.custom_minimum_size.x = 120; l.size_flags_vertical = SIZE_SHRINK_CENTER; r.add_child(l); var m := UI.round("minus", title + " fewer", func(): if now > a: does.call(now - 1), 48); r.add_child(m); var v := UI.label(str(now), 20, UI.INK, UI.bold); v.custom_minimum_size.x = 40; v.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER; v.size_flags_vertical = SIZE_SHRINK_CENTER; r.add_child(v); r.add_child(UI.round("plus", title + " more", func(): if now < b: does.call(now + 1), 48))
func _openings() -> void:
	var f := House.opening(main.house, main.opening); _say(body, "Choose another kind for the one you tapped." if f else "Tap one to add it to the wall you are looking at. To change a window or door, tap it in the room."); var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; s.name = "Goods"; body.add_child(s); var c := UI.col(10); c.size_flags_horizontal = SIZE_EXPAND_FILL; c.mouse_filter = MOUSE_FILTER_PASS; s.add_child(c)
	if not f:
		c.add_child(UI.label("Open up the wall", 17, UI.INK, UI.bold)); var gg := _grid(c)
		for q in [["all", "Take it all out", "", true], ["part", "Take out a part", "", false], ["half", "Half wall", "half", true], ["slats", "Timber slats", "slats", true], ["glass", "Steel and glass", "glass", true], ["shelf", "Open shelves", "shelf", true], ["columns", "Columns", "columns", true], ["arch", "Arch", "arch", false]]: var b := _ware(q[0], q[1], "Between two rooms", _thumb("g_" + q[0]), "layout-grid"); _then(b, func(): main.open_wall(q[2], q[3])); b.name = "Open_" + q[0]; gg.add_child(b)
	for part in [["Windows and sliders", Joinery.OPEN, false], ["Doors", Joinery.DOORS, true]]:
		c.add_child(UI.label(part[0], 17, UI.INK, UI.bold)); var g := _grid(c)
		for k in part[1]:
			var door: bool = part[2]; var on: bool = f and (f[1].type == "door" and f[1].get("model", "") == k if door else f[1].type == k); var b := _ware(k, part[1][k] if door else part[1][k].name, "Door" if door else "Any size", _thumb(("d_" if door else "o_") + k), "door-open"); _then(b, func(): _opened("door" if door else k, k if door else "")); b.name = ("Door_" if door else "Window_") + k; g.add_child(b)
			if on: UI.skin(b, UI.MIST, 12, UI.INK, 0, UI.GREEN)
func _opened(type: String, model: String) -> void:
	if main.opening: main.restyle(main.opening, type, model)
	else: main.add_opening(type, model)
	if tools and is_instance_valid(tools): tools.set_meta("for", "")
	_tools(); _fill()
func _grid(c: Control) -> GridContainer: var g := GridContainer.new(); g.columns = 3; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); g.mouse_filter = MOUSE_FILTER_PASS; c.add_child(g); return g
func _thumb(k: String) -> Texture2D: return Cat.pic("res://assets/thumbs/%s.jpg" % k)
func _then(b: Button, does: Callable) -> void:
	for x in b.pressed.get_connections(): b.pressed.disconnect(x.callable)
	b.pressed.connect(does)

# ---- something else in the same place
func _swap(p: Piece) -> void:
	var k: String = p.info.kind; swapping = p.it.id
	if tab == T_ROOM and k in _kinds(T_ROOM): open_tab(T_ROOM, true); kind = k; _fill(); return
	for i in TABS.size(): if k in TABS[i][2]: open_tab(i, true); kind = k; _fill(); return
## Out of the catalogue by hand: a finger that slides sideways off a picture, or rests on it for a moment, carries the piece into the room
var carry_id := -1; var carry_key := ""; var carry_from := Vector2.ZERO; var carry_t := 0.0; var carry_pic: TextureRect; var carry_piece := ""; var carry_out := false
func _process(dt: float) -> void: # counted picture by picture, so that a stutter does not make a tap look like a long press
	if carry_key == "": set_process(false); return
	carry_t += minf(dt, 0.08)
	if carry_id < 0 and carry_t > 0.42: _lift(carry_from)
func _input(e: InputEvent) -> void:
	if which != "design": return
	if e is InputEventScreenTouch and e.pressed and carry_key == "" and carry_id < 0:
		var b := _picture_at(e.position); if b: carry_key = b.get_meta("key"); carry_from = e.position; carry_t = 0.0; carry_far = false; carry_finger = e.index; set_process(true)
	elif e is InputEventScreenDrag and carry_key and e.index == carry_finger:
		var by: Vector2 = e.position - carry_from; carry_far = carry_far or by.length() > 14.0
		if carry_id < 0:
			if absf(by.y) > 16.0 and absf(by.y) > absf(by.x) and carry_t < 0.32: carry_key = ""; return # that is scrolling
			if by.length() < 14.0 or absf(by.x) < absf(by.y) * 0.8 and carry_t < 0.32: return
			_lift(e.position)
		get_viewport().set_input_as_handled(); _carry(e.position)
	elif e is InputEventScreenTouch and not e.pressed and e.index == carry_finger and carry_key:
		if carry_id >= 0:
			var k := carry_key; var still: bool = not carry_far and e.position.distance_to(carry_from) < 14.0; get_viewport().set_input_as_handled(); _carry(e.position); _drop_in(e.position); if still: _take(k)
		carry_key = ""
	elif carry_id >= 0 and (e is InputEventMouseMotion or e is InputEventMouseButton): get_viewport().set_input_as_handled() # the copy of the touch that buttons and lists listen to
var carry_finger := -1; var carry_far := false
func _picture_at(at: Vector2) -> Button:
	var g := body.get_parent_control() if body and is_instance_valid(body) else null; if not g or not g.is_visible_in_tree() or not g.get_global_rect().has_point(at) or swapping: return null
	for b in body.find_children("Add_*", "Button", true, false): if b.is_visible_in_tree() and b.has_meta("key") and (Cat.items.has(b.get_meta("key")) or Craft.INFO.has(b.get_meta("key"))) and b.name == "Add_" + str(b.get_meta("key")).validate_node_name() and b.get_global_rect().has_point(at):
		var s: Node = b; while s and not s is ScrollContainer: s = s.get_parent()
		return b if not s or (s as Control).get_global_rect().has_point(at) else null
	return null
func _lift(at: Vector2) -> void:
	var no := Desk.locked(main.house, carry_key); if no: toast("The shops keep this for %s and up." % no); carry_key = ""; return
	carry_id = carry_finger; carry_out = false; carry_piece = ""; carry_pic = TextureRect.new(); carry_pic.texture = _thumb(carry_key); carry_pic.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; carry_pic.size = Vector2(104, 104); carry_pic.modulate.a = 0.9; carry_pic.mouse_filter = MOUSE_FILTER_IGNORE; add_child(carry_pic); carry_pic.position = at - Vector2(52, 74)
	for s in body.find_children("*", "ScrollContainer", true, false): s.set_meta("filter", s.mouse_filter); s.mouse_filter = MOUSE_FILTER_IGNORE
	for b in body.find_children("Add_*", "Button", true, false): b.disabled = true # letting go over it is not a tap
func _carry(at: Vector2) -> void:
	if carry_id < 0: return
	var over := page_covers(at); carry_pic.size = Vector2.ONE * (104 if over else 72); carry_pic.position = at - (Vector2(52, 74) if over else Vector2(36, 118)) # in the room it is above the finger, and its shadow where it will stand
	if over:
		if carry_out: main.carry_hide()
		carry_out = false
	else: carry_out = true; quiet(true); main.carry(carry_key, at)
func page_covers(at: Vector2) -> bool: var g := body.get_parent_control() if body and is_instance_valid(body) else null; return g != null and g.is_visible_in_tree() and g.get_global_rect().grow(8).has_point(at)
func _drop_in(at: Vector2) -> void:
	if carry_id < 0: return
	carry_id = -1; carry_pic.queue_free(); carry_pic = null; quiet(false)
	for s in body.find_children("*", "ScrollContainer", true, false): if s.has_meta("filter"): s.mouse_filter = s.get_meta("filter")
	(func(): if body and is_instance_valid(body): for b in body.find_children("Add_*", "Button", true, false): b.disabled = false).call_deferred()
	main.carry_end(carry_out, at)
func _take(k: String) -> void: # a tap in the catalogue
	var no := Desk.locked(main.house, k); if no: toast("The shops keep this for %s and up." % no); return
	if not swapping or not main.chosen or main.chosen.it.id != swapping: swapping = ""; main.add(k); return
	main.swap(k)
	if tools and is_instance_valid(tools): tools.set_meta("for", "")
	_tools()
func _recolour(id: String, part: String, col: String) -> void:
	var p: Piece = main.stage.pieces.get(id)
	if not p: return
	if part == "fin": main.patch(p, {"fin": {"f": p.it.fin.f if Cat.finishes.get(p.it.fin.f, {}).get("o", {}).has("own") or p.it.fin.f == "satin" else "satin", "c": col}})
	elif col: main.patch(p, {part: col})
	else: main.edit(func(): p.it.erase(part))
func _lamp(id: String, d: Dictionary) -> void:
	var p: Piece = main.stage.pieces.get(id)
	if not p: return
	var l: Dictionary = p.it.get("lamp", {}).duplicate(); l.merge(d, true)
	if l.get("c") == null: l.erase("c")
	main.patch(p, {"lamp": l}); if (d.has("on") or d.has("k") or d.has("c")) and pop_kind: var k := pop_kind; pop_kind = ""; _pop(k)
func _slider(c: Control, s: String, a: float, b: float, v: float, does: Callable, unit := "") -> void:
	var r := UI.row(14); c.add_child(r); var l := UI.label(s, 16, UI.SOFT); l.custom_minimum_size.x = 120; r.add_child(l); var h := HSlider.new(); h.min_value = a; h.max_value = b; h.step = (b - a) / 60.0; h.value = v; h.custom_minimum_size = Vector2(300, 48); h.name = s.to_pascal_case(); r.add_child(h); h.drag_ended.connect(func(ch): if ch: does.call(h.value))
	var say := func(x: float) -> String: return "%.2f m" % x if unit == "m" else "%d%s" % [roundi(x), unit]
	if unit: var m := UI.label(say.call(v), 16, UI.INK); m.custom_minimum_size.x = 64; r.add_child(m); h.value_changed.connect(func(x): m.text = say.call(x))
func _dot(col: String, does: Callable, size := 48) -> Button: var b := Button.new(); b.custom_minimum_size = Vector2(size, size); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, Color(col), size / 2, UI.INK, 0, Color(0, 0, 0, 0.14)); b.pressed.connect(does); b.name = "C" + col.trim_prefix("#"); return b
func _swatches(does: Callable, wide := 10, now := "") -> Control:
	var all := UI.col(10); all.mouse_filter = MOUSE_FILTER_PASS; var g := GridContainer.new(); g.columns = wide; g.mouse_filter = MOUSE_FILTER_PASS; g.add_theme_constant_override("h_separation", 6); g.add_theme_constant_override("v_separation", 6)
	for q in Cat.paint: var b := _dot(q.c, func(): does.call(q.c)); b.tooltip_text = q.name; g.add_child(b)
	if mixing: g.free(); _mixer(all, now, does); all.add_child(UI.pill("Ready-made colours", func(): _mix_on(false), false, "palette", 44)); return all # the sliders take the place of the dots: both would not fit
	all.add_child(g); _mixer(all, now, does); return all

# ---- the catalogue
func open_tab(i: int, keep := false) -> void:
	if i == T_YARD and main.view != "out": main.look_from("out")
	tab = i; close_pop(); close_cams(); close_rooms(); mixing = false
	if i >= 0: desk.close()
	if not keep: swapping = ""
	if drawer: page.remove_child(drawer); drawer.queue_free(); drawer = null
	if i < 0: main.stage.shell.mark(""); refresh(); return
	kind = _kinds(i)[0] if _kinds(i) else ""; drawer = UI.sheet(14, 22); drawer.name = "Drawer"; drawer.anchor_left = 1; drawer.anchor_right = 1; drawer.anchor_bottom = 1; drawer.offset_left = -78 - 400; drawer.offset_right = -78; drawer.offset_top = 74; page.add_child(drawer); body = UI.col(8); drawer.add_child(body); _fill()
	if i != T_STORE: refresh.call_deferred()
func _chips(list: Array, now: String, does: Callable) -> Control:
	var s := UI.scroll(false); s.custom_minimum_size.y = 44; var r := UI.row(6); s.add_child(r)
	for q in list:
		var b := UI.pill(q[1], func(): does.call(q[0]), now == q[0], "", 42); b.mouse_filter = MOUSE_FILTER_PASS; b.add_theme_font_size_override("font_size", 15)
		for z in ["normal", "hover", "pressed"]: b.get_theme_stylebox(z).content_margin_left = 13; b.get_theme_stylebox(z).content_margin_right = 13
		r.add_child(b)
		if now == q[0]: (func(): if is_instance_valid(b) and b.is_inside_tree(): await get_tree().process_frame; if is_instance_valid(b) and s.is_inside_tree(): s.ensure_control_visible(b)).call_deferred()
	return s
func _fill() -> void:
	if not drawer or tab < 0: return
	var old: ScrollContainer = body.find_child("Goods", true, false); var was := [tab, kind, group, sort, style]; var y: int = old.scroll_vertical if old and body.get_meta("was", []) == was else 0; body.set_meta("was", was)
	UI.clear(body); body.add_child(UI.label("Swap for" if swapping else "Outside" if tab == T_WALLS and main.view == "out" else _room_name() if tab == T_ROOM else TABS[tab][1], 24, UI.INK, UI.serif))
	if y: (func(): var g := body.find_child("Goods", true, false); if g: await get_tree().process_frame; if is_instance_valid(g): g.scroll_vertical = y).call_deferred()
	if tab == T_WALLS: _surfaces(); return
	if tab == T_OPEN: _openings(); return
	if tab == T_STORE: _store(); return
	var ks := []
	for k in _kinds(tab): ks.append([k, NAMES[k]])
	body.add_child(_chips(ks, kind, func(k): kind = k; _fill()))
	if kind == "plan": _plan(); return
	var st := [["", "All styles"]]
	for s in Cat.STYLES: st.append([s, Cat.STYLES[s]])
	if kind not in ["made", "joinery", "kitchen", "cookware", "bath", "laundry", "garage"] + Yard.KINDS.keys(): body.add_child(_chips(st, style, func(s): style = s; _fill()))
	if tab == T_YARD and main.house.get("job", "") == "" and not main.house.items.any(func(i): return i.key.begins_with("y_")): var lay := UI.pill("Lay a garden out for me", main.lay_garden, true, "trees", 48); lay.name = "LayOut"; body.add_child(lay)
	var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; s.name = "Goods"; body.add_child(s); var g := GridContainer.new(); g.columns = 3; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); g.mouse_filter = MOUSE_FILTER_PASS; s.add_child(g); var n := 0
	if true:
		for k in Craft.INFO: if Craft.INFO[k].kind == kind and Craft.INFO[k].place == "yard":
			var l := Yard.kin(k); if l.is_empty(): l = {"": [Craft.INFO[k].name]}
			for q in l: var id: String = k + ("~" + q if q else ""); g.add_child(_ware(id, l[q][0], UI.money(Craft.price(Yard.fresh(id))), _thumb(id), Craft.INFO[k].icon)); n += 1
		for k in Craft.INFO: if Craft.INFO[k].kind == kind and Craft.INFO[k].place != "yard" and not style: g.add_child(_ware(k, Craft.INFO[k].name, "Any size" if Craft.INFO[k].has("lim") else UI.money(Craft.INFO[k].price), _thumb(k), Craft.INFO[k].icon)); n += 1
		for k in Cat.order:
			var it: Dictionary = Cat.items[k]
			if it.kind != kind or style and style not in it.styles: continue
			g.add_child(_ware(k, it.name, UI.money(it.price), _thumb(k), "")); n += 1
		if n == 0: _say(body, "Nothing in this style yet. Try All styles.")
func _ware(k: String, name: String, under: String, pic: Texture2D, ic: String) -> Button:
	var no := Desk.locked(main.house, k); if no: under = "When " + no
	var b := Button.new(); b.custom_minimum_size = Vector2(118, 158); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, Color("#f1f0ec"), 12); b.name = "Add_" + k; b.pressed.connect(func(): if carry_id < 0: _take(k)); b.set_meta("key", k); var t := TextureRect.new(); t.texture = pic if pic else UI.icon(ic, 40) if ic else null; t.expand_mode = TextureRect.EXPAND_IGNORE_SIZE; t.stretch_mode = TextureRect.STRETCH_KEEP_ASPECT_CENTERED if pic else TextureRect.STRETCH_KEEP_CENTERED; t.position = Vector2(5, 4); t.size = Vector2(108, 106); t.mouse_filter = MOUSE_FILTER_IGNORE; b.add_child(t)
	var l := UI.label(name, 14, UI.INK); l.position = Vector2(8, 111); l.size = Vector2(102, 20); l.clip_text = true; l.text_overrun_behavior = TextServer.OVERRUN_TRIM_ELLIPSIS; b.add_child(l); var m := UI.label(under, 13, UI.SOFT); m.position = Vector2(8, 131); b.add_child(m); return b
func _store() -> void:
	if main.house.storage.is_empty(): _say(body, "Pieces you put away wait here, with their colours."); return
	var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; body.add_child(s); var g := GridContainer.new(); g.columns = 3; g.add_theme_constant_override("h_separation", 8); g.add_theme_constant_override("v_separation", 8); g.mouse_filter = MOUSE_FILTER_PASS; s.add_child(g)
	for i in main.house.storage.size():
		var k: String = main.house.storage[i].key; var b := _ware(k, Cat.items[k].name if Cat.items.has(k) else Craft.INFO[k].name, "Bring back", Cat.pic("res://assets/thumbs/%s.jpg" % k), "blinds")
		for c in b.pressed.get_connections(): b.pressed.disconnect(c.callable)
		b.pressed.connect(func(): main.unstore(i)); g.add_child(b)
func surface(key: String) -> void: # a wall, the floor or the ceiling was tapped
	var a := key.get_slice(":", 0)
	if a in OUT: outside = OUT[a]
	group = {"wall": "walls", "floor": "floor", "ceiling": "ceiling"}.get(key.get_slice(":", 0), "walls"); if group == "walls": wall_all = false # the wall that was tapped, and no other
	band = "low" if key.ends_with(":low") else ""
	if tab != T_WALLS: open_tab(T_WALLS); main.stage.shell.mark(key)
	else: _fill()
func _target() -> String:
	var k := main.surface.trim_suffix(":low"); var r: String = main.stage.room.id; var w: Array = main.stage.shell.walls.keys().filter(func(q): return q.get_slice(":", 1) == r)
	if group == "walls": return k if k.begins_with("wall:") else w[0]
	return ("floor:" if group == "floor" else "ceiling:") + r
func _whole() -> Dictionary:
	var a := _target().split(":", true, 2); var f: Dictionary = House.room(main.house, a[1]).finish; return f.walls.get(a[2], f.walls.all) if a[0] == "wall" else f[a[0]]
func _low() -> bool: return group == "walls" and band == "low" and _whole().has("low")
func _now() -> Dictionary: return _whole().low if _low() else _whole()
func _one() -> bool: return main.surface.begins_with("wall") and not wall_all
const SORTS := {"paint": "Paint", "paper": "Wallpaper", "wood": "Panels", "hard": "Tiles and stone"}
func _sort(k: String) -> String: return "paint" if k in ["paint", "lime", "satin"] else "paper" if int(Cat.finishes[k].pattern) == 10 or k == "grasscloth" else "wood" if k in ["ribbed", "beadboard", "shiplap", "oakslat", "walnutslat"] else "hard"
const OUT := {"outside": "wall", "roof": "roofc", "fascia": "trim", "soffit": "trim", "deck": "deck", "door": "wall", "window": "wall"}
const PARTS := [["wall", "Walls"], ["roofc", "Roof"], ["trim", "Edges and gutters"], ["soffit", "Under the eaves"], ["deck", "Deck"]]
const LIKE := {"wall": {"f": "weatherboard", "c": "#ece5d8"}, "roofc": {"f": "steelroof", "c": "#2b2d2e"}, "trim": {"f": "satin", "c": "#2b2b2c"}, "soffit": {"f": "satin", "c": "#e9e6df"}, "deck": {"f": "deck"}}
var outside := "wall"
## Cladding, roof shape and colours
var sky_no := 0
func _ceiling(c: Control) -> void:
	var r := House.room(main.house, main.stage.room.id); c.add_child(UI.label("Shape", 17, UI.INK, UI.bold)); c.add_child(_chips([["0", "Flat"], ["1", "Follows the roof"]], "1" if main.stage.room.roof else "0", func(k): main.ceil_shape(k == "1"); _fill()))
	c.add_child(UI.label("Skylights", 17, UI.INK, UI.bold)); var l: Array = House.floor_of(main.house, r.id).get("sky", []).filter(func(k): return k.room == r.id); var row := UI.row(6); c.add_child(row); sky_no = clampi(sky_no, 0, maxi(0, l.size() - 1))
	for i in l.size(): row.add_child(UI.pill(str(i + 1), func(): sky_no = i; _fill(), i == sky_no, "", 42))
	var ad := UI.pill("Add a skylight", func(): sky_no = 99; main.add_sky(); _fill(), l.is_empty(), "plus", 42); ad.name = "AddSkylight"; row.add_child(ad)
	if l:
		var k: Dictionary = l[sky_no]; var s: Dictionary = main.stage.room; var set_ := func(d: Dictionary) -> void: main.set_sky(k.id, d); _fill()
		_narrow(c, "Across", s.lo.x + 0.3, s.hi.x - 0.3, k.x, func(v): set_.call({"x": snappedf(v, 0.05)})); _narrow(c, "Along", s.lo.y + 0.3, s.hi.y - 0.3, k.z, func(v): set_.call({"z": snappedf(v, 0.05)})); _narrow(c, "Width", 0.4, 4.0, k.w, func(v): set_.call({"w": snappedf(v, 0.05)})); _narrow(c, "Length", 0.4, 4.0, k.l, func(v): set_.call({"l": snappedf(v, 0.05)}))
		_narrow(c, "Panes", 1, 6, k.get("n", 1), func(v): set_.call({"n": roundi(v)})); c.add_child(UI.pill("Take this one out", func(): main.drop_sky(k.id); _fill(), false, "trash-2", 42))
	c.add_child(UI.label("Finish", 17, UI.INK, UI.bold))
func _outdoors() -> void:
	var x: Dictionary = main.house.exterior; body.add_child(_chips(PARTS, outside, func(k): outside = k; _fill())); var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; s.name = "Goods"; body.add_child(s); var c := UI.col(10); c.size_flags_horizontal = SIZE_EXPAND_FILL; c.mouse_filter = MOUSE_FILTER_PASS; s.add_child(c); var now: Dictionary = x.get(outside, LIKE[outside]); var f: Dictionary = Cat.finishes.get(now.f, Cat.finishes.paint); var set_ := func(fin: Dictionary) -> void: main.outer({outside: fin}); _fill()
	if outside == "roofc":
		c.add_child(UI.label("Shape", 17, UI.INK, UI.bold)); var ks := []; for k in Roof.KINDS: ks.append([k, Roof.KINDS[k]])
		var kind_: String = x.get("roof", "flat"); c.add_child(_chips(ks, kind_, func(k): main.outer({"roof": k, "pitch": {"flat": 2, "mono": 8, "gable": 24, "hip": 22}[k]}); _fill()))
		if kind_ != "flat":
			_slider(c, "Slope", 4.0 if kind_ == "mono" else 12.0, 20.0 if kind_ == "mono" else 48.0, float(x.get("pitch", 24)), func(v): main.outer({"pitch": roundf(v)}), "°"); var r: Control = c.get_child(-1); r.get_child(0).custom_minimum_size.x = 56; r.get_child(1).custom_minimum_size.x = 210
		_narrow(c, "Eaves", 0.0, 1.2, float(x.get("eave", 0.6)), func(v): main.outer({"eave": snappedf(v, 0.05)}))
	if outside == "deck": _narrow(c, "Width", 0.0, 6.0, float(x.get("deckw", 3.0)), func(v): main.outer({"deckw": 0.0 if v < 0.6 else snappedf(v, 0.1)})); _say(c, "The deck round the house. At 0 there is none. Loose decks are in the Garden page.")
	if f.o.has("own"): c.add_child(_swatches(func(col): set_.call({"f": now.f, "c": col}), 7))
	var g := _grid(c); var use: String = {"wall": "x", "roofc": "r", "deck": "o"}.get(outside, "")
	for k in Cat.finishes:
		f = Cat.finishes[k]; if use == "" or use not in f.use: continue
		var fin := {"f": k, "c": now.get("c", LIKE[outside].get("c", "#ece5d8"))} if f.o.has("own") else {"f": k}; var b := _ware(k, f.name, UI.money(f.price) + " a m²", _thumb("f_" + k), "paint-roller"); b.name = "Finish_" + k; _then(b, func(): set_.call(fin)); g.add_child(b)
		if k == now.f: UI.skin(b, UI.MIST, 12, UI.INK, 0, UI.GREEN)
func _surfaces() -> void:
	if main.view == "out": _outdoors(); return
	body.add_child(_chips([["walls", "Walls"], ["floor", "Floor"], ["ceiling", "Ceiling"]], group, func(k): group = k; band = ""; main.surface = ""; main.stage.shell.mark(""); _fill()))
	var now := _now(); var s := UI.scroll(); s.size_flags_vertical = SIZE_EXPAND_FILL; s.name = "Goods"; body.add_child(s); var c := UI.col(10); c.size_flags_horizontal = SIZE_EXPAND_FILL; c.mouse_filter = MOUSE_FILTER_PASS; s.add_child(c); var f: Dictionary = Cat.finishes.get(now.f, Cat.finishes.paint)
	if group == "walls":
		var w := _whole(); var one := main.surface.begins_with("wall"); var r := UI.row(6); c.add_child(r); r.add_child(UI.pill("All walls", func(): wall_all = true; _fill(), wall_all or not one, "", 42)); r.add_child(UI.pill("Only this wall" if one else "Tap a wall to paint only that one", func(): wall_all = false; _fill(), one and not wall_all, "", 42))
		var q := [["whole", "One finish"], ["", "Above"], ["low", "Below"]] if w.has("low") else [["whole", "One finish"], ["split", "Two finishes"]]; c.add_child(_chips(q, ("low" if _low() else "") if w.has("low") else "whole", _band))
		if w.has("low"): _narrow(c, "Height", 0.4, 2.3, w.get("at", 1.0), func(v): _wall({"at": snappedf(v, 0.05)})); c.add_child(_chips([["none", "No rail"], ["flat", "Flat rail"], ["classic", "Classic rail"]], w.get("rail", "flat"), func(k): _wall({"rail": k})))
		c.add_child(UI.label("Panelling", 17, UI.INK, UI.bold)); var ms := []
		for k in Joinery.MOULDS: ms.append([k, "None" if k == "" else Joinery.MOULDS[k]])
		c.add_child(_chips(ms, now.get("m", ""), _mould))
	if int(f.pattern) == 10:
		c.add_child(UI.label("Colours", 17, UI.INK, UI.bold)); var r := UI.row(8); c.add_child(r)
		for w in Cat.ways(now.f): var k: PackedStringArray = str(w).split("/"); r.add_child(_way(k, func(): _finish({"f": now.f, "c": k[0], "c2": k[1], "c3": k[2]})))
		c.add_child(_chips([["c", "Paper"], ["c2", "Pattern"], ["c3", "Detail"]], ink, func(k): ink = k; _fill())); var q := Cat.inks(now); c.add_child(_swatches(func(col): var n := {"f": now.f, "c": "#" + q[0].to_html(false), "c2": "#" + q[1].to_html(false), "c3": "#" + q[2].to_html(false)}; n[ink] = col; _finish(n), 7))
	elif f.o.has("own"): c.add_child(_swatches(func(col): _finish({"f": now.f, "c": col}), 7))
	if group == "ceiling": _ceiling(c)
	var use: String = {"walls": "w", "floor": "f", "ceiling": "w"}[group]
	if group == "walls":
		var so := []; for k in SORTS: so.append([k, SORTS[k]])
		if sort == "": sort = _sort(now.f)
		c.add_child(_chips(so, sort, func(k): sort = k; _fill()))
	var g := _grid(c)
	for k in Cat.finishes:
		f = Cat.finishes[k]; if use not in f.use or group == "ceiling" and k not in ["paint", "lime", "satin", "beadboard", "concrete", "oakslat", "walnutslat"] or group == "walls" and _sort(k) != sort: continue
		var own: bool = f.o.has("own") and int(f.pattern) != 10; var fin := {"f": k, "c": now.c if now.has("c") and int(Cat.finishes.get(now.f, f).pattern) != 10 else "#ece5d8"} if own else {"f": k}; var b := _ware(k, f.name, UI.money(f.price) + " a m²", _thumb("f_" + k), "paint-roller"); b.name = "Finish_" + k; _then(b, func(): _finish(fin)); g.add_child(b)
		if k == now.f: UI.skin(b, UI.MIST, 12, UI.INK, 0, UI.GREEN)
func _narrow(c: Control, s: String, a: float, b: float, v: float, does: Callable) -> void: _slider(c, s, a, b, v, does, "m"); var r: Control = c.get_child(-1); r.get_child(0).custom_minimum_size.x = 56; r.get_child(1).custom_minimum_size.x = 210
func _way(k: PackedStringArray, does: Callable) -> Button:
	var b := Button.new(); b.custom_minimum_size = Vector2(66, 48); b.focus_mode = FOCUS_NONE; b.mouse_filter = MOUSE_FILTER_PASS; UI.skin(b, Color(k[0]), 24, UI.INK, 0, Color(0, 0, 0, 0.14)); b.pressed.connect(does); b.name = "Way_" + k[0].trim_prefix("#")
	for i in [1, 2]: var d := Panel.new(); d.add_theme_stylebox_override("panel", UI.box(Color(k[i]), 9)); d.position = Vector2(13 + (i - 1) * 22, 15); d.size = Vector2(18, 18); d.mouse_filter = MOUSE_FILTER_IGNORE; b.add_child(d)
	return b
func _band(k: String) -> void:
	var w := _whole()
	match k:
		"whole": if w.has("low"): var d := w.duplicate(true); d.erase("low"); d.erase("at"); d.erase("rail"); band = ""; _keep(d); return
		"split": band = "low"; _wall({"low": {"f": "satin", "c": "#ece5d8", "m": "shaker"}, "at": 1.0, "rail": "flat"}); return
		_: band = k; sort = ""
	_fill()
func _mould(k: String) -> void:
	var w := _whole().duplicate(true); var t: Dictionary = w.low if _low() else w
	if k: t["m"] = k
	else: t.erase("m")
	_keep(w)
func _wall(d: Dictionary) -> void: var w := _whole().duplicate(true); w.merge(d, true); _keep(w)
func _keep(w: Dictionary) -> void: var s := main.surface; main.finish(_target(), w, group == "walls" and not _one()); main.surface = s; _fill()
func _finish(fin: Dictionary) -> void:
	if group != "walls": _keep(fin); return
	var w := _whole().duplicate(true); var t: Dictionary = w.low if _low() else w
	if t.has("m"): fin["m"] = t.m
	if _low(): w.low = fin
	else:
		for k in ["low", "at", "rail"]: if w.has(k): fin[k] = w[k]
		w = fin
	_keep(w)

# ---- walking and photographs
func walk() -> void:
	desk.at_home(); _wipe("walk"); var l := UI.row(); pin(l, 0, 0); page.add_child(l); l.add_child(UI.round("chevron-left", "Back", main.design) if main.house.has("visit") else UI.round("armchair", "Decorate", main.design)); var r := UI.row(); pin(r, 1, 0); page.add_child(r); r.add_child(UI.round("camera", "Photo", main.photo))
	if main.third: r.add_child(UI.round("user-round", "Change person", main.someone_else))
	r.add_child(UI.round("eye" if main.third else "person-standing", "Through your eyes" if main.third else "See yourself", main.outside_me)); var hint := "Drag on the left to walk, on the right to look. Tap a door or cupboard to open or close it, a seat to sit down, or a lamp to switch it."
	if main.seat: var b := UI.pill("Stand up", main.stand_up, true, "person-standing", 56); pin(b, 0.5, 1); page.add_child(b)
	elif not Store.prefs.hints.has("walk"): Store.prefs.hints["walk"] = 1; Store.keep_prefs(); toast(hint)
var b_door: Button
func door_button(r: Dictionary) -> void: # opens or shuts the door or cupboard in the middle of the screen
	if which != "walk": return
	var s := "" if r.is_empty() else ("Close" if r.open else "Open"); var had := str(b_door.get_meta("say", "")) if b_door and is_instance_valid(b_door) else ""
	if s == had: return
	if b_door and is_instance_valid(b_door): b_door.queue_free(); b_door = null
	if s == "": return
	b_door = UI.pill(s, func(): if main.reach: main.swing(main.reach), true, "door-closed" if r.open else "door-open", 56); b_door.name = "Door"; b_door.set_meta("say", s); pin(b_door, 1, 1, 0, -90); page.add_child(b_door)
func photo() -> void:
	_wipe("photo"); var l := UI.row(); pin(l, 0, 0); page.add_child(l); l.add_child(UI.round("x", "Close", main.back)); var b := UI.round("camera", "Take the photo", main.shoot, 84, true); pin(b, 1, 0.5); page.add_child(b); var z := UI.sheet(8, 30); pin(z, 0.5, 1); page.add_child(z); var c := UI.row(10); z.add_child(c); var ic := TextureRect.new(); ic.texture = UI.icon("search", 24); ic.stretch_mode = TextureRect.STRETCH_KEEP_CENTERED; ic.custom_minimum_size.x = 40; c.add_child(ic); var h := HSlider.new(); h.name = "Zoom"; h.min_value = -85; h.max_value = -28; h.step = 0.5; h.value = -main.fov; h.custom_minimum_size = Vector2(320, 46); h.value_changed.connect(func(v): main.fov = -v); c.add_child(h)
func close_top() -> bool: # Back closes the topmost thing first
	if close_ask(): return true
	if close_skies(): return true
	if close_pop(): return true
	if close_cams(): return true
	if close_rooms(): return true
	if desk.close(): return true
	if tab >= 0: open_tab(-1); return true
	return false
func stick_show(a: Vector2, v: Vector2) -> void: stick_n = a; stick_v = v; ring.queue_redraw()
func _ring() -> void:
	if stick_n == Vector2.ZERO: return
	ring.draw_circle(stick_n, 72, Color(1, 1, 1, 0.16)); ring.draw_arc(stick_n, 72, 0, TAU, 48, Color(1, 1, 1, 0.55), 2.0, true); ring.draw_circle(stick_n + stick_v * 70, 30, Color(1, 1, 1, 0.75))
func tick(_dt: float) -> void: if which == "design" and b_reset and is_instance_valid(b_reset): b_reset.visible = main.strayed() and tab < 0 or b_reset.button_pressed
