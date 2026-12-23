# Jardim Wuxia no Godot

O cenário detalhado fornecido foi preservado em `godot/assets/environment/wuxia_garden.glb`. A integração está em `godot/scripts/wuxia_garden.gd` e a configuração do lote em `garden_site.gd`.

## Uso

Execute `.\scripts\run-godot.ps1`. Na câmera tática, pressione **J** para focar o jardim. Pressione **B** para alternar para o personagem e use **WASD** para caminhar.

## Integração

- O lote fica em X=0, Z=32, com escala 0,9 e rotação de 180 graus. O portão fica voltado para a região inicial. A escala anterior era 0,65.
- O terreno nativo é nivelado nesse lote a 5,5 m, com transição de 4 m. A alteração ocorre em memória no Godot. O arquivo de terreno exportado e a versão web permanecem intactos.
- O chão do GLB é ocultado para usar o terreno nivelado. Os demais elementos mantêm a geometria original. As superfícies estáticas são agrupadas por material e recebem um ajuste de acabamento.
- Pavilhões, escadas, grades, pontes, portão, rochas e adornos sólidos recebem colisão de malha. Árvores recebem colisão cilíndrica no tronco. O lago é decorativo e não tem mecânica de natação.
- Obstáculos e vegetação da ilha são removidos do lote. A construção e a navegação automática de discípulos e fauna evitam o jardim. O jogador pode circular por ele. A navegação de NPCs dentro dos pavilhões ainda requer uma malha de navegação própria.

## Validação

`.\scripts\run-godot.ps1 -Test` executa os testes nativos. O teste de cena verifica o nivelamento, a colisão do piso de um pavilhão e a reserva do lote. A aparência foi conferida no renderizador Forward+ do Godot em câmera tática e pessoal.

O cenário é estilizado. A procedência e os direitos de distribuição do GLB devem ser confirmados pelo responsável pelo arquivo antes de publicar o jogo.
