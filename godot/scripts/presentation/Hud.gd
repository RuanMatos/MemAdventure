extends CanvasLayer
signal command_requested(command: String)
signal modal_changed(open: bool)
var bars := {}
var title := Label.new()
var menu := PanelContainer.new()
var log_label := Label.new()
var entries: Array[String] = []
var tabs: HBoxContainer
var content: VBoxContainer
var active := "SYSTEM"
var panels: Dictionary = {}
var selected_disciple_id := ""
var selected_dna: Dictionary = {}
var wildlife_roster: Array = []

func _panel_style() -> StyleBoxFlat:
	var style := StyleBoxFlat.new()
	style.bg_color = Color("10252aef")
	style.border_color = Color("658b82")
	style.set_border_width_all(1)
	style.set_corner_radius_all(8)
	style.content_margin_left = 14
	style.content_margin_right = 14
	style.content_margin_top = 10
	style.content_margin_bottom = 10
	return style

func _ready() -> void:
	var panel := PanelContainer.new()
	panel.add_theme_stylebox_override("panel", _panel_style())
	panel.position = Vector2(20, 20)
	add_child(panel)
	var box := VBoxContainer.new()
	panel.add_child(box)
	box.add_child(title)
	title.add_theme_color_override("font_color", Color("e6d29b"))
	title.add_theme_font_size_override("font_size", 18)
	for key in ["HP", "QI", "XP"]:
		var row := HBoxContainer.new()
		box.add_child(row)
		var label := Label.new()
		label.text = key
		row.add_child(label)
		var bar := ProgressBar.new()
		bar.custom_minimum_size = Vector2(190, 12)
		bar.show_percentage = false
		var fill := StyleBoxFlat.new()
		fill.bg_color = {"HP":Color("df6870"),"QI":Color("56c7c9"),"XP":Color("d7b56b")}[key]
		fill.set_corner_radius_all(4)
		bar.add_theme_stylebox_override("fill", fill)
		var background := StyleBoxFlat.new()
		background.bg_color = Color("253a40")
		background.set_corner_radius_all(4)
		bar.add_theme_stylebox_override("background", background)
		row.add_child(bar)
		bars[key] = bar
	box.add_child(log_label)
	menu.position = Vector2(320, 80)
	menu.add_theme_stylebox_override("panel", _panel_style())
	menu.visible = false
	add_child(menu)
	var layout := VBoxContainer.new()
	menu.add_child(layout)
	tabs = HBoxContainer.new()
	layout.add_child(tabs)
	for name in ["SYSTEM", "Seita", "Construção", "Cultivo", "Bestiário"]:
		var tab := Button.new()
		tab.text = name
		tabs.add_child(tab)
		tab.pressed.connect(func(): show_panel(name))
	var scroll := ScrollContainer.new()
	scroll.custom_minimum_size = Vector2(480, 380)
	layout.add_child(scroll)
	content = VBoxContainer.new()
	content.size_flags_horizontal = Control.SIZE_EXPAND_FILL
	scroll.add_child(content)
	show_panel("SYSTEM")
	var quick := Button.new()
	quick.text = "Sistema  [Tab]"
	quick.set_anchors_preset(Control.PRESET_BOTTOM_LEFT)
	quick.offset_left = 20
	quick.offset_right = 150
	quick.offset_top = -60
	quick.offset_bottom = -20
	add_child(quick)
	quick.pressed.connect(func(): set_open(not menu.visible))
func update_progress(state: Dictionary) -> void:
	title.text = "LV.%s · %s" % [state.get("level", 1), state.get("realm", "Mortal Body")]
	for key in bars:
		var k: String = key.to_lower()
		bars[key].max_value = maxf(1, float(state.get("max_" + k, 100)))
		bars[key].value = float(state.get(k, 0))
func log_event(message: String) -> void:
	entries.push_front(message)
	if entries.size() > 4:
		entries.pop_back()
	log_label.text = "\n".join(entries)
func set_panel_data(name: String, lines: Array, commands: Dictionary) -> void:
	if panels.get(name, {}) == {"lines": lines, "commands": commands}:
		return
	panels[name] = {"lines": lines, "commands": commands}
	if active == name and is_instance_valid(content):
		show_panel(name)

