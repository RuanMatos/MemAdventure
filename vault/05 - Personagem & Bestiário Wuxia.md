---
title: Personagem & Bestiário Wuxia
tags: [wuxia, xianxia, manhua, bestiario, personagem, blender, dna]
status: ativo
---

# 🐉 Estética de Personagem & Bestiário Mítico Wuxia / Xianxia

Voltar para [[00 - Home (MOC)]] | Ver também [[02 - Sistema LitRPG & Wuxia]], [[03 - Criaturas & DNA Procedural]] e [[04 - Fluxo Blender]].

---

## 1. Estética do Cultivador (Protagonista & NPCs Manhua)

A identidade visual de cultivadores em **Wuxia / Xianxia / Manhua** combina leveza marcial, silhueta alongada e símbolos de fluxo de **Qi**:

- **Silhueta & Vestes (*Hanfu / Daoist Robes*):**
  - Mangas amplas, faixas de cintura (*sash*) em camadas, ombreiras leves de jade ou bronze e barra assimétrica que reage ao movimento.
  - **Paleta de Seita (Protagonista / Ortodoxo):** Branco Lunar (`#f1f5f9`), Azul Índigo/Celeste (`#1e3a5f` / `#38bdf8`), Jade Imperial (`#10b981`) e detalhes em Ouro Antigo (`#f59e0b`).
- **Símbolos de Cultivo & Qi:**
  - **Espada Voadora / Jian (*Spirit Sword*):** Lâmina fina de duplo fio com guarda em nuvem/dragão e núcleo luminoso ciano/dourado (`#22d3ee` / `#fde047`) para os arcos de *Sword Slash*.
  - **Halo / Anel de Qi:** Anel dorsal sutil ou talismãs flutuantes que intensificam o brilho conforme o Reino de Cultivo ([[02 - Sistema LitRPG & Wuxia]]).
- **Câmera 3ª Pessoa vs. 1ª Pessoa:** Em 3ª pessoa, a leitura da capa/faixas e da espada nas costas é essencial para a fantasia Wuxia.

---

## 2. Bestiário Mítico Chinês (*Shan Hai Jing* & Xianxia)

Tabela de referência direta para modelagem no **Blender** ([[04 - Fluxo Blender]]) e geração em **`SpeciesDNA.ts`** ([[03 - Criaturas & DNA Procedural]]):

| Criatura Mítica | Arquétipo & Papel Ecológico | Motivos Visuais (Blender) | Paleta Hex (`primary` / `secondary`) | Mapeamento `SpeciesDNA` sugerido |
| :--- | :--- | :--- | :--- | :--- |
| **1. Qilin (麒麟)** | Fera auspiciosa guardiã; `curious` / `passive` (ataca se provocado) | Chifres ramificados de cervo-dragão, escamas de jade, crina flamejante dourada, cascos etéreos | Jade Profundo `#0f766e` / Ouro Solar `#fde047` | `head_horn`, `torso_slim`, `tail_spike`, `speed` médio-alto |
| **2. Jiuwei Hu — Raposa Espiritual de 9 Caudas (九尾狐)** | Espírito astuto de ilusão; `curious` | Focinho lupino/vulpino esguio, orelhas longas, leque de caudas múltiplas com pontas luminescentes | Branco Pérola `#e2e8f0` / Rosa-Carmesim `#e11d48` ou Ciano `#22d3ee` | `head_beast`, `torso_slim`, `tail_spike`, `speed` alto |
| **3. Qinglong — Dragão Azul/Jade (青龙)** | Soberano do Leste / Boss elemental; `aggressive` | Cabeça dracônica com bigodes/chifres longos, corpo serpentino blindado, asas/cristas dorsais | Azul Abissal `#1e3a5f` / Ciano Relâmpago `#38bdf8` | `head_horn`, `torso_heavy`, `wing_bat` (ou `tail_spike`) |
| **4. Taotie (饕餮)** | Fera primordial da gula; `aggressive` | Mandíbula/máscara frontal massiva, ombros largos com placas de bronze antigo, chifres curvados | Bronze/Obsidiana `#1e293b` / Laranja Brasa `#f97316` | `head_beast`, `torso_heavy`, `tail_spike` |
| **5. Bai Ze (白泽)** | Fera sábia que conhece todos os espíritos; `passive` / `curious` | Corpo leonino nobre, terceiro olho/cristal na testa, chifres simétricos e aura serena | Cinza Ardósia `#334155` / Esmeralda `#10b981` | `head_horn`, `torso_slim`, `null` ou `wing_bat` |
| **6. Xuanwu — Tartaruga-Serpente do Norte (玄武)** | Colosso blindado da água/terra; `passive` (tanque) | Carapaça hexagonal com runas, placas pesadas, cauda serpentina com espinho | Grafite `#3f3f46` / Azul Gelo `#38bdf8` | `head_visor` ou `head_beast`, `torso_heavy`, `tail_spike` |
| **7. Zhuque — Pássaro Vermilion (朱雀)** | Fênix de fogo celestial do Sul; `aggressive` | Plumagem em lâminas flamejantes, asas amplas, crista imperial | Carmesim `#7f1d1d` / Âmbar Fogo `#f59e0b` | `head_horn`, `torso_slim`, `wing_bat` |
| **8. Mo Yuan — Macaco Demoníaco (魔猿)** | Fera marcial brutal de montanha; `aggressive` | Torso musculoso corcunda, presas/chifres curtos, braços longos com braceletes quebrados | Índigo Sombrio `#312e81` / Violeta Qi `#a855f7` | `head_beast`, `torso_heavy`, `null` |
| **9. Rogue Sword Cultivators (散修剑修)** | Cultivadores errantes rivais; `aggressive` / `curious` | Máscara/visor de seita caída, manto esfarrapado, espada de Qi flutuante ou lâmina carmesim | Roxo Escuro `#4c1d95` / Ouro-Rubi `#e11d48` | `head_visor`, `torso_slim`, `null` (ou `wing_bat` como manto/espadas) |

---

## 3. Diretrizes Práticas de Produção (Blender + `SpeciesDNA.ts`)

1. **Texturas & Materiais (`textures_ai/`):**
   - `skin_scales.png` → **Qinglong**, **Qilin**, **Xuanwu**
   - `skin_fur.png` → **Jiuwei Hu**, **Bai Ze**, **Mo Yuan**
   - `skin_chitin.png` → **Taotie**, armaduras de **Rogue Sword Cultivators** e carapaças
2. **Nomes e Prefixos LitRPG:**
   - Prefixos sugeridos para `SpeciesDNA.ts`: `Qinglong`, `Qilin`, `Jiuwei`, `Taotie`, `Baize`, `Xuanwu`, `Zhuque`, `Moyuan`, `Rogue` combinados com títulos de cultivo (*Spirit*, *Crimson*, *Jade*, *Celestial*, *Abyssal*).
3. **Legibilidade em Jogo:**
   - **Passivos (`passive`):** Cores frias/luminosas suaves (`#10b981`, `#38bdf8`), silhueta equilibrada.
   - **Agressivos (`aggressive`):** Silhueta pontiaguda (`head_horn`, `tail_spike`, `wing_bat`) + acentos quentes/elétricos (`#f97316`, `#e11d48`, `#a855f7`).
