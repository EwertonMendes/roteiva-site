import { readFile, readdir } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import assert from 'node:assert/strict';
const html=await readFile('dist/index.html','utf8');
assert.match(html,/<html[^>]*lang="pt-BR"/);
assert.match(html,/<h1(?:\s|>)/);
assert.match(html,/<title>[^<]+<\/title>/);
assert.match(html,/<meta[^>]*name="description"[^>]*content="[^"]+"/);
assert.match(html,/<link[^>]*rel="canonical"[^>]*href="https:\/\/roteiva\.com\/?"/);
assert.match(html,/https:\/\/app\.roteiva\.com\//);
assert.ok(gzipSync(html).length<=40*1024,'HTML > 40 KiB gzip');
const files=await readdir('dist/_astro').catch(e=>{if(e.code==='ENOENT')return [];throw e;});
const size=async f=>gzipSync(await readFile('dist/_astro/'+f)).length;
let css=0,js=0,initial=0;
for(const f of files){if(f.endsWith('.css'))css+=await size(f);if(f.endsWith('.js'))js+=await size(f);}
const visited=new Set();
async function visit(f){if(visited.has(f))return;visited.add(f);const source=await readFile('dist/_astro/'+f,'utf8');initial+=gzipSync(source).length;for(const match of source.matchAll(/(?:\bfrom\s*|\bimport\s*)["']\.\/([^"']+\.js)["']/g)){if(files.includes(match[1]))await visit(match[1]);}}
for(const match of html.matchAll(/(?:src|href)="\/_astro\/([^"]+\.js)"/g)){if(files.includes(match[1]))await visit(match[1]);}
assert.ok(css<=30*1024,'CSS > 30 KiB gzip');
assert.ok(initial<=60*1024,'JS inicial > 60 KiB gzip');
assert.ok(js<=450*1024,'JS total incluindo 3D tardio > 450 KiB gzip');
assert.match(await readFile('dist/404.html','utf8'),/noindex/);
assert.match(await readFile('dist/robots.txt','utf8'),/https:\/\/roteiva\.com\/sitemap-index\.xml/);
assert.match(await readFile('dist/sitemap-index.xml','utf8'),/sitemap-0\.xml/);
assert.match(await readFile('dist/sitemap-0.xml','utf8'),/<loc>https:\/\/roteiva\.com\//);
console.log('Build, SEO e budgets: CSS '+css+' bytes; JS inicial '+initial+' bytes; JS total '+js+' bytes gzip.');
