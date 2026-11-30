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
assert.ok(css<=15*1024,'CSS > 15 KiB gzip');
assert.ok(initial<=10*1024,'JS inicial > 10 KiB gzip');
assert.ok(js<=450*1024,'JS total incluindo 3D tardio > 450 KiB gzip');
assert.match(await readFile('dist/404.html','utf8'),/noindex/);
assert.match(await readFile('dist/robots.txt','utf8'),/https:\/\/roteiva\.com\/sitemap-index\.xml/);
assert.match(await readFile('dist/sitemap-index.xml','utf8'),/sitemap-0\.xml/);
assert.match(await readFile('dist/sitemap-0.xml','utf8'),/<loc>https:\/\/roteiva\.com\//);
console.log('Build, SEO e budgets: CSS '+css+' bytes; JS inicial '+initial+' bytes; JS total '+js+' bytes gzip.');


import {createHash} from 'node:crypto';
const models={"laptop-v1-lod0.glb":"6fa81683f2c21d0956d186a45c5b8a038bd26e94fd8a2aaa7194e10bf1ecfe29","laptop-v1-lod1.glb":"b60961dd3b698cfe4004539bf86b2d2aeb07b90444705f5d57756163157faa07","tablet-v1-lod0.glb":"b734c094c50af997a99d43f4c4a928e0912a77c4014a04f46d02cd94fb363ee6","tablet-v1-lod1.glb":"c5d516ce32f7457388bfa6339c08f75aad5c23b5c33584f0bd894c6b15d9b45e"};
for(const [name,expected] of Object.entries(models)){
 const file=await readFile('dist/cinematic/models/tevy/'+name);
 assert.equal(file.readUInt32LE(0),0x46546c67);assert.equal(file.readUInt32LE(4),2);assert.equal(file.readUInt32LE(8),file.length);
 assert.equal(createHash('sha256').update(file).digest('hex'),expected);
 const data=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)));
 for(const node of name.startsWith('laptop')?['base','lid','screen']:['stand','tablet','screen'])assert.ok(data.nodes.some(n=>n.name===node),name+' missing '+node);
 console.log(name+': '+file.length+' bytes; SHA-256 OK');
}
for(const name of ['basis_transcoder.js','basis_transcoder.wasm'])assert.ok((await readFile('dist/cinematic/decoders/'+name)).length>0);
let screenBytes=0;
for(const name of ['projects-v1','review-v1','overview-portrait-v1']){
 const image=await readFile('dist/cinematic/screens/'+name+'.webp');
 assert.equal(image.toString('ascii',0,4),'RIFF');assert.equal(image.toString('ascii',8,12),'WEBP');
 assert.equal(image.readUInt32LE(4)+8,image.length);screenBytes+=image.length;
 for(let pos=12;pos+8<=image.length;){const kind=image.toString('ascii',pos,pos+4),len=image.readUInt32LE(pos+4);assert.ok(!['EXIF','XMP '].includes(kind),'unexpected metadata');pos+=8+len+(len%2);}
 console.log(name+' WebP: '+image.length+' bytes');
}
assert.ok(screenBytes<700*1024,'Product screenshots exceed 700 KiB');
assert.match(html,/data-film-preview/);

assert.doesNotMatch(html,/\d{2}\s*\/\s*(?:O início|Organização|Colaboração|Entrega|Roteiva)|film-index/);
assert.match(html,/\/brand\/versioned\/roteiva-wordmark-white-[a-f0-9]{12}\.svg/);
assert.match(html,/href="\/planos\/"/);assert.match(html,/href="\/blog\/"/);
assert.equal(createHash('sha256').update(await readFile('dist/brand/roteiva-wordmark-white.svg')).digest('hex').length,64);
for(const page of ['planos','blog']){const content=await readFile('dist/'+page+'/index.html','utf8');assert.match(content,/noindex,follow/);assert.match(content,/\/brand\/versioned\/roteiva-wordmark-white-[a-f0-9]{12}\.svg/);}

assert.match(html,/rel="icon"[^>]+href="\/favicon.svg"/);
for(const dir of ['cinematic','brand']){
 for(const entry of await readdir('dist/'+dir+'/versioned',{withFileTypes:true})){
  if(!entry.isFile())continue;
  const match=entry.name.match(/-([a-f0-9]{12})\.[^.]+$/);assert.ok(match,'Unversioned asset '+entry.name);
  const bytes=await readFile('dist/'+dir+'/versioned/'+entry.name);
  const hash=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  assert.ok(hash.startsWith(match[1]),'Asset content hash mismatch '+entry.name);
  if(entry.name.startsWith('mobile-'))assert.ok(bytes.length<=100*1024,'Mobile poster budget');
  if(entry.name.startsWith('desktop-'))assert.ok(bytes.length<=200*1024,'Desktop poster budget');
 }
}
for(const n of ['basis_transcoder.js','basis_transcoder.wasm'])assert.ok((await readFile('dist/cinematic/versioned/three-0.182.0/'+n)).length>0);

const sequence=JSON.parse(await readFile('src/motion/sequence-manifest.json','utf8'));
assert.equal(sequence.frameCount,151);
for(const [name,profile] of Object.entries(sequence.profiles)){
 const items=[profile.poster,...profile.low,...profile.high];
 let bytes=0;
 for(const item of items){const asset=await readFile('dist'+item.url);assert.equal(asset.length,item.bytes);bytes+=asset.length;}
 for(const [key,step] of [['low',2],['high',1]]){
  let expected=0;
  for(const atlas of profile[key]){assert.equal(atlas.start,expected);assert.equal(atlas.step,step);assert.ok(atlas.cols*atlas.rows>=atlas.count);expected+=atlas.count*step;}
  assert.equal(expected,sequence.frameCount+(step-1));
 }
 assert.ok(profile.low[0].bytes<=150*1024,'Opening atlas budget');
 assert.ok(profile.low.reduce((n,a)=>n+a.bytes,0)<=1000*1024,'Low sequence budget');
 assert.ok(profile.high.reduce((n,a)=>n+a.bytes,0)<=8*1024*1024,'High sequence budget');
 console.log('Film sequence '+name+': '+bytes+' bytes total; '+profile.low[0].bytes+' opening');
}

const optics=JSON.parse(await readFile('src/motion/lens-assets.json','utf8'));
let opticsBytes=0;
for(const asset of Object.values(optics)){const bytes=await readFile('dist'+asset.url);assert.equal(bytes.length,asset.bytes);opticsBytes+=bytes.length;}
assert.ok(opticsBytes<=200*1024,'Optical intro asset budget');
console.log('Optical intro: '+opticsBytes+' bytes');
