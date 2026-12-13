import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {buildInventory,deployArgs,makeHostingConfig,readChannel,releaseIdentity,PROJECT} from './site-release.mjs';
const conf=JSON.parse(readFileSync(new URL('../firebase.json',import.meta.url)));
test('preview is always expiring and isolated from live channels and Auth domains',()=>{
  const cfg=makeHostingConfig(conf,'preview');
  assert.deepEqual(Object.keys(cfg),['hosting']);
  assert.deepEqual(cfg.hosting.headers[0].headers.at(-1),{key:'X-Robots-Tag',value:'noindex, nofollow, noarchive'});
  assert.doesNotMatch(JSON.stringify(makeHostingConfig(conf,'prod')),/noindex/);
  const dev=deployArgs('preview','firebase.json','ignored');
  assert.deepEqual(dev.slice(0,7),['hosting:channel:deploy','ci-dev','--only','website','--expires','24h','--no-authorized-domains']);
  assert.deepEqual(deployArgs('prod','firebase.json','reviewed').slice(0,5),['deploy','--only','hosting:website','--message','reviewed']);
  assert.throws(()=>makeHostingConfig({...conf,hosting:{...conf.hosting,rewrites:[{function:'anything'}]}},'preview'));
});
test('rejects wrong actor and target before any provider authentication',()=>{
  const e={GITHUB_REPOSITORY:'EwertonMendes/roteiva-site',GITHUB_REPOSITORY_ID:'1476205677',GITHUB_REF:'refs/heads/master',
    GITHUB_EVENT_NAME:'workflow_dispatch',GITHUB_ACTOR_ID:'33728924',GITHUB_TRIGGERING_ACTOR:'EwertonMendes',
    GITHUB_SHA:'a'.repeat(40),SITE_EXPECTED_SHA:'a'.repeat(40),SITE_QA_DIGEST:'b'.repeat(64),
    SITE_RELEASE_MODE:'prod',SITE_CONFIRMATION:'PUBLICAR SITE ROTEIVA PROD',FIREBASE_PROJECT_ID:PROJECT,
    FIREBASE_HOSTING_SITE_ID:PROJECT,PRODUCTION_DOMAIN_READY:'true'};
  assert.doesNotThrow(()=>releaseIdentity(e));
  assert.throws(()=>releaseIdentity({...e,GITHUB_EVENT_NAME:'push'}));
  assert.throws(()=>releaseIdentity({...e,GITHUB_TRIGGERING_ACTOR:'other'}));
  assert.throws(()=>releaseIdentity({...e,FIREBASE_PROJECT_ID:'roteiva-web-dev'}));
});
test('file manifest detects changed bytes and refuses hidden content',t=>{
  const p=mkdtempSync(join(tmpdir(),'roteiva-site-test-'));t.after(()=>rmSync(p,{recursive:true,force:true}));
  writeFileSync(join(p,'index.html'),'first');writeFileSync(join(p,'roteiva-ci-build.json'),'{}');
  const d=buildInventory(p).digest;writeFileSync(join(p,'index.html'),'second');assert.notEqual(buildInventory(p).digest,d);
  writeFileSync(join(p,'.env'),'bogus');assert.throws(()=>buildInventory(p));
});
test('canonical preview read never mistakes live for DEV and never writes',async()=>{
  const prefix='projects/'+PROJECT+'/sites/'+PROJECT+'/';
  const result=async(url,opts)=>{
    assert.equal(opts.method,'GET');assert.ok(url.endsWith('/channels/ci-dev'));
    return {ok:true,json:async()=>({name:prefix+'channels/ci-dev',url:'https://'+PROJECT+'--ci-dev-valid.web.app',
      expireTime:new Date(Date.now()+3600_000).toISOString(),release:{name:prefix+'channels/ci-dev/releases/1234567890',
        version:{name:prefix+'versions/abcdefab'},type:'DEPLOY'}})};
  };
  assert.equal((await readChannel('ci-dev','synthetic_firebase_access_token',result)).version,'abcdefab');
  await assert.rejects(readChannel('unreviewed','synthetic_firebase_access_token',result));
});
test('GitHub workflow has no artifact storage or automatic live deploy',()=>{
  const wf=readFileSync(new URL('../.github/workflows/site.yml',import.meta.url),'utf8');
  const job=wf.slice(wf.indexOf('  deploy:'));
  assert.match(job,/github\.event_name == 'workflow_dispatch'/);
  assert.match(job,/github\.actor_id == '33728924' && github\.triggering_actor == 'EwertonMendes'/);
  assert.match(job,/inputs\.sha == github\.sha/);
  assert.match(job,/name: production/);
  assert.doesNotMatch(wf,/upload-artifact|download-artifact|hosting:sites:create/);
});
