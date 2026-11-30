import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  site: 'https://roteiva.com',
  output: 'static',
  trailingSlash: 'always',
  build: { inlineStylesheets: 'always' },
  integrations: [sitemap({filter:page=>!['/planos/','/blog/'].includes(new URL(page).pathname)})],
  vite: { plugins: [tailwindcss()] },
});
