extends Node3D

var height_at: Callable
var structures := Node3D.new()
var actors := Node3D.new()
var crops := Node3D.new()
var structure_key := ""
var crop_key := ""
var people: Dictionary = {}
var last_positions: Dictionary = {}
var targets: Dictionary = {}
var animations: Dictionary = {}
var moving: Dictionary = {}
var crop_nodes: Array[Node3D] = []
var selection := ""
var marker: MeshInstance3D

var stone := _material("56676a")
var timber := _material("784734")
var dark_wood := _material("473329")
var roof := _material("38766f")
var gold := _material("c4a565")
var plaster := _material("c7b99a")
var jade := _material("65c8b7", true)

const DISCIPLE_MALE_SCENE: PackedScene = preload("res://assets/tripo/rigged/wuxia_swordsman_rigged.glb")
const DISCIPLE_FEMALE_SCENE: PackedScene = preload("res://assets/tripo/rigged/wuxia_swordswoman_rigged.glb")

func _pick_disciple_scene(id: String) -> PackedScene:
	var h := absi(id.hash())
	return DISCIPLE_FEMALE_SCENE if (h % 2 == 1) else DISCIPLE_MALE_SCENE

func _material(hex: String, glow := false) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = Color(hex)
	m.roughness = 0.8
	m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if glow:
		m.emission_enabled = true
		m.emission = Color(hex)
		m.emission_energy_multiplier = 0.5
	return m

func _ready() -> void:
	add_child(structures)
	add_child(actors)
	add_child(crops)
	var ring := TorusMesh.new()
	ring.inner_radius = 0.45
	ring.outer_radius = 0.51
	ring.material = jade
	marker = MeshInstance3D.new()
	marker.mesh = ring
	marker.visible = false
	add_child(marker)

func box(parent: Node3D, pos: Vector3, dimensions: Vector3, mat: Material) -> void:
	var mesh := BoxMesh.new()
	mesh.size = dimensions
	mesh.material = mat
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.position = pos
	parent.add_child(node)

func solid(parent: Node3D, pos: Vector3, dimensions: Vector3) -> void:
	var body := StaticBody3D.new()
	var shape := BoxShape3D.new()
	shape.size = dimensions
	var collision := CollisionShape3D.new()
	collision.shape = shape
	body.position = pos
	body.add_child(collision)
	parent.add_child(body)

func cylinder(parent: Node3D, pos: Vector3, radius: float, height: float, mat: Material, sides := 16) -> void:
	var mesh := CylinderMesh.new()
	mesh.top_radius = radius
	mesh.bottom_radius = radius
	mesh.height = height
	mesh.radial_segments = sides
	mesh.material = mat
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.position = pos
	parent.add_child(node)

func crystal(parent: Node3D, pos: Vector3, scale_value: Vector3) -> void:
	var mesh := PrismMesh.new()
	mesh.size = scale_value
	mesh.material = jade
	var node := MeshInstance3D.new()
	node.mesh = mesh
	node.position = pos
	parent.add_child(node)

func piece_height(y: int) -> float:
	return 4.0 if y == 0 else 4.25 if y == 1 else 4.38 + (y - 2) * 2.2

func _roof_tile(parent: Node3D) -> void:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	var a := Vector3(-1.05, 0.12, 1.05)
	var b := Vector3(1.05, 0.12, 1.05)
	var c := Vector3(-1.05, 0.48, -1.05)
	var d := Vector3(1.05, 0.48, -1.05)
	for p in [a,c,b,b,c,d]:
		surface.add_vertex(p)
	surface.generate_normals()
	var mesh := surface.commit()
	mesh.surface_set_material(0, roof)
	var tile := MeshInstance3D.new()
	tile.mesh = mesh
	parent.add_child(tile)
	box(parent, Vector3(0,0.10,1.04), Vector3(2.1,0.10,0.10), dark_wood)

