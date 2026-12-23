# AGENTS.md — Manual Obrigatório do Projeto (GameWeb)

> **LEIA ESTE ARQUIVO ANTES DE QUALQUER EDIÇÃO.**  
> Este documento é a fonte única de verdade (*Single Source of Truth*) para humanos e agentes de IA que trabalham neste repositório.

---

## 1. Informações Essenciais do Projeto

- **Nome:** `wuxia-litrpg-web` (`v0.1.0`)
- **Gênero:** Jogo **3D Web Wuxia + LitRPG** (cultivo espiritual, combate com Qi, mundo procedural e ecologia viva).
- **Câmera Dual:** Alternância fluida entre **1ª Pessoa** e **3ª Pessoa** com a tecla `V` (`PointerLock` para mouse-look).
- **Mundo Procedural:** Ilha Espiritual (~160×160m) com biomas por *vertex colors*, `InstancedMesh` (bambus, pinheiros, rochas, cristais de Qi), água espiritual translúcida e Altar Wuxia.
- **Ecologia & Criaturas DNA:** População procedural (`ProceduralCrowd`) baseada em `SpeciesDNA`, cruzamento genético (`breedSpeciesDNA`), ciclo de vida (nascimento, predação, morte) e inspeção via *Spirit Sense* ao clicar em criaturas.
- **VFX de Qi:** Cortes de espada crescentes (*Sword Slash*), explosões de Qi (*Qi Burst*) e partículas ecológicas (`EcoVFX`) com *Bloom* e *N8AO*.
- **Interface LitRPG (`[SYSTEM]`):** Overlay reativo em React (`Tab` ou `K` para abrir/fechar) com Reinos de Cultivo, HP/Qi/XP, atributos (`STR`, `AGI`, `QI`, `PER`), habilidades, log de eventos e painel `[SPIRIT SENSE — INSPECT]`.

---

## 2. Tecnologias Utilizadas (Versões Exatas)

Conforme `package.json`:

| Categoria | Tecnologia / Pacote | Versão |
| :--- | :--- | :--- |
| **UI & Framework** | `react` / `react-dom` | `^19.3.1` |
| **Engine 3D** | `three` | `^0.174.0` |
| **React 3D** | `@react-three/fiber` | `^9.8.2` |
| **Helpers R3F** | `@react-three/drei` | `^10.7.9` |
| **Pós-processamento** | `@react-three/postprocessing` / `postprocessing` | `^3.2.2` / `^6.39.6` |
| **Ambient Occlusion** | `n8ao` | `^2.1.2` |
| **Linguagem & Build** | `typescript` / `vite` / `@vitejs/plugin-react` | `^5.8.2` / `^6.2.0` / `^4.7.0` |
| **Tipagens** | `@types/three` / `@types/react` / `@types/react-dom` | `^0.174.0` / `^19.3.4` / `^19.3.0` |
| **Pipeline 3D** | **Blender 5.3.0** (`scripts/run-blender.mjs`) | CLI `--background` |
| **Documentação & VCS** | **Obsidian Vault** (`vault/`) + **Git** (branch `main`) | — |

---

## 3. Mapa de Pastas & Contratos Críticos

