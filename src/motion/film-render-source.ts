import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { prepareNotebook,prepareTablet,screenUV } from './tevy-devices';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { poseDevices,ramp } from './film-layout';
import { models,screens,decoders } from './assets';

type World={render:(p:number)=>void;dispose:()=>void};
type Screen={material:THREE.MeshBasicMaterial;mix:{value:number};other:{value:THREE.Texture}};
const yieldFrame=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>setTimeout(resolve,0)));
export async function mountRenderWorld(canvas:HTMLCanvasElement,show:(ready:boolean)=>void,signal:AbortSignal):Promise<World|undefined>{
  let renderer:THREE.WebGLRenderer;
  const mobile=matchMedia('(pointer:coarse)').matches||innerWidth<=768;
  const low=mobile||(navigator.hardwareConcurrency??4)<8||devicePixelRatio<1;
  try{renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'});}catch{return undefined;}
  renderer.setClearColor(0x000000,0);renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
  const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.05,100);
  const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>();
  let environment:THREE.WebGLRenderTarget|undefined,alive=true,visible=true,contextLost=false,p=0,ready=false,tabletReady=false,reviewReady=false;
  let tabletLoading=false,reviewPromise:Promise<void>|undefined,frame=0,dprCap=1,lastDraw=-1;
  const ktx=new KTX2Loader().setTranscoderPath(decoders).setWorkerLimit(1).detectSupport(renderer);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  const imageLoader=new THREE.TextureLoader(),lod='0' as const;
  const cancelled=()=>signal.aborted||!alive||contextLost;
  const track=(object:THREE.Object3D)=>{
    object.traverse(child=>{if(child instanceof THREE.Mesh){
      geometries.add(child.geometry);
      for(const material of Array.isArray(child.material)?child.material:[child.material]){
        materials.add(material);
        for(const value of Object.values(material))if(value instanceof THREE.Texture)textures.add(value);
      }
    }});
  };
  const release=()=>{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());geometries.clear();materials.clear();textures.clear();};
  const cleanup=()=>{if(!alive)return;alive=false;show(false);if(frame)cancelAnimationFrame(frame);release();environment?.dispose();ktx.dispose();renderer.dispose();};
  const loadModel=async(name:keyof typeof models)=>{const model=await loader.loadAsync(models[name][lod]);track(model.scene);if(cancelled()){release();throw new Error('Film disposed');}return model.scene;};
  const loadImage=async(name:keyof typeof screens)=>{
    const tex=await imageLoader.loadAsync(screens[name]);textures.add(tex);
    if(cancelled()){release();throw new Error('Film disposed');}
    tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;tex.anisotropy=Math.min(low?2:4,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;return tex;
  };
  function blendScreen(first:THREE.Texture,second:THREE.Texture,portrait:boolean):Screen{
    const mix={value:0},other={value:second},material=new THREE.MeshBasicMaterial({map:first,toneMapped:false,side:THREE.DoubleSide});
    material.onBeforeCompile=shader=>{
      shader.uniforms.filmMix=mix;shader.uniforms.filmOther=other;
      shader.fragmentShader='uniform float filmMix; uniform sampler2D filmOther;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'vec4 filmA = texture2D(map, vMapUv); vec4 filmB = texture2D(filmOther, '+(portrait?'vec2(vMapUv.y, 1.0-vMapUv.x)':'vMapUv')+'); diffuseColor *= mix(filmA, filmB, filmMix);');
    };
    material.customProgramCacheKey=()=>portrait?'roteiva-portrait-blend':'roteiva-review-blend';
    materials.add(material);return {material,mix,other};
  }
  let notebook:ReturnType<typeof prepareNotebook>,dashboard:THREE.Texture,notebookScreen:Screen,tabletScreen:Screen|undefined;
  let review:THREE.Texture|undefined;
  const tabletPlaceholder=new THREE.Group();let tablet:THREE.Object3D=tabletPlaceholder;
  try{
    const first=await Promise.allSettled([loadModel('laptop'),loadImage('projects-v1')] as const);
    if(first[0].status!=='fulfilled'||first[1].status!=='fulfilled'||cancelled())throw new Error('Notebook unavailable');
    notebook=prepareNotebook(first[0].value);dashboard=first[1].value;
    geometries.add(screenUV(notebook.display,true));notebookScreen=blendScreen(dashboard,dashboard,false);notebook.display.material=notebookScreen.material;
    scene.add(notebook.group,tabletPlaceholder);
    await yieldFrame();if(cancelled())throw new Error('Film disposed');
    try{
      const pmrem=new THREE.PMREMGenerator(renderer),room=new RoomEnvironment();
      try{environment=pmrem.fromScene(room,.055);scene.environment=environment.texture;scene.environmentIntensity=.75;}
      finally{room.dispose();pmrem.dispose();}
    }catch{/* Direct lighting remains available. */}
    const hemi=new THREE.HemisphereLight(0xffffff,0x303030,.42);scene.add(hemi);
    const light=(color:number,intensity:number,x:number,y:number,z:number)=>{const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);};
    light(0xffffff,1.7,-4,6,5);light(0xffffff,1.65,4,3,-5);light(0xe3e3e3,.28,3,2,4);
    const size=canvas.getBoundingClientRect();renderer.setPixelRatio(Math.min(devicePixelRatio,dprCap));renderer.setSize(Math.max(1,size.width),Math.max(1,size.height),false);camera.aspect=Math.max(1,size.width)/Math.max(1,size.height);camera.updateProjectionMatrix();
    poseDevices(0,notebook.group,notebook.lid,tablet,camera,false);
    await yieldFrame();if(cancelled())throw new Error('Film disposed');
    await renderer.compileAsync(scene,camera);
    if(cancelled())throw new Error('Film disposed');
    ready=true;
  }catch{cleanup();return undefined;}
  const updateQuality=()=>{const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;renderer.setPixelRatio(Math.min(devicePixelRatio,dprCap));renderer.setSize(rect.width,rect.height,false);camera.aspect=rect.width/rect.height;camera.updateProjectionMatrix();lastDraw=-1;};
  const draw=(v:number)=>{
    if(cancelled()||!ready||!visible||document.hidden)return;
    // Keep the lightweight complete fallback until the relevant chapter's assets are ready.
    if((v>=.39&&!reviewReady)||(v>=.74&&!tabletReady)){show(false);return;}
    if(v===lastDraw)return;
    const before=performance.now();
    poseDevices(v,notebook.group,notebook.lid,tablet,camera,tabletReady);
    notebookScreen.mix.value=reviewReady?ramp(v,.40,.52):0;
    if(tabletScreen)tabletScreen.mix.value=ramp(v,.83,.96);
    renderer.render(scene,camera);lastDraw=v;show(true);
    renderer.getContext().finish();
  };
  const schedule=()=>{if(!frame&&!cancelled())frame=requestAnimationFrame(()=>{frame=0;draw(p);});};
  const getReview=()=>{
    if(cancelled())return Promise.resolve();
    return reviewPromise??=(async()=>{
      try{review=await loadImage('review-v1');if(cancelled())return;notebookScreen.other.value=review;reviewReady=true;lastDraw=-1;schedule();}
      catch{/* Poster remains available. */}
    })();
  };
  const getTablet=async()=>{
    if(tabletLoading||cancelled())return;tabletLoading=true;
    try{
      // Only the upcoming chapter needs this model and portrait texture.
      const parts=await Promise.allSettled([loadModel('tablet'),loadImage('overview-portrait-v1')] as const);
      if(parts[0].status!=='fulfilled'||parts[1].status!=='fulfilled'||cancelled())return;
      const kit=prepareTablet(parts[0].value);geometries.add(screenUV(kit.display,false));
      // Review is started in an earlier chapter. If it fails, keep the complete fallback.
      if(!review){await getReview();if(!review)return;}
      tabletScreen=blendScreen(review,parts[1].value,true);kit.display.material=tabletScreen.material;
      tablet=kit.group;scene.remove(tabletPlaceholder);scene.add(tablet);tablet.visible=true;
      await yieldFrame();if(cancelled())return;
      await renderer.compileAsync(scene,camera);if(cancelled())return;
      tabletReady=true;lastDraw=-1;schedule();
    }catch{/* Poster remains available. */}
  };
  const render=(v:number)=>{p=v;if(v>.10)void getReview();if(v>.32)void getTablet();draw(v);};
  const resize=()=>{if(cancelled())return;updateQuality();schedule();};
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  const io=new IntersectionObserver(([entry])=>{visible=Boolean(entry?.isIntersecting);if(visible)schedule();});io.observe(canvas);
  const onVisibility=()=>{if(!document.hidden)schedule();};
  const lost=(event:Event)=>{event.preventDefault();contextLost=true;show(false);dispose();};
  function dispose(){observer.disconnect();io.disconnect();canvas.removeEventListener('webglcontextlost',lost);document.removeEventListener('visibilitychange',onVisibility);signal.removeEventListener('abort',dispose);cleanup();}
  canvas.addEventListener('webglcontextlost',lost);document.addEventListener('visibilitychange',onVisibility);signal.addEventListener('abort',dispose,{once:true});
  await getReview();await getTablet();
  if(!reviewReady||!tabletReady){dispose();throw new Error('Offline scene assets unavailable');}
  return {render,dispose};
}
