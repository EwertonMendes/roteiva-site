const clamp = (v: number) => Math.max(0, Math.min(1, v));
export function startFilm() {
  const root = document.querySelector<HTMLElement>('[data-film]');
  if (!root || matchMedia('(prefers-reduced-motion: reduce)').matches || matchMedia('(max-height: 540px) and (orientation: landscape)').matches) return;
  const stage = root.querySelector<HTMLElement>('.film-stage')!;
  const beats = [...root.querySelectorAll<HTMLElement>('[data-beat]')];
  const index = root.querySelector<HTMLElement>('.film-index')!;
  const canvas = root.querySelector<HTMLCanvasElement>('canvas')!;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia('(max-height: 540px) and (orientation: landscape)');
  let frame = 0, disposed = false;
  let world: { render: (p: number) => void; dispose: () => void } | undefined;
  let controller: { dispose: () => void } | undefined;
  let active = -1;
  const boundaries = [0,.22,.46,.69,.86];
  const update = (p: number) => {
    p = clamp(p);
    let next = 0;
    boundaries.forEach((b,i) => { if (p >= b) next=i; });
    if (next !== active) {
      beats.forEach((beat,i) => { beat.toggleAttribute('data-active',i===next); });
      index.textContent = String(next+1).padStart(2,'0')+' / 05';
      active=next;
    }
    const local = (p-boundaries[next]!)/((boundaries[next+1]??1)-boundaries[next]! || 1);
    const visible = Math.min(1, next===0?1:local*10+.2, next===4?1:(1-local)*10+.2);
    stage.style.setProperty('--film-progress',String(p));
    if (beats[next]) { beats[next]!.style.opacity=String(visible); beats[next]!.style.transform='translateY('+((1-visible)*12)+'px)'; }
    stage.style.setProperty('--poster-ry',(-22+Math.sin(p*Math.PI*2)*22)+'deg');
    stage.style.setProperty('--poster-rx',(7*Math.cos(p*5))+'deg');
    stage.style.setProperty('--poster-scale',String(1+Math.sin(p*Math.PI)*.64));
    stage.style.setProperty('--lid-angle',(-32*Math.max(0,1-p*7))+'deg');
    stage.style.setProperty('--review-alpha',String(clamp((p-.39)*15)));
    world?.render(p);
  };
  const nativeUpdate = () => {
    frame=0;
    const rect=root.getBoundingClientRect();
    update(clamp(-rect.top/Math.max(1,root.offsetHeight-stage.offsetHeight)));
  };
  const schedule=()=>{ if(!frame)frame=requestAnimationFrame(nativeUpdate); };
  const stop = () => {
    disposed=true;
    removeEventListener('scroll',schedule); removeEventListener('resize',schedule);
    motion.removeEventListener('change',onPreference); compact.removeEventListener('change',onPreference);
    if(frame)cancelAnimationFrame(frame);
    controller?.dispose();world?.dispose();root.classList.remove('is-motion','has-webgl');
    beats.forEach(beat=>{beat.removeAttribute('data-active');beat.style.removeProperty('opacity');beat.style.removeProperty('transform');});
  };
  const onPreference=()=>{if(motion.matches||compact.matches)stop();};
  root.classList.add('is-motion');nativeUpdate();
  addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);
  motion.addEventListener('change',onPreference);compact.addEventListener('change',onPreference);
  addEventListener('pagehide',stop,{once:true});
  const load = async () => {
    try {
      if(disposed)return;
      const { mountFilmWorld } = await import('./film-world');
      if(disposed)return;
      world=await mountFilmWorld(canvas,()=>{root.classList.remove('has-webgl');});
      if(disposed){world?.dispose();return;}
      if(world)root.classList.add('has-webgl');
      nativeUpdate();
    } catch { root.classList.remove('has-webgl'); }
    try {
      if(disposed)return;
      const { mountScroll }=await import('./film-scroll');
      if(disposed)return;
      controller=mountScroll(root,update);
      removeEventListener('scroll',schedule);removeEventListener('resize',schedule);
      if(frame)cancelAnimationFrame(frame);
    } catch { /* native scroll remains available */ }
  };
  // Paint the lightweight poster and HTML first, then progressively enhance.
  requestAnimationFrame(()=>requestAnimationFrame(()=>{void load();}));
}