```text
GameWeb/
├── AGENTS.md                        # Este manual (leitura obrigatória)
├── package.json                     # Scripts: dev, build, preview, blender:gen, blender:export
├── src/
│   ├── App.tsx                      # Estado raiz (progresso LitRPG, câmera, selectedAgent)
│   ├── main.tsx                     # Montagem React em #root
│   ├── style.css                    # Estilo full-viewport e tema holográfico [SYSTEM]
│   ├── components/                  # Camada React Three Fiber + Overlay
│   │   ├── GameCanvas.tsx           # <Canvas>, iluminação, ambiente, onPointerMissed
│   │   ├── PlayerController.tsx     # Movimento WASD, salto, câmera 1ª/3ª pessoa, ataque Qi
│   │   ├── PostProcessingEffects.tsx# EffectComposer, Bloom, N8AO, ToneMapping
│   │   ├── ProceduralCrowd.tsx      # Simulação ecológica, EntityAgent, seleção por clique
│   │   ├── EcoVFX.tsx               # Anéis/partículas de birth/predation/death + anel Spirit Sense
│   │   └── LitRPGSystemOverlay.tsx  # HUD + Modal [SYSTEM] + [SPIRIT SENSE — INSPECT]
│   ├── world/
│   │   ├── Noise.ts                 # FBM, Ridge Noise, seededRandom
│   │   └── IslandGenerator.ts       # Contrato: createIslandWorld() -> { group, getHeightAt, update }
│   ├── entities/
│   │   ├── SpeciesDNA.ts            # Contrato: SpeciesDNA, BodyPartKey, breedSpeciesDNA
│   │   └── ProceduralMobFactory.ts  # Fábrica modular de mobs/NPCs
│   ├── vfx/
│   │   └── QiVFX.ts                 # QiVFXManager (spawnQiBurst, spawnSwordSlash)
│   └── ui/
│       └── LitRPGSystemUI.ts        # Suporte/tipos de estado UI legado
├── scripts/                         # Automação Blender (run-blender.mjs, generate/export_creature_parts.py)
├── public/models/                   # Ativos .glb prontos para runtime (creature_parts.glb)
├── docs/                            # Guias técnicos (ARCHITECTURE.md, BLENDER_WORKFLOW.md)
└── vault/                           # Cofre Obsidian de Game Design & Arquitetura
```

### Contratos Críticos (NÃO QUEBRAR)
1. **`getHeightAt(x: number, z: number): number`** (`src/world/IslandGenerator.ts`): Usado pelo jogador, mobs e ecologia para manter entidades no solo.
2. **`SpeciesDNA` & `BodyPartKey`** (`src/entities/SpeciesDNA.ts`): Chaves válidas de partes modulares (`head_horn`, `head_visor`, `head_beast`, `torso_heavy`, `torso_slim`, `tail_spike`, `wing_bat`) devem coincidir exatamente com os nomes dos objetos em `public/models/creature_parts.glb`.
3. **`EntityAgent`** (`src/components/ProceduralCrowd.tsx`): Estrutura inspecionada pelo `[SPIRIT SENSE — INSPECT]` e seguida pelo anel de seleção em `EcoVFX.tsx`.
4. **`VFXEvent`** (`src/components/EcoVFX.tsx`): Fila `eventsRef.current` alimentada por `ProceduralCrowd` (`birth` | `predation` | `death`).
5. **`PlayerProgressState`** (`src/components/LitRPGSystemOverlay.tsx`): Estado compartilhado entre `App.tsx`, `PlayerController.tsx` e `LitRPGSystemOverlay.tsx`.

---

## 4. Regras Obrigatórias para Todos os Agentes

1. **Leia `AGENTS.md` primeiro:** Antes de editar qualquer arquivo de código, confirme os contratos e a arquitetura acima.
2. **Preserve os contratos públicos:** Nunca altere assinaturas de `getHeightAt`, `SpeciesDNA`, `BodyPartKey`, `EntityAgent`, `VFXEvent` ou `PlayerProgressState` sem atualizar todos os consumidores e documentar a mudança.
3. **Zero 404 em Runtime:** Nunca introduza `fetch`, `RGBELoader`, `TextureLoader` ou `useGLTF` apontando para arquivos inexistentes (ex.: `/textures/environment.hdr` ou `.glb` não exportados). Sempre gere/exporte o ativo antes ou use geração procedural (`RoomEnvironment` / `PMREMGenerator`).
4. **Build & Typecheck Obrigatórios:** Após qualquer alteração em código TypeScript/React, execute e valide:
   ```bash
   npx tsc --noEmit
   npm run build
   ```
5. **Regra de Registro Obrigatório de Bugs:** Todo bug encontrado e corrigido **deve** ser registrado na seção **5. Histórico de Registro de Bugs Encontrados e Corrigidos** no final deste arquivo. **É estritamente proibido** escrever apenas resumos vagos como *"foi corrigido"* ou *"ajustado"*. Cada entrada deve seguir o modelo padrão e detalhar **`Como foi corrigido (Passo a Passo Técnico / Código ou Comando)`**, citando arquivos, símbolos/funções, flags de configuração ou comandos exatos executados.
6. **Consulta Obrigatória ao Histórico Antes de Tentar Solução Nova:** Sempre que um erro, falha de build ou bug aparecer, o agente **deve pesquisar dentro deste `AGENTS.md` (Seção 5) antes de tentar qualquer solução nova**. Somente após concluir que não existe solução registrada neste documento é que o agente pode investigar e aplicar uma abordagem nova (e, em seguida, registrá-la na Seção 5 com o passo a passo técnico).

