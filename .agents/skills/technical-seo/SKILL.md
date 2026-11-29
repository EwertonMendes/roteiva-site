---
name: technical-seo
description: Implementar ou auditar indexação, canonical, sitemap, metadata, links e dados estruturados.
---

# technical-seo

## Procedimento
Leia ADR-003. Use SEO.astro como ponto central, canonical absoluto HTTPS consistente com trailing slash. Garanta título, descrição, H1, idioma, links HTML, status real, sitemap só de URLs indexáveis e robots correto. JSON-LD deve refletir conteúdo visível; nunca fabrique avaliações. Valide HTML gerado, URLs e Rich Results quando aplicável; não prometa ranking. Referência: https://developers.google.com/search/docs

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
