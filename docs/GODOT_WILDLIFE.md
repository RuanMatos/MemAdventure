# Fauna no Godot

O controlador `godot/scripts/wildlife/wildlife.gd` contém as 13 entradas do catálogo web, com cores, escala, habitat, comportamento e sementes. Os modelos são gerados com primitivas próprias.

## Integração

Instancie o script como Node3D e chame `setup(Callable(terrain, "height_at"))` uma vez. O método de altura recebe x e z. O controlador atualiza os animais automaticamente.

- `nearest_index(point: Vector3, radius: float) -> int` retorna o índice próximo ou -1.
- `pick_ray(origin, direction, max_distance = 100.0) -> int` testa volumes aproximados de seleção ao longo do raio.
- `inspect(index: int) -> Dictionary` emite `inspected(dna)`.
- `apply_damage(index: int, amount: float) -> bool` retorna true ao derrotar e emite `defeated(dna)`. Índices posteriores podem mudar após remoção.
- `serialize() -> Dictionary` e `restore(state) -> bool` preservam posições, vida, destinos, fase e estado aleatório. Chame `setup` antes de restaurar.
- DNA contém id, name, form, behavior, habitat, scale, mythic e seed.

Os animais vagam por habitat, evitam animais agressivos próximos e animam membros. A geometria é procedural. A cada cinco segundos a ecologia verifica predação por proximidade, morte por idade ou energia e reprodução com variação de escala e semente. A população é limitada a 32. Fundadores isolados podem reproduzir sem parceiro após o tempo de espera. A reprodução entre parceiros exige mesma espécie. Os índices podem mudar, mas cada DNA tem um `uid` persistente. O formato de save versão 2 guarda a população, inclusive descendentes. O sinal `life_event(kind, dna, position)` informa nascimento, predação e morte.

## Validação

Execute `C:\Godot\Godot_v4.8-stable_win64_console.exe --headless --path godot --script res://tests/wildlife_smoke.gd` com uma pasta de dados de usuário gravável. O teste verifica catálogo, proximidade, inspeção e remoção.
