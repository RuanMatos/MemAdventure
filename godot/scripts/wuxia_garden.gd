extends Node3D

const Site = preload("res://scripts/garden_site.gd")
const MODEL = preload("res://assets/environment/wuxia_garden.glb")

func _ready() -> void:
	position = Vector3(Site.CENTER.x, Site.LEVEL + 0.05, Site.CENTER.y)
	rotation.y = PI
	scale = Vector3.ONE * Site.SCALE
	var model: Node3D = MODEL.instantiate()
	add_child(model)
	var surfaces: Dictionary = {}
	for node in model.find_children("*","MeshInstance3D",true,false):
		var part := node as MeshInstance3D
		if not part or not part.mesh: continue
		var label := str(part.name).to_lower()
		# The graded island terrain supplies the ground and blends into the site.
		if label.begins_with("terreno"):
			part.visible = false
			continue
		_add_collision(part,label)
		# Combine static surfaces by material to reduce draw calls.
		var local := global_transform.affine_inverse() * part.global_transform
		for surface in range(part.mesh.get_surface_count()):
			var material := part.get_active_material(surface)
			if not surfaces.has(material):
				var builder := SurfaceTool.new()
				builder.begin(Mesh.PRIMITIVE_TRIANGLES)
				surfaces[material] = builder
			var builder: SurfaceTool = surfaces[material]
			builder.append_from(part.mesh,surface,local)
		part.visible = false
	for material in surfaces:
		var builder: SurfaceTool = surfaces[material]
		var finish: Material = material
		if material is StandardMaterial3D:
			var polished := material.duplicate() as StandardMaterial3D
			var tint := polished.albedo_color
			polished.albedo_color = Color(tint.r * 0.82,tint.g * 0.82,tint.b * 0.82,tint.a)
			polished.roughness = maxf(0.65,polished.roughness)
			finish = polished
		builder.set_material(finish)
		var visual := MeshInstance3D.new()
		visual.mesh = builder.commit()
		add_child(visual)

func _add_collision(part: MeshInstance3D, label: String) -> void:
	var tree := label.begins_with("arvore") or label.begins_with("pinheiro")
	var solid := label.begins_with("pavilhao") or label.begins_with("ponte") \
		or label.begins_with("portao") or label.begins_with("guardiao") \
		or label.begins_with("rocha") or label.begins_with("incensario") \
		or label.begins_with("patio_escadaria")
	if not tree and not solid: return
	var shape: Shape3D
	var offset := Vector3.ZERO
	if tree:
		var bounds := part.mesh.get_aabb()
		var trunk := CylinderShape3D.new()
		trunk.radius = 0.2
		trunk.height = maxf(0.5,bounds.size.y * 0.55)
		offset = Vector3(bounds.get_center().x,bounds.position.y + trunk.height * 0.5,bounds.get_center().z)
		shape = trunk
	else:
		shape = part.mesh.create_trimesh_shape()
	if not shape: return
	var body := StaticBody3D.new()
	body.collision_layer = 3
	var collision := CollisionShape3D.new()
	collision.shape = shape
	collision.position = offset
	body.add_child(collision)
	part.add_child(body)
