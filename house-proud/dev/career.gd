extends Node
var last := {}
# Scores every job for four players: one who does nothing, one with the wrong taste, the computer's own furnishing, and that with the wishes seen to. godot --headless --path . res://dev/career.tscn [-- job]
func _ready() -> void:
	var a := OS.get_cmdline_user_args(); var bad := 0; var t0 := Time.get_ticks_msec()
	var l: Array = Jobs.ALL.duplicate()
	if "made" in a:
		a = PackedStringArray(); l.clear(); Career.d = Career._blank(); for i in 40: l.append(Career.invent(i % 5))
	for j0 in l:
		if a.size() and j0.id != a[0]: continue
		var j: Dictionary = j0.duplicate(true); if not j.has("budget"): j.budget = Jobs.worth(j)
		var was := Jobs.start(j); var o := []; var other := "in" if "in" not in [j.style] + j.get("also", []) and j.style in ["cl", "sc", "cs", "ad", "co"] else "cl"
		var none := Score.rate(was, j, was); var h := was.duplicate(true); for r in j.scope: Auto.new(h, r, other, j.lux).furnish()
		var wrong := Score.rate(h, j, was); h = was.duplicate(true); for r in j.scope: Auto.new(h, r, j.style, j.lux).furnish()
		var plain := Score.rate(h, j, was); Pupil.help(h, j); last = h; var good := Score.rate(h, j, was)
		var show := func(q: Dictionary) -> String: return "%.1f (%s)" % [q.stars, " ".join(q.cats.map(func(c): return "%.1f" % c.s))]
		var miss: Array = j.needs.filter(func(w): return not Score.met(h, w, j)).map(func(w): return w[-1]); var ok: bool = none.stars < 1.0 and wrong.stars < good.stars - (0.4 if j.has("story") and a.size() == 0 and not j.id.begins_with("m") else 0.0) and good.stars >= 4.0 and miss.is_empty(); if not ok: bad += 1
		print("%s %-9s $%-7d none %.1f wrong %s plain %s good %s spent %d %s %s" % ["ok    " if ok else "FAILED", j.id, j.budget, none.stars, show.call(wrong), show.call(plain), show.call(good), good.cost, miss, good.cats.filter(func(c): return c.s < 3.5).map(func(c): return c.why)])
	print("jobs %d, %d failed, %d ms" % [Jobs.ALL.size(), bad, Time.get_ticks_msec() - t0]); 
	if a.size(): for r in Jobs.find(a[0]).scope: print(r, " ", Score.walks(last, r), " ", Score.finished(last, r))
	if a.size(): load("res://dev/homes.gd").new()._draw_plan(last, "/srv/build/plans/job.svg")
	get_tree().quit(1 if bad else 0)
