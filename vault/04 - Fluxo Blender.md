---
title: Fluxo Blender
tags: [blender, glb, pipeline, 3d, r3f]
status: ativo
---

# 🎨 Fluxo Blender → Three.js / R3F

Resumo prático de `docs/BLENDER_WORKFLOW.md`. Relacionado a [[03 - Criaturas & DNA Procedural]] e [[01 - Arquitetura & Stack]].

## 1. Estrutura de Pastas
- `blend/` — Arquivos fonte `.blend` (ex.: `blend/creature_parts.blend`).
- `scripts/` — Automação (`generate_creature_parts.py`, `export_creature_parts.py`, `run-blender.mjs`).
- `public/models/` — Saída `.glb` carregada em runtime pelo R3F (ex.: `/models/creature_parts.glb`).

## 2. Comandos CLI (`package.json`)
- **Gerar partes proceduralmente via Blender CLI:**
  ```bash
  npm run blender:gen
  ```
  Executa `scripts/generate_creature_parts.py` em `--background` e gera `public/models/creature_parts.glb`.

- **Exportar alterações manuais do `.blend`:**
  ```bash
  npm run blender:export
  ```
  Abre `blend/creature_parts.blend` em `--background` e executa `scripts/export_creature_parts.py`. *(Também pode ser rodado direto na aba **Scripting** do Blender).*

## 3. Regras de Ouro na Modelagem
- **Nomes exatos (`BodyPartKey`):** `head_horn`, `head_visor`, `head_beast`, `torso_heavy`, `torso_slim`, `tail_spike`, `wing_bat`.
- **Orientação:** Frente em **`-Y`**, topo em **`+Z`** no Blender (`export_yup=True` converte para `+Y` no Three.js).
- **Escala & Pivô:** `1 unidade = 1 metro`; origem (`Origin`) no ponto de encaixe/articulação; aplicar transformações antes de exportar (`export_apply=True`).
- **Verificação:** Rodar `npm run dev` e recarregar o navegador (`Ctrl + Shift + R`) após exportar.
