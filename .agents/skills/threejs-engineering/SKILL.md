---
name: threejs-engineering
description: Implementar, revisar ou otimizar cenas Three.js, WebGL, modelos e shaders.
---

# threejs-engineering

## Procedimento
Carregue dinamicamente só quando necessário; poster HTML permanece disponível. Use WebGL 2 inicialmente, câmera adaptativa, DPR limitado, materiais/iluminação com custo medido. Renderize sob demanda, pause fora da viewport/aba, descarte geometria, materiais, texturas, renderer e listeners; trate context lost e falha de carga. Não crie loop ou contexto por card. Meça FPS, GPU, memória e transferência em aparelhos reais. https://threejs.org/manual/en/cleanup.html

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
