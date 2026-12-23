extends Node3D

const Terrain = preload("res://scripts/terrain.gd")
const Player = preload("res://scripts/player.gd")
const GROUND_SHADER = preload("res://shaders/ground.gdshader")
const WATER_SHADER = preload("res://shaders/water.gdshader")
const Colony = preload("res://scripts/colony/ColonyController.gd")
const ColonyView = preload("res://scripts/colony/ColonyView.gd")
const Wildlife = preload("res://scripts/wildlife/wildlife.gd")
const Hud = preload("res://scripts/presentation/Hud.gd")
const QiFx = preload("res://scripts/presentation/QiFx.gd")
const Progress = preload("res://scripts/player_progress.gd")
const Tactical = preload("res://scripts/tactical_camera.gd")
const Atmosphere = preload("res://scripts/atmosphere.gd")
const WuxiaGarden = preload("res://scripts/wuxia_garden.gd")
const GardenSite = preload("res://scripts/garden_site.gd")
const VillageSite = preload("res://scripts/village_site.gd")
const WuxiaVillage = preload("res://scripts/wuxia_village.gd")

var terrain := Terrain.new()
var player
var colony
var colony_view
var wildlife
var hud
var fx
var tactical_camera
var progress := Progress.new()
var tactical := true
var modal := false
var selected_disciple := ""
var placement := ""
var placement_level := 0
var placement_rotation := 0
var moving_disciple := ""
var sync_time := 0.0
var tree_visibility := ""
var preview: MeshInstance3D
var preview_cell := Vector2i(9999,9999)
var preview_materials: Array[StandardMaterial3D] = []
var atmosphere
var sun: DirectionalLight3D
var last_colony_log := ""
var trees: Array[Dictionary] = []
var batches: Dictionary = {}
var transforms: Dictionary = {}
var colors: Dictionary = {}
var wood := 0
var status: Label
var meter: Label
var meter_time := 0.0
var frame_times: Array[float] = []
var rng := RandomNumberGenerator.new()

func _ready() -> void:
	rng.seed = 8848
	_setup_environment()
	_setup_terrain()
	add_child(WuxiaGarden.new())
	var village := WuxiaVillage.new()
	village.height_at = terrain.height_at
	add_child(village)
	_setup_water()
	_setup_obstacles()
	_setup_grass()
	player = Player.new()
	player.character_variant = str(progress.state.get("character_variant", "male"))
	player.position = Vector3(0, terrain.height_at(0, 8) + 0.12, 8)
	add_child(player)
	player.harvest_requested.connect(_harvest)
	player.qi_requested.connect(_cast_qi)
	_setup_systems()
	_setup_hud()

func _setup_systems() -> void:
	colony = Colony.new()
	colony.height_at = terrain.height_at
	colony.set_trees(terrain.data.obstacles.filter(func(o): return o.kind == "tree"))
	colony.set_obstacles(terrain.data.obstacles)
	add_child(colony)
	atmosphere = Atmosphere.new()
	add_child(atmosphere)
	atmosphere.setup(sun)
	colony_view = ColonyView.new()
	colony_view.height_at = terrain.height_at
	add_child(colony_view)
	wildlife = Wildlife.new()
	add_child(wildlife)
	wildlife.setup(terrain.height_at)
	wildlife.defeated.connect(func(dna): progress.add_xp(25); hud.log_event("Criatura derrotada · +25 XP"))
	wildlife.life_event.connect(_life_event)
	fx = QiFx.new()
	add_child(fx)
	tactical_camera = Tactical.new()
	tactical_camera.height_at = terrain.height_at
	add_child(tactical_camera)
	tactical_camera.world_clicked.connect(_tactical_click)
	tactical_camera.world_commanded.connect(_tactical_command)
	tactical_camera.world_hovered.connect(_preview_at)
	hud = Hud.new()
	add_child(hud)
	hud.command_requested.connect(_command)
	hud.modal_changed.connect(_modal_changed)
	preview = MeshInstance3D.new()
	var mesh := BoxMesh.new()
	mesh.size = Vector3(1.95,0.08,1.95)
	preview.mesh = mesh
	preview.visible = false
	add_child(preview)
	for color in [Color(0.18,0.75,0.48,0.55),Color(0.9,0.25,0.18,0.55)]:
		var material := StandardMaterial3D.new()
		material.albedo_color = color
		material.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
		preview_materials.append(material)
	_set_mode(true)
	_sync_systems()
	hud.log_event("Seita Azure Jade · B alterna a câmera")

