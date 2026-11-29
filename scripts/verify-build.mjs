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


// Binary models are versioned assets; verify glTF structure, mesh contracts,
// animation names and the combined network budget without extra dependencies.
let modelBytes=0;
for(const [name,requiredNodes,clips] of [
  ['notebook',['Notebook_Body','Notebook_Lid','Notebook_Screen','Keyboard_Keycaps','Trackpad_Surface'],['open_lid','idle_float','turn_three_quarter']],
  ['tablet',['Tablet_Body','Tablet_Screen'],['idle_float','tilt_reveal']],
]){
  const file=await readFile('dist/cinematic/models/'+name+'-hero-v2.glb');
  modelBytes+=file.length;
  assert.equal(file.readUInt32LE(0),0x46546c67);assert.equal(file.readUInt32LE(4),2);assert.equal(file.readUInt32LE(8),file.length);
  const jsonSize=file.readUInt32LE(12);assert.equal(file.readUInt32LE(16),0x4e4f534a);
  const model=JSON.parse(file.subarray(20,20+jsonSize).toString('utf8'));
  assert.equal(model.asset.version,'2.0');assert.equal(file.readUInt32LE(24+jsonSize),0x004e4942);
  const binSize=file.readUInt32LE(20+jsonSize);assert.equal(28+jsonSize+binSize,file.length);assert.equal(model.buffers[0].byteLength,binSize);
  for(const node of requiredNodes)assert.ok(model.nodes.some(n=>n.name===node),name+' missing '+node);
  for(const clip of clips)assert.ok(model.animations.some(a=>a.name===clip),name+' missing '+clip);
  for(const v of model.bufferViews)assert.ok((v.byteOffset||0)+v.byteLength<=binSize,'out-of-range GLB buffer view');
  for(const a of model.accessors){const v=model.bufferViews[a.bufferView],components={SCALAR:1,VEC2:2,VEC3:3,VEC4:4}[a.type],bytes={5123:2,5125:4,5126:4}[a.componentType];assert.ok(components&&bytes&&a.count>0);assert.ok((a.byteOffset||0)+a.count*components*bytes<=v.byteLength);}
  console.log(name+' GLB: '+file.length+' bytes; '+model.meshes.length+' meshes; '+model.animations.length+' animations');
}
assert.ok(modelBytes<=800*1024,'GLB models > 800 KiB combined');
assert.match(await readFile('dist/cinematic/tablet-review.svg','utf8'),/<svg/);
