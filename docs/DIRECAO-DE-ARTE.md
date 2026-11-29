# Direção de arte — estudo 01: Do primeiro frame à entrega

Status: proposta para revisão do proprietário; não aprovada para implementação ou publicação. Branch design/direcao-cinematografica. Não alterar master, Firebase ou infraestrutura durante o estudo.

## Fonte da identidade
Inspeção somente leitura de roteiva-web@8c789580629cb60b6fce01042a25002733b276ca:
- src/refined-theme.css: claro paper #f5f5f5, ink #191919, muted #757575, accent #202020, on-accent #fff; escuro paper #101010, ink #f1f1f1, muted #999, accent #f2f2f2, on-accent #161616. Cards translúcidos, bordas sutis, painéis 24px, sombras discretas.
- src/typography.css: Ubuntu local, pesos 300/400/500/700, escala rem. Site deve usar a mesma família, com escala editorial fluida maior e WOFF2 otimizado/licença respeitada.
- src/features/ui/BrandLogo.tsx: wordmarks oficiais branco/preto em public/brand/roteiva-wordmark-{white,black}.svg. Usar os ativos oficiais na implementação (não recriar o símbolo). Confirmar otimização dos SVGs com raster incorporado.
- storybook/Tokens.stories.tsx, storybook/AppButton.stories.tsx e src/features/ui/AppButton.tsx: variantes primary, secondary, ghost, danger; tamanhos sm/md/lg e estados de carregamento/desabilitado. Reproduzir linguagem visual em Astro sem importar React.
- src/features/ui/project-status.ts: Em produção #349af4, Em aprovação #f6bd4f, Ajustes pedidos #ae77f1, Aprovado #38cc74. Preservar cores e rótulos, usar contraste acessível.
- src/features/projects/ProjectsView.tsx, src/features/reviews/ReviewPortal.tsx, src/features/reviews/ReviewOwnerWorkspace.tsx: cards de projetos com capa, filtros, cliente, status; revisão com player, arquivos, comentários gerais/temporais, decisão, escolha de materiais quando exigida, histórico. Usar dados sintéticos e confirmar fidelidade com Storybook/screenshots antes do site final.

## Conceito criativo
Monocromático editorial + cinematografia. Referências: https://www.apple.com/macbook-pro/ (hierarquia, composição, produto em destaque); https://frame.io/ (demonstração do fluxo criativo, arquivos, revisão e feedback). Não copiar layouts, imagens ou marca. Roteiva é protagonista, não um genérico SaaS. Cor vem do conteúdo audiovisual e de estados semânticos; sem gradiente neon, excesso de glass, partículas ou ícones decorativos gratuitos.
Fundos pretos e off-white alternados; luz difusa neutra, reflexos discretos, composição de estúdio, superfícies reais da aplicação. Títulos grandes e poucos, espaço negativo generoso, CTAs monocromáticos arredondados seguindo AppButton. Usar Lucide coerente com app. Não inventar preços, recursos, números ou depoimentos.

## Mockups conceituais propostos
1. Homepage: hero escuro com headline “Da primeira ideia à entrega final.”, descrição objetiva de gestão audiovisual, CTA; interface de projetos em perspectiva, cartões com frames coloridos e indicação de aprovação. Capítulos: organização em fundo claro; revisão em fundo escuro com player e comentário contextual; ecossistema em grid de cards; fechamento “Você cria. O Roteiva organiza.”
2. Página de revisão/aprovação: hero focado em feedback preciso, demonstração ampliada do player, thumbnails e comentários temporais/gerais; sequência compartilhar → colaborar → escolher quando necessário → decidir. CTAs reais para app.roteiva.com.
3. Blog: “Ideias em foco”, fundo claro editorial, imagens de produção, categorias e cartões com pautas propostas (não artigos publicados).
4. Próxima rodada: planos, páginas por público, artigo individual e demais funcionalidades após aprovação do conceito e levantamento de conteúdo real.

## Linguagem de movimento
Hero: entrada leve, perspectiva e separação de camadas com CSS 3D; câmera aproxima-se sem encobrir CTA; scroll nativo. Organização: cards se alinham; revisão: destacar o timecode e comentário, sem simular reprodução real como obrigação. Aprovação: confirmação visual breve. Seções restantes: microinterações contidas. Escolher CSS primeiro; GSAP/Three.js apenas quando experimento comprovar valor. Mobile: composição própria frontal, sem depender de hover/pin, manter texto legível; reduced motion estático. Medir em aparelhos reais antes de prometer FPS.
## Limites do estudo
Protótipo HTML navegável entregue separadamente na conversa, com representação tipográfica provisória do logo, fonte fallback quando Ubuntu não disponível, interfaces simplificadas e cenas vetoriais originais como placeholders. Não é código de produção nem captura real do app; não comprova Lighthouse, WCAG ou FPS. Nenhuma alteração na aplicação principal, deploy ou merge.
