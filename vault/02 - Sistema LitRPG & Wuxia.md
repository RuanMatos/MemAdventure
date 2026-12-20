---
title: Sistema LitRPG & Wuxia
tags: [litrpg, wuxia, sistema, ui, vfx]
status: ativo
---

# ⚔️ Sistema LitRPG & Cultivo Wuxia

Voltar para [[00 - Home (MOC)]] | Ver também [[01 - Arquitetura & Stack]].

## 1. Reinos de Cultivo (*Cultivation Realms*)
A progressão do jogador segue a escada clássica de cultivo espiritual:
1. **Qi Condensation** *(Condensação de Qi)* — Despertar espiritual inicial.
2. **Foundation Establishment** *(Estabelecimento da Fundação)* — Corpo e núcleo estabilizados.
3. **Golden Core** *(Núcleo Dourado)* — Alta densidade de Qi e técnicas avançadas.
4. **Nascent Soul** *(Alma Nascente)* — Domínio espiritual elevado.

## 2. Atributos & Recursos
- **Recursos:** `HP` (Vitalidade), `Qi` (Energia Espiritual para golpes/técnicas) e `XP` (Experiência de Cultivo).
- **Atributos Base:**
  - `STR` — Força física e impacto de golpes.
  - `AGI` — Velocidade de movimento, salto e esquiva.
  - `QI` — Potência de artes espirituais, regeneração e reserva de Qi.
  - `PER` — Percepção (*Spirit Sense* para inspecionar criaturas e detectar ameaças).

## 3. Controles, Câmera Dual & VFX de Qi
- **Câmera 1ª / 3ª Pessoa (`V`):** Alternância fluida com `PointerLock`; malha do cultivador oculta em 1ª pessoa e visível em 3ª pessoa.
- **Combate & VFX:** `Clique` ou `E` dispara *Sword Slash* (arco crescente de Qi) e *Qi Burst* (onda de choque com partículas aditivas).
- **HUD & Tela `[SYSTEM]` (`Tab` / `K`):** Overlay HTML/CSS holográfico translúcido sobre o `<canvas>`, exibindo barras vitais, atributos, habilidades, log de combate em tempo real e o painel **`[SPIRIT SENSE — INSPECT]`** ao clicar em criaturas (ver [[03 - Criaturas & DNA Procedural]]).
