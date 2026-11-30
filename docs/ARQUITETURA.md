# Arquitetura e decisões técnicas — Roteiva Site

Status: direção aprovada pelo proprietário; fundação em implementação. Documento vivo, versionado e fonte de verdade para humanos e agentes. Atualizar este arquivo em toda mudança arquitetural relevante, registrando motivo, impacto e alternativas. Não confundir decisões com resultados de testes.

## Objetivo e escopo
Site institucional e comercial independente da aplicação Roteiva, no domínio https://roteiva.com, com identidade original, experiência audiovisual premium inspirada na Apple, Linear, Stripe e Frame.io. Priorizar conversão, clareza, SEO, acessibilidade, segurança, performance real e manutenção. Não copiar marcas ou inventar funcionalidades, preços, clientes ou depoimentos. Usar interfaces reais anonimizadas ou dados sintéticos.

## ADR-001 — arquitetura
Astro SSG + TypeScript estrito + Vite + pnpm + Node LTS. HTML semântico pré-renderizado, progressive enhancement e JS mínimo; ilhas ou módulos TS isolados apenas para interatividade. CSS nativo, Tailwind via Vite, tokens CSS, Grid, container queries, clamp, fontes locais variáveis WOFF2 e Lucide quando necessário. Não incluir React, Angular, Nx, Module Federation, Next ou outro framework sem justificativa. Priorizar transições nativas; ClientRouter apenas se houver benefício demonstrado. Componentes Astro de layout, SEO, navegação, botões, mídia, cards, motion e conteúdo; design system próprio alinhado à marca.

## ADR-002 — direção de arte e motion
Narrativa sugerida: impacto e proposta de valor; organização de projetos/clientes; revisão de vídeo e feedback temporal; aprovação e entrega; ecossistema; conversão. Direção cinematográfica, luz, perspectiva, hierarquia, espaços generosos, tipografia e composição responsiva. Não sacrificar texto ou CTA por efeito.
Hierarquia de escolha: CSS/WAAPI e CSS 3D primeiro; GSAP + ScrollTrigger para coreografia complexa; Three.js vanilla/WebGL 2 para cenas realmente tridimensionais; Canvas 2D com sequências pré-renderizadas ou vídeo para cenas cinematográficas. SplitText, Flip, MorphSVG, DrawSVG e outros apenas conforme necessidade/licença. Lenis/ScrollSmoother opcionais mediante teste; scroll nativo por padrão. WebGPU/TSL experimental; não requisito. Sem duplicar bibliotecas de animação.
Motion Lab antes da homepage definitiva: comparar CSS 3D, WebGL e sequências em aparelhos reais; medir CPU/GPU, frames, memória, transferência, bateria, comportamento Safari e toque. Usar Blender para produção, glTF Transform, Meshopt ou Draco, KTX2/Basis, HDRI/PBR quando justificado; FFmpeg, Sharp/astro:assets, SVGO, FontTools conforme necessidade.
Adaptar composição, câmera, texturas, DPR e efeitos, não apenas escala. Poster estático imediatamente disponível; carregar runtime e assets por demanda, sem competir com LCP; interromper fora da viewport/aba oculta; render sob demanda; liberar geometria, textura, listeners, timelines e frames; tratar perda de contexto; limitar contextos WebGL e cache de frames. Não depender de detecção exclusiva de largura de tela. Respeitar prefers-reduced-motion, oferecer experiência estática completa, sem scroll hijacking. Objetivo 60 FPS em aparelhos de referência; 120 FPS apenas quando suportado, nunca garantia.

## ADR-003 — SEO e conteúdo
HTML indexável com conteúdo fora de canvas; título, descrição, canonical, Open Graph, Twitter Card, lang pt-BR, headings, links rastreáveis, status HTTP reais, sitemap, robots, RSS quando houver artigos; hreflang só quando houver traduções reais. SEO.astro central, dados estruturados JSON-LD coerentes com conteúdo: Organization, WebSite, SoftwareApplication, BreadcrumbList, BlogPosting/Article, VideoObject e Person quando aplicáveis. Nunca fabricar avaliações ou prometer rich results. FAQ não implica rich snippet; llms.txt opcional, não fator de ranking comprovado. Conteúdo original, autoria, fontes, revisão, intenção de busca e links internos; SEO/AEO/GEO com clareza. Search Console, PageSpeed Insights e dados reais após lançamento.
Arquitetura candidata (validar produto e pesquisa de palavras-chave): /funcionalidades/{gestao-de-projetos,gestao-de-clientes,revisao-de-videos,aprovacao-de-videos,compartilhamento-de-arquivos}/; /para/{videomakers,produtoras-audiovisuais,editores-de-video,agencias}/; /recursos/, /blog/[slug]/, /planos/, /sobre/, /contato/, /suporte/, /privacidade/, /termos/. Não criar páginas vazias ou duplicadas só para SEO. Preservar URLs relevantes e planejar redirects na migração.

