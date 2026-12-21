extends Camera3D

signal world_clicked(point: Vector3, collider: Object)
signal world_hovered(point: Vector3)
signal world_commanded(point: Vector3)

var active := false
var height_at: Callable
var center := Vector3.ZERO
var zoom := 25.0
var yaw := 0.0
var dragging := false
var right_drag := false
var drag_distance := 0.0
var last_hover := Vector2(-1000, -1000)

func _ready() -> void:
	projection = Camera3D.PROJECTION_ORTHOGONAL
	_update_camera()

func activate(enabled: bool) -> void:
	active = enabled
	if enabled:
		make_current()
		_update_camera()

func focus(point: Vector3) -> void:
	center = point
	_update_camera()

func _update_camera() -> void:
	size = zoom
	global_position = center + Basis(Vector3.UP, yaw) * Vector3(0, 32, 25)
	look_at(center, Vector3.UP)

func _process(delta: float) -> void:
	if not active:
		return
	var direction := Vector3.ZERO
	direction.x = float(Input.is_physical_key_pressed(KEY_D) or Input.is_physical_key_pressed(KEY_RIGHT)) - float(Input.is_physical_key_pressed(KEY_A) or Input.is_physical_key_pressed(KEY_LEFT))
	direction.z = float(Input.is_physical_key_pressed(KEY_S) or Input.is_physical_key_pressed(KEY_DOWN)) - float(Input.is_physical_key_pressed(KEY_W) or Input.is_physical_key_pressed(KEY_UP))
	if direction.length_squared() > 0:
		center += Basis(Vector3.UP, yaw) * direction.normalized() * delta * zoom * 0.65
		center.x = clampf(center.x, -70, 70)
		center.z = clampf(center.z, -70, 70)
		if height_at.is_valid():
			center.y = height_at.call(center.x, center.z)
		_update_camera()

func _pick(screen: Vector2) -> Dictionary:
	var origin := project_ray_origin(screen)
	var end := origin + project_ray_normal(screen) * 300
	var query := PhysicsRayQueryParameters3D.create(origin, end)
	var hit := get_world_3d().direct_space_state.intersect_ray(query)
	if not hit.is_empty():
		return hit
	var plane := Plane(Vector3.UP, center.y)
	var point: Variant = plane.intersects_ray(origin, project_ray_normal(screen))
	return {"position": point if point != null else center, "collider": null}

func _unhandled_input(event: InputEvent) -> void:
	if not active:
		return
	if event is InputEventMouseButton:
		if event.button_index == MOUSE_BUTTON_WHEEL_UP and event.pressed:
			zoom = maxf(8, zoom - 2)
			_update_camera()
		elif event.button_index == MOUSE_BUTTON_WHEEL_DOWN and event.pressed:
			zoom = minf(70, zoom + 2)
			_update_camera()
		elif event.button_index == MOUSE_BUTTON_MIDDLE:
			dragging = event.pressed
		elif event.button_index == MOUSE_BUTTON_RIGHT:
			if event.pressed:
				right_drag = true
				drag_distance = 0
			else:
				if right_drag and drag_distance < 5:
					world_commanded.emit(_pick(event.position).position)
				right_drag = false
		elif event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
			var hit := _pick(event.position)
			world_clicked.emit(hit.position, hit.get("collider"))
	elif event is InputEventMouseMotion:
		if right_drag:
			drag_distance += event.relative.length()
			yaw -= event.relative.x * 0.006
			_update_camera()
		if dragging:
			center += Basis(Vector3.UP, yaw) * Vector3(-event.relative.x, 0, -event.relative.y) * zoom * 0.0015
			if height_at.is_valid():
				center.y = height_at.call(center.x, center.z)
			_update_camera()
		if event.position.distance_squared_to(last_hover) > 16:
			last_hover = event.position
			world_hovered.emit(_pick(event.position).position)
