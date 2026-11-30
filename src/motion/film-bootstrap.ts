import { mountSequence } from './film-sequence';
const clamp=(v:number)=>Math.max(0,Math.min(1,v));
export function startFilm(){
 const root=document.querySelector<HTMLElement>('[data-film]');if(!root)return;
 const html=document.documentElement,stage=root.querySelector<HTMLElement>('.film-stage')!;
 const beats=[...root.querySelectorAll<HTMLElement>('[data-beat]')],canvas=root.querySelector<HTMLCanvasElement>('canvas')!;
 const motion=matchMedia('(prefers-reduced-motion: reduce)'),compact=matchMedia('(max-height: 540px) and (orientation: landscape)');
 let frame=0,disposed=false,active=-1,rootTop=0,travel=1;
 const boundaries=[0,.22,.46,.69,.86];
 if(motion.matches||compact.matches){html.classList.remove('film-motion');return;}
 const sequence=mountSequence(root,canvas);
 if(!sequence){html.classList.remove('film-motion');return;}
 const apply=()=>{
   frame=0;if(disposed||document.hidden)return;
   const p=clamp((scrollY-rootTop)/travel);
   let next=0;boundaries.forEach((b,i)=>{if(p>=b)next=i;});
   if(next!==active){
     beats.forEach((beat,i)=>{beat.toggleAttribute('data-active',i===next);beat.querySelectorAll<HTMLAnchorElement>('a').forEach(a=>{a.tabIndex=i===next?0:-1;});});
     active=next;
   }
   const local=(p-boundaries[next]!)/((boundaries[next+1]??1)-boundaries[next]!||1);
   const alpha=Math.min(1,next===0?1:local*12+.25,next===4?1:(1-local)*12+.25);
   stage.style.setProperty('--film-progress',String(p));
   if(beats[next]){beats[next]!.style.opacity=String(alpha);beats[next]!.style.transform='translateY('+((1-alpha)*10)+'px)';}
   sequence.render(p);
 };
 const schedule=()=>{if(!frame&&!disposed&&!document.hidden)frame=requestAnimationFrame(apply);};
 const measure=()=>{rootTop=root.getBoundingClientRect().top+scrollY;travel=Math.max(1,root.offsetHeight-stage.offsetHeight);schedule();};
 const observer=new ResizeObserver(measure);
 const stop=()=>{
   if(disposed)return;disposed=true;if(frame)cancelAnimationFrame(frame);
   observer.disconnect();sequence.dispose();
   removeEventListener('scroll',schedule);removeEventListener('resize',measure);removeEventListener('pagehide',onPageHide);
   document.removeEventListener('visibilitychange',schedule);motion.removeEventListener('change',onPreference);compact.removeEventListener('change',onPreference);
   html.classList.remove('film-motion');
   beats.forEach(beat=>{beat.removeAttribute('data-active');beat.style.removeProperty('opacity');beat.style.removeProperty('transform');beat.querySelectorAll('a').forEach(a=>a.removeAttribute('tabindex'));});
 };
 const onPageHide=(event:PageTransitionEvent)=>{if(!event.persisted)stop();};
 const onPreference=()=>{if(motion.matches||compact.matches)stop();};
 html.classList.add('film-motion');measure();
 observer.observe(root);observer.observe(stage);
 addEventListener('scroll',schedule,{passive:true});addEventListener('resize',measure);addEventListener('pagehide',onPageHide);
 document.addEventListener('visibilitychange',schedule);motion.addEventListener('change',onPreference);compact.addEventListener('change',onPreference);
}
