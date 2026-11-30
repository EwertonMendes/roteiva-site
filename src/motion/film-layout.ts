import * as THREE from 'three';

const clamp=THREE.MathUtils.clamp;
const lerp=THREE.MathUtils.lerp;
export const ramp=(p:number,a:number,b:number)=>{const t=clamp((p-a)/(b-a),0,1);return t*t*(3-2*t);};
export const DEVICE_GAP=.20;
const bounds=new THREE.Box3(), tabletBounds=new THREE.Box3(), combined=new THREE.Box3();
const point=new THREE.Vector3(),target=new THREE.Vector3(),direction=new THREE.Vector3();
export function projectedBounds(box:THREE.Box3,camera:THREE.PerspectiveCamera){
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    point.set(x,y,z).project(camera);minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
  }
  return {minX,maxX,minY,maxY};
}
export function poseDevices(v:number,group:THREE.Object3D,lid:THREE.Object3D,tablet:THREE.Object3D,camera:THREE.PerspectiveCamera,tabletReady=true){
  const open=ramp(v,0,.17),approach=ramp(v,.19,.43),exit=ramp(v,.64,.92),reveal=ramp(v,.74,.96);
  lid.rotation.x=lerp(-.35,-110*Math.PI/180,open);
  group.rotation.set(.06-.11*approach,lerp(-.66,.08,open)+.20*Math.sin(v*Math.PI*2),.025*Math.sin(v*Math.PI));
  group.position.set(-.80*exit,-.45,0);
  tablet.visible=reveal>0&&tabletReady;
  tablet.scale.setScalar(.86);
  tablet.rotation.set(0,lerp(-.48,-.19,reveal),lerp(0,-.105,reveal));
  const orientation=tablet.getObjectByName('Tablet_Orientation');
  if(orientation)orientation.rotation.z=ramp(v,.83,.96)*Math.PI/2;
  tablet.position.set(0,0,0);
  const narrow=camera.aspect<1.2,fit=Math.max(1,1.50/camera.aspect);
  const distance=lerp(9.6,4.9,approach)+exit*5.4;
  camera.position.set(lerp(2.8,0,open)+.42*Math.sin(v*6),lerp(3.2,1.35,approach)+exit*.65,distance*fit);
  target.set(narrow?0:.3*exit,.75+approach*.7-exit*.4,-.35);
  if(tablet.visible){
    group.updateWorldMatrix(true,true);tablet.updateWorldMatrix(true,true);
    bounds.setFromObject(group);tabletBounds.setFromObject(tablet);
    // Separate in depth, not horizontally: intentional partial silhouette overlap,
    // with the tablet completely in front of the notebook's physical bounds.
    const centerX=(tabletBounds.min.x+tabletBounds.max.x)/2;
    tablet.position.set(bounds.max.x+.23-centerX+(1-reveal)*2.2,
      bounds.min.y-tabletBounds.min.y+lerp(.12,.34,reveal),
      bounds.max.z-tabletBounds.min.z+DEVICE_GAP);
    tabletBounds.translate(tablet.position);
    tablet.updateWorldMatrix(true,true);
    combined.copy(bounds).union(tabletBounds);
    target.x=lerp(target.x,(combined.min.x+combined.max.x)/2,reveal);
    target.y=lerp(target.y,(combined.min.y+combined.max.y)/2,reveal*.9);
    target.z=lerp(target.z,(combined.min.z+combined.max.z)/2,reveal);
    camera.position.x=lerp(camera.position.x,target.x,reveal);
    camera.lookAt(target);camera.updateMatrixWorld();
    const frameWeight=ramp(reveal,0,.72);
    direction.copy(camera.position).sub(target);
    for(let i=0;i<6;i++){
      const p=projectedBounds(combined,camera);
      const extent=Math.max(Math.abs(p.minX),Math.abs(p.maxX),Math.abs(p.minY),Math.abs(p.maxY));
      if(extent<=.90)break;
      direction.multiplyScalar(lerp(1,Math.max(1.01,extent/.90)*1.025,frameWeight));
      camera.position.copy(target).add(direction);camera.lookAt(target);camera.updateMatrixWorld();
    }
  }
  camera.lookAt(target);camera.updateMatrixWorld();
}
