class_name Yard extends RefCounted
## Everything out of doors that is made to measure. A piece stands on the lawn or on a deck with its middle over its place. Heights are metres above what it stands on.
## place "yard". block: people walk round it. pit: a hole in the lawn. mats: what its parts can be made of. grow: price goes with its area.
const WOODS := ["deck", "deckdark", "decksilver", "deckcedar"]; const STONES := ["paving", "bluestone", "travertine", "brickpave", "concrete", "schist"]; const TILES := ["poolblue", "poolgreen", "poolsand", "poolwhite", "poolnight"]
const YES := {"yes": "Yes", "no": "No"}
const INFO := {
	"y_deck": {"name": "Deck", "kind": "ground", "price": 260, "grow": "area", "set": {"w": 4.0, "h": 0.28, "d": 3.0, "fin": {"f": "deck"}, "step": "front", "rail": "none", "lay": "x", "metal": "#2a2826"}, "lim": {"w": [1.0, 14.0], "h": [0.06, 1.4], "d": [1.0, 10.0]}, "mats": {"fin": WOODS}, "opts": {"step": ["Steps", {"none": "None", "front": "In front", "sides": "Left and right", "all": "All round"}], "rail": ["Railing", {"none": "None", "glass": "Glass", "wire": "Wires", "timber": "Timber"}], "lay": ["Boards", {"x": "Long ways", "z": "Across"}]}},
	"y_patio": {"name": "Patio", "kind": "ground", "price": 150, "grow": "area", "set": {"w": 4.0, "d": 4.0, "fin": {"f": "paving"}, "model": "square"}, "lim": {"w": [1.0, 14.0], "d": [1.0, 12.0]}, "mats": {"fin": STONES + ["pebble"]}, "opts": {"model": ["Shape", {"square": "Square", "round": "Round"}]}},
	"y_path": {"name": "Path", "kind": "ground", "price": 90, "grow": "area", "set": {"w": 5.0, "d": 1.1, "fin": {"f": "paving"}, "model": "slabs", "bend": "none"}, "lim": {"w": [1.0, 16.0], "d": [0.5, 3.0]}, "mats": {"fin": STONES + ["pebble"] + WOODS}, "opts": {"model": ["Laid as", {"slabs": "Stepping stones", "solid": "One surface"}], "bend": ["Bend", {"none": "Straight", "left": "Left", "right": "Right", "wave": "Winding"}]}},
	"y_lawn": {"name": "Mown lawn", "kind": "ground", "price": 14, "grow": "area", "set": {"w": 6.0, "d": 5.0, "model": "stripes"}, "lim": {"w": [1.5, 20.0], "d": [1.5, 16.0]}, "opts": {"model": ["Cut", {"stripes": "Stripes", "plain": "Plain"}]}},
	"y_wall": {"name": "Fence or garden wall", "kind": "fence", "price": 130, "grow": "w", "block": true, "set": {"w": 3.0, "h": 1.6, "model": "slats", "gate": "none", "fin": {"f": "deck"}, "metal": "#2a2826"}, "lim": {"w": [0.6, 14.0], "h": [0.4, 2.2]}, "mats": {"fin": WOODS + ["satin", "schist", "brickred", "render"]}, "opts": {"model": ["Style", {"slats": "Slats", "paling": "Palings", "picket": "Picket", "rail": "Post and rail", "glass": "Glass", "wire": "Wires", "wall": "Solid wall"}], "gate": ["Gap for a gate", {"none": "None", "left": "Left", "mid": "Middle", "right": "Right"}]}},
	"y_steps": {"name": "Garden steps", "kind": "ground", "price": 190, "grow": "w", "set": {"w": 1.6, "h": 0.45, "fin": {"f": "bluestone"}}, "lim": {"w": [0.8, 5.0], "h": [0.15, 1.4]}, "mats": {"fin": STONES + WOODS}},
	"y_hedge": {"name": "Hedge", "kind": "green", "price": 95, "grow": "w", "block": true, "set": {"w": 2.4, "h": 1.1, "d": 0.5, "model": "box"}, "lim": {"w": [0.4, 10.0], "h": [0.25, 3.0], "d": [0.25, 1.4]}},
	"y_bed": {"name": "Planting bed", "kind": "green", "price": 120, "grow": "area", "set": {"w": 2.6, "h": 0.12, "d": 1.0, "model": "cottage", "edge": "steel", "fin": {"f": "deck"}, "tint": "#7f95cf"}, "lim": {"w": [0.4, 10.0], "h": [0.0, 0.9], "d": [0.4, 4.0]}, "mats": {"fin": WOODS + ["schist", "brickred", "concrete"]}, "opts": {"edge": ["Edging", {"none": "None", "steel": "Steel", "timber": "Timber or stone"}]}},
	"y_tree": {"name": "Tree", "kind": "green", "price": 260, "grow": "h", "set": {"h": 4.2, "model": "pohutukawa", "tint": "#b5202c"}, "lim": {"h": [1.2, 9.0]}},
	"y_plant": {"name": "Plant", "kind": "green", "price": 32, "grow": "h", "set": {"h": 0.9, "model": "hydrangea", "tint": "#7f95cf"}, "lim": {"h": [0.15, 2.2]}},
	"y_pot": {"name": "Potted plant", "kind": "green", "price": 140, "grow": "w", "set": {"w": 0.5, "h": 0.5, "model": "ball", "pot": "round", "fin": {"f": "render", "c": "#8f8a80"}, "tint": "#7f95cf"}, "lim": {"w": [0.25, 1.2], "h": [0.2, 1.0]}, "mats": {"fin": ["render", "deck", "deckdark", "satin", "concrete", "terra"]}, "opts": {"pot": ["Pot", {"round": "Round", "square": "Square", "low": "Low bowl", "trough": "Trough"}]}},
	"y_pool": {"name": "Swimming pool", "kind": "water", "price": 9500, "grow": "pool", "pit": true, "lum": 900.0, "set": {"w": 7.0, "d": 3.2, "h": 0.0, "deep": 1.4, "model": "rect", "edge": "none", "step": "end", "fin": {"f": "poolblue"}, "top": {"f": "travertine"}}, "lim": {"w": [2.0, 16.0], "d": [1.6, 7.0], "h": [0.0, 0.9], "deep": [0.8, 2.0]}, "mats": {"fin": TILES, "top": STONES + ["deck", "decksilver"]}, "opts": {"model": ["Shape", {"rect": "Straight", "round": "Rounded"}], "edge": ["Infinity edge", {"none": "None", "back": "Far side", "ends": "One end"}], "step": ["Steps", {"end": "At one end", "corner": "In a corner", "none": "None"}]}},
	"y_spa": {"name": "Hot tub", "kind": "water", "price": 7200, "lum": 420.0, "block": true, "set": {"w": 2.0, "h": 0.85, "d": 2.0, "model": "square", "steam": "yes", "fin": {"f": "deckcedar"}, "tint": "#e9e7e1"}, "lim": {"w": [1.4, 3.0], "h": [0.3, 1.0], "d": [1.4, 3.0]}, "mats": {"fin": WOODS + ["satin", "schist", "concrete"]}, "opts": {"model": ["Shape", {"square": "Square", "round": "Round"}], "steam": ["Steam", YES]}},
	"y_sauna": {"name": "Sauna", "kind": "water", "price": 8900, "lum": 260.0, "block": true, "set": {"w": 2.2, "h": 2.2, "d": 2.2, "model": "barrel", "fin": {"f": "deckcedar"}}, "lim": {"w": [1.6, 3.4], "h": [2.0, 2.5], "d": [1.6, 3.6]}, "mats": {"fin": ["deckcedar", "deckdark", "deck", "decksilver"]}, "opts": {"model": ["Shape", {"barrel": "Barrel", "cabin": "Cabin"}]}},
	"y_shower": {"name": "Outdoor shower", "kind": "water", "price": 980, "set": {"w": 0.9, "h": 2.15, "fin": {"f": "deckcedar"}, "metal": "#2a2826"}, "lim": {"w": [0.7, 1.6], "h": [1.9, 2.3]}, "mats": {"fin": WOODS + ["schist", "render"]}},
	"y_fire": {"name": "Fire pit", "kind": "fire", "price": 890, "lum": 2600.0, "flame": true, "block": true, "set": {"w": 0.9, "h": 0.4, "model": "bowl", "fin": {"f": "concrete"}, "metal": "#3a3431"}, "lim": {"w": [0.6, 1.8], "h": [0.2, 0.7]}, "mats": {"fin": ["concrete", "schist", "brickred", "bluestone"]}, "opts": {"model": ["Style", {"bowl": "Steel bowl", "ring": "Stone ring", "table": "Fire table"}]}},
	"y_hearth": {"name": "Outdoor fireplace", "kind": "fire", "price": 4200, "lum": 3000.0, "flame": true, "block": true, "set": {"w": 1.8, "h": 2.6, "d": 0.75, "fin": {"f": "schist"}, "top": {"f": "bluestone"}}, "lim": {"w": [1.2, 3.6], "h": [1.4, 3.4], "d": [0.6, 1.0]}, "mats": {"fin": ["schist", "brickred", "render", "concrete"], "top": ["bluestone", "concrete", "travertine", "deck"]}},
	"y_cook": {"name": "Outdoor kitchen", "kind": "fire", "price": 2600, "grow": "w", "block": true, "set": {"w": 2.8, "h": 0.92, "d": 0.7, "oven": "no", "sink": "yes", "fin": {"f": "deckdark"}, "top": {"f": "concrete"}, "metal": "#8c8d8f"}, "lim": {"w": [1.4, 6.0], "h": [0.85, 1.0], "d": [0.6, 0.9]}, "mats": {"fin": WOODS + ["schist", "brickred", "render", "concrete"], "top": ["concrete", "terrazzo", "travertine", "bluestone", "top_granite", "top_steel"]}, "opts": {"oven": ["Pizza oven", YES], "sink": ["Sink", YES]}},
	"y_pergola": {"name": "Pergola", "kind": "shade", "price": 420, "grow": "area", "set": {"w": 4.0, "h": 2.5, "d": 3.2, "model": "slats", "vine": "no", "fin": {"f": "deckcedar"}, "tint": "#efe8da"}, "lim": {"w": [1.8, 8.0], "h": [2.1, 3.4], "d": [1.8, 6.0]}, "mats": {"fin": WOODS + ["satin"]}, "opts": {"model": ["Roof", {"slats": "Slats", "open": "Beams", "cloth": "Shade cloth", "louvre": "Louvres"}], "vine": ["Climbing plant", {"no": "None", "rose": "Roses", "wisteria": "Wisteria", "grape": "Grape vine"}]}},
	"y_brolly": {"name": "Parasol", "kind": "shade", "price": 360, "set": {"w": 2.8, "h": 2.5, "tint": "#efe8da", "fin": {"f": "deckcedar"}}, "lim": {"w": [1.8, 4.0], "h": [2.1, 3.0]}, "mats": {"fin": WOODS + ["satin"]}},
	"y_sail": {"name": "Shade sail", "kind": "shade", "price": 520, "grow": "area", "set": {"w": 4.0, "h": 2.7, "d": 3.4, "tint": "#d9cfbc", "metal": "#2a2826"}, "lim": {"w": [2.4, 7.0], "h": [2.3, 3.6], "d": [2.4, 7.0]}},
	"y_lounger": {"name": "Sun lounger", "kind": "rest", "price": 520, "sit": 0.98, "lie": true, "set": {"w": 0.68, "h": 0.34, "d": 2.0, "back": "up", "fin": {"f": "deckcedar"}, "tint": "#ece6da"}, "lim": {"w": [0.6, 1.6], "h": [0.25, 0.45], "d": [1.8, 2.2]}, "mats": {"fin": WOODS + ["satin"]}, "opts": {"back": ["Back", {"up": "Up", "half": "Half way", "flat": "Flat"}]}},
	"y_sofa": {"name": "Outdoor sofa", "kind": "rest", "price": 1250, "grow": "w", "sit": 1.14, "block": true, "set": {"w": 2.2, "h": 0.72, "d": 0.86, "corner": "none", "fin": {"f": "deckcedar"}, "tint": "#d9d4c8"}, "lim": {"w": [0.8, 4.0], "h": [0.6, 0.85], "d": [0.75, 1.0]}, "mats": {"fin": WOODS + ["satin"]}, "opts": {"corner": ["Corner", {"none": "Straight", "left": "Left", "right": "Right"}]}},
	"y_table": {"name": "Outdoor dining set", "kind": "rest", "price": 1650, "grow": "w", "sit": 1.2, "block": true, "set": {"w": 2.2, "h": 0.74, "d": 0.95, "model": "chairs", "fin": {"f": "deckcedar"}, "tint": "#ece6da", "metal": "#2a2826"}, "lim": {"w": [0.8, 3.6], "h": [0.7, 0.78], "d": [0.7, 1.3]}, "mats": {"fin": WOODS}, "opts": {"model": ["Seats", {"chairs": "Chairs", "bench": "Benches", "none": "Only the table"}]}},
	"y_low": {"name": "Outdoor low table", "kind": "rest", "price": 380, "set": {"w": 1.1, "h": 0.32, "d": 0.65, "model": "slats", "fin": {"f": "deckcedar"}}, "lim": {"w": [0.4, 1.8], "h": [0.25, 0.5], "d": [0.4, 1.2]}, "mats": {"fin": WOODS + ["concrete", "terrazzo"]}, "opts": {"model": ["Style", {"slats": "Slats", "block": "Solid block", "drum": "Drum"}]}},
	"y_bench": {"name": "Garden bench", "kind": "rest", "price": 420, "sit": 1.18, "block": true, "set": {"w": 1.6, "h": 0.45, "d": 0.5, "back": "yes", "fin": {"f": "deck"}}, "lim": {"w": [0.6, 4.0], "h": [0.4, 0.5], "d": [0.35, 0.6]}, "mats": {"fin": WOODS + ["satin", "concrete"]}, "opts": {"back": ["Back", YES]}},
	"y_egg": {"name": "Hanging chair", "kind": "rest", "price": 690, "sit": 1.12, "block": true, "set": {"h": 1.95, "tint": "#ece6da", "metal": "#2a2826"}, "lim": {"h": [1.8, 2.1]}},
	"y_hammock": {"name": "Hammock", "kind": "rest", "price": 340, "sit": 0.9, "lie": true, "set": {"w": 3.2, "h": 1.2, "tint": "#d8c7a4", "fin": {"f": "deckcedar"}}, "lim": {"w": [2.8, 4.0], "h": [1.0, 1.4]}, "mats": {"fin": WOODS}},
	"y_bollard": {"name": "Path lights", "kind": "glow", "price": 95, "lum": 700.0, "down": true, "set": {"w": 0.1, "h": 0.6, "metal": "#2a2826"}, "lim": {"w": [0.1, 12.0], "h": [0.25, 1.1]}},
	"y_spot": {"name": "Garden spotlight", "kind": "glow", "price": 85, "lum": 1050.0, "set": {"metal": "#2a2826"}},
	"y_string": {"name": "String lights", "kind": "glow", "price": 160, "lum": 260.0, "set": {"w": 5.0, "h": 2.6, "metal": "#2a2826"}, "lim": {"w": [2.0, 10.0], "h": [2.1, 3.4]}},
	"y_lantern": {"name": "Lantern", "kind": "glow", "price": 90, "lum": 650.0, "set": {"h": 0.45, "metal": "#2a2826"}, "lim": {"h": [0.25, 0.9]}},
	"y_font": {"name": "Water feature", "kind": "water", "price": 760, "block": true, "set": {"w": 0.9, "h": 0.7, "model": "bowl", "fin": {"f": "concrete"}}, "lim": {"w": [0.5, 2.4], "h": [0.3, 1.4]}, "mats": {"fin": ["concrete", "bluestone", "schist", "render"]}, "opts": {"model": ["Style", {"bowl": "Bowl", "wall": "Water wall"}]}},
	"y_rocks": {"name": "Boulders", "kind": "green", "price": 180, "set": {"w": 1.2, "h": 0.55, "fin": {"f": "render", "c": "#8a867c"}}, "lim": {"w": [0.4, 3.0], "h": [0.2, 1.4]}, "mats": {"fin": ["render", "concrete"]}}}
