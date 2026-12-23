# Migração GameWeb para Godot

O Jardim Wuxia integrado está descrito em `docs/WUXIA_GARDEN.md`.

O bairro com oito edifícios está descrito em `docs/WUXIA_VILLAGE.md`.

O fluxo clean-room do Game Cloner foi preservado em `docs/GAME_CLONER_WORKFLOW.md` para consulta no Antigravity.

## Estado e referência

O projeto nativo em `godot/` é independente e usa Godot 4.8 com GDScript, renderizador Forward+ e física 3D. A versão web em `src/` continua disponível. A cena principal é `godot/scenes/island.tscn`. O controlador da cena é `godot/scripts/island.gd`.

Esta migração preserva os conceitos e sistemas jogáveis da versão web. A equivalência visual e de comportamento ainda não foi verificada quadro a quadro. Os saves nativos usam formato próprio e não carregam diretamente o armazenamento local do navegador.

## Organização

| Sistema | Origem web | Destino nativo |
| --- | --- | --- |
| Ilha e obstáculos | `src/world/IslandGenerator.ts`, `WorldObstacles.ts` | `godot/data/island.json`, `scripts/terrain.gd`, `scripts/island.gd` |
| Jogador e câmera | `PlayerController.tsx`, `TacticalCamera.tsx` | `scripts/player.gd`, `scripts/tactical_camera.gd` |
| Progressão | `src/App.tsx`, `PlayerProgressState` | `scripts/player_progress.gd` |
| Seita e navegação | `src/sect/SectSimulation.ts`, `ConstructionNavigation.ts` | `scripts/colony/ColonyController.gd` |
| Construção e cultivo | `src/sect/Construction*.ts`, `ColonyProduction.ts` | `ColonyController.gd`, `ColonyView.gd` |
| Fauna e DNA | `WildlifeCatalog.ts`, `WildlifeWorld.tsx`, `SpeciesDNA.ts` | `scripts/wildlife/wildlife.gd` |
| Clima e relógio | `ColonyClock.ts`, `WeatherAtmosphere.tsx` | `ColonyController.gd`, `scripts/atmosphere.gd` |
| Interface e efeitos | `LitRPGSystemOverlay.tsx`, `SectHUD.tsx`, `ConstructionHUD.tsx`, `QiVFX.ts` | `scripts/presentation/Hud.gd`, `QiFx.gd` |
| Persistência | `ColonySave.ts`, armazenamento local | `island.gd`, `player_progress.gd`, serialização da fauna |

Os caminhos de destino na tabela são relativos a `godot/`. A cena conecta os sistemas pelos sinais e comandos. O estado da seita pertence ao controlador da seita. A visualização em `ColonyView.gd` acompanha esse estado. A fauna mantém seu próprio estado e identificadores.

## Recursos e fluxo de trabalho

- A ilha usa a semente 2026 e dados exportados do gerador web. Para atualizar os dados após alterar o gerador, execute `node scripts/export-godot-world.mjs` na raiz. O comando também copia o modelo próprio `public/models/wuxia_player.glb` para `godot/assets/`.
- O terreno mantém alturas e cores amostradas. Árvores, rochas e cristais usam as posições exportadas e geometria procedural nativa. O shader do solo e o da água ficam em `godot/shaders/`.
- O jogador usa corpo físico, câmera com braço de colisão, salto, degraus e animações do GLB. A câmera tática usa projeção ortográfica.
- A seita atualiza em passos de 0,25 s. Há tarefas, horários, cultivo, pesquisa, construção, recursos, edifícios e navegação limitada com apoio de superfícies e escadas.
- A fauna inclui os 13 tipos do catálogo, seleção, movimento, reprodução com variação, predação e morte. O limite populacional é 32. Os identificadores de indivíduos são persistentes.
- A interface envia comandos ao controlador da cena. O save contém progresso do jogador, posição, seita, velocidade e fauna. O formato é versionado.
- Assets visuais e áudio de efeitos são próprios ou procedurais. Preserve a regra clean-room do `AGENTS.md`.

## Validação

```powershell
.\scripts\run-godot.ps1 -Test
npx tsc --noEmit
npm run build
```

O teste nativo importa os recursos e executa os testes de cena, seita, fauna e apresentação. A validação da versão web continua necessária quando seus arquivos forem alterados. Para avaliar fluidez, execute o jogo sem `-Test` e observe FPS, p95 e pico durante deslocamento e construção.

## Diferenças conhecidas

- A apresentação dos menus e a geometria de vegetação, construções e criaturas são reconstruções nativas. Ainda há diferenças de acabamento em relação à web.
- A navegação e as etapas de construção têm aproximações próprias. Teste rotas longas, escadas, obstruções e obras simultâneas em cenas grandes.
- A colisão e os efeitos são implementações do Godot. Não há garantia de reprodução física idêntica à web.
- Os dados externos de save têm validação básica. Evite editar o JSON manualmente.
- Não foi realizada comparação de desempenho equivalente com toda a simulação ativa. A cena inicial do protótipo anterior não representa o custo da cena atual.
- A exportação de um executável distribuível ainda exige instalar os modelos de exportação do Godot e configurar um preset.

## Continuação no Antigravity

Abra a raiz `GameWeb` para manter os dois projetos visíveis. Leia `AGENTS.md` e este documento antes de editar. Para trabalhar no nativo, abra `godot/project.godot` no Godot 4.8. Atualize esta tabela e os documentos específicos quando mudar contratos ou controles. Registre bugs corrigidos na seção 5 de `AGENTS.md` e execute os testes pertinentes. Não versione `godot/.godot/`, `godot/.runtime/` ou `godot/.runtime-test/`.
