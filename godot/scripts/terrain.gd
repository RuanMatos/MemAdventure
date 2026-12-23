extends RefCounted

const GardenSite = preload("res://scripts/garden_site.gd")
const VillageSite = preload("res://scripts/village_site.gd")

var data: Dictionary
var heights: Array
var segments: int
var size: float

func _init() -> void:
	data = JSON.parse_string(FileAccess.get_file_as_string("res://data/island.json"))
	heights = data["heights"]
	segments = int(data["segments"])
	size = float(data["size"])
	# Grade the native garden plot before creating either mesh or collision.
	for iz in range(segments + 1):
		for ix in range(segments + 1):
			var x := (float(ix) / segments - 0.5) * size
			var z := (float(iz) / segments - 0.5) * size
			if GardenSite.contains(x,z,GardenSite.BLEND) or VillageSite.contains(x,z,VillageSite.BLEND):
				var index := iz * (segments + 1) + ix
				var height := GardenSite.grade(x,z,float(heights[index]))
				heights[index] = VillageSite.grade(x,z,height)
	data["obstacles"] = data["obstacles"].filter(func(o):
		return not GardenSite.contains(float(o.x),float(o.z),GardenSite.BLEND + float(o.radius)) \
			and not VillageSite.contains(float(o.x),float(o.z),VillageSite.BLEND + float(o.radius)))

func height_at(x: float, z: float) -> float:
	var gx := clampf((x / size + 0.5) * segments, 0.0, segments - 0.0001)
	var gz := clampf((z / size + 0.5) * segments, 0.0, segments - 0.0001)
	var ix := int(floor(gx))
	var iz := int(floor(gz))
	var fx := gx - ix
	var fz := gz - iz
	var stride := segments + 1
	var a := float(heights[iz * stride + ix])
	var b := float(heights[(iz + 1) * stride + ix])
	var c := float(heights[(iz + 1) * stride + ix + 1])
	var d := float(heights[iz * stride + ix + 1])
	if fx + fz <= 1.0:
		return a + fx * (d - a) + fz * (b - a)
	return c + (1.0 - fx) * (b - c) + (1.0 - fz) * (d - c)

func make_mesh() -> ArrayMesh:
	var vertices := PackedVector3Array()
	var normals := PackedVector3Array()
	var colors := PackedColorArray()
	var indices := PackedInt32Array()
	var step := size / segments
	for iz in range(segments + 1):
		for ix in range(segments + 1):
			var x := -size * 0.5 + ix * step
			var z := -size * 0.5 + iz * step
			var index := iz * (segments + 1) + ix
			vertices.append(Vector3(x, float(heights[index]), z))
			normals.append(Vector3(height_at(x - step, z) - height_at(x + step, z), 2.0 * step, height_at(x, z - step) - height_at(x, z + step)).normalized())
			var rgb: Array = data["colors"][index]
			colors.append(Color(float(rgb[0]), float(rgb[1]), float(rgb[2]), 1))
	for iz in range(segments):
		for ix in range(segments):
			var a := iz * (segments + 1) + ix
			var b := a + segments + 1
			var c := b + 1
			var d := a + 1
			indices.append_array(PackedInt32Array([a, d, b, d, c, b]))
	var arrays := []
	arrays.resize(Mesh.ARRAY_MAX)
	arrays[Mesh.ARRAY_VERTEX] = vertices
	arrays[Mesh.ARRAY_NORMAL] = normals
	arrays[Mesh.ARRAY_COLOR] = colors
	arrays[Mesh.ARRAY_INDEX] = indices
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	return mesh