const KINDS := {"ground": ["Decks and paving", "grid-2x2"], "green": ["Planting", "flower-2"], "fence": ["Fences and walls", "fence"], "water": ["Pools and spas", "waves"], "fire": ["Fire and cooking", "flame"], "shade": ["Shade", "umbrella"], "rest": ["Outdoor furniture", "armchair"], "glow": ["Garden lights", "lamp"]}
## Kinds that have a tile of their own in the catalogue, as key~kind: what they are called and how they differ from the plain one
const KIN := {
	"y_pool": {"": ["Swimming pool", {}], "lap": ["Lap pool", {"w": 13.0, "d": 2.5, "deep": 1.3}], "infinity": ["Infinity pool", {"w": 9.0, "d": 3.8, "edge": "back"}], "plunge": ["Plunge pool", {"w": 3.0, "d": 2.2, "deep": 1.3, "step": "corner"}], "round": ["Round pool", {"w": 4.6, "d": 4.6, "model": "round", "step": "none"}]},
	"y_spa": {"": ["Hot tub", {}], "round": ["Cedar tub", {"model": "round", "w": 1.9, "d": 1.9, "h": 0.95}]}, "y_sauna": {"": ["Barrel sauna", {}], "cabin": ["Sauna cabin", {"model": "cabin", "w": 2.6, "d": 2.2}]},
	"y_fire": {"": ["Fire bowl", {}], "ring": ["Stone fire pit", {"model": "ring", "w": 1.2, "fin": {"f": "schist"}}], "table": ["Fire table", {"model": "table", "w": 1.4}]},
	"y_patio": {"": ["Patio", {}], "round": ["Round patio", {"model": "round"}], "brick": ["Brick terrace", {"fin": {"f": "brickpave"}}], "gravel": ["Gravel court", {"fin": {"f": "pebble"}}]},
	"y_wall": {"": ["Slat screen", {}], "paling": ["Paling fence", {"model": "paling", "h": 1.8}], "picket": ["Picket fence", {"model": "picket", "h": 1.0, "fin": {"f": "satin", "c": "#f1efe8"}}], "rail": ["Post and rail", {"model": "rail", "h": 1.2, "fin": {"f": "decksilver"}}], "glass": ["Glass pool fence", {"model": "glass", "h": 1.2}], "wire": ["Wire balustrade", {"model": "wire", "h": 1.0}], "wall": ["Stone wall", {"model": "wall", "h": 0.9, "fin": {"f": "schist"}}]},
	"y_pot": {"": ["Topiary in a pot", {}], "lavender": ["Lavender in a pot", {"model": "lavender", "fin": {"f": "terra"}}], "flax": ["Flax in a pot", {"model": "flax", "w": 0.6, "h": 0.6, "pot": "square"}], "succulent": ["Succulent bowl", {"model": "succulent", "pot": "low", "w": 0.6, "h": 0.25}]}}
static func kin(key: String) -> Dictionary: # {kind: [name, what differs]}
	var o := {}
	match key:
		"y_plant": for q in Flora.PLANTS: o[q] = [Flora.PLANTS[q][0], {"model": q, "h": Flora.PLANTS[q][1]}]
		"y_tree": for q in Flora.TREES: o[q] = [Flora.TREES[q][0], {"model": q, "h": Flora.TREES[q][1]}]
		"y_hedge": for q in Flora.HEDGES: o[q] = [Flora.HEDGES[q][0].get_slice(" (", 0) + " hedge", {"model": q}]
		"y_bed": for q in Flora.BEDS: o[q] = [Flora.BEDS[q][0], {"model": q}]
		_: o = KIN.get(key, {})
	return o
## What a key from the catalogue, plain or with a kind, puts into a new piece
static func fresh(key: String) -> Dictionary:
	var k := key.get_slice("~", 0); var o := {"key": k}; if not Craft.INFO.has(k): return o
	o.merge(Craft.INFO[k].set.duplicate(true)); var q: Dictionary = kin(k); var how := key.get_slice("~", 1) if "~" in key else ""; if q.has(how): o.merge(q[how][1].duplicate(true), true)
	return o
static func all() -> Dictionary: # filled in: what every one of them has
	var o := INFO.duplicate(true)
	for k in o:
		o[k].place = "yard"; o[k].icon = KINDS[o[k].kind][1]; var m := {}
		match k:
			"y_plant", "y_pot": for q in Flora.PLANTS: m[q] = Flora.PLANTS[q][0]
			"y_tree": for q in Flora.TREES: m[q] = Flora.TREES[q][0]
			"y_hedge": for q in Flora.HEDGES: m[q] = Flora.HEDGES[q][0]
			"y_bed": for q in Flora.BEDS: m[q] = Flora.BEDS[q][0]
		if m: var was: Dictionary = o[k].get("opts", {}); o[k].opts = {"model": ["Plants" if k in ["y_bed", "y_pot"] else "Kind", m]}; o[k].opts.merge(was)
	return o
static func price(it: Dictionary) -> float:
	var i: Dictionary = Craft.INFO[it.key]; var s: Dictionary = i.set; var w := float(it.get("w", s.get("w", 1.0))); var d := float(it.get("d", s.get("d", 1.0))); var h := float(it.get("h", s.get("h", 1.0)))
	match i.get("grow", ""):
		"area": return i.price * w * d * (1.0 + (0.5 * h if it.key == "y_deck" else 0.0))
		"w": return i.price * w * (0.5 + 0.5 * h / float(s.get("h", 1.0)))
		"h": return i.price * pow(h / float(s.h), 1.4)
		"pool": return i.price + 620.0 * w * d + (4500.0 if it.get("edge", "none") != "none" else 0.0)
	return i.price * (0.4 + 0.6 * w / float(s.get("w", 1.0)))

const ONE := Transform3D.IDENTITY
var s := {}; var it := {}; var w := 1.0; var h := 1.0; var d := 1.0; var fl: Flora; var extra := [] ## extra: finished parts that no light is worked out for
func b(k: String) -> Buf:
	if not s.has(k): s[k] = Buf.new()
	return s[k]
func bx(k: String, x0: float, y0: float, z0: float, x1: float, y1: float, z1: float, f := ONE, most := 0.35) -> void: b(k).box(f, Vector3(x0, y0, z0), Vector3(x1, y1, z1), "xXyYzZ", most)
func plank(k: String, x0: float, y0: float, z0: float, x1: float, y1: float, z1: float, f := ONE, most := 0.35) -> void: # grain along the longest side
	var q := b(k); var from := q.uv.size(); q.box(f, Vector3(x0, y0, z0), Vector3(x1, y1, z1), "xXyYzZ", most); var l := Vector3(x1 - x0, y1 - y0, z1 - z0); var off := Vector2(q.p.size() * 0.137, q.p.size() * 0.311)
	var inv := f.affine_inverse()
	for i in range(from, q.uv.size()):
		var p := inv * q.p[i]; var n := (inv.basis * q.n[i]).abs(); var ax := l.max_axis_index(); var along: float = p[ax]; var u := 0.0
		for a in 3: if a != ax and n[a] < 0.5: u += p[a]
		q.uv[i] = Vector2(u, along) + off
static func craft(item: Dictionary, holes := []) -> Array: var y := Yard.new(); return y._all(item, holes)
func _all(item: Dictionary, holes: Array) -> Array:
	it = item; w = float(it.get("w", 0.6)); h = float(it.get("h", 0.85)); d = float(it.get("d", 0.6)); fl = Flora.make(hash(str(it.get("id", "x"))) % 9999 + 7)
	match it.key:
		"y_deck": _deck(holes)
		"y_patio": _patio(holes)
		"y_path": _path()
		"y_lawn": _lawn(holes)
		"y_wall": _wall()
		"y_steps": _steps(-w * 0.5, w * 0.5, h, 0.0, ONE, "fin")
		"y_hedge": fl.hedge(it.model, w, h, d); bx("leafy", -w * 0.5 + 0.08, 0.0, -d * 0.5 + 0.08, w * 0.5 - 0.08, h - 0.09, d * 0.5 - 0.08, ONE, 0.4)
		"y_bed": _bed()
		"y_tree": fl.tree(it.model, h, it.tint if it.model in ["pohutukawa", "kowhai", "magnolia", "maple", "lemon"] and it.tint != INFO.y_tree.set.tint else "")
		"y_plant": fl.plant(it.model, h, it.tint if it.tint != INFO.y_plant.set.tint else "")
		"y_pot": _pot()
		"y_pool": _pool()
		"y_spa": _spa()
		"y_sauna": _sauna()
		"y_shower": _shower()
		"y_fire": _fire()
		"y_hearth": _hearth()
		"y_cook": _cook()
		"y_pergola": _pergola()
		"y_brolly": _brolly()
		"y_sail": _sail()
		"y_lounger": _lounger()
		"y_sofa": _sofa()
		"y_table": _table()
		"y_low": _low()
		"y_bench": _bench()
		"y_egg": _egg()
		"y_hammock": _hammock()
		"y_bollard", "y_spot", "y_string", "y_lantern": _lights()
		"y_font": _font()
		"y_rocks": _rocks()
	var m: String = it.get("metal", "#2a2826"); var tone := {"f": "metal", "c": m} if Color(m).get_luminance() < 0.75 else {"f": "satin", "c": m}; var fins := {"fin": it.get("fin", {"f": "deck"}), "top": it.get("top", {"f": "concrete"}), "metal": tone, "dark": {"f": "paint", "c": "#161413"}, "steel": {"f": "metal", "c": "#8c8d8f"}, "leafy": {"f": "paint", "c": "#1a2210"}, "soil": {"f": "soil"}, "shell": {"f": "glaze", "c": it.get("tint", "#e9e7e1")}, "tile": {"f": "poolblue"}, "edge": {"f": "glaze", "c": "#b9d6ca"}, "globe": {"f": "satin", "c": "#fff4df"}, "logs": {"f": "deckdark"}, "wicker": {"f": "sisal", "c": "#a58a62"}, "ember": {"f": "paint", "c": "#1c1512"}}
	var o := []
	for k in s:
		var q: Buf = s[k]
		if q.empty(): continue
		match k:
			"see": o.append({"mesh": q.mesh(), "mat": Shell.glass_mat(), "see": true, "buf": q})
			"cloth": o.append(Craft._pack(q, Cat.cloth(it.tint), Color(it.tint)))
			"grass": o.append(Craft._pack(q, _grass(), Cat.average({"f": "grass"})))
			_: o.append(Craft._pack(q, Cat.surface(fins[k]), Cat.average(fins[k])).merged({"k": k, "glow": k == "globe"}))
	if fl.P.size(): o.append(fl.done())
	o.append_array(extra); return o
