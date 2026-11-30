# Publicação — PROD

## Estado atual (29/11/2026)

- Projeto Firebase exclusivo do site: `roteiva-site-inst-prod` (número `172420143986`, Spark; sem faturamento vinculado).
- O ID inicialmente sugerido `roteiva-site-prod` já identifica o antigo Hosting dentro do projeto da aplicação; por isso o projeto Firebase novo recebeu ID próprio `roteiva-site-inst-prod`.
- Hosting site: `roteiva-site-inst-prod`; URL: `https://roteiva-site-inst-prod.web.app`.
- Firestore: Native/Standard, banco `(default)`, `southamerica-east1` (São Paulo), free tier e proteção contra exclusão ativos. Regras `firestore.rules` publicadas e negam acesso público. Consulta autenticada limitada retornou zero documentos.
- GitHub Environment `production`: criado, branch permitida `master`, sem reviewers configurados.
- Workload Identity Federation: pool `github-actions`, provider `github`. Condição exige repositório `1476205677`, proprietário `33728924`, `refs/heads/master`, environment `production`.
- Service account de deploy: `roteiva-site-deploy@roteiva-site-inst-prod.iam.gserviceaccount.com`; papéis `roles/firebasehosting.admin` e `roles/serviceusage.apiKeysViewer` apenas no projeto isolado.
- Service account de leitura futura: `roteiva-site-firestore-reader@roteiva-site-inst-prod.iam.gserviceaccount.com`; `roles/datastore.viewer` apenas no projeto isolado. Separada da identidade de deploy.
- Variáveis do repositório configuradas: `FIREBASE_PROJECT_ID`, `FIREBASE_HOSTING_SITE_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `PRODUCTION_DEPLOY_ENABLED`, `PRODUCTION_DOMAIN_READY`. Nenhum GitHub Secret criado.
- `PRODUCTION_DEPLOY_ENABLED=true`; `PRODUCTION_DOMAIN_READY=true`. Deploys na `master` validam também o domínio canônico.
- WIF foi validado. O workflow troca OIDC por access token OAuth de curta duração e entrega-o ao Firebase CLI somente no passo de publicação. Não há chave JSON nem secret persistente.
- `roteiva.com` e `www` estão no novo projeto: raiz A `199.36.158.100` (DNS Only), TXT `hosting-site=roteiva-site-inst-prod`; `www` CNAME `roteiva-site-inst-prod.web.app` (DNS Only) e redireciona para a raiz. `app.roteiva.com` continua no Hosting da aplicação (`roteiva-web-prod`) e `api.roteiva.com` no Worker `roteiva-api-prod`. MX, SPF, DKIM e demais verificações foram preservados.

## Workflow

`.github/workflows/site.yml` valida, compila e empacota o artefato uma única vez. No deploy, autentica por OIDC/WIF, baixa esse artefato e publica exclusivamente `hosting:website`. O target é vinculado ao `FIREBASE_HOSTING_SITE_ID` em tempo de execução; não executar `firebase deploy` sem `--only hosting:website`. O smoke compara homepage e sitemap servidos com o artefato. Após a migração, `PRODUCTION_DOMAIN_READY=true` também valida `https://roteiva.com`.

Novas publicações na `master` são feitas automaticamente depois da CI aprovada, pois `PRODUCTION_DEPLOY_ENABLED=true`. O job de deploy compara homepage e sitemap nos endereços `web.app` e `https://roteiva.com`, pois `PRODUCTION_DOMAIN_READY=true`. Não publique localmente.

## Domínio e rollback

Migração concluída em 29/11/2026 usando o fluxo avançado do Firebase. A raiz mantém A `199.36.158.100` (DNS Only); o TXT de posse foi atualizado para `hosting-site=roteiva-site-inst-prod`. `www` CNAME agora aponta para `roteiva-site-inst-prod.web.app` (DNS Only) e redireciona para `roteiva.com`. `app` CNAME `roteiva-web-prod.web.app`, Worker `api`, MX, SPF, DKIM e outros TXT foram mantidos. O Firebase mostra `HOST_ACTIVE`, `OWNERSHIP_ACTIVE` e `CERT_ACTIVE` nos dois domínios.

Para rollback, restaure o TXT de posse `hosting-site=roteiva-site-prod` e o CNAME `www` para `roteiva-site-prod.web.app`; mantenha `app.roteiva.com`, `api.roteiva.com`, email e demais TXT intactos. A posse do domínio no Firebase precisará ser transferida de volta pelo console.

## Integração editorial futura

O Firestore é exclusivo do projeto `roteiva-site-inst-prod`; regras públicas negam tudo. Para o blog, adicionar `firebase-admin` apenas no lado servidor/build, inicializado por ADC ou pela WIF da identidade `roteiva-site-firestore-reader`. Consultar somente conteúdo publicado, validar schema e sanitizar rich text. Não enviar SDK, credenciais ou consultas do Firestore ao navegador. Não executar leituras de banco em cada CI até o CMS ser implementado. Não implantar `firestore.rules` no workflow de Hosting.

## Histórico de publicação

A primeira publicação foi concluída no commit `780cc92` ([workflow run](https://github.com/EwertonMendes/roteiva-site/actions/runs/46224046260)); os jobs de validação e Hosting passaram, incluindo smoke comparando homepage e sitemap servidos com o artefato validado. Após a migração, a checagem HTTP retornou 200 para homepage, sitemap e robots, 404 para rota inexistente e 301 de `www` para a raiz; o HTTPS está ativo e o canonical aponta para `https://roteiva.com/`.

A auditoria de performance usa a prévia local do artefato da CI, sem criar DEV permanente. Os relatórios ficam como artefatos da execução. O deploy continua restrito ao Firebase Hosting do site.
