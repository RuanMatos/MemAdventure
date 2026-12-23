extends Node3D

const GardenSite = preload("res://scripts/garden_site.gd")
const VillageSite = preload("res://scripts/village_site.gd")

signal inspected(dna: Dictionary)
signal defeated(dna: Dictionary)
signal life_event(kind: String, dna: Dictionary, position: Vector3)

var height_at: Callable
var animals: Array[Dictionary] = []
var rng := RandomNumberGenerator.new()
var elapsed := 0.0
var selected := -1
var selection_ring: MeshInstance3D
var next_uid := 1
var ecology_clock := 0.0
const POPULATION_LIMIT := 32

const CATALOG = [
	["deer","Cervo-da-bruma","deer","a57c53","e5d4a6","passive","forest",1.0,false],
	["fox","Raposa-vermelha","fox","bd6636","f3d9ac","curious","forest",0.58,false],
	["tiger","Tigre-da-montanha","tiger","c28a40","302a28","aggressive","mountain",1.15,false],
	["wolf","Lobo-cinzento","wolf","72777a","c4c0b1","curious","mountain",0.88,false],
	["boar","Javali-do-bambu","boar","665448","c7ad88","aggressive","forest",0.86,false],
	["crane","Grou-branco","bird","e4e0d1","b54336","passive","water",0.85,false],
	["turtle","Tartaruga-de-lótus","turtle","63775a","ae9b6c","passive","water",0.72,false],
	["qilin","Qilin de Jade","deer","568f7b","e2bd72","curious","grassland",1.15,true],
	["jiuwei","Jiuwei da Lua","fox","ddd6c6","b65c59","curious","forest",0.82,true],
	["qinglong","Qinglong Celeste","dragon","397d85","c9ad67","curious","mountain",1.32,true],
	["xuanwu","Xuanwu das Águas","turtle","344e54","76a7a2","passive","water",1.3,true],
	["zhuque","Zhuque Carmesim","bird","a44736","e4ab53","curious","mountain",1.1,true],
	["baize","Baize das Nuvens","lion","d0c6b1","9a8359","curious","grassland",1.08,true]
]

func setup(terrain_height: Callable) -> void:
	height_at = terrain_height
	for i in range(CATALOG.size()):
		var entry: Array = CATALOG[i]
		rng.seed = 3301 + i * 907
		var pos := _spot(entry[6], Vector3.ZERO, false)
		if pos == Vector3.INF:
			continue
		var scale_factor: float = float(entry[7]) * rng.randf_range(0.92, 1.08)
		var root := Node3D.new()
		add_child(root)
		root.position = pos
		root.scale = Vector3.ONE * scale_factor
		var parts := _model(root, entry[2], Color(entry[3]), Color(entry[4]), entry[8], entry[0])
		var dna := {"id":entry[0],"name":entry[1],"form":entry[2],"behavior":entry[5],
			"habitat":entry[6],"scale":scale_factor,"mythic":entry[8],"seed":3301+i*907}
		dna.uid = next_uid
		next_uid += 1
		animals.append({"root":root,"parts":parts,"dna":dna,"target":pos,"hp":100.0,
			"turn":rng.randf_range(2,8),"phase":rng.randf()*TAU,"pos":pos,"energy":90.0,"breed":30.0})

func _spot(habitat: String, center: Vector3, local: bool) -> Vector3:
	for attempt in range(35):
		var angle := rng.randf() * TAU
		var radius := rng.randf_range(5,17) if local else rng.randf_range(10,51)
		var x := center.x + cos(angle)*radius
		var z := center.z + sin(angle)*radius
		if GardenSite.contains(x,z,2.0) or VillageSite.contains(x,z,2.0): continue
		var y: float = height_at.call(x,z)
		var dist := Vector2(x,z).length()
		if dist > 65 or dist < 8 or y < 0.8 or y > 22:
			continue
		if habitat == "water" and y > 4.5 and attempt < 25:
			continue
		if habitat == "mountain" and y < 3.5 and attempt < 20:
			continue
		return Vector3(x,y,z)
	return Vector3.INF

