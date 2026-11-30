import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {prepareNotebook,prepareTablet,screenUV} from './tevy-devices';
import {poseDevices,ramp} from './film-layout';
import {models,screens,decoders} from './assets';

export type SceneSize={width:number;height:number;dpr:number};
export type SceneStage='engine'|'notebook'|'tablet'|'lighting'|'warmup';
export type SceneEngine={render:(p:number)=>void;resize:(s:SceneSize)=>void;dispose:()=>void;quality:()=>number};
type Screen={material:THREE.MeshBasicMaterial;mix:{value:number}};
const yieldTask=()=>new Promise<void>(resolve=>setTimeout(resolve,0));
export async function createSceneEngine(canvas:HTMLCanvasElement|OffscreenCanvas,size:SceneSize,onStage:(stage:SceneStage)=>void,signal:AbortSignal,onLost:()=>void):Promise<SceneEngine>{
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'});
 renderer.setClearColor(0,0);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.92;
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(36,1,.5,80);
 const geometries=new Set<THREE.BufferGeometry>(),materials=new Set<THREE.Material>(),textures=new Set<THREE.Texture>(),bitmaps=new Set<ImageBitmap>();
 let environment:THREE.WebGLRenderTarget|undefined,disposed=false;
 const ktx=new KTX2Loader().setTranscoderPath(decoders).setWorkerLimit(1).detectSupport(renderer);
 const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(ktx);
 const check=()=>{if(disposed||signal.aborted)throw new Error('Scene cancelled');};
 const track=(object:THREE.Object3D)=>{object.traverse(child=>{if(child instanceof THREE.Mesh){geometries.add(child.geometry);for(const material of Array.isArray(child.material)?child.material:[child.material]){materials.add(material);for(const value of Object.values(material))if(value instanceof THREE.Texture)textures.add(value);}}});};
 const release=()=>{geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());bitmaps.forEach(b=>b.close());geometries.clear();materials.clear();textures.clear();bitmaps.clear();};
 const lost=(event:Event)=>{event.preventDefault();onLost();dispose();};
 function dispose(){if(disposed)return;disposed=true;canvas.removeEventListener('webglcontextlost',lost);signal.removeEventListener('abort',dispose);release();environment?.dispose();ktx.dispose();renderer.dispose();}
 canvas.addEventListener('webglcontextlost',lost);signal.addEventListener('abort',dispose,{once:true});
 const downloadModel=async(name:keyof typeof models)=>{
   const response=await fetch(models[name]['0'],{signal});if(!response.ok)throw Error('Model '+name);
   return response.arrayBuffer();
 };
 const loadModel=async(name:keyof typeof models,download:Promise<ArrayBuffer>)=>{
   // Keep the approved high definition geometry on every supported device.
   const bytes=await download;check();await yieldTask();
   const model=await loader.parseAsync(bytes,models[name]['0'].split('/').slice(0,-1).join('/')+'/');
   track(model.scene);if(disposed){release();throw Error('Scene disposed');}check();return model.scene;
 };
 const loadImage=async(name:keyof typeof screens)=>{
   const response=await fetch(screens[name],{signal});if(!response.ok)throw Error('Texture '+name);
   const blob=await response.blob();check();
   let tex:THREE.Texture;
   if(typeof createImageBitmap==='function'){
     const bitmap=await createImageBitmap(blob,{imageOrientation:'none',premultiplyAlpha:'none',colorSpaceConversion:'none'});
     if(disposed){bitmap.close();throw Error('Scene disposed');}bitmaps.add(bitmap);tex=new THREE.Texture(bitmap);
   }else{
     const url=URL.createObjectURL(blob);try{tex=await new THREE.TextureLoader().loadAsync(url);}finally{URL.revokeObjectURL(url);}
   }
   textures.add(tex);if(disposed){release();throw Error('Scene disposed');}check();
   tex.colorSpace=THREE.SRGBColorSpace;tex.flipY=false;tex.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
   tex.minFilter=THREE.LinearMipmapLinearFilter;tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;return tex;
 };
 function blendScreen(first:THREE.Texture,second:THREE.Texture,portrait:boolean):Screen{
   const mix={value:0},other={value:second},material=new THREE.MeshBasicMaterial({map:first,toneMapped:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
   material.onBeforeCompile=shader=>{
     shader.uniforms.filmMix=mix;shader.uniforms.filmOther=other;
     shader.fragmentShader='uniform float filmMix; uniform sampler2D filmOther;\n'+shader.fragmentShader;
     shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','vec4 filmA = texture2D(map, vMapUv); vec4 filmB = texture2D(filmOther, '+(portrait?'vec2(vMapUv.y, 1.0-vMapUv.x)':'vMapUv')+'); diffuseColor *= mix(filmA, filmB, filmMix);');
   };
   material.customProgramCacheKey=()=>portrait?'roteiva-portrait-blend':'roteiva-review-blend';materials.add(material);return {material,mix};
 }
 let notebook:ReturnType<typeof prepareNotebook>,tablet:ReturnType<typeof prepareTablet>,notebookScreen:Screen,tabletScreen:Screen;
 let current=0,lastDraw=-1,cap=2,lastChange=0,slow=0,fast=0,drawCount=0,pendingCap:number|undefined;
 let dimensions=size;
 const resize=(s:SceneSize)=>{
   dimensions=s;const width=Math.max(1,Math.round(s.width)),height=Math.max(1,Math.round(s.height));
   const dpr=Math.min(s.dpr,cap,Math.sqrt(2400000/(width*height)),renderer.capabilities.maxTextureSize/Math.max(width,height));
   renderer.setPixelRatio(Math.max(.75,dpr));renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();lastDraw=-1;
 };
 const render=(p:number)=>{
   check();current=p;
   // Resize before drawing, never clear the already presented frame afterwards.
   if(pendingCap!==undefined){cap=pendingCap;pendingCap=undefined;resize(dimensions);}
   if(lastDraw===p)return;
   const before=performance.now();
   poseDevices(p,notebook.group,notebook.lid,tablet.group,camera,true);
   notebookScreen.mix.value=ramp(p,.40,.52);tabletScreen.mix.value=ramp(p,.83,.96);
   renderer.render(scene,camera);lastDraw=p;
   const elapsed=performance.now()-before;drawCount++;
   // Stable adaptation, not per-frame resolution changes. Ignore warm-up samples.
   if(drawCount>12){slow=elapsed>22?slow+1:Math.max(0,slow-1);fast=elapsed<8?fast+1:0;
     const now=performance.now();
     if(slow>=12&&now-lastChange>2500&&cap>1.25){pendingCap=Math.max(1.25,cap-.25);slow=fast=0;lastChange=now;}
     else if(fast>=180&&now-lastChange>8000&&cap<2){pendingCap=Math.min(2,cap+.25);slow=fast=0;lastChange=now;}
   }
 };
 try{
   onStage('engine');await yieldTask();
   // Download textures together, decode models in order to avoid concurrent heavy parsing.
   const images=Promise.all([loadImage('projects-v1'),loadImage('review-v1'),loadImage('overview-portrait-v1')]);
   // Attach rejection handler while models are being parsed.
   void images.catch(()=>{});
   const laptopBytes=downloadModel('laptop'),tabletBytes=downloadModel('tablet');
   void tabletBytes.catch(()=>{});
   const laptop=await loadModel('laptop',laptopBytes);check();notebook=prepareNotebook(laptop);geometries.add(screenUV(notebook.display,true));scene.add(notebook.group);onStage('notebook');await yieldTask();
   const tabletModel=await loadModel('tablet',tabletBytes);check();tablet=prepareTablet(tabletModel);geometries.add(screenUV(tablet.display,false));scene.add(tablet.group);onStage('tablet');
   const [dashboard,review,portrait]=await images;check();
   notebookScreen=blendScreen(dashboard,review,false);notebook.display.material=notebookScreen.material;
   tabletScreen=blendScreen(review,portrait,true);tablet.display.material=tabletScreen.material;
   await yieldTask();onStage('lighting');
   const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(renderer);
   try{environment=pmrem.fromScene(room,.055);scene.environment=environment.texture;scene.environmentIntensity=.75;}finally{room.dispose();pmrem.dispose();}
   scene.add(new THREE.HemisphereLight(0xffffff,0x303030,.42));
   const light=(color:number,intensity:number,x:number,y:number,z:number)=>{const l=new THREE.DirectionalLight(color,intensity);l.position.set(x,y,z);scene.add(l);};
   light(0xffffff,1.7,-4,6,5);light(0xffffff,1.65,4,3,-5);light(0xe3e3e3,.28,3,2,4);
   resize(size);onStage('warmup');
   // Compile with both devices visible, initialize all screen textures, then exercise real draws.
   poseDevices(.96,notebook.group,notebook.lid,tablet.group,camera,true);
   await yieldTask();await renderer.compileAsync(scene,camera);check();
   for(const texture of [dashboard,review,portrait]){renderer.initTexture(texture);await yieldTask();check();}
   render(.96);await yieldTask();check();render(.45);await yieldTask();check();render(0);
   // Synchronize once, before the reveal, not during interactive rendering.
   renderer.getContext().finish();check();lastDraw=-1;
   return {render,resize(s){check();resize(s);render(current);},dispose,quality:()=>renderer.getPixelRatio()};
 }catch(error){dispose();throw error;}
}
