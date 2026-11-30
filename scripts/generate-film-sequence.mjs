import { chromium } from 'playwright';
import sharp from 'sharp';
import { mkdir,writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const out=process.argv[2],manifestFile=process.argv[3],preview=process.argv[4];
await mkdir(out,{recursive:true});await mkdir(preview,{recursive:true});
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const count=151;
const manifest={version:1,frameCount:count,profiles:{}};
async function store(name,buffer){
 const hash=createHash('sha1').update('blob '+buffer.length+'\0').update(buffer).digest('hex').slice(0,12);
 const file=name+'-'+hash+'.webp';await writeFile(out+'/'+file,buffer);return {url:'/cinematic/versioned/'+file,bytes:buffer.length};
}
async function atlas(frames,width,height,cols,quality,name){
 const rows=Math.ceil(frames.length/cols);
 const buffer=await sharp({create:{width:cols*width,height:rows*height,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).composite(frames.map((input,i)=>({input,left:(i%cols)*width,top:Math.floor(i/cols)*height}))).webp({quality,alphaQuality:100,effort:4}).toBuffer();
 return {...await store(name,buffer),cols,rows,count:frames.length};
}
try{
 for(const [name,width,height,lowWidth,lowHeight] of [['desktop',1440,600,720,300],['mobile',540,710,324,426]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  page.on('pageerror',e=>console.error('Render page',e.message));
  await page.goto('http://127.0.0.1:4173/__render-film.html');
  await page.evaluate(async({width,height})=>{
   const canvas=document.createElement('canvas');canvas.style.cssText='display:block;width:'+width+'px;height:'+height+'px';document.body.append(canvas);
   const {mountRenderWorld}=await import('/src/motion/film-render-source.ts');
   const world=await mountRenderWorld(canvas,()=>{},new AbortController().signal);
   if(!world)throw Error('World initialization failed');
   window.renderFilmFrame=p=>{world.render(p);return canvas.toDataURL('image/png');};
  },{width,height});
  const profile={width,height,lowWidth,lowHeight,poster:null,low:[],high:[]};
  let high=[],low=[],totalHigh=0,totalLow=0;
  for(let i=0;i<count;i++){
   const data=await page.evaluate(p=>window.renderFilmFrame(p),i/(count-1));
   const png=Buffer.from(data.split(',')[1],'base64');
   if(i===0||i===25||i===75||i===150){
    const stat=await sharp(png).stats();assert.ok(stat.channels[3].max>200&&stat.channels[3].min<20,'Invalid alpha '+name+' '+i);
    await sharp(png).flatten({background:'#161616'}).png().toFile(preview+'/'+name+'-'+i+'.png');
   }
   if(i===0)profile.poster=await store('film-'+name+'-poster',await sharp(png).webp({quality:90,alphaQuality:100,effort:5}).toBuffer());
   high.push(png);
   if(i%2===0)low.push(await sharp(png).resize(lowWidth,lowHeight).png().toBuffer());
   if(high.length===6||i===count-1){
    const item=await atlas(high,width,height,3,88,'film-'+name+'-high-'+String(profile.high.length).padStart(2,'0'));
    profile.high.push({...item,start:i-high.length+1,step:1});totalHigh+=item.bytes;high=[];
   }
   if(low.length===12||i===count-1){
    const item=await atlas(low,lowWidth,lowHeight,4,81,'film-'+name+'-low-'+String(profile.low.length).padStart(2,'0'));
    profile.low.push({...item,start:i-(low.length-1)*2,step:2});totalLow+=item.bytes;low=[];
   }
   if(i%30===0)console.log(name,'frame',i);
  }
  assert.ok(profile.poster.bytes<100*1024,'Poster budget');
  assert.ok(profile.low[0].bytes<150*1024,'Opening atlas budget');
  assert.ok(totalLow<1000*1024,'Low sequence budget');
  assert.ok(totalHigh<8*1024*1024,'High sequence budget');
  console.log(name,JSON.stringify({poster:profile.poster.bytes,opening:profile.low[0].bytes,totalLow,totalHigh,frames:count}));
  manifest.profiles[name]=profile;await page.close();
 }
 await writeFile(manifestFile,JSON.stringify(manifest,null,2)+'\n');
}finally{await browser.close();}
