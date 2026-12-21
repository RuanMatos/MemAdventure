extends SceneTree

func _initialize() -> void:
	call_deferred("run")

func run() -> void:
	var fx = load("res://scripts/presentation/QiFx.gd").new()
	root.add_child(fx)
	fx.burst(Vector3.ZERO)
	fx.slash(Vector3.ZERO, Vector3.FORWARD)
	var hud = load("res://scripts/presentation/Hud.gd").new()
	root.add_child(hud)
	hud.update_progress({"level": 2, "hp": 80, "max_hp": 100})
	hud.update_colony({"resources": {}, "disciples": []}, {}, 1)
	hud.inspect_wildlife({"name": "Qilin"})
	await create_timer(1.0).timeout
	var success: bool = fx.get_child_count() == 0 and hud.menu.visible
	print("Presentation tests: ", "PASS" if success else "FAIL")
	quit(0 if success else 1)
