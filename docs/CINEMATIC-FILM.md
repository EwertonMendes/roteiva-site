# Filme interativo — prova de conceito 01

Direção aprovada: abandonar seções independentes como estrutura principal do filme. Um notebook 3D persistente com tampa articulada, uma câmera que aproxima, orbita e afasta, e uma timeline de scroll única. Texto HTML sobreposto, indexável, conteúdo estático sem JavaScript. Identidade preto/branco do Roteiva; cores apenas nos estados e mídia. Referências: Apple e Frame.io, sem copiar modelos ou layouts.

## Timeline
- 0–22%: abertura do notebook, proposta de valor.
- 22–46%: câmera aproxima do dashboard, organização e clientes.
- 46–69%: continuidade para revisão, troca gradual da textura da tela, feedback temporal.
- 69–86%: aprovação e conclusão da entrega.
- 86–100%: afastamento e entrada de tablet no mesmo ambiente; conversão.
- Fora do filme: CTA acessível em HTML.

## Implementação inicial
Three.js/WebGL real com geometria procedural, articulação e luzes, duas texturas SVG locais com dados fictícios. GSAP ScrollTrigger com scrub, progressão reversível e scroll nativo. Fallback CSS 3D independente; sem JS/reduced motion: todo texto disponível estaticamente. DPR limitado, render sob demanda, cleanup, pause fora da viewport/aba oculta. Nenhuma imagem real, vídeo ou modelo GLB definitivo ainda. Wordmark tipográfico provisório; substituir pelo asset oficial e Ubuntu otimizada na próxima rodada. Não alegar qualidade cinematográfica definitiva nem FPS/SEO sem medição em aparelhos reais.