func _set_mode(value: bool) -> void:
	tactical = value
	placement = ""
	moving_disciple = ""
	preview.visible = false
	_update_controls()
	if tactical:
		tactical_camera.focus(Vector3(0, terrain.height_at(0,0), 0))
		tactical_camera.activate(true)
	else:
		tactical_camera.activate(false)
		player.camera.make_current()

func _update_controls() -> void:
	player.set_enabled(not tactical and not modal)
	tactical_camera.active = tactical and not modal
	if modal:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE

func _modal_changed(open: bool) -> void:
	modal = open
	_update_controls()

func _sync_systems() -> void:
	colony_view.selection = selected_disciple
	colony_view.sync(colony.state)
	hud.selected_disciple_id = selected_disciple
	hud.update_colony(colony.state, colony.conditions(), colony.speed)
	hud.update_wildlife(wildlife.animals)
	if not colony.state.jianghuLog.is_empty():
		var latest: String = colony.state.jianghuLog[0]
		if latest != last_colony_log:
			last_colony_log = latest
			hud.log_event(latest)
	hud.update_progress(progress.state)
	hud.set_panel_data("SYSTEM", ["Reino · " + str(progress.state.realm),
		"Personagem · " + ("Feminino" if str(progress.state.get("character_variant", "male")) == "female" else "Masculino"),
		"STR %d · AGI %d · QI %d · PER %d" % [progress.state.stats.str,progress.state.stats.agi,progress.state.stats.qi,progress.state.stats.per],
		"B · alternar câmera", "V · câmera pessoal", "J · Jardim Wuxia", "L · Bairro Wuxia", "Clique · selecionar ou posicionar"],
		{"Espadachim (Masculino)":"character:male","Espadachim (Feminino)":"character:female","Salvar jogo":"save","Carregar jogo":"load"})
	var key := JSON.stringify(colony.state.harvestedTrees)
	if key != tree_visibility:
		tree_visibility = key
		for tree in trees:
			var removed: bool = tree.id in colony.state.harvestedTrees
			if removed == tree.removed: continue
			tree.removed = removed
			tree.body.collision_layer = 0 if removed else 1
			tree.body.collision_mask = 0 if removed else 1
			for part in tree.parts:
				var transform_value: Transform3D = transforms[part[0]][part[1]]
				if removed:
					transform_value = Transform3D(Basis.IDENTITY.scaled(Vector3.ONE * 0.00001), Vector3(0,-1000,0))
				batches[part[0]].set_instance_transform(part[1], transform_value)

func _setup_environment() -> void:
	var env := Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var atmosphere := ProceduralSkyMaterial.new()
	atmosphere.sky_top_color = Color("183953")
	atmosphere.sky_horizon_color = Color("91b7bb")
	atmosphere.ground_bottom_color = Color("313e3b")
	atmosphere.ground_horizon_color = Color("91b7bb")
	sky.sky_material = atmosphere
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.55
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.fog_enabled = true
	env.fog_light_color = Color("9db9bd")
	env.fog_density = 0.002
	var world_env := WorldEnvironment.new()
	world_env.environment = env
	add_child(world_env)
	sun = DirectionalLight3D.new()
	sun.rotation_degrees = Vector3(-48, -35, 0)
	sun.light_color = Color("ffe6bb")
	sun.light_energy = 1.05
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 65
	add_child(sun)

func _setup_terrain() -> void:
	var mesh := terrain.make_mesh()
	var ground := MeshInstance3D.new()
	ground.mesh = mesh
	var material := ShaderMaterial.new()
	material.shader = GROUND_SHADER
	ground.material_override = material
	add_child(ground)
	var body := StaticBody3D.new()
	body.collision_layer = 3
	var collision := CollisionShape3D.new()
	collision.shape = mesh.create_trimesh_shape()
	body.add_child(collision)
	add_child(body)

