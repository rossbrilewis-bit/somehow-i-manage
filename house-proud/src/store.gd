extends Node
## Saved houses. Each write goes to a new file first, then takes the place of the old one, and the last good copy is kept beside it.
const DIR := "user://houses"
var prefs := {"quality": -1, "hints": {}, "sound": true, "last": ""}

func _init() -> void:
	DirAccess.make_dir_recursive_absolute(DIR); var p = _read("user://prefs.json")
	if p: prefs.merge(p, true)
func keep_prefs() -> void: _write("user://prefs.json", JSON.stringify(prefs))

static func _read(path: String) -> Variant:
	for p in [path, path + ".bak"]:
		if not FileAccess.file_exists(p): continue
		var j := JSON.new()
		if j.parse(FileAccess.get_file_as_string(p)) == OK and j.data is Dictionary: return j.data
	return null
static func _write(path: String, text: String) -> bool:
	var f := FileAccess.open(path + ".new", FileAccess.WRITE)
	if not f: return false
	f.store_string(text); f.flush(); var bad := f.get_error() != OK; f.close()
	if bad or FileAccess.get_file_as_string(path + ".new").length() != text.length(): return false
	if FileAccess.file_exists(path): var j := JSON.new(); if j.parse(FileAccess.get_file_as_string(path)) == OK: DirAccess.rename_absolute(path, path + ".bak") # only a good file may become the backup
	return DirAccess.rename_absolute(path + ".new", path) == OK

func save(h: Dictionary) -> bool: h.edited = int(Time.get_unix_time_from_system()); prefs.last = h.id; keep_prefs(); return _write("%s/%s.json" % [DIR, h.id], JSON.stringify(h))
func load_house(id: String) -> Dictionary: var d = _read("%s/%s.json" % [DIR, id]); return mend(d) if d else {}
func list() -> Array:
	var o := []; var seen := {}; Career.wake()
	for f in DirAccess.get_files_at(DIR):
		var id := f.get_slice(".", 0)
		if seen.has(id) or f.get_extension() not in ["json", "bak"]: continue
		seen[id] = true; var h := load_house(id)
		if h: o.append({"id": id, "name": h.name, "edited": h.edited, "location": h.location, "items": h.items.size(), "style": h.style, "job": h.has("duel") or h.has("brief") and Career.d.open.values().has(h.id)})
	o.sort_custom(func(a, b): return a.edited > b.edited); return o
func forget(id: String) -> void: # kept as .gone for a slip of the finger
	for e in [".json", ".json.bak"]: if FileAccess.file_exists("%s/%s%s" % [DIR, id, e]): DirAccess.rename_absolute("%s/%s%s" % [DIR, id, e], "%s/%s.gone" % [DIR, id])
	for e in [".jpg"]: if FileAccess.file_exists("%s/%s%s" % [DIR, id, e]): DirAccess.remove_absolute("%s/%s%s" % [DIR, id, e])

## Fills in anything an older version did not know about, and drops what cannot be shown. JSON turns every number into a decimal one.
static func mend(h: Dictionary) -> Dictionary:
	var b := House.blank()
	for k in b: if not h.has(k) or typeof(h[k]) != typeof(b[k]) and not (h[k] is float and b[k] is int): h[k] = b[k]
	if not h.id is String or h.id == "" or h.storeys.is_empty(): return {}
	var ok := []; var seen := {}
	for i in h.items: if i is Dictionary and i.has("key") and i.has("pos") and i.has("id") and not seen.has(i.id) and (Cat.items.has(i.key) or Craft.INFO.has(i.key)): seen[i.id] = true; ok.append(i)
	h.items = ok; h.v = House.V
	for st in h.storeys: # up to 0.1.36 a colour for one wall was kept under half the wall's name, and never shown
		var names: Array = st.walls.map(func(w): return w.id)
		for r in st.rooms: for k in r.finish.walls.keys(): if k != "all" and not k in names and names.any(func(n): return str(n).begins_with(k + ":")): r.finish.walls.erase(k)
	if not World.TOD.has(h.time): h.time = "day"
	if not Places.ALL.has(h.location): h.location = "queenstown"
	if h.sky not in Places.skies(h.location): h.sky = ""
	return h

## One file with every house in it, for a backup
func pack() -> String:
	var a := []
	for l in list(): a.append(load_house(l.id))
	return JSON.stringify({"app": "House Proud", "v": 1, "when": Time.get_datetime_string_from_system(), "houses": a, "career": Career.d})
func unpack(text: String) -> int: # how many came in; -1: not one of our files
	var j := JSON.new()
	if j.parse(text) != OK or not j.data is Dictionary: return -1
	var a: Array = j.data.houses if j.data.get("houses") is Array else [j.data] if j.data.has("storeys") else []; var n := 0
	for h in a:
		if not h is Dictionary or not h.has("storeys"): continue
		h = mend(h)
		if not h: continue
		if not str(h.id).is_valid_filename() or str(h.id).contains("."): continue
		if FileAccess.file_exists("%s/%s.json" % [DIR, h.id]) and JSON.stringify(load_house(h.id)) != JSON.stringify(h): h.id = "h%d_%d" % [int(Time.get_unix_time_from_system()), randi() % 100000]; h.name = str(h.name) + " (backup)"
		if _write("%s/%s.json" % [DIR, h.id], JSON.stringify(h)): n += 1
	if j.data.get("career") is Dictionary: Career.bring(j.data.career)
	return n if a.size() or j.data.has("career") else -1
