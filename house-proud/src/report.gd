class_name Report
## Android remembers why it last closed the game. This asks it, and puts the answer in a few lines somebody can send.
const WHY := {1: "closed by itself", 2: "ended by a signal", 3: "the phone ran out of memory", 4: "a fault in the app", 5: "a fault deep in the app", 6: "it stopped answering", 7: "it could not start", 9: "it used too much", 10: "closed by you", 11: "stopped by you", 12: "something it needs was closed", 13: "other", 14: "frozen by the phone", 16: "updated"}
const BAD := [2, 3, 4, 5, 6, 7, 9]
static func last() -> Array: # [{why, at, bad, text, trace}], the newest first
	var o := []; if not OS.has_feature("android") or not Engine.has_singleton("AndroidRuntime"): return o
	var ctx = Engine.get_singleton("AndroidRuntime").getApplicationContext(); var am = ctx.getSystemService("activity") if ctx else null; if am == null: return o
	var l = am.getHistoricalProcessExitReasons("com.houseproud.game", 0, 5); if JavaClassWrapper.get_exception() or l == null: return o
	for i in int(l.size()):
		var e = l.get(i); if e == null: continue
		var r := int(e.getReason()); var d := {"why": r, "at": int(e.getTimestamp()) / 1000, "bad": r in BAD, "text": "%s (%d, %d). %s Memory %d MB" % [WHY.get(r, "unknown"), r, int(e.getStatus()), str(e.getDescription()), int(e.getPss()) / 1024], "trace": ""}
		if r == 5: d.trace = _trace(e)
		o.append(d); JavaClassWrapper.get_exception()
	return o
static func _trace(e) -> String:
	var s = e.getTraceInputStream(); if JavaClassWrapper.get_exception() or s == null: return ""
	var b = s.readAllBytes(); s.close(); if JavaClassWrapper.get_exception() or not b is PackedByteArray: return ""
	return words(b)
static func words(b: PackedByteArray) -> String: # the lines that say something, out of a file made for machines
	var o := []; var w := PackedByteArray()
	for c in b.slice(0, 400000):
		if c >= 32 and c < 127: w.append(c); continue
		if w.size() > 5: var t := w.get_string_from_ascii(); if (t.contains("FATAL") or t.contains("abort") or t.contains("SIG") or t.contains("libgodot") or t.contains("libglow") or t.contains("vulkan")) and not t in o: o.append(t.left(200))
		w = PackedByteArray()
		if o.size() >= 24: break
	return "\n".join(o)
static func _log() -> String: # the end of what the game itself wrote the time before
	if not DirAccess.dir_exists_absolute("user://logs"): return ""
	var l := Array(DirAccess.get_files_at("user://logs")).filter(func(n): return n.begins_with("godot2")); if l.is_empty(): return ""
	l.sort(); var s := FileAccess.get_file_as_string("user://logs/" + l[-1]).split("\n"); var o := []
	for x in s.slice(maxi(0, s.size() - 60)): if x.strip_edges(): o.append(clean(x.left(220)))
	return "\n".join(o.slice(-40))
static func clean(s: String) -> String: # nothing about the network, and no names
	var r := RegEx.create_from_string("\\b\\d{1,3}(\\.\\d{1,3}){3}\\b"); s = r.sub(s, "(address)", true); return s if not s.contains("PROBE") else ""
static func text(house := {}) -> String:
	var o := ["House Proud %s, %s, Android %s" % [ProjectSettings.get_setting("application/config/version"), OS.get_model_name(), OS.get_version()], "%s, %d threads" % [RenderingServer.get_video_adapter_name(), OS.get_processor_count()]]
	if house: o.append("House: %d floors, %d rooms, %d things" % [house.storeys.size(), House.rooms(house).size(), house.items.size()])
	for e in last(): o.append("%s  %s" % [Time.get_datetime_string_from_unix_time(e.at, true), e.text]); if e.trace: o.append(e.trace)
	var g := _log(); if g: o.append("The time before:\n" + g)
	return "\n".join(o)
## Did it close by a fault since somebody last looked?
static func crashed() -> bool:
	for e in last(): if e.bad: return e.at > int(Store.prefs.get("seen_crash", 0))
	return false
static func seen() -> void: Store.prefs["seen_crash"] = int(Time.get_unix_time_from_system()); Store.keep_prefs()
static func send(s: String) -> bool: # Android's own list of ways to send something
	if not OS.has_feature("android") or not Engine.has_singleton("AndroidRuntime"): return false
	var In = JavaClassWrapper.wrap("android.content.Intent"); if In == null: return false
	var i = In.Intent("android.intent.action.SEND"); if i == null: return false
	i.setType("text/plain"); i.putExtra("android.intent.extra.TEXT", s); i.putExtra("android.intent.extra.SUBJECT", "House Proud crash report")
	var c = In.createChooser(i, "Send the report"); Engine.get_singleton("AndroidRuntime").getActivity().startActivity(c); var e = JavaClassWrapper.get_exception(); if e: print("REPORT ", e.toString()); return false
	return true