func _setup_water() -> void:
	var plane := PlaneMesh.new()
	plane.size = Vector2(160, 160)
	var water := MeshInstance3D.new()
	water.mesh = plane
	var material := ShaderMaterial.new()
	material.shader = WATER_SHADER
	water.material_override = material
	water.position.y = 0.02
	add_child(water)
	var surface := StaticBody3D.new()
	var shape := BoxShape3D.new()
	shape.size = Vector3(160,0.1,160)
	var collision := CollisionShape3D.new()
	collision.shape = shape
	surface.position.y = -0.35
	surface.add_child(collision)
	add_child(surface)

func _batch_add(key: String, transform: Transform3D, color: Color) -> int:
	if not transforms.has(key):
		transforms[key] = []
		colors[key] = []
	var index: int = transforms[key].size()
	transforms[key].append(transform)
	colors[key].append(color)
	return index

func _transform(pos: Vector3, scale_value: Vector3, angle := 0.0) -> Transform3D:
	return Transform3D(Basis(Vector3.UP, angle).scaled_local(scale_value), pos)

func _setup_obstacles() -> void:
	for item in terrain.data["obstacles"]:
		var x := float(item["x"])
		var z := float(item["z"])
		var y := float(item["y"])
		var radius := float(item["radius"])
		var height := float(item["height"])
		var kind := str(item["kind"])
		var pos := Vector3(x, y, z)
		var body := StaticBody3D.new()
		body.position = pos
		var collision := CollisionShape3D.new()
		var shape := CylinderShape3D.new()
		shape.radius = maxf(0.08, radius)
		shape.height = maxf(0.2, height)
		collision.shape = shape
		collision.position.y = height * 0.5
		body.add_child(collision)
		add_child(body)
		if kind == "tree":
			body.set_meta("tree_id", int(item["id"]))
			var parts: Array = []
			var trunk_index := _batch_add("trunk", _transform(pos + Vector3.UP * height * 0.5, Vector3(radius, height, radius)), Color("66503a"))
			parts.append(["trunk", trunk_index])
			if int(item["id"]) < 1000:
				for layer in range(3):
					var width := height * (0.24 - layer * 0.045)
					var tint := Color("345944").lerp(Color("68805a"), rng.randf() * 0.7)
					var index := _batch_add("pine", _transform(pos + Vector3.UP * height * (0.53 + layer * 0.16), Vector3(width, height * 0.34, width), rng.randf() * TAU), tint)
					parts.append(["pine", index])
			else:
				for stem in range(2):
					var offset := Vector3(cos(stem * PI + 0.6), 0, sin(stem * PI + 0.6)) * radius * 1.7
					var stem_height := height * (0.83 + stem * 0.1)
					var index := _batch_add("trunk", _transform(pos + offset + Vector3.UP * stem_height * 0.5, Vector3(radius * 0.65, stem_height, radius * 0.65)), Color("6d8153"))
					parts.append(["trunk", index])
				for layer in range(3):
					var index := _batch_add("leaf", _transform(pos + Vector3.UP * height * (0.62 + layer * 0.15), Vector3(height * 0.16, height * 0.12, height * 0.16), rng.randf() * TAU), Color("5e8051"))
					parts.append(["leaf", index])
			trees.append({"id": int(item["id"]), "pos": pos, "body": body, "parts": parts, "removed": false})
		elif kind == "rock":
			_batch_add("rock", _transform(pos + Vector3.UP * height * 0.5, Vector3(radius, height * 0.55, radius), rng.randf() * TAU), Color("606c70").lerp(Color("88887a"), rng.randf() * 0.5))
		else:
			_batch_add("crystal", _transform(pos + Vector3.UP * height * 0.5, Vector3(radius, height, radius), rng.randf() * TAU), Color("68cfca"))
	_flush_batches()

