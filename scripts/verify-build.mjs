import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';

const html = await readFile('dist/index.html', 'utf8');
assert.match(html, /<html[^>]*lang="pt-BR"/);
assert.match(html, /<h1(?:\s|>)/);
assert.match(html, /<title>[^<]+<\/title>/);
assert.match(html, /<meta[^>]*name="description"[^>]*content="[^"]+"/);
assert.match(html, /<link[^>]*rel="canonical"[^>]*href="https:\/\/roteiva\.com\/?"/);
assert.match(html, /https:\/\/app\.roteiva\.com\//);
assert.ok(gzipSync(html).length <= 40 * 1024, 'HTML inicial excedeu 40 KiB gzip');
const assets = await readdir('dist/_astro').catch(error => { if (error.code === 'ENOENT') return []; throw error; });
for (const [suffix, budget] of [['.css', 30], ['.js', 60]]) {
  let bytes = 0;
  for (const file of assets.filter(file => file.endsWith(suffix))) bytes += gzipSync(await readFile('dist/_astro/' + file)).length;
  // Scaffold: todos os bundles são críticos. Separar budgets por rota quando houver motion lazy.
  assert.ok(bytes <= budget * 1024, suffix + ' excedeu orçamento inicial de ' + budget + ' KiB gzip');
}
assert.match(await readFile('dist/404.html', 'utf8'), /noindex/);
assert.match(await readFile('dist/robots.txt', 'utf8'), /https:\/\/roteiva\.com\/sitemap-index\.xml/);
assert.match(await readFile('dist/sitemap-index.xml', 'utf8'), /sitemap-0\.xml/);
assert.match(await readFile('dist/sitemap-0.xml', 'utf8'), /<loc>https:\/\/roteiva\.com\//);
console.log('Build estático, SEO essencial e orçamento inicial verificados.');
