---
name: quality-assurance
description: Validar mudanças, regressões, responsividade e critérios de aceitação sem inflar CI.
---

# quality-assurance

## Procedimento
Comece com pnpm check, build e verify. Acrescente teste só para risco ou comportamento concreto; Vitest lógica, Playwright fluxos, axe acessibilidade, Lighthouse páginas representativas e Unlighthouse sob demanda. Compare snapshots quando necessário, teste sem JS/reduced motion e browsers reais. Registre commit, ambiente, resultado, falhas e limitações; nunca invente evidência. Evite repetir build ou adicionar matriz pesada por padrão.

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
