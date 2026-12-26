class_name Album
## Puts a picture in the phone's gallery. Godot's own way into Pictures is refused by Android 11 and later, so on a phone this asks Android itself.
const PLACE := "House Proud"
static func keep(im: Image, name: String) -> bool:
	DirAccess.make_dir_recursive_absolute("user://photos"); var mine := "user://photos/" + name; var data := im.save_jpg_to_buffer(0.95); var f := FileAccess.open(mine, FileAccess.WRITE)
	if not f: return false
	f.store_buffer(data); f.close()
	var ok := false
	if OS.has_feature("android"): ok = _phone(data, ProjectSettings.globalize_path(mine), name)
	else: var dir := OS.get_system_dir(OS.SYSTEM_DIR_PICTURES); dir = (dir if dir.length() > 3 else OS.get_user_data_dir() + "/gallery") + "/" + PLACE; ok = DirAccess.make_dir_recursive_absolute(dir) == OK and DirAccess.copy_absolute(mine, dir + "/" + name) == OK
	if ok: DirAccess.remove_absolute(mine) # one copy is enough
	return ok
static func _phone(data: PackedByteArray, mine: String, name: String) -> bool:
	if not Engine.has_singleton("AndroidRuntime"): print("ALBUM no way to reach Android"); return false
	var ctx = Engine.get_singleton("AndroidRuntime").getApplicationContext(); var File = JavaClassWrapper.wrap("java.io.File"); var dir := OS.get_system_dir(OS.SYSTEM_DIR_PICTURES) + "/" + PLACE; var path := dir + "/" + name
	if File: # Android 11 and later lets a game write its own pictures here
		File.File(dir).mkdirs(); _oops("folder"); var Out = JavaClassWrapper.wrap("java.io.FileOutputStream"); var o = Out.FileOutputStream(path) if Out else null; _oops("open")
		if o: o.write(data); _oops("write"); o.close(); _oops("close")
		var there = File.File(path)
		if there and int(there.length()) == data.size(): JavaClassWrapper.wrap("android.media.MediaScannerConnection").scanFile(ctx, PackedStringArray([path]), PackedStringArray(["image/jpeg"]), null); _oops("scan"); print("ALBUM written"); return true
	var Media = JavaClassWrapper.wrap("android.provider.MediaStore$Images$Media") # Android 10, or if that was refused
	var at = Media.insertImage(ctx.getContentResolver(), mine, name, PLACE) if Media and ctx else null; _oops("insert"); print("ALBUM inserted ", at); return at != null and str(at).length() > 4
static func _oops(where: String) -> void:
	var e = JavaClassWrapper.get_exception()
	if e: print("ALBUM %s: %s" % [where, e.toString()])
