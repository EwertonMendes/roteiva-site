import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';

const read = (name) => readFile(new URL(`../dist/${name}`, import.meta.url));
const readHtml = async (name) => (await read(name)).toString('utf8');
const sitemap = await readHtml('sitemap-0.xml');
const blogEntries = await readdir(new URL('../dist/blog/', import.meta.url), { withFileTypes: true });
const articles = blogEntries.filter((entry) => entry.isDirectory()).map((entry) => `blog/${entry.name}/`);
assert.equal(articles.length, 4, 'O blog deve publicar os quatro artigos');
const origin = 'https://roteiva.com';
const inlineScripts = new Set();
const infoRoutes = ['suporte/', 'privacidade/', 'termos/'];

for (const route of ['', 'blog/', ...articles, 'planos/', ...infoRoutes]) {
  const html = await readHtml(route + 'index.html');
  const canonical = origin + '/' + route;
  for (const [, source] of html.matchAll(/<script\b[^>]*>([^]*?)<\/script>/g)) {
    if (source) inlineScripts.add(source);
  }
  assert.match(html, /<html[^>]*lang="pt-BR"/);
  assert.match(html, /<title>[^<]+<\/title>/);
  assert.match(html, /<meta[^>]*name="description"[^>]*content="[^"]+"/);
  assert.equal([...html.matchAll(/<h1(?:\s|>)/g)].length, 1, route);
  assert.ok(html.includes(`rel="canonical" href="${canonical}"`), route);
  const appLinks = html.match(/<a\b[^>]*\bhref="https:\/\/app\.roteiva\.com\/"[^>]*>/g) ?? [];
  assert.ok(appLinks.length, route);
  for (const link of appLinks) {
    assert.match(link, /\btarget="_blank"/, route);
    assert.match(link, /\brel="noopener"/, route);
  }
  assert.ok(gzipSync(html).length <= 40 * 1024, `HTML acima do orçamento: /${route}`);
  assert.ok(sitemap.includes(`<loc>${canonical}</loc>`), route);
  assert.match(html, /"index,follow"/);
  for (const infoRoute of infoRoutes) {
    assert.ok(html.includes('href="/' + infoRoute + '"'), route);
    assert.ok(!html.includes('https://app.roteiva.com/' + infoRoute.slice(0, -1) + '.html'), route);
  }
  if (articles.includes(route)) {
    assert.match(html, /property="og:type" content="article"/);
    assert.match(html, /class="field-notes"/);
  }
}

const support = await readHtml('suporte/index.html');
assert.match(support, /href="mailto:suporte@roteiva\.com"/);
assert.match(support, /href="https:\/\/wa\.me\/5521965679366" target="_blank" rel="noopener noreferrer"/);

const home = await readHtml('index.html');
assert.match(home, /href="\/suporte\/">Falar com o suporte/);
for (const id of ['experiencia', 'plataforma', 'aprovacoes', 'duvidas']) {
  assert.ok(home.includes(`id="${id}"`), id);
}
assert.match(home, /href="\/planos\/"/);
assert.match(home, /href="\/blog\/"/);
assert.match(home, /rel="icon"[^>]+href="\/favicon.svg"/);
assert.match(await readHtml('404.html'), /"noindex,follow"/);
assert.match(await readHtml('robots.txt'), /https:\/\/roteiva\.com\/sitemap-index\.xml/);
assert.match(await readHtml('sitemap-index.xml'), /sitemap-0\.xml/);

const assets = await readdir(new URL('../dist/_astro/', import.meta.url));
const initialScreens = ['calendario', 'financeiro', 'projetos'];
const initialPreviewBytes = async (size) => {
  const previews = await Promise.all(initialScreens.map((screen) => {
    const name = assets.find((asset) => asset.startsWith(screen + '-' + size + '.') && asset.endsWith('.webp'));
    assert.ok(name, 'Miniatura inicial em falta: ' + screen + ' ' + size);
    return read('_astro/' + name);
  }));
  return previews.reduce((total, asset) => total + asset.length, 0);
};
assert.ok(await initialPreviewBytes('mobile') <= 30 * 1024, 'Miniaturas móveis iniciais acima de 30 KiB');
assert.ok(await initialPreviewBytes('small') <= 45 * 1024, 'Miniaturas iniciais acima de 45 KiB');

const bytesFor = async (extension, compressed) => {
  const sources = await Promise.all(assets.filter((name) => name.endsWith(extension)).map((name) => read('_astro/' + name)));
  return sources.reduce((total, source) => total + (compressed ? gzipSync(source) : source).length, 0);
};
const [css, externalJs, fonts] = await Promise.all([bytesFor('.css', true), bytesFor('.js', true), bytesFor('.woff2', false)]);
assert.ok(css > 0 && css <= 15 * 1024, 'CSS acima de 15 KiB gzip');
const js = externalJs + [...inlineScripts].reduce((bytes, source) => bytes + gzipSync(source).length, 0);
assert.ok(js > 0 && js <= 10 * 1024, 'JS acima de 10 KiB gzip');
assert.ok(fonts > 0 && fonts <= 100 * 1024, 'Fontes acima de 100 KiB');
assert.ok(!assets.some((name) => /\.(glb|wasm)$/.test(name)), 'Assets de renderização 3D na publicação');
console.log(`Rotas, SEO e orçamentos validados. CSS ${css} bytes e JS ${js} bytes gzip. Fontes ${fonts} bytes.`);
