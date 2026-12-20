---
title: Criaturas & DNA Procedural
tags: [procedural, criaturas, dna, ecologia, ia]
status: ativo
---

# 🧬 Criaturas, Ecologia & DNA Procedural

Voltar para [[00 - Home (MOC)]] | Pipeline de modelos em [[04 - Fluxo Blender]].

## 1. `SpeciesDNA` & Cruzamento Genético (`breedSpeciesDNA`)
Em vez de monstros estáticos, cada criatura carrega um genoma estruturado (`SpeciesDNA`) que define:
- **Morfologia & Proporções:** Altura, largura, escala de membros, presença de cauda/asas e cores (primária, secundária, brilho de núcleo de Qi).
- **Comportamento & Papel Ecológico:** Dieta/tendência (herbívoro pacífico, predador territorial, espírito errante), velocidade e agressividade.
- **Evolução (`breedSpeciesDNA`):** Quando indivíduos compatíveis se reproduzem no ecossistema, os descendentes herdam traços combinados dos pais com pequenas mutações controladas, gerando variações únicas ao longo do tempo.

## 2. Ciclo Ecológico Vivo
A ilha opera uma simulação contínua (`ProceduralCrowd`) com eventos observáveis por VFX (`EcoVFX`):
- **Nascimento (`birth`):** Explosão de partículas jade/ciano (`#34d399`).
- **Predação (`predation`):** Confrontos entre predadores e presas com partículas carmesim (`#f87171`).
- **Morte (`death`):** Dispersão espiritual pálida (`#94a3b8`).
- **Inspeção (`Spirit Sense`):** Clicar em uma criatura ativa o anel seletor ciano/dourado e abre seus dados no overlay LitRPG ([[02 - Sistema LitRPG & Wuxia]]); clicar no vazio limpa a seleção.

## 3. Montagem Modular (`BodyPartKey`)
As peças esculpidas ou geradas no Blender são montadas dinamicamente via *sockets* usando as chaves:
- Cabeças: `head_horn`, `head_visor`, `head_beast`
- Torsos: `torso_heavy`, `torso_slim`
- Anexos: `tail_spike`, `wing_bat`

## 4. Animação Procedural & IA
- **Locomoção:** *Bobbing*, balanço de membros e rotação suave orientados pela velocidade e altura do terreno (`getHeightAt`).
- **IA:** FSM (`IDLE`, `PATROL`, `CHASE`, `ATTACK`) para mobs + suporte futuro a Behavior Trees e diálogos dinâmicos via WebLLM/API.