func _ellipsoid(parent: Node3D, pos: Vector3, size: Vector3, color: Color) -> MeshInstance3D:
	var mesh := SphereMesh.new()
	mesh.radius = 0.5
	mesh.height = 1
	mesh.radial_segments = 12
	mesh.rings = 7
	var mat := StandardMaterial3D.new()
	mat.albedo_color = color
	mat.roughness = 0.78
	mesh.material = mat
	var part := MeshInstance3D.new()
	part.mesh = mesh
	part.position = pos
	part.scale = size
	parent.add_child(part)
	return part

func _model(root: Node3D, form: String, primary: Color, secondary: Color, mythic: bool, species_id: String) -> Array:
	if form == "bird":
		_ellipsoid(root, Vector3(0,0.85,0), Vector3(0.45,0.55,0.85), primary)
		_ellipsoid(root, Vector3(0,1.17,0.33), Vector3(0.19,0.43,0.22), primary)
		_ellipsoid(root, Vector3(0,1.38,0.39), Vector3(0.23,0.23,0.25), secondary)
		_ellipsoid(root, Vector3(0,1.36,0.57), Vector3(0.09,0.08,0.25), secondary)
		var wings := []
		for side in [-1,1]:
			_ellipsoid(root, Vector3(side*0.11,0.35,0), Vector3(0.055,0.7,0.055), secondary)
			wings.append(_ellipsoid(root, Vector3(side*0.29,0.91,-0.08), Vector3(0.29,0.35,0.76), secondary))
		return wings
	var turtle := form == "turtle"
	var heavy := form in ["tiger","boar","lion","dragon"]
	var low := 0.47 if turtle else (0.78 if heavy else 0.87)
	_ellipsoid(root, Vector3(0,low,0), Vector3(0.85 if heavy or turtle else 0.62,0.63 if turtle else 0.72,1.28), primary)
	_ellipsoid(root, Vector3(0,low+0.12,0.58), Vector3(0.49,0.47,0.52), primary)
	_ellipsoid(root, Vector3(0,low+0.02,0.79), Vector3(0.34,0.23,0.32), secondary)
	var legs := []
	for x in [-0.24,0.24]:
		for z in [-0.39,0.39]:
			var pivot := Node3D.new()
			pivot.position = Vector3(x,low-0.12,z)
			root.add_child(pivot)
			_ellipsoid(pivot, Vector3(0,-(low-0.12)*0.5,0),Vector3(0.16,low-0.12,0.18),primary)
			legs.append(pivot)
	if not turtle:
		var tail := _ellipsoid(root,Vector3(0,low+0.04,-0.78),Vector3(0.20,0.20,0.64),secondary)
		tail.rotation.x = 0.3
		if form in ["fox","wolf","deer"]:
			for side in [-1,1]:
				_ellipsoid(root,Vector3(side*0.16,low+0.38,0.53),Vector3(0.13,0.30,0.16),secondary)
	if mythic and form in ["deer","dragon","lion"]:
		for side in [-1,1]:
			var horn := _ellipsoid(root,Vector3(side*0.19,low+0.43,0.57),Vector3(0.08,0.45,0.09),secondary)
			horn.rotation.z = -side*0.35
	if species_id == "jiuwei":
		for i in range(8):
			var angle := (float(i) / 7.0 - 0.5) * 1.8
			var tail := _ellipsoid(root, Vector3(sin(angle)*0.42,low+0.12,-1.02), Vector3(0.14,0.17,0.77), primary)
			tail.rotation.y = -angle
	if species_id == "qinglong":
		for i in range(4):
			_ellipsoid(root, Vector3(0,low,-0.7-i*0.25), Vector3(0.48-i*0.08,0.45-i*0.07,0.53), primary)
	if species_id == "baize":
		for i in range(9):
			var angle := TAU * i / 9.0
			_ellipsoid(root, Vector3(cos(angle)*0.24,low+0.10+sin(angle)*0.23,0.48), Vector3(0.22,0.24,0.23), secondary)
	return legs

