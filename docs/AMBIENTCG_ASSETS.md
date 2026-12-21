# Materiais ambientCG

Materiais PBR baixados do ambientCG sob CC0. A licença permite uso comercial e dispensa atribuição. Fontes e licença registradas para rastreabilidade.

- [Licença](https://docs.ambientcg.com/license/)
- [Grass001](https://ambientcg.com/view?id=Grass001) — vegetação do solo.
- [Rock030](https://ambientcg.com/view?id=Rock030) — rochas.
- [Ground037](https://ambientcg.com/view?id=Ground037) — solo exposto.

Os arquivos em `godot/assets/ambientcg/<ID>/` vieram dos pacotes oficiais `https://ambientcg.com/get?file=<ID>_1K-JPG.zip`. Foram preservados os mapas Color, NormalGL, Roughness e AmbientOcclusion em 1K. NormalGL usa a convenção de normal do Godot. Os materiais estão disponíveis para integração; ainda não são aplicados à cena.

Ao integrar, use Color como sRGB e os demais como dados lineares. Verifique a escala UV e o custo de renderização em Forward+.