func _flush_batches() -> void:
	var meshes: Dictionary = {}
	var trunk := CylinderMesh.new()
	trunk.top_radius = 0.7
	trunk.bottom_radius = 1.0
	trunk.height = 1
	trunk.radial_segments = 7
	meshes["trunk"] = trunk
	meshes["pine"] = _make_pine()
	meshes["leaf"] = _make_bamboo_leaves()
	var rock := SphereMesh.new()
	rock.radius = 1
	rock.height = 2
	rock.radial_segments = 7
	rock.rings = 3
	meshes["rock"] = rock
	var crystal := CylinderMesh.new()
	crystal.top_radius = 0
	crystal.bottom_radius = 1
	crystal.height = 1
	crystal.radial_segments = 5
	meshes["crystal"] = crystal
	for key in transforms:
		var material := StandardMaterial3D.new()
		material.vertex_color_use_as_albedo = true
		material.roughness = 0.85
		if key == "crystal":
			material.emission_enabled = true
			material.emission = Color("247d81")
			material.emission_energy_multiplier = 0.6
		material.cull_mode = BaseMaterial3D.CULL_DISABLED
		var mesh: Mesh = meshes[key]
		mesh.surface_set_material(0, material)
		var multi := MultiMesh.new()
		multi.transform_format = MultiMesh.TRANSFORM_3D
		multi.use_colors = true
		multi.mesh = mesh
		multi.instance_count = transforms[key].size()
		for i in range(multi.instance_count):
			multi.set_instance_transform(i, transforms[key][i])
			multi.set_instance_color(i, (colors[key][i] as Color).srgb_to_linear())
		var instance := MultiMeshInstance3D.new()
		instance.multimesh = multi
		add_child(instance)
		batches[key] = multi

func _make_pine() -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var rings: Array = []
	var sides := 13
	for level in range(4):
		var ring := PackedVector3Array()
		var radius: float = [1.0, 0.79, 0.43, 0.025][level]
		var elevation: float = [-0.5, -0.20, 0.15, 0.5][level]
		for side in range(sides):
			var angle := TAU * side / sides
			var r := radius * (0.86 + 0.14 * cos(side * 2.4 + level))
			var y := elevation + (0.08 * sin(side * 2.8) if level == 0 else 0.0)
			ring.append(Vector3(cos(angle) * r, y, sin(angle) * r))
		rings.append(ring)
	for level in range(3):
		for side in range(sides):
			var next := (side + 1) % sides
			var a: Vector3 = rings[level][side]
			var b: Vector3 = rings[level][next]
			var c: Vector3 = rings[level + 1][side]
			var d: Vector3 = rings[level + 1][next]
			for point in [a, c, b, b, c, d]:
				surface.add_vertex(point)
	surface.generate_normals()
	return surface.commit()

func _make_bamboo_leaves() -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(24):
		var angle := i * 2.39996
		var direction := Vector3(cos(angle), 0.25 + 0.35 * sin(i * 1.7), sin(angle))
		var side := Vector3(-sin(angle), 0, cos(angle))
		var base := Vector3.UP * (float(i % 4) - 1.5) * 0.14
		var middle := base + direction * 0.52 + Vector3.UP * 0.15
		var tip := base + direction * (0.85 + 0.12 * sin(i)) - Vector3.UP * 0.10
		var left := middle + side * 0.11
		var right := middle - side * 0.11
		for point in [base, left, middle, base, middle, right, left, tip, middle, middle, tip, right]:
			surface.add_vertex(point)
	surface.generate_normals()
	return surface.commit()

func _setup_grass() -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for blade in range(3):
		var angle := blade * TAU / 3.0
		var side := Vector3(cos(angle), 0, sin(angle)) * 0.035
		var tip := Vector3(sin(angle) * 0.1, 0.32 + blade * 0.035, cos(angle) * 0.1)
		surface.add_vertex(-side)
		surface.add_vertex(side)
		surface.add_vertex(tip)
	surface.generate_normals()
	var mesh := surface.commit()
	var mat := StandardMaterial3D.new()
	mat.albedo_color = Color("70834e")
	mat.cull_mode = BaseMaterial3D.CULL_DISABLED
	mesh.surface_set_material(0, mat)
	var multi := MultiMesh.new()
	multi.transform_format = MultiMesh.TRANSFORM_3D
	multi.mesh = mesh
	multi.instance_count = 18000
	var count := 0
	for i in range(18000):
		var x := rng.randf_range(-65, 65)
		var z := rng.randf_range(-65, 65)
		var y := terrain.height_at(x, z)
		if y < 0.45 or y > 13 or GardenSite.contains(x,z,1.0) or VillageSite.contains(x,z,1.0):
			continue
		var scale_value := rng.randf_range(0.55, 1.4)
		multi.set_instance_transform(count, _transform(Vector3(x, y - 0.025, z), Vector3.ONE * scale_value, rng.randf() * TAU))
		count += 1
	multi.visible_instance_count = count
	var grass := MultiMeshInstance3D.new()
	grass.multimesh = multi
	grass.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(grass)

