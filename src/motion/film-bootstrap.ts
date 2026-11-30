const clamp=(v:number)=>Math.max(0,Math.min(1,v));
type NetworkNavigator=Navigator & {deviceMemory?:number;connection?:{saveData?:boolean;effectiveType?:string}};
export function startFilm(){
  const root=document.querySelector<HTMLElement>('[data-film]');
  if(!root)return;
  const html=document.documentElement,stage=root.querySelector<HTMLElement>('.film-stage')!;
  const beats=[...root.querySelectorAll<HTMLElement>('[data-beat]')];
  const canvas=root.querySelector<HTMLCanvasElement>('canvas')!;
  const motion=matchMedia('(prefers-reduced-motion: reduce)'),compact=matchMedia('(max-height: 540px) and (orientation: landscape)');
  const nav=navigator as NetworkNavigator;
  const constrained=nav.connection?.saveData||['slow-2g','2g'].includes(nav.connection?.effectiveType??'')||(nav.deviceMemory!==undefined&&nav.deviceMemory<2);
  let frame=0,disposed=false,loading=false,active=-1,last=-1,current=0,target=0,rootTop=0,travel=1,previousTime=0;
  let world:{render:(p:number)=>void;dispose:()=>void}|undefined;
  let idle:number|undefined;
  const abort=new AbortController();
  const boundaries=[0,.22,.46,.69,.86];
  const posterReview=root.querySelector<HTMLImageElement>('.poster-review')!;
  const posterTablet=root.querySelector<HTMLImageElement>('.poster-tablet img')!;
  const revealImage=(img:HTMLImageElement)=>{if(!img.hasAttribute('src')&&img.dataset.src)img.src=img.dataset.src;};
  const apply=(p:number)=>{
    if(p===last)return;last=p;
    let next=0;boundaries.forEach((b,i)=>{if(p>=b)next=i;});
    if(next!==active){
      beats.forEach((beat,i)=>{beat.toggleAttribute('data-active',i===next);beat.querySelectorAll<HTMLAnchorElement>('a').forEach(a=>{a.tabIndex=i===next?0:-1;});});
      active=next;
    }
    const local=(p-boundaries[next]!)/((boundaries[next+1]??1)-boundaries[next]!||1);
    const visible=Math.min(1,next===0?1:local*10+.2,next===4?1:(1-local)*10+.2);
    stage.style.setProperty('--film-progress',String(p));
    if(beats[next]){beats[next]!.style.opacity=String(visible);beats[next]!.style.transform='translateY('+((1-visible)*12)+'px)';}
    if(p>.12)revealImage(posterReview);
    if(p>.52)revealImage(posterTablet);
    stage.style.setProperty('--poster-ry',(-22+Math.sin(p*Math.PI*2)*22)+'deg');
    stage.style.setProperty('--poster-rx',(7*Math.cos(p*5))+'deg');
    stage.style.setProperty('--poster-scale',String(1+Math.sin(p*Math.PI)*.64));
    stage.style.setProperty('--lid-angle',(-32*Math.max(0,1-p*7))+'deg');
    stage.style.setProperty('--review-alpha',String(clamp((p-.39)*15)));
    stage.style.setProperty('--tablet-alpha',String(clamp((p-.74)/.2)));
    world?.render(p);
  };
  const measure=()=>{rootTop=root.getBoundingClientRect().top+scrollY;travel=Math.max(1,root.offsetHeight-stage.offsetHeight);target=clamp((scrollY-rootTop)/travel);};
  const tick=(time:number)=>{
    frame=0;if(disposed||document.hidden)return;
    const dt=previousTime?Math.min(48,time-previousTime):16;previousTime=time;
    const difference=target-current;
    current=Math.abs(difference)<.0005?target:current+difference*(1-Math.exp(-dt/75));
    apply(current);
    if(current!==target)frame=requestAnimationFrame(tick);else previousTime=0;
  };
  const schedule=()=>{if(!frame&&!disposed&&!document.hidden)frame=requestAnimationFrame(tick);};
  const load=async()=>{
    if(loading||disposed||constrained||document.hidden||motion.matches||compact.matches)return;
    loading=true;
    try{
      const {mountFilmWorld}=await import('./film-world');
      if(disposed)return;
      world=await mountFilmWorld(canvas,ready=>{if(!disposed)root.classList.toggle('has-webgl',ready);},abort.signal);
      if(disposed){world?.dispose();return;}
      world?.render(current);
    }catch{root.classList.remove('has-webgl');}
  };
  const onScroll=()=>{
    target=clamp((scrollY-rootTop)/travel);schedule();
    // The animation is scroll-driven; begin enhancement when the user approaches it.
    if(target>0&&target<1)void load();
  };
  const onResize=()=>{measure();schedule();};
  const onVisibility=()=>{if(!document.hidden){measure();schedule();}};
  const stop=()=>{
    if(disposed)return;disposed=true;abort.abort();
    if(frame)cancelAnimationFrame(frame);
    if(idle!==undefined&&'cancelIdleCallback' in window)window.cancelIdleCallback(idle);
    world?.dispose();observer.disconnect();
    removeEventListener('scroll',onScroll);removeEventListener('resize',onResize);removeEventListener('pagehide',onPageHide);
    document.removeEventListener('visibilitychange',onVisibility);
    motion.removeEventListener('change',onPreference);compact.removeEventListener('change',onPreference);
    html.classList.remove('film-motion');root.classList.remove('has-webgl');
    beats.forEach(beat=>{beat.removeAttribute('data-active');beat.style.removeProperty('opacity');beat.style.removeProperty('transform');beat.querySelectorAll('a').forEach(a=>a.removeAttribute('tabindex'));});
  };
  const onPreference=()=>{if(motion.matches||compact.matches)stop();};
  const onPageHide=(event:PageTransitionEvent)=>{if(!event.persisted)stop();};
  const observer=new ResizeObserver(onResize);
  if(motion.matches||compact.matches){html.classList.remove('film-motion');return;}
  html.classList.add('film-motion');
  measure();current=target;apply(current);
  observer.observe(root);observer.observe(stage);
  addEventListener('scroll',onScroll,{passive:true});addEventListener('resize',onResize);
  addEventListener('pagehide',onPageHide);document.addEventListener('visibilitychange',onVisibility);
  motion.addEventListener('change',onPreference);compact.addEventListener('change',onPreference);
  // No idle deadline forces expensive WebGL work during the critical path.
  // On touch/constrained hardware, the lightweight poster is the initial experience.
  const eager=matchMedia('(hover:hover) and (pointer:fine)').matches&&(nav.hardwareConcurrency??0)>=8&&(nav.deviceMemory??8)>=8&&!constrained;
  const afterLoad=()=>{if(eager&&'requestIdleCallback' in window)idle=window.requestIdleCallback(()=>{if(target<1)void load();});};
  if(document.readyState==='complete')afterLoad();else addEventListener('load',afterLoad,{once:true});
  if(current>0&&current<1)void load();
}
