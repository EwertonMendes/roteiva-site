import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {poseDevices,projectedBounds,DEVICE_GAP} from '../src/motion/film-layout.ts';
import {prepareNotebook,prepareTablet,screenUV} from '../src/motion/tevy-devices.ts';
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// Geometry-only copy for the Node test: the browser loads original KTX2 maps.
async function load(name,lod){
 const data=await readFile('public/cinematic/models/tevy/'+name+'-v1-lod'+lod+'.glb');
 const n=data.readUInt32LE(12),j=JSON.parse(data.subarray(20,20+n));
 const bin=data.subarray(20+n);
 delete j.images;delete j.textures;delete j.samplers;delete j.materials;
 for(const mesh of j.meshes)for(const primitive of mesh.primitives)delete primitive.material;
 j.extensionsRequired=j.extensionsRequired.filter(x=>x!=='KHR_texture_basisu');
 j.extensionsUsed=j.extensionsUsed.filter(x=>x!=='KHR_texture_basisu');
 const raw=Buffer.from(JSON.stringify(j)),length=(raw.length+3)&~3,header=Buffer.alloc(20+length,32);
 data.copy(header,0,0,20);header.writeUInt32LE(length,12);header.writeUInt32LE(header.length+bin.length,8);raw.copy(header,20);
 const result=Buffer.concat([header,bin]);
 return (await loader.parseAsync(result.buffer.slice(result.byteOffset,result.byteOffset+result.byteLength),'')).scene;
}
for(const lod of [0,1]){
 const {group:notebook,lid,display}=prepareNotebook(await load('laptop',lod));
 const {group:tablet,orientation,display:tabletDisplay}=prepareTablet(await load('tablet',lod));
 screenUV(display,true);screenUV(tabletDisplay,false);
 const a=new THREE.Box3(),b=new THREE.Box3();let minWorld=Infinity,minOverlap=Infinity,maxOverlap=0,frames=0;
 for(const aspect of [.65,.9,1.2,1.5,2,3]){
  const camera=new THREE.PerspectiveCamera(36,aspect,.05,100);
  for(let i=0;i<=400;i++){
   poseDevices(i/400,notebook,lid,tablet,camera);
   if(!tablet.visible)continue;
   a.setFromObject(notebook);b.setFromObject(tablet);
   const world=b.min.z-a.max.z; const pa=projectedBounds(a,camera),pb=projectedBounds(b,camera); const overlap=(Math.min(pa.maxX,pb.maxX)-Math.max(pa.minX,pb.minX))/(pb.maxX-pb.minX);
   assert.ok(world>=DEVICE_GAP-1e-6,'physical collision: '+aspect+' '+i+' '+world);
   if(i===400){assert.ok(overlap>=.03&&overlap<=.68,'final overlap outside composition target '+aspect+' '+overlap);assert.ok(b.min.y>a.min.y,'tablet must be raised');assert.ok(tablet.rotation.z<0,'tablet must tilt right');minOverlap=Math.min(minOverlap,overlap);maxOverlap=Math.max(maxOverlap,overlap);const p=projectedBounds(a.clone().union(b),camera);assert.ok(Math.max(Math.abs(p.minX),Math.abs(p.maxX),Math.abs(p.minY),Math.abs(p.maxY))<=.99,'final composition clipped '+aspect+' '+JSON.stringify(p));assert.ok(Math.abs(orientation.rotation.z-Math.PI/2)<1e-6);}
   minWorld=Math.min(minWorld,world);frames++;
  }
 }
 console.log('Tevy LOD'+lod+': '+frames+' samples, world gap '+minWorld.toFixed(3)+', final projected overlap '+minOverlap.toFixed(3)+'–'+maxOverlap.toFixed(3)+'; final portrait framing verified.');
}
