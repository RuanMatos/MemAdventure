# Personagens recebidos do Tripo

- `godot/assets/tripo/wuxia_swordsman.glb` — espadachim masculino, arquivo `image-to-3d-model _1_.glb`.
- `godot/assets/tripo/wuxia_swordswoman.glb` — espadachim feminina, arquivo `image-to-3d-model.glb`.

Ambos são glTF 2.0 com uma malha, duas imagens e nenhum esqueleto ou clipe de animação. Foram conferidos por renderização no Blender. Os arquivos originais foram preservados sem alterações.

## Versões animadas

Os arquivos em `godot/assets/tripo/rigged/` contêm 19 ossos, pesos de deformação e três ciclos em posição fixa, chamados `Idle`, `Walk` e `Run`. Os modelos originais permanecem intactos. Os arquivos animados têm altura aproximada de 1,75 m e origem no chão.

Para regenerar com o Blender 5.3 no Windows, execute na raiz

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --python-exit-code 1 --python scripts/blender_rig_tripo.py
```

O script usa pontos de referência ajustados para estes dois modelos e pesos calculados pela distância aos ossos. Modelos novos exigem revisar os pontos. A exportação foi conferida quanto aos esqueletos, clipes e texturas, e a caminhada foi renderizada no Blender. A roupa longa pode apresentar deformações e interseções durante movimentos amplos.

Os modelos animados ainda não substituem o jogador nem os NPCs na cena. Para integrar, instanciar o GLB e alternar os clipes no `AnimationPlayer`. Confirmar os direitos de uso conforme o plano e os termos do Tripo antes de distribuir o jogo.
