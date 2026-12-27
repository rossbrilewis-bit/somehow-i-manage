extends Node
# Prints what each job ought to cost: godot --headless --path . res://dev/worth.tscn -- id id
func _ready() -> void:
	for a in OS.get_cmdline_user_args(): var j := Jobs.find(a).duplicate(true); print(a, " ", Jobs.worth(j), " ", Plot.advice(j.style))
	get_tree().quit()