func _harvest() -> void:
	var best := -1
	var distance := 3.5
	for i in range(trees.size()):
		if trees[i]["removed"]:
			continue
		var pos: Vector3 = trees[i]["pos"]
		var d := Vector2(pos.x - player.position.x, pos.z - player.position.z).length()
		if d < distance:
			distance = d
			best = i
	if best < 0:
		hud.log_event("Aproxime-se de uma árvore para coletar.")
		return
	var tree: Dictionary = trees[best]
	if colony.harvest_tree(tree.id):
		hud.log_event("Árvore coletada · +8 madeira")
		_sync_systems()

func _cast_qi(origin: Vector3, direction: Vector3) -> void:
	if not progress.spend_qi(12):
		hud.log_event("Qi insuficiente.")
		return
	var point: Vector3 = player.global_position + Vector3.UP * 1.3 + direction * 2.0
	fx.slash(point, direction)
	var index: int = wildlife.pick_ray(origin, direction, 8.0)
	if index >= 0:
		fx.burst(point)
		if wildlife.apply_damage(index, 25):
			hud.log_event("Criatura derrotada.")
	hud.update_progress(progress.state)

func _life_event(kind: String, _dna: Dictionary, position_value: Vector3) -> void:
	if is_instance_valid(fx) and kind in ["birth","predation"]:
		var camera := get_viewport().get_camera_3d()
		if camera and camera.global_position.distance_to(position_value) < 25:
			fx.burst(position_value + Vector3.UP * 0.5)
	atmosphere.update_weather(colony.conditions())

func _unhandled_input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_L and tactical and not modal:
		tactical_camera.focus(Vector3(36,8,3))
		hud.log_event("Camera focada no Bairro Wuxia.")
	elif event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_J and tactical and not modal:
		tactical_camera.focus(Vector3(GardenSite.CENTER.x, GardenSite.LEVEL, GardenSite.CENTER.y))
		hud.log_event("Câmera focada no Jardim Wuxia.")
	elif event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_B and not modal:
		_set_mode(not tactical)
	elif event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_ESCAPE and not modal:
		placement = ""
		moving_disciple = ""
		preview.visible = false
	elif event is InputEventKey and event.pressed and not event.echo and event.physical_keycode == KEY_R and placement.begins_with("build:"):
		placement_rotation = (placement_rotation + 1) % 4

func _preview_at(point: Vector3) -> void:
	if not tactical or placement.is_empty() or not placement.begins_with("build:"):
		preview.visible = false
		return
	var kind := placement.trim_prefix("build:")
	var x := roundi(point.x / 2.0)
	var z := roundi(point.z / 2.0)
	var cell := Vector2i(x,z)
	if cell == preview_cell and preview.visible: return
	preview_cell = cell
	var valid := _valid_piece(kind,x,placement_level,z)
	preview.position = Vector3(x*2,colony_view.piece_height(placement_level)+0.05,z*2)
	preview.material_override = preview_materials[0 if valid else 1]
	preview.visible = true

func _valid_piece(kind: String, x: int, y: int, z: int) -> bool:
	if not colony.can_place_piece(kind,x,y,z): return false
	var wx := x * 2.0
	var wz := z * 2.0
	if Vector2(wx,wz).length() > 65: return false
	var cost: Array = Colony.COSTS[kind]
	if colony.state.resources.wood < cost[0] or colony.state.resources.stone < cost[1]: return false
	for plot in colony.state.production.plots:
		if abs(plot.x-wx)<2 and abs(plot.z-wz)<2: return false
	for b in colony.state.buildings:
		if Vector2(b.x-wx,b.z-wz).length()<3.5: return false
	if y == 0:
		for dx in [-0.9,0.9]:
			for dz in [-0.9,0.9]:
				if absf(terrain.height_at(wx+dx,wz+dz)-4.2)>0.65: return false
	return true

