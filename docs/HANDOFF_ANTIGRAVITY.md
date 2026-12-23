# Continuidade do GameWeb no Antigravity

## Abrir o projeto

Abra a pasta `GameWeb` no Antigravity. Leia `AGENTS.md` antes de editar. O projeto web permanece em `src/` e o projeto nativo está em `godot/project.godot`.

Para jogar no Windows, execute na raiz

```powershell
.\scripts\run-godot.ps1
```

Para abrir o editor e executar os testes

```powershell
.\scripts\run-godot.ps1 -Editor
.\scripts\run-godot.ps1 -Test
```

Na câmera tática, **J** localiza o Jardim Wuxia e **L** localiza o Bairro Wuxia. **B** alterna a câmera do jogador e a câmera tática.

## Estado atual

- Godot 4.8 contém a ilha, jogador, seita, construção, fauna, HUD e salvamento nativos. A versão web continua disponível.
- O Jardim Wuxia usa escala 0,9. O Bairro Wuxia contém oito edifícios separados, com terreno preparado, caminhos e colisões estruturais.
- Os modelos originais do bairro estão em `art/source/wuxia_houses.glb`. O script `scripts/blender_split_wuxia_houses.py` gera os arquivos de `godot/assets/environment/buildings/`.
- Os personagens Tripo riggados estão em `godot/assets/tripo/rigged/` com os ciclos Idle, Walk e Run. Ainda não substituem o jogador e os NPCs da cena.
- As portas do bairro são estáticas. Abertura de portas e navegação interna de NPCs nos novos edifícios e no jardim continuam pendentes.

## Documentação

- [Migração e limites do Godot](GODOT_MIGRATION.md)
- [Jardim Wuxia](WUXIA_GARDEN.md)
- [Bairro Wuxia e exportação](WUXIA_VILLAGE.md)
- [Personagens Tripo](TRIPO_CHARACTERS.md)
- [Seita](GODOT_COLONY.md), [fauna](GODOT_WILDLIFE.md) e [apresentação](GODOT_PRESENTATION.md)

## Validação e versionamento

Execute o teste nativo após mudanças em GDScript. Após mudanças TypeScript/React, execute `npx tsc --noEmit` e `npm run build`. Registre bugs corrigidos na seção 5 de `AGENTS.md`.

Na preparação desta continuidade, os quatro testes nativos, o typecheck e o build web passaram.

Na preparação desta continuidade, as alterações do jardim e do bairro ainda estão locais na branch `main`. Confira `git status -sb` antes de fazer commit ou push. Os arquivos de `.codex-attachments/` são anexos locais e os modelos utilizados já foram copiados para o projeto. Não versione caches do Godot ou dados de execução.

Para iniciar outro jogo, crie uma pasta e um repositório próprios. Preserve este projeto e suas alterações locais até decidir quando versioná-las.
