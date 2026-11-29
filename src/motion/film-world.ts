import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

type World = {render:(p:number)=>void;dispose:()=>void};
const smooth=(v:number)=>{v=THREE.MathUtils.clamp(v,0,1);return v*v*(3-2*v);};
const lerp=THREE.MathUtils.lerp;
const ramp=(p:number,a:number,b:number)=>smooth((p-a)/(b-a));
export async function mountFilmWorld(canvas:HTMLCanvasElement, fallback:()=>void):Promise<World|undefined>{
  let renderer:THREE.WebGLRenderer;
  try {renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});}catch{return undefined;}
  renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.3;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(36,1,.05,100);
  const group=new THREE.Group();scene.add(group);
  const geometry:THREE.BufferGeometry[]=[];const materials:THREE.Material[]=[];const textures:THREE.Texture[]=[];
  const mat=(color:number,metalness=0,roughness=.6)=>{const m=new THREE.MeshStandardMaterial({color,metalness,roughness});materials.push(m);return m;};
  const metal=mat(0x9b9b9b,.62,.32), edge=mat(0x242424,.45,.35), black=mat(0x080808,0,.5), key=mat(0x181818,.1,.55);
  const box=(parent:THREE.Object3D,w:number,h:number,d:number,r:number,m:THREE.Material,x=0,y=0,z=0)=>{
    const g=new RoundedBoxGeometry(w,h,d,3,r);geometry.push(g);const mesh=new THREE.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  };
  box(group,4.6,.13,3.02,.06,metal,0,-.05,0.08);
  box(group,4.52,.026,2.92,.012,edge,0,.03,.08);
  box(group,3.8,.025,1.28,.012,black,0,.053,-.40);
  for(let row=0;row<5;row++)for(let col=0;col<13;col++){
    box(group,.249,.027,.18,.009,key,(col-6)*.282,.073,-.91+row*.24);
  }
  box(group,1.55,.022,.92,.009,metal,0,.06,.91);
  box(group,3.86,.10,.15,.045,edge,0,.015,-1.38);
  const lid=new THREE.Group();lid.position.set(0,.07,-1.41);group.add(lid);
  box(lid,4.58,2.92,.105,.055,metal,0,1.46,0);
  box(lid,4.45,2.79,.035,.017,black,0,1.46,.065);
  // Replace the two local mock images with actual anonymized Roteiva screen captures later.
  const loader=new THREE.TextureLoader();
  let dashboard:THREE.Texture,review:THREE.Texture;
  try{
    dashboard=await loader.loadAsync('/cinematic/dashboard.svg');textures.push(dashboard);
    review=await loader.loadAsync('/cinematic/review.svg');textures.push(review);
  }catch{geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();return undefined;}
  for(const tex of textures){tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());}
  const screenGeom=new THREE.PlaneGeometry(4.25,2.66);geometry.push(screenGeom);
  const screenMat=new THREE.MeshBasicMaterial({map:dashboard,toneMapped:false});materials.push(screenMat);
  const screen=new THREE.Mesh(screenGeom,screenMat);screen.position.set(0,1.46,.086);lid.add(screen);
  const reviewMat=new THREE.MeshBasicMaterial({map:review,toneMapped:false,transparent:true,opacity:0,depthWrite:false});materials.push(reviewMat);
  const reviewScreen=new THREE.Mesh(screenGeom,reviewMat);reviewScreen.position.set(0,1.46,.089);reviewScreen.renderOrder=1;lid.add(reviewScreen);
  // A persistent second device enters the same world for the closing shot.
  const tablet=new THREE.Group();scene.add(tablet);
  box(tablet,1.72,2.35,.10,.045,metal);
  box(tablet,1.63,2.26,.04,.019,black,0,0,.06);
  const tg=new THREE.PlaneGeometry(1.53,1.91);geometry.push(tg);
  const tm=new THREE.MeshBasicMaterial({map:review,toneMapped:false});materials.push(tm);
  const ts=new THREE.Mesh(tg,tm);ts.position.z=.087;tablet.add(ts);
  const hemi=new THREE.HemisphereLight(0xffffff,0x555555,2.1);scene.add(hemi);
  const light=(color:number,intensity:number,x:number,y:number,z:number)=>{const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);};
  light(0xffffff,3.1,-5,7,6);light(0xffffff,2.7,5,2,-5);light(0xdddddd,1.6,2,5,2);
  let p=0,alive=true,visible=true,contextLost=false,frame=0;
  const resize=()=>{const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;renderer.setPixelRatio(Math.min(devicePixelRatio,rect.width<600?1.25:1.75));renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();draw(p);};
  const draw=(v:number)=>{
    if(!alive||!visible||document.hidden||contextLost)return;
    p=v;
    const open=ramp(v,0,.17), approach=ramp(v,.19,.43), exit=ramp(v,.64,.92);
    // Same model and camera throughout; no per-section canvas or hard reset.
    lid.rotation.x=lerp(Math.PI/2-.25,-.12,open);
    group.rotation.set(.06-.11*approach,lerp(-.66,.08,open)+.20*Math.sin(v*Math.PI*2),.025*Math.sin(v*Math.PI));
    group.position.set(-.72*exit,-.45,0);
    reviewMat.opacity=ramp(v,.40,.52);
    tablet.visible=v>.77;
    tablet.position.set(lerp(5,2.05,exit),.43,.7);tablet.rotation.y=lerp(-.5,-.12,exit);
    const narrow=camera.aspect<1.2;
    const fit=Math.max(1,1.50/camera.aspect);
    const distance=lerp(9.6,4.9,approach)+exit*4.9;
    camera.position.set(lerp(2.8,0,open)+.42*Math.sin(v*6),lerp(3.2,1.35,approach)+exit*.65,distance*fit);
    camera.lookAt(narrow?0:.3*exit,.75+approach*.7-exit*.4,-.35);
    renderer.render(scene,camera);
  };
  const render=(v:number)=>{p=v;if(!frame)frame=requestAnimationFrame(()=>{frame=0;draw(p);});};
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  const io=new IntersectionObserver(([entry])=>{visible=Boolean(entry?.isIntersecting);if(visible)render(p);});io.observe(canvas);
  const onVisibility=()=>{if(!document.hidden)render(p);};
  const lost=(event:Event)=>{event.preventDefault();contextLost=true;fallback();};
  canvas.addEventListener('webglcontextlost',lost);
  document.addEventListener('visibilitychange',onVisibility);
  resize();
  return {render,dispose(){alive=false;if(frame)cancelAnimationFrame(frame);observer.disconnect();io.disconnect();canvas.removeEventListener('webglcontextlost',lost);document.removeEventListener('visibilitychange',onVisibility);geometry.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());renderer.dispose();}};
}
