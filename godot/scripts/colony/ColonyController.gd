extends Node

const GardenSite = preload("res://scripts/garden_site.gd")
const VillageSite = preload("res://scripts/village_site.gd")

const CROPS = {"wheat":{"days":4,"cost":2,"yield":8,"seasons":[0,1,2]}, "cotton":{"days":5,"cost":3,"yield":6,"seasons":[1,2]}, "herbs":{"days":6,"cost":4,"yield":5,"seasons":[0,1,2,3]}}
const COSTS = {"foundation":[0,4],"floor":[3,0],"wall":[3,1],"column":[3,1],"door":[4,0],"stairs":[4,2],"roof":[3,2]}
const BUILDINGS = {"altar":[15,25,20,"Cultivation Altar"],"dormitory":[30,15,10,"Jade Dormitory"],"alchemy":[10,30,25,"Alchemy Furnace"],"watchtower":[25,25,15,"Spirit Watchtower"]}
const REALMS = ["Mortal Body","Qi Condensation I","Qi Condensation III","Qi Condensation VI","Foundation Establishment","Golden Core","Nascent Soul"]
const NAMES = ["Lin Feng","Su Yan","Xiao Chen","Bai Ling","Mo Han","Ye Qing","Shen Wei","Gu Yao","Tang Hao","Lu Xue","Qin Yu","Zhao Ming"]
var state: Dictionary = {}
var speed := 1.0
var accumulator := 0.0
var height_at: Callable

func _ready() -> void:
	if state.is_empty():
		reset()

func reset() -> void:
	nav_signature = ""
	state = {"elapsedSeconds":90.0,"sectName":"Azure Jade Sect","eventCooldown":45.0,"onboardingStep":0,
		"resources":{"wood":90.0,"stone":75.0,"herbs":24.0,"food":60.0,"spiritStones":80.0},
		"disciples":[],"buildings":[],"constructionPieces":[],"buildOrders":[],"harvestedTrees":[],
		"production":{"research":0.0,"unlocked":[],"plots":[],"seeds":20,"food":0,"herbs":0,"fiber":0},
		"jianghuLog":[],"nextId":1}
	for i in range(3):
		recruit(true)
	var initial := [
		{"id":"disc_1","name":"Lin Feng","realm":REALMS[1],"dantianOpened":true,"qi":24.0,"maxQi":100.0,"hunger":88.0,"morale":85.0,"job":"cultivate","x":-2.5,"z":2.0,"targetX":-1.5,"targetZ":1.5,"schedule":"auto","color":"#38bdf8"},
		{"id":"disc_2","name":"Su Yan","realm":REALMS[0],"dantianOpened":false,"qi":0.0,"maxQi":80.0,"hunger":92.0,"morale":80.0,"job":"gather","x":3.0,"z":3.0,"targetX":9.0,"targetZ":6.0,"schedule":"auto","color":"#10b981"},
		{"id":"disc_3","name":"Xiao Chen","realm":REALMS[0],"dantianOpened":false,"qi":0.0,"maxQi":80.0,"hunger":85.0,"morale":78.0,"job":"patrol","x":1.0,"z":-3.5,"targetX":0.0,"targetZ":10.0,"schedule":"auto","color":"#f59e0b"}]
	state.disciples = initial
	state.nextId = 100
	for z in range(-1,2):
		for x in range(-1,2):
			_starter_piece("foundation",x,0,z)
			_starter_piece("floor",x,1,z)
			var roof := _starter_piece("roof",x,3,z,2 if z < 0 else 0)
			roof.roofProfile = "ridge" if z == 0 else "slope"
	for x in range(-1,2):
		_starter_piece("wall",x,2,-1)
		_starter_piece("door" if x == 0 else "wall",x,2,1)
	_starter_piece("wall",-1,2,0,1)
	_starter_piece("wall",1,2,0,1)

func _starter_piece(kind: String, x: int, y: int, z: int, rotation := 0) -> Dictionary:
	var p := {"id":"module_%d_%d_%d"%[x,y,z],"kind":kind,"x":x,"y":y,"z":z,"rotation":rotation}
	state.constructionPieces.append(p)
	return p

func log_event(message: String) -> void:
	state.jianghuLog.push_front(message)
	if state.jianghuLog.size() > 12:
		state.jianghuLog.pop_back()

