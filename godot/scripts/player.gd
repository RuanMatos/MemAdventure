extends CharacterBody3D

signal harvest_requested
signal qi_requested(origin: Vector3, direction: Vector3)

const MALE_MODEL := preload("res://assets/tripo/rigged/wuxia_swordsman_rigged.glb")
const FEMALE_MODEL := preload("res://assets/tripo/rigged/wuxia_swordswoman_rigged.glb")

var yaw := 0.0
var pitch := -0.08
var first_person := false
var character_variant := "male"
var camera_rig := Node3D.new()
var arm := SpringArm3D.new()
var camera := Camera3D.new()
var model: Node3D
var animation: AnimationPlayer
var gravity: float = ProjectSettings.get_setting("physics/3d/default_gravity")
var enabled := true
var cooldown := 0.0

func set_enabled(value: bool) -> void:
	enabled = value
	set_physics_process(value)
	set_process_unhandled_input(value)
	collision_layer = 1 if value else 0
	collision_mask = 1 if value else 0
	if not value:
		Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
		velocity = Vector3.ZERO
	elif camera.is_inside_tree():
		camera.make_current()

func _ready() -> void:
	var collider := CollisionShape3D.new()
	var capsule := CapsuleShape3D.new()
	capsule.radius = 0.3
	capsule.height = 1.7
	collider.shape = capsule
	collider.position.y = 0.85
	add_child(collider)
	set_character_model(character_variant)
	camera_rig.position.y = 1.55
	add_child(camera_rig)
	camera_rig.add_child(arm)
	arm.spring_length = 4.6
	arm.margin = 0.2
	arm.add_excluded_object(get_rid())
	var sphere := SphereShape3D.new()
	sphere.radius = 0.18
	arm.shape = sphere
	arm.add_child(camera)
	camera.current = true
	camera.fov = 70
	camera_rig.rotation.x = pitch

func set_character_model(variant: String) -> void:
	character_variant = "female" if variant == "female" else "male"
	if not is_inside_tree():
		return
	var previous_rotation := PI
	if is_instance_valid(model):
		previous_rotation = model.rotation.y
		remove_child(model)
		model.queue_free()
	var packed := FEMALE_MODEL if character_variant == "female" else MALE_MODEL
	model = packed.instantiate()
	add_child(model)
	model.rotation.y = previous_rotation
	model.visible = not first_person
	animation = _find_animation(model)
	if animation and animation.has_animation("Idle"):
		animation.play("Idle")

func _find_animation(node: Node) -> AnimationPlayer:
	if node is AnimationPlayer:
		return node
	for child in node.get_children():
		var found := _find_animation(child)
		if found:
			return found
	return null

func _unhandled_input(event: InputEvent) -> void:
	if not enabled: return
	if event is InputEventMouseButton and event.button_index == MOUSE_BUTTON_LEFT and event.pressed:
		if Input.mouse_mode != Input.MOUSE_MODE_CAPTURED:
			Input.mouse_mode = Input.MOUSE_MODE_CAPTURED
		elif cooldown <= 0:
			cooldown = 0.35
			qi_requested.emit(camera.global_position, -camera.global_basis.z)
	if event is InputEventMouseMotion and Input.mouse_mode == Input.MOUSE_MODE_CAPTURED:
		yaw -= event.relative.x * 0.0022
		pitch = clampf(pitch - event.relative.y * 0.0022, -1.35, 1.2)
	if event is InputEventKey and event.pressed and not event.echo:
		match event.physical_keycode:
			KEY_ESCAPE: Input.mouse_mode = Input.MOUSE_MODE_VISIBLE
			KEY_V:
				first_person = not first_person
				arm.spring_length = 0.0 if first_person else 4.6
				model.visible = not first_person
			KEY_E: harvest_requested.emit()

func _physics_process(delta: float) -> void:
	camera_rig.rotation = Vector3(pitch, yaw, 0)
	var input_dir := Vector2(
		float(Input.is_physical_key_pressed(KEY_D)) - float(Input.is_physical_key_pressed(KEY_A)),
		float(Input.is_physical_key_pressed(KEY_S)) - float(Input.is_physical_key_pressed(KEY_W)))
	var direction := (Basis(Vector3.UP, yaw) * Vector3(input_dir.x, 0, input_dir.y)).normalized()
	var speed := 14.5 if Input.is_physical_key_pressed(KEY_SHIFT) else 8.2
	cooldown = maxf(0, cooldown - delta)
	velocity.x = move_toward(velocity.x, direction.x * speed, 22.0 * delta)
	velocity.z = move_toward(velocity.z, direction.z * speed, 22.0 * delta)
	if not is_on_floor():
		velocity.y -= 24.0 * delta
	elif Input.is_physical_key_pressed(KEY_SPACE):
		velocity.y = 9.5
	else:
		velocity.y = -0.5
	if is_on_floor() and direction.length_squared() > 0.01:
		_try_step(Vector3(velocity.x,0,velocity.z)*delta)
	move_and_slide()
	var horizontal := Vector2(global_position.x,global_position.z)
	if horizontal.length() > 78:
		horizontal = horizontal.normalized() * 78
		global_position.x = horizontal.x
		global_position.z = horizontal.y
	if direction.length_squared() > 0.01:
		var target := atan2(-direction.x, -direction.z)
		model.rotation.y = lerp_angle(model.rotation.y, target + PI, 1.0 - exp(-12.0 * delta))
	if animation:
		var horiz_speed := Vector2(velocity.x, velocity.z).length()
		var sprinting := Input.is_physical_key_pressed(KEY_SHIFT) and horiz_speed > 0.25
		var clip := "Run" if (sprinting and animation.has_animation("Run")) else "Walk" if horiz_speed > 0.25 else "Idle"
		if animation.has_animation(clip) and animation.current_animation != clip:
			animation.play(clip, 0.2)
		animation.speed_scale = 1.0

func _try_step(motion: Vector3) -> void:
	if motion.is_zero_approx() or not test_move(global_transform,motion):
		return
	var raised := global_transform.translated(Vector3.UP * 0.32)
	if test_move(raised,motion):
		return
	var forward := raised.translated(motion)
	if not test_move(forward,Vector3.DOWN * 0.36):
		return
	global_position.y += 0.32
