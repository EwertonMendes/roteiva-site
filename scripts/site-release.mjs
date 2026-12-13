import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { cpSync, lstatSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PROJECT='roteiva-site-inst-prod';
export const PREVIEW='ci-dev';
const APP='https://roteiva.com';
const SHA=/^[a-f0-9]{40}$/, DIGEST=/^[a-f0-9]{64}$/;
const hash=b=>createHash('sha256').update(b).digest('hex');

export function buildInventory(root){
  assert.ok(lstatSync(root).isDirectory());
  const entries=[], aliases=new Set();
  let bytes=0;
  function scan(dir){
    for(const name of readdirSync(dir)){
      assert.match(name,/^[A-Za-z0-9_+.,@()-][A-Za-z0-9_+.,@()-]*$/);
      assert.ok(!name.startsWith('.')&&!name.endsWith('.')&&name.toLowerCase()!=='node_modules');
      const file=join(dir,name), path=relative(root,file).split(sep).join('/');
      const key=path.toLowerCase();assert.ok(!aliases.has(key));aliases.add(key);
      const st=lstatSync(file);
      if(st.isDirectory()){scan(file);continue;}
      assert.ok(st.isFile()&&st.nlink===1&&st.size<=30*1024*1024,'Unsafe hosted output');
      assert.ok((bytes+=st.size)<=150*1024*1024&&entries.length<1800,'Hosted output exceeded scoped budget');
      entries.push({path,sha256:hash(readFileSync(file))});
    }
  }
  scan(root);
  entries.sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
  assert.ok(entries.some(x=>x.path==='index.html')&&entries.some(x=>x.path==='roteiva-ci-build.json'));
  return {entries,digest:hash(JSON.stringify(entries))};
}

export function makeHostingConfig(source,mode){
  assert.ok(['preview','prod'].includes(mode));
  assert.ok(source&&Object.keys(source).every(k=>['firestore','hosting'].includes(k)));
  const {hosting}=source;
  const record=(v,keys)=>v&&Object.getPrototypeOf(v)===Object.prototype&&Object.keys(v).every(k=>keys.includes(k));
  const str=x=>typeof x==='string'&&x.length>0&&x.length<=3000;
  assert.ok(record(hosting,['target','public','ignore','trailingSlash','redirects','headers']));
  assert.equal(hosting.target,'website');assert.equal(hosting.public,'dist');assert.equal(hosting.trailingSlash,true);
  assert.deepEqual(hosting.ignore,['firebase.json','**/.*','**/node_modules/**']);
  assert.ok(Array.isArray(hosting.redirects)&&hosting.redirects.length<=25&&hosting.redirects.every(x=>
    record(x,['source','destination','type'])&&str(x.source)&&x.source.startsWith('/')&&!x.source.startsWith('//')&&
    str(x.destination)&&x.destination.startsWith('/')&&!x.destination.startsWith('//')&&!/[:\\]/.test(x.destination)&&[301,302].includes(x.type)));
  assert.ok(Array.isArray(hosting.headers)&&hosting.headers.length<=25&&hosting.headers.every(x=>
    record(x,['source','headers'])&&str(x.source)&&Array.isArray(x.headers)&&x.headers.every(h=>
      record(h,['key','value'])&&str(h.key)&&str(h.value)&&h.key.toLowerCase()!=='x-robots-tag')));
  const config=structuredClone(hosting);
  if(mode==='preview'){
    const global=config.headers.filter(x=>x.source==='**');
    assert.equal(global.length,1);
    global[0].headers.push({key:'X-Robots-Tag',value:'noindex, nofollow, noarchive'});
  }
  return {hosting:config};
}

export function deployArgs(mode,configPath,message){
  const shared=['--config',configPath,'--project',PROJECT,'--non-interactive','--json'];
  if(mode==='preview')return ['hosting:channel:deploy',PREVIEW,'--only','website','--expires','24h','--no-authorized-domains',...shared];
  assert.equal(mode,'prod');
  return ['deploy','--only','hosting:website','--message',message,...shared];
}
export async function readChannel(channel,token,request=fetch){
  assert.ok(['live',PREVIEW].includes(channel)&&typeof token==='string'&&token.length>20&&!/\s/.test(token));
  const prefix='projects/'+PROJECT+'/sites/'+PROJECT+'/';
  const url='https://firebasehosting.googleapis.com/v1beta1/'+prefix+'channels/'+channel;
  const r=await request(url,{method:'GET',redirect:'error',headers:{Authorization:'Bearer '+token,Accept:'application/json'},
    signal:AbortSignal.timeout(15_000)});
  if(channel===PREVIEW&&r.status===404)return null;
  assert.ok(r.ok,'Firebase Hosting channel readback denied (HTTP '+r.status+')');
  const data=await r.json();
  assert.equal(data.name,prefix+'channels/'+channel);
  const expectedHost=channel==='live'?new RegExp('^https://'+PROJECT+'\\.web\\.app$'):
    new RegExp('^https://'+PROJECT+'--'+PREVIEW+'-[a-z0-9-]+\\.web\\.app$');
  assert.match(data.url,expectedHost);
  if(channel===PREVIEW)assert.ok(Date.parse(data.expireTime)>Date.now()&&Date.parse(data.expireTime)-Date.now()<25*3600_000,
    'Preview is not temporarily scoped');
  const release=data.release;
  if(channel===PREVIEW&&!release)return {url:data.url,message:null,release:null,version:null};
  const releaseId=new RegExp('^'+prefix+'(?:channels/'+channel+'/)?releases/([0-9]{8,32})$').exec(release?.name??'')?.[1];
  const versionId=new RegExp('^'+prefix+'versions/([a-f0-9]{8,64})$').exec(release?.version?.name??'')?.[1];
  assert.ok(releaseId&&versionId,'Unknown immutable Firebase Hosting release');
  return {url:data.url,release:releaseId,version:versionId,message:release.message??null,type:release.type??null};
}
function publicSet(entries){
  const selected=entries.filter(x=>x.path==='index.html'||x.path==='favicon.svg'||x.path==='roteiva-ci-build.json'||
    /^sitemap-(?:index|0)\.xml$/.test(x.path)||/^(planos|suporte|privacidade|termos)\/index\.html$/.test(x.path)||
    /^blog\/(?:[^/]+\/)?index\.html$/.test(x.path)||(/^_astro\//.test(x.path)&&/\.(js|css)$/.test(x.path)));
  assert.ok(selected.length>=14,'Missing normal smoke scope');
  return selected;
}
export async function verifyPublic(origin,entries,source,mode,{request=fetch,pause=ms=>new Promise(r=>setTimeout(r,ms))}={}){
  assert.match(source,SHA);
  await Promise.all(publicSet(entries).map(async ({path,sha256})=>{
    const route=path.endsWith('index.html')?path.slice(0,-10):path;
    for(let attempt=1;attempt<=6;attempt++){
      try{
        const url=new URL(route,origin+'/');url.searchParams.set('release',source);url.searchParams.set('attempt',String(attempt));
        const r=await request(url,{redirect:'error',cache:'no-store',headers:{'Cache-Control':'no-cache'},signal:AbortSignal.timeout(20_000)});
        const indexed=(r.headers.get('x-robots-tag')??'').toLowerCase();
        assert.ok(mode!=='preview'||indexed.includes('noindex'),'Preview missing noindex');
        assert.ok(mode!=='prod'||!indexed.includes('noindex'),'Live site unexpectedly noindex');
        assert.ok(r.ok&&r.url===url.href&&Number(r.headers.get('content-length')??0)<32*1024*1024);
        assert.equal(hash(Buffer.from(await r.arrayBuffer())),sha256);
        return;
      }catch{if(attempt===6)throw new Error('Published Hosting route bytes did not match the sealed candidate');await pause(5000);}
    }
  }));
}
export function releaseIdentity(e){
  assert.equal(e.GITHUB_REPOSITORY,'EwertonMendes/roteiva-site');assert.equal(e.GITHUB_REPOSITORY_ID,'1476205677');
  assert.equal(e.GITHUB_REF,'refs/heads/master');assert.equal(e.GITHUB_EVENT_NAME,'workflow_dispatch');
  assert.equal(e.GITHUB_ACTOR_ID,'33728924');assert.equal(e.GITHUB_TRIGGERING_ACTOR,'EwertonMendes');
  assert.match(e.GITHUB_SHA,SHA);assert.equal(e.GITHUB_SHA,e.SITE_EXPECTED_SHA);assert.match(e.SITE_QA_DIGEST,DIGEST);
  assert.ok(['preview','prod'].includes(e.SITE_RELEASE_MODE));
  assert.equal(e.SITE_CONFIRMATION,e.SITE_RELEASE_MODE==='prod'?'PUBLICAR SITE ROTEIVA PROD':'PUBLICAR PREVIA SITE ROTEIVA');
  assert.equal(e.FIREBASE_PROJECT_ID,PROJECT);assert.equal(e.FIREBASE_HOSTING_SITE_ID,PROJECT);
  if(e.SITE_RELEASE_MODE==='prod')assert.equal(e.PRODUCTION_DOMAIN_READY,'true');
}
async function approvedPreview(e,build){
  assert.match(e.SITE_PREVIEW_RUN_ID??'',/^[1-9][0-9]{0,14}$/);
  const env={PATH:e.PATH,GH_TOKEN:e.GH_TOKEN,GH_HOST:'github.com',GH_PROMPT_DISABLED:'1'};
  const get=path=>execFileSync('gh',['api','--allow-escape-sequences','repos/EwertonMendes/roteiva-site'+path],
    {env,encoding:'utf8',timeout:25000,maxBuffer:16*1024*1024,stdio:['ignore','pipe','pipe']});
  const workflow=JSON.parse(get('/actions/workflows/site.yml'));
  assert.equal(workflow.path,'.github/workflows/site.yml');
  const path='/actions/runs/'+e.SITE_PREVIEW_RUN_ID;
  const before=JSON.parse(get(path));
  const id=Number(e.SITE_PREVIEW_RUN_ID);
  const valid=run=>assert.ok(run.id===id&&run.workflow_id===workflow.id&&run.status==='completed'&&run.conclusion==='success'&&
    run.head_sha===e.GITHUB_SHA&&run.head_branch==='master'&&run.event==='workflow_dispatch'&&
    run.repository?.id===1476205677&&run.head_repository?.id===1476205677&&run.actor?.id===33728924&&run.triggering_actor?.id===33728924&&
    Number.isSafeInteger(run.run_attempt)&&run.run_attempt>0,'Exact preview verification is required');
  valid(before);
  const jobs=JSON.parse(get(path+'/attempts/'+before.run_attempt+'/jobs?per_page=25')).jobs;
  const matches=jobs.filter(j=>j.name==='Publicar exclusivamente Firebase Hosting do Site');
  assert.equal(matches.length,1);
  const [job]=matches;
  assert.ok(Number.isSafeInteger(job.id)&&job.head_sha===e.GITHUB_SHA&&job.run_attempt===before.run_attempt&&
    job.status==='completed'&&job.conclusion==='success');
  const step=job.steps.filter(x=>x.name==='Publicar apenas o canal autorizado e verificar byte por byte');
  assert.ok(step.length===1&&step[0].status==='completed'&&step[0].conclusion==='success');
  assert.equal(JSON.parse(get(path+'/artifacts?per_page=1')).total_count,0);
  const tag='ROTEIVA_SITE_HOSTING_V1 ';
  const rows=get('/actions/jobs/'+job.id+'/logs').split(/\r?\n/).map(l=>l.replace(/^\d{4}-\d{2}-\d{2}T[\d:.]+Z /,''))
    .filter(l=>l.startsWith(tag));
  assert.equal(rows.length,1);
  const proof=JSON.parse(rows[0].slice(tag.length));
  assert.ok(proof.mode==='preview'&&proof.source===e.GITHUB_SHA&&proof.digest===build.digest&&proof.verifyOnly===false);
  const after=JSON.parse(get(path));valid(after);assert.equal(after.run_attempt,before.run_attempt);
  return proof;
}
async function writeRelease(e){
  releaseIdentity(e);
  const source=e.GITHUB_SHA,mode=e.SITE_RELEASE_MODE,token=e.ACCESS_TOKEN;
  const currentMaster=async()=>{
    const r=await fetch('https://api.github.com/repos/EwertonMendes/roteiva-site/git/ref/heads/master',{
      method:'GET',redirect:'error',headers:{Authorization:'Bearer '+e.GH_TOKEN,Accept:'application/vnd.github+json',
        Connection:'close'},signal:AbortSignal.timeout(12000)});
    assert.ok(r.ok);
    assert.equal((await r.json()).object?.sha,source,'Exact reviewed master moved');
  };
  const dir=join(e.GITHUB_WORKSPACE,'dist'), build=buildInventory(dir);
  assert.equal(build.digest,e.SITE_QA_DIGEST,'Rebuilt Site differs from audited CI bytes');
  const message='roteiva-site '+source+' '+build.digest;
  const before=await readChannel('live',token);
  const previewBefore=await readChannel(PREVIEW,token);
  if(mode==='prod'){
    const proof=await approvedPreview(e,build);
    assert.ok(previewBefore&&previewBefore.release===proof.release&&previewBefore.version===proof.version&&
      previewBefore.url===proof.preview,'Verified preview moved before production');
    await verifyPublic(previewBefore.url,build.entries,source,'preview');
  }
  const tmp=mkdtempSync(join(realpathSync(e.RUNNER_TEMP),'roteiva-site-hosting-'));
  try{
    cpSync(dir,join(tmp,'dist'),{recursive:true,errorOnExist:true,force:false});
    const config=join(tmp,'firebase.json');
    const rc=join(tmp,'.firebaserc');
    const prepared=makeHostingConfig(JSON.parse(readFileSync(join(e.GITHUB_WORKSPACE,'firebase.json'),'utf8')),mode);
    writeFileSync(config,JSON.stringify(prepared),{mode:0o600,flag:'wx'});
    writeFileSync(rc,JSON.stringify({targets:{[PROJECT]:{hosting:{website:[PROJECT]}}}}),{mode:0o600,flag:'wx'});
    assert.equal(buildInventory(join(tmp,'dist')).digest,build.digest);
    await currentMaster();
    assert.deepEqual(await readChannel('live',token),before,'Live Hosting moved before the approved operation');
    const verifyOnly=mode==='prod'&&before.message===message;
    if(!verifyOnly){
      execFileSync(join(e.GITHUB_WORKSPACE,'tooling','firebase-deploy','node_modules','.bin','firebase'),
        deployArgs(mode,config,message),{cwd:tmp,env:{PATH:e.PATH,HOME:e.HOME,CI:'true',
          GOOGLE_APPLICATION_CREDENTIALS:e.GOOGLE_APPLICATION_CREDENTIALS},stdio:['ignore','pipe','pipe'],
          timeout:4*60_000,maxBuffer:5_000_000});
    }
    assert.equal(buildInventory(join(tmp,'dist')).digest,build.digest);
    const active=await readChannel(mode==='preview'?PREVIEW:'live',token);
    assert.ok(active?.release&&active.version&&active.type==='DEPLOY','No confirmed active Hosting release');
    if(mode==='preview'){
      assert.notEqual(active.release,previewBefore?.release,'No new scoped preview release');
      assert.deepEqual(await readChannel('live',token),before,'Production changed during Site preview');
      await verifyPublic(active.url,build.entries,source,mode);
      assert.deepEqual(await readChannel('live',token),before,'Production changed during preview postflight');
      assert.deepEqual(await readChannel(PREVIEW,token),active,'Preview changed during exact byte readback');
    }else{
      assert.equal(active.message,message);
      if(!verifyOnly){assert.notEqual(active.release,before.release);assert.notEqual(active.version,before.version);}
      await verifyPublic(active.url,build.entries,source,mode);
      await verifyPublic(APP,build.entries,source,mode);
      assert.deepEqual(await readChannel('live',token),active,'Live release changed during exact byte readback');
    }
    console.log('ROTEIVA_SITE_HOSTING_V1 '+JSON.stringify({mode,source,digest:build.digest,version:active.version,release:active.release,
      originalLiveVersion:before.version,originalLiveRelease:before.release,preview:mode==='preview'?active.url:undefined,verifyOnly}));
  }finally{rmSync(tmp,{recursive:true,force:true});}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const action=process.argv[2];
  if(action==='seal'){
    const sha=process.env.GITHUB_SHA;assert.match(sha,SHA);
    writeFileSync(join('dist','roteiva-ci-build.json'),JSON.stringify({sha})+'\n',{flag:'wx',mode:0o644});
    console.log(buildInventory('dist').digest);
  }else{
    Promise.resolve().then(()=>{assert.equal(action,'publish');return writeRelease(process.env);}).catch(()=>{
      console.error('Site release stopped; independently verify the live channel and exact build before any retry.');
      process.exitCode=1;
    });
  }
}
