extends SceneTree

func _initialize() -> void:
	call_deferred("run_test")

func run_test() -> void:
	var fauna = load("res://scripts/wildlife/wildlife.gd").new()
	root.add_child(fauna)
	fauna.setup(func(_x: float, _z: float) -> float: return 4.2)
	if fauna.animals.size() != 13:
		push_error("Wildlife catalog incomplete")
		quit(1)
		return
	var pos: Vector3 = fauna.animals[0].pos
	var picked: int = fauna.pick_ray(pos + Vector3(0,0.75,4), Vector3.FORWARD, 10)
	if picked < 0:
		push_error("Wildlife ray picking failed")
		quit(1)
		return
	var saved: Dictionary = fauna.serialize()
	var index: int = fauna.nearest_index(pos, 0.2)
	if index < 0 or fauna.inspect(index).is_empty() or not fauna.apply_damage(index, 100.0):
		push_error("Wildlife interaction failed")
		quit(1)
		return
	if not fauna.restore(saved) or fauna.animals.size() != 13:
		push_error("Wildlife restore failed")
		quit(1)
		return
	fauna._birth(fauna.animals[0], fauna.animals[0])
	var population: Dictionary = fauna.serialize()
	if fauna.animals.size() != 14 or not fauna.restore(population) or fauna.animals.size() != 14:
		push_error("Wildlife birth persistence failed")
		quit(1)
		return
	if fauna.animals[0].dna.uid == fauna.animals[13].dna.uid:
		push_error("Wildlife identity duplicated")
		quit(1)
		return
	fauna.animals[0].age = 1000
	fauna._ecology(5)
	if fauna.animals.size() >= 14:
		push_error("Wildlife death failed")
		quit(1)
		return
	var predator: Dictionary = {}
	var prey: Dictionary = {}
	for animal in fauna.animals:
		if animal.dna.behavior == "aggressive":
			predator = animal
		else:
			prey = animal
	prey.pos = predator.pos
	var before: int = fauna.animals.size()
	fauna._ecology(5)
	if fauna.animals.size() >= before:
		push_error("Wildlife predation failed")
		quit(1)
		return
	print("Wildlife smoke PASS")
	quit(0)
