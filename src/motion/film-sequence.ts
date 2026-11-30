import manifest from './sequence-manifest.json';
type Atlas={url:string;bytes:number;cols:number;rows:number;count:number;start:number;step:number};
type Profile={width:number;height:number;lowWidth:number;lowHeight:number;poster:{url:string;bytes:number};low:Atlas[];high:Atlas[]};
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
const media='(max-width: 768px) and (orientation: portrait)';
export function mountSequence(root:HTMLElement,canvas:HTMLCanvasElement){
  const context=canvas.getContext('2d',{alpha:true});
  if(!context)return;
  const mq=matchMedia(media),nav=navigator as Navigator & {connection?:{saveData?:boolean;effectiveType?:string}};
  const light=nav.connection?.saveData||['2g','slow-2g'].includes(nav.connection?.effectiveType??'');
  let profile:Profile=mq.matches?manifest.profiles.mobile:manifest.profiles.desktop;
  let generation=0,disposed=false,visible=true,desired=0,drawn=-1,drawnQuality='',frame=0,scrolling=false;
  let highActive=0,lowActive=0,stamp=0;
  const low=new Map<Atlas,HTMLImageElement>(),high=new Map<Atlas,{image:HTMLImageElement;stamp:number}>();
  const pending=new Set<Atlas>(),failed=new Set<Atlas>();
  const bounds=()=>canvas.getBoundingClientRect();
  function resize(){
    const r=bounds();if(!r.width||!r.height)return;
    const dpr=Math.min(devicePixelRatio||1,mq.matches?2:1.5);
    const backingScale=Math.min(dpr,profile.width/r.width,profile.height/r.height);
    canvas.width=Math.max(1,Math.round(r.width*backingScale));
    canvas.height=Math.max(1,Math.round(r.height*backingScale));
    drawn=-1;requestDraw();
  }
  const best=(entries:Iterable<[Atlas,HTMLImageElement]>,index:number)=>{
    let result:{atlas:Atlas;image:HTMLImageElement;index:number;offset:number;distance:number}|undefined;
    for(const [atlas,image] of entries){
      const offset=clamp(Math.round((index-atlas.start)/atlas.step),0,atlas.count-1);
      const actual=atlas.start+offset*atlas.step,distance=Math.abs(actual-index);
      if(!result||distance<result.distance)result={atlas,image,index:actual,offset,distance};
    }
    return result;
  };
  function paint(){
    frame=0;if(disposed||!visible||document.hidden||!canvas.width||!canvas.height)return;
    const index=Math.round(desired*(manifest.frameCount-1));
    if(index===0){root.classList.remove('has-sequence');canvas.dataset.frame='0';canvas.dataset.quality='poster';drawn=-1;return;}
    const base=best(low,index),detail=best(Array.from(high,([atlas,item])=>[atlas,item.image] as [Atlas,HTMLImageElement]),index);
    // Never let a distant high-resolution frame override a closer low-resolution frame.
    const choice=detail&&detail.distance<=(base?.distance??Infinity)&&detail.distance<=2?detail:base;
    if(!choice)return;
    const quality=choice===detail?'high':'low';
    if(choice.index===drawn&&quality===drawnQuality)return;
    const w=quality==='high'?profile.width:profile.lowWidth,h=quality==='high'?profile.height:profile.lowHeight;
    const scale=Math.min(canvas.width/w,canvas.height/h),dw=w*scale,dh=h*scale;
    context!.clearRect(0,0,canvas.width,canvas.height);
    context!.drawImage(choice.image,(choice.offset%choice.atlas.cols)*w,Math.floor(choice.offset/choice.atlas.cols)*h,w,h,(canvas.width-dw)/2,(canvas.height-dh)/2,dw,dh);
    if(quality==='high'){const item=high.get(choice.atlas);if(item)item.stamp=++stamp;}
    drawn=choice.index;drawnQuality=quality;
    root.classList.add('has-sequence');
    canvas.dataset.frame=String(drawn);canvas.dataset.quality=quality;
  }
  function requestDraw(){if(!frame&&!disposed&&visible&&!document.hidden)frame=requestAnimationFrame(paint);}
  const nearest=(list:Atlas[],index:number)=>[...list].sort((a,b)=>{
    const distance=(s:Atlas)=>Math.max(s.start-index,0,index-(s.start+(s.count-1)*s.step));
    return distance(a)-distance(b)||a.start-b.start;
  });
  function load(atlas:Atlas,quality:'low'|'high'){
    pending.add(atlas);const version=generation;
    if(quality==='low')lowActive++;else highActive++;
    const image=new Image();image.decoding='async';
    image.fetchPriority=quality==='low'&&atlas.start===0?'high':scrolling&&Math.abs(atlas.start-Math.round(desired*(manifest.frameCount-1)))<24?'auto':'low';
    image.src=atlas.url;
    void image.decode().then(()=>{
      if(disposed||version!==generation)return;
      if(quality==='low')low.set(atlas,image);
      else{
        high.set(atlas,{image,stamp:++stamp});
        // At most two decoded high-resolution atlases; low sequence remains available for reverse seeks.
        while(high.size>2){const oldest=[...high].sort((a,b)=>a[1].stamp-b[1].stamp)[0];if(oldest)high.delete(oldest[0]);}
      }
      requestDraw();
    }).catch(()=>{if(version===generation)failed.add(atlas);}).finally(()=>{
      if(disposed||version!==generation)return;
      pending.delete(atlas);if(quality==='low')lowActive--;else highActive--;
      pump();
    });
  }
  function pump(){
    if(disposed||!visible||document.hidden)return;
    const index=Math.round(desired*(manifest.frameCount-1));
    const order=nearest(profile.low,index);
    if(!low.size&&!pending.has(profile.low[0]!)&&!failed.has(profile.low[0]!))load(profile.low[0]!,'low');
    while(lowActive<2){const next=order.find(a=>!low.has(a)&&!pending.has(a)&&!failed.has(a));if(!next)break;load(next,'low');}
    // No high resolution requests compete with the lightweight opening/overview.
    if(light||low.size===0||highActive>0)return;
    const nearby=nearest(profile.high,index).slice(0,2);
    const detail=nearby.find((a,i)=>!high.has(a)&&!pending.has(a)&&!failed.has(a)&&(i===0||Math.abs(a.start-index)<=6));
    if(detail)load(detail,'high');
  }
  function render(p:number){desired=clamp(p,0,1);if(desired>0)scrolling=true;requestDraw();pump();}
  function reset(){
    generation++;profile=mq.matches?manifest.profiles.mobile:manifest.profiles.desktop;
    low.clear();high.clear();pending.clear();failed.clear();lowActive=highActive=0;drawn=-1;drawnQuality='';
    root.classList.remove('has-sequence');resize();pump();
  }
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  const io=new IntersectionObserver(([entry])=>{visible=Boolean(entry?.isIntersecting);if(visible){requestDraw();pump();}});io.observe(canvas);
  const onVisibility=()=>{if(!document.hidden){requestDraw();pump();}};
  mq.addEventListener('change',reset);document.addEventListener('visibilitychange',onVisibility);
  resize();pump();
  return {render,dispose(){disposed=true;generation++;if(frame)cancelAnimationFrame(frame);observer.disconnect();io.disconnect();mq.removeEventListener('change',reset);document.removeEventListener('visibilitychange',onVisibility);low.clear();high.clear();pending.clear();failed.clear();root.classList.remove('has-sequence');}};
}
