import { spawn, spawnSync } from 'node:child_process';
import { mkdir, readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
const output=path.resolve('performance-reports');
await mkdir(output,{recursive:true});
const tools=process.env.SITE_AUDIT_TOOLS;
assert.ok(tools,'SITE_AUDIT_TOOLS must point to the pinned audit tool directory');
const require=createRequire(path.join(tools,'package.json'));
const {chromium}=require('playwright');
const cli=path.join(tools,'node_modules/lighthouse/cli/index.js');
const url='http://127.0.0.1:4173/';
const server=spawn('pnpm',['exec','astro','preview','--host','127.0.0.1','--port','4173'],{stdio:'inherit'});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const chrome=process.env.CHROME_PATH||'/usr/bin/google-chrome';
const flags='--headless --no-sandbox --disable-dev-shm-usage';
const lighthouse=(target,profile,name)=>{
 const args=[cli,target,'--quiet','--chrome-flags='+flags,'--only-categories=performance,accessibility,best-practices,seo','--output=json','--output=html','--output-path='+path.join(output,name)];
 if(profile==='desktop')args.push('--preset=desktop');
 const result=spawnSync(process.execPath,args,{stdio:'inherit',env:{...process.env,CHROME_PATH:chrome},timeout:120000});
 assert.equal(result.status,0,'Lighthouse '+name+' failed');
};
const summary=async(name)=>{
 const report=JSON.parse(await readFile(path.join(output,name+'.report.json'),'utf8'));
 const scores=Object.fromEntries(Object.entries(report.categories).map(([k,v])=>[k,Math.round(v.score*100)]));
 const metrics=Object.fromEntries(['first-contentful-paint','largest-contentful-paint','speed-index','total-blocking-time','cumulative-layout-shift'].map(k=>[k,report.audits[k].numericValue]));
 const failures=Object.values(report.audits).filter(a=>typeof a.score==='number'&&a.score<1&&a.scoreDisplayMode!=='informative').map(a=>({id:a.id,score:a.score,display:a.displayValue,details:a.id==='errors-in-console'?a.details:undefined}));
 console.log(name,JSON.stringify({scores,metrics,failures}));return {scores,metrics};
};
try{
 for(let i=0;i<60;i++){try{if((await fetch(url)).ok)break;}catch{}if(i===59)throw Error('Preview unavailable');await delay(500);}
 const failures=[];
 for(const profile of ['mobile','desktop']){
   if(process.env.SITE_AUDIT_BASELINE==='true'){
     try{const name='baseline-'+profile;lighthouse('https://roteiva.com/',profile,name);await summary(name);}
     catch(e){console.warn('Baseline unavailable:',e.message);}
   }
   const name='candidate-'+profile;lighthouse(url,profile,name);
   let result=await summary(name);
   const meets=r=>r.scores.performance>=(profile==='mobile'?95:98)&&r.scores.accessibility===100&&r.scores['best-practices']===100&&r.scores.seo===100&&r.metrics['cumulative-layout-shift']<=.02&&r.metrics['total-blocking-time']<=100;
   if(!meets(result)){const retry=name+'-retry';lighthouse(url,profile,retry);result=await summary(retry);}
   if(!meets(result))failures.push(profile+' did not meet release thresholds');
 }
 const browser=await chromium.launch({executablePath:chrome,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
 try{
   for(const mobile of [false,true]){
     const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
     const errors=[],requests=[];
     const cdp=await page.context().newCDPSession(page);
     await cdp.send('Network.enable');
     await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
     await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:200000,uploadThroughput:100000});
     page.on('pageerror',e=>errors.push(e.message));
     page.on('console',m=>{if(m.type()==='error')console.error('Browser console',m.text());});
     page.on('response',r=>{if(r.status()>=400)console.error('HTTP '+r.status(),r.url());});
     page.on('request',r=>requests.push(r.url()));
     await page.goto(url,{waitUntil:'domcontentloaded'});
     const label=mobile?'mobile':'desktop';
     assert.ok(await page.locator('h1').isVisible());
     const canvas=page.locator('.film-canvas');
     const progress=async p=>page.evaluate(p=>{const root=document.querySelector('[data-film]'),stage=root.querySelector('.film-stage');window.scrollTo(0,root.getBoundingClientRect().top+scrollY+(root.offsetHeight-stage.offsetHeight)*p);},p);
     // Start scrolling immediately after DOMContentLoaded, without waiting for network idle.
     const t=Date.now();await progress(.08);
     await page.waitForFunction(()=>Number(document.querySelector('.film-canvas').dataset.frame)>=10,{},{timeout:2500});
     console.log(label+' first scroll response '+(Date.now()-t)+' ms');
     await page.screenshot({path:path.join(output,label+'-opening.png')});
     await progress(.16);
     await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.film-canvas').dataset.frame)-24)<=2,{},{timeout:5000});
     await page.screenshot({path:path.join(output,label+'-notebook.png')});
     await progress(.95);
     await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.film-canvas').dataset.frame)-143)<=2,{},{timeout:15000});
     assert.equal(await page.locator('[data-beat]:not([data-active])').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).opacity==='0')),true,'Inactive chapters overlap');
     await page.waitForFunction(()=>document.querySelector('.film-canvas').dataset.quality==='high',{},{timeout:15000});
     await page.screenshot({path:path.join(output,label+'-final.png')});
     await progress(.03);
     await page.waitForFunction(()=>Math.abs(Number(document.querySelector('.film-canvas').dataset.frame)-5)<=2,{},{timeout:1500});
     await progress(0);
     await page.waitForFunction(()=>Number(document.querySelector('.film-canvas').dataset.frame)===0,{},{timeout:1500});
     assert.equal(await page.locator('[data-film]').evaluate(el=>el.classList.contains('has-sequence')),false,'Initial poster must remain sharp');
     await page.screenshot({path:path.join(output,label+'-initial.png')});
     // Sweep across the full sequence and back; every sampled scroll must advance the visual pose.
     const samples=[];
     for(const p of [.10,.20,.30,.40,.50,.60,.70,.80,.90,.80,.60,.40,.20]){
       const start=Date.now();await progress(p);
       const target=Math.round(p*150);
       await page.waitForFunction(target=>Math.abs(Number(document.querySelector('.film-canvas').dataset.frame)-target)<=2,target,{timeout:1800});
       samples.push(Date.now()-start);
     }
     console.log(label+' seek samples ms '+JSON.stringify(samples));
     assert.ok(!requests.some(u=>/\.glb|\.wasm|film-world/.test(u)),'Runtime loaded 3D engine');
     assert.ok(await canvas.evaluate(c=>!!c.getContext('2d')),'Canvas 2D required');
     assert.deepEqual(errors,[],'Browser page errors');
     await page.close();
   }
   const reduced=await browser.newPage({reducedMotion:'reduce'});
   const reducedRequests=[];reduced.on('request',r=>reducedRequests.push(r.url()));
   await reduced.goto(url,{waitUntil:'networkidle'});
   assert.equal(await reduced.locator('html').evaluate(el=>el.classList.contains('film-motion')),false);
   assert.equal(await reduced.locator('.film-beat').count(),5);
   assert.ok(!reducedRequests.some(u=>/\.glb|\.wasm|film-.*-(low|high)-/.test(u)),'Reduced motion requested animation assets');
   await reduced.close();
   const nojs=await browser.newPage({javaScriptEnabled:false});
   await nojs.goto(url);assert.equal(await nojs.locator('.film-beat').count(),5);
   assert.ok(await nojs.getByRole('link',{name:'Conhecer o Roteiva'}).isVisible());await nojs.close();
 }finally{await browser.close();}
 assert.deepEqual(failures,[],'Lighthouse release gates');
}finally{server.kill('SIGTERM');}
