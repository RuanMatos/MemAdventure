# Workflow Blender → Three.js / React Three Fiber

Este guia documenta o fluxo completo de criação, exportação e integração de ativos 3D do **Blender** para o runtime **Three.js / React Three Fiber (R3F)** neste projeto Wuxia + LitRPG.

---

## 1. Convenção de Pastas

```text
GameWeb/
├── blend/                          # Arquivos fonte .blend (escultura e modelagem manual)
│   └── creature_parts.blend        # Cena master com as partes modulares das criaturas
├── scripts/                        # Automação Python (Blender) + runner Node.js
│   ├── generate_creature_parts.py  # Gera partes modulares proceduralmente via bpy e exporta GLB
│   ├── export_creature_parts.py    # Exporta todas as malhas da cena ativa para GLB
│   └── run-blender.mjs             # Localiza o Blender no sistema e executa os scripts em --background
└── public/
    └── models/                     # Ativos .glb prontos para runtime (servidos em /models/*.glb)
        └── creature_parts.glb      # Biblioteca modular carregada pelo React Three Fiber
```

> **Dica:** Arquivos em `public/models/` são servidos diretamente pelo Vite na rota `/models/<arquivo>.glb` (ex.: `/models/creature_parts.glb`), sem necessidade de empacotamento no bundle JS.

---

## 2. Workflow A — Geração Procedural via CLI

Ideal para regenerar rapidamente o kit base de partes modulares sem abrir a interface do Blender.

1. No terminal, na raiz do projeto (`GameWeb/`), execute:
   ```bash
   npm run blender:gen
   ```
2. O script `scripts/run-blender.mjs` localiza automaticamente o executável do Blender (via `PATH` ou em `C:\Program Files\Blender Foundation\Blender*\blender.exe`, escolhendo a versão mais recente) e roda:
   ```bash
   blender --background --python scripts/generate_creature_parts.py
   ```
3. O script Python cria as malhas modulares via `bpy`/`bmesh`, aplica modificadores e exporta `public/models/creature_parts.glb`.

---

## 3. Workflow B — Escultura/Modelagem Manual no Blender + Exportação 1-Clique

Ideal quando você quer esculpir, detalhar ou substituir partes específicas no Blender mantendo compatibilidade automática com o código do jogo.

### 3.1. Preparando o arquivo `.blend`
1. Abra o Blender e crie (ou abra) o arquivo `blend/creature_parts.blend`.
2. **Nomenclatura Obrigatória (`BodyPartKey`):**
   Cada objeto `MESH` na cena deve ter exatamente um dos nomes esperados pelo gerador de criaturas do R3F:
   - `head_horn` — Cabeça com chifres (demônios/feras espirituais)
   - `head_visor` — Cabeça com visor/capacete (cultivadores/constructos)
   - `head_beast` — Cabeça lupina/bestial
   - `torso_heavy` — Torso robusto/blindado (Golems, Bosses)
   - `torso_slim` — Torso ágil/esguio (Cultivadores, Imps)
   - `tail_spike` — Cauda com espinho/lâmina
   - `wing_bat` — Asa membranosa/espiritual

### 3.2. Regras de Pivô, Escala e Orientação
Para que as peças se encaixem perfeitamente nos *sockets* procedurais do Three.js sem rotações tortas ou escalas quebradas:
- **Orientação no Blender:** Modele com a frente apontando para **`-Y`** e o topo para **`+Z`** (padrão do Blender). O script de exportação usa `export_yup=True`, convertendo automaticamente `+Z` do Blender para `+Y` no Three.js.
- **Pivô (Origin):** Posicione a origem (`Origin`) no ponto de articulação/encaixe (ex.: base do pescoço para cabeças, centro do peito para torsos, raiz da cauda/asa para anexos).
- **Escala:** Trabalhe em metros reais (`1 unidade Blender = 1 metro` no Three.js). Antes de exportar, aplique transformações (`Ctrl + A` → *All Transforms*) se necessário — o exportador também ativa `export_apply=True` para aplicar modificadores e escala com segurança.

### 3.3. Exportação 1-Clique
Você pode exportar de duas formas:

- **Via Terminal (recomendado):**
  ```bash
  npm run blender:export
  ```
  O `run-blender.mjs` abre `blend/creature_parts.blend` em modo `--background` e executa `scripts/export_creature_parts.py`, sobrescrevendo `public/models/creature_parts.glb`.

- **De dentro do Blender (aba *Scripting*):**
  1. Na aba **Scripting** do Blender, abra `scripts/export_creature_parts.py`.
  2. Clique em **Run Script** (`Alt + P`).
  3. Todas as malhas (`type == "MESH"`) da cena ativa serão selecionadas e exportadas para `public/models/creature_parts.glb` (observação: se o `.blend` estiver salvo dentro de `blend/`, verifique no console do Blender o caminho de saída impresso por `[export_creature_parts]`).

---

## 4. Workflow C — Adicionando Novos Ativos Wuxia (Espadas de Qi, Altares, Bosses)

Para expandir o jogo além das partes de criaturas:

1. **Crie o arquivo fonte em `blend/`:** ex. `blend/wuxia_props.blend` ou `blend/boss_azure_dragon.blend`.
2. **Organize por nomes limpos:** Nomeie cada malha/arma de forma clara (ex.: `sword_jade_qi`, `altar_spirit_stone`, `boss_crown`) com pivô na empunhadura (para espadas) ou na base do chão (para altares).
3. **Exporte para `public/models/`:**
   - Exporte como `.glb` (`Format: glTF Binary (.glb)`, `+Y Up` habilitado, `Apply Modifiers` habilitado) para `public/models/<nome>.glb`.
4. **Carregue no React Three Fiber:**
   ```tsx
   import { useGLTF } from '@react-three/drei';

   export function QiSwordModel() {
     const { nodes, materials } = useGLTF('/models/wuxia_props.glb');
     return <primitive object={nodes.sword_jade_qi} />;
   }
   ```
   *(Lembre-se de chamar `useGLTF.preload('/models/wuxia_props.glb')` para evitar engasgos no primeiro frame).*

### Verificação com Hot-Reload do Vite
1. Mantenha o servidor de desenvolvimento rodando:
   ```bash
   npm run dev
   ```
2. Sempre que você rodar `npm run blender:gen` ou `npm run blender:export` e atualizar `public/models/creature_parts.glb`:
   - Recarregue a aba do navegador (`F5` ou `Ctrl + Shift + R` para limpar cache do `.glb` se o navegador segurar a requisição estática).
   - Verifique no Console do navegador se não há erros de `GLTFLoader` e se as proporções, normais e materiais PBR estão coerentes com a iluminação da ilha.
