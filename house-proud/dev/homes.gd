extends Node3D
# Furnishes every client's house in some styles, counts what is in it, and draws plans. godot --headless --path . res://dev/homes.tscn -- outdir [plan style]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var worst := 0
	for key in Homes.PLANS.keys() + ["lake"]:
		if a.size() > 1 and key != a[1]: continue
		for style in ([a[2]] if a.size() > 2 else Auto.LOOK.keys()):
			var h := Homes.make(key); if key == "lake": h.items = []
			for r in h.storeys[0].rooms: Auto.new(h, r.id, style, 0.5).furnish()
			var n := {}; var hits := []
			for r in h.storeys[0].rooms: n[r.id] = h.items.filter(func(i): return i.get("room", "") == r.id and i.key != "downlight").size()
			var f: Array = h.items.filter(func(i): return i.pos[1] < 0.3 and not (Cat.items.has(i.key) and Cat.items[i.key].place == "rug") and i.key not in ["curtain", "b_mat", "k_wall"] and not i.key.begins_with("seat"))
			for i in f.size(): for j in i: if f[i].key != "mir" and f[i].room == f[j].room and minf(Auto.foot(f[i]).get_area(), Auto.foot(f[j]).get_area()) > 0.01 and Auto.foot(f[i]).grow(-0.04).intersects(Auto.foot(f[j]).grow(-0.04)): hits.append("%s/%s" % [f[i].key, f[j].key])
			worst += hits.size(); if style == "co" or hits: print(key, " ", style, " ", n, " ", hits)
			if a.size() and style == ("co" if a.size() < 3 else a[2]): _draw_plan(h, "%s/%s.svg" % [a[0], key])
	print("overlaps ", worst); get_tree().quit()
func _draw_plan(h: Dictionary, path: String) -> void:
	var s := ""; var st: Dictionary = h.storeys[0]
	for r in st.rooms:
		var o := House.outline(st, r); s += "<polygon fill='#eee' stroke='#333' stroke-width='.06' points='%s'/>" % " ".join(Array(o.poly).map(func(p): return "%.2f,%.2f" % [p.x, p.y]))
		for e in o.edges: for q in e.holes: var u: Vector2 = (e.b - e.a).normalized(); var x: float = q.rect.position.x; var p: Vector2 = e.a + u * x; var k: Vector2 = p + u * q.rect.size.x; s += "<line x1='%.2f' y1='%.2f' x2='%.2f' y2='%.2f' stroke='%s' stroke-width='.14'/>" % [p.x, p.y, k.x, k.y, "#c60" if q.o.type == "door" else "#39f"]
	for i in h.items: var b := Auto.foot(i); s += "<rect x='%.2f' y='%.2f' width='%.2f' height='%.2f' fill='%s' fill-opacity='.35' stroke='#000' stroke-width='.015'/><text x='%.2f' y='%.2f' font-size='.17'>%s</text>" % [b.position.x, b.position.y, b.size.x, b.size.y, "#c93" if Cat.items.has(i.key) and Cat.items[i.key].place == "rug" else "#286", b.position.x, b.get_center().y, i.key] if i.key not in ["downlight", "curtain"] else ""
	FileAccess.open(path, FileAccess.WRITE).store_string("<svg xmlns='http://www.w3.org/2000/svg' viewBox='-15.5 -4 34 13.5' width='1700' height='675'>%s</svg>" % s)