func recruit(free := false) -> bool:
	if not free and state.resources.spiritStones < 25: return false
	if not free: state.resources.spiritStones -= 25
	var i: int = state.nextId
	state.nextId += 1
	var index: int = state.disciples.size()
	var point := Vector2(0,0)
	for attempt in range(16):
		var angle := (index + attempt * 0.37) * 2.39996
		var candidate := Vector2(cos(angle),sin(angle)) * (4.0 + float(index % 4))
		var ground: float = height_at.call(candidate.x,candidate.y) if height_at.is_valid() else 4.2
		if ground >= 0.6:
			point = candidate
			break
	state.disciples.append({"id":str(i),"name":NAMES[index%NAMES.size()],"realm":REALMS[0],"dantianOpened":false,"qi":0.0,"maxQi":80.0,"hunger":95.0,"morale":90.0,"job":"gather","schedule":"auto","x":point.x,"z":point.y,"targetX":point.x+4,"targetZ":point.y-3})
	if not free: log_event("%s entrou para a seita." % NAMES[index%NAMES.size()])
	return true

func assign_job(id: String, job: String) -> bool:
	if not job in ["gather","build","cultivate","patrol","idle","research","farm"]: return false
	for d in state.disciples:
		if d.id == id:
			d.job = job
			return true
	return false

func open_dantian(id: String) -> bool:
	for d in state.disciples:
		if d.id == id and not d.dantianOpened and state.resources.spiritStones >= 15:
			state.resources.spiritStones -= 15
			d.dantianOpened = true
			return true
	return false

func place_building(kind: String, x: float, z: float) -> bool:
	if not BUILDINGS.has(kind) or not height_at.is_valid(): return false
	if GardenSite.contains(x,z,3.0) or VillageSite.contains(x,z,3.0): return false
	var y: float = height_at.call(x,z)
	var cost: Array = BUILDINGS[kind]
	if y < 0.4 or state.resources.wood < cost[0] or state.resources.stone < cost[1] or state.resources.spiritStones < cost[2]: return false
	for b in state.buildings:
		if Vector2(b.x-x,b.z-z).length() < 4: return false
	state.resources.wood -= cost[0]
	state.resources.stone -= cost[1]
	state.resources.spiritStones -= cost[2]
	state.buildings.append({"id":"bld_%s"%state.nextId,"type":kind,"name":cost[3],"x":x,"y":y,"z":z,"level":1})
	state.nextId += 1
	state.onboardingStep = maxi(1,state.onboardingStep)
	log_event("Construído: %s" % cost[3])
	return true

func set_schedule(id: String, schedule: String) -> bool:
	if not schedule in ["auto","work","rest","cultivate"]: return false
	for d in state.disciples:
		if d.id == id:
			d.schedule = schedule
			return true
	return false

func conditions() -> Dictionary:
	var t: float = maxf(0,state.elapsedSeconds)
	var day := int(floor(t/240.0))
	var hour := fmod(t,240.0)/10.0
	var season := int(floor(day/12.0))%4
	var roll := float(((day+17)*1103515245+12345)&0xffffffff)/4294967296.0
	var weather := "Clear"
	if season == 3 and roll < 0.28: weather = "Cold snap"
	elif season == 3 and roll < 0.75: weather = "Snow"
	elif roll < 0.25: weather = "Rain"
	var offset := -12 if weather == "Cold snap" else -3 if weather == "Snow" else -2 if weather == "Rain" else 0
	return {"day":day+1,"hour":hour,"season":season,"weather":weather,"temperature":roundi([14,25,12,-3][season]+5*cos((hour-14)*PI/12)+offset)}

func _physics_process(delta: float) -> void:
	accumulator += delta * speed
	while accumulator >= 0.25:
		accumulator -= 0.25
		tick(0.25)