func _piece(p: Dictionary) -> Node3D:
	var node := Node3D.new()
	node.position = Vector3(float(p.x)*2, piece_height(int(p.y)), float(p.z)*2)
	node.rotation.y = -int(p.get("rotation",0)) * PI / 2
	var kind: String = p.kind
	match kind:
		"foundation":
			box(node, Vector3(0,0.18,0), Vector3(1.98,0.36,1.98), stone)
			solid(node, Vector3(0,0.18,0), Vector3(1.98,0.36,1.98))
		"floor":
			for i in range(5):
				box(node, Vector3(-0.8+i*0.4,0.06,0), Vector3(0.39,0.12,1.99), timber)
			solid(node, Vector3(0,0.06,0), Vector3(1.98,0.12,1.98))
		"wall", "door":
			if kind == "wall":
				box(node, Vector3(0,1.05,0), Vector3(1.95,2.1,0.22), plaster)
				solid(node, Vector3(0,1.05,0), Vector3(1.95,2.1,0.22))
			else:
				for x in [-0.83,0.83]:
					box(node, Vector3(x,1.05,0), Vector3(0.3,2.1,0.28), timber)
					solid(node, Vector3(x,1.05,0), Vector3(0.3,2.1,0.28))
			for x in [-0.97,0.97]:
				box(node, Vector3(x,1.08,0), Vector3(0.13,2.18,0.30), timber)
			box(node, Vector3(0,2.07,0), Vector3(2.1,0.20,0.3), timber)
		"column":
			box(node, Vector3(0,1.1,0), Vector3(0.38,2.2,0.38), timber)
			box(node, Vector3(0,0.12,0), Vector3(0.55,0.24,0.55), stone)
			solid(node, Vector3(0,1.1,0), Vector3(0.38,2.2,0.38))
		"stairs":
			for i in range(8):
				var h := (i+1)*2.2/8.0
				box(node, Vector3(0,h*0.5,0.875-i*0.25), Vector3(1.85,h,0.25), timber)
				solid(node, Vector3(0,h*0.5,0.875-i*0.25), Vector3(1.85,h,0.25))
		"roof":
			_roof_tile(node)
			solid(node,Vector3(0,0.30,0),Vector3(1.98,0.14,1.98))
	return node

func _building(b: Dictionary) -> Node3D:
	var node := Node3D.new()
	node.position = Vector3(float(b.x), height_at.call(b.x,b.z), float(b.z))
	if b.type == "altar":
		cylinder(node,Vector3(0,0.16,0),2.0,0.32,stone)
		cylinder(node,Vector3(0,0.40,0),1.65,0.18,gold)
		cylinder(node,Vector3(0,0.58,0),1.5,0.18,stone)
		crystal(node,Vector3(0,1.55,0),Vector3(0.75,1.8,0.75))
		solid(node,Vector3(0,0.3,0),Vector3(3,0.6,3))
		return node
	if b.type == "alchemy":
		cylinder(node,Vector3(0,0.2,0),1.7,0.4,stone)
		cylinder(node,Vector3(0,0.85,0),1.0,1.1,dark_wood)
		cylinder(node,Vector3(0,1.42,0),1.1,0.14,gold)
		crystal(node,Vector3(0,1.8,0),Vector3(0.6,0.8,0.6))
		solid(node,Vector3(0,0.8,0),Vector3(2,1.6,2))
		return node
	if b.type == "watchtower":
		box(node,Vector3(0,0.16,0),Vector3(3.5,0.32,3.5),stone)
		for x in [-1.3,1.3]:
			for z in [-1.3,1.3]:
				box(node,Vector3(x,2,z),Vector3(0.22,3.8,0.22),timber)
		box(node,Vector3(0,3.3,0),Vector3(3.1,0.23,3.1),timber)
		for z in [-1.1,1.1]:
			var tile := Node3D.new()
			tile.position = Vector3(0,4.2,z*0.5)
			tile.rotation.y = PI if z < 0 else 0
			tile.scale = Vector3(1.6,1.5,0.9)
			node.add_child(tile)
			_roof_tile(tile)
		crystal(node,Vector3(0,4.8,0),Vector3(0.35,0.65,0.35))
		solid(node,Vector3(0,0.16,0),Vector3(3.5,0.32,3.5))
		return node
	box(node, Vector3(0,0.16,0), Vector3(4.3,0.32,3.5), stone)
	box(node, Vector3(0,1.15,0), Vector3(3.6,1.9,2.9), plaster)
	for x in [-1.75,1.75]:
		for z in [-1.4,1.4]:
			box(node, Vector3(x,1.25,z), Vector3(0.18,2.2,0.18), timber)
	for x in [-1,0,1]:
		var tile := Node3D.new()
		tile.position = Vector3(x*1.4,2.3,0.7)
		tile.scale = Vector3(0.75,1.4,0.85)
		node.add_child(tile)
		_roof_tile(tile)
		var back := Node3D.new()
		back.position = Vector3(x*1.4,2.3,-0.7)
		back.rotation.y = PI
		back.scale = Vector3(0.75,1.4,0.85)
		node.add_child(back)
		_roof_tile(back)
	box(node, Vector3(0,2.85,0), Vector3(4.1,0.16,0.18), gold)
	box(node, Vector3(0,1.6,1.48), Vector3(0.38,0.48,0.12), jade)
	solid(node, Vector3(0,1.1,0), Vector3(3.6,2.2,2.9))
	return node