func _process(delta: float) -> void:
	if is_instance_valid(selection_ring) and selected >= 0 and selected < animals.size():
		selection_ring.position = animals[selected].pos + Vector3.UP * 0.05
	for animal in animals:
		animal.phase += delta * 7.0
		for i in range(animal.parts.size()):
			var part: Node3D = animal.parts[i]
			part.rotation.x = sin(animal.phase + (PI if i in [1,2] else 0.0)) * 0.22 if animal.get("moving", false) else 0.0
	elapsed += minf(delta,0.1)
	if elapsed < 0.2 or not height_at.is_valid():
		return
	var dt := elapsed
	elapsed = 0
	ecology_clock += dt
	if ecology_clock >= 5.0:
		_ecology(ecology_clock)
		ecology_clock = 0
	for animal in animals:
		var pos: Vector3 = animal.pos
		animal.turn -= dt
		if animal.turn <= 0:
			var spot := _spot(animal.dna.habitat,pos,true)
			animal.target = pos if spot == Vector3.INF else spot
			animal.turn = rng.randf_range(4,13)
		var target: Vector3 = animal.target
		var fleeing := false
		if animal.dna.behavior != "aggressive":
			for other in animals:
				if other.dna.behavior != "aggressive":
					continue
				var away: Vector3 = pos - other.pos
				away.y = 0
				if away.length() < 5 and away.length() > 0.01:
					target = pos + away.normalized()*5
					fleeing = true
					break
		var direction := Vector3(target.x-pos.x,0,target.z-pos.z)
		var distance := direction.length()
		animal.moving = distance > 0.25
		animal.energy = clampf(animal.energy + dt * (-0.04 if distance > 1 else 0.12), 0, 100)
		if distance > 0.25:
			var speed := 0.7 if animal.dna.form == "turtle" else (1.5 if animal.dna.form == "bird" else (2.6 if animal.dna.behavior == "aggressive" else 1.7))
			var next := pos + direction.normalized()*minf(distance,speed*dt*(1.5 if fleeing else 1.0))
			next.y = height_at.call(next.x,next.z)
			if next.y > 0.8 and not GardenSite.contains(next.x,next.z,1.0) and not VillageSite.contains(next.x,next.z,1.0) and Vector2(next.x,next.z).length() > 8 and Vector2(next.x,next.z).length() < 67:
				animal.pos = next
				animal.root.position = next
				animal.root.rotation.y = lerp_angle(animal.root.rotation.y,atan2(direction.x,direction.z),0.8)
			else:
				animal.turn = 0

func inspect(index: int) -> Dictionary:
	if index < 0 or index >= animals.size():
		return {}
	selected = index
	if not is_instance_valid(selection_ring):
		var ring := TorusMesh.new()
		ring.inner_radius = 0.72
		ring.outer_radius = 0.77
		selection_ring = MeshInstance3D.new()
		selection_ring.mesh = ring
		var mat := StandardMaterial3D.new()
		mat.albedo_color = Color("e0c482")
		mat.emission_enabled = true
		mat.emission = Color("80652d")
		selection_ring.material_override = mat
		add_child(selection_ring)
	selection_ring.visible = true
	selection_ring.position = animals[index].pos + Vector3.UP * 0.05
	var dna: Dictionary = animals[index].dna
	inspected.emit(dna)
	return dna

func nearest_index(point: Vector3, radius: float) -> int:
	var result := -1
	var distance := radius
	for i in range(animals.size()):
		var d: float = animals[i].pos.distance_to(point)
		if d < distance:
			distance = d
			result = i
	return result

func apply_damage(index: int, amount: float) -> bool:
	if index < 0 or index >= animals.size() or amount <= 0:
		return false
	animals[index].hp -= amount
	if animals[index].hp <= 0:
		var dna: Dictionary = animals[index].dna
		animals[index].root.queue_free()
		animals.remove_at(index)
		selected = -1
		if is_instance_valid(selection_ring):
			selection_ring.visible = false
		defeated.emit(dna)
		return true
	return false

func pick_ray(origin: Vector3, direction: Vector3, max_distance := 100.0) -> int:
	var ray := direction.normalized()
	if ray.is_zero_approx():
		return -1
	var best := max_distance
	var found := -1
	for i in range(animals.size()):
		var a: Dictionary = animals[i]
		var scale_factor: float = a.dna.scale
		var center: Vector3 = a.pos + Vector3.UP * 0.75 * scale_factor
		var offset := center - origin
		var projection := offset.dot(ray)
		var radius := 0.85 * scale_factor
		var perpendicular := offset.length_squared() - projection * projection
		if perpendicular > radius * radius:
			continue
		var half := sqrt(maxf(0, radius * radius - perpendicular))
		var distance := maxf(0, projection - half)
		if projection + half >= 0 and distance < best:
			best = distance
			found = i
	return found