func tick(dt: float) -> void:
	_process_displacement(dt)
	state.elapsedSeconds += dt
	var c := conditions()
	var researchers := 0
	var farmers := 0
	var altars := 0
	var alchemy := 0
	var dorms := 0
	for b in state.buildings:
		if b.type == "altar": altars += 1
		if b.type == "alchemy": alchemy += 1
		if b.type == "dormitory": dorms += 1
	for d in state.disciples:
		if d.get("manual",false): continue
		var resting: bool = d.schedule == "rest" or (d.schedule == "auto" and (c.hour < 6 or c.hour >= 22))
		if resting:
			d.morale = minf(100,d.morale+dt*0.6)
		var job: String = "idle" if resting else "cultivate" if d.schedule == "cultivate" else d.job
		match job:
			"gather":
				_gather(d, dt)
			"research":
				_move_to(d,Vector2(0,5),dt)
				if Vector2(d.x,d.z).distance_to(Vector2(0,5)) < 1.5: researchers += 1
			"farm":
				var best := INF
				var target := Vector2(d.x,d.z)
				for plot in state.production.plots:
					var point := Vector2(plot.x,plot.z)
					var distance := target.distance_to(point)
					if distance < best:
						best = distance
						target = point
				_move_to(d,target,dt)
				if Vector2(d.x,d.z).distance_to(target) < 1.5 and best < INF: farmers += 1
			"cultivate":
				if d.dantianOpened:
					d.qi = minf(d.maxQi,d.qi+dt*(4.5+altars*2.5+alchemy*1.5))
					if d.qi >= d.maxQi:
						var rank := REALMS.find(d.realm)
						if rank < REALMS.size()-1:
							d.realm = REALMS[rank+1]
							d.maxQi = roundf(d.maxQi*1.45)
							d.qi = 0.0
							d.morale = minf(100,d.morale+12)
							log_event("%s avançou para %s." % [d.name,d.realm])
			"patrol":
				d.morale = minf(100,d.morale+1.1*dt)
				state.resources.spiritStones += 0.12*dt
			_: pass
		d.hunger = maxf(10,d.hunger-dt*0.35+dorms*dt*0.18)
		if d.hunger < 30 and state.resources.food >= 2:
			state.resources.food -= 2
			d.hunger = minf(100,d.hunger+35)
		if c.temperature < 0:
			var sheltered := false
			for b in state.buildings:
				if b.type == "dormitory" and Vector2(b.x-d.x,b.z-d.z).length() < 3: sheltered = true
			if not sheltered: d.morale = maxf(0,d.morale-dt*minf(2,-c.temperature*0.06))
		if job == "patrol" and not d.get("manual",false):
			var pos := Vector2(d.x,d.z)
			var target := Vector2(d.targetX,d.targetZ)
			if pos.distance_to(target) < 0.3:
				var angle := float(state.elapsedSeconds)*0.31 + float(state.disciples.find(d))*2
				d.targetX = cos(angle)*18
				d.targetZ = sin(angle)*18
			else:
				pos = pos.move_toward(target,dt*3.2)
				d.x = pos.x
				d.z = pos.y
	var days := dt/240.0
	var p: Dictionary = state.production
	p.research = minf(100,p.research+days*researchers*25)
	p.unlocked = ["wheat","cotton","herbs"] if p.research >= 75 else ["wheat","cotton"] if p.research >= 50 else ["wheat"] if p.research >= 25 else []
	for plot in p.plots:
		var crop: Dictionary = CROPS[plot.crop]
		if c.season in crop.seasons and farmers > 0:
			plot.growth = minf(1,plot.growth+days*farmers/maxi(1,p.plots.size())/crop.days)
		if plot.growth >= 1 and farmers > 0:
			var key: String = {"wheat":"food","cotton":"fiber","herbs":"herbs"}[plot.crop]
			p[key] += crop.yield
			p.seeds += 1
			plot.growth = 0.0
	state.resources.food += p.food
	state.resources.herbs += p.herbs
	p.food = 0
	p.herbs = 0
	_tick_build(dt)
	state.eventCooldown -= dt
	if state.eventCooldown <= 0:
		state.eventCooldown = 60.0
		state.resources.spiritStones += 3
		log_event("Jade Spirit Vein surged!")

func supported(p: Dictionary) -> bool:
	if p.kind == "foundation" and p.y == 0: return true
	for q in state.constructionPieces:
		var horizontal: float = abs(q.x-p.x)+abs(q.z-p.z)
		if horizontal == 0 and q.y == p.y-1:
			if q.kind in ["foundation","floor"] and p.kind in ["wall","column","door","stairs","floor"]: return true
			if q.kind in ["column","wall","stairs"] and p.kind in ["floor","roof"]: return true
		if horizontal == 1 and q.y == p.y and q.kind == "foundation" and p.kind == "foundation": return true
		if horizontal == 1 and q.y == p.y-1 and q.kind in ["wall","column","stairs"] and p.kind in ["floor","roof"]: return true
	return false

