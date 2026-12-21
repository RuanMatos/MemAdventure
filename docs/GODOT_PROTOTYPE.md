# Executar no Godot

O projeto nativo está em `godot/project.godot`. A versão web permanece disponível em `src/`.

## Windows

Com Godot 4.8 em `C:\Godot`, execute na raiz do repositório

```powershell
.\scripts\run-godot.ps1
.\scripts\run-godot.ps1 -Editor
.\scripts\run-godot.ps1 -Test
```

O primeiro comando abre o jogo, o segundo abre o editor e o terceiro executa os testes. Se o executável estiver em outro diretório, ajuste `$executable` no script. Também é possível importar `godot/project.godot` no editor.

O script guarda dados de usuário em `godot/.runtime`. Os testes usam `godot/.runtime-test`, separados dos saves de jogo. Ao abrir diretamente pelo editor, o Godot usa sua pasta padrão de dados de usuário.

## Controles

- **B** alterna entre câmera tática e personagem.
- **WASD** move. Na câmera pessoal, **Shift** corre e **Espaço** salta.
- Na câmera pessoal, clique para capturar o mouse e **Esc** para liberar. **V** alterna primeira e terceira pessoa. **E** coleta árvores próximas. Com o mouse capturado, clique para usar Qi.
- Na câmera tática, use a roda para aproximar, arraste com o botão direito para girar e clique para selecionar. Com um discípulo selecionado, o botão direito define o destino.
- **Tab** ou **K** abre o sistema. As abas permitem administrar a seita, construção, cultivo e bestiário. Selecione uma peça e clique no terreno para posicionar. **R** gira e **Esc** cancela.
- Salvar e carregar ficam na aba **SYSTEM**.

## Continuação

Leia [GODOT_MIGRATION.md](GODOT_MIGRATION.md) para a arquitetura, cobertura e diferenças conhecidas. Os detalhes estão em [GODOT_COLONY.md](GODOT_COLONY.md), [GODOT_WILDLIFE.md](GODOT_WILDLIFE.md) e [GODOT_PRESENTATION.md](GODOT_PRESENTATION.md).
