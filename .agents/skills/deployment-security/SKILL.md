---
name: deployment-security
description: Configurar ou revisar CI/CD, Firebase Hosting, OIDC, permissões e rollout PROD.
---

# deployment-security

## Procedimento
Leia PUBLICACAO.md. Apenas PROD, GitHub Actions, lockfile congelado, artefato validado, deploy hosting:website e smoke comparando conteúdo. OIDC restrito ao repo/branch/environment e menor privilégio; sem segredos no repo, sem deploy local. Confirme alvo separado, domínio e rollback. Não habilite primeira publicação sem autorização, não toque na aplicação. Remova workflows temporários; relate bloqueios e checks. https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines

## Critério de conclusão
Entregue alterações ou recomendação verificável, evidência dos testes relevantes e limitações. Atualize docs/ARQUITETURA.md se alterar uma decisão. Não amplie o escopo sem justificativa.
