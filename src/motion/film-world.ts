import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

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
  renderer.toneMappingExposure=1.13;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(36,1,.05,100);
  const geometries=new Set<THREE.BufferGeometry>();
  const materials=new Set<THREE.Material>();
  const textures=new Set<THREE.Texture>();
  let environment:THREE.WebGLRenderTarget|undefined;
  const cleanup=()=>{
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());
    textures.forEach(t=>t.dispose());environment?.dispose();renderer.dispose();
  };
  const loader=new GLTFLoader();
  const imageLoader=new THREE.TextureLoader();
  const loaded=await Promise.allSettled([
    loader.loadAsync('/cinematic/models/notebook-hero-v2.glb'),
    loader.loadAsync('/cinematic/models/tablet-hero-v2.glb'),
    imageLoader.loadAsync('/cinematic/dashboard.svg'),
    imageLoader.loadAsync('/cinematic/review.svg'),
    imageLoader.loadAsync('/cinematic/tablet-review.svg'),
  ] as const);
  const track=(object:THREE.Object3D)=>{
    object.traverse(child=>{
      if(child instanceof THREE.Mesh){
        geometries.add(child.geometry);
        for(const material of Array.isArray(child.material)?child.material:[child.material])materials.add(material);
      }
    });
  };
  for(const result of loaded){
    if(result.status==='fulfilled'){
      if(result.value instanceof THREE.Texture)textures.add(result.value);
      else track(result.value.scene);
    }
  }
  if(loaded[0].status!=='fulfilled'||loaded[1].status!=='fulfilled'||loaded[2].status!=='fulfilled'||loaded[3].status!=='fulfilled'||loaded[4].status!=='fulfilled'){cleanup();return undefined;}
  const group=loaded[0].value.scene,tablet=loaded[1].value.scene;
  const lid=group.getObjectByName('Notebook_Lid');
  const display=group.getObjectByName('Notebook_Screen');
  const tabletDisplay=tablet.getObjectByName('Tablet_Screen');
  if(!lid||!(display instanceof THREE.Mesh)||!(tabletDisplay instanceof THREE.Mesh)){cleanup();return undefined;}
  const dashboard=loaded[2].value,review=loaded[3].value,tabletReview=loaded[4].value;
  for(const tex of textures){
    tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;
    tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;
  }
  const screenMaterial=new THREE.MeshBasicMaterial({map:dashboard,toneMapped:false});materials.add(screenMaterial);display.material=screenMaterial;
  const reviewMat=new THREE.MeshBasicMaterial({map:review,toneMapped:false,transparent:true,opacity:0,depthWrite:false});materials.add(reviewMat);
  const reviewScreen=new THREE.Mesh(display.geometry,reviewMat);reviewScreen.position.copy(display.position);reviewScreen.quaternion.copy(display.quaternion);reviewScreen.scale.copy(display.scale);reviewScreen.position.z+=.002;reviewScreen.renderOrder=1;display.parent!.add(reviewScreen);
  const tabletScreenMaterial=new THREE.MeshBasicMaterial({map:tabletReview,toneMapped:false});materials.add(tabletScreenMaterial);tabletDisplay.material=tabletScreenMaterial;
  scene.add(group,tablet);
  // Neutral photographic lightbox: broad reflections describe the aluminium,
  // and a narrow key/rim pair separates the silhouette from the black background.
  try{
    const pmrem=new THREE.PMREMGenerator(renderer);
    const room=new RoomEnvironment();
    try{environment=pmrem.fromScene(room,.055);scene.environment=environment.texture;scene.environmentIntensity=.95;}
    finally{room.dispose();pmrem.dispose();}
  }catch{ /* direct lighting is still available if PMREM creation fails */ }
  const hemi=new THREE.HemisphereLight(0xffffff,0x404040,.65);scene.add(hemi);
  const light=(color:number,intensity:number,x:number,y:number,z:number)=>{const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);};
  light(0xffffff,2.7,-4,6,5);light(0xffffff,2.1,4,3,-5);light(0xe3e3e3,.85,3,2,4);
  let p=0,alive=true,visible=true,contextLost=false,frame=0;
  const resize=()=>{const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;renderer.setPixelRatio(Math.min(devicePixelRatio,rect.width<600?1.25:1.75));renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();draw(p);};
  const draw=(v:number)=>{
    if(!alive||!visible||document.hidden||contextLost)return;
    p=v;
    const open=ramp(v,0,.17), approach=ramp(v,.19,.43), exit=ramp(v,.64,.92);
    // Same model and camera throughout; no per-section canvas or hard reset.
    lid.rotation.x=lerp(1.08,-.12,open);
    group.rotation.set(.06-.11*approach,lerp(-.66,.08,open)+.20*Math.sin(v*Math.PI*2),.025*Math.sin(v*Math.PI));
    group.position.set(-.72*exit,-.45,0);
    reviewMat.opacity=ramp(v,.40,.52);
    const reveal=ramp(v,.74,.96);
    tablet.visible=reveal>0;
    tablet.position.set(lerp(5,2.05,reveal),lerp(.18,.43,reveal),.7);tablet.rotation.y=lerp(-.62,-.12,reveal);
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
  return {render,dispose(){alive=false;if(frame)cancelAnimationFrame(frame);observer.disconnect();io.disconnect();canvas.removeEventListener('webglcontextlost',lost);document.removeEventListener('visibilitychange',onVisibility);cleanup();}};
}
