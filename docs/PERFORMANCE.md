# Performance do Roteiva Site

Baseline de 29/11/2026: capturas PSI com cerca de 45 em performance, SEO e acessibilidade 100. Logs do build e4e18e3: CSS 5.470 B gzip, JS inicial 1.666 B, JS total 230.974 B; GLB desktop 4.559.512 B, mobile 1.138.300 B. Capturas não substituem relatório Lighthouse JSON.

## Implementação
- Geometria do scroll definida antes de pintar; fallback sem JS e movimento reduzido.
- Inicialização progressiva, modelos por capítulo, texturas secundárias tardias, compilação assíncrona, DPR e LOD adaptativos; um controlador nativo de scroll.
- Cache revalidável para assets sem hash. Não usar immutable nesses nomes.
- Limites CSS 15 KiB e JS crítico 10 KiB gzip. Relatórios reais de navegador separados dos budgets de build.

## Validação
Meta: 100 em cada categoria; mínimos de release Performance desktop 98, mobile 95; acessibilidade, boas práticas e SEO da homepage 100; CLS <=0,02 e TBT <=100 ms. Medições de laboratório variam; não equivalem aos Core Web Vitals de campo. Auditar experiência inteira, inclusive movimento reduzido, sem WebGL, teclado e scroll rápido. Não detectar Lighthouse no código de produção.

## Pendências a avaliar com evidências
Poster pré-renderizado dos modelos reais, derivados GLB menores e iluminação pré-calculada exigem validação visual contra a composição aprovada. Modelos originais e suas somas SHA-256 permanecem preservados. Não declarar ganho de score, peso de GLB ou fluidez sem medições.
