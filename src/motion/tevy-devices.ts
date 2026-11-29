import * as THREE from 'three';

export function prepareNotebook(source:THREE.Object3D){
  const lid=source.getObjectByName('lid'),display=source.getObjectByName('screen');
  if(!lid||!(display instanceof THREE.Mesh))throw new Error('Tevy laptop: missing lid or screen');
  const group=new THREE.Group();
  source.scale.multiplyScalar(4.6/.312);
  group.add(source);
  return {group,lid,display};
}
export function prepareTablet(source:THREE.Object3D){
  const body=source.getObjectByName('tablet'),display=source.getObjectByName('screen'),stand=source.getObjectByName('stand');
  if(!body||!stand||!(display instanceof THREE.Mesh))throw new Error('Tevy tablet: missing body, stand or screen');
  // The original landscape model includes a desk stand. Detach the tablet
  // itself, retaining every original mesh and PBR material on the device.
  body.removeFromParent();body.position.set(0,0,0);
  body.rotation.set(Math.PI/2,0,0);body.scale.multiplyScalar(2.65/.25);
  const orientation=new THREE.Group();orientation.name='Tablet_Orientation';orientation.add(body);
  const group=new THREE.Group();group.add(orientation);
  return {group,orientation,display};
}
export function screenUV(mesh:THREE.Mesh,notebook:boolean){
  // The supplied screen plane lies in local XZ. Use its geometric extents
  // rather than atlas UVs so that Roteiva fills the glass without distortion.
  const g=mesh.geometry.clone();const pos=g.getAttribute('position');
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<pos.count;i++){minX=Math.min(minX,pos.getX(i));maxX=Math.max(maxX,pos.getX(i));minZ=Math.min(minZ,pos.getZ(i));maxZ=Math.max(maxZ,pos.getZ(i));}
  if(maxX-minX<=0||maxZ-minZ<=0)throw new Error('Unexpected screen geometry');
  const uv=new Float32Array(pos.count*2);
  for(let i=0;i<pos.count;i++){
    uv[i*2]=(pos.getX(i)-minX)/(maxX-minX);
    const z=(pos.getZ(i)-minZ)/(maxZ-minZ);
    uv[i*2+1]=notebook?1-z:z;
  }
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));mesh.geometry=g;return g;
}
