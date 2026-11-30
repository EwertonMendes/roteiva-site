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
     const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile});
     const errors=[],requests=[];
     const cdp=await page.context().newCDPSession(page);
     await cdp.send('Network.enable');
     await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});
     await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:100,downloadThroughput:1000000,uploadThroughput:250000});
     page.on('pageerror',e=>errors.push(e.message));
     page.on('console',m=>{if(m.type()==='error')console.error('Browser console',m.text());});
     page.on('response',r=>{if(r.status()>=400)console.error('HTTP '+r.status(),r.url());});
     page.on('request',r=>requests.push(r.url()));
     // Capture both animation edges inside the browser, without a race between separate
     // Playwright calls on a heavily loaded software GPU runner.
     await page.addInitScript(()=>{
       window.__lensEvents=[];
       const record=event=>{
         if(event.animationName!=='iris-open')return;
         window.__lensEvents.push({type:event.type,locked:document.documentElement.classList.contains('lens-active'),inert:document.querySelector('main')?.inert,state:document.querySelector('[data-cinematic-intro]')?.dataset.state,y:scrollY,time:performance.now()});
       };
       document.addEventListener('animationstart',record,true);
       document.addEventListener('animationend',record,true);
     });
     await page.goto(url,{waitUntil:'domcontentloaded'});
     const label=mobile?'mobile':'desktop';
     assert.ok(await page.locator('h1').isVisible());
     const root=page.locator('[data-film]');
     const progress=async p=>page.evaluate(p=>{const root=document.querySelector('[data-film]'),stage=root.querySelector('.film-stage');window.scrollTo(0,root.getBoundingClientRect().top+scrollY+(root.offsetHeight-stage.offsetHeight)*p);},p);
     const overlay=page.locator('[data-cinematic-intro]');
     assert.ok(await overlay.isVisible(),'Fullscreen lens must be visible');
     assert.equal(await overlay.locator('button').count(),0,'No visible skip button');
     assert.equal(await overlay.locator('.lens-progress').count(),0,'No traditional progress bar');
     assert.equal(await overlay.locator('[data-optical-mask] image').count(),2,'Both optical layers must be inside the same iris mask');
     assert.equal(await page.locator('main').evaluate(el=>el.inert),true,'Underlying content is inert');
     assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).overflow),'hidden','Scroll lock');
     const bounds=await overlay.boundingBox();
     assert.ok(bounds&&bounds.x===0&&bounds.y===0&&bounds.height>=page.viewportSize().height-1,'Overlay must cover viewport');
     await page.mouse.wheel(0,900);await page.keyboard.press('PageDown');await page.waitForTimeout(150);
     assert.equal(await page.evaluate(()=>scrollY),0,'User scroll blocked during loading');
     await page.screenshot({path:path.join(output,label+'-intro.png')});
     const started=Date.now();
     await page.waitForFunction(()=>window.__lensEvents.some(e=>e.type==='animationstart'),{},{timeout:25000});
     // A screenshot is evidence only; do not require the transient state to survive another CDP roundtrip.
     if(await overlay.isVisible())await page.screenshot({path:path.join(output,label+'-dive.png')});
     await page.waitForFunction(()=>document.querySelector('[data-film]').dataset.phase==='interactive',{},{timeout:6000});
     const edges=await page.evaluate(()=>window.__lensEvents);
     assert.ok(requests.some(u=>/optics-barrel-.*\.webp/.test(u)),'Rendered barrel asset missing');
     assert.ok(requests.some(u=>/optics-glass-.*\.webp/.test(u)),'Rendered glass asset missing');
     for(const type of ['animationstart','animationend']){
       const edge=edges.find(e=>e.type===type);
       assert.ok(edge,'Missing iris '+type);
       assert.equal(edge.locked,true,'Scroll lock at '+type);
       assert.equal(edge.inert,true,'Background interaction lock at '+type);
       assert.equal(edge.state,'dive','Lens state at '+type);
       assert.equal(edge.y,0,'Scroll position at '+type);
     }
     assert.equal(await overlay.getAttribute('data-state'),'closed','Transient dive state cleared');
     assert.equal(await root.evaluate(el=>el.classList.contains('has-webgl')),true,'Actual 3D scene ready');
     console.log(label+' lens edges '+JSON.stringify(edges));
     assert.equal(await overlay.isVisible(),false,'Lens is dismissed after reveal');
     assert.equal(await page.locator('main').evaluate(el=>el.inert),false,'Underlying content unlocked');
     assert.equal(await page.locator('html').evaluate(el=>getComputedStyle(el).overflow),'visible','Scroll unlocked');
     console.log(label+' site interactive '+await root.getAttribute('data-site-ready-ms')+'ms');
     assert.ok(requests.some(u=>u.includes('laptop-v1-lod0')),'HD notebook missing');
     assert.ok(requests.some(u=>u.includes('tablet-v1-lod0')),'HD tablet missing');
     console.log(label+' scene ready '+JSON.stringify(await root.evaluate(el=>({ms:el.dataset.sceneReadyMs,dpr:el.dataset.sceneDpr,engine:el.querySelector('canvas').dataset.engine})))+' observed '+(Date.now()-started)+'ms');
     const samples=[];
     for(const p of [0,.08,.20,.40,.55,.75,.95,.60,.20,0]){
       const t=Date.now();await progress(p);
       await page.waitForFunction(p=>Math.abs(Number(document.querySelector('[data-film]').dataset.renderedProgress)-p)<.015,p,{timeout:6000});
       samples.push(Date.now()-t);
       if([0,.2,.55,.95].includes(p))await page.screenshot({path:path.join(output,label+'-'+Math.round(p*100)+'.png')});
     }
     console.log(label+' scene seek ms '+JSON.stringify(samples));
     assert.equal(await root.evaluate(el=>el.classList.contains('has-webgl')),true,'Canvas must remain visible after reveal');
     assert.ok(!requests.some(u=>/film-.*-(low|high)-/.test(u)),'Atlas was requested');
     assert.equal(await page.locator('[data-beat]:not([data-active])').evaluateAll(nodes=>nodes.every(n=>getComputedStyle(n).opacity==='0')),true);
     assert.deepEqual(errors,[],'Browser page errors');
     await page.close();
   }
   // Pixel-level proof of the optical window: put a high-contrast test surface behind
   // the real mask, freeze the animation mid-dive, and check center vs corner.
   // This is a separate browser test, never part of the production document or Lighthouse.
   const optical=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,isMobile:true,hasTouch:true});
   await optical.route('**/*.glb',async route=>{await delay(10000);await route.abort().catch(()=>{});});
   await optical.goto(url,{waitUntil:'domcontentloaded'});
   await optical.locator('[data-cinematic-intro]').waitFor({state:'visible'});
   await optical.evaluate(async()=>{
     const marker=document.createElement('div');marker.style.cssText='position:fixed;inset:0;background:rgb(255,0,51);z-index:999;pointer-events:none';document.body.append(marker);
     const overlay=document.querySelector('[data-cinematic-intro]');
     overlay.dataset.state='dive';
     await new Promise(requestAnimationFrame);
     for(const animation of overlay.getAnimations({subtree:true})){animation.pause();animation.currentTime=420;}
     await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame);
   });
   const proof=await optical.screenshot({path:path.join(output,'optical-window-proof.png')});
   const pixels=await optical.evaluate(async data=>{
     const image=new Image();image.src='data:image/png;base64,'+data;await image.decode();
     const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
     const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
     return {center:[...ctx.getImageData(Math.floor(image.width/2),Math.floor(image.height/2),1,1).data],corner:[...ctx.getImageData(3,3,1,1).data]};
   },proof.toString('base64'));
   assert.ok(pixels.center[0]>240&&pixels.center[1]<15&&pixels.center[2]>40,'Live content must be visible inside lens');
   assert.ok(pixels.corner[0]<100,'Outer mask must remain opaque during dive');
   console.log('Optical window pixel proof '+JSON.stringify(pixels));
   await optical.close();
   const blocked=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   await blocked.route('**/*.glb',route=>route.abort());
   await blocked.goto(url,{waitUntil:'domcontentloaded'});
   await blocked.waitForFunction(()=>document.querySelector('[data-film]').dataset.phase==='fallback',{},{timeout:46000});
   assert.ok(await blocked.getByRole('link',{name:'Conhecer o Roteiva'}).isVisible());
   assert.equal(await blocked.locator('html').evaluate(el=>el.classList.contains('lens-active')),false);
   await blocked.close();
   const skipped=await browser.newPage();
   await skipped.route('**/*.glb',async route=>{await delay(2000);await route.abort().catch(()=>{});});
   await skipped.goto(url,{waitUntil:'domcontentloaded'});
   assert.equal(await skipped.locator('[data-cinematic-intro] button').count(),0);
   await skipped.locator('[data-cinematic-intro]').focus();
   await skipped.keyboard.press('Escape');
   await skipped.waitForFunction(()=>document.querySelector('[data-film]').dataset.phase==='fallback');
   assert.equal(await skipped.locator('main').evaluate(el=>el.inert),false);
   await skipped.close();
   const reduced=await browser.newPage({reducedMotion:'reduce'});
   const reducedRequests=[];reduced.on('request',r=>reducedRequests.push(r.url()));
   await reduced.goto(url,{waitUntil:'networkidle'});
   assert.equal(await reduced.locator('html').evaluate(el=>el.classList.contains('film-motion')||el.classList.contains('lens-active')),false);
   assert.equal(await reduced.locator('.film-beat').count(),5);
   assert.ok(!reducedRequests.some(u=>/\.glb|\.wasm|film-.*-(low|high)-/.test(u)),'Reduced motion requested animation assets');
   await reduced.close();
   const nojs=await browser.newPage({javaScriptEnabled:false});
   await nojs.goto(url);assert.equal(await nojs.locator('.film-beat').count(),5);
   assert.ok(await nojs.getByRole('link',{name:'Conhecer o Roteiva'}).isVisible());await nojs.close();
 }finally{await browser.close();}
 assert.deepEqual(failures,[],'Lighthouse release gates');
}finally{server.kill('SIGTERM');}