static var lawns := [] ## materials the world has to light, with the lawn
static func _grass() -> ShaderMaterial:
	if lawns.is_empty(): var m := ShaderMaterial.new(); m.shader = load("res://src/fx/mown.gdshader"); m.set_shader_parameter("lawn", Cat.pic("res://assets/surf/lawn_a.webp")); lawns.append(m)
	return lawns[0]

# ---- on the ground
const RISE := 0.17; const GO := 0.32
func _steps(x0: float, x1: float, high: float, z: float, f: Transform3D, k: String) -> void: # from the edge at z outwards (+z), down to the ground
	var n := maxi(1, ceili(high / RISE) - 1); var r := high / (n + 1)
	for i in n: bx(k, x0, 0.0, z + GO * i, x1, r * (n - i), z + GO * (i + 1), f)
static func stairs(high: float) -> int: return maxi(1, ceili(high / RISE) - 1)
func _deck(holes: Array) -> void:
	var x := w * 0.5; var z := d * 0.5; var f := b("fin"); var cut := []; for r: Rect2 in holes: cut.append(Rect2(r.position + Vector2(x, z), r.size))
	var stops := []; var stopz := []; for r in cut: stops.append_array([r.position.x, r.end.x]); stopz.append_array([r.position.y, r.end.y])
	f.sheet(Vector3(-x, h, z), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w, stops, 0.3), Buf.lines(0, d, stopz.map(func(v): return d - v), 0.3), cut.map(func(r): return Rect2(r.position.x, d - r.end.y, r.size.x, r.size.y)))
	if it.lay == "x": for i in f.uv.size(): f.uv[i] = Vector2(f.uv[i].y, f.uv[i].x)
	for e in [[-x, x, z, 0], [-x, x, z, 2], [-z, z, x, 1], [-z, z, x, 3]]: plank("fin", e[0] - 0.02, maxf(0.0, h - 0.24), e[2] - 0.001, e[1] + 0.02, h - 0.004, e[2] + 0.022, Transform3D(Basis(Vector3.UP, PI * 0.5 * e[3]), Vector3.ZERO))
	if h > 0.26: for e in [[x - 0.05, z - 0.05]]: bx("dark", -e[0], 0.0, -e[1], e[0], h - 0.24, e[1])
	for r in cut: for q in [[r.position.x - x, r.position.y - z, r.end.x - x, r.position.y - z + 0.02], [r.position.x - x, r.end.y - z - 0.02, r.end.x - x, r.end.y - z], [r.position.x - x, r.position.y - z, r.position.x - x + 0.02, r.end.y - z], [r.end.x - x - 0.02, r.position.y - z, r.end.x - x, r.end.y - z]]: plank("fin", q[0], h - 0.14, q[1], q[2], h - 0.002, q[3])
	var open := {"none": [], "front": [0], "sides": [1, 3], "all": [0, 1, 2, 3]}
	if h > 0.2: for q in open[it.step]: var half: float = x if q % 2 == 0 else z; _steps(-half, half, h, z if q % 2 == 0 else x, Transform3D(Basis(Vector3.UP, PI * 0.5 * q), Vector3.ZERO), "fin")
	if it.rail == "none": return
	for q in 4:
		if q in open[it.step] and h > 0.2: continue
		var half: float = x if q % 2 == 0 else z; _railing(Transform3D(Basis(Vector3.UP, PI * 0.5 * q), Vector3(0, h, 0)) * Transform3D(Basis.IDENTITY, Vector3(0, 0, (z if q % 2 == 0 else x) - 0.06)), half * 2.0 - 0.04, 1.0, it.rail)
func _railing(f: Transform3D, long: float, tall: float, kind: String) -> void:
	var n := maxi(1, roundi(long / 1.5)); var each := long / n
	for i in n + 1:
		var x := -long * 0.5 + each * i
		if kind == "glass": bx("metal", x - 0.02, 0, -0.025, x + 0.02, 0.09, 0.025, f)
		else: bx("metal" if kind == "wire" else "fin", x - 0.025, 0, -0.025, x + 0.025, tall, 0.025, f)
		if i == n: continue
		match kind:
			"glass":
				_pane(f, Rect2(x + 0.02, 0.05, each - 0.04, tall - 0.05)) # the polished edges are pale green, and what one sees of a sheet of glass
				for e in [[x + 0.02, 0.05, x + 0.032, tall], [x + each - 0.032, 0.05, x + each - 0.02, tall], [x + 0.032, 0.05, x + each - 0.032, 0.062]]: bx("edge", e[0], e[1], -0.006, e[2], e[3], 0.006, f)
			"wire": for q in 8: bx("metal", x, 0.10 + q * 0.108, -0.003, x + each, 0.106 + q * 0.108, 0.003, f, 0.8)
			"timber":
				plank("fin", x, 0.08, -0.02, x + each, 0.13, 0.02, f)
				for q in int(each / 0.115): plank("fin", x + 0.06 + q * 0.115, 0.13, -0.011, x + 0.10 + q * 0.115, tall - 0.04, 0.011, f, 0.6)
	if kind != "glass": plank("fin" if kind == "timber" else "metal", -long * 0.5 - 0.03, tall - 0.04, -0.045, long * 0.5 + 0.03, tall, 0.045, f)
	else: bx("metal", -long * 0.5, tall, -0.018, long * 0.5, tall + 0.022, 0.018, f)
func _pane(f: Transform3D, r: Rect2) -> void: var q := b("see"); q.sheet(f * Vector3(r.position.x, r.position.y, 0), f.basis.x, f.basis.y, Buf.lines(0, r.size.x, [], 3.0), Buf.lines(0, r.size.y, [], 3.0))
func _patio(holes: Array) -> void:
	var f := b("fin"); var x := w * 0.5; var z := d * 0.5; var y := 0.035
	if it.model == "round":
		var o := f.p.size(); var n := 40; f.point(Vector3(0, y, 0), Vector3.UP, Vector2.ZERO)
		for ring in range(1, 7): for i in n + 1: var g := TAU * i / n; var p := Vector3(cos(g) * x, 0, sin(g) * z) * ring / 6.0; f.point(Vector3(p.x, y, p.z), Vector3.UP, Vector2(p.x, p.z))
		for i in n: f.i.append_array([o, o + 2 + i, o + 1 + i])
		for ring in 5: for i in n: var a := o + 1 + ring * (n + 1) + i; f.quad(a, a + 1, a + n + 2, a + n + 1)
		for i in n + 1: var g := TAU * i / n; var m := Vector3(cos(g), 0, sin(g)); f.point(Vector3(cos(g) * x, y, sin(g) * z), m, Vector2(g * x, 0)); f.point(Vector3(cos(g) * x, -0.03, sin(g) * z), m, Vector2(g * x, 0.06))
		var e := f.p.size() - (n + 1) * 2; for i in n: f.quad(e + i * 2, e + i * 2 + 2, e + i * 2 + 3, e + i * 2 + 1)
		return
	var cut := holes.map(func(r): return Rect2(r.position.x + x, z - r.end.y, r.size.x, r.size.y)); var sx := []; var sz := []; for r in cut: sx.append_array([r.position.x, r.end.x]); sz.append_array([r.position.y, r.end.y])
	f.sheet(Vector3(-x, y, z), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w, sx, 0.4), Buf.lines(0, d, sz, 0.4), cut); f.box(ONE, Vector3(-x, -0.03, -z), Vector3(x, y - 0.0005, z), "xXzZ", 0.5)
func _curve(t: float) -> Vector2: # where a path runs: x along, z sideways
	var x := (t - 0.5) * w
	match it.bend:
		"left": return Vector2(x, -w * 0.30 * t * t)
		"right": return Vector2(x, w * 0.30 * t * t)
		"wave": return Vector2(x, sin(t * TAU) * w * 0.10)
	return Vector2(x, 0)
func _path() -> void:
	var f := b("fin"); var n := maxi(4, int(w / 0.3)); var y := 0.03
	if it.model == "slabs":
		var each := 0.62; var m := maxi(1, int(w / each))
		for i in m:
			var t := (i + 0.5) / m; var p := _curve(t); var q := _curve(minf(1.0, t + 0.02)) - _curve(maxf(0.0, t - 0.02)); var g := -atan2(q.y, q.x) + fl.r(-0.02, 0.02); f.box(Transform3D(Basis(Vector3.UP, g), Vector3(p.x, 0, p.y)), Vector3(-0.225, -0.03, -d * 0.5), Vector3(0.225, y, d * 0.5), "xXYzZ", 0.3)
		return
	var o := f.p.size(); var far := 0.0
	for i in n + 1:
		var t := float(i) / n; var p := _curve(t); var q := (_curve(minf(1.0, t + 0.01)) - _curve(maxf(0.0, t - 0.01))).normalized(); var u := Vector2(-q.y, q.x)
		if i: far += p.distance_to(_curve(float(i - 1) / n))
		for k in 6: var v := (k - 2.5) / 2.5; var e := absf(v) > 0.99; var a := p + u * d * 0.5 * v; f.point(Vector3(a.x, y, a.y), Vector3.UP, Vector2(d * 0.5 * v, far)); f.p[-1].y = y if not e else -0.02
	for i in n: for k in 5: var a := o + i * 6 + k; f.quad(a, a + 1, a + 7, a + 6)
func _lawn(holes: Array) -> void:
	var g := b("grass"); var cut := holes.map(func(r): return Rect2(r.position.x + w * 0.5, d * 0.5 - r.end.y, r.size.x, r.size.y)); g.sheet(Vector3(-w * 0.5, 0.012, d * 0.5), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w, [], 0.6), Buf.lines(0, d, [], 0.6), cut)
	for i in g.uv.size(): g.uv[i] = Vector2((g.p[i].x + w * 0.5) / 0.55 if it.model == "stripes" else 0.25, 0.0)
	for i in g.p.size(): var e := minf(w * 0.5 - absf(g.p[i].x), d * 0.5 - absf(g.p[i].z)); g.uv[i].y = e

# ---- fences and walls
func _wall() -> void:
	var gap := 1.0; var spans := [[-w * 0.5, w * 0.5]]
	if w > 1.7: match it.gate:
		"left": spans = [[-w * 0.5 + gap, w * 0.5]]
		"right": spans = [[-w * 0.5, w * 0.5 - gap]]
		"mid": spans = [[-w * 0.5, -gap * 0.5], [gap * 0.5, w * 0.5]]
	var solid: bool = it.model == "wall" or it.fin.f in ["schist", "brickred", "render"] and it.model in ["slats", "paling"]
	for sp in spans:
		var long: float = sp[1] - sp[0]; var f := Transform3D(Basis.IDENTITY, Vector3((sp[0] + sp[1]) * 0.5, 0, 0)); var n := maxi(1, roundi(long / 1.8)); var each := long / n
		if solid: bx("fin", -long * 0.5, 0, -0.11, long * 0.5, h - 0.05, 0.11, f); bx("fin", -long * 0.5 - 0.02, h - 0.05, -0.14, long * 0.5 + 0.02, h, 0.14, f); continue
		if it.model in ["glass", "wire"]: _railing(f, long, h - 0.02, it.model); continue
		for i in n + 1: var x := -long * 0.5 + each * i; plank("fin", x - 0.045, 0, -0.045, x + 0.045, h + (0.03 if it.model != "slats" else 0.0), 0.045, f)
		match it.model:
			"slats": for q in int((h - 0.06) / 0.105): plank("fin", -long * 0.5, 0.06 + q * 0.105, 0.045, long * 0.5, 0.145 + q * 0.105, 0.063, f, 0.5)
			"rail": for q in 3: plank("fin", -long * 0.5, h * (0.22 + 0.32 * q), -0.02, long * 0.5, h * (0.22 + 0.32 * q) + 0.12, 0.02, f, 0.5)
			_:
				for y in [h * 0.2, h * 0.78]: plank("fin", -long * 0.5, y, -0.02, long * 0.5, y + 0.09, 0.02, f, 0.6)
				var step := 0.102 if it.model == "paling" else 0.135; var wide := 0.098 if it.model == "paling" else 0.07; var m := int(long / step)
				for q in m: var x := -long * 0.5 + (long - (m - 1) * step) * 0.5 + q * step; plank("fin", x - wide * 0.5, 0.03, 0.02, x + wide * 0.5, h - (0.0 if it.model == "paling" else 0.035), 0.038, f, 0.6); if it.model == "picket": plank("fin", x - wide * 0.25, h - 0.035, 0.02, x + wide * 0.25, h, 0.038, f, 0.6)

