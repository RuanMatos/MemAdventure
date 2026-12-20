# Arquitetura Técnica — Jogo 3D Web Wuxia + LitRPG

Este documento apresenta o guia de arquitetura completo para um jogo **3D Web Wuxia + LitRPG** jogável em **1ª e 3ª pessoa**, com mundo aberto procedural moderno (destrutível/suave, além de blocos puros), NPCs e monstros gerados proceduralmente, VFX de Qi/magia e interface holográfica de Sistema LitRPG.

---

## 1. Comparativo de Engines Web 3D + VFX Pesado

Para um jogo 3D no navegador com geração procedural intensa, partículas de Qi e suporte futuro a WebGPU, a escolha da engine define o controle que temos sobre memória, *draw calls* e *shaders*.

| Critério | **Three.js (WebGL2 / WebGPU + TSL)** | **Babylon.js** | **PlayCanvas** | **Phaser (3.x / 4.x)** |
| :--- | :--- | :--- | :--- | :--- |
| **Foco Principal** | Biblioteca 3D modular e flexível | Engine 3D completa ("batteries-included") | Engine 3D focada em editor visual/nuvem | **Engine exclusivamente 2D** |
| **WebGPU & Shaders** | Excelente: suporte nativo a `WebGPURenderer` e **TSL** (Three.js Shading Language) + GLSL | Excelente: suporte maduro a WebGPU, WGSL e Node Material Editor | Bom: WebGL2 sólido e WebGPU em evolução | N/A para 3D (apenas Canvas 2D / WebGL 2D) |
| **Tamanho do Bundle** | Muito leve e *tree-shakeable* (~150–200 KB gzipped) | Maior (~400+ KB gzipped, dependendo dos módulos) | Médio (runtime otimizado, mas acoplado ao ecossistema) | Leve para 2D, mas inútil para 3D |
| **Web Workers & Procedural** | Controle total: fácil serializar `Float32Array` / `Uint16Array` de Workers direto para `BufferGeometry` | Bom, mas exige adaptar abstrações internas da engine | Possível, porém menos ergonômico fora do fluxo do editor | N/A para malhas 3D |
| **Ecossistema & DX (Vite + TS)** | Integração instantânea via `npm install three` | Boa integração via `@babylonjs/core` | Melhor usado no PlayCanvas Editor; workflow local via npm é secundário | Excelente para 2D, **inadequado para 3D** |

### Por que Phaser NÃO serve para este projeto?
O **Phaser** é uma engine estritamente **2D** (baseada em sprites, tilemaps 2D e física Arcade/Matter 2D). Ele não possui grafo de cena 3D, câmera em perspectiva com *frustum culling* 3D, iluminação PBR, sombras em tempo real, nem suporte nativo a *meshes* volumétricas ou *compute/vertex shaders* 3D. Tentar simular um mundo aberto 3D com câmera 1ª/3ª pessoa no Phaser exigiria reescrever um renderizador 3D do zero.

### Por que escolhemos **Vite + TypeScript + Three.js** para este protótipo?
1. **Setup Instantâneo e Leve:** `npm install three` com Vite sobe um ambiente de desenvolvimento com HMR (Hot Module Replacement) em milissegundos, sem depender de editores pesados ou contas em nuvem.
2. **Controle Absoluto da Memória e GPU:** Na geração procedural (terreno, instâncias de bambu/rochas, partículas de Qi), precisamos manipular diretamente `BufferAttribute`, `InstancedMesh` e `ShaderMaterial` sem camadas ocultas bloqueando otimizações.
3. **Caminho Direto para WebGPU e TSL:** O Three.js permite começar em WebGL2 (máxima compatibilidade nos navegadores hoje) e migrar shaders para **TSL (Three.js Shading Language)**, que compila automaticamente tanto para **GLSL (WebGL2)** quanto para **WGSL (WebGPU)** — essencial para milhares de partículas de Qi e pós-processamento pesado.
4. **Integração Natural com Web Workers:** Tipos nativos do TypeScript + `Float32Array` transferíveis (`Transferable`) funcionam perfeitamente entre Workers de terreno e a *main thread* do Three.js.

---

## 2. Stack de Mundo Aberto Procedural Moderno

Um mundo aberto estilo *Minecraft*, porém com estética **Wuxia moderna** (montanhas escarpadas, terraços de jade, cavernas de Qi e terreno destrutível/suave), exige ir além de cubos crus na *main thread*.

