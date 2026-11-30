import type {SceneSize,SceneStage,SceneEngine} from './scene-engine';
export type SceneBridge={render:(p:number)=>void;resize:(s:SceneSize)=>void;dispose:()=>void};
type Callbacks={stage:(s:SceneStage)=>void;ready:()=>void;frame:(p:number,dpr:number)=>void;error:()=>void};
export function startScene(canvas:HTMLCanvasElement,size:SceneSize,callbacks:Callbacks):SceneBridge{
 let disposed=false,worker:Worker|undefined,engine:SceneEngine|undefined,busy=false,queued:number|undefined,latestSize=size;
 const abort=new AbortController();
 const render=(p:number)=>{
  if(disposed)return;
  if(worker){if(busy){queued=p;return;}busy=true;worker.postMessage({type:'render',p});}
  else if(engine){try{engine.render(p);callbacks.frame(p,engine.quality());}catch{callbacks.error();}}
 };
 const dispose=()=>{if(disposed)return;disposed=true;abort.abort();worker?.terminate();engine?.dispose();};
 const main=(target:HTMLCanvasElement)=>{
   void import('./scene-engine').then(({createSceneEngine})=>createSceneEngine(target,latestSize,callbacks.stage,abort.signal,callbacks.error)).then(result=>{if(disposed){result.dispose();return;}engine=result;engine.resize(latestSize);callbacks.ready();}).catch(()=>{if(!disposed)callbacks.error();});
 };
 if(typeof canvas.transferControlToOffscreen==='function'&&typeof Worker!=='undefined'){
   try{
     worker=new Worker(new URL('./scene-worker.ts',import.meta.url),{type:'module'});
     const offscreen=canvas.transferControlToOffscreen();
     canvas.dataset.engine='worker';
     let initialized=false,fellBack=false;
     const fallback=()=>{
       if(disposed||fellBack)return;
       if(initialized){callbacks.error();return;}
       fellBack=true;worker?.terminate();worker=undefined;busy=false;queued=undefined;
       const replacement=canvas.cloneNode(false) as HTMLCanvasElement;replacement.dataset.engine='main';canvas.replaceWith(replacement);main(replacement);
     };
     worker.onmessage=event=>{
       if(disposed)return;const m=event.data;
       if(m.type==='stage')callbacks.stage(m.stage);
       else if(m.type==='ready'){initialized=true;callbacks.ready();}
       else if(m.type==='frame'){busy=false;callbacks.frame(m.p,m.dpr);if(queued!==undefined){const p=queued;queued=undefined;render(p);}}
       else if(m.type==='error')fallback();
     };
     worker.onerror=event=>{event.preventDefault();fallback();};
     worker.postMessage({type:'init',canvas:offscreen,size},[offscreen]);
   }catch{worker?.terminate();worker=undefined;const replacement=canvas.cloneNode(false) as HTMLCanvasElement;replacement.dataset.engine='main';canvas.replaceWith(replacement);main(replacement);}
 }else{canvas.dataset.engine='main';main(canvas);}
 return {render,resize(s){latestSize=s;if(disposed)return;if(worker)worker.postMessage({type:'resize',size:s});else engine?.resize(s);},dispose};
}