---

## Projeto nativo Godot

O projeto Godot 4.8 está em `godot/project.godot`. A versão web em `src/` permanece disponível. Leia `docs/GODOT_MIGRATION.md` para os contratos, diferenças e estado da migração.

- Cena principal e integração em `godot/scenes/island.tscn` e `godot/scripts/island.gd`.
- Jogador, câmera, progresso e clima em `godot/scripts/player.gd`, `tactical_camera.gd`, `player_progress.gd` e `atmosphere.gd`.
- Seita e visualização em `godot/scripts/colony/`, fauna em `godot/scripts/wildlife/` e interface e efeitos em `godot/scripts/presentation/`.
- A ilha em `godot/data/island.json` é gerada por `node scripts/export-godot-world.mjs`. A semente e as coordenadas devem permanecer alinhadas ao jogo web.
- Execute `.\scripts\run-godot.ps1 -Test` após mudanças nativas. Use `.\scripts\run-godot.ps1` para jogar e `-Editor` para abrir o editor.
- Não versione caches e dados locais em `godot/.godot/`, `godot/.runtime/` ou `godot/.runtime-test/`. Os saves nativos têm formato próprio.
- Preserve os contratos públicos da versão web. Registre mudanças de integração e diferenças de comportamento em `docs/GODOT_MIGRATION.md`.
- Para retomar o projeto no Antigravity, consulte `docs/HANDOFF_ANTIGRAVITY.md`.

## 5. Histórico de Registro de Bugs Encontrados e Corrigidos

### Modelo Padrão para Novos Registros
```markdown
### [YYYY-MM-DD] Título Curto do Bug
- **Sintoma:** O que aconteceu em runtime, build ou console.
- **Causa Raiz:** Por que o problema ocorreu.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Arquivo/símbolo alterado e mudança exata (incluir trecho de código, flag ou comando).
  2. Validação executada (`npx tsc --noEmit`, `npm run build`, etc.).
- **Arquivos:** Lista de arquivos modificados.
- **Prevenção:** Regra ou verificação para evitar recorrência.
```

---

### [2026-12-20] Risco de 404 em `useGLTF('/models/creature_parts.glb')` e Detecção do Blender no Windows
- **Sintoma:** Componentes R3F que chamam `useGLTF('/models/creature_parts.glb')` falham com `404 Not Found` se o `.glb` ainda não tiver sido exportado, ou o CLI falha quando `blender` não está no `PATH` do Windows.
- **Causa Raiz:** O arquivo estático em `public/models/` depende da execução prévia do Blender, que no Windows costuma ficar instalado em `C:\Program Files\Blender Foundation\Blender*\blender.exe` fora do `PATH` global.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `scripts/run-blender.mjs`, implementada a função `findBlenderExecutable()` que primeiro consulta `where blender` (ou `which blender`) via `spawnSync` e, se não encontrar, faz varredura em `C:\Program Files\Blender Foundation` com `fs.readdirSync(baseDir, { withFileTypes: true })`, filtra pastas iniciadas por `blender`, ordena com `localeCompare(..., { numeric: true })` para escolher a versão mais recente (Blender 5.3.0) e executa `spawnSync(blenderExe, ['--background', ..., '--python', scriptPath])`.
  2. Em `scripts/generate_creature_parts.py` e `scripts/export_creature_parts.py`, configurada a exportação automática para `public/models/creature_parts.glb` chamando `bpy.ops.export_scene.gltf(filepath=OUTPUT_PATH, export_format="GLB", use_selection=True, export_apply=True, export_yup=True)`.
  3. Em `package.json`, adicionados os scripts `"blender:gen": "node scripts/run-blender.mjs generate"` e `"blender:export": "node scripts/run-blender.mjs export"`, e executado `npm run blender:gen` para gerar os 7 objetos (`BodyPartKey`) em `public/models/creature_parts.glb`.
