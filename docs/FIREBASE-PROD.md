# Checklist de ativação Firebase — PROD

Status: planejamento; nenhum recurso remoto criado nesta etapa. Projeto candidato roteiva-site-prod (disponibilidade não confirmada). Não usar o Firebase da aplicação, nem alterar DNS ou habilitar cobrança por antecipação.

## Bootstrap administrativo único
- No console Firebase, criar projeto separado para o site (ou confirmar projeto existente exclusivo). Escolher ID disponível, registrar número do projeto, confirmar plano e Hosting site ID. Não habilitar Analytics ou serviços pagos por padrão.
- Habilitar Hosting e APIs necessárias no projeto correto. Criar service account dedicada ao deploy; sem chave JSON. Firebase documenta roles/firebasehosting.admin e roles/serviceusage.apiKeysViewer para uso da CLI; verificar permissões mínimas no projeto isolado e não conceder Editor/Owner à identidade de CI.
- Criar pool e provider OIDC do GitHub, issuer https://token.actions.githubusercontent.com. Mapear google.subject=assertion.sub, attribute.repository_id=assertion.repository_id, attribute.repository_owner_id=assertion.repository_owner_id.
- Restringir condição do provider a assertion.repository_id == '1476205677' && assertion.repository_owner_id == '33728924' && assertion.ref == 'refs/heads/master' && assertion.environment == 'production'. IDs obtidos da API GitHub; conferir novamente antes de aplicar. Vincular apenas principalSet do pool por attribute.repository_id/1476205677 à service account com roles/iam.workloadIdentityUser. Não conceder acesso a todos do pool.
- Configurar GitHub Environment production com branch master e revisão se disponível. Configurar variáveis FIREBASE_PROJECT_ID, FIREBASE_HOSTING_SITE_ID, GCP_WORKLOAD_IDENTITY_PROVIDER (resource name completo projects/NUMERO/locations/global/workloadIdentityPools/POOL/providers/PROVIDER), GCP_SERVICE_ACCOUNT (email da identidade dedicada).
- Manter PRODUCTION_DEPLOY_ENABLED ausente/false; PRODUCTION_DOMAIN_READY ausente/false. Não publicar scaffold. Nenhuma chave permanente.

## Primeira publicação (somente quando aprovada)
- Confirmar projeto e site, CLI pinada e autenticação WIF. Habilitar PRODUCTION_DEPLOY_ENABLED=true; workflow master é o único caminho de publicação. Conferir artefato, logs e smoke web.app. Caso falhe, bloquear próximas publicações e investigar, sem mudar DNS.
- No Firebase Hosting, configurar domínio customizado roteiva.com via migração avançada quando aplicável. Registrar DNS atual, TTL, serviço atual e rollback. Não retirar registros da aplicação, email ou outras verificações. Usar apenas os registros exatos fornecidos pelo console; validar certificado e status Connected.
- Só após domínio confirmado, configurar PRODUCTION_DOMAIN_READY=true e validar smoke do domínio na próxima execução. Verificar página inicial, 404 HTTP, canonical, sitemap e CTA. Rollback para versão anterior no Firebase, ou restaurar DNS anterior se necessário.
- Firestore, Auth e Storage serão configurados quando CMS tiver requisitos concretos; não abrir regras de leitura pública.

## Referências oficiais
https://firebase.google.com/docs/hosting/quickstart
https://firebase.google.com/docs/hosting/custom-domain
https://firebase.google.com/docs/projects/iam/roles-predefined-product
https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines
https://github.com/google-github-actions/auth

Bloqueio atual: acesso administrativo Firebase/GCP e configuração GitHub Environment/variáveis ainda não confirmados. O plugin Firebase para Codex consta instalado, mas não fornece ações de provisionamento nesta sessão. Não reutilizar credenciais ou pipelines da aplicação principal.
