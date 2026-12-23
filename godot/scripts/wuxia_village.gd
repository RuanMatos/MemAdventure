extends Node3D

const Site = preload("res://scripts/village_site.gd")
const BUILDING_SCALE := 0.72
var height_at: Callable

func _ready() -> void:
	for i in range(Site.PLOTS.size()):
		var plot: Array = Site.PLOTS[i]
		var center: Vector2 = plot[0]
		var building := Node3D.new()
		building.name = "Building_%02d" % (i+1)
		building.position = Vector3(center.x,float(plot[1])+0.06,center.y)
		building.rotation.y = PI
		building.scale = Vector3.ONE * BUILDING_SCALE
		add_child(building)
		var model: Node3D = load("res://assets/environment/buildings/building_%02d.glb" % (i+1)).instantiate()
		building.add_child(model)
		_prepare_building(building,model)
	_make_paths()

func _make_paths() -> void:
	if not height_at.is_valid(): return
	var points: Array[Vector2] = []
	for z in range(-21,28):
		points.append(Vector2(36,z))
	for plot in Site.PLOTS:
		var center: Vector2 = plot[0]
		var front := center.y - 4.6
		for step in range(1,5):
			points.append(Vector2(lerpf(center.x,36.0,step/5.0),front))
	var stone := BoxMesh.new()
	stone.size = Vector3(1.25,0.13,0.76)
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("898779")
	material.roughness = 0.92
	stone.material = material
	var stones := MultiMesh.new()
	stones.transform_format = MultiMesh.TRANSFORM_3D
	stones.mesh = stone
	stones.instance_count = points.size()
	for i in range(points.size()):
		var p := points[i]
		var y: float = height_at.call(p.x,p.y)
		stones.set_instance_transform(i,Transform3D(Basis.IDENTITY,Vector3(p.x,y+0.045,p.y)))
	var path := MultiMeshInstance3D.new()
	path.multimesh = stones
	add_child(path)

func _prepare_building(building: Node3D, model: Node3D) -> void:
	var surfaces: Dictionary = {}
	for node in model.find_children("*","MeshInstance3D",true,false):
		var part := node as MeshInstance3D
		if not part or not part.mesh: continue
		var label := str(part.name).to_lower()
		if label.contains("paredes") or label.contains("plataforma") or label.contains("fundacao") \
			or label.contains("escada") or label.contains("postes") or label.contains("colunas") \
			or label.contains("assoalho") or label.contains("balaustradas"):
			var shape := part.mesh.create_trimesh_shape()
			if shape:
				var body := StaticBody3D.new()
				body.collision_layer = 3
				var collision := CollisionShape3D.new()
				collision.shape = shape
				body.add_child(collision)
				part.add_child(body)
		var local := building.global_transform.affine_inverse() * part.global_transform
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
			polished.albedo_color = Color(tint.r*0.82,tint.g*0.82,tint.b*0.82,tint.a)
			polished.roughness = maxf(0.65,polished.roughness)
			finish = polished
		builder.set_material(finish)
		var visual := MeshInstance3D.new()
		visual.mesh = builder.commit()
		building.add_child(visual)
