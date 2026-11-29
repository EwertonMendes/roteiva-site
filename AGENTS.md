# Instruções para agentes

Leia docs/ARQUITETURA.md e docs/PUBLICACAO.md antes de editar. São a fonte de verdade da arquitetura.
- Mantenha Astro SSG, TS estrito, HTML semântico e JS mínimo. Motion é progressive enhancement; conteúdo e navegação funcionam sem JS.
- Não acrescente framework ou dependência sem motivação concreta. Use os tokens e componentes existentes; não invente a identidade final antes da direção de arte.
- Valide SEO, performance, acessibilidade e responsividade; não declare testes que não executou.
- Nunca copie dados reais de clientes nem segredos. Repositório público. Não acesse infraestrutura da aplicação principal.
- Somente PROD; não publique localmente. Não habilite a primeira publicação sem autorização do proprietário. Remova workflows temporários depois do uso.
- Execute pnpm check, pnpm build e pnpm verify. Atualize a documentação quando mudar uma decisão.