func _ecology(dt: float) -> void:
	# Low-frequency simulation with a hard population cap.
	for a in animals:
		a.breed = maxf(0, float(a.get("breed", 30)) - dt)
		a.age = float(a.get("age", 0)) + dt
	var cursor := animals.size()-1
	while cursor >= 0:
		if animals[cursor].energy <= 0 or animals[cursor].hp <= 0 or animals[cursor].age >= 360 + int(animals[cursor].dna.uid) % 120:
			_die(cursor)
			cursor -= 1
			continue
		var predator: Dictionary = animals[cursor]
		if predator.dna.behavior != "aggressive":
			cursor -= 1
			continue
		for j in range(animals.size()-1, -1, -1):
			if j == cursor or animals[j].dna.behavior == "aggressive":
				continue
			if predator.pos.distance_to(animals[j].pos) < 1.1 * float(predator.dna.scale):
				predator.energy = minf(100, predator.energy + 24)
				life_event.emit("predation", animals[j].dna, animals[j].pos)
				_die(j)
				if j < cursor:
					cursor -= 1
				break
		cursor -= 1
	if animals.size() >= POPULATION_LIMIT:
		return
	for i in range(animals.size()):
		var a: Dictionary = animals[i]
		if a.breed > 0 or a.energy < 85:
			continue
		for j in range(i+1, animals.size()):
			var b: Dictionary = animals[j]
			if b.dna.id != a.dna.id or b.breed > 0 or b.energy < 85 or a.pos.distance_to(b.pos) > 8:
				continue
			_birth(a,b)
			a.breed = 60.0
			b.breed = 60.0
			a.energy -= 15
			b.energy -= 15
			return
		# A single founder can reproduce when no matching mate is nearby.
		if a.breed <= 0 and a.energy >= 85:
			_birth(a,a)
			a.breed = 60.0
			a.energy -= 25
			return

func _die(index: int) -> void:
	var a: Dictionary = animals[index]
	life_event.emit("death", a.dna, a.pos)
	a.root.queue_free()
	animals.remove_at(index)
	selected = -1
	if is_instance_valid(selection_ring):
		selection_ring.visible = false

func _birth(a: Dictionary, b: Dictionary) -> void:
	var dna: Dictionary = a.dna.duplicate()
	dna.uid = next_uid
	next_uid += 1
	dna.seed = rng.randi()
	dna.scale = clampf((float(a.dna.scale) + float(b.dna.scale))*0.5*rng.randf_range(0.94,1.06),0.4,1.8)
	var pos: Vector3 = (a.pos + b.pos)*0.5
	pos.x += rng.randf_range(-1,1)
	pos.y = height_at.call(pos.x,pos.z)
	var root := Node3D.new()
	add_child(root)
	root.position = pos
	root.scale = Vector3.ONE * float(dna.scale)
	var entry: Array = []
	for item in CATALOG:
		if item[0] == dna.id:
			entry = item
			break
	var parts := _model(root,dna.form,Color(entry[3]),Color(entry[4]),dna.mythic,dna.id)
	animals.append({"root":root,"parts":parts,"dna":dna,"target":pos,"pos":pos,
		"hp":100.0,"energy":80.0,"breed":60.0,"turn":5.0,"phase":rng.randf()*TAU})
	life_event.emit("birth", dna, pos)

func serialize() -> Dictionary:
	var entries: Array = []
	for a in animals:
		var pos: Vector3 = a.pos
		var target: Vector3 = a.target
		entries.append({"id":a.dna.id, "uid":a.dna.uid, "seed":a.dna.seed, "scale":a.dna.scale,
			"breed":a.breed,"age":a.get("age",0), "pos":[pos.x,pos.y,pos.z],
			"target":[target.x,target.y,target.z], "hp":a.hp,
			"turn":a.turn,"phase":a.phase,"energy":a.energy,"yaw":a.root.rotation.y})
	return {"version":2,"animals":entries,"rng_state":str(rng.state),"next_uid":next_uid,"clock":ecology_clock}

