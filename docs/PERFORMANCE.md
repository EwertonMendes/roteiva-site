# Performance do Roteiva Site

## Site institucional e blog (ADR-013)

A versão atual usa CSS para os dispositivos e módulos TypeScript para cada interação. As prévias WebP variam conforme a largura e a captura ampliada só é carregada quando solicitada. As três fontes locais são WOFF2 com subconjunto latino e licença Ubuntu. O script de verificação mede até 15 KiB de CSS gzip, 10 KiB de JavaScript gzip e 100 KiB de fontes.

A CI mede a homepage e o blog com Lighthouse, testa os controles em Chromium e publica os relatórios. Os resultados são de laboratório. Acompanhar as métricas de campo após a publicação.

## Histórico do filme interativo

Baseline Lighthouse 12.6 em PROD (run 46343856668): mobile 46/100 performance, TBT 11.715,5 ms, CLS 0,779; desktop 69/100, TBT 4.816,5 ms, CLS 0. Acessibilidade e SEO 100, boas práticas 93. As pontuações variam por execução; não confundir com CrUX.
Primeira versão candidata no preview da CI: performance 100 em ambos os perfis, TBT 0 e CLS 0; acessibilidade/SEO 100, boas práticas 96 (erro de console a diagnosticar). O gate bloqueou publicação. Dados dos relatórios JSON e HTML no artefato da execução.

## Estratégia
- Geometria sticky definida antes de pintar; fallback sem JS e movimento reduzido.
- Posters reais Tevy (cinco capítulos, desktop/mobile, transparência WebP, mesma cena aprovada), renderizados no Chrome a partir do commit e4e18e3. Hero desktop 9.520 B, mobile 3.422 B; outras imagens somente por capítulo.
- WebGL sob demanda quando a pessoa começa a rolar, sem detecção de Lighthouse. Notebook, revisão e tablet separados; compilação assíncrona, DPR/LOD adaptativos, timeline nativa.
- Assets servidos por caminhos contendo hash Git do conteúdo; scripts de build verificam o hash. Decodificadores em diretório imutável da versão exata de Three. Fontes do sistema no site; fontes do gerador de telas não entram no caminho crítico.
- Cache curto revalidável nos originais; immutable nas variantes versionadas. HTML revalidável, CSS pequeno inline.
- Gates Lighthouse e teste de navegação com Playwright em preview local, sem ambiente DEV permanente. Resultados ficam no artefato da CI.

## Metas
100 em cada categoria; mínimo Performance desktop 98, mobile 95; acessibilidade, boas práticas e SEO da homepage 100; CLS <=0,02 e TBT <=100 ms. CSS <=15 KiB e JS inicial <=10 KiB gzip. Modelos Tevy originais mantidos e validados por SHA-256. Redução adicional dos GLB e iluminação pré-calculada dependem de profiling e comparação visual; não comprometemos a composição para cumprir um número de bytes.

## Atualização de assets
Os arquivos em public/cinematic/versioned e public/brand/versioned são cópias com os 12 primeiros caracteres do SHA-1 Git blob no nome. Ao trocar um recurso, gerar nova URL e atualizar src/motion/assets.ts, jamais sobrescrever uma versão immutable. Recriar posters via scripts/generate-cinematic-posters.mjs usando Playwright + Sharp no ambiente de geração, com o commit de referência da cena; não renderizar em todo build. O script foi usado com a cena original; para novas cenas iniciadas sob demanda, primeiro realizar scroll de aproximação ou adaptar o script para aguardar a cena e retornar a p=0.

## Sequência cinematográfica (ADR-009)
O carregamento sob demanda da PR #7 introduziu atraso perceptível no primeiro scroll e artefato branco no poster. O player foi substituído por Canvas 2D, com frames extraídos diretamente do buffer do renderer, sem DOM. A geração offline mantém geometria, iluminação e dados sintéticos, em 151 poses por perfil; atlas leves com amostragem a cada 2 frames e alta qualidade a cada frame. Abertura prioritária, concorrência limitada, cache de dois atlas de alta qualidade, desenho do frame disponível mais próximo e scroll reversível. Em reduced motion/sem JS, poster e conteúdo estático. Não há promessa de animação completa antes de qualquer byte chegar; o atlas inicial é priorizado e a CI testa scroll sem aguardar networkidle.