func queue_piece(kind: String, x: int, y: int, z: int, rotation := 0) -> bool:
	if not COSTS.has(kind) or y < 0 or y > 9: return false
	var p := {"id":"piece_%s"%state.nextId,"kind":kind,"x":x,"y":y,"z":z,"rotation":rotation%4}
	for q in state.constructionPieces:
		if q.x == x and q.y == y and q.z == z: return false
	for order in state.buildOrders:
		var q: Dictionary = order.piece
		if q.x == x and q.y == y and q.z == z: return false
	if not supported(p): return false
	var cost: Array = COSTS[kind]
	if state.resources.wood < cost[0] or state.resources.stone < cost[1]: return false
	state.nextId += 1
	state.resources.wood -= cost[0]
	state.resources.stone -= cost[1]
	state.buildOrders.append({"piece":p,"progress":0.0,"phase":"collect","pickupProgress":0.0})
	return true

func _tick_build(dt: float) -> void:
	var builders: Array = []
	for d in state.disciples:
		if d.job == "build" and d.schedule != "rest" and not d.get("manual",false): builders.append(d)
	for i in range(mini(builders.size(),state.buildOrders.size())-1,-1,-1):
		var order: Dictionary = state.buildOrders[i]
		var worker: Dictionary = builders[i]
		var dest := Vector2(0,5) if order.get("phase","collect") == "collect" else _work_site(order.piece,worker)
		if order.get("phase","collect") == "build" and order.piece.y >= 3:
			worker.targetY = 4.51 + (float(order.piece.y)-3.0)*2.2
		else:
			worker.erase("targetY")
		_move_to(worker,dest,dt)
		var moved := Vector2(worker.x,worker.z)
		if moved.distance_to(dest) > 0.15: continue
		if order.get("phase","collect") == "collect":
			order.pickupProgress = float(order.get("pickupProgress",0)) + dt
			if order.pickupProgress >= 1:
				order.phase = "build"
			continue
		order.progress += dt/6.0
		if order.progress >= 1:
			if supported(order.piece):
				state.constructionPieces.append(order.piece)
			state.buildOrders.remove_at(i)

func _work_site(piece: Dictionary, worker: Dictionary) -> Vector2:
	_ensure_nav()
	var center := Vector2(piece.x*2,piece.z*2)
	var best := INF
	var result := center
	for offset in [Vector2.ZERO,Vector2(2,0),Vector2(-2,0),Vector2(0,2),Vector2(0,-2)]:
		var point: Vector2 = center + offset
		var cell := Vector2i(roundi(point.x),roundi(point.y))
		if not nav.region.has_point(cell) or nav.is_point_solid(cell): continue
		var distance := point.distance_to(Vector2(worker.x,worker.z))
		if distance < best:
			best = distance
			result = point
	return result

func cancel_last() -> bool:
	if state.buildOrders.is_empty(): return false
	var order: Dictionary = state.buildOrders.pop_back()
	var cost: Array = COSTS[order.piece.kind]
	state.resources.wood += cost[0]
	state.resources.stone += cost[1]
	return true

func remove_last() -> bool:
	if not state.buildOrders.is_empty(): return cancel_last()
	if state.constructionPieces.is_empty(): return false
	var remaining: Array = state.constructionPieces.duplicate()
	remaining.pop_back()
	var standing: Array = []
	state.constructionPieces = standing
	var changed := true
	while changed:
		changed = false
		for piece in remaining:
			if piece in standing: continue
			if supported(piece):
				standing.append(piece)
				changed = true
	state.constructionPieces = standing
	nav_signature = ""
	log_event("Peça removida · %d perderam apoio." % (remaining.size()-standing.size()))
	return true

func plant(crop: String, x: int, z: int) -> bool:
	if GardenSite.contains(x,z,1.0) or VillageSite.contains(x,z,1.0): return false
	var p: Dictionary = state.production
	if not CROPS.has(crop) or not crop in p.unlocked: return false
	if p.seeds < CROPS[crop].cost: return false
	for plot in p.plots:
		if plot.x == x and plot.z == z: return false
	p.seeds -= CROPS[crop].cost
	p.plots.append({"x":x,"z":z,"crop":crop,"growth":0.0})
	return true

