extends SceneTree

func _initialize() -> void:
	call_deferred("run_test")

func run_test() -> void:
	var c = load("res://scripts/colony/ColonyController.gd").new()
	root.add_child(c)
	c.set_physics_process(false)
	c.height_at = func(_x: float, _z: float): return 4.2
	c.set_trees([{"id":12,"x":2.0,"z":3.0}])
	var checks: Array = []
	checks.append(c.state.disciples.size() == 3)
	checks.append(c.recruit())
	checks.append(Vector2(c.state.disciples.back().x,c.state.disciples.back().z).length() < 10)
	checks.append(c.assign_job(c.state.disciples[0].id,"build"))
	checks.append(c.queue_piece("foundation",2,0,0))
	for i in range(100): c.tick(0.25)
	checks.append(c.state.constructionPieces.size() == 36)
	for d in c.state.disciples:
		d.job = "idle"
		d.schedule = "work"
	var farmer: Dictionary = c.state.disciples[0]
	farmer.job = "farm"
	farmer.x = 10.0
	farmer.z = 10.0
	c.state.production.plots = [{"x":10,"z":10,"crop":"wheat","growth":1.0}]
	var food_before: float = c.state.resources.food
	c.tick(0.25)
	checks.append(c.state.resources.food == food_before + 8)
	var original_pieces: Array = c.state.constructionPieces
	c.state.constructionPieces = [
		{"id":"stairs","kind":"stairs","x":0,"y":2,"z":0,"rotation":0},
		{"id":"upper","kind":"floor","x":0,"y":3,"z":-1,"rotation":0}]
	c.nav_signature = ""
	c.height_at = func(_x: float, _z: float): return 4.2
	var upstairs: Array = c._route({"x":0.0,"z":3.0,"targetY":6.71},Vector2(0,-2))
	checks.append(upstairs.any(func(p): return p.size() == 3 and p[2] > 6.5))
	c.state.constructionPieces = original_pieces
	c.nav_signature = ""
	c.set_obstacles([{"id":2000,"x":-23.0,"z":0.0,"radius":1.4}])
	var route: Array = c._route({"x":-20.0,"z":0.0},Vector2(-26,0))
	checks.append(route.size() > 6)
	checks.append(not c.queue_piece("wall",5,4,5))
	checks.append(c.open_dantian(c.state.disciples[1].id))
	checks.append(c.place_building("altar",10,10))
	checks.append(c.harvest_tree(99))
	checks.append(not c.harvest_tree(99))
	checks.append(c.save_game("user://colony-test.json"))
	c.reset()
	checks.append(c.load_game("user://colony-test.json"))
	checks.append(c.state.constructionPieces.size() == 36)
	var ok := true
	for check in checks:
		if not check: ok = false
	print("Colony tests: ", "PASS" if ok else "FAIL", " ", checks)
	quit(0 if ok else 1)



