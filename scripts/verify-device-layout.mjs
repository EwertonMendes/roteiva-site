import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {poseDevices,projectedBounds,DEVICE_GAP} from '../src/motion/film-layout.ts';
const loader=new GLTFLoader();
async function load(name){const data=await readFile('public/cinematic/models/'+name+'-hero-v2.glb');return (await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'')).scene;}
const notebook=await load('notebook'),tablet=await load('tablet'),lid=notebook.getObjectByName('Notebook_Lid');
assert.ok(lid);
const a=new THREE.Box3(),b=new THREE.Box3();
let minWorld=Infinity,minScreen=Infinity,frames=0;
for(const aspect of [.65,.9,1.2,1.5,2,3]){
 const camera=new THREE.PerspectiveCamera(36,aspect,.05,100);
 for(let i=0;i<=400;i++){
  poseDevices(i/400,notebook,lid,tablet,camera);
  if(!tablet.visible)continue;
  a.setFromObject(notebook);b.setFromObject(tablet);
  const world=b.min.x-a.max.x,screen=projectedBounds(b,camera).minX-projectedBounds(a,camera).maxX;
  assert.ok(world>=DEVICE_GAP-1e-6,'physical collision: '+aspect+' '+i+' '+world);
  assert.ok(screen>=.01,'visual overlap: '+aspect+' '+i+' '+screen);
  if(i===400){const p=projectedBounds(a.clone().union(b),camera);assert.ok(Math.max(Math.abs(p.minX),Math.abs(p.maxX),Math.abs(p.minY),Math.abs(p.maxY))<=.99,'final composition clipped '+aspect+' '+JSON.stringify(p));}
  minWorld=Math.min(minWorld,world);minScreen=Math.min(minScreen,screen);frames++;
 }
}
console.log('Device separation: '+frames+' samples, minimum world clearance '+minWorld.toFixed(3)+', minimum projected clearance '+minScreen.toFixed(3)+' NDC; final shot in frame at all six aspect ratios.');
