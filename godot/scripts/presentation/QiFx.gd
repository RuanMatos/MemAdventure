extends Node3D

var slash_mesh: ArrayMesh
var ring_mesh := TorusMesh.new()
var spark_mesh := SphereMesh.new()
var glow := StandardMaterial3D.new()
var rng := RandomNumberGenerator.new()
var sound: AudioStreamWAV

func _ready() -> void:
	rng.seed = 781
	glow.albedo_color = Color("69f4e0")
	glow.emission_enabled = true
	glow.emission = Color("35cfcf")
	glow.emission_energy_multiplier = 2.0
	glow.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	glow.cull_mode = BaseMaterial3D.CULL_DISABLED
	ring_mesh.inner_radius = 0.65
	ring_mesh.outer_radius = 0.75
	ring_mesh.material = glow
	spark_mesh.radius = 0.035
	spark_mesh.height = 0.13
	spark_mesh.radial_segments = 5
	spark_mesh.rings = 2
	spark_mesh.material = glow
	slash_mesh = _make_slash()
	sound = _make_sound()

func _make_slash() -> ArrayMesh:
	var surface := SurfaceTool.new()
	surface.begin(Mesh.PRIMITIVE_TRIANGLES)
	for i in range(32):
		var a := float(i) / 32.0
		var b := float(i + 1) / 32.0
		var p := _arc(a, 1.0)
		var q := _arc(b, 1.0)
		var r := _arc(a, 1.0 - 0.22 * sin(a * PI))
		var s := _arc(b, 1.0 - 0.22 * sin(b * PI))
		for v in [p, q, r, r, q, s]:
			surface.add_vertex(v)
	surface.generate_normals()
	surface.set_material(glow)
	return surface.commit()

func _arc(t: float, radius: float) -> Vector3:
	var angle := lerpf(-1.3, 1.3, t)
	return Vector3(sin(angle) * radius, cos(angle) * radius, 0.08 * sin(t * PI))

func burst(pos: Vector3) -> void:
	if not is_node_ready(): return
	var ring := MeshInstance3D.new()
	ring.mesh = ring_mesh
	add_child(ring)
	ring.global_position = pos
	var tween := create_tween()
	tween.tween_property(ring, "scale", Vector3.ONE * 4, 0.4).set_trans(Tween.TRANS_QUAD).set_ease(Tween.EASE_OUT)
	tween.tween_callback(ring.queue_free)
	_sparks(pos)
	_sound(pos)

func slash(pos: Vector3, direction: Vector3) -> void:
	if not is_node_ready(): return
	var arc := MeshInstance3D.new()
	arc.mesh = slash_mesh
	add_child(arc)
	arc.global_position = pos
	if direction.length_squared() > 0.001:
		arc.look_at(pos + direction.normalized(), Vector3.UP if abs(direction.normalized().dot(Vector3.UP)) < 0.99 else Vector3.RIGHT)
	var start := arc.rotation.z
	arc.scale = Vector3.ONE * 0.75
	var tween := create_tween().set_parallel(true)
	tween.tween_property(arc, "rotation:z", start + 1.8, 0.25)
	tween.tween_property(arc, "scale", Vector3.ONE * 2.2, 0.25)
	tween.chain().tween_callback(arc.queue_free)
	_sparks(pos)
	_sound(pos)

func _sparks(pos: Vector3) -> void:
	for i in range(12):
		var spark := MeshInstance3D.new()
		spark.mesh = spark_mesh
		add_child(spark)
		spark.global_position = pos
		var offset := Vector3(rng.randf_range(-1, 1), rng.randf_range(-0.4, 1.2), rng.randf_range(-1, 1))
		var tween := create_tween().set_parallel(true)
		tween.tween_property(spark, "global_position", pos + offset * 1.5, 0.35)
		tween.tween_property(spark, "scale", Vector3.ONE * 0.01, 0.35)
		tween.chain().tween_callback(spark.queue_free)

func _make_sound() -> AudioStreamWAV:
	# A short generated PCM clip avoids streaming underruns.
	var stream := AudioStreamWAV.new()
	stream.format = AudioStreamWAV.FORMAT_16_BITS
	stream.mix_rate = 22050
	var data := PackedByteArray()
	data.resize(4000 * 2)
	for i in range(4000):
		var t := float(i) / 22050.0
		var sample := sin(TAU * (600.0 * t - 900.0 * t * t)) * exp(-t * 22.0) * 0.16
		data.encode_s16(i * 2, int(sample * 32767.0))
	stream.data = data
	return stream

func _sound(pos: Vector3) -> void:
	var audio := AudioStreamPlayer3D.new()
	audio.stream = sound
	add_child(audio)
	audio.global_position = pos
	audio.finished.connect(audio.queue_free)
	audio.play()
