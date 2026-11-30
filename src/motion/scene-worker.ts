import {createSceneEngine,type SceneEngine,type SceneSize} from './scene-engine';
type Input={type:'init';canvas:OffscreenCanvas;size:SceneSize}|{type:'render';p:number}|{type:'resize';size:SceneSize}|{type:'dispose'};
const scope=self as unknown as {onmessage:((event:MessageEvent<Input>)=>void)|null;postMessage:(message:unknown)=>void};
const abort=new AbortController();let engine:SceneEngine|undefined,latestSize:SceneSize|undefined;
scope.onmessage=event=>{
 const m=event.data;
 if(m.type==='init'){
  latestSize=m.size;
  void createSceneEngine(m.canvas,m.size,stage=>scope.postMessage({type:'stage',stage}),abort.signal,()=>scope.postMessage({type:'error',message:'Contexto gráfico perdido'})).then(result=>{
   if(abort.signal.aborted){result.dispose();return;}engine=result;if(latestSize)engine.resize(latestSize);scope.postMessage({type:'ready'});
  }).catch(()=>scope.postMessage({type:'error',message:'Cena indisponível'}));
 }else if(m.type==='dispose'){abort.abort();engine?.dispose();}
 else if(m.type==='resize'){latestSize=m.size;engine?.resize(m.size);}
 else if(m.type==='render'&&engine){try{engine.render(m.p);scope.postMessage({type:'frame',p:m.p,dpr:engine.quality()});}catch{scope.postMessage({type:'error',message:'Cena indisponível'});}}
};
