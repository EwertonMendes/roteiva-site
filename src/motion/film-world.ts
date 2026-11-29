import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { prepareNotebook,prepareTablet,screenUV } from './tevy-devices';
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
  const ktx=new KTX2Loader().setTranscoderPath('/cinematic/decoders/').setWorkerLimit(2).detectSupport(renderer);
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
  const imageLoader=new THREE.TextureLoader();
  const lod=window.innerWidth<=768||window.devicePixelRatio<1?'1':'0';
  const loaded=await Promise.allSettled([
    loader.loadAsync('/cinematic/models/tevy/laptop-v1-lod'+lod+'.glb'),
    loader.loadAsync('/cinematic/models/tevy/tablet-v1-lod'+lod+'.glb'),
    imageLoader.loadAsync('/cinematic/screens/projects-v1.webp'),
    imageLoader.loadAsync('/cinematic/screens/review-v1.webp'),
    imageLoader.loadAsync('/cinematic/screens/overview-portrait-v1.webp'),
  ] as const);
  ktx.dispose();
  const track=(object:THREE.Object3D)=>{
    object.traverse(child=>{
      if(child instanceof THREE.Mesh){
        geometries.add(child.geometry);
        for(const material of Array.isArray(child.material)?child.material:[child.material]){
          materials.add(material);
          for(const value of Object.values(material))if(value instanceof THREE.Texture)textures.add(value);
        }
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
  const dashboard=loaded[2].value,review=loaded[3].value,tabletReview=loaded[4].value;
  for(const tex of [dashboard,review,tabletReview]){
    tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;
    tex.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());tex.needsUpdate=true;
  }
  let notebook:ReturnType<typeof prepareNotebook>,tabletKit:ReturnType<typeof prepareTablet>;
  try{
    notebook=prepareNotebook(loaded[0].value.scene);tabletKit=prepareTablet(loaded[1].value.scene);
    geometries.add(screenUV(notebook.display,true));geometries.add(screenUV(tabletKit.display,false));
  }catch{cleanup();return undefined;}
  const {group,lid,display}=notebook,tablet=tabletKit.group;
  // One screen surface per device. Blend textures in the shader, with no
  // coplanar overlay or z-fighting. Preserve all source materials on chassis.
  function blendScreen(first:THREE.Texture,second:THREE.Texture,portrait:boolean){
    const mix={value:0},other={value:second};
    const material=new THREE.MeshBasicMaterial({map:first,toneMapped:false,side:THREE.DoubleSide});
    material.onBeforeCompile=shader=>{
      shader.uniforms.filmMix=mix;shader.uniforms.filmOther=other;
      shader.fragmentShader='uniform float filmMix; uniform sampler2D filmOther;\n'+shader.fragmentShader;
      shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
        'vec4 filmA = texture2D(map, vMapUv); vec4 filmB = texture2D(filmOther, '+(portrait?'vec2(vMapUv.y, 1.0-vMapUv.x)':'vMapUv')+'); diffuseColor *= mix(filmA, filmB, filmMix);');
    };
    material.customProgramCacheKey=()=>portrait?'roteiva-portrait-blend':'roteiva-review-blend';
    materials.add(material);return {material,mix};
  }
  const notebookScreen=blendScreen(dashboard,review,false);
  const tabletScreen=blendScreen(review,tabletReview,true);
  display.material=notebookScreen.material;tabletKit.display.material=tabletScreen.material;
  scene.add(group,tablet);
  // Neutral photographic lightbox: broad reflections describe the aluminium,
  // and a narrow key/rim pair separates the silhouette from the black background.
  try{
    const pmrem=new THREE.PMREMGenerator(renderer);
    const room=new RoomEnvironment();
    try{environment=pmrem.fromScene(room,.055);scene.environment=environment.texture;scene.environmentIntensity=.75;}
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
    notebookScreen.mix.value=ramp(v,.40,.52);
    tabletScreen.mix.value=ramp(v,.83,.96);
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
