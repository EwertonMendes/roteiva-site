import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
gsap.registerPlugin(ScrollTrigger);
export function mountScroll(root: HTMLElement, update: (p:number)=>void) {
  const state={p:0};
  const tween=gsap.to(state,{p:1,ease:'none',onUpdate:()=>update(state.p),scrollTrigger:{trigger:root,start:'top top',end:'bottom bottom',scrub:.55,invalidateOnRefresh:true}});
  return {dispose(){tween.scrollTrigger?.kill();tween.kill();}};
}
