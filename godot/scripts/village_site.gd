extends RefCounted

const HALF_SIZE := Vector2(5.1, 5.3)
const BLEND := 1.5
const PLOTS := [
	[Vector2(30,-15),12.09], [Vector2(42,-15),10.27],
	[Vector2(30,-3),10.19], [Vector2(42,-3),8.38],
	[Vector2(30,9),7.26], [Vector2(42,9),7.43],
	[Vector2(30,21),6.73], [Vector2(42,21),6.09]
]

static func distance_to_plot(point: Vector2, center: Vector2) -> float:
	var d := (point-center).abs()-HALF_SIZE
	return Vector2(maxf(d.x,0),maxf(d.y,0)).length()

static func contains(x: float, z: float, margin := 0.0) -> bool:
	for plot in PLOTS:
		if distance_to_plot(Vector2(x,z),plot[0]) <= margin: return true
	return false

static func grade(x: float, z: float, original: float) -> float:
	var nearest := INF
	var level := original
	for plot in PLOTS:
		var distance := distance_to_plot(Vector2(x,z),plot[0])
		if distance < nearest:
			nearest = distance
			level = float(plot[1])
	return lerpf(original,level,1.0-smoothstep(0.0,BLEND,nearest)) if nearest < BLEND else original