- **Arquivos:** `scripts/run-blender.mjs`, `scripts/generate_creature_parts.py`, `scripts/export_creature_parts.py`, `package.json`, `public/models/creature_parts.glb`.
- **Prevenção:** Sempre garantir a presença de `public/models/creature_parts.glb` via `npm run blender:gen` antes de testar a cena e manter nomes exatos de `BodyPartKey`.

### [2026-12-20] Risco de 404 em Environment Map (`/textures/environment.hdr`)
- **Sintoma:** Chamadas a `RGBELoader` apontando para `/textures/environment.hdr` sem o arquivo presente em `public/textures/` geram erro 404 e deixam materiais PBR escuros/sem reflexo.
- **Causa Raiz:** Dependência de arquivo `.hdr` externo não incluído no repositório inicial.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `src/components/GameCanvas.tsx`, criado o componente `EnvironmentSetup()` usando `useThree()` para obter `gl` e `scene`.
  2. Dentro de `useEffect`, instanciado `new THREE.PMREMGenerator(gl)` com `pmremGenerator.compileEquirectangularShader()` e `new RoomEnvironment()` (de `three/examples/jsm/environments/RoomEnvironment.js`), gerando o *cubemap* procedural via `pmremGenerator.fromScene(roomEnv, 0.04)`.
  3. Atribuído `scene.environment = envTarget.texture` e `scene.environmentIntensity = 0.55`, com cleanup explícito (`roomEnv.dispose()`, `pmremGenerator.dispose()`, e `envTarget.dispose()` no retorno do `useEffect`), eliminando qualquer requisição de rede para `.hdr`.
- **Arquivos:** `src/components/GameCanvas.tsx`.
- **Prevenção:** Nunca referenciar caminhos `/textures/*.hdr` sem verificar a existência real do arquivo em `public/textures/`.

### [2026-12-20] Alinhamento de Seletor `#app` vs `#root` na Migração para React
- **Sintoma:** A tela ficava em branco ou sem estilização full-viewport (`100vw × 100vh`) após migrar de Vanilla TS (`#app`) para React 19 (`#root`).
- **Causa Raiz:** `index.html`, `src/main.tsx` e `src/style.css` usavam seletores divergentes (`#app` vs `#root`).
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `index.html`, garantido o container `<div id="root"></div>`.
  2. Em `src/main.tsx`, atualizado o ponto de montagem para `createRoot(document.getElementById('root')!).render(<App />)`.
  3. Em `src/style.css`, atualizado o seletor global para `html, body, #root { width: 100%; height: 100%; margin: 0; overflow: hidden; }`.
- **Arquivos:** `index.html`, `src/main.tsx`, `src/style.css`.
- **Prevenção:** Sempre conferir o ID do container raiz nos três arquivos (`index.html`, `src/main.tsx`, `src/style.css`) ao alterar a entrada da aplicação.

### [2026-12-20] Configuração de `tsconfig.json` para `.tsx` e React Three Fiber
- **Sintoma:** Erros de compilação JSX (`Cannot use JSX unless the '--jsx' flag is provided`) ou inferência incorreta de módulos ao introduzir arquivos `.tsx`.
- **Causa Raiz:** O `tsconfig.json` inicial de projeto Vanilla TS não tinha suporte a JSX do React 19 nem detecção forçada de módulos ES.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `tsconfig.json` (`compilerOptions`), adicionadas/confirmadas as flags `"jsx": "react-jsx"`, `"moduleDetection": "force"`, `"isolatedModules": true` e `"moduleResolution": "bundler"`.
  2. Em `vite.config.ts`, adicionado o plugin `react()` importado de `@vitejs/plugin-react` em `defineConfig({ plugins: [react()] })`.
  3. Validado com `npx tsc --noEmit` e `npm run build` saindo com código `0`.
- **Arquivos:** `tsconfig.json`, `vite.config.ts`.
- **Prevenção:** Validar `npx tsc --noEmit` sempre que adicionar novas extensões ou plugins de build.

### [2026-11-17] Perda de produção fracionária da seita
- **Sintoma:** Recursos de coleta e pedras espirituais cresciam abaixo das taxas configuradas ou permaneciam parados.
- **Causa Raiz:** `tickSectSimulation` aplicava `Math.floor(valor * 10) / 10` a cada passo de 0,25 s, descartando frações acumuladas.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `src/sect/SectSimulation.ts`, os recursos retornados preservam os valores fracionários com `...resources`. O HUD continua usando `Math.floor` apenas na apresentação.
  2. O passo de 0,25 s passou a ser agendado em `GameWorld`; o tempo de eventos `eventCooldown` fica no estado da seita.
  3. Executados `node --test scripts/test-sect.mjs`, `npx tsc --noEmit` e `npm run build`.
