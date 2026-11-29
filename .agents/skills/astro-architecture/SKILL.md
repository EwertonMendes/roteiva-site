---
name: astro-architecture
description: Criar ou revisar páginas, componentes, rotas, conteúdo estático e módulos interativos Astro.
---

# astro-architecture

## Procedimento
Leia ADR-001. Prefira .astro, TypeScript estrito e SSG. Separe layout, conteúdo, SEO, estilos e comportamento. Use módulos JS apenas onde necessários; importação dinâmica para efeitos pesados. Não introduza framework global. Preserve HTML sem JS, rotas estáveis e 404 real. Execute check, build e verify. Referência: https://docs.astro.build/en/concepts/islands/

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