## Cinematic Reveal (ADR-010)
A PR #8 atingiu 100 no PSI, mas foi rejeitada visualmente por cintilação, linhas e perda de nitidez. Volta ao Three.js com LOD0 em todos os dispositivos compatíveis; Worker/OffscreenCanvas quando disponível, fallback de execução main-thread. Progresso por etapas reais (engine, notebook, tablet, luz, warmup), sem espera artificial; a renderização completa é revelada somente após primeiro frame. Abertura CSS não bloqueia navegação. Budget de JS inicial permanece 10 KiB gzip, total 450 KiB; LCP/TBT/CLS e tempo até cena pronta são medidos separadamente. Gate Lighthouse existente preservado. Sem afirmar FPS ou qualidade em celulares físicos a partir de Chrome simulado.

A primeira auditoria da PR #9 confirmou worker nos dois perfis, Lighthouse 100 nas quatro categorias e TBT 0. Chrome com SwiftShader (renderização por software) e rede simulada de 1 MB/s: cena pronta em 15,46 s desktop e 13,81 s mobile. Saltos de scroll com software GPU levaram 1,1–3,4 s para convergir; não são prova de fluidez em hardware real. Refinamento: downloads de ambos os GLBs sobrepostos com parsing sequencial; DPR é alterado antes de desenhar, sem limpar frame apresentado. Homologar visualmente em GPU real.

## Lens Dive (ADR-011)
A abertura fullscreen é SVG inline/CSS com animações de transform/opacity e máscara circular apenas durante reveal. A CI mantém os limites do Lighthouse e testa máscara, scroll lock, inert, desbloqueio, saída de emergência e redução de movimento. Registrar tempo até `roteiva-site-interactive` além de `roteiva-scene-ready`: o conteúdo pode estar pintado por trás antes de ser utilizável. A cena continua a carregar em paralelo; timeout de 20s e watchdog de 22s evitam prender o visitante. Não garantir 100 ou ausência de impacto no LCP sem nova medição.

### Correção de sincronização Lens Dive
Run 46458769881: Lighthouse mobile 90/TBT 399,5ms na primeira execução, 100/TBT 0 na repetição; desktop 100. O gate falhou em `Lock remains during lens dive` no perfil mobile. O estado `dive` permanecia no DOM após liberar a máscara, e a asserção lia duas condições em chamadas separadas. Correção: encerrar a máscara no animationend real da íris, limpar estado para closed, manter fallback de 2,5s após iniciar dive e watchdog geral de 25s. Teste captura início e fim da animação dentro do navegador e exige scroll lock/inert em ambos, seguida de desbloqueio e cena real disponível. O timeout de preparação de 20s continua inalterado. Gates de performance preservados.

## Through the Lens (ADR-012)
Orçamento máximo de 200 KiB para as duas placas ópticas WebP, verificadas no build e smoke. Sem novas dependências no navegador; CSS/SVG faz uma única abertura de 1,2 s com raio e escala acoplados. Sem fade das placas nem imagens do site, o conteúdo real aparece pela máscara. CI verifica presença dos assets, ausência de botão e barra, máscara compartilhada, lock em ambas as bordas, Escape e fallback. As métricas de Lighthouse continuam separadas do tempo de espera pela cena real.

## Artes dos planos

A rota `/planos/` serve AVIF de 480 ou 686 px de acordo com a largura e densidade da tela, mantendo os WebP de 686 × 390 como fallback. Apenas a arte mensal (seleção inicial) tem prioridade alta. As demais carregam quando aparecem; cada cartão reserva a proporção e mostra uma miniatura embutida até a arte final decodificar, inclusive sem JavaScript. Não há prefetch das opções ocultas.
