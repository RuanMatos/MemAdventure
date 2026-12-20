---
title: Arquitetura & Stack
tags: [arquitetura, threejs, r3f, webgpu, procedural]
status: ativo
---

# ⚙️ Arquitetura & Stack Tecnológica

Resumo vivo de `docs/ARCHITECTURE.md`, conectado às notas de [[00 - Home (MOC)]] e [[04 - Fluxo Blender]].

## 1. Stack Principal (Web 3D + UI Reativa)
- **Build & Linguagem:** Vite + TypeScript.
- **Renderização 3D:** **Three.js** + **React Three Fiber (R3F)** + `@react-three/drei`.
- **Por que Three.js / R3F?** Controle direto de `BufferGeometry`, `InstancedMesh`, shaders customizados (GLSL / TSL para WebGPU), integração natural com **Web Workers** e UI declarativa em React. *(Phaser é apenas 2D; Babylon.js e PlayCanvas têm maior acoplamento).*
- **Pós-processamento & Iluminação:**
  - `ACESFilmicToneMapping`, `SRGBColorSpace`, `PCFSoftShadowMap` (2048×2048).
  - `PMREMGenerator` (`RoomEnvironment` / suporte a HDRI).
  - `EffectComposer` com `BloomEffect` (brilho em cristais de Qi, halos e golpes) e **N8AO** (Ambient Occlusion).

## 2. Mundo Aberto Procedural Moderno
- **Streaming por Chunks + Web Workers:** Geração de malha e ruído fora da *main thread* com `Transferable` (`Float32Array`).
- **Ruído:** Simplex / Value / **FBM** + **Ridge Noise** (picos escarpados estilo Wuxia) + *Domain Warping*.
- **Meshing:** Evolução de heightmap → **Marching Cubes / Dual Contouring** sobre **SDF 3D** para terreno suave *e* destrutível (crateras/cavernas de Qi), evitando cubos crus.
- **Otimização:** `THREE.InstancedMesh` para bambus, pinheiros, rochas e cristais de Qi + **LODs** e *fog* atmosférico.

## 3. Próximas Notas Relacionadas
- [[02 - Sistema LitRPG & Wuxia]]
- [[03 - Criaturas & DNA Procedural]]
- [[04 - Fluxo Blender]]
