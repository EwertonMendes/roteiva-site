---
name: asset-optimization
description: Preparar imagens, fontes, vídeos, GLB, texturas e SVG para web.
---

# asset-optimization

## Procedimento
Mantenha originais fora do bundle público e exporte variantes dimensionadas. Use astro:assets, Sharp, AVIF/WebP com fallback, dimensões, srcset e sizes. Fontes WOFF2 subset com licença; FFmpeg para vídeo e poster, glTF Transform/Meshopt ou Draco e KTX2 quando compatíveis; SVGO sem remover semântica. Compare qualidade visual e tamanho; verifique decodificação, memória e licença. Não enviar assets brutos ou dados de clientes.

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
