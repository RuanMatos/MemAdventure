extends RefCounted

var state: Dictionary = {
	"level": 1, "xp": 0.0, "max_xp": 100, "realm": "Qi Condensation",
	"hp": 120, "max_hp": 120, "qi": 100.0, "max_qi": 100,
	"character_variant": "male",
	"stats": {"str": 12, "agi": 14, "qi": 16, "per": 11}
}

func set_character_variant(variant: String) -> void:
	state["character_variant"] = "female" if variant == "female" else "male"

func spend_qi(amount: float) -> bool:
	if amount < 0 or state.qi < amount:
		return false
	state.qi -= amount
	return true

func regenerate(dt: float) -> void:
	state.qi = minf(state.max_qi, state.qi + maxf(0, dt) * 6.0)

func add_xp(amount: float) -> bool:
	if amount <= 0:
		return false
	state.xp += amount
	var leveled := false
	while state.xp >= state.max_xp:
		state.xp -= state.max_xp
		state.level += 1
		state.max_xp = int(state.max_xp * 1.45)
		state.max_hp += 20
		state.hp = state.max_hp
		state.max_qi += 15
		state.qi = state.max_qi
		state.stats.str += 2
		state.stats.agi += 2
		state.stats.qi += 3
		state.stats.per += 1
		leveled = true
	state.realm = "Nascent Soul" if state.level >= 10 else "Golden Core" if state.level >= 7 else "Foundation Establishment" if state.level >= 4 else "Qi Condensation"
	return leveled

func restore(value: Variant) -> bool:
	if not value is Dictionary:
		return false
	for key in ["level", "xp", "max_xp", "hp", "max_hp", "qi", "max_qi"]:
		if not value.get(key) is float and not value.get(key) is int:
			return false
	if value.level < 1 or value.level > 1000 or value.max_xp < 1 or value.max_hp < 1 or value.max_qi < 1:
		return false
	if not value.get("stats") is Dictionary or not value.get("realm") is String:
		return false
	for key in ["str", "agi", "qi", "per"]:
		if not value.stats.get(key) is float and not value.stats.get(key) is int:
			return false
	state = value.duplicate(true)
	var variant := str(state.get("character_variant", "male"))
	state["character_variant"] = "female" if variant == "female" else "male"
	state.qi = clampf(state.qi, 0, state.max_qi)
	state.hp = clampf(state.hp, 0, state.max_hp)
	return true