# ---- planting
func _bed() -> void:
	var x := w * 0.5; var z := d * 0.5; var t := 0.006 if it.edge == "steel" else 0.05; var top := maxf(h, 0.03); var k := "metal" if it.edge == "steel" else "fin"
	b("soil").sheet(Vector3(-x + 0.001, top - (0.02 if it.edge != "none" else 0.0), z - 0.001), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w - 0.002, [], 0.35), Buf.lines(0, d - 0.002, [], 0.35))
	if it.edge != "none": plank(k, -x, -0.02, z - t, x, top + 0.03, z); plank(k, -x, -0.02, -z, x, top + 0.03, -z + t); plank(k, -x, -0.02, -z + t, -x + t, top + 0.03, z - t); plank(k, x - t, -0.02, -z + t, x, top + 0.03, z - t)
	elif h > 0.03: b("soil").box(ONE, Vector3(-x, 0, -z), Vector3(x, top - 0.001, z), "xXzZ", 0.4)
	fl.bed(it.model, w, d, it.tint); _raise(fl, top - 0.03)
static func _raise(f: Flora, y: float) -> void: for i in f.P.size(): f.P[i].y += y
func _pot() -> void:
	var r := w * 0.5; var ph := h; var f := b("fin"); var soil := b("soil")
	match it.pot:
		"square": bx("fin", -r, 0, -r, r, ph, -r + 0.03); bx("fin", -r, 0, r - 0.03, r, ph, r); bx("fin", -r, 0, -r + 0.03, -r + 0.03, ph, r - 0.03); bx("fin", r - 0.03, 0, -r + 0.03, r, ph, r - 0.03); soil.sheet(Vector3(-r + 0.03, ph - 0.05, r - 0.03), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w - 0.06, [], 0.2), Buf.lines(0, w - 0.06, [], 0.2))
		"trough": var z := r * 0.42; bx("fin", -r, 0, -z, r, ph, -z + 0.03); bx("fin", -r, 0, z - 0.03, r, ph, z); bx("fin", -r, 0, -z + 0.03, -r + 0.03, ph, z - 0.03); bx("fin", r - 0.03, 0, -z + 0.03, r, ph, z - 0.03); soil.sheet(Vector3(-r + 0.03, ph - 0.05, z - 0.03), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w - 0.06, [], 0.2), Buf.lines(0, z * 2 - 0.06, [], 0.2))
		_: # turned on a wheel
			var low: bool = it.pot == "low"; if low: ph = minf(h, w * 0.42)
			f.lathe(ONE, [Vector2(0.001, 0), Vector2(r * (0.45 if low else 0.66), 0), Vector2(r * (0.85 if low else 0.86), ph * 0.5), Vector2(r, ph - 0.03), Vector2(r, ph), Vector2(r - 0.03, ph), Vector2(r - 0.035, ph - 0.06)], 28, true); soil.lathe(ONE, [Vector2(r - 0.034, ph - 0.05), Vector2(0.001, ph - 0.045)], 20)
	var tall: float = Flora.PLANTS[it.model][1]; var ht := minf(tall, w * {"ball": 1.05, "cone": 2.5, "succulent": 0.5, "flax": 2.4, "canna": 2.6, "grass": 2.0}.get(it.model, 1.35)); var tint: String = it.tint if it.tint != INFO.y_pot.set.tint else ""
	if it.pot == "trough": var n := maxi(2, roundi(w / 0.32)); ht = minf(ht, 0.6); fl.k = 0.5; for i in n: fl.xf = Transform3D(Basis(Vector3.UP, i * 1.7), Vector3(((i + 0.5) / n - 0.5) * (w - 0.12), 0, 0)); fl.plant(it.model, ht, tint)
	else: fl.plant(it.model, ht, tint)
	_raise(fl, ph - 0.05)
func _rocks() -> void:
	var f := b("fin"); var n := 1 if w < 0.7 else 3
	for i in n:
		var c := Vector3(0 if i == 0 else (w * (0.36 if i == 1 else -0.33)), 0, 0 if i == 0 else fl.r(0.05, 0.18) * w); var q := Vector3(w * 0.36, h, w * 0.29) * (1.0 if i == 0 else fl.r(0.38, 0.55)); var o := f.p.size(); var no := FastNoiseLite.new(); no.seed = fl.rng.seed % 1000 + i; no.frequency = 0.9
		for y in 13:
			for x in 21:
				var t := PI * y / 12.0; var g := TAU * x / 20.0; var v := Vector3(sin(t) * cos(g), cos(t), sin(t) * sin(g)); var e := v; for a in 3: e[a] = clampf(v[a] * 1.35, -0.86, 0.86)
				e *= 1.0 + no.get_noise_3dv(v) * 0.42 + no.get_noise_3dv(v * 4.0) * 0.10; f.point(c + Vector3(e.x * q.x, e.y * q.y * 0.6 + q.y * 0.32, e.z * q.z), v, Vector2(g * q.x, t * q.y))
		for y in 12: for x in 20: var e := o + y * 21 + x; f.quad(e, e + 1, e + 22, e + 21)
		for y in 13: for x in 21:
			var e := o + y * 21 + x; var a := f.p[o + y * 21 + (x + 1) % 21] - f.p[o + y * 21 + (x + 19) % 21 if x == 0 else e - 1]; var u := f.p[o + mini(y + 1, 12) * 21 + x] - f.p[o + maxi(y - 1, 0) * 21 + x]; var m := a.cross(u).normalized(); f.n[e] = m if m.dot(f.p[e] - c - Vector3(0, q.y * 0.32, 0)) > 0 else -m

# ---- water
static func pit(i: Dictionary) -> Vector3: return Vector3(float(i.w), float(i.d), float(i.get("h", 0.0))) # size of the hole, and how far it stands above the lawn
func _pool() -> void:
	var x := w * 0.5; var z := d * 0.5; var deep: float = -float(it.deep) + h; var top := h; var tile := b("fin"); var cope := 0.32; var level := top - 0.09; var inf_: String = it.edge; var round_: bool = it.model == "round"; var rr := minf(x, z) * 0.98 if round_ else 0.02
	if inf_ != "none": level = top - 0.012
	if round_:
		var rings := []; for y in Buf.lines(deep, level + 0.09, [level], 0.28): rings.append(Form.ring(Vector3(0, y, 0), x, z, rr, 9, 5))
		Form.loft(tile, rings, Vector3(0, 0, 0)); var o := tile.p.size(); var ring := Form.ring(Vector3(0, deep, 0), x, z, rr, 9, 5); tile.point(Vector3(0, deep, 0), Vector3.UP, Vector2.ZERO)
		for q in 5: for v in ring: var p := (v as Vector3) * Vector3((q + 1) / 5.0, 1, (q + 1) / 5.0); tile.point(p, Vector3.UP, Vector2(p.x, p.z))
		var m := ring.size(); for i in m: tile.i.append_array([o, o + 1 + (i + 1) % m, o + 1 + i])
		for q in 4: for i in m: var a := o + 1 + q * m + i; var e := o + 1 + q * m + (i + 1) % m; tile.quad(a, e, e + m, a + m)
		var c := b("top"); var a := Form.ring(Vector3(0, top + 0.03, 0), x - 0.03, z - 0.03, rr, 9, 5); var e := Form.ring(Vector3(0, top + 0.03, 0), x + cope, z + cope, rr + cope, 9, 5); Form.loft(c, [Form.ring(Vector3(0, top - 0.02, 0), x - 0.03, z - 0.03, rr, 9, 5), a, e, Form.ring(Vector3(0, minf(0.0, top) - 0.04, 0), x + cope, z + cope, rr + cope, 9, 5)], Vector3(0, -9, 0), false, true)
		_water(PackedVector3Array(Array(Form.ring(Vector3(0, level, 0), x, z, rr, 9, 5)))); 
	else:
		for q in 4: # walls, seen from inside
			var f := Transform3D(Basis(Vector3.UP, PI * 0.5 * q), Vector3.ZERO); var half: float = x if q % 2 == 0 else z; var far: float = z if q % 2 == 0 else x; tile.sheet(f * Vector3(half, deep, far), -f.basis.x, Vector3.UP, Buf.lines(0, half * 2, [], 0.4), Buf.lines(0, top - deep, [level - deep], 0.3))
		tile.sheet(Vector3(-x, deep, z), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w, [], 0.4), Buf.lines(0, d, [], 0.4))
		for q in 4:
			var f := Transform3D(Basis(Vector3.UP, PI * 0.5 * q), Vector3.ZERO); var half: float = x if q % 2 == 0 else z; var far: float = z if q % 2 == 0 else x
			if inf_ == "back" and q == 2 or inf_ == "ends" and q == 1: # water runs over this edge, down a dark wall
				tile.box(f, Vector3(-half, minf(-0.05, -0.02), far), Vector3(half, top - 0.012, far + 0.14), "xXYZ", 0.3); bx("top", -half - cope, -0.04, far + 0.14, half + cope, 0.04, far + 0.62, f); continue
			b("top").box(f, Vector3(-half - (cope if q % 2 == 0 else 0.0), minf(0.0, top) - 0.04, far - 0.03), Vector3(half + (cope if q % 2 == 0 else 0.0), top + 0.03, far + cope), "xXYzZ", 0.4)
		var over_z := -z - (0.14 if inf_ == "back" else 0.0); var over_x := x + (0.14 if inf_ == "ends" else 0.0); _water(PackedVector3Array([Vector3(-x, level, z), Vector3(over_x, level, z), Vector3(over_x, level, over_z), Vector3(-x, level, over_z)]))
	if it.step != "none":
		var n := maxi(2, int((level - deep) / 0.27)); var r := (level - deep) / (n + 1); var wide := minf(d, 3.0) if it.step == "end" else minf(d * 0.45, 1.3)
		for i in n: var z0 := -wide * 0.5 if it.step == "end" else z - wide; if round_: z0 = -wide * 0.35
			
		for i in n:
			var z0 := -wide * 0.5 if it.step == "end" else z - wide; var z1 := z0 + wide
			if round_: z0 = -wide * 0.32; z1 = wide * 0.32
			tile.box(ONE, Vector3(-x, deep, z0), Vector3(-x + 0.36 * (i + 1), deep + r * (n - i), z1), "XYzZ", 0.3)
	_sink(tile, level)
var under := NAN ## how high the water stands, for the parts that lie in it
func _sink(_t: Buf, level: float) -> void: under = level
func _water(l: PackedVector3Array) -> void:
	var a := []; a.resize(Mesh.ARRAY_MAX); var c := Vector3.ZERO; for v in l: c += v / l.size()
	var p := PackedVector3Array([c]); var n := PackedVector3Array([Vector3.UP]); var i := PackedInt32Array(); for v in l: p.append(v); n.append(Vector3.UP)
	for q in l.size(): i.append_array([0, 1 + (q + 1) % l.size(), 1 + q])
	a[Mesh.ARRAY_VERTEX] = p; a[Mesh.ARRAY_NORMAL] = n; a[Mesh.ARRAY_INDEX] = i; var m := ArrayMesh.new(); m.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); extra.append({"mesh": m, "mat": _still(), "raw": true, "water": l[0].y})
static var _w: ShaderMaterial
static func _still() -> ShaderMaterial:
	if not _w: _w = ShaderMaterial.new(); _w.shader = load("res://src/fx/pool.gdshader")
	return _w