- **Arquivos:** `src/sect/SectSimulation.ts`, `src/components/GameCanvas.tsx`, `scripts/test-sect.mjs`.
- **Prevenção:** Testar a soma de produção após múltiplos passos antes de arredondar valores exibidos.

### [2026-11-17] Bundle JavaScript acima do limite do Vite
- **Sintoma:** `npm run build` gerava um arquivo JavaScript de aproximadamente 1,55 MB e emitia aviso de tamanho.
- **Causa Raiz:** A configuração padrão agrupava a aplicação e as dependências 3D em um único arquivo.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `vite.config.ts`, configurado `build.rollupOptions.output.manualChunks` para separar Three.js, React, R3F, helpers e pós-processamento.
  2. Mantidos N8AO e postprocessing no mesmo arquivo para evitar dependência circular entre chunks.
  3. Executados `npx tsc --noEmit`, `npm run build` e `node --test scripts/test-sect.mjs`. A prévia de produção foi aberta no navegador e o modo tático foi acionado.
- **Arquivos:** `vite.config.ts`, `AGENTS.md`.
- **Prevenção:** Conferir os avisos de tamanho e dependências circulares após atualizar bibliotecas ou a configuração de chunks.

### [2026-11-17] Parâmetro não utilizado no abrigo inicial
- **Sintoma:** O typecheck informou TS6133 para `getHeightAt` em `ConstructionPhysics.ts`.
- **Causa Raiz:** A nova montagem do abrigo inicial deixou de consultar a função de altura recebida.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Renomeado o parâmetro para `_getHeightAt` em `ConstructionPhysics.ts`, preservando a assinatura para os consumidores.
  2. Executados `npx tsc --noEmit`, `npm run build` e os testes de seita, construção, relógio e produção.
- **Arquivos:** `src/sect/ConstructionPhysics.ts`, `AGENTS.md`.
- **Prevenção:** Conferir parâmetros após mudanças no abrigo inicial e executar o typecheck.

### [2026-11-17] Trabalhador desviava da coleta de materiais
- **Sintoma:** O teste de construção não concluía a ordem após 300 passos.
- **Causa Raiz:** Ao chegar ao depósito, a lógica genérica de tarefas atribuía um destino aleatório ao trabalhador de construção.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `src/sect/SectSimulation.ts`, excluído `build` da seleção genérica de destinos com `job !== 'idle' && job !== 'build'`.
  2. Executados `node --test scripts/test-construction-work.mjs`, `npx tsc --noEmit` e `npm run build`.
- **Arquivos:** `src/sect/SectSimulation.ts`, `scripts/test-construction-work.mjs`, `AGENTS.md`.
- **Prevenção:** Testar tarefas com destinos controlados antes de incluir novos comportamentos autônomos.

### [2026-11-17] Importação de tipo sem uso na fila de obras
- **Sintoma:** TypeScript informou TS6196 para `Disciple` em `ConstructionWork.ts`.
- **Causa Raiz:** O tipo foi importado e a implementação passou a inferir o tipo dos trabalhadores.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Removido `Disciple` do import de `SectSimulation` em `src/sect/ConstructionWork.ts`.
  2. Executados `npx tsc --noEmit` e `npm run build`.
- **Arquivos:** `src/sect/ConstructionWork.ts`, `AGENTS.md`.
- **Prevenção:** Remover imports de tipos que deixaram de ser utilizados.

### [2026-11-17] Custo repetido de navegação e água
- **Sintoma:** A simulação podia gastar muito tempo em buscas sem caminho e na atualização de vértices da água.
- **Causa Raiz:** A busca ordenava a fila a cada passo e reconstruía rotas repetidamente. A água recalculava seus vértices a cada quadro.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `ConstructionPhysics.ts`, substituída a ordenação por fila de prioridade e adicionado cache de alturas por busca.
  2. Em `ConstructionNavigation.ts` e `SectSimulation.ts`, reutilizado o grafo de superfícies e limitado o intervalo de novas tentativas.
  3. Em `IslandGenerator.ts`, transferido o cálculo de ondas ao shader de vértices. Executados os testes de desempenho e `npm run build`.
