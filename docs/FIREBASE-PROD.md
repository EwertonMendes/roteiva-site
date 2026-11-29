# Firebase PROD — Roteiva Site

## Recursos isolados provisionados

- Projeto Google Cloud/Firebase: `roteiva-site-inst-prod` (número `172420143986`, display name `Roteiva Site`). Projeto Spark; cobrança desativada. O ID `roteiva-site-prod` já é um site Hosting dentro do projeto da aplicação, então o novo projeto usa um ID distinto.
- Firebase Hosting default site: `roteiva-site-inst-prod`; URL `https://roteiva-site-inst-prod.web.app`. A URL já existe; a fundação do repositório ainda não foi publicada nela.
- Firestore `(default)`: Native/Standard em `southamerica-east1` (São Paulo), free tier ativo, delete protection ativa. Consulta autenticada de leitura em `posts` executada com limite 1; retornou zero documentos.
- Regras `firestore.rules` publicadas por Firebase Rules API: `allow read, write: if false` para todos os documentos. O workflow de publicação continua limitado a Hosting e não implanta regras.
- APIs habilitadas para o escopo: Firebase Management, Firebase Hosting, Cloud Firestore, Firebase Rules e IAM Service Account Credentials (necessária para emitir access tokens temporários WIF). Google Analytics, Authentication, Storage, Functions, Cloud Run e App Hosting não foram habilitados.

## Isolamento da aplicação

`roteiva-web-prod` é o projeto Firebase da aplicação e contém o Hosting site `roteiva-web-prod` e o antigo site institucional `roteiva-site-prod`. O projeto novo `roteiva-site-inst-prod` e seu banco Firestore são separados. Não reutilizar service accounts, regras, dados, secrets ou variáveis do app. A configuração atual de `roteiva.com` ainda aponta para o site antigo e não foi alterada.

## GitHub Actions e WIF

- Repositório: `EwertonMendes/roteiva-site` (ID `1476205677`); owner ID `33728924`.
- Pool: `github-actions`; provider OIDC: `github` (`https://token.actions.githubusercontent.com`). Mapeia `google.subject`, `attribute.repository_id` e `attribute.repository_owner_id`.
- Condição do provider exige repositório `1476205677`, owner `33728924`, `refs/heads/master` e environment `production`.
- Environment `production` permite somente `master`. Nenhum reviewer está configurado.
- Deploy SA `roteiva-site-deploy@roteiva-site-inst-prod.iam.gserviceaccount.com`: `roles/firebasehosting.admin` + `roles/serviceusage.apiKeysViewer` no projeto do site e `roles/iam.workloadIdentityUser` apenas para o principal desse repositório.
- Read SA `roteiva-site-firestore-reader@roteiva-site-inst-prod.iam.gserviceaccount.com`: `roles/datastore.viewer` no projeto do site e `roles/iam.workloadIdentityUser` para o mesmo principal do repositório. Usar apenas em futuros builds que realmente consultem conteúdo.
- Variables: `FIREBASE_PROJECT_ID`, `FIREBASE_HOSTING_SITE_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `PRODUCTION_DEPLOY_ENABLED`, `PRODUCTION_DOMAIN_READY`. Valores atuais: `PRODUCTION_DEPLOY_ENABLED=true` e `PRODUCTION_DOMAIN_READY=false`. Não há secrets.
- Não existem chaves JSON nem secrets de autenticação persistentes. O job troca OIDC por um access token OAuth de curta duração da service account e o entrega ao Firebase CLI apenas durante a publicação. O workflow publica somente `hosting:website`.

## Localização e uso futuro do Firestore

A região `southamerica-east1` foi escolhida para reduzir latência ao público brasileiro; a localização é imutável após criação. Use o Firebase Admin SDK apenas no build/server, com ADC/WIF, e mantenha o módulo fora de código importado pelo browser. O banco está vazio e protegido por regras deny-by-default. A homepage não depende dele. O CMS deverá validar e sanitizar conteúdo, ler somente posts publicados e gerar HTML estático sem consultas por visita.

## Estado pendente

1. A publicação inicial no Hosting isolado concluiu. A validação independente de homepage, sitemap e robots está registrada em `docs/PUBLICACAO.md`.
2. Migrar `roteiva.com` e `www` do Hosting antigo para o site novo somente depois de confirmar que a fundação está pronta para ser o site público. Preservar `app`, `api`, Worker, MX, SPF, DKIM, DMARC e demais verificações; configurar `PRODUCTION_DOMAIN_READY=true` somente após HTTPS e smoke tests no domínio.