func _tactical_click(point: Vector3, collider: Object) -> void:
	if not tactical or modal: return
	if not placement.is_empty():
		var success := false
		if placement.begins_with("build:"):
			var kind := placement.trim_prefix("build:")
			var x := roundi(point.x/2)
			var z := roundi(point.z/2)
			if _valid_piece(kind,x,placement_level,z):
				success = colony.queue_piece(kind,x,placement_level,z,placement_rotation)
		elif placement.begins_with("building:"):
			success = colony.place_building(placement.trim_prefix("building:"),point.x,point.z)
		elif placement.begins_with("crop:"):
			success = colony.plant(placement.trim_prefix("crop:"),roundi(point.x/2)*2,roundi(point.z/2)*2)
		hud.log_event("Ordem registrada." if success else "Posição ou recursos inválidos.")
		_sync_systems()
		return
	if not moving_disciple.is_empty():
		colony.command_move(moving_disciple,point.x,point.z)
		moving_disciple = ""
		hud.log_event("Destino definido.")
		return
	if is_instance_valid(collider) and collider.has_meta("tree_id"):
		colony.harvest_tree(int(collider.get_meta("tree_id")))
		_sync_systems()
		return
	var disciple: String = colony_view.pick_disciple(point,1.1)
	if not disciple.is_empty():
		_select_disciple(disciple)
		hud.show_panel("Seita")
		hud.set_open(true)
		return
	var origin: Vector3 = tactical_camera.project_ray_origin(get_viewport().get_mouse_position())
	var direction: Vector3 = tactical_camera.project_ray_normal(get_viewport().get_mouse_position())
	var animal: int = wildlife.pick_ray(origin,direction)
	if animal >= 0:
		hud.inspect_wildlife(wildlife.inspect(animal))
	else:
		_select_disciple("")

func _select_disciple(id: String) -> void:
	selected_disciple = id
	colony_view.selection = id
	hud.selected_disciple_id = id
	hud.update_colony(colony.state,colony.conditions(),colony.speed)

func _tactical_command(point: Vector3) -> void:
	var id := moving_disciple if not moving_disciple.is_empty() else selected_disciple
	if not id.is_empty() and colony.command_move(id,point.x,point.z,point.y):
		moving_disciple = ""
		hud.log_event("Destino definido.")

func _command(command: String) -> void:
	var parts := command.split(":")
	preview_cell = Vector2i(9999,9999)
	match parts[0]:
		"recruit": colony.recruit()
		"speed": colony.speed = clampf(float(parts[1]),0,4)
		"dantian": colony.open_dantian(parts[1])
		"job": colony.assign_job(parts[1],parts[2])
		"schedule": colony.set_schedule(parts[1],parts[2])
		"select": _select_disciple(parts[1])
		"move":
			moving_disciple = parts[1]
			placement = ""
			hud.set_open(false)
			hud.log_event("Clique no destino do discípulo.")
		"build", "building", "crop":
			placement = command
			if parts[0] == "build":
				placement_level = 0 if parts[1] == "foundation" else 1 if parts[1] == "floor" else 3 if parts[1] == "roof" else 2
			hud.set_open(false)
			if not tactical: _set_mode(true)
			placement = command
			hud.log_event("Clique no terreno para posicionar.")
		"rotate": placement_rotation = (placement_rotation + 1) % 4
		"level": placement_level = clampi(placement_level + int(parts[1]),0,9)
		"locate":
			for i in range(wildlife.animals.size()):
				if str(wildlife.animals[i].dna.uid) == parts[1]:
					var point: Vector3 = wildlife.animals[i].pos
					if not tactical: _set_mode(true)
					tactical_camera.focus(point)
					wildlife.inspect(i)
					hud.set_open(false)
					break
		"cancel_build":
			if placement != "":
				placement = ""
				preview.visible = false
			else:
				colony.remove_last()
		"character":
			if parts.size() > 1:
				progress.set_character_variant(parts[1])
				player.set_character_model(parts[1])
				hud.log_event("Personagem · " + ("Espadachim (Feminino)" if parts[1] == "female" else "Espadachim (Masculino)"))
		"save": _save_game()
		"load": _load_game()
	_sync_systems()