- **Arquivos:** `src/sect/ConstructionPhysics.ts`, `src/sect/ConstructionNavigation.ts`, `src/sect/SectSimulation.ts`, `src/world/IslandGenerator.ts`, `scripts/test-performance-appearance.mjs`.
- **Prevenção:** Manter buscas limitadas e evitar alterações de vértices na CPU a cada quadro.

### [2026-12-21] Entidades humanoides roxas antigas na cena
- **Sintoma:** Modelos geométricos roxos apareciam próximos à seita no modo de câmera do jogador.
- **Causa Raiz:** `GameWorld` ainda montava `ProceduralCrowd` e criava `ProceduralMobManager` no modo do jogador, junto dos discípulos e da fauna nova.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `src/components/GameCanvas.tsx`, removida a montagem de `ProceduralCrowd` e a criação, atualização e limpeza de `ProceduralMobManager`.
  2. `WildlifeWorld` passou a ser montado nos dois modos de câmera. Mantida a camada `SectWorldLayer` dos discípulos.
  3. Removidos o import sem uso de `Suspense` e o parâmetro não utilizado foi renomeado para `_playerPos` após o typecheck apontar TS6133.
  4. Executados `npx tsc --noEmit`, `npm run build` e os testes em `scripts/test-*.mjs`.
- **Arquivos:** `src/components/GameCanvas.tsx`, `AGENTS.md`.
- **Prevenção:** Ao adicionar uma população, conferir as montagens em ambos os modos de câmera para evitar a duplicação de modelos antigos.

### [2026-12-21] Obstáculos atravessáveis e coleta sem árvores
- **Sintoma:** O jogador atravessava elementos do cenário e a coleta dos discípulos gerava madeira sem remover árvores.
- **Causa Raiz:** A verificação de movimento considerava apenas construções modulares. A produção de coleta era calculada diretamente por tempo.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `IslandGenerator.ts`, registrados os obstáculos e as matrizes das árvores. `WorldObstacles.blocked` consulta os obstáculos por região.
  2. Em `PlayerController.tsx`, adicionados passos menores de deslocamento, aceleração gradual e interação E. Em `SectSimulation.ts`, a coleta reserva uma árvore e registra sua remoção após três segundos.
  3. Em `GameCanvas.tsx`, ligada a coleta à cena e à persistência. Em `ConstructionHUD.tsx`, deslocado o painel de construção para evitar sobreposição com o guia.
  4. Corrigida a codificação UTF-8 de `GameCanvas.tsx` após verificar caracteres inválidos na prévia. Executados `npx tsc --noEmit`, `npm run build` e `node --test scripts/test-*.mjs`.
- **Arquivos:** `src/world/WorldObstacles.ts`, `src/world/IslandGenerator.ts`, `src/components/PlayerController.tsx`, `src/components/GameCanvas.tsx`, `src/components/ConstructionHUD.tsx`, `src/components/DiscipleModel.tsx`, `src/components/SectWorldLayer.tsx`, `src/sect/SectSimulation.ts`, `src/sect/ColonySave.ts`, `src/style.css`, `scripts/test-world-obstacles.mjs`.
- **Prevenção:** Testar obstáculos e coleta ao adicionar vegetação instanciada e verificar a codificação dos arquivos de interface.

### [2026-12-21] Movimento com salto de fase
- **Sintoma:** A mudança entre repouso e caminhada podia causar um salto na pose dos discípulos e na animação da fauna.
- **Causa Raiz:** A fase era recalculada multiplicando o tempo absoluto por velocidades diferentes.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Criado `advanceMotion` em `src/animation/MotionBlend.ts` para acumular a fase e suavizar os pesos.
  2. Integrado em `DiscipleModel.tsx`, `PlayerController.tsx` e `WildlifeWorld.tsx`. Removida a variável `clock` sem uso apontada pelo TS6133.
  3. Executados `npx tsc --noEmit`, `npm run build` e `node --test scripts/test-*.mjs`.
