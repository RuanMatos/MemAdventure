---
name: game-cloner
description: Pesquisa profundamente um jogo pelo nome (imagens, vídeos do YouTube, wikis e repositórios GitHub), pergunta a direção criativa (clone fiel, inspirado ou com novas mecânicas) e orquestra a criação via /swarm em modo clean-room.
---

# Game Cloner & Reimaginer (/game-cloner)

## Objetivo
Transformar o **nome de um jogo** fornecido pelo usuário em um protótipo jogável completo e estruturado, utilizando pesquisa paralela multi-fonte e execução distribuída via `/swarm`.

## Regras Inegociáveis (Guardrails)
1. **Clean-Room Estrito:** Nunca baixe, descompile ou copie assets proprietários (sprites, modelos 3D, áudio ou código fechado) de jogos comerciais. Todos os assets e códigos devem ser gerados proceduralmente, criados do zero ou baseados em bibliotecas open-source com licença permissiva.
2. **Sem Suposições:** Nunca comece a programar antes de concluir a Fase 1 (Pesquisa) e obter a resposta da Fase 2 (Decisão Criativa do Usuário).

---

## Fase 1: Investigação Profunda do Jogo Alvo
Assim que o usuário invocar `/game-cloner <Nome do Jogo>`, execute buscas em paralelo usando os MCPs disponíveis (`brave-search`, `tavily`, `github`, `youtube-transcript` ou `duckduckgo`):

1. **Identidade e Core Loop:** Pesquise gênero, perspectiva de câmera (2D top-down, isométrico, 3D third-person, etc.), loop principal de gameplay, controles, sistemas de progressão e HUD.
2. **Referências Visuais:** Use a busca de imagens para mapear paleta de cores, estilo artístico, layout de interface (UI/HUD) e proporção de câmera. Documente os links e descrições visuais.
3. **Análise de Vídeos (YouTube):**
   - Busque reviews, análises de game design e longplays do jogo.
   - Use `youtube-transcript` (`get_transcript`) em pelo menos 2 a 3 vídeos relevantes para extrair detalhes de mecânicas ocultas, sensação de controle ("game feel"), inimigos, economia e críticas dos jogadores.
   - Se precisar analisar frames de UI/HUD, use `yt-dlp` + `ffmpeg` em uma pasta temporária `.tmp_ref/` para extrair 3 screenshots de gameplay e apague os vídeos ao finalizar.
4. **Referências Técnicas no GitHub:**
   - Busque no GitHub por `<Nome do Jogo> clone`, `<Gênero> engine open source` ou implementações similares para identificar algoritmos padrão (ex.: geração procedural, pathfinding, máquinas de estado) sem copiar código protegido.
5. **Síntese:** Salve um arquivo `docs/RESEARCH_GDD.md` no workspace resumindo tudo o que foi descoberto.

---

## Fase 2: Checkpoint Obrigatório com o Usuário
Após concluir a pesquisa e apresentar um resumo rápido do que encontrou sobre o jogo, **PARE e pergunte explicitamente ao usuário** antes de escrever qualquer código:

1. **Direção do Projeto (Escolha obrigatória):**
   - **Opção A — Clone Exato (Mecânico):** Reproduzir fielmente as mecânicas, regras, fluxo de tela e ritmo do jogo original (com assets originais/procedurais).
   - **Opção B — Inspirado (Novo Jogo):** Usar o core loop e a essência do jogo como base, mas criar uma identidade visual, tema e universo novos.
   - **Opção C — Clone Expandido (Novos Elementos):** Manter a base do jogo original e adicionar mecânicas, sistemas ou modos que **não existem** no original (peça para o usuário listar o que deseja adicionar ou sugira 3 ideias baseadas nas críticas encontradas nos vídeos).
2. **Stack / Engine Alvo:** Confirme qual tecnologia usar (ex.: Web com Vite + TypeScript + Three.js/React Three Fiber, Godot 4, ou outra de preferência do usuário).

---

## Fase 3: Orquestração com `/swarm`
Assim que o usuário responder às perguntas da Fase 2:

1. Gere o plano técnico final em `docs/ARCHITECTURE.md` contendo a estrutura de pastas, entidades, sistemas e critérios de aceite.
2. Dispare o comando **`/swarm`** dividindo o trabalho em workers paralelos com escopo isolado de arquivos para evitar conflitos:
   - **Worker 1 (`@engine-core`):** Configura o projeto base, loop principal, câmera, controles e física/colisões.
   - **Worker 2 (`@gameplay-systems`):** Implementa o core loop, IA de inimigos/NPCs, progressão, inventário ou mecânicas exclusivas escolhidas pelo usuário.
   - **Worker 3 (`@visuals-audio`):** Cria shaders/materiais procedurais, modelos/sprites básicos, partículas, iluminação e áudio procedural (Web Audio / synth).
   - **Worker 4 (`@ui-hud`):** Constrói menus, HUD, feedbacks visuais na tela e telas de vitória/derrota fielmente ao estilo mapeado.
   - **Verifier (`@verifier`):** Valida build, tipagem, execução sem erros no console e testa se todas as mecânicas descritas em `docs/ARCHITECTURE.md` estão jogáveis.

## Fase 4: Entrega e Iteração
Ao final do `/swarm`, apresente ao usuário:
- Como rodar o projeto localmente.
- Checklist do que foi implementado conforme a opção escolhida (A, B ou C).
- Sugestões de próximos passos para polimento.