## ADR-004 — qualidade e acessibilidade
WCAG 2.2 AA, mais critérios de movimento quando aplicáveis. Teclado, foco visível, contraste, zoom, toque, semântica, leitores de tela, alternativas para canvas/vídeo, legendas, pausa de movimento, formulários acessíveis. Testar sem JS e com movimento reduzido. Auditar de 320px a 4K, orientação, Safari/iOS e Android reais, Chromium/Firefox/WebKit; automação não comprova conformidade integral.
Metas internas (não medições nem garantias): Lighthouse mobile Performance 95–100, A11y/SEO/Best Practices 100; campo p75 LCP <=1,5s, INP <=100ms, CLS <=0,02; limites bons oficiais 2,5s/200ms/0,1. TBT laboratório <=100ms. Orçamentos iniciais comprimidos: HTML 40KB, CSS 30KB, JS crítico 60KB (blog 20KB), hero mobile 200KB/desktop 350KB, fontes 100KB, transferência crítica mobile 500KB; terceiros bloqueantes zero. Assets tardios têm budgets próprios. Medir laboratório e campo separadamente; validar regressões e ajustar orçamentos com evidências.
CI enxuta: instalação determinística/cache, astro check, build estático e smoke/budget essencial; evitar matrizes e testes redundantes. Vitest apenas lógica relevante; Playwright/axe para fluxos reais; Lighthouse CI em páginas representativas quando existir experiência final, Unlighthouse e WebPageTest sob demanda antes de releases relevantes. Não instalar ferramentas sem uso. Testes de regressão visual quando componentes reais existirem. Não transformar auditorias pesadas em custo de toda alteração.

## ADR-005 — Firebase e publicação
Repositório EwertonMendes/roteiva-site separado da aplicação. Apenas PROD, sem DEV. O proprietário confirmou em 29/11/2026 que o site terá projeto Firebase e Firestore próprios, isolados do app. Projeto: `roteiva-site-inst-prod` (número `172420143986`); Hosting site: `roteiva-site-inst-prod`; URL padrão `https://roteiva-site-inst-prod.web.app`. O projeto `roteiva-web-prod` e o Hosting site `roteiva-site-prod` pertencem à aplicação/infraestrutura existente e não são usados pelo novo site.

`roteiva.com` e `www` foram migrados para o Hosting `roteiva-site-inst-prod`; `www` redireciona para a raiz. Certificados, posse do domínio e conteúdo estão ativos e verificados. `app.roteiva.com` continua no Hosting da aplicação e `api.roteiva.com` no Worker; email e demais registros foram preservados. O domínio canônico permanece `https://roteiva.com`.

Firestore padrão, Native/Standard, região `southamerica-east1` (São Paulo), plano Firebase Spark sem faturamento vinculado; proteção contra exclusão habilitada. Regras estão versionadas em `firestore.rules` e negam toda leitura/escrita de clientes. O banco é exclusivo do projeto do site e não contém coleções ou conteúdo fictício. A identidade `roteiva-site-firestore-reader` tem somente `roles/datastore.viewer` e é separada da identidade de deploy. O acesso editorial futuro será server-side no build com ADC/WIF e `firebase-admin`; nenhum SDK ou credencial vai ao navegador. A homepage atual não consulta o Firestore. Não adicionar leitura ao build de CI até existir um caso editorial real. Auth e Storage ficam para o painel editorial, quando houver requisitos.

