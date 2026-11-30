// Fullscreen intro owns only interaction locking and the optical reveal.
export function createLensIntro(onSkip:()=>void){
 const html=document.documentElement;
 const overlay=document.querySelector<HTMLElement>('[data-cinematic-intro]')!;
 const label=overlay.querySelector<HTMLElement>('[data-intro-label]')!;
 const skip=overlay.querySelector<HTMLButtonElement>('[data-lens-skip]')!;
 const active=html.classList.contains('lens-active');
 let locked=active,closed=false,timer=0,finishTimer=0;
 const previous=document.activeElement instanceof HTMLElement?document.activeElement:null;
 const siblings=[...document.body.children].filter((el):el is HTMLElement=>el instanceof HTMLElement&&el!==overlay&&!['SCRIPT','STYLE','LINK'].includes(el.tagName)&&!el.inert);
 const unlock=()=>{
   if(closed)return;closed=true;locked=false;clearTimeout(timer);clearTimeout(finishTimer);
   html.classList.remove('lens-active');overlay.hidden=true;overlay.removeAttribute('role');overlay.removeAttribute('aria-modal');overlay.removeAttribute('aria-label');
   siblings.forEach(el=>{if(el.hasAttribute('data-lens-inert')){el.inert=false;el.removeAttribute('data-lens-inert');}});
   removeEventListener('roteiva:lens-timeout',onSkip);overlay.removeEventListener('keydown',onKey);skip.removeEventListener('click',onSkip);
   if(document.activeElement===skip){if(previous&&previous!==document.body&&previous.isConnected)previous.focus({preventScroll:true});else skip.blur();}
 };
 const onKey=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){event.preventDefault();onSkip();}
   if(event.key==='Tab'){event.preventDefault();skip.focus({preventScroll:true});}
 };
 if(active){
   overlay.hidden=false;overlay.setAttribute('role','dialog');overlay.setAttribute('aria-modal','true');overlay.setAttribute('aria-label','Preparando a experiência Roteiva');
   siblings.forEach(el=>{el.inert=true;el.setAttribute('data-lens-inert','');});
   skip.addEventListener('click',onSkip);overlay.addEventListener('keydown',onKey);addEventListener('roteiva:lens-timeout',onSkip);
   skip.focus({preventScroll:true});
 }
 return {
   get locked(){return locked;},
   update(progress:number,text:string){if(locked){overlay.style.setProperty('--scene-progress',String(progress));label.textContent=text;}},
   reveal(done:()=>void){
     if(!locked){done();return;}
     overlay.dataset.state='focus';label.textContent='Foco ajustado';overlay.style.setProperty('--scene-progress','1');
     timer=window.setTimeout(()=>{
       overlay.dataset.state='dive';
       finishTimer=window.setTimeout(()=>{unlock();done();},970);
     },180);
   },
   close:unlock
 };
}
