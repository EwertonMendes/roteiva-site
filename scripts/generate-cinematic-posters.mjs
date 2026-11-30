import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import assert from 'node:assert/strict';
const out=process.argv[2];
await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 for(const mobile of [false,true]){
   const name=mobile?'mobile':'desktop';
   const page=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1440,height:900},deviceScaleFactor:1,isMobile:mobile,hasTouch:mobile});
   page.on('pageerror',error=>console.warn(error.message));
   await page.goto('http://127.0.0.1:4173/',{waitUntil:'domcontentloaded'});
   await page.waitForFunction(()=>document.querySelector('[data-film]').classList.contains('has-webgl'),{},{timeout:120000});
   await page.addStyleTag({content:'html,body,.film-stage,.film{background:transparent!important}.film-light,.film-copy,.film-bottom,.film-nav{visibility:hidden!important}.film-poster{visibility:hidden!important}.film-canvas{opacity:1!important}'});
   for(const [chapter,progress] of [[0,0],[1,.30],[2,.53],[3,.76],[4,.98]]){
     await page.evaluate(p=>{const root=document.querySelector('[data-film]'),stage=root.querySelector('.film-stage');window.scrollTo(0,root.getBoundingClientRect().top+scrollY+(root.offsetHeight-stage.offsetHeight)*p);},progress);
     await page.waitForTimeout(1500);
     const canvas=page.locator('.film-canvas');
     const box=await canvas.boundingBox();assert.ok(box&&box.width>100&&box.height>100);
     const png=await page.screenshot({omitBackground:true,clip:{x:Math.max(0,box.x),y:Math.max(0,box.y),width:Math.floor(box.width),height:Math.floor(Math.min(box.height,(mobile?844:900)-Math.max(0,box.y)))}});
     const stat=await sharp(png).stats();
     assert.ok(stat.channels.slice(0,3).some(c=>c.max-c.min>30),'Blank render '+name+' '+chapter);
     const file=out+'/'+name+'-'+chapter+'-v1.webp';
     const result=await sharp(png).webp({quality:84,alphaQuality:90,effort:6}).toFile(file);
     assert.ok(result.size<=(mobile?100:200)*1024,'Poster budget exceeded');
     console.log(file,JSON.stringify(result));
   }
   await page.close();
 }
}finally{await browser.close();}
