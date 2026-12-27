class_name UI
## The look of the screens: paper-white sheets, ink, and pounamu green for what is chosen.
const INK := Color("#1b1f1d"); const PAPER := Color("#fafaf7"); const SOFT := Color("#5d6662"); const LINE := Color("#dfe1db"); const GREEN := Color("#1f6b55"); const ROOM := Color("#cbe4d8"); const MIST := Color("#e9efeb"); const RED := Color("#a63a2e")
static var _icons := {}; static var _svg: Dictionary = {}; static var sans: FontVariation; static var bold: FontVariation; static var serif: FontVariation; static var _theme: Theme

static func icon(name: String, size := 26, c := INK) -> Texture2D:
	var id := "%s%d%s" % [name, size, c.to_html()]
	if _icons.has(id): return _icons[id]
	if _svg.is_empty(): _svg = JSON.parse_string(FileAccess.get_file_as_string("res://assets/ui/icons.json"))
	var im := Image.new(); im.load_svg_from_string('<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#%s" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">%s</svg>' % [c.to_html(false), _svg.get(name, _svg.circle_dot if _svg.has("circle_dot") else "")], size * 2.0 / 24.0); var t := ImageTexture.create_from_image(im); t.set_size_override(Vector2i(size, size)); _icons[id] = t; return t

static func box(c: Color, r := 14, pad := 0, line := Color(0, 0, 0, 0), shade := 0) -> StyleBoxFlat:
	var s := StyleBoxFlat.new(); s.bg_color = c; s.set_corner_radius_all(r); s.set_content_margin_all(pad); s.anti_aliasing_size = 0.6; s.corner_detail = 8
	if line.a > 0: s.border_color = line; s.set_border_width_all(1)
	if shade: s.shadow_color = Color(0.05, 0.08, 0.07, 0.20); s.shadow_size = shade; s.shadow_offset = Vector2(0, shade * 0.3)
	return s
static func theme() -> Theme:
	if _theme: return _theme
	var f: Font = load("res://assets/ui/hanken.ttf"); var g: Font = load("res://assets/ui/bodoni.ttf"); sans = FontVariation.new(); sans.base_font = f; sans.variation_opentype = {"wght": 480}; bold = FontVariation.new(); bold.base_font = f; bold.variation_opentype = {"wght": 680}; serif = FontVariation.new(); serif.base_font = g; serif.variation_opentype = {"wght": 460, "opsz": 28}
	var t := Theme.new(); t.default_font = sans; t.default_font_size = 18; t.set_color("font_color", "Label", INK)
	for q in ["normal", "hover", "pressed", "disabled", "focus"]: t.set_stylebox(q, "Button", StyleBoxEmpty.new())
	for q in ["font_color", "font_hover_color", "font_pressed_color", "font_focus_color", "font_hover_pressed_color"]: t.set_color(q, "Button", INK)
	t.set_color("font_disabled_color", "Button", Color(INK, 0.35)); var bar := box(LINE, 3); bar.content_margin_top = 3; bar.content_margin_bottom = 3; var fill := box(GREEN, 3); t.set_stylebox("slider", "HSlider", bar); t.set_stylebox("grabber_area", "HSlider", fill); t.set_stylebox("grabber_area_highlight", "HSlider", fill)
	var knob := Image.new(); knob.load_svg_from_string('<svg xmlns="http://www.w3.org/2000/svg" width="34" height="34"><circle cx="17" cy="17" r="13" fill="#fff" stroke="#1f6b55" stroke-width="3"/></svg>', 2.0); var kt := ImageTexture.create_from_image(knob); kt.set_size_override(Vector2i(34, 34)); for q in ["grabber", "grabber_highlight", "grabber_disabled"]: t.set_icon(q, "HSlider", kt)
	for q in ["VScrollBar", "HScrollBar"]: for s in ["scroll", "scroll_focus", "grabber", "grabber_highlight", "grabber_pressed"]: t.set_stylebox(s, q, StyleBoxEmpty.new())
	t.set_stylebox("normal", "LineEdit", box(Color.WHITE, 10, 12, LINE)); t.set_stylebox("focus", "LineEdit", box(Color.WHITE, 10, 12, GREEN)); t.set_color("font_color", "LineEdit", INK); t.set_color("caret_color", "LineEdit", GREEN); _theme = t; return t

static func label(s: String, size := 18, c := INK, f: Font = null) -> Label:
	var l := Label.new(); l.text = s; l.add_theme_font_size_override("font_size", size); l.add_theme_color_override("font_color", c); l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	if f: l.add_theme_font_override("font", f)
	return l
