import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { poseDevices,ramp } from './film-layout';

type World = {render:(p:number)=>void;dispose:()=>void};
export async function mountFilmWorld(canvas:HTMLCanvasElement, fallback:()=>void):Promise<World|undefined>{
  let renderer:THREE.WebGLRenderer;
  try {renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});}catch{return undefined;}
  renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.92;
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
  // Keep dark anodized surfaces and matte keycaps from washing out under IBL.
  for(const m of materials){
    if(!(m instanceof THREE.MeshStandardMaterial))continue;
    if(m.name==='Graphite satin anodized aluminium'){m.color.setRGB(.075,.080,.090);m.roughness=.39;m.metalness=.83;}
    if(m.name==='Diamond cut edge'){m.color.setRGB(.13,.14,.155);m.roughness=.35;m.metalness=.88;}
    if(m.name==='Graphite keyboard deck'){m.color.setRGB(.034,.036,.040);m.roughness=.53;}
    if(m.name==='Matte charcoal keycaps'){m.color.setRGB(.009,.010,.012);m.roughness=.67;}
    if(m.name==='Key legends'){m.color.setRGB(.48,.49,.50);}
  }
  scene.add(group,tablet);
  // Neutral photographic lightbox: broad reflections describe the aluminium,
  // and a narrow key/rim pair separates the silhouette from the black background.
  try{
    const pmrem=new THREE.PMREMGenerator(renderer);
    const room=new RoomEnvironment();
    try{environment=pmrem.fromScene(room,.055);scene.environment=environment.texture;scene.environmentIntensity=.60;}
    finally{room.dispose();pmrem.dispose();}
  }catch{ /* direct lighting is still available if PMREM creation fails */ }
  const hemi=new THREE.HemisphereLight(0xffffff,0x303030,.42);scene.add(hemi);
  const light=(color:number,intensity:number,x:number,y:number,z:number)=>{const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);};
  light(0xffffff,1.7,-4,6,5);light(0xffffff,1.65,4,3,-5);light(0xe3e3e3,.28,3,2,4);
  let p=0,alive=true,visible=true,contextLost=false,frame=0;
  const resize=()=>{const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;renderer.setPixelRatio(Math.min(devicePixelRatio,rect.width<600?1.25:1.75));renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();draw(p);};
  const draw=(v:number)=>{
    if(!alive||!visible||document.hidden||contextLost)return;
    p=v;
    poseDevices(v,group,lid,tablet,camera);
    reviewMat.opacity=ramp(v,.40,.52);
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
