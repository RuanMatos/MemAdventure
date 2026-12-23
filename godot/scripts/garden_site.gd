extends RefCounted

## Native-only prepared plot. Coordinates are in island meters.
const CENTER := Vector2(0, 32)
const SCALE := 0.9
const HALF_SIZE := Vector2(24.5, 20.5) * SCALE
const LEVEL := 5.5
const BLEND := 4.0

static func distance_to_plot(x: float, z: float) -> float:
	var offset := (Vector2(x,z) - CENTER).abs() - HALF_SIZE
	return Vector2(maxf(offset.x,0),maxf(offset.y,0)).length()

static func contains(x: float, z: float, margin := 0.0) -> bool:
	return distance_to_plot(x,z) <= margin

static func grade(x: float, z: float, original: float) -> float:
	var distance := distance_to_plot(x,z)
	var blend := 1.0 - smoothstep(0.0, BLEND, distance)
	return lerpf(original, LEVEL, blend)