func save_game(path := "user://colony.json") -> bool:
	var f := FileAccess.open(path,FileAccess.WRITE)
	if not f: return false
	f.store_string(JSON.stringify({"version":1,"sect":state,"speed":speed}))
	return true

func load_game(path := "user://colony.json") -> bool:
	if not FileAccess.file_exists(path): return false
	var data = JSON.parse_string(FileAccess.get_file_as_string(path))
	if not data is Dictionary or data.get("version") != 1 or not data.get("sect") is Dictionary: return false
	var candidate: Dictionary = data.sect
	for key in ["resources","disciples","constructionPieces","buildOrders","production","elapsedSeconds","nextId"]:
		if not candidate.has(key): return false
	state = candidate
	nav_signature = ""
	speed = clampf(float(data.get("speed",1)),0,4)
	return true

var trees: Array = []
var obstacles: Array = []
var nav := AStarGrid2D.new()
var nav_signature := ""

func set_trees(items: Array) -> void:
	trees = items
	if obstacles.is_empty(): nav_signature = ""

func set_obstacles(items: Array) -> void:
	obstacles = items
	nav_signature = ""

func _ensure_nav() -> void:
	var signature := "%d:%d:%d" % [state.constructionPieces.size(),state.harvestedTrees.size(),obstacles.size()]
	if signature == nav_signature: return
	nav_signature = signature
	nav.clear()
	nav.region = Rect2i(-65,-65,131,131)
	nav.cell_size = Vector2.ONE
	nav.diagonal_mode = AStarGrid2D.DIAGONAL_MODE_NEVER
	nav.update()
	var blockers: Array = obstacles if not obstacles.is_empty() else trees
	for o in blockers:
		if int(o.id) in state.harvestedTrees: continue
		var radius: float = float(o.get("radius",0.3)) + 0.36
		for x in range(floori(float(o.x)-radius),ceili(float(o.x)+radius)+1):
			for z in range(floori(float(o.z)-radius),ceili(float(o.z)+radius)+1):
				var cell := Vector2i(x,z)
				if nav.region.has_point(cell) and Vector2(x,z).distance_to(Vector2(o.x,o.z)) < radius:
					nav.set_point_solid(cell)
	for x in range(-65,66):
		for z in range(-65,66):
			var cell := Vector2i(x,z)
			if nav.is_point_solid(cell): continue
			if GardenSite.contains(x,z,0.5) or VillageSite.contains(x,z,0.5):
				nav.set_point_solid(cell)
				continue
			var y: float = height_at.call(x,z) if height_at.is_valid() else 4.2
			if y < 0.4:
				nav.set_point_solid(cell)
	for piece in state.constructionPieces:
		if not piece.kind in ["wall","column","door"]: continue
		for x in range(int(piece.x)*2-2,int(piece.x)*2+3):
			for z in range(int(piece.z)*2-2,int(piece.z)*2+3):
				var cell := Vector2i(x,z)
				if not nav.region.has_point(cell): continue
				var y: float = height_at.call(x,z) if height_at.is_valid() else 4.2
				if blocked(x,z,y): nav.set_point_solid(cell)

func _ground_route(d: Dictionary, target: Vector2) -> Array:
	_ensure_nav()
	var start := Vector2i(roundi(d.x),roundi(d.z))
	var goal := Vector2i(roundi(target.x),roundi(target.y))
	if not nav.region.has_point(start) or not nav.region.has_point(goal): return []
	var was_solid := nav.is_point_solid(start)
	if was_solid: nav.set_point_solid(start,false)
	var points := nav.get_id_path(start,goal,true)
	if was_solid: nav.set_point_solid(start,true)
	var result: Array = []
	for i in range(1,points.size()):
		result.append([float(points[i].x),float(points[i].y)])
	if not points.is_empty() and Vector2(points.back()).distance_to(target) < 1.0:
		result.append([target.x,target.y])
	return result

func _surface_graph() -> Array:
	var nodes: Array = []
	for p in state.constructionPieces:
		if not p.kind in ["foundation","floor","stairs"]: continue
		var base := 4.0 if p.y == 0 else 4.25 if p.y == 1 else 4.38 + (float(p.y)-2.0)*2.2
		var center := Vector2(float(p.x)*2,float(p.z)*2)
		if p.kind == "stairs":
			var axis := Vector2(0,1).rotated(float(p.get("rotation",0))*PI/2)
			for part in range(3):
				var t := float(part)*0.5
				var point := center + axis*(1.0-2.0*t)
				nodes.append({"x":point.x,"z":point.y,"y":base+2.2*t,"piece":p.id,"stair":true})
		else:
			nodes.append({"x":center.x,"z":center.y,"y":base+(0.38 if p.kind == "foundation" else 0.13),"piece":p.id,"stair":false})
	return nodes

