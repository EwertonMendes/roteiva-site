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
- `PRODUCTION_DEPLOY_ENABLED=true`; `PRODUCTION_DOMAIN_READY=false` enquanto `roteiva.com` permanecer no Hosting anterior.
- WIF foi validado. O workflow troca OIDC por access token OAuth de curta duração e entrega-o ao Firebase CLI somente no passo de publicação. Não há chave JSON nem secret persistente.
- O domínio ainda está ligado ao Hosting provisório: projeto `roteiva-web-prod`, site `roteiva-site-prod`. `app.roteiva.com` aponta para o Hosting da aplicação (`roteiva-web-prod`) e `api.roteiva.com` continua no Worker `roteiva-api-prod`. Os registros de email e verificação não devem ser alterados.

## Workflow

`.github/workflows/site.yml` valida, compila e empacota o artefato uma única vez. No deploy, autentica por OIDC/WIF, baixa esse artefato e publica exclusivamente `hosting:website`. O target é vinculado ao `FIREBASE_HOSTING_SITE_ID` em tempo de execução; não executar `firebase deploy` sem `--only hosting:website`. O smoke compara homepage e sitemap servidos com o artefato. Após a migração, `PRODUCTION_DOMAIN_READY=true` também valida `https://roteiva.com`.

Novas publicações na `master` são feitas automaticamente depois da CI aprovada, pois `PRODUCTION_DEPLOY_ENABLED=true`. Não publique localmente. O primeiro deploy foi confirmado em `https://roteiva-site-inst-prod.web.app`; a troca de DNS continua desligada enquanto a fundação não for o site público pronto.

## Domínio e rollback

Não altere DNS até a publicação `web.app` ser validada. O DNS Cloudflare observado em 29/11/2026 tem `roteiva.com` A `199.36.158.100` (DNS Only), `www` CNAME `roteiva-site-prod.web.app` (DNS Only), `app` CNAME `roteiva-web-prod.web.app` (DNS Only) e `api` como Worker. `www` está conectado ao Firebase como redirecionamento para `roteiva.com`. O Hosting antigo lista `roteiva.com` e `www.roteiva.com` como conectados. Registros MX, SPF, DKIM, DMARC, verificações e Worker devem permanecer intactos.

Na migração, registre novamente valores DNS/TTL imediatamente antes da troca. Use a migração de domínio recomendada pelo Firebase para o domínio já conectado a outro projeto e aplique somente os registros devolvidos pelo console, inicialmente DNS Only. Confirme certificado, HTTPS, canonical, sitemap, robots, 404 e CTA. Só então defina `PRODUCTION_DOMAIN_READY=true`. Para rollback, restaure os registros raiz/www anteriores e/ou reative a versão Hosting anterior; nunca altere `app.roteiva.com` ou `api.roteiva.com`.

## Integração editorial futura

O Firestore é exclusivo do projeto `roteiva-site-inst-prod`; regras públicas negam tudo. Para o blog, adicionar `firebase-admin` apenas no lado servidor/build, inicializado por ADC ou pela WIF da identidade `roteiva-site-firestore-reader`. Consultar somente conteúdo publicado, validar schema e sanitizar rich text. Não enviar SDK, credenciais ou consultas do Firestore ao navegador. Não executar leituras de banco em cada CI até o CMS ser implementado. Não implantar `firestore.rules` no workflow de Hosting.

## Histórico de publicação

A primeira publicação foi concluída no commit `780cc92` ([workflow run](https://github.com/EwertonMendes/roteiva-site/actions/runs/46224046260)); os jobs de validação e Hosting passaram, incluindo smoke comparando homepage e sitemap servidos com o artefato validado. A checagem HTTP independente retornou 200 para homepage, sitemap e robots; a homepage tem canonical e título esperados. A URL `web.app` serve a fundação do site; o domínio público continua no Hosting antigo até o conteúdo estar pronto para lançamento.