### 2.1. Streaming por Chunks + Web Workers
- **Divisão Espacial:** O mundo é dividido em *chunks* (ex.: `16×64×16` ou `32×32×32` voxels/amostras). Apenas os *chunks* dentro do raio de visão do jogador ficam ativos na GPU.
- **Execução Off-Thread:** O cálculo de ruído e a geração da geometria (`positions`, `normals`, `uvs`, `colors`, `indices`) rodam em um pool de **Web Workers**.
- **Zero-Copy Transfer:** Os arrays tipados (`Float32Array`, `Uint32Array`) são enviados do Worker para a *main thread* usando *Transferable Objects* (`postMessage(data, [positions.buffer])`), evitando travamentos (*stuttering*) de *frame rate*.

### 2.2. Ruído Procedural: Simplex / FBM / Ridge Noise
- **Simplex / Value Noise 2D & 3D:** Base contínua e determinística via *seed* (semente) para garantir que o mesmo mundo seja reproduzido sempre.
- **FBM (Fractal Brownian Motion):** Soma várias oitavas de ruído com frequências crescentes e amplitudes decrescentes, criando variação natural de colinas e planícies.
- **Ridge Noise (`1 - |noise|`):** Inverte os vales em cristas afiadas — técnica essencial para gerar **picos montanhosos dramáticos de Wuxia** (estilo Zhangjiajie / montanhas flutuantes de cultivo).
- **Domain Warping:** Distorce as coordenadas `(x, z)` com outro ruído antes de amostrar a altura, criando rios sinuosos, penhascos orgânicos e terraços naturais.

### 2.3. Greedy Meshing vs. Marching Cubes vs. Dual Contouring
Como sair da estética "cubos crus" mantendo a capacidade de escavar/destruir o terreno com golpes de Qi?

