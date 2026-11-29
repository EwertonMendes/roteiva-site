import * as THREE from 'three';

const clamp=THREE.MathUtils.clamp;
const lerp=THREE.MathUtils.lerp;
export const ramp=(p:number,a:number,b:number)=>{const t=clamp((p-a)/(b-a),0,1);return t*t*(3-2*t);};
export const DEVICE_GAP=.65;
const bounds=new THREE.Box3(), tabletBounds=new THREE.Box3(), combined=new THREE.Box3();
const point=new THREE.Vector3(),target=new THREE.Vector3(),direction=new THREE.Vector3();
export function projectedBounds(box:THREE.Box3,camera:THREE.PerspectiveCamera){
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity;
  for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){
    point.set(x,y,z).project(camera);minX=Math.min(minX,point.x);maxX=Math.max(maxX,point.x);minY=Math.min(minY,point.y);maxY=Math.max(maxY,point.y);
  }
  return {minX,maxX,minY,maxY};
}
export function poseDevices(v:number,group:THREE.Object3D,lid:THREE.Object3D,tablet:THREE.Object3D,camera:THREE.PerspectiveCamera){
  const open=ramp(v,0,.17),approach=ramp(v,.19,.43),exit=ramp(v,.64,.92),reveal=ramp(v,.74,.96);
  lid.rotation.x=lerp(-.35,-110*Math.PI/180,open);
  group.rotation.set(.06-.11*approach,lerp(-.66,.08,open)+.20*Math.sin(v*Math.PI*2),.025*Math.sin(v*Math.PI));
  group.position.set(-1.32*exit,-.45,0);
  tablet.visible=reveal>0;
  tablet.rotation.set(0,lerp(-.48,-.05,reveal),0);
  const orientation=tablet.getObjectByName('Tablet_Orientation');
  if(orientation)orientation.rotation.z=ramp(v,.83,.96)*Math.PI/2;
  tablet.position.set(0,lerp(.16,.43,reveal),-.48);
  const narrow=camera.aspect<1.2,fit=Math.max(1,1.50/camera.aspect);
  const distance=lerp(9.6,4.9,approach)+exit*5.4;
  camera.position.set(lerp(2.8,0,open)+.42*Math.sin(v*6),lerp(3.2,1.35,approach)+exit*.65,distance*fit);
  target.set(narrow?0:.3*exit,.75+approach*.7-exit*.4,-.35);
  if(tablet.visible){
    // Separate world-space intervals using actual transformed mesh bounds, not guessed centers.
    group.updateWorldMatrix(true,true);tablet.updateWorldMatrix(true,true);
    bounds.setFromObject(group);tabletBounds.setFromObject(tablet);
    const settledX=bounds.max.x+DEVICE_GAP-tabletBounds.min.x;
    tablet.position.x=settledX+(1-reveal)*1.65;
    tablet.updateWorldMatrix(true,true);tabletBounds.setFromObject(tablet);
    combined.copy(bounds).union(tabletBounds);
    target.x=lerp(target.x,(bounds.min.x+tabletBounds.max.x)/2,reveal);
    target.y=lerp(target.y,(combined.min.y+combined.max.y)/2,reveal*.85);
    // Keep the same camera and smoothly reframe; extra room on narrow canvases.
    camera.position.x=lerp(camera.position.x,target.x,reveal);
    camera.lookAt(target);camera.updateMatrixWorld();
    // Screen-space bounds must also be separated. Move the tablet right if perspective
    // would visually overlap, preserving the minimum physical gap.
    for(let i=0;i<4;i++){
      const a=projectedBounds(bounds,camera),b=projectedBounds(tabletBounds,camera);
      const overlap=a.maxX+.055-b.minX;
      if(overlap<=0)break;
      const depth=Math.max(1,camera.position.z-tablet.position.z);
      tablet.position.x+=overlap*depth*Math.tan(THREE.MathUtils.degToRad(camera.fov/2))*camera.aspect*1.12;
      tablet.updateWorldMatrix(true,true);tabletBounds.setFromObject(tablet);
    }
    combined.copy(bounds).union(tabletBounds);
    // Frame both objects after they enter. At the beginning the tablet may be partly offstage.
    const frameWeight=ramp(reveal,0,.72);
    if(frameWeight>0){
      target.x=lerp(target.x,(combined.min.x+combined.max.x)/2,frameWeight);
      camera.position.x=lerp(camera.position.x,target.x,frameWeight);
      camera.lookAt(target);camera.updateMatrixWorld();
      direction.copy(camera.position).sub(target);
      for(let i=0;i<4;i++){
        const p=projectedBounds(combined,camera);
        const extent=Math.max(Math.abs(p.minX),Math.abs(p.maxX),Math.abs(p.minY),Math.abs(p.maxY));
        if(extent<=.88)break;
        direction.multiplyScalar(lerp(1,Math.max(1.01,extent/.88)*1.015,frameWeight));
        camera.position.copy(target).add(direction);camera.lookAt(target);camera.updateMatrixWorld();
      }
      // Recheck after camera movement; physical clearance always remains conservative.
      for(let i=0;i<4;i++){
        const a=projectedBounds(bounds,camera),b=projectedBounds(tabletBounds,camera);
        if(a.maxX+.035<=b.minX)break;
        tablet.position.x+=.12;
        tablet.updateWorldMatrix(true,true);tabletBounds.setFromObject(tablet);
      }
    }
  }
  camera.lookAt(target);camera.updateMatrixWorld();
}