func sync(state: Dictionary) -> void:
	if not height_at.is_valid(): return
	var pieces: Array = state.get("constructionPieces", [])
	var buildings: Array = state.get("buildings", [])
	var key := JSON.stringify([pieces,buildings])
	if key != structure_key:
		structure_key = key
		for child in structures.get_children():
			structures.remove_child(child)
			child.queue_free()
		for p in pieces: structures.add_child(_piece(p))
		for b in buildings: structures.add_child(_building(b))
		_merge_structure_meshes()
	var plots: Array = state.get("production", {}).get("plots", [])
	var crop_identity: Array = []
	for plot in plots: crop_identity.append([plot.x,plot.z,plot.crop])
	var new_crop_key := JSON.stringify(crop_identity)
	if new_crop_key != crop_key:
		crop_key = new_crop_key
		crop_nodes.clear()
		for child in crops.get_children():
			crops.remove_child(child)
			child.queue_free()
		var plant_mat := _material("829e54")
		for plot in plots:
			var patch := Node3D.new()
			patch.position = Vector3(plot.x,height_at.call(plot.x,plot.z)+0.02,plot.z)
			crops.add_child(patch)
			crop_nodes.append(patch)
			box(patch, Vector3.ZERO, Vector3(1.8,0.06,1.8), dark_wood)
			for x in range(4):
				for z in range(4):
					box(patch, Vector3(-0.65+x*0.43,0.3,-0.65+z*0.43), Vector3(0.11,0.6,0.11), plant_mat)
	for i in range(mini(crop_nodes.size(), plots.size())):
		crop_nodes[i].scale.y = 0.2 + float(plots[i].growth)*0.8
	for d in state.get("disciples", []):
		var id := str(d.id)
		if not people.has(id):
			var model: Node3D = _pick_disciple_scene(id).instantiate()
			actors.add_child(model)
			people[id] = model
			animations[id] = model.find_child("AnimationPlayer",true,false) as AnimationPlayer
			model.position = Vector3(d.x, float(d.get("elevation",height_at.call(d.x,d.z))), d.z)
		var model: Node3D = people[id]
		var pos := Vector3(d.x, float(d.get("elevation",height_at.call(d.x,d.z))), d.z)
		var old: Vector3 = last_positions.get(id,pos)
		var dist := old.distance_to(pos)
		moving[id] = dist > 0.015
		targets[id] = pos
		last_positions[id] = pos
		var anim: AnimationPlayer = animations.get(id)
		if anim:
			var clip := "Idle"
			if dist > 0.015:
				var job := str(d.get("job", ""))
				clip = "Run" if (dist > 0.35 or job == "patrol") else "Walk"
			if anim.has_animation(clip) and anim.current_animation != clip: anim.play(clip,0.2)
	for id in people.keys():
		if not state.get("disciples", []).any(func(d): return str(d.id) == id):
			people[id].queue_free()
			people.erase(id)
			last_positions.erase(id)
			targets.erase(id)
			animations.erase(id)
			moving.erase(id)
	marker.visible = people.has(selection)
	if marker.visible:
		marker.position = people[selection].position + Vector3.UP*0.05

func _process(delta: float) -> void:
	var weight := 1.0 - exp(-12.0 * delta)
	for id in people:
		if not targets.has(id): continue
		var model: Node3D = people[id]
		var target: Vector3 = targets[id]
		var offset := target - model.position
		if Vector2(offset.x,offset.z).length_squared() > 0.0001:
			model.rotation.y = lerp_angle(model.rotation.y, atan2(offset.x,offset.z) + PI, weight)
		model.position = model.position.lerp(target, weight)
	if marker and marker.visible and people.has(selection):
		marker.position = people[selection].position + Vector3.UP*0.05

func _merge_structure_meshes() -> void:
	var surfaces: Dictionary = {}
	for child in structures.get_children():
		_collect_meshes(child,Transform3D.IDENTITY,surfaces)
	for material in surfaces:
		var tool: SurfaceTool = surfaces[material]
		tool.set_material(material)
		var instance := MeshInstance3D.new()
		instance.mesh = tool.commit()
		structures.add_child(instance)

func _collect_meshes(node: Node, parent_transform: Transform3D, surfaces: Dictionary) -> void:
	var transform_value := parent_transform
	if node is Node3D:
		transform_value = parent_transform * node.transform
	if node is MeshInstance3D and node.mesh:
		for surface in range(node.mesh.get_surface_count()):
			var material: Material = node.get_active_material(surface)
			if not surfaces.has(material):
				var tool := SurfaceTool.new()
				tool.begin(Mesh.PRIMITIVE_TRIANGLES)
				surfaces[material] = tool
			surfaces[material].append_from(node.mesh,surface,transform_value)
		node.visible = false
		node.queue_free()
	for child in node.get_children():
		_collect_meshes(child,transform_value,surfaces)

func pick_disciple(point: Vector3, radius := 1.0) -> String:
	var nearest := ""
	var best := radius
	for id in people:
		var distance := Vector2(people[id].position.x-point.x,people[id].position.z-point.z).length()
		if distance < best:
			best = distance
			nearest = id
	return nearest