func restore(state: Dictionary) -> bool:
	if int(state.get("version", 0)) not in [1,2] or not state.get("animals") is Array:
		return false
	if int(state.version) == 2:
		return _restore_population(state)
	# Call setup first, then restore. Validate the entire payload before mutating.
	var entries: Array = state.animals
	var by_id := {}
	for entry in entries:
		if not entry is Dictionary or not entry.get("pos") is Array or not entry.get("target") is Array:
			return false
		if entry.pos.size() != 3 or entry.target.size() != 3 or by_id.has(entry.get("id")):
			return false
		by_id[entry.get("id")] = entry
	for id in by_id:
		var known := false
		for catalog_entry in CATALOG:
			if catalog_entry[0] == id:
				known = true
		if not known:
			return false
	if not height_at.is_valid():
		return false
	for a in animals:
		a.root.queue_free()
	animals.clear()
	setup(height_at)
	for i in range(animals.size()-1, -1, -1):
		var a: Dictionary = animals[i]
		if not by_id.has(a.dna.id):
			a.root.queue_free()
			animals.remove_at(i)
			continue
		var e: Dictionary = by_id[a.dna.id]
		a.pos = Vector3(float(e.pos[0]),float(e.pos[1]),float(e.pos[2]))
		a.target = Vector3(float(e.target[0]),float(e.target[1]),float(e.target[2]))
		a.hp = float(e.get("hp",100))
		a.turn = float(e.get("turn",5))
		a.phase = float(e.get("phase",0))
		a.energy = float(e.get("energy",90))
		a.root.position = a.pos
		a.root.rotation.y = float(e.get("yaw",0))
	if state.has("rng_state"):
		rng.state = int(state.rng_state)
	selected = -1
	if is_instance_valid(selection_ring):
		selection_ring.visible = false
	return true

func _restore_population(state: Dictionary) -> bool:
	var entries: Array = state.animals
	if entries.size() > POPULATION_LIMIT or not height_at.is_valid():
		return false
	var seen := {}
	for e in entries:
		if not e is Dictionary or not e.get("pos") is Array or not e.get("target") is Array:
			return false
		if e.pos.size() != 3 or e.target.size() != 3 or int(e.get("uid",0)) <= 0 or seen.has(e.uid):
			return false
		var known := false
		for item in CATALOG:
			if item[0] == e.get("id"):
				known = true
		if not known:
			return false
		seen[e.uid] = true
	for a in animals:
		a.root.queue_free()
	animals.clear()
	next_uid = 1
	for e in entries:
		var item: Array = []
		for catalog_entry in CATALOG:
			if catalog_entry[0] == e.id:
				item = catalog_entry
				break
		var dna := {"id":e.id,"uid":int(e.uid),"name":item[1],"form":item[2],
			"behavior":item[5],"habitat":item[6],"scale":float(e.get("scale",item[7])),
			"mythic":item[8],"seed":int(e.get("seed",0))}
		var pos := Vector3(float(e.pos[0]),float(e.pos[1]),float(e.pos[2]))
		var target := Vector3(float(e.target[0]),float(e.target[1]),float(e.target[2]))
		var root := Node3D.new()
		add_child(root)
		root.position = pos
		root.rotation.y = float(e.get("yaw",0))
		root.scale = Vector3.ONE * float(dna.scale)
		var parts := _model(root,dna.form,Color(item[3]),Color(item[4]),dna.mythic,dna.id)
		animals.append({"root":root,"parts":parts,"dna":dna,"pos":pos,"target":target,
			"hp":float(e.get("hp",100)),"energy":float(e.get("energy",90)),
			"turn":float(e.get("turn",5)),"phase":float(e.get("phase",0)),"breed":float(e.get("breed",30)),
			"age":float(e.get("age",0))})
		next_uid = maxi(next_uid, int(e.uid)+1)
	next_uid = maxi(next_uid, int(state.get("next_uid", next_uid)))
	ecology_clock = float(state.get("clock",0))
	if state.has("rng_state"):
		rng.state = int(state.rng_state)
	selected = -1
	if is_instance_valid(selection_ring):
		selection_ring.visible = false
	return true