| Algoritmo | Visual Resultante | Destrutibilidade | Custo / Complexidade | Quando Usar |
| :--- | :--- | :--- | :--- | :--- |
| **Greedy Meshing** | Blocos/Voxels cúbicos (estilo Minecraft otimizado) | Total (por bloco) | Baixo / Simples | Quando o estilo visual **é** voxel cúbico; mescla faces coplanares idênticas reduzindo drasticamente os triângulos. |
| **Marching Cubes** | Terreno orgânico e suave (estilo *Valheim* / *No Man's Sky*) | Total (editando o campo escalar 3D / SDF) | Médio | Melhor custo-benefício para terreno suave e cavernas destrutíveis sem parecer "blocos". |
| **Dual Contouring** | Suave **com quinas vivas** (*sharp features* preservadas) | Total (SDF + gradientes/normais) | Alto (resolve QEF por célula) | Ideal para misturar terreno orgânico com ruínas, degraus e cortes retos de espada no terreno. |

**Recomendação:**
- No **protótipo inicial**, usamos uma malha contínua de *heightmap* com *vertex colors* para validação rápida de física, câmera e iluminação.
- Na **evolução para mundo destrutível**, migre o campo de terreno para um **SDF 3D (Signed Distance Field)** poligonalizado via **Marching Cubes** (para cavernas e crateras suaves de Qi) ou **Dual Contouring** (se quiser cortes geométricos precisos no chão).

### 2.4. Vegetação, Rochas e LODs
- **`THREE.InstancedMesh`:** Bambus, pinheiros, rochas e cristais de Qi não devem ser criados como centenas de `THREE.Mesh` individuais. Com `InstancedMesh`, renderizamos **1.000+ bambus em 1 única draw call**, variando posição, rotação e escala por matriz de instância.
- **LOD (Level of Detail):**
  - **Perto (0–40m):** Malha completa + colisão ativa + partículas de Qi próximas.
  - **Médio (40–100m):** Malha simplificada ou *billboards/impostors* para árvores distantes.
  - **Longe (100m+):** *Fog* atmosférico (`FogExp2`) + terreno de baixa resolução.

---

## 3. Stack de Geração Procedural de NPCs & Mobs

Em um jogo Wuxia + LitRPG com mundo infinito, criar cada monstro ou cultivador manualmente no Blender não escala. A solução é **montagem paramétrica + animação procedural + IA modular**.

### 3.1. Montagem 3D Modular / Paramétrica (Seeded Assembly)
Cada entidade é montada em código a partir de uma **seed** (semente) e um arquétipo (ex.: *Spirit Wolf*, *Jade Golem*, *Rogue Cultivator*, *Crimson Imp*):
- **Proporções Paramétricas:** A *seed* define altura do torso, largura dos ombros, tamanho da cabeça, comprimento dos membros e escala geral.
- **Variantes Visuais e Núcleo de Qi (Qi-Core):**
  - Cores de armadura/pelagem derivadas do elemento ou facção (Jade, Carmesim, Obsidiana, Dourado).
  - **Halo / Anel de Qi Flutuante:** Cultivadores e feras de rank alto recebem anéis rotativos ou cristais orbitais nas costas/peito.
  - Armas procedurais (espadas de jade, cajados, chifres) anexadas a pontos de montagem (*sockets*) do modelo.
- **Geração LitRPG (Rank, Afixos e Reino de Cultivo):**
  - **Ranks:** `Common` → `Spirit` → `Nascent` → `Boss` (escalando tamanho, brilho emissivo, HP e recompensa de XP/Qi).
  - **Reinos de Cultivo (Cultivation Realms):** *Qi Condensation* → *Foundation Establishment* → *Golden Core* → *Nascent Soul*.
  - **Afixos Procedurais:** Modificadores como *"Flame-Touched"*, *"Swift-Step"*, *"Iron-Body"* que alteram atributos e tintura de partículas.

### 3.2. Animação Procedural (Sem Rigs FBX/GLTF Externos)
Em vez de depender de arquivos `.fbx`/`.glb` pesados com *skinning* rígido, animamos a hierarquia de `THREE.Group` em tempo real:
- **Gait & Bobbing (Caminhada):** Oscilação senoidal vertical (`Math.sin(elapsed * speed)`) no torso e balanço oposto de braços/pernas proporcional à velocidade horizontal.
- **Inércia e Rotação Suave:** Interpolação angular (`lerp` / `slerp`) na direção do movimento para que o mob vire naturalmente antes de avançar.
- **IK Analítico (Opcional / Avançado):** Para terrenos íngremes, ajustar o *offset* Y dos pés usando `getHeightAt(footX, footZ)` (Two-Bone IK simples) evita que os pés afundem ou flutuem em rampas.
- **Telegraph de Ataque:** Antecipação procedural (recuar o braço/arma por 0.3s com brilho de Qi antes do golpe) melhora muito o *game feel* do combate.

### 3.3. Inteligência Artificial (FSM / Behavior Trees + LLM Opcional)
- **Camada Tática (60 FPS):**
  - **FSM (Finite State Machine)** para mobs comuns: `IDLE` ↔ `PATROL` → `CHASE` → `ATTACK` → `FLEE/DEAD`.
  - **Behavior Trees** para *Bosses* e cultivadores rivais (combinações de esquiva, ataque à distância com Qi e recuo para meditação).
- **Camada Narrativa (Opcional — WebLLM / API):**
  - Para NPCs de seita, mercadores e mestres Wuxia, podemos integrar um modelo leve local via **WebLLM (WebGPU)** ou uma API assíncrona para gerar diálogos dinâmicos que reagem ao **Reino de Cultivo** e aos feitos recentes do jogador — sem jamais bloquear o loop de renderização.

---

## 4. VFX de Qi/Magia & UI de Sistema LitRPG

### 4.1. VFX de Qi, Auras e Cortes de Espada (Sword Arcs)
- **Partículas GPU (`THREE.Points` / `InstancedMesh` com `AdditiveBlending`):**
  - Usar `blending: THREE.AdditiveBlending` e `depthWrite: false` faz com que partículas de Qi sobrepostas somem luminosidade, criando brilho etéreo natural sem precisar de *bloom* caríssimo em todo frame.
- **Ondas de Choque e Auras (Qi Burst):**
  - Anéis (`RingGeometry` / `TorusGeometry`) ou esferas com escala exponencial e *fade-out* de opacidade ao longo do tempo de vida (`life / maxLife`).
- **Arcos de Espada (Crescent Qi Slash):**
  - Geometria em crescente ou *ribbon trail* (rastro de vértices) projetada na direção da câmera/personagem, deixando um rastro de partículas de Qi ciano/dourado e aplicando dano em área aos inimigos no trajeto.
- **Evolução com Shaders (GLSL / TSL):**
  - Aplicar *noise scrolling* (ruído UV animado) + *Fresnel glow* nas bordas de auras e projéteis dá o aspecto clássico de energia espiritual fluida.

### 4.2. Câmera Dual: 1ª Pessoa & 3ª Pessoa
- **Alternância Fluida (Tecla `V`):**
  - **1ª Pessoa:** Câmera posicionada na altura dos olhos do cultivador; a malha do personagem do jogador fica oculta (`visible = false`), mantendo controle direto via `PointerLockControls` (mouse look).
  - **3ª Pessoa:** Câmera recuada atrás e acima do ombro/costas do personagem (com *spring arm* / checagem de altura do terreno para não atravessar o chão); a malha estilizada do cultivador é exibida (`visible = true`) e acompanha a rotação e animação procedural de corrida/salto.

### 4.3. LitRPG System UI (Overlay HTML/CSS/Canvas)
Em vez de renderizar texto nítido dentro de texturas 3D (que sofre com *aliasing* e custa memória de GPU), a melhor prática na Web é usar **HTML/CSS sobreposto ao `<canvas>` 3D**:
- **HUD Permanente:** Barras de **HP** e **Qi**, indicador de modo de câmera (`1st` / `3rd`), e guia rápido de controles (`WASD`, `Mouse`, `V`, `Click/E`, `Tab`).
- **Tela Holográfica `[SYSTEM]` (Tecla `Tab` ou `K`):**
  - Estética translúcida (`backdrop-filter: blur(...)`, bordas ciano/jade neon, fonte monospace/clean).
  - Exibe **Reino de Cultivo**, Nível, barra de XP, Atributos (`STR`, `AGI`, `QI`, `PER`), Habilidades ativas e **Log de Combate/Sistema** em tempo real.
  - Desacoplada do loop 3D via API clara (métodos como `addXp()`, `useQi()`, `regenQi()`, `logEvent()`), atualizando o DOM apenas quando valores mudam.

---

## 5. Mapa Arquitetural do Protótipo

A estrutura de módulos deste repositório segue a separação de responsabilidades abaixo:

```text
src/
├── main.ts                       # Ponto de entrada: conecta mundo, mobs, VFX, UI e loop principal
├── style.css                     # Estilo full-viewport do canvas e tema holográfico do Sistema LitRPG
├── game/
│   └── GameEngine.ts             # Renderer Three.js, iluminação, PointerLock, física simples e câmera 1ª/3ª pessoa
├── world/
│   ├── Noise.ts                  # Funções determinísticas de ruído (FBM, Ridge Noise, seededRandom)
│   └── IslandGenerator.ts        # Geração da Ilha Espiritual, biomas por vertex color, InstancedMesh e Altar de Qi
├── entities/
│   └── ProceduralMobFactory.ts   # Montagem modular de mobs/NPCs, ranks LitRPG, animação procedural e combate
├── vfx/
│   └── QiVFX.ts                  # Gerenciador de partículas aditivas, Qi Burst e Sword Slash projectiles
└── ui/
    └── LitRPGSystemUI.ts         # HUD permanente + janela modal [SYSTEM] de Cultivo, Stats e Log
```

---

## 6. Roadmap de Evolução (Protótipo → Produção)

1. **Multi-threading de Terreno:** Mover `Noise.ts` e a geração de malhas por *chunks* para **Web Workers** com *Transferable Objects*, habilitando mundo infinito em streaming.
2. **Terreno Suave Destrutível:** Substituir o *heightmap* estático por **SDF 3D + Marching Cubes / Dual Contouring** para permitir cavernas e crateras causadas por golpes de Qi.
3. **Migração para WebGPU + TSL:** Ativar `WebGPURenderer` com *fallback* automático para WebGL2 e escrever *shaders* de água, aura de Qi e pós-processamento (*Bloom*) em **TSL**.
4. **Física & Colisão Robusta:** Integrar **Rapier3D (WASM)** ou **Jolt Physics** quando o combate exigir *raycasts* complexos, *ragdolls* e colisão precisa com construções.
5. **Persistência & Multiplayer:** Salvar estado do cultivador (Reino, XP, inventário) em `IndexedDB`/backend e sincronizar estado autoritativo via WebSockets/WebRTC.
