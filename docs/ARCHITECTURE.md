# Arquitetura TÃ©cnica â€” Jogo 3D Web Wuxia + LitRPG

Este documento apresenta o guia de arquitetura completo para um jogo **3D Web Wuxia + LitRPG** jogÃ¡vel em **1Âª e 3Âª pessoa**, com mundo aberto procedural moderno (destrutÃ­vel/suave, alÃ©m de blocos puros), NPCs e monstros gerados proceduralmente, VFX de Qi/magia e interface hologrÃ¡fica de Sistema LitRPG.

---

## 1. Comparativo de Engines Web 3D + VFX Pesado

Para um jogo 3D no navegador com geraÃ§Ã£o procedural intensa, partÃ­culas de Qi e suporte futuro a WebGPU, a escolha da engine define o controle que temos sobre memÃ³ria, *draw calls* e *shaders*.

| CritÃ©rio | **Three.js (WebGL2 / WebGPU + TSL)** | **Babylon.js** | **PlayCanvas** | **Phaser (3.x / 4.x)** |
| :--- | :--- | :--- | :--- | :--- |
| **Foco Principal** | Biblioteca 3D modular e flexÃ­vel | Engine 3D completa ("batteries-included") | Engine 3D focada em editor visual/nuvem | **Engine exclusivamente 2D** |
| **WebGPU & Shaders** | Excelente: suporte nativo a `WebGPURenderer` e **TSL** (Three.js Shading Language) + GLSL | Excelente: suporte maduro a WebGPU, WGSL e Node Material Editor | Bom: WebGL2 sÃ³lido e WebGPU em evoluÃ§Ã£o | N/A para 3D (apenas Canvas 2D / WebGL 2D) |
| **Tamanho do Bundle** | Muito leve e *tree-shakeable* (~150â€“200 KB gzipped) | Maior (~400+ KB gzipped, dependendo dos mÃ³dulos) | MÃ©dio (runtime otimizado, mas acoplado ao ecossistema) | Leve para 2D, mas inÃºtil para 3D |
| **Web Workers & Procedural** | Controle total: fÃ¡cil serializar `Float32Array` / `Uint16Array` de Workers direto para `BufferGeometry` | Bom, mas exige adaptar abstraÃ§Ãµes internas da engine | PossÃ­vel, porÃ©m menos ergonÃ´mico fora do fluxo do editor | N/A para malhas 3D |
| **Ecossistema & DX (Vite + TS)** | IntegraÃ§Ã£o instantÃ¢nea via `npm install three` | Boa integraÃ§Ã£o via `@babylonjs/core` | Melhor usado no PlayCanvas Editor; workflow local via npm Ã© secundÃ¡rio | Excelente para 2D, **inadequado para 3D** |

### Por que Phaser NÃƒO serve para este projeto?
O **Phaser** Ã© uma engine estritamente **2D** (baseada em sprites, tilemaps 2D e fÃ­sica Arcade/Matter 2D). Ele nÃ£o possui grafo de cena 3D, cÃ¢mera em perspectiva com *frustum culling* 3D, iluminaÃ§Ã£o PBR, sombras em tempo real, nem suporte nativo a *meshes* volumÃ©tricas ou *compute/vertex shaders* 3D. Tentar simular um mundo aberto 3D com cÃ¢mera 1Âª/3Âª pessoa no Phaser exigiria reescrever um renderizador 3D do zero.

### Por que escolhemos **Vite + TypeScript + Three.js** para este protÃ³tipo?
1. **Setup InstantÃ¢neo e Leve:** `npm install three` com Vite sobe um ambiente de desenvolvimento com HMR (Hot Module Replacement) em milissegundos, sem depender de editores pesados ou contas em nuvem.
2. **Controle Absoluto da MemÃ³ria e GPU:** Na geraÃ§Ã£o procedural (terreno, instÃ¢ncias de bambu/rochas, partÃ­culas de Qi), precisamos manipular diretamente `BufferAttribute`, `InstancedMesh` e `ShaderMaterial` sem camadas ocultas bloqueando otimizaÃ§Ãµes.
3. **Caminho Direto para WebGPU e TSL:** O Three.js permite comeÃ§ar em WebGL2 (mÃ¡xima compatibilidade nos navegadores hoje) e migrar shaders para **TSL (Three.js Shading Language)**, que compila automaticamente tanto para **GLSL (WebGL2)** quanto para **WGSL (WebGPU)** â€” essencial para milhares de partÃ­culas de Qi e pÃ³s-processamento pesado.
4. **IntegraÃ§Ã£o Natural com Web Workers:** Tipos nativos do TypeScript + `Float32Array` transferÃ­veis (`Transferable`) funcionam perfeitamente entre Workers de terreno e a *main thread* do Three.js.

