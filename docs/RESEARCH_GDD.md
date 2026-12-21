# Pesquisa de Game Design — Eastern Era (宗门起源)

> Documento gerado na **Fase 1** de `/game-cloner Eastern Era` (modo *clean-room* estrito).

---

## 1. Identidade e Core Loop
- **Título:** *Eastern Era* (宗门起源) — FunYoo Games / FengYou Technology.
- **Gênero:** Simulador de Colônia / Sobrevivência / RPG de Cultivo Wuxia (*RimWorld* + *Amazing Cultivation Simulator* em 3D).
- **Câmera:** 3D com visão tática/isométrica livre para construção de seita + exploração de mundo aberto (Jianghu) e combate tático.
- **Loop Principal (Core Loop):**
  1. **Reconstruir a Seita:** Começar com uma seita em ruínas/perseguida, coletar recursos (madeira, pedra, ervas, comida), plantar, caçar e erguer construções/defesas.
  2. **Recrutar & Gerenciar Discípulos:** Cada discípulo possui necessidades (fome, moral, energia), atributos e prioridades de trabalho (colheita, forja, cozinha, patrulha, cultivo).
  3. **Abrir o Dantian & Cultivar Artes Marciais:** Treinar técnicas internas (*Neigong*) e externas (*Waigong*), combinar manuais e avançar de reino de cultivo.
  4. **Dinâmica do Jianghu (Mundo Externo):** Eventos emergentes onde seitas justas e demoníacas interagem, formam alianças, enviam missões ou cercam fortalezas.

---

## 2. Referências Visuais, UI e HUD
- **Estética:** Arquitetura tradicional chinesa (portões de montanha, telhados curvos, altares de pedra), biomas variados (florestas, picos nevados, desertos) e paletas terrosas/jade/douradas.
- **HUD & UI:**
  - **Barra de Recursos (Topo):** Madeira, Pedra, Ervas, Alimentos, Pedras Espirituais e População/Discípulos.
  - **Lista de Discípulos:** Retratos, barras de humor/fome/Qi e atribuição rápida de tarefas.
  - **Menu de Construção & Ofício:** Grade contextual para posicionar oficinas, dormitórios, altares de cultivo e muralhas.
  - **Mapa do Mundo (Jianghu):** Mapa estratégico para missões, diplomacia e invasões de seitas rivais.

---

## 3. Pontos Fortes e Críticas dos Jogadores (Steam / YouTube)
### O que os jogadores mais elogiam
- Atmosfera Wuxia autêntica de construir uma seita do zero até se tornar potência no Jianghu.
- Loop viciante de sobrevivência + gestão estilo *RimWorld*.
- Eventos dinâmicos de mundo onde facções agem de forma autônoma.

### Principais críticas (oportunidades de melhoria)
1. **Curva de aprendizado íngreme / falta de onboarding:** Botões críticos (ex.: gestão do *Dantian*, arenas) ficam escondidos sem tutorial claro.
2. **Fricção na troca de modo de combate:** Alguns jogadores criticam o combate que quebra o fluxo contínuo da simulação em instâncias separadas.
3. **Tradução/UI confusa e gargalos de performance no mid-game.**

---

## 4. Referências Técnicas (Clean-Room)
- **Simulação de Colônia / IA de Discípulos:** *Utility AI* / *Job Queue* com prioridades por tarefa (coletar, construir, cultivar, patrulhar) e *Finite State Machines* (FSM).
- **Construção em Grade + Terreno 3D:** Grid espacial sobre `getHeightAt(x, z)` + `InstancedMesh` para estruturas/recursos.
- **Cultivo & Combate Contínuo:** Integração direta no mesmo mundo 3D (sem tela de transição brusca), aproveitando nossa base **Vite + TypeScript + Three.js / React Three Fiber** + sistema de Qi, DNA procedural e Blender rigs já existentes em `GameWeb`.

## 5. Revisão de fidelidade mecânica e física

A referência identificada é Eastern Era (宗门起源), da FunYoo Games. A preferência atual do usuário é reproduzir as mecânicas e a física observável com implementação e ativos próprios. A seção de expansão anterior permanece como histórico da direção C.

### Mecânicas verificadas

- O ciclo inicial envolve recolher suprimentos, abrigar discípulos, produzir comida, pesquisar e expandir a seita. Tarefas e horários podem ser atribuídos individualmente.
- A construção inclui peças modulares, fundações, paredes, pisos, portas, escadas e coberturas. Atualizações oficiais descrevem edifícios com múltiplos andares.
- O cultivo depende de treinamento e de requisitos para despertar o Dantian. Pesquisa desbloqueia estruturas e atividades.
- Fome e clima frio influenciam a sobrevivência. Abrigo e vestimentas ajudam durante frio extremo.
- A diplomacia e as comissões ampliam a gestão da seita ao longo da partida.

### Física e movimento

- As notas oficiais descrevem suporte estrutural, colapso de partes superiores sem apoio e avisos de caminhos ou escadas bloqueados.
- As mesmas notas mencionam ajustes na simulação de tecidos para reduzir atravessamentos e tremores.
- A navegação precisa considerar pisos, escadas, obstáculos e acesso aos locais de trabalho. A implementação proposta pode usar um grafo de navegação e testes de colisão próprios.
- Valores internos de gravidade, atrito, resistência e parâmetros de movimento não foram publicados nas fontes consultadas. Devem ser calibrados por observação de gameplay e documentados como aproximações.
- O projeto atual usa altura de terreno e movimento cinemático simples. A simulação de suporte estrutural e a navegação entre andares ainda não estão implementadas.

### Referências e limites

- [Página oficial na Steam](https://store.steampowered.com/app/3446240/Eastern_Era/)
- [FAQ oficial de lançamento](https://store.steampowered.com/news/posts/?enddate=1774605651&feed=steam_community_announcements)
- [Atualizações oficiais](https://steamcommunity.com/app/3446240/allnews/?l=english)
- [Guia de construção e horários](https://intoindiegames.com/walkthroughs/eastern-era-walkthrough-how-to-build-your-camp/)
- [Capturas oficiais na Steam](https://store.steampowered.com/app/3446240/?l=schinese)
- Vídeos localizados para análise visual posterior [Nookrium](https://www.youtube.com/watch?v=erWKEAipUE0), [partida completa](https://www.youtube.com/watch?v=WUN7g1EAkTI) e [transmissão de construção](https://www.youtube.com/watch?v=qmuR9FwGeN8). As transcrições não estavam disponíveis nesta sessão. As descrições dos vídeos foram consultadas, sem confirmação de parâmetros por medição de frames.
- [python-pathfinding, MIT](https://github.com/brean/python-pathfinding) serve como referência conceitual para A* em grade. A implementação do jogo deverá ser original.

### Decisão do projeto

O usuário confirmou a mudança para a opção A, com liberdade de escolha da stack e prioridade para uma imagem mais natural e definida. A implementação permanece clean-room. O comportamento físico é aproximado com base nas referências públicas.