func _spa() -> void:
	var x := w * 0.5; var z := d * 0.5; var y := h; var lev := y - 0.13; var sh := b("shell"); var rr := minf(x, z) - 0.001 if it.model == "round" else 0.18; var seg := 9 if it.model == "round" else 5; var o := func(y_: float, in_: float) -> PackedVector3Array: return Form.ring(Vector3(0, y_, 0), x - in_, z - in_, maxf(0.05, rr - in_), seg, 5)
	Form.loft(b("fin"), [o.call(0.0, 0.03), o.call(y - 0.06, 0.03)], Vector3(0, 0, 0), false, true); Form.loft(sh, [o.call(y - 0.06, 0.0), o.call(y - 0.01, 0.0), o.call(y, 0.015), o.call(y, 0.10), o.call(y - 0.02, 0.125), o.call(y - 0.40, 0.17), o.call(y - 0.42, 0.55), o.call(maxf(0.04, y - 0.85), 0.60)], Vector3(0, -3, 0), true, true)
	if it.model == "round": # hoops round the staves
		for q in 2: Form.loft(b("steel"), [o.call(y * (0.25 + 0.4 * q), 0.026), o.call(y * (0.25 + 0.4 * q) + 0.035, 0.026)], Vector3.ZERO, false, true)
	_water(o.call(lev, 0.128)); under = lev
	for i in 6: var g := TAU * (i + 0.5) / 6.0; b("steel").ball(Vector3(cos(g) * (x - 0.16), y - 0.28, sin(g) * (z - 0.16)), 0.018, 8)
	if y > 0.5: _steps(-0.4, 0.4, y * 0.62, z - 0.03, ONE, "fin")
	if it.steam == "yes": extra.append(_puff("steam", Vector3(0, lev, 0), Vector2(minf(x, z) * 1.5, 1.3), 5))
## Steam or flames: a few upright pictures that turn to the camera by themselves
static var _fx := {}
static func _puff(kind: String, at: Vector3, size: Vector2, n: int) -> Dictionary:
	if not _fx.has(kind): var q := ShaderMaterial.new(); q.shader = load("res://src/fx/%s.gdshader" % kind); _fx[kind] = q
	var a := []; a.resize(Mesh.ARRAY_MAX); var p := PackedVector3Array(); var u := PackedVector2Array(); var u2 := PackedVector2Array(); var i := PackedInt32Array(); var m := PackedVector3Array()
	for k in n:
		var g := k * 2.399963; var c := at + Vector3(cos(g), 0, sin(g)) * size.x * 0.24 * sqrt(float(k) / n); var o := p.size()
		for q in [Vector2(-1, 0), Vector2(1, 0), Vector2(-1, 1), Vector2(1, 1)]: p.append(c); m.append(Vector3.UP); u.append(Vector2(q.x * 0.5 + 0.5, 1.0 - q.y)); u2.append(Vector2(q.x * size.x * 0.5 * (1.0 if k == 0 else 0.75), q.y * size.y * (1.0 if k == 0 else 0.7 + 0.12 * (k % 3))))
		i.append_array([o, o + 1, o + 2, o + 1, o + 3, o + 2])
	a[Mesh.ARRAY_VERTEX] = p; a[Mesh.ARRAY_NORMAL] = m; a[Mesh.ARRAY_TEX_UV] = u; a[Mesh.ARRAY_TEX_UV2] = u2; a[Mesh.ARRAY_INDEX] = i; var me := ArrayMesh.new(); me.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, a); me.custom_aabb = AABB(at - Vector3(size.x, 0, size.x), Vector3(size.x * 2, size.y * 1.2, size.x * 2)); return {"mesh": me, "mat": _fx[kind], "raw": true, "air": true, "flame": kind == "flame"}
func _sauna() -> void:
	var x := w * 0.5; var z := d * 0.5; var f := b("fin")
	if it.model == "barrel":
		var r := minf(h * 0.5, x); var n := 26; var c := Vector3(0, r + 0.08, 0)
		for i in n: var g := TAU * i / n; var t := Transform3D(Basis(Vector3.BACK, g), c); plank("fin", -PI * r / n * 0.985, r - 0.045, -z, PI * r / n * 0.985, r, z, t, 0.4)
		for q in [-0.72, 0.0, 0.72]: for i in 26: var g := TAU * i / 26; bx("steel", -PI * r / 26 * 1.02, r, -0.02, PI * r / 26 * 1.02, r + 0.006, 0.02, Transform3D(Basis(Vector3.BACK, g), c + Vector3(0, 0, z * q)), 0.5)
		for q in [-0.6, 0.6]: plank("fin", -r * 0.75, 0, z * q - 0.07, r * 0.75, 0.16, z * q + 0.07)
		var disc := func(zz: float, hole: bool) -> void:
			for i in 14: var a := -r + 2 * r * i / 14.0; var e := a + 2 * r / 14.0 - 0.004; var top := sqrt(maxf(0.0, r * r - pow(maxf(absf(a), absf(e)), 2.0))) - 0.03; if top < 0.05 or hole and absf((a + e) * 0.5) < 0.36: continue
			
			for i in 14:
				var a := -r + 2 * r * i / 14.0; var e := a + 2 * r / 14.0 - 0.004; var top := sqrt(maxf(0.0, r * r - pow(maxf(absf(a), absf(e)), 2.0))) - 0.03
				if top < 0.05 or hole and absf((a + e) * 0.5) < 0.36: continue
				plank("fin", a, c.y - top, zz - 0.02, e, c.y + top, zz + 0.02)
		disc.call(-z + 0.12, false); disc.call(z - 0.22, true); _pane(Transform3D(Basis.IDENTITY, Vector3(0, 0, z - 0.2)), Rect2(-0.36, 0.2, 0.72, h - 0.5)); bx("metal", 0.26, 0.9, z - 0.2, 0.29, 1.25, z - 0.16)
		for q in [-1, 1]: plank("fin", (r * 0.34 if q > 0 else -r * 0.86), 0.62, -z + 0.16, (r * 0.86 if q > 0 else -r * 0.34), 0.67, z - 0.34)
	else:
		bx("fin", -x, 0, -z, x, h - 0.12, -z + 0.08); bx("fin", -x, 0, -z + 0.08, -x + 0.08, h - 0.12, z); bx("fin", x - 0.08, 0, -z + 0.08, x, h - 0.12, z); bx("dark", -x - 0.12, h - 0.12, -z - 0.12, x + 0.12, h, z + 0.25); bx("fin", -x + 0.08, 0, -z + 0.08, x - 0.08, 0.06, z); _pane(Transform3D(Basis.IDENTITY, Vector3(0, 0, z - 0.04)), Rect2(-x + 0.08, 0.06, w - 0.16, h - 0.18)); bx("metal", 0.30, 0.95, z - 0.03, 0.33, 1.3, z + 0.02)
		for q in 5: plank("fin", -x + 0.1, 0.48, -z + 0.12 + q * 0.115, x - 0.1, 0.52, -z + 0.22 + q * 0.115)
		for q in 4: plank("fin", -x + 0.1, 0.95, -z + 0.12 + q * 0.115, x - 0.1, 0.99, -z + 0.22 + q * 0.115)
		if f.uv.size(): for i in f.uv.size(): if absf(f.n[i].y) < 0.5 and f.p[i].y > 0.05: f.uv[i] = Vector2(f.p[i].x + f.p[i].z, f.p[i].y) if absf(f.uv[i].x) < 6.0 else f.uv[i]
	bx("dark", x - 0.62 if it.model != "barrel" else -0.18, 0.12, -z + 0.2, x - 0.22 if it.model != "barrel" else 0.18, 0.62, -z + 0.5)
func _shower() -> void:
	var x := w * 0.5; plank("fin", -x, 0.02, -x, x, 0.06, x); for q in 8: plank("fin", -x + q * w / 8.0 + 0.004, 0.05, -x, -x + (q + 1) * w / 8.0 - 0.004, 0.075, x)
	bx("fin", -x, 0, -x - 0.08, x, h, -x); Form.tube(b("metal"), [Vector3(0, 0.9, -x + 0.05), Vector3(0, h - 0.12, -x + 0.05), Vector3(0, h - 0.07, -x + 0.10), Vector3(0, h - 0.07, -x + 0.36)], 0.011, 10); b("metal").lathe(Transform3D(Basis.IDENTITY, Vector3(0, h - 0.10, -x + 0.38)), [Vector2(0.001, 0), Vector2(0.11, 0), Vector2(0.11, 0.012), Vector2(0.001, 0.02)], 24); for q in [-0.08, 0.08]: b("metal").ball(Vector3(q, 1.05, -x + 0.05), 0.024, 10)
func _font() -> void:
	var f := b("fin"); var r := w * 0.5
	if it.model == "bowl": f.lathe(ONE, [Vector2(0.001, 0), Vector2(r * 0.42, 0), Vector2(r * 0.40, h * 0.3), Vector2(r * 0.80, h * 0.66), Vector2(r, h - 0.03), Vector2(r, h), Vector2(r - 0.05, h), Vector2(r * 0.7, h * 0.72), Vector2(0.001, h * 0.66)], 32, true); _water(Form.ring(Vector3(0, h - 0.03, 0), r - 0.05, r - 0.05, r - 0.052, 8, 2))
	else: bx("fin", -r, 0, -0.32, r, h + 0.5, -0.14); bx("fin", -r, 0, -0.14, r, 0.28, -0.10); bx("fin", -r, 0, 0.30, r, 0.32, 0.36); bx("fin", -r, 0, -0.10, -r + 0.06, 0.32, 0.30); bx("fin", r - 0.06, 0, -0.10, r, 0.32, 0.30); bx("metal", -r * 0.7, h + 0.26, -0.14, r * 0.7, h + 0.275, -0.02); _water(PackedVector3Array([Vector3(-r + 0.06, 0.26, 0.30), Vector3(r - 0.06, 0.26, 0.30), Vector3(r - 0.06, 0.26, -0.10), Vector3(-r + 0.06, 0.26, -0.10)])); _water(PackedVector3Array([Vector3(-r * 0.68, 0.26, 0.0), Vector3(r * 0.68, 0.26, 0.0), Vector3(r * 0.68, h + 0.27, -0.02), Vector3(-r * 0.68, h + 0.27, -0.02)]))

# ---- fire and cooking
func _logs(at: Vector3, r: float) -> void: for i in 5: var g := i * 1.26; var a := at + Vector3(cos(g) * r, 0.02, sin(g) * r); var e := at + Vector3(-cos(g) * r * 0.2, r * 0.75, -sin(g) * r * 0.2); Form.tube(b("logs"), [a, e], r * 0.13, 8)
func _fire() -> void:
	var r := w * 0.5; var at := Vector3(0, h - 0.10, 0)
	match it.model:
		"bowl": b("metal").lathe(ONE, [Vector2(0.001, h * 0.42), Vector2(r * 0.45, h * 0.48), Vector2(r * 0.86, h * 0.76), Vector2(r, h), Vector2(r - 0.012, h), Vector2(r * 0.82, h * 0.80), Vector2(0.001, h * 0.55)], 32, true); for i in 3: var g := TAU * i / 3.0; Form.tube(b("metal"), [Vector3(cos(g), 0, sin(g)) * r * 0.62, Vector3(cos(g) * r * 0.42, h * 0.52, sin(g) * r * 0.42)], 0.012, 8)
		"ring": for ring in 2: for i in 12: var g := TAU * (i + 0.5 * ring) / 12.0; var t := Transform3D(Basis(Vector3.UP, -g), Vector3(cos(g) * (r - 0.09), h * 0.5 * ring, sin(g) * (r - 0.09))); Form.soft(b("fin"), t, Vector3(-0.09, 0.004, -PI * (r - 0.09) / 12.0 * 0.97), Vector3(0.09, h * 0.5, PI * (r - 0.09) / 12.0 * 0.97), 0.018, "xXyYzZ", 0.2)
		"table": bx("fin", -r, 0, -r * 0.55, r, h - 0.04, r * 0.55); for q in [[-r - 0.03, -r * 0.55 - 0.03, r + 0.03, -0.11], [-r - 0.03, 0.11, r + 0.03, r * 0.55 + 0.03], [-r - 0.03, -0.11, -r * 0.6, 0.11], [r * 0.6, -0.11, r + 0.03, 0.11]]: bx("fin", q[0], h - 0.04, q[1], q[2], h, q[3])
	if it.model == "table": bx("ember", -r * 0.6, h - 0.05, -0.11, r * 0.6, h - 0.035, 0.11); for i in 3: extra.append(_puff("flame", Vector3((i - 1) * r * 0.4, h - 0.04, 0), Vector2(0.26, 0.30), 3))
	else: _logs(at - Vector3(0, h * 0.25, 0), r * 0.5); b("ember").lathe(Transform3D(Basis.IDENTITY, Vector3(0, h * 0.5, 0)), [Vector2(r * 0.8, 0.0), Vector2(0.001, 0.05)], 16); extra.append(_puff("flame", at - Vector3(0, h * 0.2, 0), Vector2(r * 1.25, r * 1.5), 5))