---

## 2. Stack de Mundo Aberto Procedural Moderno

Um mundo aberto estilo *Minecraft*, porÃ©m com estÃ©tica **Wuxia moderna** (montanhas escarpadas, terraÃ§os de jade, cavernas de Qi e terreno destrutÃ­vel/suave), exige ir alÃ©m de cubos crus na *main thread*.

### 2.1. Streaming por Chunks + Web Workers
- **DivisÃ£o Espacial:** O mundo Ã© dividido em *chunks* (ex.: `16Ã—64Ã—16` ou `32Ã—32Ã—32` voxels/amostras). Apenas os *chunks* dentro do raio de visÃ£o do jogador ficam ativos na GPU.
- **ExecuÃ§Ã£o Off-Thread:** O cÃ¡lculo de ruÃ­do e a geraÃ§Ã£o da geometria (`positions`, `normals`, `uvs`, `colors`, `indices`) rodam em um pool de **Web Workers**.
- **Zero-Copy Transfer:** Os arrays tipados (`Float32Array`, `Uint32Array`) sÃ£o enviados do Worker para a *main thread* usando *Transferable Objects* (`postMessage(data, [positions.buffer])`), evitando travamentos (*stuttering*) de *frame rate*.

### 2.2. RuÃ­do Procedural: Simplex / FBM / Ridge Noise
- **Simplex / Value Noise 2D & 3D:** Base contÃ­nua e determinÃ­stica via *seed* (semente) para garantir que o mesmo mundo seja reproduzido sempre.
- **FBM (Fractal Brownian Motion):** Soma vÃ¡rias oitavas de ruÃ­do com frequÃªncias crescentes e amplitudes decrescentes, criando variaÃ§Ã£o natural de colinas e planÃ­cies.
- **Ridge Noise (`1 - |noise|`):** Inverte os vales em cristas afiadas â€” tÃ©cnica essencial para gerar **picos montanhosos dramÃ¡ticos de Wuxia** (estilo Zhangjiajie / montanhas flutuantes de cultivo).
- **Domain Warping:** Distorce as coordenadas `(x, z)` com outro ruÃ­do antes de amostrar a altura, criando rios sinuosos, penhascos orgÃ¢nicos e terraÃ§os naturais.

### 2.3. Greedy Meshing vs. Marching Cubes vs. Dual Contouring
Como sair da estÃ©tica "cubos crus" mantendo a capacidade de escavar/destruir o terreno com golpes de Qi?