func update_colony(state: Dictionary, conditions: Dictionary, speed: float) -> void:
	var resources: Dictionary = state.get("resources", {})
	var lines: Array = ["Dia %s · %02d:00 · %s · %s°C" % [conditions.get("day", 1), int(conditions.get("hour", 0)), conditions.get("weather", ""), conditions.get("temperature","")]]
	for key in resources:
		lines.append("%s · %d" % [key, int(resources[key])])
	var commands := {"Recrutar": "recruit", "Pausa": "speed:0", "1×": "speed:1", "2×": "speed:2", "4×": "speed:4"}
	for d in state.get("disciples", []):
		lines.append("%s · %s · %s" % [d.get("name"), d.get("realm"), d.get("job")])
		commands["Selecionar · " + str(d.get("name"))] = "select:" + str(d.get("id"))
		if str(d.get("id")) == selected_disciple_id:
			lines.append("Qi %d/%d · Fome %d · Moral %d" % [int(d.get("qi",0)),int(d.get("maxQi",0)),int(d.get("hunger",0)),int(d.get("morale",0))])
			commands["Dantian · " + str(d.get("name"))] = "dantian:" + str(d.get("id"))
			commands["Mover · " + str(d.get("name"))] = "move:" + str(d.get("id"))
			for job in ["gather", "build", "cultivate", "patrol", "research", "farm", "idle"]:
				commands[str(d.get("name")) + " · " + job] = "job:%s:%s" % [d.get("id"), job]
			for schedule in ["auto", "work", "rest", "cultivate"]:
				commands["Horário · " + schedule] = "schedule:%s:%s" % [d.get("id"), schedule]
	set_panel_data("Seita", lines, commands)
	var build := {}
	for kind in ["foundation", "floor", "wall", "column", "door", "stairs", "roof"]:
		build[kind] = "build:" + kind
	for kind in ["altar", "dormitory", "alchemy", "watchtower"]:
		build[kind] = "building:" + kind
	build["Girar"] = "rotate"
	build["Subir nível"] = "level:1"
	build["Descer nível"] = "level:-1"
	build["Cancelar ou remover última"] = "cancel_build"
	set_panel_data("Construção", ["Peças · %d" % state.get("constructionPieces", []).size(), "Ordens · %d" % state.get("buildOrders", []).size()], build)
	var production: Dictionary = state.get("production", {})
	set_panel_data("Cultivo", ["Pesquisa · %d%%" % int(production.get("research", 0)), "Sementes · %d" % int(production.get("seeds", 0)), "Fibra · %d" % int(production.get("fiber",0))], {"Trigo":"crop:wheat", "Algodão":"crop:cotton", "Ervas":"crop:herbs"})

func inspect_wildlife(dna: Dictionary) -> void:
	selected_dna = dna
	_refresh_wildlife_panel()
	show_panel("Bestiário")
	set_open(true)

func update_wildlife(animals: Array) -> void:
	var roster: Array = []
	for animal in animals:
		var dna: Dictionary = animal.dna
		roster.append({"uid":dna.get("uid"),"name":dna.get("name")})
	if roster != wildlife_roster:
		wildlife_roster = roster
		_refresh_wildlife_panel()

func _refresh_wildlife_panel() -> void:
	var lines: Array = ["População · %d" % wildlife_roster.size()]
	if not selected_dna.is_empty():
		lines.append(str(selected_dna.get("name","")))
		lines.append("Comportamento · " + str(selected_dna.get("behavior","")))
		lines.append("Habitat · " + str(selected_dna.get("habitat","")))
		lines.append("Semente · " + str(selected_dna.get("seed","")))
	var commands := {}
	for entry in wildlife_roster:
		commands["%s · %s" % [entry.name,entry.uid]] = "locate:" + str(entry.uid)
	set_panel_data("Bestiário", lines, commands)
func show_panel(name: String) -> void:
	active = name
	if not is_instance_valid(content):
		return
	for child in content.get_children():
		content.remove_child(child)
		child.queue_free()
	var data: Dictionary = panels.get(name, {})
	var heading := Label.new()
	heading.text = name
	content.add_child(heading)
	for line in data.get("lines", []):
		var label := Label.new()
		label.text = str(line)
		content.add_child(label)
	for caption in data.get("commands", {}):
		var command: String = str(data["commands"][caption])
		var button := Button.new()
		button.text = str(caption)
		content.add_child(button)
		button.pressed.connect(func(): command_requested.emit(command))
func set_open(open: bool) -> void:
	menu.visible = open
	modal_changed.emit(open)
func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and event.physical_keycode in [KEY_TAB, KEY_K]:
		set_open(not menu.visible)
		get_viewport().set_input_as_handled()
