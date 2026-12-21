# Interface e efeitos no Godot

`Hud.gd` é um CanvasLayer. Adicione-o à cena e chame `update_progress(state)` com level, realm, hp, max_hp, qi, max_qi, xp e max_xp. Use `log_event(message)` para o histórico. Tab e K alternam o menu. O sinal `command_requested(command)` informa a opção selecionada ao controlador principal.

`QiFx.gd` é um Node3D. Adicione-o à cena e chame `burst(pos)` com uma posição global para criar um anel de Qi, faíscas e som sintetizado. `slash(pos, direction)` cria um arco animado orientado à direção. Malhas, material e áudio são reutilizados. Os nós temporários são removidos ao terminar.

O menu emite comandos e depende do controlador principal para executar ações. `modal_changed(open)` informa a abertura e o fechamento. `set_open(open)` permite alternar o menu externamente.

`update_colony(state, conditions, speed)` atualiza seita, construção e cultivo com dados do controlador da seita. Os comandos emitidos são `recruit`, `speed:N`, `dantian:ID`, `job:ID:TAREFA`, `build:TIPO`, `cancel_build` e `crop:TIPO`. O controlador principal deve encaminhá-los às operações correspondentes. Construção e cultivo selecionam o tipo, e o controlador do mundo determina a posição.

`inspect_wildlife(dna)` abre o bestiário com nome, comportamento, habitat e semente. `set_panel_data(name, lines, commands)` permite fornecer conteúdo adicional. `commands` associa o texto do botão à string enviada pelo sinal.

O painel da seita também emite `select:ID`, `move:ID` e `schedule:ID:HORÁRIO`. O controlador deve definir `selected_disciple_id` ao selecionar e atualizar o painel. O painel de construção emite `building:TIPO` para edifícios, `rotate` e `level:1` ou `level:-1`.

A apresentação visual ainda difere dos painéis da versão web.

Para testar a criação e limpeza dos efeitos, execute o Godot com `--headless --path godot --script res://tests/presentation.gd`.

Os dois scripts passaram pela verificação `--headless --check-only` no Godot 4.8.

## Integração atual

`island.gd` encaminha os comandos do HUD para os sistemas nativos. O painel de fauna recebe dados por `update_wildlife`, e o comando `locate:UID` localiza uma criatura. Os comandos `save` e `load` usam a persistência do controlador principal. A seleção de discípulos é atualizada junto com o painel.
