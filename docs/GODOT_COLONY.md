# Seita no Godot

`godot/scripts/colony/ColonyController.gd` é o controlador de estado e simulação. Instancie o script como filho da cena e atribua `height_at` ao método de altura do terreno e `set_trees` à lista de obstáculos de tipo árvore com id, x e z.

O controlador atualiza a cada 0,25 s. `speed` aceita 0 a 4. `conditions()` retorna dia, hora, estação (índice de 0 a 3), clima e temperatura. `state` contém recursos, discípulos, edifícios, módulos, ordens, produção, árvores removidas e eventos.

## Comandos

- `recruit()`, `assign_job(id, job)`, `set_schedule(id, schedule)` e `open_dantian(id)` gerenciam discípulos.
- `place_building(kind, x, z)` cria edifícios com custo. `queue_piece(kind, x, y, z, rotation)` solicita módulos em coordenadas de grade de 2 m. `can_place_piece` verifica apoio e ocupação. `cancel_last()` devolve recursos de uma ordem.
- `plant(crop, x, z)` exige pesquisa e sementes. `command_move(id, x, z)` move manualmente. `blocked(x, z, feet)` consulta colisão dos módulos. `harvest_tree(id)` remove uma árvore do estado e acrescenta madeira.
- `save_game(path)` e `load_game(path)` usam JSON em `user://colony.json` por padrão. O formato é independente do save web.

## Limitações

A navegação usa uma grade A* limitada à região central da ilha, com obstáculos, terreno e paredes. Passe todos os obstáculos por `set_obstacles` para incluir rochas e cristais. Rotas são armazenadas por discípulo e novas tentativas são espaçadas em dois segundos. Um grafo de superfícies conecta fundações, pisos e escadas por pontos com altura. `command_move(id, x, z, y)` aceita altura opcional e `elevation` contém a altura interpolada quando o discípulo usa a estrutura. A coleta e a construção usam tempos e posições simplificados. O carregamento valida campos essenciais e precisa de validação completa para arquivos externos. A apresentação dos edifícios e a atualização visual de árvores removidas pertencem à cena.

## Testes

```powershell
$env:APPDATA = (Join-Path (Get-Location) 'godot/.runtime')
& 'C:\Godot\Godot_v4.8-stable_win64_console.exe' --headless --path godot --script res://tests/colony.gd
```

O teste cobre estado inicial, ordem de construção, apoio, abertura do dantian, edifício, coleta e persistência.