- **Arquivos:** `src/animation/MotionBlend.ts`, `src/components/DiscipleModel.tsx`, `src/components/PlayerController.tsx`, `src/components/WildlifeWorld.tsx`, `src/components/SectWorldLayer.tsx`, `scripts/test-motion.mjs`.
- **Prevenção:** Testar início, parada e mudança de estado com pesos intermediários.

### [2026-12-21] Travamentos e texto corrompido na interface
- **Sintoma:** O painel de construção mostrava caracteres como `Ã`, e o jogo registrava erros repetidos em `FrameBudget` após atualização no navegador.
- **Causa Raiz:** Textos UTF-8 foram interpretados com outra codificação. A atualização de desenvolvimento preservou uma referência sem o novo vetor de amostras.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Corrigidos os textos de `ConstructionHUD.tsx` e `GameCanvas.tsx`. Organizados os controles em abas.
  2. Em `FrameBudget.tsx`, a referência é reinicializada quando não contém `bins`. O medidor F3 mostra FPS e tempo de quadro p95.
  3. Em `GameCanvas.tsx`, a seleção de árvores usa raycast apenas no clique. Os modelos de discípulos e fauna usam volumes simples para seleção.
  4. Executados `npx tsc --noEmit`, `npm run build` e `node --test scripts/test-*.mjs`. Conferidos os menus e o console no Chrome.
- **Arquivos:** `src/components/FrameBudget.tsx`, `src/components/GameCanvas.tsx`, `src/components/ConstructionHUD.tsx`, `src/components/SectWorldLayer.tsx`, `src/components/WildlifeWorld.tsx`, `src/style.css`.
- **Prevenção:** Validar mudanças de estado preservado durante atualizações de desenvolvimento e conferir o console após navegar.

### [2026-12-21] Exportação e nascimento do protótipo Godot
- **Sintoma:** O exportador concluía com erros de varredura do Vite ao encerrar. A câmera inicial ficava perto de árvores e rochas, e a vegetação aparecia desbotada.
- **Causa Raiz:** O servidor temporário iniciava a descoberta de dependências da aplicação web. O ponto de nascimento coincidia com obstáculos da ilha exportada. As cores de instância eram enviadas sem conversão de sRGB para linear.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `scripts/export-godot-world.mjs`, configurados `optimizeDeps: { noDiscovery: true, include: [] }` e `watch: null` para carregar somente os módulos necessários.
  2. Em `godot/scripts/island.gd`, movido o nascimento para `(0, height_at(0, 2), 2)`, longe dos obstáculos, e aplicada a conversão `srgb_to_linear()` às cores das instâncias.
  3. Executados `node scripts/export-godot-world.mjs` e `.\scripts\run-godot.ps1 -Test`. A cena também foi aberta com Vulkan na RTX 3050.
- **Arquivos:** `scripts/export-godot-world.mjs`, `godot/scripts/island.gd`, `godot/tests/smoke.gd`, `scripts/run-godot.ps1`, `AGENTS.md`.
- **Prevenção:** Verificar obstáculos perto do nascimento e da câmera e executar os testes de importação e colisão após regenerar a ilha.

### [2026-12-21] Escrita de logs do Godot durante testes
- **Sintoma:** O Godot informava falha ao criar `user://logs` durante testes na sessão.
- **Causa Raiz:** O processo de teste não tinha acesso de escrita à pasta de dados de usuário padrão.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `scripts/run-godot.ps1`, definidos `APPDATA` e `LOCALAPPDATA` para `godot/.runtime` apenas no processo do teste.
  2. Adicionado `.runtime/` ao `godot/.gitignore` e executado `.\scripts\run-godot.ps1 -Test`.
- **Arquivos:** `scripts/run-godot.ps1`, `godot/.gitignore`, `AGENTS.md`.
- **Prevenção:** Usar o script de execução para manter os logs de teste em uma pasta gravável.

### [2026-12-21] Divergência de terreno e teste de colisão no Godot
- **Sintoma:** A primeira exportação usava uma semente diferente da web. O teste de altura atingia o abrigo ao consultar o terreno.
- **Causa Raiz:** O exportador usava 8848 enquanto `GameCanvas.tsx` usa 2026. A consulta do teste incluía corpos de construção.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `scripts/export-godot-world.mjs`, usado `createIslandWorld(2026, { showLegacyAltar: false })` e regenerado `godot/data/island.json`.
  2. Em `island.gd`, o terreno passou a usar `collision_layer = 3`. Em `tests/smoke.gd`, a consulta de altura usa `collision_mask = 2`.
  3. Executados os testes nativos de cena, seita, fauna e apresentação.
