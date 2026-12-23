# Bairro Wuxia

O bairro nativo reúne oito construções fornecidas na coleção GLB. A origem foi preservada em `art/source/wuxia_houses.glb`.

## Como visitar

Execute `.\scripts\run-godot.ps1`. Na câmera tática, pressione **L** para localizar o bairro ou **J** para o Jardim Wuxia. Use **B** para controlar o personagem.

## Organização

- `scripts/blender_split_wuxia_houses.py` separa a coleção por edifício, preserva os materiais e centraliza cada modelo na base.
- Os oito GLBs resultantes ficam em `godot/assets/environment/buildings/`.
- `godot/scripts/village_site.gd` define os lotes e suas alturas. O terreno é nivelado localmente com transição de 1,5 m.
- `godot/scripts/wuxia_village.gd` instancia os edifícios, agrupa superfícies por material, cria colisões estruturais e adiciona pedras de caminho.
- Os lotes são reservados para evitar sobreposição de construções e obstáculos. A navegação automática de NPCs e fauna evita os lotes. O jogador pode circular entre as casas.

Para regenerar os GLBs com o Blender 5.3

```powershell
& 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --background --python-exit-code 1 --python scripts/blender_split_wuxia_houses.py
```

Execute `.\scripts\run-godot.ps1 -Test` após alterações. Os testes verificam o terreno e colisões do bairro e do jardim.

As portas e janelas são parte da geometria estática. Abertura de portas e navegação interna de NPCs ainda não estão implementadas. Confirme os direitos de distribuição da coleção antes de publicar.
