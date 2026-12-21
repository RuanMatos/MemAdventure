extends Node3D

var sun: DirectionalLight3D
var precipitation := CPUParticles3D.new()
var current_weather := ""
var target_light := 1.0

func setup(light: DirectionalLight3D) -> void:
	sun = light
	add_child(precipitation)
	precipitation.emitting = false
	precipitation.local_coords = false
	precipitation.amount = 700
	precipitation.lifetime = 2.0
	precipitation.emission_shape = CPUParticles3D.EMISSION_SHAPE_BOX
	precipitation.emission_box_extents = Vector3(19,10,19)
	precipitation.direction = Vector3(0.16,-1,0)
	precipitation.spread = 5
	precipitation.gravity = Vector3.ZERO
	precipitation.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	precipitation.visibility_aabb = AABB(Vector3(-25,-20,-25),Vector3(50,45,50))

func update_weather(conditions: Dictionary) -> void:
	var weather: String = conditions.weather
	var hour: float = conditions.hour
	var daylight := clampf(sin((hour-5)*PI/14),0.04,1.0)
	target_light = 1.05 * daylight * (0.72 if weather != "Clear" else 1.0)
	if weather == current_weather: return
	current_weather = weather
	var snow := weather in ["Snow","Cold snap"]
	precipitation.emitting = false
	if weather == "Clear": return
	var mesh: PrimitiveMesh = SphereMesh.new() if snow else BoxMesh.new()
	if snow:
		(mesh as SphereMesh).radius = 0.025
		(mesh as SphereMesh).height = 0.05
		precipitation.initial_velocity_min = 1.0
		precipitation.initial_velocity_max = 2.0
		precipitation.direction = Vector3(0.2,-1,0)
		precipitation.spread = 20
	else:
		(mesh as BoxMesh).size = Vector3(0.009,0.48,0.009)
		precipitation.initial_velocity_min = 14
		precipitation.initial_velocity_max = 19
		precipitation.spread = 4
	var material := StandardMaterial3D.new()
	material.albedo_color = Color("e3f1f4") if snow else Color("a5c1ce")
	material.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	mesh.material = material
	precipitation.mesh = mesh
	precipitation.emitting = true

func _process(delta: float) -> void:
	var camera := get_viewport().get_camera_3d()
	if camera:
		global_position = camera.global_position + Vector3.UP * 5
	if sun:
		sun.light_energy = lerpf(sun.light_energy,target_light,1.0-exp(-delta*1.5))
