---
name: web-performance
description: Diagnosticar ou otimizar Core Web Vitals, carregamento, orçamento de JS/CSS e regressões.
---

# web-performance

## Procedimento
Leia budgets ADR-004. Meça antes/depois; diferencie lab de campo p75. Priorize LCP real, dimensões reservadas, fonte local, imagem responsiva, JS mínimo e tarefas curtas. Não faça lazy-load do LCP; não preload indiscriminadamente. Separe recursos críticos e tardios por rota; registre condições e resultados. Use DevTools e Lighthouse quando relevantes, sem adicionar auditoria pesada à CI sem justificativa. https://web.dev/articles/vitals

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
