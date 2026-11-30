import type {SceneBridge} from './scene-bridge';
import type {SceneStage} from './scene-engine';
import {createLensIntro} from './lens-intro';
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
const milestones:Record<SceneStage,[number,string]>={engine:[.12,'Preparando o estúdio'],notebook:[.38,'Construindo a cena'],tablet:[.64,'Preparando os detalhes'],lighting:[.78,'Ajustando a luz'],warmup:[.92,'Finalizando a experiência']};
export function startFilm(){
 const root=document.querySelector<HTMLElement>('[data-film]');if(!root)return;
 const html=document.documentElement,stage=root.querySelector<HTMLElement>('.film-stage')!,device=root.querySelector<HTMLElement>('.film-device')!;
 const beats=[...root.querySelectorAll<HTMLElement>('[data-beat]')];
 const status=root.querySelector<HTMLElement>('[data-scene-status]')!;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),compact=matchMedia('(max-height: 540px) and (orientation: landscape)');
 if(motion.matches||compact.matches){html.classList.remove('film-motion','lens-active');return;}
 let bridge:SceneBridge|undefined,frame=0,disposed=false,ready=false,revealed=false,started=false,visible=true,active=-1,rootTop=0,travel=1,current=0,target=0,last=0,lastSent=-1,lastSize='',previousTime=0,timeout=0,revealTimer=0,phase='boot',maxProgress=0;
 const boundaries=[0,.22,.46,.69,.86];
 const intro=createLensIntro(()=>fallback());
 const setPhase=(value:string)=>{phase=value;root.dataset.phase=value;};
 const milestone=(s:SceneStage)=>{if(disposed||phase==='fallback')return;const [p,name]=milestones[s];maxProgress=Math.max(maxProgress,p);intro.update(maxProgress,name);setPhase(s==='warmup'?'warmup':'loading');};
 const getSize=()=>({width:device.clientWidth,height:device.clientHeight,dpr:Math.min(devicePixelRatio||1,2)});
 const updateSize=()=>{const s=getSize(),key=s.width+':'+s.height+':'+s.dpr;if(key!==lastSize&&s.width>0&&s.height>0){lastSize=key;bridge?.resize(s);}};
 const fallback=()=>{
   if(disposed||phase==='fallback')return;clearTimeout(timeout);clearTimeout(revealTimer);ready=false;bridge?.dispose();bridge=undefined;root.classList.remove('has-webgl');setPhase('fallback');intro.close();status.textContent='Experiência visual alternativa disponível.';measure();
 };
 const applyCopy=(p:number)=>{
   let next=0;boundaries.forEach((b,i)=>{if(p>=b)next=i;});
   if(next!==active){beats.forEach((beat,i)=>{beat.toggleAttribute('data-active',i===next);beat.querySelectorAll<HTMLAnchorElement>('a').forEach(a=>{a.tabIndex=i===next?0:-1;});});active=next;}
   const local=(p-boundaries[next]!)/((boundaries[next+1]??1)-boundaries[next]!||1);
   const alpha=Math.min(1,next===0?1:local*10+.3,next===4?1:(1-local)*10+.3);
   stage.style.setProperty('--film-progress',String(p));
   if(beats[next]){beats[next]!.style.opacity=String(alpha);beats[next]!.style.transform='translateY('+((1-alpha)*10)+'px)';}
 };
 const tick=(time:number)=>{
   frame=0;if(disposed||document.hidden)return;
   const dt=previousTime?Math.min(50,time-previousTime):16;previousTime=time;
   const diff=target-current;current=Math.abs(diff)<.0006?target:current+diff*(1-Math.exp(-dt/70));
   if(current!==last||active<0){applyCopy(current);last=current;}
   if(ready&&visible&&Math.abs(current-lastSent)>.00005){lastSent=current;bridge?.render(current);}
   if(current!==target)frame=requestAnimationFrame(tick);else previousTime=0;
 };
 const schedule=()=>{if(!frame&&!disposed&&!document.hidden)frame=requestAnimationFrame(tick);};
 const measure=()=>{rootTop=root.getBoundingClientRect().top+scrollY;travel=Math.max(1,root.offsetHeight-stage.offsetHeight);target=clamp((scrollY-rootTop)/travel);updateSize();schedule();};
 const onScroll=()=>{target=clamp((scrollY-rootTop)/travel);schedule();};
 const begin=async()=>{
   if(started||disposed||document.hidden||phase==='fallback')return;started=true;
   const nav=navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}};
   if(nav.connection?.saveData||nav.connection?.effectiveType==='slow-2g'){fallback();return;}
   setPhase('loading');status.textContent='Preparando a experiência tridimensional.';
   timeout=window.setTimeout(fallback,20000);
   try{
     const {startScene}=await import('./scene-bridge');if(disposed||phase==='fallback')return;
     const canvas=root.querySelector<HTMLCanvasElement>('.film-canvas')!;
     bridge=startScene(canvas,getSize(),{
       stage:milestone,
       ready(){if(disposed||phase==='fallback')return;ready=true;intro.update(1,'Foco ajustado');lastSent=current;bridge?.render(current);},
       frame(p,dpr){
         if(disposed||phase==='fallback')return;
         root.dataset.renderedProgress=String(p);root.dataset.sceneDpr=String(dpr);
         if(!revealed){revealed=true;clearTimeout(timeout);root.classList.add('has-webgl');setPhase('reveal');root.dataset.sceneReadyMs=String(Math.round(performance.now()));performance.mark('roteiva-scene-ready');status.textContent='Experiência tridimensional pronta.';
           intro.reveal(()=>{if(!disposed&&phase==='reveal'){setPhase('interactive');root.dataset.siteReadyMs=String(Math.round(performance.now()));performance.mark('roteiva-site-interactive');measure();}});
         }
       },
       error:fallback
     });
   }catch{fallback();}
 };
 const observer=new ResizeObserver(measure);
 const io=new IntersectionObserver(([entry])=>{visible=Boolean(entry?.isIntersecting);if(visible){lastSent=-1;schedule();}});io.observe(device);
 const onVisibility=()=>{if(!document.hidden){measure();lastSent=-1;schedule();if(!started&&phase!=='fallback')void begin();}};
 const stop=()=>{
   if(disposed)return;disposed=true;clearTimeout(timeout);clearTimeout(revealTimer);if(frame)cancelAnimationFrame(frame);observer.disconnect();io.disconnect();bridge?.dispose();intro.close();
   removeEventListener('scroll',onScroll);removeEventListener('resize',measure);removeEventListener('pagehide',onPageHide);document.removeEventListener('visibilitychange',onVisibility);motion.removeEventListener('change',onPreference);compact.removeEventListener('change',onPreference);
   html.classList.remove('film-motion');root.classList.remove('has-webgl');beats.forEach(beat=>{beat.removeAttribute('data-active');beat.style.removeProperty('opacity');beat.style.removeProperty('transform');beat.querySelectorAll('a').forEach(a=>a.removeAttribute('tabindex'));});
 };
 const onPageHide=(event:PageTransitionEvent)=>{if(!event.persisted)stop();else if(intro.locked)fallback();};
 const onPreference=()=>{if(motion.matches||compact.matches)stop();};
 measure();current=target;applyCopy(current);observer.observe(root);observer.observe(stage);observer.observe(device);
 addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',measure);addEventListener('pagehide',onPageHide);
 document.addEventListener('visibilitychange',onVisibility);motion.addEventListener('change',onPreference);compact.addEventListener('change',onPreference);
 // Start after the initial paint, regardless of whether the visitor scrolls.
 requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!disposed)void begin();}));
}
