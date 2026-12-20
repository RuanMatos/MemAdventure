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