## A round button with a picture on it. 60 units are 13 mm on the owner's phone... enough for a thumb.
static func round(name: String, tip: String, does: Callable, size := 58, on := false) -> Button:
	var act := does if does.is_valid() else func(): pass
	var b := Button.new(); b.custom_minimum_size = Vector2(size, size); b.icon = icon(name, 26, Color.WHITE if on else INK); b.icon_alignment = HORIZONTAL_ALIGNMENT_CENTER; b.tooltip_text = tip; b.accessibility_name = tip; skin(b, GREEN if on else PAPER, size / 2, Color.WHITE if on else INK, 6); b.pressed.connect(act); b.focus_mode = Control.FOCUS_NONE; b.set_meta("icon", name); b.name = tip.replace(",", "").to_pascal_case(); return b
static func lit(b: Button, on: bool) -> void: # shows a round button as chosen, without moving it
	skin(b, GREEN if on else PAPER, int(b.custom_minimum_size.y / 2), Color.WHITE if on else INK, 6); b.icon = icon(b.get_meta("icon"), 26, Color.WHITE if on else INK)
static func skin(b: Button, c: Color, r: int, ink := INK, shade := 0, line := Color(0, 0, 0, 0), pad := 0) -> void:
	b.add_theme_stylebox_override("normal", box(c, r, pad, line, shade)); b.add_theme_stylebox_override("hover", box(c, r, pad, line, shade)); b.add_theme_stylebox_override("pressed", box(c.darkened(0.12), r, pad, line, shade)); b.add_theme_stylebox_override("disabled", box(Color(c, c.a * 0.7), r, pad, line, shade)); for q in ["font_color", "font_hover_color", "font_pressed_color", "font_hover_pressed_color"]: b.add_theme_color_override(q, ink)
static func pill(s: String, does: Callable, on := false, name := "", h := 46) -> Button:
	var b := Button.new(); b.text = s; b.custom_minimum_size = Vector2(0, h); b.focus_mode = Control.FOCUS_NONE; b.add_theme_font_size_override("font_size", 17); b.add_theme_font_override("font", bold)
	if name: b.icon = icon(name, 22, Color.WHITE if on else INK); b.add_theme_constant_override("h_separation", 8)
	skin(b, GREEN if on else MIST, h / 2, Color.WHITE if on else INK, 0, Color(0, 0, 0, 0), 0); for q in ["normal", "hover", "pressed", "disabled"]: var x: StyleBoxFlat = b.get_theme_stylebox(q); x.content_margin_left = 18; x.content_margin_right = 18
	if does.is_valid(): b.pressed.connect(does)
	b.name = (s if s else name).to_pascal_case().validate_node_name(); return b
static func chosen(b: Button, on: bool) -> void: # the same for a pill
	for q in ["normal", "hover", "pressed", "disabled"]: var x: StyleBoxFlat = b.get_theme_stylebox(q); x.bg_color = GREEN if on else MIST
	for q in ["font_color", "font_hover_color", "font_pressed_color"]: b.add_theme_color_override(q, Color.WHITE if on else INK)
static func row(gap := 10) -> HBoxContainer: var h := HBoxContainer.new(); h.add_theme_constant_override("separation", gap); h.mouse_filter = Control.MOUSE_FILTER_IGNORE; return h
static func col(gap := 10) -> VBoxContainer: var h := VBoxContainer.new(); h.add_theme_constant_override("separation", gap); h.mouse_filter = Control.MOUSE_FILTER_IGNORE; return h
static func sheet(pad := 14, r := 20) -> PanelContainer: var p := PanelContainer.new(); p.add_theme_stylebox_override("panel", box(PAPER, r, pad, Color(0, 0, 0, 0), 10)); p.mouse_filter = Control.MOUSE_FILTER_STOP; return p
static func scroll(down := true) -> ScrollContainer: var s := ScrollContainer.new(); s.horizontal_scroll_mode = ScrollContainer.SCROLL_MODE_DISABLED if down else ScrollContainer.SCROLL_MODE_SHOW_NEVER; s.vertical_scroll_mode = ScrollContainer.SCROLL_MODE_SHOW_NEVER if down else ScrollContainer.SCROLL_MODE_DISABLED; s.scroll_deadzone = 10; return s
static func money(n: float) -> String:
	var s := str(int(round(n))); var o := ""
	for i in s.length(): o += s[i] + ("," if (s.length() - i - 1) % 3 == 0 and i < s.length() - 1 else "")
	return "$" + o
static func clear(n: Node) -> void:
	for c in n.get_children(): n.remove_child(c); c.queue_free()