func _hearth() -> void:
	var x := w * 0.5; var ow := w * 0.29; var y0 := 0.42; var y1 := 1.08; var back := 0.22; bx("fin", -x, 0, 0, -ow, y1, d); bx("fin", ow, 0, 0, x, y1, d); bx("fin", -ow, 0, 0, ow, y0, d); bx("dark", -ow, y0, 0.0, ow, y1, back); bx("fin", -x, y1, 0, x, 1.35, d); bx("fin", -x * 0.62, 1.35, 0.04, x * 0.62, h, d * 0.72); bx("top", -x - 0.04, 1.35, -0.02, x + 0.04, 1.41, d + 0.06); bx("top", -x * 0.62 - 0.04, h, 0.0, x * 0.62 + 0.04, h + 0.05, d * 0.72 + 0.04); bx("top", -x - 0.02, 0.0, d, x + 0.02, 0.12, d + 0.42); bx("dark", -ow, y0, back, -ow + 0.015, y1, d - 0.06); bx("dark", ow - 0.015, y0, back, ow, y1, d - 0.06)
	_logs(Vector3(0, y0, d * 0.55), 0.17); extra.append(_puff("flame", Vector3(0, y0 + 0.03, d * 0.55), Vector2(ow * 1.4, 0.55), 5)); if it.fin.f in ["schist", "brickred"]: pass
	for k in s: for i in (s[k] as Buf).p.size(): s[k].p[i].z -= d * 0.5
	for q in extra: q["at"] = Vector3(0, 0, -d * 0.5)
func _cook() -> void:
	var x := w * 0.5; var z := d * 0.5; var bw := 0.86; var bx0 := -x + 0.25; var sink: bool = it.sink == "yes" and w > 1.9; var oven: bool = it.oven == "yes" and w > 2.2; var sx := bx0 + bw + 0.45; var cut := [Rect2(bx0, -z + 0.10, bw, d - 0.14)]
	if sink: cut.append(Rect2(sx - 0.2, -0.16, 0.4, 0.34))
	bx("fin", -x, 0, -z, x, h - 0.04, z - 0.02); b("top").sheet(Vector3(-x - 0.02, h, z + 0.02), Vector3.RIGHT, Vector3.FORWARD, Buf.lines(0, w + 0.04, cut.reduce(func(a, r): return a + [r.position.x + x + 0.02, r.end.x + x + 0.02], []), 0.3), Buf.lines(0, d + 0.04, cut.reduce(func(a, r): return a + [z + 0.02 - r.end.y, z + 0.02 - r.position.y], []), 0.3), cut.map(func(r): return Rect2(r.position.x + x + 0.02, z + 0.02 - r.end.y, r.size.x, r.size.y))); b("top").box(ONE, Vector3(-x - 0.02, h - 0.04, -z - 0.02), Vector3(x + 0.02, h - 0.0005, z + 0.02), "xXzZ", 0.3)
	for i in maxi(1, roundi((w - bw - 0.3) / 0.6)): var n := maxi(1, roundi((w - bw - 0.3) / 0.6)); var e := (w - bw - 0.3) / n; var a := bx0 + bw + 0.05 + e * i; bx("fin", a + 0.004, 0.08, z - 0.02, a + e - 0.004, h - 0.05, z); bx("metal", a + e - 0.05, h - 0.30, z, a + e - 0.035, h - 0.10, z + 0.025)
	# the barbecue: a steel box with knobs, a grill and a lid
	bx("metal", bx0, h - 0.24, z - 0.06, bx0 + bw, h - 0.03, z + 0.015); for i in 4: b("dark").lathe(Transform3D(Basis(Vector3.RIGHT, PI * 0.5), Vector3(bx0 + bw * (i + 0.5) / 4.0, h - 0.13, z + 0.015)), [Vector2(0.026, 0), Vector2(0.022, 0.03), Vector2(0.001, 0.032)], 14)
	bx("metal", bx0, h - 0.03, -z + 0.10, bx0 + 0.02, h + 0.05, z - 0.04); bx("metal", bx0 + bw - 0.02, h - 0.03, -z + 0.10, bx0 + bw, h + 0.05, z - 0.04); bx("ember", bx0 + 0.02, h - 0.10, -z + 0.10, bx0 + bw - 0.02, h - 0.08, z - 0.04); for i in 22: bx("dark", bx0 + 0.03 + i * (bw - 0.06) / 21.0 - 0.005, h + 0.012, -z + 0.12, bx0 + 0.03 + i * (bw - 0.06) / 21.0 + 0.005, h + 0.022, z - 0.06, ONE, 0.6)
	var rings := []; for i in 9: var g := PI * 0.5 + PI * 0.52 * i / 8.0; var rad := (d - 0.14) * 0.5; rings.append([Vector3(bx0, h + 0.05 + sin(g) * rad * 0.62 + 0.10, -0.0 + 0.02 - 0.05 + cos(g) * rad), Vector3(bx0 + bw, h + 0.05 + sin(g) * rad * 0.62 + 0.10, -0.03 + cos(g) * rad)])
	bx("metal", bx0, h + 0.03, -z + 0.06, bx0 + bw, h + 0.36, -z + 0.12); bx("metal", bx0, h + 0.33, -z + 0.06, bx0 + bw, h + 0.36, -z + 0.30); Form.tube(b("metal"), [Vector3(bx0 + 0.08, h + 0.325, -z + 0.34), Vector3(bx0 + bw - 0.08, h + 0.325, -z + 0.34)], 0.012, 10); for q in [0.1, bw - 0.1]: bx("metal", bx0 + q - 0.01, h + 0.32, -z + 0.29, bx0 + q + 0.01, h + 0.335, -z + 0.34)
	if sink: bx("steel", sx - 0.2, h - 0.17, -0.16, sx + 0.2, h - 0.165, 0.18); for q in [[sx - 0.2, -0.16, sx - 0.196, 0.18], [sx + 0.196, -0.16, sx + 0.2, 0.18], [sx - 0.2, -0.16, sx + 0.2, -0.156], [sx - 0.2, 0.176, sx + 0.2, 0.18]]: bx("steel", q[0], h - 0.17, q[1], q[2], h + 0.001, q[3])
	if sink: Form.tube(b("metal"), [Vector3(sx, h, -0.22), Vector3(sx, h + 0.26, -0.22), Vector3(sx, h + 0.32, -0.17), Vector3(sx, h + 0.32, -0.10), Vector3(sx, h + 0.27, -0.06)], 0.011, 10)
	if oven:
		var c := Vector3(x - 0.48, h, -0.02); var f := b("shell2"); f.lathe(Transform3D(Basis.IDENTITY, c), [Vector2(0.42, 0), Vector2(0.42, 0.14), Vector2(0.38, 0.28), Vector2(0.28, 0.40), Vector2(0.14, 0.47), Vector2(0.001, 0.49)], 30, true); bx("dark", c.x - 0.17, h + 0.03, c.z + 0.36, c.x + 0.17, h + 0.24, c.z + 0.425); bx("fin", c.x - 0.24, h, c.z + 0.34, c.x - 0.17, h + 0.30, c.z + 0.44); bx("fin", c.x + 0.17, h, c.z + 0.34, c.x + 0.24, h + 0.30, c.z + 0.44); bx("fin", c.x - 0.24, h + 0.24, c.z + 0.34, c.x + 0.24, h + 0.31, c.z + 0.44); Form.tube(b("dark"), [c + Vector3(0, 0.38, 0.22), c + Vector3(0, 0.95, 0.22)], 0.06, 14)
	if s.has("shell2"): var q: Buf = s.shell2; s.erase("shell2"); extra.append(Craft._pack(q, Cat.surface({"f": "render", "c": "#e6dfd2"}), Color("#e6dfd2")))

# ---- shade
func _pergola() -> void:
	var x := w * 0.5; var z := d * 0.5; var t := 0.06; var cols := [-x + t, x - t] if w < 5.2 else [-x + t, 0.0, x - t]
	for a in cols: for e in [-z + t, z - t]: plank("fin", a - t, 0, e - t, a + t, h - 0.18, e + t)
	for e in [-z + t, z - t]: plank("fin", -x - 0.12, h - 0.18, e - 0.035, x + 0.12, h, e + 0.035)
	for a in cols: plank("fin", a - 0.03, h - 0.16, -z + t, a + 0.03, h - 0.02, z - t)
	match it.model:
		"slats": for i in int((w + 0.2) / 0.11): plank("fin", -x - 0.1 + i * 0.11, h, -z - 0.12, -x - 0.06 + i * 0.11, h + 0.07, z + 0.12, ONE, 0.8)
		"open": for i in maxi(2, roundi(w / 0.5)) + 1: var a := -x + w * i / maxi(2, roundi(w / 0.5)); plank("fin", a - 0.022, h, -z - 0.2, a + 0.022, h + 0.12, z + 0.2, ONE, 0.6)
		"louvre": for i in int((d - 0.1) / 0.17): plank("fin", -x + 0.03, -0.008, -0.085, x - 0.03, 0.008, 0.085, Transform3D(Basis(Vector3.RIGHT, 0.55), Vector3(0, h - 0.06, -z + 0.12 + i * 0.17)), 0.8)
		"cloth": var q := b("cloth"); var n := maxi(3, roundi(d / 0.55)); for i in n: _sag(q, Vector3(-x + 0.05, h - 0.03, -z + d * i / n), Vector3(x - 0.05, h - 0.03, -z + d * (i + 1) / n), 0.14)
	if it.vine != "no":
		var leaf := {"rose": [Flora.ROUND, "#4a6a2f"], "wisteria": [Flora.NARROW, "#6f8f47"], "grape": [Flora.MAPLE, "#6f8a35"]}; var q: Array = leaf[it.vine]
		for a in [-x + t, x - t]: for i in 4: fl.cloud(Vector3(a, h * (0.15 + 0.22 * i), z - t), Vector3(0.20, h * 0.15, 0.20), 34, 0.24, q[0], q[1])
		var n := int(w * d * 1.1)
		for i in n: var c := Vector3(fl.r(-x, x), h + 0.10, fl.r(-z, z) if i % 2 else z - fl.r(0, 0.5)); fl.cloud(c, Vector3(0.48, 0.14, 0.48), 30, 0.27, q[0], q[1], 0.5); if it.vine == "rose": fl.blooms(c, Vector3(0.45, 0.16, 0.45), 6, 0.10, Flora.ROSE, "#e8a9b4")
			
		if it.vine == "wisteria": for i in n * 3: fl.leaf(Vector3(fl.r(-x, x), h + 0.02, fl.r(-z, z)), Vector3(0, -1, 0), 0.34, 0.16, Flora.SPIKE, fl.col("#9a86cc"), Vector3(0, 0.3, 1), 0.9, 1.0, 1, 0.0, fl.r(0, TAU))
		if it.vine == "grape": for i in n: for k in 14: fl.ball(Vector3(fl.r(-0.05, 0.05), h - 0.05 - k * 0.012, fl.r(-0.05, 0.05)) + Vector3(sin(i * 7.7) * x * 0.9, 0, cos(i * 4.3) * z * 0.9), 0.012, fl.col("#5b3a5e"))
func _sag(q: Buf, a: Vector3, e: Vector3, low: float) -> void: # cloth between two beams, both sides
	for side in 2:
		var o := q.p.size(); var nx := 8; var nz := 6
		for i in nx + 1: for k in nz + 1: var u := float(k) / nz; var y := -low * 4.0 * u * (1.0 - u); var m := Vector3(0, 1, low * 4.0 * (1.0 - 2.0 * u) / maxf(0.1, e.z - a.z)).normalized(); q.point(Vector3(lerpf(a.x, e.x, float(i) / nx), a.y + y - 0.002 * side, lerpf(a.z, e.z, u)), m if side == 0 else -m, Vector2(lerpf(a.x, e.x, float(i) / nx), lerpf(a.z, e.z, u)))
		for i in nx: for k in nz: var p := o + i * (nz + 1) + k; if side == 0: q.quad(p, p + nz + 1, p + nz + 2, p + 1)
			
		if side == 1: for i in nx: for k in nz: var p := o + i * (nz + 1) + k; q.quad(p, p + 1, p + nz + 2, p + nz + 1)