func _save_game() -> void:
	var p: Vector3 = player.position
	var data := {"version":1,"progress":progress.state,"colony":colony.state,"speed":colony.speed,
		"wildlife":wildlife.serialize(),"position":[p.x,p.y,p.z]}
	var file := FileAccess.open("user://game.json",FileAccess.WRITE)
	if file:
		file.store_string(JSON.stringify(data))
		hud.log_event("Jogo salvo.")
	else:
		hud.log_event("Não foi possível salvar.")

func _load_game() -> void:
	if not FileAccess.file_exists("user://game.json"):
		hud.log_event("Nenhum save encontrado.")
		return
	var data = JSON.parse_string(FileAccess.get_file_as_string("user://game.json"))
	if not data is Dictionary or data.get("version") != 1 or not data.get("colony") is Dictionary or not data.get("position") is Array:
		hud.log_event("Save inválido.")
		return
	var candidate: Dictionary = data.colony
	for key in ["resources","disciples","constructionPieces","buildings","buildOrders","production","elapsedSeconds","harvestedTrees","nextId"]:
		if not candidate.has(key):
			hud.log_event("Save incompleto.")
			return
	if data.position.size() != 3:
		hud.log_event("Posição inválida.")
		return
	var validation = Progress.new()
	if not validation.restore(data.get("progress")) or not wildlife.restore(data.get("wildlife",{})):
		hud.log_event("Save inválido.")
		return
	progress = validation
	player.set_character_model(str(progress.state.get("character_variant", "male")))
	colony.state = candidate
	colony.nav_signature = ""
	colony.speed = clampf(float(data.get("speed",1)),0,4)
	player.position = Vector3(float(data.position[0]),float(data.position[1]),float(data.position[2]))
	player.velocity = Vector3.ZERO
	placement = ""
	_set_mode(true)
	_sync_systems()
	hud.log_event("Jogo carregado.")

func _setup_hud() -> void:
	var layer := CanvasLayer.new()
	add_child(layer)
	meter = Label.new()
	meter.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	meter.offset_left = -320
	meter.offset_right = -20
	meter.offset_top = 20
	meter.offset_bottom = 44
	meter.horizontal_alignment = HORIZONTAL_ALIGNMENT_RIGHT
	meter.add_theme_color_override("font_color", Color("bde6d3"))
	meter.add_theme_color_override("font_shadow_color", Color("10262b"))
	meter.add_theme_constant_override("shadow_offset_x", 2)
	meter.add_theme_constant_override("shadow_offset_y", 2)
	layer.add_child(meter)
	var hint := Label.new()
	hint.text = "B modo · WASD mover · V câmera · E coletar · Tab/K sistema · R girar · Esc cancelar"
	hint.set_anchors_preset(Control.PRESET_CENTER_BOTTOM)
	hint.offset_left = -380
	hint.offset_right = 380
	hint.offset_top = -40
	hint.offset_bottom = -14
	hint.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hint.add_theme_color_override("font_shadow_color", Color("10262b"))
	hint.add_theme_constant_override("shadow_offset_x", 2)
	hint.add_theme_constant_override("shadow_offset_y", 2)
	layer.add_child(hint)

func _process(delta: float) -> void:
	if colony:
		progress.regenerate(delta)
		sync_time += delta
		if sync_time >= 0.25:
			sync_time = 0
			_sync_systems()
	meter_time += delta
	frame_times.append(delta * 1000.0)
	if meter_time >= 2.0 and meter:
		frame_times.sort()
		var p95_index := maxi(0, int(ceil(frame_times.size() * 0.95)) - 1)
		meter.text = "%d FPS · p95 %.1f ms · pico %.1f ms" % [Engine.get_frames_per_second(), frame_times[p95_index], frame_times.back()]
		frame_times.clear()
		meter_time = 0