GitHub Actions é o único caminho de build/publicação. O workflow publica apenas o target `hosting:website` e o artefato validado; não implanta regras, banco nem outros produtos. Workload Identity Federation usa o pool `github-actions`, provider `github`, branch `master`, environment `production` e IDs do repositório/proprietário restritos. O access token OAuth da identidade WIF tem curta duração e é usado somente pelo Firebase CLI durante o deploy; nenhum token permanente é armazenado. WIF, emissão do token e publicação no Hosting foram validados no primeiro deploy. Identidades separadas: `roteiva-site-deploy` para Hosting e `roteiva-site-firestore-reader` para futuras leituras no build. Nenhum secret foi criado. O environment `production` permite somente `master`; as variáveis estão descritas em `docs/PUBLICACAO.md`. Rollback por versão anterior do Hosting. Não fazer deploy local.

## ADR-006 — skills e governança
Direção de arte, Astro, SEO técnico/editorial, performance, motion cinematográfico, Three.js, motion responsivo, image sequences, assets, acessibilidade, design system, conversão, Firebase CMS, QA e segurança de deploy são competências a versionar conforme implementação. Referências externas a revisar antes de incorporar: Anthropic frontend-design, Vercel web-design-guidelines, Chrome DevTools MCP. AGENTS.md aponta para este documento; agentes devem justificar novas dependências e nunca afirmar resultados sem evidência.
Etapas: fundação; pesquisa de mercado/SEO; direção de arte; Motion Lab; protótipo desktop/mobile; implementação; blog/painel; homologação; lançamento e acompanhamento. Não confundir scaffold com site final.

## Referências
- https://docs.astro.build/en/concepts/islands/
- https://docs.astro.build/en/guides/content-collections/
- https://docs.astro.build/en/guides/deploy/firebase/
- https://gsap.com/docs/v3/Plugins/ScrollTrigger/
- https://threejs.org/manual/en/cleanup.html
- https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices
- https://gltf-transform.dev/
- https://web.dev/articles/vitals
- https://developers.google.com/search/docs
- https://www.w3.org/TR/WCAG22/
- https://firebase.google.com/docs/hosting
- https://firebase.google.com/docs/cli
- https://github.com/google-github-actions/auth
- https://github.com/GoogleChrome/lighthouse-ci
- https://unlighthouse.dev/

## ADR-007 — Filme interativo contínuo
Aprovado pelo proprietário: uma única timeline de scroll, canvas 3D persistente e câmera contínua, notebook articulado como protagonista, aproximação da interface, revisão e aprovação, afastamento revelando outros dispositivos. Não usar seções sticky independentes como substituto da continuidade. HTML semântico e fallback CSS/estático; motion isolado e carregado depois do primeiro paint. Prova de conceito inicialmente com modelos procedurais e texturas mockadas. Budget de JS crítico <=60 KiB gzip, total da prova de conceito <=450 KiB gzip incluindo módulos tardios. Ver detalhes em [CINEMATIC-FILM.md](CINEMATIC-FILM.md) e 35 skills em [SKILLS.md](SKILLS.md). A publicação inicial do filme é autorizada; não confundir com homepage final.

## ADR-008 — Caminho crítico da experiência cinematográfica
A geometria sticky é escolhida antes do primeiro paint por um script inline mínimo, respeitando movimento reduzido e fallback sem JS. Posters WebP renderizados da cena Tevy real permanecem independentes do WebGL. O motor é preparado sob demanda durante scroll, sem timeout que force trabalho crítico; a timeline usa um único controlador nativo com suavização. Notebook, revisão e tablet são carregados por capítulo. Modelos originais Tevy continuam intactos até haver comparação visual de derivados. Cache curto revalidável para assets públicos sem hash; versões com hash Git de conteúdo e decodificadores com versão exata do Three.js usam immutable. Ver [PERFORMANCE.md](PERFORMANCE.md).

## ADR-009 — Filme cinematográfico pré-renderizado
Substitui o WebGL no cliente: a timeline é determinística e o visitante não manipula câmera livremente. Three.js fica exclusivamente na produção offline; Canvas 2D reproduz 151 poses reais, com duas composições (desktop e retrato mobile), uma sequência leve e detalhe de alta resolução solicitado por região do scroll. O primeiro atlas tem prioridade e os próximos leves são preparados imediatamente, sem depender do primeiro scroll. Atlas de alta resolução têm cache limitado a dois; nenhum GLB, WASM ou shader no navegador. O frame inicial é exportado diretamente do buffer transparente da cena, nunca por screenshot do DOM. A geometria do texto permanece estável e independente. A CI exige scroll imediato, avanço/reversão, ausência de WebGL, fallback e Lighthouse. A fluidez em hardware real e a apreciação estética continuam sujeitas à homologação visual.
