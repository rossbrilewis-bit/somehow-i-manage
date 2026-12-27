extends Node
# What the computer spends money on in a job. godot --headless --path . res://dev/bill.tscn -- omar kai
func _ready() -> void:
	for id in OS.get_cmdline_user_args():
		var j: Dictionary = Jobs.find(id).duplicate(true); var was := Jobs.start(j); var h := was.duplicate(true); for r in j.scope: Auto.new(h, r, j.style, j.lux).furnish()
		Pupil.help(h, j); print("== ", id, " budget ", j.get("budget", 0))
		for r in j.scope:
			var o := House.outline(House.floor_of(h, r), House.room(h, r)); var s := 0.0; var l := Score.inside(h, r).map(func(i): return [Score.price(i), i.key]); l.sort(); l.reverse(); for q in l: s += q[0]
			print("  %s %.0f m2: goods %d, surfaces %d: %s" % [r, House.area(o.poly), s, Score.spent(h, r, was) - s, " ".join(l.slice(0, 12).map(func(q): return "%s %d" % [q[1], q[0]]))])
	var by := {}; for k in Cat.items: var i: Dictionary = Cat.items[k]; by.get_or_add(i.kind, []).append(int(i.price))
	for k in by: by[k].sort(); print(k, " ", by[k].size(), ": ", by[k][0], " ", by[k][by[k].size() / 4], " ", by[k][by[k].size() / 2], " ", by[k][by[k].size() * 3 / 4], " ", by[k][-1])
	get_tree().quit()