- **Arquivos:** `scripts/export-godot-world.mjs`, `godot/data/island.json`, `godot/scripts/island.gd`, `godot/tests/smoke.gd`.
- **Prevenção:** Conferir a semente compartilhada e separar consultas de terreno de outros corpos físicos.

### [2026-12-21] Inferência de tipos na cena e navegação Godot
- **Sintoma:** O Godot recusava carregar scripts por não conseguir inferir tipos de variáveis.
- **Causa Raiz:** Expressões com valores dinâmicos eram declaradas com inferência estática.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `island.gd`, declarado `point: Vector3` ao calcular a posição do efeito de Qi.
  2. Em `ColonyController.gd`, declarado `ground_target: bool` na busca de rota vertical.
  3. Executado `.\scripts\run-godot.ps1 -Test` para validar os scripts e as cenas.
- **Arquivos:** `godot/scripts/island.gd`, `godot/scripts/colony/ColonyController.gd`, `AGENTS.md`.
- **Prevenção:** Tipar resultados de acessos dinâmicos e executar o teste nativo após mudanças.

### [2026-12-21] Executor de testes PowerShell
- **Sintoma:** O teste falhava ao iniciar a lista de scripts e, depois, reportava falha mesmo com o teste de cena aprovado.
- **Causa Raiz:** PowerShell trata `$test` e o parâmetro `$Test` como o mesmo nome. A busca por `FAIL` também encontrava a palavra `failures` na saída de sucesso.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `scripts/run-godot.ps1`, renomeada a variável do laço para `$testName`.
  2. A expressão passou a usar `-cmatch` com limites de palavra em `\bFAIL\b`.
  3. Executado `.\scripts\run-godot.ps1 -Test` com os quatro testes aprovados.
- **Arquivos:** `scripts/run-godot.ps1`, `AGENTS.md`.
- **Prevenção:** Evitar nomes de variável que diferem de parâmetros apenas pela capitalização e testar as saídas de sucesso e falha.

### [2026-12-21] Recursos e recrutamento no Godot
- **Sintoma:** Um discípulo recrutado podia aparecer fora da ilha. A colheita acumulava alimento e ervas na produção sem transferi-los aos recursos.
- **Causa Raiz:** A posição de nascimento usava o identificador numérico crescente. O fim de `tick` não transferia os resultados da produção.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `ColonyController.gd`, `recruit` escolhe uma posição próxima ao centro e usa o índice da lista para o nome.
  2. `tick` soma `production.food` e `production.herbs` aos recursos e zera os acumuladores. `harvest_tree` concede oito unidades em um único lugar.
  3. Acrescentados testes de recrutamento e colheita em `godot/tests/colony.gd`.
- **Arquivos:** `godot/scripts/colony/ColonyController.gd`, `godot/scripts/island.gd`, `godot/tests/colony.gd`, `AGENTS.md`.
- **Prevenção:** Validar posição de novos discípulos e transferência de produção nos testes da seita.

### [2026-12-21] Testes com coordenadas antigas do Jardim Wuxia
- **Sintoma:** O teste de piso do pavilhão e o teste de rota da seita falharam após ampliar e deslocar o jardim.
- **Causa Raiz:** Os testes ainda usavam as coordenadas da escala anterior. A rota de teste passou a começar dentro do lote reservado.
- **Como foi corrigido (Passo a Passo Técnico / Código ou Comando):**
  1. Em `godot/tests/smoke.gd`, o raio do piso passou para X=5,4 e Z=38,3. Foi acrescentado um raio para a fundação do bairro.
  2. Em `godot/tests/colony.gd`, o obstáculo e a rota de teste foram movidos para X=-23 e Z=0.
  3. Executado `.\scripts\run-godot.ps1 -Test` para validar os quatro conjuntos de testes.
- **Arquivos:** `godot/tests/smoke.gd`, `godot/tests/colony.gd`, `AGENTS.md`.
- **Prevenção:** Atualizar as coordenadas de testes espaciais ao mover ou redimensionar os lotes.
