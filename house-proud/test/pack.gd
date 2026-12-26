extends SceneTree
# Packs pictures the way a phone does and compares them with the originals. godot --headless --path . -s test/pack.gd
func _initialize() -> void:
	var cat = load("res://src/cat.gd").new(); root.add_child(cat); await process_frame; var bad := 0; cat.astc = true; cat.box = OS.get_user_data_dir() + "/packtest"
	for f in ["surf/greyoak_a.webp", "surf/greyoak_n.webp", "items/plant_palm_0_a.webp", "items/sofa_dune_0_r.webp", "land/queenstown_0_s.png"]:
		var p: String = "res://assets/" + f
		if not FileAccess.file_exists(p): print("no ", p); continue
		var t := Time.get_ticks_msec(); var im: Image = cat.make(p); var ms := Time.get_ticks_msec() - t; t = Time.get_ticks_msec(); var again: Image = cat.make(p); var ms2 := Time.get_ticks_msec() - t; var same := again.get_data() == im.get_data(); var o := Image.new(); var b := FileAccess.get_file_as_bytes(p)
		if p.ends_with("png"): o.load_png_from_buffer(b)
		else: o.load_webp_from_buffer(b)
		o.convert(Image.FORMAT_RGBA8); o.resize_to_po2(false, Image.INTERPOLATE_BILINEAR); var fmt := im.get_format(); im.decompress(); var e := 0.0; var n := 0
		for y in range(0, o.get_height(), 13):
			for x in range(0, o.get_width(), 13): var d := o.get_pixel(x, y) - im.get_pixel(x, y); e += d.r * d.r + d.g * d.g + d.b * d.b; n += 3
		var db := -10.0 * log(maxf(1e-9, e / n)) / log(10.0); var ok := fmt == Image.FORMAT_ASTC_4x4 and im.has_mipmaps() and db > 32.0 and same and im.get_size() == o.get_size()
		if not ok: bad += 1
		print("%s %s %dx%d packed in %d ms, read back in %d ms, %.1f dB" % ["ok    " if ok else "FAILED", f, o.get_width(), o.get_height(), ms, ms2, db])
	for f in DirAccess.get_files_at(cat.box): DirAccess.remove_absolute(cat.box + "/" + f)
	quit(1 if bad else 0)