func _brolly() -> void:
	var r := w * 0.5; var q := b("cloth"); var y1 := h; var y0 := h - w * 0.13; Form.tube(b("fin"), [Vector3(0, 0.05, 0), Vector3(0, h + 0.06, 0)], 0.022, 12); b("fin").ball(Vector3(0, h + 0.08, 0), 0.032, 12); b("dark").lathe(ONE, [Vector2(0.001, 0), Vector2(0.27, 0), Vector2(0.27, 0.05), Vector2(0.05, 0.075), Vector2(0.03, 0.3), Vector2(0.001, 0.3)], 28)
	for i in 8:
		var g0 := TAU * i / 8.0; var g1 := TAU * (i + 1) / 8.0; var a := Vector3(cos(g0) * r, y0, sin(g0) * r); var e := Vector3(cos(g1) * r, y0, sin(g1) * r); var c := Vector3(0, y1, 0); var m := (e - c).cross(a - c).normalized(); if m.y < 0: m = -m
		for side in 2:
			var o := q.p.size()
			for v in 7: for u in 5: var t := v / 6.0; var k := u / 4.0; var p := c.lerp(a.lerp(e, k), t) - Vector3(0, 0.05 * sin(PI * t) * sin(PI * k) + 0.002 * side, 0); q.point(p, m if side == 0 else -m, Vector2(k * r * t * 0.77, t * r))
			for v in 6:
				for u in 4:
					var p := o + v * 5 + u
					if side == 0: q.quad(p, p + 1, p + 6, p + 5)
					else: q.quad(p, p + 5, p + 6, p + 1)
		Form.tube(b("fin"), [Vector3(0, y1 - 0.03, 0), Vector3(cos(g0) * r, y0 - 0.015, sin(g0) * r)], 0.009, 6); Form.tube(b("fin"), [Vector3(0, y0 - 0.25, 0), Vector3(cos(g0) * r * 0.5, lerpf(y1, y0, 0.5) - 0.03, sin(g0) * r * 0.5)], 0.007, 6)
func _sail() -> void:
	var c := [Vector3(-w * 0.5, h, -d * 0.5), Vector3(w * 0.5, h - 0.5, -d * 0.5), Vector3(w * 0.5, h, d * 0.5), Vector3(-w * 0.5, h - 0.5, d * 0.5)]; var q := b("cloth"); var n := 14
	for v: Vector3 in c: Form.tube(b("metal"), [Vector3(v.x * 1.04, 0, v.z * 1.04), Vector3(v.x * 1.06, v.y + 0.12, v.z * 1.06)], 0.045, 14); Form.tube(b("metal"), [Vector3(v.x * 1.055, v.y, v.z * 1.055), v * Vector3(0.96, 1, 0.96)], 0.006, 6)
	for side in 2:
		var o := q.p.size()
		for i in n + 1:
			for k in n + 1:
				var u := float(i) / n; var t := float(k) / n; var in_u := 0.5 + (u - 0.5) * (0.94 - 0.16 * sin(PI * t)); var in_t := 0.5 + (t - 0.5) * (0.94 - 0.16 * sin(PI * u)); var p: Vector3 = (c[0] as Vector3).lerp(c[1], in_u).lerp((c[3] as Vector3).lerp(c[2], in_u), in_t); q.point(p - Vector3(0, 0.002 * side, 0), Vector3.UP if side == 0 else Vector3.DOWN, Vector2(u * w, t * d))
		for i in n:
			for k in n:
				var p := o + i * (n + 1) + k
				if side == 0: q.quad(p, p + n + 1, p + n + 2, p + 1)
				else: q.quad(p, p + 1, p + n + 2, p + n + 1)

# ---- to sit and lie on
func pad(x0: float, y0: float, z0: float, x1: float, y1: float, z1: float, f := ONE, r := 0.045) -> void: Form.soft(b("cloth"), f, Vector3(x0, y0, z0), Vector3(x1, y1, z1), minf(r, (y1 - y0) * 0.48), "xXyYzZ", 0.16)
func _lounger() -> void:
	var x := w * 0.5; var z := d * 0.5; var y := h; var tilt: float = {"up": 0.85, "half": 0.45, "flat": 0.0}[it.back]; var hinge := -z + d * 0.38
	for a in [-x, x - 0.05]: plank("fin", a, y - 0.09, -z, a + 0.05, y - 0.01, z)
	for a in [-x + 0.005, x - 0.055]: for e in [-z + 0.16, z - 0.22]: plank("fin", a, 0, e, a + 0.05, y - 0.05, e + 0.055)
	plank("fin", -x, y - 0.09, z - 0.05, x, y - 0.01, z); plank("fin", -x, y - 0.09, -z, x, y - 0.01, -z + 0.05)
	for i in int((z - hinge) / 0.075): plank("fin", -x + 0.05, y - 0.03, hinge + i * 0.075, x - 0.05, y - 0.01, hinge + 0.055 + i * 0.075)
	var f := Transform3D(Basis(Vector3.RIGHT, tilt), Vector3(0, y - 0.01, hinge)); var long := d * 0.38 - 0.02; for i in int(long / 0.075): plank("fin", -x + 0.05, -0.02, -0.055 - i * 0.075, x - 0.05, 0.0, -i * 0.075, f)
	pad(-x + 0.03, y - 0.008, hinge + 0.01, x - 0.03, y + 0.075, z - 0.02); pad(-x + 0.03, 0.002, -long, x - 0.03, 0.085, -0.005, f); pad(-x + 0.10, 0.085, -long + 0.02, x - 0.10, 0.17, -long + 0.24, f, 0.04)
func _seat(f: Transform3D, x0: float, x1: float, left: bool, right: bool) -> void:
	var z := d * 0.5; var y := 0.26; plank("fin", x0, y - 0.07, z - 0.05, x1, y, z, f); plank("fin", x0, y - 0.07, -z, x1, y, -z + 0.05, f); for i in int((d - 0.1) / 0.09): plank("fin", x0, y - 0.03, -z + 0.05 + i * 0.09, x1, y - 0.01, -z + 0.12 + i * 0.09, f, 0.6)
	for a in [x0 + 0.02, x1 - 0.08]: for e in [-z + 0.02, z - 0.08]: plank("fin", a, 0, e, a + 0.06, y, e + 0.06, f)
	for i in 4: plank("fin", x0, y + 0.06 + i * 0.105, -z, x1, y + 0.13 + i * 0.105, -z + 0.025, f)
	for a in [[left, x0, x0 + 0.07], [right, x1 - 0.07, x1]]: if a[0]: plank("fin", a[1], y, -z, a[2], y + 0.32, -z + 0.06, f); plank("fin", a[1], y, z - 0.06, a[2], y + 0.32, z, f); plank("fin", a[1], y + 0.32, -z, a[2], y + 0.36, z, f)
	var i0 := x0 + (0.08 if left else 0.01); var i1 := x1 - (0.08 if right else 0.01); var n := maxi(1, roundi((i1 - i0) / 0.72)); var e := (i1 - i0) / n; var back := Basis(Vector3.RIGHT, -0.20)
	for i in n: pad(i0 + e * i + 0.004, y - 0.005, -z + 0.10, i0 + e * (i + 1) - 0.004, y + 0.15, z - 0.01, f, 0.06); pad(i0 + e * i + 0.01, 0, -0.07, i0 + e * (i + 1) - 0.01, h - y - 0.10, 0.09, f * Transform3D(back, Vector3(0, y + 0.13, -z + 0.14)), 0.07)
func _sofa() -> void:
	var x := w * 0.5; _seat(ONE, -x, x, it.corner != "left", it.corner != "right")
	if it.corner == "none": return
	var side := -1.0 if it.corner == "left" else 1.0; var long := 1.5; _seat(Transform3D(Basis(Vector3.UP, -PI * 0.5 * side), Vector3((x - d * 0.5) * side, 0, d * 0.5 + long * 0.5)), -long * 0.5, long * 0.5, side < 0, side > 0)
func _table() -> void:
	var x := w * 0.5; var z := d * 0.5; var n := maxi(3, roundi(d / 0.115)); for i in n: plank("fin", -x, h - 0.03, -z + d * i / n + 0.003, x, h, -z + d * (i + 1) / n - 0.003)
	for a in [-x + 0.10, x - 0.17]: for e in [-z + 0.08, z - 0.15]: plank("fin", a, 0, e, a + 0.07, h - 0.03, e + 0.07)
	plank("fin", -x + 0.12, h - 0.11, -z + 0.10, x - 0.12, h - 0.03, -z + 0.13); plank("fin", -x + 0.12, h - 0.11, z - 0.13, x - 0.12, h - 0.03, z - 0.10)
	if it.model == "bench":
		for q in [-1, 1]: var c: float = (z + 0.20) * q; for i in 3: plank("fin", -x + 0.08, 0.42, c - 0.17 + i * 0.115, x - 0.08, 0.45, c - 0.06 + i * 0.115)
		for q in [-1, 1]: for a in [-x + 0.2, x - 0.26]: plank("fin", a, 0, (z + 0.20) * q - 0.15, a + 0.06, 0.42, (z + 0.20) * q + 0.15)
	if it.model != "chairs": return
	var m := maxi(1, int(w / 0.68))
	for q in 2: for i in m: _chair(Transform3D(Basis(Vector3.UP, PI * (1 - q)), Vector3(((i + 0.5) / m - 0.5) * w * (1 if q else 1), 0, (z + 0.16) * (1 if not q else -1))))
	if w > 1.7: for q in [-1, 1]: _chair(Transform3D(Basis(Vector3.UP, -PI * 0.5 * q), Vector3((x + 0.20) * q, 0, 0)))
func _chair(f: Transform3D) -> void: # it looks along +z
	for a in [-0.24, 0.24]: Form.tube(b("metal"), [f * Vector3(a, 0, 0.22), f * Vector3(a, 0.62, 0.20), f * Vector3(a, 0.65, 0.15), f * Vector3(a, 0.65, -0.22)], 0.010, 7); Form.tube(b("metal"), [f * Vector3(a, 0, -0.26), f * Vector3(a, 0.44, -0.20), f * Vector3(a, 0.84, -0.30)], 0.010, 7)
	for i in 5: plank("fin", -0.24, 0.42, -0.20 + i * 0.082, 0.24, 0.435, -0.128 + i * 0.082, f, 0.5)
	for i in 4: plank("fin", -0.24, 0.50 + i * 0.085, -0.012, 0.24, 0.57 + i * 0.085, 0.003, f * Transform3D(Basis(Vector3.RIGHT, -0.24), Vector3(0, 0.02, -0.08)), 0.5)
	pad(-0.22, 0.435, -0.19, 0.22, 0.475, 0.20, f, 0.018)
func _low() -> void:
	var x := w * 0.5; var z := d * 0.5
	match it.model:
		"block": Form.soft(b("fin"), ONE, Vector3(-x, 0, -z), Vector3(x, h, z), 0.015, "xXyYzZ", 0.25)
		"drum": var r := minf(x, z); b("fin").lathe(ONE, [Vector2(0.001, 0), Vector2(r * 0.94, 0), Vector2(r, 0.02), Vector2(r, h - 0.02), Vector2(r * 0.98, h), Vector2(0.001, h)], 32)
		_:
			var n := maxi(3, roundi(d / 0.095)); for i in n: plank("fin", -x, h - 0.025, -z + d * i / n + 0.004, x, h, -z + d * (i + 1) / n - 0.004)
			for a in [-x + 0.03, x - 0.09]: for e in [-z + 0.03, z - 0.09]: plank("fin", a, 0, e, a + 0.06, h - 0.025, e + 0.06)
func _bench() -> void:
	var x := w * 0.5; var z := d * 0.5; for i in 4: plank("fin", -x, h - 0.03, -z + d * i / 4.0 + 0.004, x, h, -z + d * (i + 1) / 4.0 - 0.004)
	var n := maxi(2, ceili(w / 1.4) + 1)
	for i in n: var a := -x + 0.10 + (w - 0.26) * i / (n - 1); plank("fin", a, 0, z - 0.09, a + 0.06, h - 0.03, z - 0.03); plank("fin", a, 0, -z + 0.02, a + 0.06, h + (0.40 if it.back == "yes" else -0.03), -z + 0.07)
	if it.back == "yes": for i in 3: plank("fin", -x, h + 0.10 + i * 0.11, -z + 0.07, x, h + 0.19 + i * 0.11, -z + 0.09)