| Algoritmo | Visual Resultante | Destrutibilidade | Custo / Complexidade | Quando Usar |
| :--- | :--- | :--- | :--- | :--- |
| **Greedy Meshing** | Blocos/Voxels cÃºbicos (estilo Minecraft otimizado) | Total (por bloco) | Baixo / Simples | Quando o estilo visual **Ã©** voxel cÃºbico; mescla faces coplanares idÃªnticas reduzindo drasticamente os triÃ¢ngulos. |
| **Marching Cubes** | Terreno orgÃ¢nico e suave (estilo *Valheim* / *No Man's Sky*) | Total (editando o campo escalar 3D / SDF) | MÃ©dio | Melhor custo-benefÃ­cio para terreno suave e cavernas destrutÃ­veis sem parecer "blocos". |
| **Dual Contouring** | Suave **com quinas vivas** (*sharp features* preservadas) | Total (SDF + gradientes/normais) | Alto (resolve QEF por cÃ©lula) | Ideal para misturar terreno orgÃ¢nico com ruÃ­nas, degraus e cortes retos de espada no terreno. |

**RecomendaÃ§Ã£o:**
- No **protÃ³tipo inicial**, usamos uma malha contÃ­nua de *heightmap* com *vertex colors* para validaÃ§Ã£o rÃ¡pida de fÃ­sica, cÃ¢mera e iluminaÃ§Ã£o.
- Na **evoluÃ§Ã£o para mundo destrutÃ­vel**, migre o campo de terreno para um **SDF 3D (Signed Distance Field)** poligonalizado via **Marching Cubes** (para cavernas e crateras suaves de Qi) ou **Dual Contouring** (se quiser cortes geomÃ©tricos precisos no chÃ£o).

### 2.4. VegetaÃ§Ã£o, Rochas e LODs
- **`THREE.InstancedMesh`:** Bambus, pinheiros, rochas e cristais de Qi nÃ£o devem ser criados como centenas de `THREE.Mesh` individuais. Com `InstancedMesh`, renderizamos **1.000+ bambus em 1 Ãºnica draw call**, variando posiÃ§Ã£o, rotaÃ§Ã£o e escala por matriz de instÃ¢ncia.
- **LOD (Level of Detail):**
  - **Perto (0â€“40m):** Malha completa + colisÃ£o ativa + partÃ­culas de Qi prÃ³ximas.
  - **MÃ©dio (40â€“100m):** Malha simplificada ou *billboards/impostors* para Ã¡rvores distantes.
  - **Longe (100m+):** *Fog* atmosfÃ©rico (`FogExp2`) + terreno de baixa resoluÃ§Ã£o.

---

## 3. Stack de GeraÃ§Ã£o Procedural de NPCs & Mobs

Em um jogo Wuxia + LitRPG com mundo infinito, criar cada monstro ou cultivador manualmente no Blender nÃ£o escala. A soluÃ§Ã£o Ã© **montagem paramÃ©trica + animaÃ§Ã£o procedural + IA modular**.

### 3.1. Montagem 3D Modular / ParamÃ©trica (Seeded Assembly)
Cada entidade Ã© montada em cÃ³digo a partir de uma **seed** (semente) e um arquÃ©tipo (ex.: *Spirit Wolf*, *Jade Golem*, *Rogue Cultivator*, *Crimson Imp*):
- **ProporÃ§Ãµes ParamÃ©tricas:** A *seed* define altura do torso, largura dos ombros, tamanho da cabeÃ§a, comprimento dos membros e escala geral.
- **Variantes Visuais e NÃºcleo de Qi (Qi-Core):**
  - Cores de armadura/pelagem derivadas do elemento ou facÃ§Ã£o (Jade, Carmesim, Obsidiana, Dourado).
  - **Halo / Anel de Qi Flutuante:** Cultivadores e feras de rank alto recebem anÃ©is rotativos ou cristais orbitais nas costas/peito.
  - Armas procedurais (espadas de jade, cajados, chifres) anexadas a pontos de montagem (*sockets*) do modelo.
- **GeraÃ§Ã£o LitRPG (Rank, Afixos e Reino de Cultivo):**
  - **Ranks:** `Common` â†’ `Spirit` â†’ `Nascent` â†’ `Boss` (escalando tamanho, brilho emissivo, HP e recompensa de XP/Qi).
  - **Reinos de Cultivo (Cultivation Realms):** *Qi Condensation* â†’ *Foundation Establishment* â†’ *Golden Core* â†’ *Nascent Soul*.
  - **Afixos Procedurais:** Modificadores como *"Flame-Touched"*, *"Swift-Step"*, *"Iron-Body"* que alteram atributos e tintura de partÃ­culas.

### 3.2. AnimaÃ§Ã£o Procedural (Sem Rigs FBX/GLTF Externos)
Em vez de depender de arquivos `.fbx`/`.glb` pesados com *skinning* rÃ­gido, animamos a hierarquia de `THREE.Group` em tempo real:
- **Gait & Bobbing (Caminhada):** OscilaÃ§Ã£o senoidal vertical (`Math.sin(elapsed * speed)`) no torso e balanÃ§o oposto de braÃ§os/pernas proporcional Ã  velocidade horizontal.
- **InÃ©rcia e RotaÃ§Ã£o Suave:** InterpolaÃ§Ã£o angular (`lerp` / `slerp`) na direÃ§Ã£o do movimento para que o mob vire naturalmente antes de avanÃ§ar.
- **IK AnalÃ­tico (Opcional / AvanÃ§ado):** Para terrenos Ã­ngremes, ajustar o *offset* Y dos pÃ©s usando `getHeightAt(footX, footZ)` (Two-Bone IK simples) evita que os pÃ©s afundem ou flutuem em rampas.
- **Telegraph de Ataque:** AntecipaÃ§Ã£o procedural (recuar o braÃ§o/arma por 0.3s com brilho de Qi antes do golpe) melhora muito o *game feel* do combate.

### 3.3. InteligÃªncia Artificial (FSM / Behavior Trees + LLM Opcional)
- **Camada TÃ¡tica (60 FPS):**
  - **FSM (Finite State Machine)** para mobs comuns: `IDLE` â†” `PATROL` â†’ `CHASE` â†’ `ATTACK` â†’ `FLEE/DEAD`.
  - **Behavior Trees** para *Bosses* e cultivadores rivais (combinaÃ§Ãµes de esquiva, ataque Ã  distÃ¢ncia com Qi e recuo para meditaÃ§Ã£o).
- **Camada Narrativa (Opcional â€” WebLLM / API):**
  - Para NPCs de seita, mercadores e mestres Wuxia, podemos integrar um modelo leve local via **WebLLM (WebGPU)** ou uma API assÃ­ncrona para gerar diÃ¡logos dinÃ¢micos que reagem ao **Reino de Cultivo** e aos feitos recentes do jogador â€” sem jamais bloquear o loop de renderizaÃ§Ã£o.

---

## 4. VFX de Qi/Magia & UI de Sistema LitRPG

### 4.1. VFX de Qi, Auras e Cortes de Espada (Sword Arcs)
- **PartÃ­culas GPU (`THREE.Points` / `InstancedMesh` com `AdditiveBlending`):**
  - Usar `blending: THREE.AdditiveBlending` e `depthWrite: false` faz com que partÃ­culas de Qi sobrepostas somem luminosidade, criando brilho etÃ©reo natural sem precisar de *bloom* carÃ­ssimo em todo frame.
- **Ondas de Choque e Auras (Qi Burst):**
  - AnÃ©is (`RingGeometry` / `TorusGeometry`) ou esferas com escala exponencial e *fade-out* de opacidade ao longo do tempo de vida (`life / maxLife`).
- **Arcos de Espada (Crescent Qi Slash):**
  - Geometria em crescente ou *ribbon trail* (rastro de vÃ©rtices) projetada na direÃ§Ã£o da cÃ¢mera/personagem, deixando um rastro de partÃ­culas de Qi ciano/dourado e aplicando dano em Ã¡rea aos inimigos no trajeto.
- **EvoluÃ§Ã£o com Shaders (GLSL / TSL):**
  - Aplicar *noise scrolling* (ruÃ­do UV animado) + *Fresnel glow* nas bordas de auras e projÃ©teis dÃ¡ o aspecto clÃ¡ssico de energia espiritual fluida.

### 4.2. CÃ¢mera Dual: 1Âª Pessoa & 3Âª Pessoa
- **AlternÃ¢ncia Fluida (Tecla `V`):**
  - **1Âª Pessoa:** CÃ¢mera posicionada na altura dos olhos do cultivador; a malha do personagem do jogador fica oculta (`visible = false`), mantendo controle direto via `PointerLockControls` (mouse look).
  - **3Âª Pessoa:** CÃ¢mera recuada atrÃ¡s e acima do ombro/costas do personagem (com *spring arm* / checagem de altura do terreno para nÃ£o atravessar o chÃ£o); a malha estilizada do cultivador Ã© exibida (`visible = true`) e acompanha a rotaÃ§Ã£o e animaÃ§Ã£o procedural de corrida/salto.

### 4.3. LitRPG System UI (Overlay HTML/CSS/Canvas)
Em vez de renderizar texto nÃ­tido dentro de texturas 3D (que sofre com *aliasing* e custa memÃ³ria de GPU), a melhor prÃ¡tica na Web Ã© usar **HTML/CSS sobreposto ao `<canvas>` 3D**:
- **HUD Permanente:** Barras de **HP** e **Qi**, indicador de modo de cÃ¢mera (`1st` / `3rd`), e guia rÃ¡pido de controles (`WASD`, `Mouse`, `V`, `Click/E`, `Tab`).
- **Tela HologrÃ¡fica `[SYSTEM]` (Tecla `Tab` ou `K`):**
  - EstÃ©tica translÃºcida (`backdrop-filter: blur(...)`, bordas ciano/jade neon, fonte monospace/clean).
  - Exibe **Reino de Cultivo**, NÃ­vel, barra de XP, Atributos (`STR`, `AGI`, `QI`, `PER`), Habilidades ativas e **Log de Combate/Sistema** em tempo real.
  - Desacoplada do loop 3D via API clara (mÃ©todos como `addXp()`, `useQi()`, `regenQi()`, `logEvent()`), atualizando o DOM apenas quando valores mudam.

---

## 5. Mapa Arquitetural do ProtÃ³tipo

A estrutura de mÃ³dulos deste repositÃ³rio segue a separaÃ§Ã£o de responsabilidades abaixo:

```text
src/
â”œâ”€â”€ main.ts                       # Ponto de entrada: conecta mundo, mobs, VFX, UI e loop principal
â”œâ”€â”€ style.css                     # Estilo full-viewport do canvas e tema hologrÃ¡fico do Sistema LitRPG
â”œâ”€â”€ game/
â”‚   â””â”€â”€ GameEngine.ts             # Renderer Three.js, iluminaÃ§Ã£o, PointerLock, fÃ­sica simples e cÃ¢mera 1Âª/3Âª pessoa
â”œâ”€â”€ world/
â”‚   â”œâ”€â”€ Noise.ts                  # FunÃ§Ãµes determinÃ­sticas de ruÃ­do (FBM, Ridge Noise, seededRandom)
â”‚   â””â”€â”€ IslandGenerator.ts        # GeraÃ§Ã£o da Ilha Espiritual, biomas por vertex color, InstancedMesh e Altar de Qi
â”œâ”€â”€ entities/
â”‚   â””â”€â”€ ProceduralMobFactory.ts   # Montagem modular de mobs/NPCs, ranks LitRPG, animaÃ§Ã£o procedural e combate
â”œâ”€â”€ vfx/
â”‚   â””â”€â”€ QiVFX.ts                  # Gerenciador de partÃ­culas aditivas, Qi Burst e Sword Slash projectiles
â””â”€â”€ ui/
    â””â”€â”€ LitRPGSystemUI.ts         # HUD permanente + janela modal [SYSTEM] de Cultivo, Stats e Log
```

---

## 6. Roadmap de EvoluÃ§Ã£o (ProtÃ³tipo â†’ ProduÃ§Ã£o)

1. **Multi-threading de Terreno:** Mover `Noise.ts` e a geraÃ§Ã£o de malhas por *chunks* para **Web Workers** com *Transferable Objects*, habilitando mundo infinito em streaming.
2. **Terreno Suave DestrutÃ­vel:** Substituir o *heightmap* estÃ¡tico por **SDF 3D + Marching Cubes / Dual Contouring** para permitir cavernas e crateras causadas por golpes de Qi.
3. **MigraÃ§Ã£o para WebGPU + TSL:** Ativar `WebGPURenderer` com *fallback* automÃ¡tico para WebGL2 e escrever *shaders* de Ã¡gua, aura de Qi e pÃ³s-processamento (*Bloom*) em **TSL**.
4. **FÃ­sica & ColisÃ£o Robusta:** Integrar **Rapier3D (WASM)** ou **Jolt Physics** quando o combate exigir *raycasts* complexos, *ragdolls* e colisÃ£o precisa com construÃ§Ãµes.
5. **PersistÃªncia & Multiplayer:** Salvar estado do cultivador (Reino, XP, inventÃ¡rio) em `IndexedDB`/backend e sincronizar estado autoritativo via WebSockets/WebRTC.

---

## 7. Eastern Era â€” Clone Expandido (OpÃ§Ã£o C): Arquitetura de Seita & Modo Dual

A expansÃ£o **Eastern Era** adiciona gestÃ£o de seita Wuxia, simulaÃ§Ã£o de discÃ­pulos e construÃ§Ã£o tÃ¡tica 3D diretamente sobre a Ilha Espiritual, alternando em tempo real entre o modo **Mestre (1Âª/3Âª Pessoa)** e o modo **Construtor TÃ¡tico (RTS/City-Builder)** sem quebrar os contratos existentes (`getHeightAt`, `SpeciesDNA`, `EntityAgent`, `VFXEvent`, `PlayerProgressState`).

### 7.1. `src/sect/SectSimulation.ts` â€” Motor de SimulaÃ§Ã£o da Seita
ResponsÃ¡vel pelo estado autoritativo e determinÃ­stico da seita (`SectState`):
- **Recursos (`SectResources`):** `spiritStones`, `wood`, `stone`, `herbs`, `food`.
- **ConstruÃ§Ãµes (`SectBuilding` / `BuildingType`):** `'altar'` (Altar de Cultivo), `'dormitory'` (DormitÃ³rio), `'alchemy'` (Fornalha de Alquimia) e `'watchtower'` (Torre de Vigia), com custos definidos em `BUILDING_COSTS`.
- **DiscÃ­pulos (`Disciple`):** Cada discÃ­pulo possui `realm` (Reino de Cultivo), `dantianOpened` (desbloqueio do Dantian para acumular Qi e romper reinos), `qi`/`maxQi`, necessidades (`hunger`, `morale`), posiÃ§Ã£o `(x, z)` e tarefa (`DiscipleJob`: `'gather' | 'build' | 'cultivate' | 'patrol' | 'idle'`).
- **Loop & Eventos Jianghu (`tickSectSimulation`):** Atualiza deslocamento, coleta de recursos (`gather`), cultivo/avanÃ§o de reino quando `dantianOpened === true` (`cultivate`), aumento de moral (`patrol`) e disparo periÃ³dico de eventos dinÃ¢micos do **Jianghu** no `jianghuLog`.
- **AÃ§Ãµes Puras:** `createInitialSectState(getHeightAt)`, `placeBuilding(...)`, `recruitDisciple(...)`, `openDiscipleDantian(...)` e `assignDiscipleJob(...)`.

### 7.2. `src/components/SectWorldLayer.tsx` â€” Camada 3D da Seita no Mundo
Renderiza a seita dentro do `<Canvas>` do React Three Fiber:
- **Estruturas Wuxia:** Renderiza cada `SectBuilding` (telhados curvos em camadas, pilares de jade, fornalha de alquimia brilhante, torre de vigia) ancorado no solo via `getHeightAt(b.x, b.z)`.
- **DiscÃ­pulos Vivos:** Renderiza os `Disciple`s com vestes coloridas, indicadores de trabalho e aura de Qi durante meditaÃ§Ã£o/cultivo, caminhando suavemente sobre `getHeightAt(d.x, d.z)`.
- **Ghost Placement:** Quando `buildMode` (`BuildingType | null`) e `ghostPos` estÃ£o ativos, exibe uma prÃ©-visualizaÃ§Ã£o translÃºcida verde/vermelha indicando validade do posicionamento no terreno.

### 7.3. `src/components/TacticalCamera.tsx` â€” CÃ¢mera Dual (`B`)
Orquestra a alternÃ¢ncia fluida entre os dois modos de controle (`controlMode: 'master' | 'tactical'`, alternado pela tecla **`B`** ou botÃ£o no HUD):
- **Modo Master (`'master'`):** `PlayerController` ativo em 1Âª ou 3Âª pessoa (`V`) com `PointerLock`.
- **Modo Tactical Sect Builder (`'tactical'`):** Pausa o `PlayerController` (`disabled={true}`), libera o cursor (sem `PointerLock`), mantÃ©m a malha do jogador visÃ­vel na ilha e ativa cÃ¢mera aÃ©rea inclinada (~45Â°, altura `18m..55m`) com *panning* via `WASD`/Setas, zoom no *scroll* do mouse, rotaÃ§Ã£o via `Q`/`E` ou arrasto com botÃ£o direito, *raycasting* no terreno para atualizar `ghostPos` e clique para construir quando `selectedBuildType !== null`.

### 7.4. `src/components/SectHUD.tsx` â€” Interface de GestÃ£o & Onboarding Guiado
Overlay React translÃºcido (posicionado sem sobrepor o `LitRPGSystemOverlay.tsx`):
- **Barra Superior de Recursos:** Exibe *Spirit Stones*, *Wood*, *Stone*, *Herbs*, *Food*, contagem de discÃ­pulos e o botÃ£o de alternÃ¢ncia **`[B] Mode: Master / Tactical Sect`**.
- **Checklist de Onboarding Guiado:** Card compacto em 3 passos (`1. Alternar para Modo TÃ¡tico [B] & Construir`, `2. Abrir o Dantian de um DiscÃ­pulo`, `3. Recrutar um Novo DiscÃ­pulo`), recolhÃ­vel apÃ³s conclusÃ£o.
- **Barra Inferior de ConstruÃ§Ã£o:** BotÃµes para `Cultivation Altar`, `Dormitory`, `Alchemy Furnace` e `Watchtower` com custos de `BUILDING_COSTS`.
- **Painel Direito de DiscÃ­pulos & Jianghu:** Lista discÃ­pulos com Reino, status do Dantian (botÃ£o `Open Dantian` quando fechado), `Hunger`/`Morale`/`Qi`, seletor rÃ¡pido de tarefa (`gather`, `build`, `cultivate`, `patrol`), botÃ£o `Recruit Disciple` e *ticker* de eventos do Jianghu.

### 7.5. CritÃ©rios de AceitaÃ§Ã£o
1. `npx tsc --noEmit` finaliza com cÃ³digo `0` (zero erros de tipagem).
2. `npm run build` finaliza com cÃ³digo `0` gerando o bundle de produÃ§Ã£o sem avisos crÃ­ticos.
3. Fluxo jogÃ¡vel validado: alternÃ¢ncia **Dual Mode (`B`)** funcional entre Mestre (1Âª/3Âª pessoa) e Construtor TÃ¡tico, abertura de **Dantian** de discÃ­pulos com evoluÃ§Ã£o de cultivo e posicionamento funcional de construÃ§Ãµes da seita sobre `getHeightAt`.

### 7.6. IntegraÃ§Ã£o no GameCanvas

O `GameCanvas` mantÃ©m o estado da seita e compartilha o terreno com `GameWorld`. A simulaÃ§Ã£o avanÃ§a em passos de 0,25 s. O modo tÃ¡tico desativa o controle do jogador e ativa `TacticalCamera`. O HUD permite selecionar construÃ§Ãµes, recrutar e atribuir tarefas. As fraÃ§Ãµes de recursos sÃ£o preservadas na simulaÃ§Ã£o e arredondadas apenas na interface.

A validaÃ§Ã£o local cobre alternÃ¢ncia de modo, posicionamento, abertura de Dantian e recrutamento. Execute `node --test scripts/test-sect.mjs`, `npx tsc --noEmit` e `npm run build`.

## 8. Eastern Era â€” direÃ§Ã£o A confirmada

A direÃ§Ã£o atual prioriza a simulaÃ§Ã£o de seita em vista tÃ¡tica. A direÃ§Ã£o C da seÃ§Ã£o 7 fica registrada como histÃ³rico. A base Vite, TypeScript, Three.js e R3F foi mantida para preservar a execuÃ§Ã£o web e os ativos existentes.

### ConstruÃ§Ã£o e movimento

- `ConstructionPhysics.ts` mantÃ©m a grade, orientaÃ§Ã£o, regras de apoio, remoÃ§Ã£o em cascata e busca de caminhos.
- `ConstructionSpace.ts` converte cÃ©lulas em coordenadas do mundo, valida terreno e custos e calcula superfÃ­cies de caminhada e colisÃµes.
- `ConstructionRenderer.tsx` usa materiais procedurais compartilhados e perfis de telhado.
- `TacticalCamera` permite posicionar peÃ§as, girar com R, selecionar nÃ­vel e mover a cÃ¢mera. Clique em um discÃ­pulo e use o botÃ£o direito para ordenar deslocamento.
- A construÃ§Ã£o inicial Ã© um abrigo modular. A grade usa cÃ©lulas de 2 m e nÃ­veis de 2,2 m. A Ã¡rea de construÃ§Ã£o atual requer terreno prÃ³ximo Ã  altura da base inicial.

### SimulaÃ§Ã£o e apresentaÃ§Ã£o

- `ColonyClock.ts` calcula horÃ¡rio, estaÃ§Ã£o, clima e temperatura. A simulaÃ§Ã£o aplica penalidade de frio fora de abrigos reconhecidos.
- `SectSimulation.ts` atualiza tarefas, descanso, cultivo e deslocamento com busca em grade.
- `WeatherAtmosphere.tsx` apresenta precipitaÃ§Ã£o e neblina. `GroundCover.ts` e `IslandGenerator.ts` geram vegetaÃ§Ã£o e superfÃ­cies.
- `DiscipleModel.tsx` gera corpos, vestimentas e cabelos originais com animaÃ§Ãµes de repouso e caminhada. `DiscipleAppearance.ts` mantÃ©m seis aparÃªncias estÃ¡veis por identificador. `DisciplePortrait.tsx` apresenta retratos correspondentes.
- `ColonySave.ts` valida a gravaÃ§Ã£o local manual de peÃ§as e seita na versÃ£o 1.

### ValidaÃ§Ã£o e limites

Execute `node --test scripts/test-sect.mjs scripts/test-construction.mjs scripts/test-colony.mjs`, `npx tsc --noEmit` e `npm run build`.

Os parÃ¢metros fÃ­sicos sÃ£o aproximaÃ§Ãµes prÃ³prias. Ainda faltam simulaÃ§Ã£o fÃ­sica de fragmentos e calibraÃ§Ã£o por observaÃ§Ã£o direta do jogo original. A direÃ§Ã£o visual usa materiais e modelos prÃ³prios, sem ativos extraÃ­dos do jogo comercial.

### Pesquisa, cultivo e gravaÃ§Ã£o

- Atribua pesquisa a um discÃ­pulo no HUD para desbloquear sementes. Selecione uma cultura e posicione parcelas em terreno livre. DiscÃ­pulos com tarefa agrÃ­cola trabalham nas parcelas prÃ³ximas.
- O crescimento depende da estaÃ§Ã£o e do trabalho. A colheita alimenta os recursos da seita.
- O HUD permite pausar, acelerar e salvar ou carregar manualmente no armazenamento local do navegador.
- `ColonyProduction.ts` mantÃ©m pesquisa e parcelas. A validaÃ§Ã£o inclui `node --test scripts/test-sect.mjs scripts/test-construction.mjs scripts/test-colony.mjs scripts/test-production.mjs`.

### Ordens de construÃ§Ã£o e navegaÃ§Ã£o vertical

- `ConstructionWork.ts` reserva recursos ao criar uma ordem. Um discÃ­pulo com a tarefa Construir recolhe materiais no depÃ³sito, desloca-se atÃ© a obra e executa o trabalho. Cancelar a ordem devolve a reserva.
- `ConstructionNavigation.ts` conecta terreno, pisos e escadas orientadas. Os pontos de rota incluem altura e sÃ£o usados na movimentaÃ§Ã£o e na apresentaÃ§Ã£o dos discÃ­pulos.
- Selecione um discÃ­pulo e escolha o nÃ­vel do destino no painel de construÃ§Ã£o. Use o botÃ£o direito sobre o piso desejado.
- Ordens pendentes e progresso sÃ£o gravados junto Ã  seita. A remoÃ§Ã£o de apoio cancela ordens que perderam suporte.
- Execute tambÃ©m `node --test scripts/test-construction-work.mjs` para verificar transporte, interrupÃ§Ã£o e deslocamento vertical.

### Desempenho e aparÃªncia

- A busca de terreno usa uma fila de prioridade e cache de alturas por consulta. A malha de navegaÃ§Ã£o Ã© reutilizada enquanto a construÃ§Ã£o permanece igual.
- A Ã¡gua anima no processador grÃ¡fico. A vegetaÃ§Ã£o rasteira Ã© dividida em regiÃµes e as peÃ§as construÃ­das sÃ£o agrupadas em instÃ¢ncias.
- A simulaÃ§Ã£o agrupa atualizaÃ§Ãµes de interface e limita novas tentativas de rotas indisponÃ­veis. O pÃ³s-processamento usa oclusÃ£o em meia resoluÃ§Ã£o.
- As aparÃªncias sÃ£o interpretaÃ§Ãµes prÃ³prias de personagens wuxia. A referÃªncia pÃºblica de Eastern Era descreve variaÃ§Ãµes de rosto, corpo e roupas em [notas oficiais](https://store.steampowered.com/news/app/3446240/view/712292668328117244?l=english).
- Execute `node --test scripts/test-performance-appearance.mjs` para validar buscas limitadas e estabilidade das aparÃªncias.
### Fauna e bestiÃ¡rio Wuxia

`WildlifeCatalog.ts` define sete animais e seis criaturas de inspiraÃ§Ã£o mitolÃ³gica chinesa. `WildlifeGeometry.ts` gera as formas originais e compartilha geometria e materiais. `WildlifeWorld.tsx` posiciona e movimenta os animais no modo tÃ¡tico, com detalhes prÃ³ximos e formas simplificadas Ã  distÃ¢ncia. O botÃ£o BestiÃ¡rio localiza uma criatura e abre a inspeÃ§Ã£o pelo Spirit Sense.

O catÃ¡logo Ã© uma interpretaÃ§Ã£o prÃ³pria. As fontes pÃºblicas consultadas nÃ£o confirmam uma lista completa de espÃ©cies de Eastern Era. As referÃªncias culturais incluem o [Cleveland Museum of Art](https://www.clevelandart.org/articles/fantastic-beasts-chinese-culture-and-where-find-them) e o [Asian Art Museum](https://education.asianart.org/wp-content/uploads/sites/6/2019/09/Ancient-China-Color-PDF.pdf). A [pÃ¡gina de Eastern Era](https://store.steampowered.com/app/3446240/Eastern_Era/) descreve o mundo e seus perigos.

A populaÃ§Ã£o atual tem uma criatura por entrada quando hÃ¡ terreno adequado. O modo de cÃ¢mera legado mantÃ©m sua populaÃ§Ã£o anterior. A simulaÃ§Ã£o nova inclui deslocamento e afastamento local, sem reproduÃ§Ã£o ou caÃ§a completas. Os discÃ­pulos recebem acessÃ³rios procedurais conforme a tarefa. Execute `node --test scripts/test-wildlife.mjs` para verificar catÃ¡logo, geometria e heranÃ§a.

### Física e coleta de madeira

O cenário registra árvores, rochas e cristais em `WorldObstacles`, com colisão por altura e raio. A movimentação usa aceleração e frenagem graduais e subdivide o deslocamento para reduzir atravessamentos. A câmera de terceira pessoa encurta perto de obstáculos.

No modo tático, clique em uma árvore para coletar madeira. No modo do jogador, aproxime-se e pressione E. Discípulos com a tarefa Coletar procuram árvores, trabalham por três segundos e recebem oito unidades de madeira. Árvores coletadas caem visualmente e deixam de bloquear a passagem. A lista de árvores coletadas acompanha o salvamento da seita.

Execute `node --test scripts/test-world-obstacles.mjs` para testar colisão e coleta. As colisões são simplificadas e a queda é animada, sem simulação de corpos rígidos. A referência pública de [Eastern Era](https://store.steampowered.com/app/3446240/Eastern_Era/) descreve a coleta de plantas e árvores.

### Animações de movimento

`MotionBlend.ts` mantém a fase dos passos e suaviza os pesos de movimento e trabalho. O jogador mistura as animações Idle e Walk do modelo próprio. Os discípulos usam poses de coleta e cultivo e a fauna reduz o movimento das pernas ao parar.

Execute `node --test scripts/test-motion.mjs` para validar a transição dos pesos.
