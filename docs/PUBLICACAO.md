# Publicação — PROD

Estado inicial: domínio existente não alterado. Firebase ainda não provisionado/confirmado para este repositório.

## Preparação única (antes de habilitar deploy)
1. Identificar/criar projeto Firebase exclusivo do site, com Hosting, e confirmar o identificador do site Hosting. Não usar o projeto da aplicação.
2. Configurar Workload Identity Federation para GitHub Actions, com condição restrita ao repositório EwertonMendes/roteiva-site, branch master e contexto production; service account com permissões mínimas de deploy de Hosting. Não criar chaves permanentes.
3. Configurar environment GitHub production, restrito a master, com proteção/aprovação se disponível. Variáveis de repositório: FIREBASE_PROJECT_ID, FIREBASE_HOSTING_SITE_ID, GCP_WORKLOAD_IDENTITY_PROVIDER e GCP_SERVICE_ACCOUNT. PRODUCTION_DOMAIN_READY=true somente depois de confirmar a vinculação do domínio; até então o smoke verifica o site web.app de PROD. PRODUCTION_DEPLOY_ENABLED deve permanecer ausente/false até a autorização de lançamento.
4. Verificar que o projeto/site é o alvo correto, plano de migração do domínio e rollback; preservar DNS e site provisório até aprovação.
5. Habilitar PRODUCTION_DEPLOY_ENABLED=true somente com autorização; executar workflow na master. Publicar somente o artefato validado; nunca fazer deploy de banco, rules ou aplicação.
6. O smoke compara o HTML e sitemap servidos com o artefato validado; confirmar também domínio, HTTP, canonical e navegação após migração. Rollback por release anterior no Firebase Hosting.

## Conteúdo editorial futuro
Firestore e Storage separados; build autenticado lê apenas artigos publicados. Sem SDK Firebase no browser público. Disparo editorial autenticado e controlado a implementar quando houver CMS.
