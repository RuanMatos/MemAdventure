extends SceneTree

var failures := 0

func check(condition: bool, message: String) -> void:
	if not condition:
		failures += 1
		push_error(message)

func _initialize() -> void:
	call_deferred("run_tests")

func run_tests() -> void:
	var scene = load("res://scenes/island.tscn").instantiate()
	root.add_child(scene)
	for i in range(8):
		await physics_frame
	var player = scene.player
	check(is_instance_valid(player), "Player missing")
	check(scene.trees.size() > 0, "Trees missing")
	check(abs(player.position.y - scene.terrain.height_at(player.position.x, player.position.z)) < 0.3, "Player not on ground")
	var space: PhysicsDirectSpaceState3D = scene.get_world_3d().direct_space_state
	var ray := PhysicsRayQueryParameters3D.create(Vector3(0, 60, 2), Vector3(0, -10, 2))
	ray.collision_mask = 2
	ray.exclude = [player.get_rid()]
	var hit := space.intersect_ray(ray)
	check(not hit.is_empty(), "Terrain collision missing")
	if not hit.is_empty():
		check(abs(hit.position.y - scene.terrain.height_at(0, 2)) < 0.1, "Terrain collision height mismatch")
	var garden_ray := PhysicsRayQueryParameters3D.create(Vector3(5.4,7.2,38.3),Vector3(5.4,5.55,38.3))
	garden_ray.exclude = [player.get_rid()]
	var garden_hit := space.intersect_ray(garden_ray)
	check(not garden_hit.is_empty(), "Garden pavilion floor collision missing")
	if not garden_hit.is_empty():
		check(garden_hit.position.y > 5.9, "Garden ray hit terrain instead of pavilion")
	check(abs(scene.terrain.height_at(0,27) - 5.5) < 0.01, "Garden plot not level")
	check(not scene.colony.can_place_piece("foundation",0,0,14), "Garden plot allows overlapping construction")
	check(abs(scene.terrain.height_at(30,-15) - 12.09) < 0.01, "Village plot not level")
	var village_ray := PhysicsRayQueryParameters3D.create(Vector3(30,13.4,-15),Vector3(30,12.09,-15))
	village_ray.exclude = [player.get_rid()]
	check(not space.intersect_ray(village_ray).is_empty(), "Village foundation collision missing")
	var tree: Dictionary = scene.trees[0]
	var tree_pos: Vector3 = tree["pos"]
	var tree_ray := PhysicsRayQueryParameters3D.create(tree_pos + Vector3(2, 1, 0), tree_pos + Vector3(-2, 1, 0))
	tree_ray.exclude = [player.get_rid()]
	var tree_hit := space.intersect_ray(tree_ray)
	check(not tree_hit.is_empty() and tree_hit.get("collider") == tree["body"], "Tree collision missing")
	player.position = Vector3(tree_pos.x + 1, tree_pos.y + 0.2, tree_pos.z)
	scene._set_mode(false)
	var old_wood: float = scene.colony.state.resources.wood
	scene._harvest()
	check(scene.colony.state.resources.wood == old_wood + 8, "Harvest did not yield wood")
	check(tree["removed"], "Harvest did not mark tree removed")
	await process_frame
	check(tree.body.collision_layer == 0, "Harvest collider still enabled")
	var key := InputEventKey.new()
	key.physical_keycode = KEY_V
	key.pressed = true
	player._unhandled_input(key)
	check(player.first_person and not player.model.visible, "First-person camera toggle failed")
	player._unhandled_input(key)
	check(not player.first_person and player.model.visible, "Third-person camera toggle failed")
	check(scene.progress.spend_qi(12), "Qi spending failed")
	check(scene.progress.add_xp(100) and scene.progress.state.level == 2, "Level up failed")
	scene._set_mode(true)
	scene._command("select:" + str(scene.colony.state.disciples[0].id))
	check(not scene.selected_disciple.is_empty(), "Disciple selection failed")
	scene._command("speed:0")
	check(scene.colony.speed == 0, "Pause failed")
	scene._save_game()
	var saved_wood: float = scene.colony.state.resources.wood
	scene.colony.state.resources.wood = 0
	scene._load_game()
	check(scene.colony.state.resources.wood == saved_wood, "Save restore failed")
	check(scene.progress.state.level == 2, "Progress restore failed")
	check(scene.wildlife.animals.size() > 0, "Wildlife missing")
	print("Godot smoke tests: ", "PASS" if failures == 0 else "FAIL", " (", failures, " failures)")
	quit(0 if failures == 0 else 1)