func _egg() -> void:
	b("metal").lathe(ONE, [Vector2(0.001, 0), Vector2(0.48, 0), Vector2(0.48, 0.012), Vector2(0.001, 0.014)], 30); Form.tube(b("metal"), [Vector3(0, 0, -0.42), Vector3(0, h * 0.5, -0.56), Vector3(0, h * 0.85, -0.50), Vector3(0, h * 0.98, -0.28), Vector3(0, h, 0.0)], 0.024, 12); var c := Vector3(0, h * 0.50, 0); var wk := b("wicker"); Form.tube(b("metal"), [Vector3(0, h, 0), Vector3(0, c.y + 0.60, 0)], 0.006, 6)
	for i in 22: # canes from top to bottom, open in front
		var g := PI * 0.70 + TAU * 0.80 * (i / 21.0) - PI * 0.05 + PI * 0.05; var l := []; g = PI * 0.5 + 0.75 + (TAU - 1.5) * i / 21.0
		for k in 13: var t := PI * k / 12.0; l.append(c + Vector3(cos(g) * sin(t) * 0.50, cos(t) * 0.60, sin(g) * sin(t) * 0.46))
		Form.tube(wk, l, 0.0065, 5)
	for k in range(1, 15): var t := PI * k / 15.0; var l := []; for i in 25: var g := PI * 0.5 + 0.75 + (TAU - 1.5) * i / 24.0; l.append(c + Vector3(cos(g) * sin(t) * 0.503, cos(t) * 0.603, sin(g) * sin(t) * 0.463)); if l.size() == 25: Form.tube(wk, l, 0.005, 4)
	for q in [-1, 1]: var l := []; for k in 13: var t := PI * k / 12.0; l.append(c + Vector3(cos(PI * 0.5 + 0.75 * q) * sin(t) * 0.50, cos(t) * 0.60, sin(PI * 0.5 + 0.75 * q) * sin(t) * 0.46)); if l.size() == 13: Form.tube(wk, l, 0.014, 8)
	pad(-0.34, c.y - 0.47, -0.26, 0.34, c.y - 0.30, 0.30, ONE, 0.07); pad(-0.30, 0, -0.06, 0.30, 0.52, 0.07, Transform3D(Basis(Vector3.RIGHT, -0.25), Vector3(0, c.y - 0.30, -0.24)), 0.06)
func _hammock() -> void:
	var x := w * 0.5; for q in [-1, 1]: Form.tube(b("fin"), [Vector3(q * x * 0.55, 0.05, 0), Vector3(q * x * 0.85, h * 0.42, 0), Vector3(q * x, h, 0)], 0.035, 12); plank("fin", q * x * 0.6 - 0.035, 0, -0.5, q * x * 0.6 + 0.035, 0.07, 0.5)
	plank("fin", -x * 0.62, 0.05, -0.03, x * 0.62, 0.11, 0.03); var c := b("cloth"); var n := 18; var m := 10
	for side in 2:
		var o := c.p.size()
		for i in n + 1:
			for k in m + 1:
				var u := i * 2.0 / n - 1.0; var v := k * 2.0 / m - 1.0; var half := 0.46 * pow(maxf(0.0, 1.0 - pow(absf(u), 3.2)), 0.6) + 0.02; var y := 0.45 + (h - 0.52) * u * u + 0.16 * v * v * (1.0 - u * u); c.point(Vector3(u * x * 0.90, y - side * 0.003, v * half), Vector3(-u * 0.5, 1, -v * 0.35).normalized() * (1 if side == 0 else -1), Vector2(u * x, v * half))
		for i in n:
			for k in m:
				var p := o + i * (m + 1) + k
				if side == 0: c.quad(p, p + m + 1, p + m + 2, p + 1)
				else: c.quad(p, p + 1, p + m + 2, p + m + 1)
	for q in [-1, 1]: Form.tube(b("fin"), [Vector3(q * x * 0.88, h - 0.09, 0), Vector3(q * x, h - 0.03, 0)], 0.008, 6)

# ---- light
static func spots(i: Dictionary) -> Array: # where the bulbs are, for the tracer
	var o := []; var W := float(i.get("w", 0.1)); var H := float(i.get("h", 0.5))
	match i.key:
		"y_bollard": var n := maxi(1, roundi(W / 1.8) + 1) if W > 0.5 else 1; for k in n: o.append({"p": [((k / float(n - 1) - 0.5) * W) if n > 1 else 0.0, H - 0.06, 0.0], "r": 0.03, "cone": -0.2, "clear": 0.10})
		"y_spot": o.append({"p": [0, 0.16, 0], "r": 0.03, "dir": [0, 1, -0.25], "cone": 0.55, "clear": 0.09})
		"y_string": var n := maxi(3, roundi(W / 1.6)); for k in n: var t := (k + 0.5) / n; o.append({"p": [(t - 0.5) * W, H - 0.10 - 1.4 * t * (1.0 - t), 0.0], "r": 0.04, "clear": 0.05})
		"y_lantern": o.append({"p": [0, H * 0.38, 0], "r": H * 0.09, "clear": H * 0.36})
		"y_fire": o.append({"p": [0, H + 0.12, 0], "r": 0.10, "clear": W * 0.52})
		"y_hearth": o.append({"p": [0, 0.70, 0.06], "r": 0.10, "clear": 0.22})
		"y_spa": for q in [[-1, 0], [1, 0], [0, -1], [0, 1]]: o.append({"p": [q[0] * (W * 0.5 - 0.62), H - 0.34, q[1] * (float(i.d) * 0.5 - 0.62)], "r": 0.05, "clear": 0.06})
		"y_sauna": o.append({"p": [0, H * 0.72, 0], "r": 0.06, "clear": 0.06})
		"y_pool": var n := maxi(1, roundi(W / 2.6)); for k in n: o.append({"p": [((k + 0.5) / n - 0.5) * W, float(i.h) - minf(0.55, float(i.deep) * 0.45), -float(i.d) * 0.5 + 0.12], "r": 0.07, "dir": [0, 0, 1], "cone": 0.0, "clear": 0.05})
	return o
func _lights() -> void:
	match it.key:
		"y_bollard":
			for q in spots(it): var a: float = q.p[0]; b("metal").lathe(Transform3D(Basis.IDENTITY, Vector3(a, 0, 0)), [Vector2(0.05, 0), Vector2(0.05, 0.012), Vector2(0.028, 0.016), Vector2(0.028, h - 0.09)], 16); b("globe").lathe(Transform3D(Basis.IDENTITY, Vector3(a, h - 0.09, 0)), [Vector2(0.027, 0), Vector2(0.027, 0.05)], 16); b("metal").lathe(Transform3D(Basis.IDENTITY, Vector3(a, h - 0.04, 0)), [Vector2(0.001, 0), Vector2(0.055, 0), Vector2(0.055, 0.02), Vector2(0.001, 0.04)], 16)
		"y_spot": Form.tube(b("metal"), [Vector3(0, -0.05, 0), Vector3(0, 0.09, 0)], 0.010, 8); var f := Transform3D(Basis(Vector3.RIGHT, -0.25), Vector3(0, 0.08, 0)); b("metal").lathe(f, [Vector2(0.001, 0), Vector2(0.036, 0.01), Vector2(0.044, 0.09), Vector2(0.040, 0.09), Vector2(0.034, 0.06)], 18); b("globe").lathe(f, [Vector2(0.034, 0.066), Vector2(0.001, 0.066)], 18)
		"y_string":
			var n := maxi(8, roundi(w / 0.42)); var l := []; for k in n + 1: var t := float(k) / n; l.append(Vector3((t - 0.5) * w, h - 0.02 - 1.4 * t * (1.0 - t), 0))
			Form.tube(b("dark"), l, 0.005, 5); for q in [-1, 1]: Form.tube(b("metal"), [Vector3(q * w * 0.5, 0, 0), Vector3(q * w * 0.5, h + 0.03, 0)], 0.022, 10); b("metal").lathe(Transform3D(Basis.IDENTITY, Vector3(q * w * 0.5, 0, 0)), [Vector2(0.001, 0), Vector2(0.17, 0), Vector2(0.17, 0.03), Vector2(0.03, 0.05)], 20)
			for k in range(1, n): var p: Vector3 = l[k]; Form.tube(b("dark"), [p, p - Vector3(0, 0.05, 0)], 0.011, 7); b("globe").ball(p - Vector3(0, 0.082, 0), 0.034, 10)
		"y_lantern":
			var r := h * 0.24; for q in [[0.0, 0.03], [h * 0.70, 0.02]]: bx("metal", -r, q[0], -r, r, q[0] + q[1], r)
			for a in [-r, r - 0.012]: for e in [-r, r - 0.012]: bx("metal", a, 0.03, e, a + 0.012, h * 0.70, e + 0.012)
			var t := h * 0.72; b("metal").lathe(Transform3D(Basis(Vector3.UP, PI * 0.25), Vector3(0, t, 0)), [Vector2(r * 1.41, 0), Vector2(r * 0.4, h * 0.14), Vector2(0.001, h * 0.15)], 4); Form.tube(b("metal"), [Vector3(-r * 0.5, h * 0.84, 0), Vector3(-r * 0.4, h * 0.97, 0), Vector3(0, h, 0), Vector3(r * 0.4, h * 0.97, 0), Vector3(r * 0.5, h * 0.84, 0)], 0.005, 6)
			b("globe").lathe(Transform3D(Basis.IDENTITY, Vector3(0, 0.03, 0)), [Vector2(h * 0.09, 0), Vector2(h * 0.09, h * 0.34), Vector2(0.001, h * 0.35)], 16)
			for q in 4: _pane(Transform3D(Basis(Vector3.UP, PI * 0.5 * q), Vector3.ZERO) * Transform3D(Basis.IDENTITY, Vector3(0, 0, r - 0.006)), Rect2(-r, 0.03, r * 2, h * 0.67))
## How high somebody stands at this place of the piece, or NAN beside it. Water is only so deep that the head stays out.
static func high(i: Dictionary, q: Vector2) -> float:
	var W := float(i.get("w", 0.0)) * 0.5; var D := float(i.get("d", 0.0)) * 0.5; var H := float(i.get("h", 0.0)); var a := q.abs()
	match i.key:
		"y_deck":
			if a.x <= W + 0.02 and a.y <= D + 0.02: return H
			var n := stairs(H); var r := H / (n + 1); var s: String = i.get("step", "front"); var out := NAN
			if H > 0.2:
				if (s == "front" and q.y > 0 or s == "all") and a.x <= W: out = a.y - D
				elif s in ["sides", "all"] and a.y <= D: out = a.x - W
				if not is_nan(out) and out >= 0.0 and out < GO * n: return r * (n - floorf(out / GO))
			return NAN
		"y_steps": var n := stairs(H); return H / (n + 1) * (n - floorf(q.y / GO)) if a.x <= W and q.y >= 0.0 and q.y < GO * n else NAN
		"y_patio", "y_path": return 0.035 if a.x <= W and a.y <= D else NAN
		"y_pool":
			if a.x > W + 0.32 or a.y > D + 0.32: return NAN
			if a.x > W or a.y > D: return H + 0.03
			var e := minf(W - a.x, D - a.y); return lerpf(H + 0.03, maxf(H - float(i.deep), H - 1.42), smoothstep(0.0, 0.7, e))
	return NAN
## The colour that people see it has: its flowers, or its cushions. "": none
static func hue(i: Dictionary) -> String:
	if not i.get("tint") is String: return ""
	var own: bool = i.tint != INFO[i.key].set.get("tint", ""); if INFO[i.key].kind != "green": return i.tint if i.key != "y_spa" else ""
	var l: Dictionary = {"y_plant": Flora.PLANTS, "y_pot": Flora.PLANTS, "y_tree": Flora.TREES}.get(i.key, {}); if i.key == "y_bed": return i.tint if own else {"lavender": "#6d62b0", "hydrangea": "#7f95cf", "agapanthus": "#4f66c4", "roses": "#c2405a"}.get(i.model, "")
	var q: Array = l.get(i.get("model", ""), []); return "" if q.size() < 3 else i.tint if own else q[2]
## Where somebody sits on it: the place, which way they look, how high their eyes are, and their hips (0: as for a chair indoors)
static func seat(i: Dictionary) -> Dictionary:
	var o := {"at": Vector3.ZERO, "yaw": 0.0, "eye": 0.0, "hip": 0.0}; if not Craft.INFO.has(i.key) or Craft.INFO[i.key].place != "yard": return o
	var info: Dictionary = Craft.INFO[i.key]; o.eye = info.get("sit", 0.0); o.hip = 0.46
	match i.key:
		"y_table": var m := maxi(1, int(float(i.w) / 0.68)); o.at = Vector3((0.5 / m - 0.5) * float(i.w), 0, float(i.d) * 0.5 + 0.16); o.yaw = PI
		"y_spa": o.at = Vector3(0, 0, -float(i.d) * 0.5 + 0.42); o.eye = float(i.h) + 0.34; o.hip = maxf(0.05, float(i.h) - 0.45)
		"y_lounger": o.at = Vector3(0, 0, -float(i.d) * 0.12); o.hip = float(i.h) + 0.08
		"y_sofa": o.at = Vector3(((0.5 / maxi(1, roundi(float(i.w) / 0.72))) - 0.5) * float(i.w) * 0.8, 0, 0.0); o.hip = 0.40
		"y_egg": o.hip = float(i.h) * 0.5 - 0.30
		"y_hammock": o.hip = 0.52
	return o