func _route(d: Dictionary, target: Vector2) -> Array:
	var ground_start: float = height_at.call(d.x,d.z) if height_at.is_valid() else 4.2
	var ground_end: float = height_at.call(target.x,target.y) if height_at.is_valid() else 4.2
	var sy: float = float(d.get("elevation",ground_start))
	var ey: float = float(d.get("targetY",ground_end))
	if abs(sy-ground_start)<0.4 and abs(ey-ground_end)<0.4:
		return _ground_route(d,target)
	var nodes := _surface_graph()
	var starts: Array[int] = []
	var ends: Array[int] = []
	for i in range(nodes.size()):
		var n: Dictionary = nodes[i]
		var point := Vector2(n.x,n.z)
		if point.distance_to(Vector2(d.x,d.z)) < 1.05 and abs(float(n.y)-sy)<0.65: starts.append(i)
		if point.distance_to(target)<1.05 and abs(float(n.y)-ey)<0.65: ends.append(i)
	if starts.is_empty() and abs(sy-ground_start)<0.65:
		for i in range(nodes.size()):
			var n: Dictionary = nodes[i]
			var ground: float = height_at.call(n.x,n.z) if height_at.is_valid() else 4.2
			if abs(float(n.y)-ground)<0.65 and Vector2(n.x,n.z).distance_to(Vector2(d.x,d.z)) < 8: starts.append(i)
	var ground_target: bool = ends.is_empty() and abs(ey-ground_end)<0.65
	if ground_target:
		for i in range(nodes.size()):
			var n: Dictionary = nodes[i]
			var ground: float = height_at.call(n.x,n.z) if height_at.is_valid() else 4.2
			if abs(float(n.y)-ground)<0.65 and Vector2(n.x,n.z).distance_to(target)<8: ends.append(i)
	for start in starts:
		var first: Dictionary = nodes[start]
		var pre: Array = []
		if Vector2(first.x,first.z).distance_to(Vector2(d.x,d.z)) > 0.15:
			if abs(sy-ground_start)<0.65:
				pre = _ground_route(d,Vector2(first.x,first.z))
				if pre.is_empty(): continue
			else: pre.append([first.x,first.z,first.y])
		var parents := {}
		parents[start] = -1
		var queue: Array[int] = [start]
		var found := -1
		var cursor := 0
		while cursor < queue.size() and cursor < 400:
			var current: int = queue[cursor]
			cursor += 1
			if current in ends:
				found = current
				break
			var a: Dictionary = nodes[current]
			for j in range(nodes.size()):
				if parents.has(j): continue
				var b: Dictionary = nodes[j]
				var distance := Vector2(a.x,a.z).distance_to(Vector2(b.x,b.z))
				var same_stair: bool = a.piece == b.piece and a.stair
				if (same_stair and distance <= 1.05) or (distance > 0.1 and distance <= 2.05 and abs(float(a.y)-float(b.y)) < 0.65):
					parents[j] = current
					queue.append(j)
		if found < 0: continue
		var chain: Array = []
		var index := found
		while index != -1:
			var n: Dictionary = nodes[index]
			chain.push_front([n.x,n.z,n.y])
			index = parents[index]
		pre.append_array(chain)
		if ground_target:
			var last: Dictionary = nodes[found]
			var post := _ground_route({"x":last.x,"z":last.z},target)
			if post.is_empty() and Vector2(last.x,last.z).distance_to(target)>0.2: continue
			pre.append_array(post)
		return pre
	return []

func can_place_piece(kind: String, x: int, y: int, z: int) -> bool:
	if not COSTS.has(kind) or y < 0 or y > 9: return false
	if GardenSite.contains(x*2.0,z*2.0,1.5) or VillageSite.contains(x*2.0,z*2.0,1.5): return false
	for q in state.constructionPieces:
		if q.x == x and q.y == y and q.z == z: return false
	for order in state.buildOrders:
		var q: Dictionary = order.piece
		if q.x == x and q.y == y and q.z == z: return false
	return supported({"kind":kind,"x":x,"y":y,"z":z})

