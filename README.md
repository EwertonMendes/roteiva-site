# Roteiva Site

Site institucional independente do Roteiva, em Astro SSG. Domínio final: https://roteiva.com.

- [Decisões técnicas](docs/ARQUITETURA.md)
- [Operação e publicação](docs/PUBLICACAO.md)
- [Orientações para agentes](AGENTS.md)
- [Catálogo de skills](docs/SKILLS.md)
- [Pesquisa inicial de mercado e SEO](docs/PESQUISA-MERCADO-SEO.md)
- [Checklist Firebase PROD](docs/FIREBASE-PROD.md)

## Desenvolvimento
Node 24 LTS e pnpm 10 (versão em package.json).
```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
pnpm check
pnpm build
pnpm verify
```

A fundação não representa o design final. Publicação exclusivamente via GitHub Actions; sem DEV ou deploy local. O site atual permanece até a liberação da primeira versão.