func command_move(id: String, x: float, z: float, y: float = INF) -> bool:
	if GardenSite.contains(x,z,0.5) or VillageSite.contains(x,z,0.5): return false
	for d in state.disciples:
		if d.id == id:
			d.targetX = x
			d.targetZ = z
			if is_finite(y): d.targetY = y
			else: d.erase("targetY")
			d.manual = true
			d.erase("route")
			d.erase("routeGoal")
			d.erase("routeRetry")
			return true
	return false

func blocked(x: float, z: float, feet: float) -> bool:
	for p in state.constructionPieces:
		if not p.kind in ["wall","column","door"]: continue
		var base := 4.38 + (float(p.y)-2.0)*2.2
		if feet >= base+2.05 or feet+1.7 <= base: continue
		var local := Vector2(x-p.x*2.0,z-p.z*2.0).rotated(-float(p.get("rotation",0))*PI/2)
		if p.kind == "column":
			if local.length() < 0.48: return true
		elif abs(local.y) < 0.4 and abs(local.x) < 1.27:
			if p.kind == "wall" or abs(local.x) > 0.65: return true
	return false

func harvest_tree(id: int) -> bool:
	if id in state.harvestedTrees: return false
	state.harvestedTrees.append(id)
	state.resources.wood += 8
	return true

func _process_displacement(dt: float) -> void:
	for d in state.disciples:
		if not d.get("manual",false): continue
		var pos := Vector2(d.x,d.z)
		var target := Vector2(d.targetX,d.targetZ)
		_move_to(d,target,dt)
		if Vector2(d.x,d.z).distance_to(target)<0.2 and (not d.has("targetY") or abs(float(d.get("elevation",0))-float(d.targetY))<0.3):
			d.manual = false
			d.erase("targetY")

func _move_to(d: Dictionary, target: Vector2, dt: float) -> void:
	var goal := "%d,%d,%.1f,%d,%d" % [roundi(target.x),roundi(target.y),float(d.get("targetY",-1000)),state.constructionPieces.size(),state.harvestedTrees.size()]
	var now: float = state.elapsedSeconds
	if d.get("routeGoal","") != goal or (not d.has("route") and now >= float(d.get("routeRetry",0))):
		d.route = _route(d,target)
		d.routeGoal = goal
		d.routeRetry = now + 2.0
	var route: Array = d.get("route",[])
	var pos := Vector2(d.x,d.z)
	while not route.is_empty() and pos.distance_to(Vector2(route[0][0],route[0][1])) < 0.12:
		route.pop_front()
	if not route.is_empty():
		var waypoint := Vector2(route[0][0],route[0][1])
		var distance := pos.distance_to(waypoint)
		var step := minf(distance,dt*2.1)
		if route[0].size() > 2:
			var ground: float = height_at.call(d.x,d.z) if height_at.is_valid() else 4.2
			var current_y: float = float(d.get("elevation",ground))
			d.elevation = lerpf(current_y,float(route[0][2]),step/maxf(distance,0.001))
		else:
			d.erase("elevation")
		pos = pos.move_toward(waypoint,step)
	else:
		d.erase("route")
	d.x = pos.x
	d.z = pos.y
	d.targetX = target.x
	d.targetZ = target.y

func _gather(d: Dictionary, dt: float) -> void:
	if trees.is_empty(): return
	var target: Dictionary = {}
	var best := INF
	for tree in trees:
		if int(tree.id) in state.harvestedTrees: continue
		var distance := Vector2(float(tree.x)-float(d.x),float(tree.z)-float(d.z)).length_squared()
		if distance < best:
			best = distance
			target = tree
	if target.is_empty(): return
	var pos := Vector2(d.x,d.z)
	var center := Vector2(target.x,target.z)
	var direction := (pos-center).normalized()
	if direction.is_zero_approx(): direction = Vector2.RIGHT
	var dest := center + direction * (float(target.get("radius",0.3)) + 0.8)
	_move_to(d,dest,dt)
	pos = Vector2(d.x,d.z)
	if pos.distance_to(center) < float(target.get("radius",0.3)) + 1.1:
		d.treeWork = float(d.get("treeWork",0)) + dt
		if d.treeWork >= 3:
			harvest_tree(int(target.id))
			d.treeWork = 0.0
